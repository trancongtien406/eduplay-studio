import type { Prisma } from '@eduplay/db';
import { defaultConfig, getPlayableTemplate } from '@eduplay/game-templates';
import { Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import { apiError, teacherFromRequest } from '../../common/http.js';
import { PrismaService } from '../../common/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { SessionsService } from '../sessions/sessions.service.js';

const worldSchema = z.object({
  title: z.string().min(2).max(160),
  templateId: z.string().min(1),
  contentVersionId: z.string().min(1),
});
const tournamentSchema = z.object({
  title: z.string().min(2).max(160),
  startsAt: z.string().datetime(),
  templateId: z.string().min(1),
  contentVersionId: z.string().min(1),
  classIds: z.array(z.string().min(1)).min(2).max(16),
});

@Controller()
export class ClassroomController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly sessions: SessionsService,
  ) {}

  @Post('worlds')
  async createWorld(@Req() req: Request, @Body() body: unknown) {
    const teacher = teacherFromRequest(req);
    const input = worldSchema.parse(body);
    getPlayableTemplate(input.templateId);
    const version = await this.prisma.contentVersion.findUnique({ where: { id: input.contentVersionId }, include: { contentSet: true } });
    if (!version || version.contentSet.organizationId !== teacher.orgId) throw apiError('FORBIDDEN', 'Không thấy bản nội dung');
    const world = await this.prisma.world.create({
      data: {
        organizationId: teacher.orgId,
        hostUserId: teacher.userId,
        title: input.title,
        templateId: input.templateId,
        contentVersionId: version.id,
        state: { meters: [] },
      },
    });
    return { id: world.id };
  }

  @Get('worlds/:id')
  async world(@Req() req: Request, @Param('id') id: string) {
    const teacher = teacherFromRequest(req);
    const world = await this.prisma.world.findFirst({ where: { id, organizationId: teacher.orgId } });
    if (!world) throw apiError('FORBIDDEN', 'Không thấy thế giới');
    return world;
  }

  @Post('worlds/:id/continue')
  async continueWorld(@Req() req: Request, @Param('id') id: string) {
    const teacher = teacherFromRequest(req);
    const world = await this.prisma.world.findFirst({ where: { id, organizationId: teacher.orgId, status: 'OPEN' } });
    if (!world) throw apiError('FORBIDDEN', 'Thế giới đã đóng');
    const version = await this.prisma.contentVersion.findUnique({ where: { id: world.contentVersionId } });
    if (!version) throw apiError('INVALID_STATE', 'Bản nội dung không còn');
    const game = await this.prisma.gameDefinition.create({
      data: {
        organizationId: teacher.orgId,
        ownerId: teacher.userId,
        title: world.title,
        templateId: world.templateId,
        templateVersion: getPlayableTemplate(world.templateId).version,
        contentVersionId: version.id,
        config: defaultConfig() as unknown as Prisma.InputJsonValue,
        status: 'PUBLISHED',
      },
    });
    const published = await this.prisma.gameVersion.create({
      data: {
        gameDefinitionId: game.id,
        version: 1,
        templateId: world.templateId,
        templateVersion: game.templateVersion,
        rulesetVersion: getPlayableTemplate(world.templateId).rulesetVersion,
        contentVersionId: version.id,
        config: game.config as Prisma.InputJsonValue,
        contentSnapshot: version.snapshot as Prisma.InputJsonValue,
      },
    });
    return this.sessions.create(teacher, { gameVersionId: published.id, mode: 'HOST_ONLY', worldId: world.id });
  }

  @Post('worlds/:id/snapshot')
  async snapshotWorld(@Req() req: Request, @Param('id') id: string) {
    const teacher = teacherFromRequest(req);
    const world = await this.ownedWorld(teacher.orgId, id);
    const updated = await this.prisma.world.update({ where: { id: world.id }, data: { snapshot: world.state as Prisma.InputJsonValue } });
    return { id: updated.id, snapshot: updated.snapshot };
  }

  @Post('worlds/:id/reset')
  async resetWorld(@Req() req: Request, @Param('id') id: string) {
    const teacher = teacherFromRequest(req);
    const world = await this.ownedWorld(teacher.orgId, id);
    await this.prisma.world.update({ where: { id: world.id }, data: { state: { meters: [] }, status: 'OPEN' } });
    await this.audit.write({ organizationId: teacher.orgId, actorId: teacher.userId, action: 'world.reset', targetType: 'world', targetId: id, metadata: {} });
    return { id, status: 'OPEN' };
  }

  @Post('worlds/:id/close')
  async closeWorld(@Req() req: Request, @Param('id') id: string) {
    const teacher = teacherFromRequest(req);
    await this.ownedWorld(teacher.orgId, id);
    await this.prisma.world.update({ where: { id }, data: { status: 'CLOSED' } });
    await this.audit.write({ organizationId: teacher.orgId, actorId: teacher.userId, action: 'world.close', targetType: 'world', targetId: id, metadata: {} });
    return { id, status: 'CLOSED' };
  }

  @Post('tournaments')
  async createTournament(@Req() req: Request, @Body() body: unknown) {
    const teacher = teacherFromRequest(req);
    const input = tournamentSchema.parse(body);
    getPlayableTemplate(input.templateId);
    const classes = await this.prisma.classGroup.findMany({ where: { id: { in: input.classIds }, organizationId: teacher.orgId } });
    if (classes.length !== input.classIds.length) throw apiError('FORBIDDEN', 'Có lớp không thuộc trường');
    const tournament = await this.prisma.tournament.create({
      data: {
        organizationId: teacher.orgId,
        hostUserId: teacher.userId,
        title: input.title,
        startsAt: new Date(input.startsAt),
        templateId: input.templateId,
        contentVersionId: input.contentVersionId,
        entries: { create: input.classIds.map((classId) => ({ classId })) },
      },
      include: { entries: { include: { class: true } } },
    });
    return this.presentTournament(tournament, teacher.userId);
  }

  @Get('tournaments/:id')
  async tournament(@Req() req: Request, @Param('id') id: string) {
    const teacher = teacherFromRequest(req);
    const tournament = await this.prisma.tournament.findFirst({
      where: { id, organizationId: teacher.orgId },
      include: { entries: { include: { class: true } } },
    });
    if (!tournament) throw apiError('FORBIDDEN', 'Không thấy giải');
    const host = await this.prisma.user.findUnique({ where: { id: tournament.hostUserId } });
    return { ...this.presentTournament(tournament, teacher.userId), hostName: host?.name ?? '' };
  }

  @Post('tournaments/:id/entries/:entryId/start')
  async startMatch(@Req() req: Request, @Param('id') id: string, @Param('entryId') entryId: string) {
    const teacher = teacherFromRequest(req);
    const tournament = await this.prisma.tournament.findFirst({ where: { id, organizationId: teacher.orgId } });
    if (!tournament) throw apiError('FORBIDDEN', 'Không thấy giải');
    if (tournament.hostUserId !== teacher.userId) throw apiError('FORBIDDEN', 'Chỉ chủ phòng đã xác minh được mở trận');
    if (tournament.startsAt.getTime() > Date.now()) throw apiError('INVALID_STATE', 'Chưa tới giờ giải');
    const entry = await this.prisma.tournamentEntry.findFirst({ where: { id: entryId, tournamentId: id } });
    if (!entry || entry.sessionId) throw apiError('INVALID_STATE', 'Trận này đã mở');
    const version = await this.prisma.contentVersion.findUnique({ where: { id: tournament.contentVersionId } });
    if (!version) throw apiError('INVALID_STATE', 'Bản nội dung không còn');
    const template = getPlayableTemplate(tournament.templateId);
    const game = await this.prisma.gameDefinition.create({
      data: {
        organizationId: teacher.orgId,
        ownerId: teacher.userId,
        title: tournament.title,
        templateId: template.id,
        templateVersion: template.version,
        contentVersionId: version.id,
        config: defaultConfig() as unknown as Prisma.InputJsonValue,
        status: 'PUBLISHED',
      },
    });
    const published = await this.prisma.gameVersion.create({
      data: {
        gameDefinitionId: game.id,
        version: 1,
        templateId: template.id,
        templateVersion: template.version,
        rulesetVersion: template.rulesetVersion,
        contentVersionId: version.id,
        config: game.config as Prisma.InputJsonValue,
        contentSnapshot: version.snapshot as Prisma.InputJsonValue,
      },
    });
    const session = await this.sessions.create(teacher, { gameVersionId: published.id, mode: 'HOST_ONLY' });
    await this.prisma.tournamentEntry.update({ where: { id: entry.id }, data: { sessionId: session.sessionId } });
    await this.prisma.tournament.update({ where: { id }, data: { status: 'RUNNING' } });
    return session;
  }

  @Post('offline/sync')
  async syncOffline(@Req() req: Request, @Body() body: unknown) {
    const teacher = teacherFromRequest(req);
    const input = z.object({
      title: z.string().min(2).max(160),
      attempts: z.array(z.object({ itemId: z.string(), status: z.string(), firstTry: z.boolean() })).max(200),
    }).parse(body);
    const row = await this.prisma.offlineSync.create({
      data: {
        organizationId: teacher.orgId,
        teacherId: teacher.userId,
        title: input.title,
        payload: { attempts: input.attempts } as Prisma.InputJsonValue,
      },
    });
    const first = input.attempts.filter((attempt) => attempt.firstTry);
    const correct = first.filter((attempt) => attempt.status === 'correct').length;
    await this.audit.write({
      organizationId: teacher.orgId,
      actorId: teacher.userId,
      action: 'offline.sync',
      targetType: 'offlineSync',
      targetId: row.id,
      metadata: { attempts: input.attempts.length },
    });
    return { id: row.id, firstTryAccuracy: first.length ? correct / first.length : null };
  }

  private async ownedWorld(orgId: string, id: string) {
    const world = await this.prisma.world.findFirst({ where: { id, organizationId: orgId } });
    if (!world) throw apiError('FORBIDDEN', 'Không thấy thế giới');
    return world;
  }

  private presentTournament(
    tournament: {
      id: string;
      title: string;
      startsAt: Date;
      status: string;
      hostUserId: string;
      entries: { id: string; classId: string; sessionId: string | null; score: number | null; class: { name: string } }[];
    },
    viewerId: string,
  ) {
    const ordered = [...tournament.entries].sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
    return {
      id: tournament.id,
      title: tournament.title,
      startsAt: tournament.startsAt,
      status: tournament.status,
      verifiedHost: tournament.hostUserId === viewerId,
      entries: ordered.map((entry, index) => ({
        id: entry.id,
        className: entry.class.name,
        sessionId: entry.sessionId,
        score: entry.score,
        slot: index + 1,
      })),
    };
  }
}
