import { type StaffRole, canManagePlatform } from '@eduplay/contracts';
import { listTemplates } from '@eduplay/game-templates';
import { Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import { apiError, teacherFromRequest } from '../../common/http.js';
import { PrismaService } from '../../common/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';

@Controller('platform')
export class PlatformController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Get('overview')
  async overview(@Req() req: Request) {
    const admin = this.platform(req);
    const [moderation, incidents, audits] = await Promise.all([
      this.prisma.templateModeration.findMany(),
      this.prisma.incident.findMany({ orderBy: { createdAt: 'desc' }, take: 20 }),
      this.prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 30 }),
    ]);
    const hidden = new Map(moderation.map((row) => [row.templateId, row]));
    return {
      templates: listTemplates({ available: true }).map((entry) => ({
        id: entry.id,
        name: entry.name,
        version: 'version' in entry ? entry.version : null,
        rulesetVersion: 'rulesetVersion' in entry ? entry.rulesetVersion : null,
        hidden: hidden.get(entry.id)?.hidden ?? false,
        reason: hidden.get(entry.id)?.reason ?? '',
      })),
      incidents,
      audits: audits.map((row) => ({ id: row.id, action: row.action, targetType: row.targetType, targetId: row.targetId, createdAt: row.createdAt, organizationId: row.organizationId })),
      actor: admin.userId,
    };
  }

  @Post('templates/:id/moderate')
  async moderate(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    const admin = this.platform(req);
    const input = z.object({ hidden: z.boolean(), reason: z.string().min(3).max(400) }).parse(body);
    const known = listTemplates().some((entry) => entry.id === id);
    if (!known) throw apiError('INVALID_PAYLOAD', 'Không thấy mẫu');
    await this.prisma.templateModeration.upsert({
      where: { templateId: id },
      create: { templateId: id, hidden: input.hidden, reason: input.reason, updatedBy: admin.userId },
      update: { hidden: input.hidden, reason: input.reason, updatedBy: admin.userId },
    });
    await this.audit.write({
      organizationId: admin.orgId,
      actorId: admin.userId,
      action: 'platform.moderate',
      targetType: 'template',
      targetId: id,
      metadata: { hidden: input.hidden, reason: input.reason },
    });
    return { id, hidden: input.hidden };
  }

  @Post('incidents')
  async incident(@Req() req: Request, @Body() body: unknown) {
    const admin = this.platform(req);
    const input = z.object({ title: z.string().min(3).max(160), detail: z.string().min(3).max(2000) }).parse(body);
    const row = await this.prisma.incident.create({ data: { ...input, createdBy: admin.userId } });
    await this.audit.write({
      organizationId: admin.orgId,
      actorId: admin.userId,
      action: 'platform.incident',
      targetType: 'incident',
      targetId: row.id,
      metadata: { title: input.title },
    });
    return { id: row.id };
  }

  @Post('sessions/:id/inspect')
  async inspect(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    const admin = this.platform(req);
    const input = z.object({ reason: z.string().min(8).max(400) }).parse(body);
    const session = await this.prisma.session.findUnique({ where: { id }, include: { _count: { select: { participants: true, attempts: true } } } });
    if (!session) throw apiError('FORBIDDEN', 'Không thấy phòng');
    await this.audit.write({
      organizationId: admin.orgId,
      actorId: admin.userId,
      action: 'platform.inspect',
      targetType: 'session',
      targetId: id,
      metadata: { reason: input.reason, targetOrg: session.organizationId },
    });
    return {
      id: session.id,
      organizationId: session.organizationId,
      phase: session.phase,
      mode: session.mode,
      participants: session._count.participants,
      attempts: session._count.attempts,
      reason: input.reason,
    };
  }

  private platform(req: Request) {
    const teacher = teacherFromRequest(req);
    if (!canManagePlatform(teacher.staffRole as StaffRole)) throw apiError('FORBIDDEN', 'Chỉ quản trị nền tảng');
    return teacher;
  }
}
