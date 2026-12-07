import { type CoreState, project } from '@eduplay/game-core';
import type { OnModuleInit } from '@nestjs/common';
import { ConnectedSocket, MessageBody, type OnGatewayConnection, SubscribeMessage, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { sha256 } from '../../common/crypto.js';
import { PrismaService } from '../../common/prisma.service.js';
import { RedisService } from '../../common/redis.service.js';
import { verifyToken } from '../../common/tokens.js';
import { SessionsService } from './sessions.service.js';

interface SocketAuth {
  role: 'host' | 'player' | 'display';
  sessionId?: string;
  participantId?: string;
  userId?: string;
  orgId: string;
  token?: string;
}

@WebSocketGateway({ cors: { origin: true, credentials: true } })
export class SessionGateway implements OnGatewayConnection, OnModuleInit {
  @WebSocketServer() server!: Server;

  constructor(
    private readonly sessions: SessionsService,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async onModuleInit(): Promise<void> {
    const sub = this.redis.duplicate();
    await sub.psubscribe('room:*');
    sub.on('pmessage', (_pattern: string, channel: string) => {
      const sessionId = channel.slice('room:'.length);
      void this.fanout(sessionId);
    });
    setInterval(() => {
      void this.sessions.sweepDeadlines();
    }, 1000);
  }

  async handleConnection(socket: Socket): Promise<void> {
    const auth = await this.identify(socket);
    if (!auth) {
      socket.disconnect();
      return;
    }
    socket.data.auth = auth;
    socket.emit('clock.sync', { serverNow: Date.now() });
  }

  @SubscribeMessage('room.subscribe')
  async subscribe(@ConnectedSocket() socket: Socket, @MessageBody() body: { sessionId?: string; lastSeenRevision?: number }) {
    const auth = socket.data.auth as SocketAuth | undefined;
    if (!auth || !body.sessionId) return { error: 'AUTH_REQUIRED' };
    if (auth.sessionId && auth.sessionId !== body.sessionId) return { error: 'FORBIDDEN' };
    socket.join(`session:${body.sessionId}`);
    const snap = await this.snapshot(auth, body.sessionId, body.lastSeenRevision ?? 0);
    socket.emit('room.snapshot', snap);
    socket.emit('presence.changed', { sessionId: body.sessionId, sockets: (await this.server.in(`session:${body.sessionId}`).fetchSockets()).length });
    return { ok: true };
  }

  @SubscribeMessage('room.sync')
  sync(@ConnectedSocket() socket: Socket, @MessageBody() body: { sessionId?: string; lastSeenRevision?: number }) {
    return this.subscribe(socket, body);
  }

  @SubscribeMessage('command.submit')
  async command(@ConnectedSocket() socket: Socket, @MessageBody() body: { sessionId?: string }) {
    const auth = socket.data.auth as SocketAuth | undefined;
    if (!auth || !body.sessionId) {
      socket.emit('command.error', { error: 'AUTH_REQUIRED', message: 'Cần đăng nhập' });
      return;
    }
    try {
      const actor = await this.toActor(auth, body.sessionId);
      const result = await this.sessions.command(actor, body.sessionId, body);
      socket.emit('command.ack', { revision: result.revision, duplicate: result.duplicate });
    } catch (error) {
      const response = (error as { getResponse?: () => unknown }).getResponse?.() ?? { error: 'INVALID_STATE', message: 'Không gửi được lệnh' };
      socket.emit('command.error', response);
    }
  }

  private async fanout(sessionId: string): Promise<void> {
    const session = await this.prisma.session.findUnique({ where: { id: sessionId } });
    if (!session) return;
    const state = session.serverState as unknown as CoreState;
    const sockets = await this.server.in(`session:${sessionId}`).fetchSockets();
    for (const socket of sockets) {
      const auth = socket.data.auth as SocketAuth | undefined;
      if (!auth) continue;
      const projection = project(state, auth.role, auth.participantId, Date.now());
      socket.emit('room.delta', { revision: projection.revision, projection, serverNow: Date.now() });
      socket.emit('clock.sync', { serverNow: Date.now() });
    }
  }

  private async snapshot(auth: SocketAuth, sessionId: string, lastSeenRevision: number) {
    const actor = await this.toActor(auth, sessionId);
    return this.sessions.snapshot(actor, sessionId, lastSeenRevision);
  }

  private async toActor(auth: SocketAuth, sessionId: string) {
    if (auth.role === 'host' && auth.userId) {
      return { kind: 'teacher' as const, userId: auth.userId, orgId: auth.orgId, name: '', staffRole: 'TEACHER' as const };
    }
    return {
      kind: auth.role as 'player' | 'display',
      sessionId,
      participantId: auth.participantId ?? 'display',
      orgId: auth.orgId,
      token: auth.token ?? '',
    };
  }

  private async identify(socket: Socket): Promise<SocketAuth | null> {
    const cookie = socket.handshake.headers.cookie ?? '';
    const cookieToken = /(?:^|; )ep_session=([^;]+)/.exec(cookie)?.[1];
    const bearer = typeof socket.handshake.auth?.token === 'string' ? socket.handshake.auth.token : null;
    const raw = bearer || (cookieToken ? decodeURIComponent(cookieToken) : null);
    if (!raw) return null;
    try {
      const payload = verifyToken(raw);
      if (payload.role === 'TEACHER' || payload.role === 'COAUTHOR' || payload.role === 'ADMIN') {
        return { role: 'host', userId: payload.sub, orgId: payload.orgId };
      }
      if (payload.role === 'display' && 'sid' in payload) {
        const session = await this.prisma.session.findUnique({ where: { id: payload.sid } });
        if (!session || sha256(raw) !== session.displayTokenHash) return null;
        return { role: 'display', sessionId: payload.sid, orgId: payload.orgId, token: raw, participantId: 'display' };
      }
      if (payload.role !== 'player' || !('sid' in payload)) return null;
      const participant = await this.prisma.participant.findUnique({ where: { id: payload.sub } });
      if (!participant || participant.revoked || participant.tokenHash !== sha256(raw)) return null;
      return { role: 'player', sessionId: payload.sid, participantId: payload.sub, orgId: payload.orgId, token: raw };
    } catch {
      return null;
    }
  }
}
