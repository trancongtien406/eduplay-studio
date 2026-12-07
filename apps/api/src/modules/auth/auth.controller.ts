import { randomBytes, randomUUID } from 'node:crypto';
import { type StaffRole, avatarPackToggleSchema, canManageSchool, loginSchema, signupSchema } from '@eduplay/contracts';
import { normalizeEnabledPacks } from '@eduplay/game-templates';
import { Body, Controller, Get, Patch, Post, Req, Res } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import type { Request, Response } from 'express';
import { sha256 } from '../../common/crypto.js';
import { apiError, teacherFromRequest } from '../../common/http.js';
import { PrismaService } from '../../common/prisma.service.js';
import { RedisService } from '../../common/redis.service.js';
import { signTeacher } from '../../common/tokens.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Post('signup')
  async signup(@Req() req: Request, @Body() body: unknown, @Res({ passthrough: true }) res: Response) {
    await this.limit(`signup-ip:${req.ip || 'local'}`, 10, 60);
    const input = signupSchema.parse(body);
    const email = input.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw apiError('INVALID_PAYLOAD', 'Email đã được dùng');
    const user = await this.prisma.user.create({
      data: { email, name: input.name.trim(), passwordHash: await bcrypt.hash(input.password, 10) },
    });
    const org = await this.prisma.organization.create({ data: { name: input.organizationName.trim() } });
    const membership = await this.prisma.membership.create({ data: { organizationId: org.id, userId: user.id, role: 'TEACHER' } });
    await this.issueSession(res, user.id, user.name, membership.organizationId, membership.role as StaffRole);
    return { id: user.id, name: user.name, email: user.email, organizationId: org.id, organizationName: org.name, role: membership.role };
  }

  @Post('login')
  async login(@Req() req: Request, @Body() body: unknown, @Res({ passthrough: true }) res: Response) {
    const input = loginSchema.parse(body);
    const email = input.email.trim().toLowerCase();
    await this.limit(`login-email:${email}`, 10, 60);
    await this.limit(`login-ip:${req.ip || 'local'}`, 40, 60);
    const user = await this.prisma.user.findUnique({ where: { email }, include: { memberships: { include: { organization: true } } } });
    if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
      throw apiError('AUTH_REQUIRED', 'Email hoặc mật khẩu chưa đúng');
    }
    const membership = user.memberships.find((item) => item.status === 'ACTIVE');
    if (!membership) throw apiError('FORBIDDEN', 'Tài khoản chưa thuộc tổ chức');
    await this.issueSession(res, user.id, user.name, membership.organizationId, membership.role as StaffRole);
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      organizationId: membership.organizationId,
      organizationName: membership.organization.name,
      role: membership.role,
    };
  }

  @Post('refresh')
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const presented = req.cookies?.ep_refresh as string | undefined;
    if (!presented) throw apiError('AUTH_REQUIRED', 'Cần đăng nhập lại');
    const row = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: sha256(presented) },
      include: { user: { include: { memberships: true } } },
    });
    if (!row) throw apiError('AUTH_REQUIRED', 'Phiên không còn hiệu lực');
    if (row.revokedAt) {
      await this.prisma.refreshToken.updateMany({ where: { familyId: row.familyId, revokedAt: null }, data: { revokedAt: new Date() } });
      this.clearSession(res);
      throw apiError('AUTH_REQUIRED', 'Phiên đã bị thu hồi vì dùng lại mã cũ');
    }
    if (row.expiresAt.getTime() <= Date.now()) throw apiError('AUTH_REQUIRED', 'Phiên đã hết hạn');
    const membership = row.user.memberships.find((item) => item.status === 'ACTIVE');
    if (!membership) throw apiError('FORBIDDEN', 'Tài khoản chưa thuộc tổ chức');
    await this.prisma.refreshToken.update({ where: { id: row.id }, data: { revokedAt: new Date() } });
    const next = randomBytes(32).toString('base64url');
    await this.prisma.refreshToken.create({
      data: { userId: row.userId, familyId: row.familyId, tokenHash: sha256(next), expiresAt: row.expiresAt },
    });
    this.writeCookies(res, signTeacher({ userId: row.userId, orgId: membership.organizationId, name: row.user.name, staffRole: membership.role as StaffRole }), next);
    return { ok: true };
  }

  @Post('logout')
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const presented = req.cookies?.ep_refresh as string | undefined;
    if (presented) {
      const row = await this.prisma.refreshToken.findUnique({ where: { tokenHash: sha256(presented) } });
      if (row) await this.prisma.refreshToken.updateMany({ where: { familyId: row.familyId, revokedAt: null }, data: { revokedAt: new Date() } });
    }
    this.clearSession(res);
    return { ok: true };
  }

  @Get('me')
  async me(@Req() req: Request) {
    const teacher = teacherFromRequest(req);
    const user = await this.prisma.user.findUnique({ where: { id: teacher.userId } });
    const org = await this.prisma.organization.findUnique({ where: { id: teacher.orgId } });
    if (!user || !org) throw apiError('AUTH_REQUIRED', 'Phiên không còn hiệu lực');
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      organizationId: org.id,
      organizationName: org.name,
      role: teacher.staffRole,
      cartoonAvatars: normalizeEnabledPacks(org.enabledAvatarPacks).includes('avatar-pack-cartoon'),
      retentionDays: org.retentionDays,
    };
  }

  @Patch('avatar-packs')
  async packs(@Req() req: Request, @Body() body: unknown) {
    const teacher = teacherFromRequest(req);
    if (!canManageSchool(teacher.staffRole)) throw apiError('FORBIDDEN', 'Chỉ quản trị trường đổi gói avatar của cả trường');
    const input = avatarPackToggleSchema.parse(body);
    const enabledAvatarPacks = input.cartoon ? ['avatar-pack-cartoon'] : [];
    await this.prisma.organization.update({ where: { id: teacher.orgId }, data: { enabledAvatarPacks } });
    return { cartoon: input.cartoon };
  }

  private async limit(key: string, max: number, seconds: number): Promise<void> {
    const count = await this.redis.client.incr(`rate:${key}`);
    if (count === 1) await this.redis.client.expire(`rate:${key}`, seconds);
    if (count > max) throw apiError('RATE_LIMITED', 'Thử lại sau một lúc');
  }

  private async issueSession(res: Response, userId: string, name: string, orgId: string, staffRole: StaffRole): Promise<void> {
    const refresh = randomBytes(32).toString('base64url');
    await this.prisma.refreshToken.create({
      data: {
        userId,
        familyId: randomUUID(),
        tokenHash: sha256(refresh),
        expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      },
    });
    this.writeCookies(res, signTeacher({ userId, orgId, name, staffRole }), refresh);
  }

  private writeCookies(res: Response, access: string, refresh: string): void {
    const secure = process.env.COOKIE_SECURE === 'true';
    res.cookie('ep_session', access, { httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: 15 * 60 * 1000 });
    res.cookie('ep_refresh', refresh, { httpOnly: true, sameSite: 'lax', secure, path: '/v1/auth', maxAge: 14 * 24 * 60 * 60 * 1000 });
    res.cookie('ep_csrf', randomBytes(18).toString('hex'), { httpOnly: false, sameSite: 'lax', secure, path: '/', maxAge: 14 * 24 * 60 * 60 * 1000 });
  }

  private clearSession(res: Response): void {
    res.clearCookie('ep_session', { path: '/' });
    res.clearCookie('ep_refresh', { path: '/v1/auth' });
    res.clearCookie('ep_csrf', { path: '/' });
  }
}
