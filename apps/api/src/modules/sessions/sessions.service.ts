import { randomBytes, randomUUID } from 'node:crypto';
import {
  type LearningItem,
  type Objective,
  avatarPackToggleSchema,
  cleanAlias,
  commandBodySchema,
  gameConfigSchema,
  joinSchema,
  sessionCreateSchema,
} from '@eduplay/contracts';
import { saveSessionReport } from '@eduplay/db';
import {
  type CoreState,
  type GameCommand,
  type Projection,
  type ProjectionRole,
  type StoredEvent,
  buildReport,
  createInitialState,
  project,
  projectEvents,
} from '@eduplay/game-core';
import {
  avatarChoices,
  getPlayableTemplate,
  normalizeEnabledPacks,
  validateAvatarChoice,
} from '@eduplay/game-templates';
import { Injectable } from '@nestjs/common';
import { decryptSecret, encryptSecret, hmacCode, makeJoinCode, sha256 } from '../../common/crypto.js';
import { type RoomCtx, type TeacherCtx, apiError } from '../../common/http.js';
import { PrismaService } from '../../common/prisma.service.js';
import { RedisService } from '../../common/redis.service.js';
import { assertRights } from '../../common/rights.js';
import { signRoom } from '../../common/tokens.js';
import { AuditService } from '../audit/audit.service.js';
import { enqueueRoomCommand } from './room-queue.js';

interface SnapshotBody {
  projection: Projection;
  events: StoredEvent[];
  serverNow: number;
}

@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly audit: AuditService,
  ) {}

  async create(teacher: TeacherCtx, body: unknown) {
    const input = sessionCreateSchema.parse(body);
    const gameVersion = await this.prisma.gameVersion.findUnique({
      where: { id: input.gameVersionId },
      include: { game: true },
    });
    if (!gameVersion || gameVersion.game.organizationId !== teacher.orgId) {
      throw apiError('FORBIDDEN', 'Không thấy phiên bản game trong tổ chức');
    }
    const content = await this.prisma.contentVersion.findUnique({
      where: { id: gameVersion.contentVersionId },
      include: { contentSet: true },
    });
    if (!content) throw apiError('FORBIDDEN', 'Không thấy bộ nội dung');
    await assertRights(this.prisma, teacher, content.contentSet, 'host');
    const template = getPlayableTemplate(gameVersion.templateId);
    if (!template.supportedModes.includes(input.mode)) {
      throw apiError('INVALID_PAYLOAD', 'Mẫu game không hỗ trợ chế độ này');
    }
    const snapshot = gameVersion.contentSnapshot as {
      items: LearningItem[];
      objectives: Objective[];
    };
    const config = gameConfigSchema.parse(gameVersion.config);
    const characters = template.assetManifest
      .filter((asset) => asset.kind === 'character')
      .map((asset) => asset.key);
    const play = template.assetManifest.find(
      (asset) => asset.kind === 'background' && !asset.key.includes('explain'),
    );
    const explain = template.assetManifest.find((asset) => asset.key.includes('explain'));
    if (!play || !explain || characters.length === 0)
      throw apiError('INVALID_STATE', 'Template thiếu assetManifest');
    if (input.worldId) {
      const world = await this.prisma.world.findFirst({
        where: { id: input.worldId, organizationId: teacher.orgId, status: 'OPEN' },
      });
      if (!world || world.templateId !== template.id)
        throw apiError('FORBIDDEN', 'Thế giới không mở cho mẫu này');
    }
    const sessionId = randomUUID();
    const joinCode = makeJoinCode();
    const state = createInitialState({
      sessionId,
      templateId: template.id,
      templateVersion: template.version,
      rulesetVersion: template.rulesetVersion,
      mode: input.mode,
      seed: randomBytes(8).toString('hex'),
      items: snapshot.items,
      objectives: snapshot.objectives,
      config,
      characterKeys: characters,
      backgroundPlayKey: play.key,
      backgroundExplainKey: explain.key,
    });
    const displayToken = signRoom({
      sub: 'display',
      sessionId,
      orgId: teacher.orgId,
      role: 'display',
    });
    const org = await this.prisma.organization.findUnique({ where: { id: teacher.orgId } });
    const enabledAvatarPacks = normalizeEnabledPacks(org?.enabledAvatarPacks);
    await this.prisma.session.create({
      data: {
        id: sessionId,
        organizationId: teacher.orgId,
        hostUserId: teacher.userId,
        gameVersionId: gameVersion.id,
        joinCodeHash: hmacCode(joinCode),
        joinCodeEnc: encryptSecret(joinCode),
        displayTokenHash: sha256(displayToken),
        displayTokenEnc: encryptSecret(displayToken),
        phase: state.phase,
        roundPhase: state.roundPhase,
        revision: state.revision,
        mode: input.mode,
        worldId: input.worldId,
        enabledAvatarPacks,
        seed: state.seed,
        serverState: state as object,
      },
    });
    await this.applySystem(sessionId, 'ENTER_LOBBY', 'enter-lobby');
    if (input.worldId) {
      const world = await this.prisma.world.findFirst({
        where: { id: input.worldId, organizationId: teacher.orgId },
      });
      const saved = (world?.state ?? {}) as { meters?: { id: string; value: number }[] };
      if (saved.meters?.length)
        await this.applySystem(sessionId, 'RESTORE_WORLD', 'restore-world', {
          meters: saved.meters,
        });
    }
    const fresh = await this.mustSession(sessionId);
    const teams = (fresh.serverState as unknown as CoreState).teams;
    if (teams.length) {
      await this.prisma.team.createMany({
        data: teams.map((team) => ({
          sessionId,
          key: team.id,
          name: team.name,
          color: team.color,
          assetKey: team.assetKey,
        })),
      });
    }
    await this.audit.write({
      organizationId: teacher.orgId,
      actorId: teacher.userId,
      action: 'session.create',
      targetType: 'session',
      targetId: sessionId,
      metadata: { mode: input.mode, templateId: template.id },
    });
    return { sessionId, joinCode, displayToken, mode: input.mode, templateId: template.id };
  }

  async list(teacher: TeacherCtx) {
    const rows = await this.prisma.session.findMany({
      where: { organizationId: teacher.orgId, hostUserId: teacher.userId },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: {
        id: true,
        phase: true,
        mode: true,
        createdAt: true,
        gameVersion: { select: { templateId: true, game: { select: { title: true } } } },
      },
    });
    return rows.map((row) => ({
      id: row.id,
      phase: row.phase,
      mode: row.mode,
      createdAt: row.createdAt,
      templateId: row.gameVersion.templateId,
      title: row.gameVersion.game.title,
    }));
  }

  async hostView(teacher: TeacherCtx, sessionId: string) {
    const session = await this.owned(teacher, sessionId);
    const state = session.serverState as unknown as CoreState;
    return {
      sessionId,
      joinCode: decryptSecret(session.joinCodeEnc),
      displayToken: decryptSecret(session.displayTokenEnc),
      mode: session.mode,
      templateId: state.templateId,
      cartoonAvatars: normalizeEnabledPacks(session.enabledAvatarPacks).includes(
        'avatar-pack-cartoon',
      ),
      projection: project(state, 'host', undefined, Date.now()),
      serverNow: Date.now(),
    };
  }

  async join(body: unknown, ip: string) {
    await this.rate(`join:${ip}`, 400, 60);
    const input = joinSchema.parse(body);
    const alias = cleanAlias(input.alias);
    if (!alias) throw apiError('INVALID_PAYLOAD', 'Bí danh chưa phù hợp');
    const session = await this.prisma.session.findUnique({
      where: { joinCodeHash: hmacCode(input.code) },
    });
    if (!session) throw apiError('FORBIDDEN', 'Mã phòng không đúng');
    if (session.phase === 'FINISHED' || session.phase === 'CANCELLED')
      throw apiError('ROOM_CLOSED', 'Phòng đã đóng');
    const stateNow = session.serverState as unknown as CoreState;
    const taken = stateNow.players
      .filter((player) => !player.kicked)
      .map((player) => player.avatarId)
      .filter((id): id is string => Boolean(id));
    const packs = normalizeEnabledPacks(session.enabledAvatarPacks);
    const verdict = validateAvatarChoice(input.avatarId, packs, taken);
    if (!verdict.ok) throw apiError('INVALID_PAYLOAD', verdict.message);
    const participantId = randomUUID();
    const result = await this.dispatch({
      sessionId: session.id,
      commandId: `join-${participantId}`,
      expectedRevision: session.revision,
      type: 'JOIN',
      actorId: participantId,
      actorRole: 'system',
      payload: { alias, avatarId: input.avatarId },
    });
    if (!result.ok) throw apiError(result.error, result.message, { revision: result.revision });
    const token = signRoom({
      sub: participantId,
      sessionId: session.id,
      orgId: session.organizationId,
      role: 'player',
    });
    const sideId =
      result.state.players.find((player) => player.id === participantId)?.sideId ?? participantId;
    await this.prisma.participant.create({
      data: {
        id: participantId,
        sessionId: session.id,
        alias,
        avatarId: input.avatarId,
        studentCode: await this.rosterCode(session.organizationId, input.studentCode),
        sideId,
        teamId: result.state.players.find((p) => p.id === participantId)?.teamId,
        tokenHash: sha256(token),
      },
    });
    await this.publish(session.id, result.revision);
    return {
      token,
      participantId,
      sessionId: session.id,
      projection: project(result.state, 'player', participantId, Date.now()),
      serverNow: Date.now(),
    };
  }

  async snapshot(
    auth: TeacherCtx | RoomCtx,
    sessionId: string,
    lastSeenRevision = 0,
  ): Promise<SnapshotBody> {
    const session = await this.prisma.session.findUnique({ where: { id: sessionId } });
    if (!session) throw apiError('FORBIDDEN', 'Không thấy phòng');
    const role = await this.roleFor(
      auth,
      session.organizationId,
      session.hostUserId,
      sessionId,
      session.displayTokenHash,
    );
    const state = session.serverState as unknown as CoreState;
    const participantId = auth.kind === 'player' ? auth.participantId : undefined;
    const events = await this.prisma.gameEvent.findMany({
      where: { sessionId, revision: { gt: lastSeenRevision } },
      orderBy: { seq: 'desc' },
      take: 30,
    });
    events.reverse();
    return {
      projection: project(state, role.role, participantId, Date.now()),
      events: projectEvents(events as unknown as StoredEvent[], role.role, participantId),
      serverNow: Date.now(),
    };
  }

  async command(auth: TeacherCtx | RoomCtx, sessionId: string, body: unknown) {
    const parsed = commandBodySchema.parse(body);
    if (parsed.sessionId && parsed.sessionId !== sessionId)
      throw apiError('INVALID_PAYLOAD', 'Sai mã phòng');
    if (auth.kind === 'display') throw apiError('FORBIDDEN', 'Màn chiếu không gửi lệnh');
    const session =
      auth.kind === 'teacher'
        ? await this.prisma.session.findUnique({
            where: { id: sessionId },
            select: {
              id: true,
              hostUserId: true,
              organizationId: true,
              phase: true,
              worldId: true,
            },
          })
        : null;
    if (auth.kind === 'teacher') {
      if (!session || auth.userId !== session.hostUserId || auth.orgId !== session.organizationId) {
        throw apiError('FORBIDDEN', 'Bạn không điều khiển phòng này');
      }
    } else if (auth.sessionId !== sessionId) {
      throw apiError('FORBIDDEN', 'Token không thuộc phòng này');
    }
    const actorId = auth.kind === 'teacher' ? auth.userId : auth.participantId;
    const actorRole = auth.kind === 'teacher' ? 'host' : 'player';
    await this.rate(`cmd:${actorId}`, 40, 1);
    const result = await this.dispatch({
      sessionId,
      commandId: parsed.commandId,
      expectedRevision: parsed.expectedRevision,
      type: parsed.type,
      actorId,
      actorRole,
      payload: parsed.payload ?? {},
    });
    if (!result.ok) throw apiError(result.error, result.message, { revision: result.revision });
    if (result.state.phase === 'FINISHED' || result.state.phase === 'CANCELLED') {
      await this.prisma.participant.updateMany({ where: { sessionId }, data: { revoked: true } });
      if (result.state.phase === 'FINISHED') {
        const progress =
          session ??
          (await this.prisma.session.findUnique({
            where: { id: sessionId },
            select: { id: true, worldId: true },
          }));
        if (progress) await this.persistProgress(progress, result.state);
      }
    }
    if (parsed.type === 'KICK' && typeof parsed.payload?.participantId === 'string') {
      await this.prisma.participant
        .update({ where: { id: parsed.payload.participantId }, data: { revoked: true } })
        .catch(() => undefined);
    }
    if (['MANUAL_ASSESS', 'SKIP', 'END', 'CANCEL', 'KICK'].includes(parsed.type)) {
      await this.audit.write({
        organizationId: auth.kind === 'teacher' ? auth.orgId : (session?.organizationId ?? ''),
        actorId,
        action: `session.${parsed.type.toLowerCase()}`,
        targetType: 'session',
        targetId: sessionId,
        metadata: { commandId: parsed.commandId },
      });
    }
    if (!result.duplicate && result.state.phase === 'FINISHING') await this.finish(sessionId);
    const latest = result.state.phase === 'FINISHING' ? await this.mustSession(sessionId) : null;
    const state = (latest?.serverState as unknown as CoreState) ?? result.state;
    const role: ProjectionRole = actorRole === 'host' ? 'host' : 'player';
    return {
      ok: true,
      duplicate: result.duplicate,
      revision: state.revision,
      projection: project(
        state,
        role,
        actorRole === 'player' ? actorId : undefined,
        Date.now(),
        actorRole === 'player',
      ),
      serverNow: Date.now(),
    };
  }

  async avatarPreview(code: string) {
    const session = await this.prisma.session.findUnique({
      where: { joinCodeHash: hmacCode(code) },
    });
    if (!session) throw apiError('FORBIDDEN', 'Mã phòng không đúng');
    const state = session.serverState as unknown as CoreState;
    const taken = state.players
      .filter((player) => !player.kicked)
      .map((player) => player.avatarId)
      .filter((id): id is string => Boolean(id));
    const packs = normalizeEnabledPacks(session.enabledAvatarPacks);
    return {
      avatars: avatarChoices(packs, taken),
      cartoonEnabled: packs.includes('avatar-pack-cartoon'),
    };
  }

  async setOrgAvatarPack(teacher: TeacherCtx, body: unknown) {
    const input = avatarPackToggleSchema.parse(body);
    const enabledAvatarPacks = input.cartoon ? ['avatar-pack-cartoon'] : [];
    await this.prisma.organization.update({
      where: { id: teacher.orgId },
      data: { enabledAvatarPacks },
    });
    await this.audit.write({
      organizationId: teacher.orgId,
      actorId: teacher.userId,
      action: 'org.avatar-packs',
      targetType: 'organization',
      targetId: teacher.orgId,
      metadata: { cartoon: input.cartoon },
    });
    return { cartoon: input.cartoon };
  }

  async setSessionAvatarPack(teacher: TeacherCtx, sessionId: string, body: unknown) {
    const session = await this.owned(teacher, sessionId);
    if (session.phase !== 'LOBBY' && session.phase !== 'CREATED')
      throw apiError('INVALID_STATE', 'Chỉ đổi gói avatar khi phòng còn ở sảnh');
    const input = avatarPackToggleSchema.parse(body);
    const enabledAvatarPacks = input.cartoon ? ['avatar-pack-cartoon'] : [];
    await this.prisma.session.update({ where: { id: sessionId }, data: { enabledAvatarPacks } });
    return { cartoon: input.cartoon };
  }

  async report(teacher: TeacherCtx, sessionId: string) {
    const session = await this.prisma.session.findUnique({ where: { id: sessionId } });
    if (!session || session.organizationId !== teacher.orgId)
      throw apiError('FORBIDDEN', 'Không thấy báo cáo');
    const saved = await saveSessionReport(this.prisma, sessionId);
    return saved;
  }

  async sweepDeadlines(): Promise<void> {
    const due = await this.prisma.session.findMany({
      where: { phase: 'RUNNING', deadlineAt: { lte: new Date() } },
      take: 20,
      select: { id: true, revision: true },
    });
    for (const session of due) {
      await this.dispatch({
        sessionId: session.id,
        commandId: `timeout:${session.revision}`,
        expectedRevision: session.revision,
        type: 'TIMEOUT',
        actorId: 'system',
        actorRole: 'system',
        payload: {},
      })
        .then(async (result) => {
          if (result.ok) await this.publish(session.id, result.revision);
        })
        .catch(() => undefined);
    }
    const pending = await this.prisma.outbox.findMany({
      where: { deliveredAt: null },
      take: 30,
      orderBy: { createdAt: 'asc' },
    });
    for (const row of pending) {
      await this.redis.client.publish(
        `room:${row.sessionId}`,
        JSON.stringify({ revision: row.revision }),
      );
      await this.prisma.outbox.update({ where: { id: row.id }, data: { deliveredAt: new Date() } });
    }
  }

  private async finish(sessionId: string): Promise<void> {
    await saveSessionReport(this.prisma, sessionId);
    const session = await this.mustSession(sessionId);
    if (session.phase !== 'FINISHING') return;
    const completed = await this.dispatch({
      sessionId,
      commandId: `complete:${sessionId}`,
      expectedRevision: session.revision,
      type: 'COMPLETE',
      actorId: 'system',
      actorRole: 'system',
      payload: {},
    });
    if (completed.ok && completed.state.phase === 'FINISHED')
      await this.persistProgress(session, completed.state);
    await this.redis.reports.add(
      'materialize',
      { sessionId },
      { removeOnComplete: 50, attempts: 3 },
    );
  }

  private async applySystem(
    sessionId: string,
    type: 'ENTER_LOBBY' | 'RESTORE_WORLD',
    commandId: string,
    payload: Record<string, unknown> = {},
  ) {
    const session = await this.mustSession(sessionId);
    const result = await this.dispatch({
      sessionId,
      commandId,
      expectedRevision: session.revision,
      type,
      actorId: 'system',
      actorRole: 'system',
      payload,
    });
    if (!result.ok) throw apiError(result.error, result.message);
  }

  private async persistProgress(
    session: { id: string; worldId: string | null },
    state: CoreState,
  ): Promise<void> {
    if (session.worldId) {
      await this.prisma.world.update({
        where: { id: session.worldId },
        data: { state: { meters: state.board?.meters ?? [] } as object },
      });
    }
    const entry = await this.prisma.tournamentEntry.findFirst({ where: { sessionId: session.id } });
    if (entry) {
      const accuracy = buildReport(state).learning.accuracy;
      await this.prisma.tournamentEntry.update({
        where: { id: entry.id },
        data: { score: accuracy == null ? 0 : Math.round(accuracy * 100) },
      });
    }
  }

  async transfer(teacher: TeacherCtx, sessionId: string, email: string) {
    const session = await this.owned(teacher, sessionId);
    const user = await this.prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
    if (!user) throw apiError('INVALID_PAYLOAD', 'Không thấy người nhận');
    const membership = await this.prisma.membership.findUnique({
      where: { organizationId_userId: { organizationId: teacher.orgId, userId: user.id } },
    });
    if (
      !membership ||
      membership.status !== 'ACTIVE' ||
      !['TEACHER', 'ADMIN'].includes(membership.role)
    ) {
      throw apiError('FORBIDDEN', 'Chỉ chuyển cho giáo viên đang hoạt động trong trường');
    }
    await this.prisma.session.update({ where: { id: sessionId }, data: { hostUserId: user.id } });
    await this.audit.write({
      organizationId: teacher.orgId,
      actorId: teacher.userId,
      action: 'session.transfer',
      targetType: 'session',
      targetId: sessionId,
      metadata: { toUserId: user.id },
    });
    return { hostUserId: user.id };
  }

  private async rosterCode(
    organizationId: string,
    code: string | undefined,
  ): Promise<string | null> {
    if (!code) return null;
    const student = await this.prisma.rosterStudent.findUnique({
      where: { organizationId_internalCode: { organizationId, internalCode: code } },
    });
    return student ? student.internalCode : null;
  }

  private dispatch(command: GameCommand) {
    return enqueueRoomCommand(this.prisma, command, (id, revision) => {
      void this.redis.client.publish(`room:${id}`, JSON.stringify({ revision }));
    });
  }

  private async publish(sessionId: string, revision: number): Promise<void> {
    await this.redis.client.publish(`room:${sessionId}`, JSON.stringify({ revision }));
    await this.prisma.outbox.updateMany({
      where: { sessionId, revision, deliveredAt: null },
      data: { deliveredAt: new Date() },
    });
  }

  private async rate(key: string, limit: number, seconds: number): Promise<void> {
    const count = await this.redis.client.incr(`rate:${key}`);
    if (count === 1) await this.redis.client.expire(`rate:${key}`, seconds);
    if (count > limit) throw apiError('RATE_LIMITED', 'Thao tác quá nhanh, hãy chờ một chút');
  }

  private async owned(teacher: TeacherCtx, sessionId: string) {
    const session = await this.mustSession(sessionId);
    if (session.organizationId !== teacher.orgId || session.hostUserId !== teacher.userId) {
      throw apiError('FORBIDDEN', 'Không thấy phòng');
    }
    return session;
  }

  private async mustSession(sessionId: string) {
    const session = await this.prisma.session.findUnique({ where: { id: sessionId } });
    if (!session) throw apiError('FORBIDDEN', 'Không thấy phòng');
    return session;
  }

  private async roleFor(
    auth: TeacherCtx | RoomCtx,
    orgId: string,
    hostUserId: string,
    sessionId: string,
    displayHash: string,
  ): Promise<{ role: ProjectionRole }> {
    if (auth.kind === 'teacher') {
      if (auth.orgId !== orgId || auth.userId !== hostUserId)
        throw apiError('FORBIDDEN', 'Không thấy phòng');
      return { role: 'host' };
    }
    if (auth.sessionId !== sessionId) throw apiError('FORBIDDEN', 'Token không thuộc phòng này');
    if (auth.kind === 'display') {
      if (sha256(auth.token) !== displayHash)
        throw apiError('AUTH_REQUIRED', 'Token màn chiếu không hợp lệ');
      return { role: 'display' };
    }
    const participant = await this.prisma.participant.findUnique({
      where: { id: auth.participantId },
    });
    if (!participant || participant.revoked || participant.tokenHash !== sha256(auth.token)) {
      throw apiError('AUTH_REQUIRED', 'Phiên học sinh đã bị thu hồi');
    }
    return { role: 'player' };
  }
}
