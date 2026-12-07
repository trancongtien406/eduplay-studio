import type { ErrorCode, StaffRole } from '@eduplay/contracts';
import { HttpException, HttpStatus } from '@nestjs/common';
import type { Request } from 'express';
import { type RoomToken, type TeacherToken, verifyToken } from './tokens.js';

const STATUS: Record<ErrorCode, number> = {
  AUTH_REQUIRED: HttpStatus.UNAUTHORIZED,
  FORBIDDEN: HttpStatus.FORBIDDEN,
  ROOM_CLOSED: HttpStatus.CONFLICT,
  INVALID_STATE: HttpStatus.CONFLICT,
  DEADLINE_PASSED: HttpStatus.CONFLICT,
  REVISION_CONFLICT: HttpStatus.CONFLICT,
  INVALID_PAYLOAD: HttpStatus.BAD_REQUEST,
  RATE_LIMITED: HttpStatus.TOO_MANY_REQUESTS,
};

export function apiError(
  error: ErrorCode,
  message: string,
  extra?: Record<string, unknown>,
): HttpException {
  return new HttpException({ error, message, ...extra }, STATUS[error]);
}

const STAFF: StaffRole[] = ['TEACHER', 'COAUTHOR', 'ADMIN', 'PLATFORM'];

export interface TeacherCtx {
  kind: 'teacher';
  userId: string;
  orgId: string;
  name: string;
  staffRole: StaffRole;
}

export interface RoomCtx {
  kind: 'player' | 'display';
  sessionId: string;
  participantId: string;
  orgId: string;
  token: string;
}

export function readBearer(req: Request): string | null {
  const header = req.header('authorization');
  if (header?.startsWith('Bearer ')) return header.slice(7).trim();
  return null;
}

export function readCookieToken(req: Request): string | null {
  const cookies = (req as Request & { cookies?: Record<string, string> }).cookies;
  return cookies?.ep_session ?? null;
}

export function teacherFromRequest(req: Request): TeacherCtx {
  const token = readCookieToken(req) ?? readBearer(req);
  if (!token) throw apiError('AUTH_REQUIRED', 'Cần đăng nhập');
  try {
    const payload = verifyToken(token) as TeacherToken;
    if (!STAFF.includes(payload.role))
      throw apiError('FORBIDDEN', 'Không phải tài khoản nhà trường');
    return {
      kind: 'teacher',
      userId: payload.sub,
      orgId: payload.orgId,
      name: payload.name,
      staffRole: payload.role,
    };
  } catch (error) {
    if (error instanceof HttpException) throw error;
    throw apiError('AUTH_REQUIRED', 'Phiên đăng nhập không còn hiệu lực');
  }
}

export function roomFromRequest(req: Request): RoomCtx | null {
  const token = readBearer(req);
  if (!token) return null;
  try {
    const payload = verifyToken(token) as RoomToken;
    if (payload.role !== 'player' && payload.role !== 'display') return null;
    return {
      kind: payload.role,
      sessionId: payload.sid,
      participantId: payload.sub,
      orgId: payload.orgId,
      token,
    };
  } catch {
    return null;
  }
}
