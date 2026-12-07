import { Body, Controller, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import { type RoomCtx, type TeacherCtx, apiError, roomFromRequest, teacherFromRequest } from '../../common/http';
import { SessionsService } from './sessions.service';

@Controller('sessions')
export class SessionsController {
  constructor(private readonly sessions: SessionsService) {}

  @Get('avatars')
  avatars(@Query('code') code = '') {
    return this.sessions.avatarPreview(code);
  }

  @Post('join')
  join(@Req() req: Request, @Body() body: unknown) {
    const ip = req.ip || req.header('x-forwarded-for') || 'local';
    return this.sessions.join(body, String(ip));
  }

  @Post()
  create(@Req() req: Request, @Body() body: unknown) {
    return this.sessions.create(teacherFromRequest(req), body);
  }

  @Get()
  list(@Req() req: Request) {
    return this.sessions.list(teacherFromRequest(req));
  }

  @Get(':id')
  host(@Req() req: Request, @Param('id') id: string) {
    return this.sessions.hostView(teacherFromRequest(req), id);
  }

  @Get(':id/snapshot')
  snapshot(@Req() req: Request, @Param('id') id: string, @Query('lastSeenRevision') lastSeenRevision?: string) {
    return this.sessions.snapshot(actor(req), id, Number(lastSeenRevision ?? 0) || 0);
  }

  @Patch(':id/avatar-packs')
  avatarPacks(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.sessions.setSessionAvatarPack(teacherFromRequest(req), id, body);
  }

  @Post(':id/transfer')
  transfer(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    const input = z.object({ email: z.string().email() }).parse(body);
    return this.sessions.transfer(teacherFromRequest(req), id, input.email);
  }

  @Post(':id/commands')
  command(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.sessions.command(actor(req), id, body);
  }
}

@Controller('reports')
export class ReportsController {
  constructor(private readonly sessions: SessionsService) {}

  @Get(':sessionId')
  report(@Req() req: Request, @Param('sessionId') sessionId: string) {
    return this.sessions.report(teacherFromRequest(req), sessionId);
  }
}

function actor(req: Request): TeacherCtx | RoomCtx {
  const room = roomFromRequest(req);
  if (room) return room;
  try {
    return teacherFromRequest(req);
  } catch {
    throw apiError('AUTH_REQUIRED', 'Cần đăng nhập hoặc token phòng');
  }
}
