import { draftItemSchema, draftToItemDraft, itemMatchesSpec, sniffOfficeUpload } from '@eduplay/contracts';
import type { Prisma } from '@eduplay/db';
import { Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import { type TeacherCtx, apiError, teacherFromRequest } from '../../common/http.js';
import { PrismaService } from '../../common/prisma.service.js';
import { RedisService } from '../../common/redis.service.js';
import { loadRights } from '../../common/rights.js';
import { itemData, materialize } from './content.controller.js';

const uploadSchema = z.object({
  filename: z.string().min(1).max(180),
  dataBase64: z.string().min(20).max(12_000_000),
});

const generateSchema = z.object({
  topic: z.string().min(3).max(200),
  count: z.number().int().min(1).max(8).default(4),
});

const acceptSchema = z.object({
  proposals: z.array(draftItemSchema).min(1).max(12),
});

@Controller('content-sets')
export class DraftsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Get(':id/drafts')
  async list(@Req() req: Request, @Param('id') id: string) {
    const teacher = teacherFromRequest(req);
    await this.owned(teacher, id);
    const rows = await this.prisma.draftBatch.findMany({
      where: { contentSetId: id, organizationId: teacher.orgId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(publicDraft);
  }

  @Post(':id/imports')
  async upload(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    const teacher = teacherFromRequest(req);
    await this.owned(teacher, id);
    const input = uploadSchema.parse(body);
    const ext = input.filename.toLowerCase().split('.').pop() ?? '';
    if (!['pdf', 'docx', 'pptx'].includes(ext)) throw apiError('INVALID_PAYLOAD', 'Chỉ nhận PDF, DOCX hoặc PPTX');
    const bytes = Buffer.from(input.dataBase64, 'base64');
    if (bytes.length < 32 || bytes.length > 8_000_000) throw apiError('INVALID_PAYLOAD', 'Tệp trống hoặc lớn hơn 8 MB');
    const sniffed = sniffOfficeUpload(bytes, input.filename);
    if (!sniffed.ok) throw apiError('INVALID_PAYLOAD', sniffed.reason);
    const draft = await this.prisma.draftBatch.create({
      data: {
        organizationId: teacher.orgId,
        contentSetId: id,
        source: 'import',
        status: 'QUEUED',
        title: input.filename,
        note: 'Câu này chưa vào bộ nội dung. Sửa rồi bấm Đưa vào bản nháp.',
        fileBytes: bytes,
        mime: ext,
      },
    });
    await this.redis.drafts.add('extract', { draftId: draft.id }, { removeOnComplete: 50, attempts: 2 });
    return publicDraft(draft);
  }

  @Post(':id/generate')
  async generate(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    const teacher = teacherFromRequest(req);
    await this.owned(teacher, id);
    const ai = aiAvailability();
    if (!ai.enabled) throw apiError('INVALID_STATE', ai.message);
    const input = generateSchema.parse(body);
    const draft = await this.prisma.draftBatch.create({
      data: {
        organizationId: teacher.orgId,
        contentSetId: id,
        source: 'ai',
        status: 'QUEUED',
        title: input.topic,
        note: JSON.stringify({ topic: input.topic, count: input.count }),
        mime: 'application/json',
      },
    });
    await this.redis.drafts.add('generate', { draftId: draft.id }, { removeOnComplete: 50, attempts: 1 });
    return publicDraft(draft);
  }

  @Post(':id/drafts/:draftId/accept')
  async accept(@Req() req: Request, @Param('id') id: string, @Param('draftId') draftId: string, @Body() body: unknown) {
    const teacher = teacherFromRequest(req);
    const set = await this.owned(teacher, id);
    const input = acceptSchema.parse(body);
    const draft = await this.prisma.draftBatch.findFirst({ where: { id: draftId, contentSetId: id, organizationId: teacher.orgId } });
    if (!draft) throw apiError('FORBIDDEN', 'Không thấy bản duyệt');
    if (draft.status !== 'REVIEW') throw apiError('INVALID_STATE', 'Bản này chưa sẵn sàng để duyệt');
    let position = set.items.length;
    const prepared = input.proposals.map((proposal) => {
      try {
        const item = materialize(draftToItemDraft(proposal), position);
        position += 1;
        if (!itemMatchesSpec(item)) throw new Error('Câu chưa khớp đáp án');
        return item;
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Câu chưa hợp lệ';
        throw apiError('INVALID_PAYLOAD', message);
      }
    });
    await this.prisma.$transaction(async (tx) => {
      for (const item of prepared) {
        await tx.learningItem.create({ data: itemData(id, item) });
      }
      await tx.draftBatch.update({
        where: { id: draftId },
        data: { status: 'ACCEPTED', proposals: input.proposals as unknown as Prisma.InputJsonValue },
      });
      await tx.contentSet.update({ where: { id }, data: { revision: { increment: 1 } } });
    });
    return { accepted: prepared.length };
  }

  private async owned(teacher: TeacherCtx, id: string) {
    const row = await this.prisma.contentSet.findFirst({
      where: { id, organizationId: teacher.orgId },
      include: { items: { orderBy: { position: 'asc' } } },
    });
    if (!row) throw apiError('FORBIDDEN', 'Không thấy bộ nội dung');
    const rights = await loadRights(this.prisma, teacher, row);
    if (!rights.edit) throw apiError('FORBIDDEN', 'Bạn không có quyền sửa bộ nội dung');
    return row;
  }
}

@Controller('ai')
export class AiController {
  @Get('status')
  status(@Req() req: Request) {
    teacherFromRequest(req);
    return aiAvailability();
  }
}

export function aiAvailability(): { enabled: boolean; provider: string | null; message: string } {
  const provider = (process.env.AI_PROVIDER || 'openai').trim().toLowerCase();
  const key = (process.env.AI_API_KEY || '').trim();
  const enabled = key.length > 0 && provider !== 'none' && provider !== 'off';
  return {
    enabled,
    provider: enabled ? provider : null,
    message: enabled ? '' : 'Chưa cấu hình AI_API_KEY. Soạn câu bằng tay, nhập CSV, hoặc tải PDF, DOCX, PPTX.',
  };
}

function publicDraft(row: {
  id: string;
  source: string;
  status: string;
  title: string;
  note: string;
  error: string;
  proposals: Prisma.JsonValue;
  createdAt: Date;
}) {
  return {
    id: row.id,
    source: row.source,
    status: row.status,
    title: row.title,
    note: row.note,
    error: row.error,
    proposals: row.proposals,
    createdAt: row.createdAt,
  };
}
