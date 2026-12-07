import {
  type LearningItem,
  type Objective,
  contentSetCreateSchema,
  itemDraftSchema,
  itemMatchesSpec,
  learningItemSchema,
  objectiveCreateSchema,
  parseContentCsv,
} from '@eduplay/contracts';
import { Prisma } from '@eduplay/db';
import { Body, Controller, Delete, Get, Param, Patch, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { type TeacherCtx, apiError, teacherFromRequest } from '../../common/http.js';
import { PrismaService } from '../../common/prisma.service.js';
import { loadRights } from '../../common/rights.js';
import { AuditService } from '../audit/audit.service.js';

@Controller('content-sets')
export class ContentController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  async list(@Req() req: Request) {
    const teacher = teacherFromRequest(req);
    const rows = await this.prisma.contentSet.findMany({
      where: { organizationId: teacher.orgId },
      orderBy: { updatedAt: 'desc' },
      include: { versions: { orderBy: { version: 'desc' }, take: 1 }, _count: { select: { items: true } } },
    });
    const visible = [];
    for (const row of rows) {
      const rights = await loadRights(this.prisma, teacher, row);
      if (rights.read) visible.push(row);
    }
    return visible.map((row) => ({
      id: row.id,
      title: row.title,
      subject: row.subject,
      level: row.level,
      language: row.language,
      status: row.status,
      revision: row.revision,
      itemCount: row._count.items,
      publishedVersion: row.versions[0]?.version ?? null,
      publishedRevision: row.versions[0]?.sourceRevision ?? null,
      updatedAt: row.updatedAt,
    }));
  }

  @Post()
  async create(@Req() req: Request, @Body() body: unknown) {
    const teacher = teacherFromRequest(req);
    const input = contentSetCreateSchema.parse(body);
    const row = await this.prisma.contentSet.create({
      data: { ...input, organizationId: teacher.orgId, ownerId: teacher.userId, language: input.language || 'vi' },
    });
    return row;
  }

  @Get(':id')
  async get(@Req() req: Request, @Param('id') id: string) {
    const teacher = teacherFromRequest(req);
    const row = await this.owned(teacher, id, 'read');
    return {
      ...row,
      items: row.items.map(toPublicItem),
      versions: row.versions.map((version) => ({ id: version.id, version: version.version, sourceRevision: version.sourceRevision, publishedAt: version.publishedAt })),
    };
  }

  @Post(':id/objectives')
  async addObjective(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    const teacher = teacherFromRequest(req);
    await this.owned(teacher, id);
    const input = objectiveCreateSchema.parse(body);
    const objective = await this.prisma.objective.create({
      data: { contentSetId: id, code: input.code, title: input.title, description: input.description ?? '' },
    });
    await this.touch(id);
    return objective;
  }

  @Post(':id/items')
  async addItem(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    const teacher = teacherFromRequest(req);
    const set = await this.owned(teacher, id);
    const draft = itemDraftSchema.parse(body);
    const item = materialize(draft, set.items.length);
    if (!itemMatchesSpec(item)) throw apiError('INVALID_PAYLOAD', 'Câu hỏi chưa khớp đáp án');
    if (item.objectiveId && !set.objectives.some((objective) => objective.id === item.objectiveId)) {
      throw apiError('INVALID_PAYLOAD', 'Mục tiêu không thuộc bộ nội dung');
    }
    const saved = await this.prisma.learningItem.create({ data: itemData(id, item) });
    await this.touch(id);
    return toPublicItem(saved);
  }

  @Patch(':id/items/:itemId')
  async patchItem(@Req() req: Request, @Param('id') id: string, @Param('itemId') itemId: string, @Body() body: unknown) {
    const teacher = teacherFromRequest(req);
    const set = await this.owned(teacher, id);
    const current = set.items.find((item) => item.id === itemId);
    if (!current) throw apiError('INVALID_PAYLOAD', 'Không thấy câu hỏi');
    const draft = itemDraftSchema.parse({ ...toLearning(current), ...(body as object), id: itemId });
    const item = materialize(draft, current.position);
    if (!itemMatchesSpec(item)) throw apiError('INVALID_PAYLOAD', 'Câu hỏi chưa khớp đáp án');
    const saved = await this.prisma.learningItem.update({ where: { id: itemId }, data: itemData(id, item) });
    await this.touch(id);
    return toPublicItem(saved);
  }

  @Delete(':id/items/:itemId')
  async removeItem(@Req() req: Request, @Param('id') id: string, @Param('itemId') itemId: string) {
    const teacher = teacherFromRequest(req);
    await this.owned(teacher, id);
    await this.prisma.learningItem.deleteMany({ where: { id: itemId, contentSetId: id } });
    await this.touch(id);
    return { ok: true };
  }

  @Post(':id/import')
  async importCsv(@Req() req: Request, @Param('id') id: string, @Body() body: { csv?: string }) {
    const teacher = teacherFromRequest(req);
    const set = await this.owned(teacher, id);
    const parsed = parseContentCsv(body.csv ?? '');
    if (parsed.errors.length) throw apiError('INVALID_PAYLOAD', parsed.errors[0] ?? 'CSV không hợp lệ');
    let position = set.items.length;
    for (const draft of parsed.items) {
      let objectiveId: string | null = null;
      if (draft.objectiveCode) {
        const existing = set.objectives.find((objective) => objective.code === draft.objectiveCode);
        if (existing) objectiveId = existing.id;
        else {
          const created = await this.prisma.objective.create({
            data: { contentSetId: id, code: draft.objectiveCode, title: draft.objectiveCode },
          });
          objectiveId = created.id;
          set.objectives.push(created);
        }
      }
      const item = materialize(
        {
          type: draft.type,
          prompt: draft.prompt,
          options: draft.options,
          answerSpec: draft.answerSpec,
          explanation: draft.explanation,
          difficulty: draft.difficulty,
          timeLimitSec: draft.timeLimitSec,
          objectiveId,
        },
        position,
      );
      position += 1;
      if (!itemMatchesSpec(item)) throw apiError('INVALID_PAYLOAD', `Câu không hợp lệ: ${draft.prompt}`);
      await this.prisma.learningItem.create({ data: itemData(id, item) });
    }
    await this.touch(id);
    return { imported: parsed.items.length };
  }

  @Post(':id/publish')
  async publish(@Req() req: Request, @Param('id') id: string) {
    const teacher = teacherFromRequest(req);
    const set = await this.owned(teacher, id, 'publish');
    if (set.objectives.length === 0 || set.items.length === 0) {
      throw apiError('INVALID_PAYLOAD', 'Cần ít nhất một mục tiêu và một câu hỏi');
    }
    const items = set.items.map(toLearning);
    for (const item of items) {
      const parsed = learningItemSchema.safeParse(item);
      if (!parsed.success || !itemMatchesSpec(parsed.data)) throw apiError('INVALID_PAYLOAD', 'Có câu hỏi chưa hợp lệ');
    }
    const snapshot = {
      title: set.title,
      subject: set.subject,
      level: set.level,
      language: set.language,
      objectives: set.objectives.map((objective) => ({
        id: objective.id,
        code: objective.code,
        title: objective.title,
        description: objective.description,
      })),
      items,
    };
    const versionNumber = (set.versions[0]?.version ?? 0) + 1;
    const version = await this.prisma.contentVersion.create({
      data: {
        contentSetId: id,
        version: versionNumber,
        sourceRevision: set.revision,
        snapshot: snapshot as unknown as Prisma.InputJsonValue,
        publishedBy: teacher.userId,
      },
    });
    await this.prisma.contentSet.update({ where: { id }, data: { status: 'PUBLISHED' } });
    await this.audit.write({
      organizationId: teacher.orgId,
      actorId: teacher.userId,
      action: 'content.publish',
      targetType: 'contentVersion',
      targetId: version.id,
      metadata: { version: versionNumber },
    });
    return { id: version.id, version: versionNumber };
  }

  private async owned(teacher: TeacherCtx, id: string, action: 'read' | 'edit' | 'publish' | 'host' = 'edit') {
    const row = await this.prisma.contentSet.findFirst({
      where: { id, organizationId: teacher.orgId },
      include: { objectives: true, items: { orderBy: { position: 'asc' } }, versions: { orderBy: { version: 'desc' } } },
    });
    if (!row) throw apiError('FORBIDDEN', 'Không thấy bộ nội dung');
    const rights = await loadRights(this.prisma, teacher, row);
    if (!rights[action]) throw apiError('FORBIDDEN', 'Bạn không có quyền này với bộ nội dung');
    return row;
  }

  private touch(id: string) {
    return this.prisma.contentSet.update({ where: { id }, data: { revision: { increment: 1 } } });
  }
}

export function materialize(draft: {
  type: LearningItem['type'];
  prompt: string;
  options?: LearningItem['options'];
  answerSpec: LearningItem['answerSpec'];
  explanation?: string;
  difficulty?: number;
  timeLimitSec?: number;
  objectiveId?: string | null;
}, position: number): LearningItem & { position: number } {
  return {
    id: '',
    type: draft.type,
    prompt: draft.prompt,
    options: draft.options ?? null,
    answerSpec: draft.answerSpec,
    explanation: draft.explanation ?? '',
    difficulty: draft.difficulty ?? 1,
    timeLimitSec: draft.timeLimitSec ?? 20,
    objectiveId: draft.objectiveId ?? null,
    position,
  };
}

export function itemData(contentSetId: string, item: ReturnType<typeof materialize>): Prisma.LearningItemCreateInput {
  return {
    contentSet: { connect: { id: contentSetId } },
    objective: item.objectiveId ? { connect: { id: item.objectiveId } } : undefined,
    type: item.type,
    prompt: item.prompt,
    options: item.options === null ? Prisma.JsonNull : (item.options as unknown as Prisma.InputJsonValue),
    answerSpec: item.answerSpec as unknown as Prisma.InputJsonValue,
    explanation: item.explanation,
    difficulty: item.difficulty,
    timeLimitSec: item.timeLimitSec,
    position: item.position,
  };
}

function toLearning(row: {
  id: string;
  type: string;
  prompt: string;
  options: Prisma.JsonValue | null;
  answerSpec: Prisma.JsonValue;
  explanation: string;
  difficulty: number;
  timeLimitSec: number;
  objectiveId: string | null;
}): LearningItem {
  return learningItemSchema.parse({
    id: row.id,
    type: row.type,
    prompt: row.prompt,
    options: row.options,
    answerSpec: row.answerSpec,
    explanation: row.explanation,
    difficulty: row.difficulty,
    timeLimitSec: row.timeLimitSec,
    objectiveId: row.objectiveId,
  });
}

function toPublicItem(row: { id: string; type: string; prompt: string; options: Prisma.JsonValue | null; answerSpec: Prisma.JsonValue; explanation: string; difficulty: number; timeLimitSec: number; objectiveId: string | null; position: number }) {
  return { ...toLearning(row), position: row.position };
}

export type ContentObjective = Objective;
