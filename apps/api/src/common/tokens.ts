import type { StaffRole } from '@eduplay/contracts';
import jwt from 'jsonwebtoken';

const secret = () => process.env.JWT_SECRET || 'dev-only-change-me-please-32b';

export interface TeacherToken {
  sub: string;
  orgId: string;
  name: string;
  role: StaffRole;
}

export interface RoomToken {
  sub: string;
  sid: string;
  orgId: string;
  role: 'player' | 'display';
}

export function signTeacher(input: {
  userId: string;
  orgId: string;
  name: string;
  staffRole: StaffRole;
}): string {
  return jwt.sign(
    { sub: input.userId, orgId: input.orgId, name: input.name, role: input.staffRole },
    secret(),
    { expiresIn: '15m' },
  );
}

export function signRoom(input: {
  sub: string;
  sessionId: string;
  orgId: string;
  role: 'player' | 'display';
}): string {
  return jwt.sign(
    { sub: input.sub, sid: input.sessionId, orgId: input.orgId, role: input.role },
    secret(),
    { expiresIn: '6h' },
  );
}

export function verifyToken(token: string): TeacherToken | RoomToken {
  return jwt.verify(token, secret()) as TeacherToken | RoomToken;
}
