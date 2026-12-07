import { gameConfigSchema, gameCreateSchema, gamePatchSchema } from '@eduplay/contracts';
import type { Prisma } from '@eduplay/db';
import { defaultConfig, getPlayableTemplate, listTemplates } from '@eduplay/game-templates';
import { Body, Controller, Get, Headers, Param, Patch, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { apiError, teacherFromRequest } from '../../common/http.js';
import { PrismaService } from '../../common/prisma.service.js';
import { assertRights } from '../../common/rights.js';
import { AuditService } from '../audit/audit.service.js';

@Controller()
export class CatalogController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('templates')
  async templates(@Query('available') available?: string, @Query('mode') mode?: string, @Query('q') q?: string) {
    const hidden = new Set(
      (await this.prisma.templateModeration.findMany({ where: { hidden: true }, select: { templateId: true } })).map((row) => row.templateId),
    );
    const modeOk = mode === 'HOST_ONLY' || mode === 'INDIVIDUAL' || mode === 'TEAM' || mode === 'HYBRID' ? mode : undefined;
    return listTemplates({
      available: available === 'true' ? true : undefined,
      mode: modeOk,
      q,
    }).filter((entry) => !hidden.has(entry.id)).map((entry) => ({
      id: entry.id,
      name: entry.name,
      summary: 'summary' in entry ? entry.summary : entry.mechanic,
      available: entry.available,
      supportedModes: entry.supportedModes,
      interactionTypes: entry.interactionTypes,
      assetManifest: 'assetManifest' in entry ? entry.assetManifest : [],
      rendererKey: 'rendererKey' in entry ? entry.rendererKey : null,
      version: 'version' in entry ? entry.version : null,
      rulesetVersion: 'rulesetVersion' in entry ? entry.rulesetVersion : null,
    }));
  }
}

@Controller('games')
export class GamesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Post()
  async create(@Req() req: Request, @Body() body: unknown) {
    const teacher = teacherFromRequest(req);
    const input = gameCreateSchema.parse(body);
    const template = getPlayableTemplate(input.templateId);
    const version = await this.prisma.contentVersion.findUnique({ where: { id: input.contentVersionId }, include: { contentSet: true } });
    if (!version || version.contentSet.organizationId !== teacher.orgId) throw apiError('FORBIDDEN', 'Không thấy bản nội dung');
    await assertRights(this.prisma, teacher, version.contentSet, 'host');
    const config = gameConfigSchema.parse({ ...defaultConfig(), ...input.config, fighter: { ...defaultConfig().fighter, ...input.config?.fighter }, race: { ...defaultConfig().race, ...input.config?.race } });
    const game = await this.prisma.gameDefinition.create({
      data: {
        organizationId: teacher.orgId,
        ownerId: teacher.userId,
        title: input.title,
        templateId: template.id,
        templateVersion: template.version,
        contentVersionId: version.id,
        config: config as unknown as Prisma.InputJsonValue,
      },
    });
    return { id: game.id, revision: game.revision, status: game.status };
  }

  @Patch(':id')
  async patch(@Req() req: Request, @Param('id') id: string, @Headers('if-match') ifMatch: string | undefined, @Body() body: unknown) {
    const teacher = teacherFromRequest(req);
    const game = await this.owned(teacher.orgId, id);
    if (game.status !== 'DRAFT') throw apiError('INVALID_STATE', 'Bản đã xuất bản không sửa trực tiếp');
    if (!ifMatch || Number(ifMatch) !== game.revision) throw apiError('REVISION_CONFLICT', 'Bản nháp đã đổi', { revision: game.revision });
    const input = gamePatchSchema.parse(body);
    const config = input.config ? gameConfigSchema.parse(input.config) : undefined;
    const updated = await this.prisma.gameDefinition.update({
      where: { id },
      data: { title: input.title, config: config as Prisma.InputJsonValue | undefined, revision: { increment: 1 } },
    });
    return { id: updated.id, revision: updated.revision };
  }

  @Post(':id/publish')
  async publish(@Req() req: Request, @Param('id') id: string) {
    const teacher = teacherFromRequest(req);
    const game = await this.owned(teacher.orgId, id);
    const set = await this.prisma.contentSet.findUnique({ where: { id: game.contentVersion.contentSetId } });
    if (!set) throw apiError('FORBIDDEN', 'Không thấy bộ nội dung');
    await assertRights(this.prisma, teacher, set, 'host');
    const template = getPlayableTemplate(game.templateId);
    if (template.version !== game.templateVersion) throw apiError('INVALID_STATE', 'Template đã đổi phiên bản, hãy tạo game mới');
    const snapshot = game.contentVersion.snapshot;
    const versionNumber = (game.versions[0]?.version ?? 0) + 1;
    const published = await this.prisma.gameVersion.create({
      data: {
        gameDefinitionId: game.id,
        version: versionNumber,
        templateId: template.id,
        templateVersion: template.version,
        rulesetVersion: template.rulesetVersion,
        contentVersionId: game.contentVersionId,
        config: game.config as Prisma.InputJsonValue,
        contentSnapshot: snapshot as Prisma.InputJsonValue,
      },
    });
    await this.prisma.gameDefinition.update({ where: { id }, data: { status: 'PUBLISHED' } });
    await this.audit.write({
      organizationId: teacher.orgId,
      actorId: teacher.userId,
      action: 'game.publish',
      targetType: 'gameVersion',
      targetId: published.id,
      metadata: { templateId: template.id, templateVersion: template.version },
    });
    return { id: published.id, version: versionNumber };
  }

  private async owned(orgId: string, id: string) {
    const game = await this.prisma.gameDefinition.findFirst({
      where: { id, organizationId: orgId },
      include: { contentVersion: true, versions: { orderBy: { version: 'desc' }, take: 1 } },
    });
    if (!game) throw apiError('FORBIDDEN', 'Không thấy game');
    return game;
  }
}
