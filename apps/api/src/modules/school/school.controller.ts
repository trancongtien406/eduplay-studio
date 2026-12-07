import { randomBytes } from 'node:crypto';
import { type LearningItem, canManageSchool, itemMatchesSpec, learningItemSchema } from '@eduplay/contracts';
import type { Prisma } from '@eduplay/db';
import { gradeItem as grade } from '@eduplay/game-core';
import { defaultConfig, getPlayableTemplate } from '@eduplay/game-templates';
import { Body, Controller, Get, Param, Patch, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import { encryptSecret, sha256 } from '../../common/crypto';
import { apiError, teacherFromRequest } from '../../common/http';
import { PrismaService } from '../../common/prisma.service';
import { assertRights } from '../../common/rights';
import { AuditService } from '../audit/audit.service';

const teacherSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(8).max(200),
  role: z.enum(['TEACHER', 'COAUTHOR']),
});

const classSchema = z.object({ name: z.string().min(2).max(80) });
const studentSchema = z.object({
  displayName: z.string().min(2).max(80),
  internalCode: z.string().regex(/^[A-Za-z0-9-]{2,20}$/),
});
const retentionSchema = z.object({ days: z.number().int().min(7).max(3650) });
const shareSchema = z.object({
  contentSetId: z.string().min(1),
  email: z.string().email(),
  canEdit: z.boolean().default(true),
  canPublish: z.boolean().default(false),
  canHost: z.boolean().default(false),
});
const assignmentSchema = z.object({
  classId: z.string().min(1),
  contentVersionId: z.string().min(1),
  templateId: z.string().min(1),
  title: z.string().min(2).max(160),
  deadlineAt: z.string().datetime().optional(),
});

@Controller()
export class SchoolController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Get('admin/overview')
  async overview(@Req() req: Request) {
    const admin = this.admin(req);
    const [teachers, classes, org] = await Promise.all([
      this.prisma.membership.findMany({
        where: { organizationId: admin.orgId },
        include: { user: true },
        orderBy: { user: { name: 'asc' } },
      }),
      this.prisma.classGroup.findMany({
        where: { organizationId: admin.orgId },
        include: { students: { orderBy: { displayName: 'asc' } } },
        orderBy: { name: 'asc' },
      }),
      this.prisma.organization.findUnique({ where: { id: admin.orgId } }),
    ]);
    return {
      retentionDays: org?.retentionDays ?? 365,
      cartoonAvatars: Array.isArray(org?.enabledAvatarPacks) ? (org?.enabledAvatarPacks as string[]).includes('avatar-pack-cartoon') : true,
      teachers: teachers.map((row) => ({
        userId: row.userId,
        name: row.user.name,
        email: row.user.email,
        role: row.role,
        status: row.status,
      })),
      classes: classes.map((row) => ({
        id: row.id,
        name: row.name,
        students: row.students.map((student) => ({ id: student.id, displayName: student.displayName, internalCode: student.internalCode })),
      })),
    };
  }

  @Post('admin/teachers')
  async addTeacher(@Req() req: Request, @Body() body: unknown) {
    const admin = this.admin(req);
    const input = teacherSchema.parse(body);
    const email = input.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      const other = await this.prisma.membership.findFirst({ where: { userId: existing.id, organizationId: { not: admin.orgId } } });
      if (other) throw apiError('FORBIDDEN', 'Email đã thuộc trường khác');
    }
    const bcrypt = await import('bcryptjs');
    const user = existing ?? (await this.prisma.user.create({
      data: { email, name: input.name.trim(), passwordHash: await bcrypt.hash(input.password, 10) },
    }));
    const membership = await this.prisma.membership.upsert({
      where: { organizationId_userId: { organizationId: admin.orgId, userId: user.id } },
      create: { organizationId: admin.orgId, userId: user.id, role: input.role, status: 'ACTIVE' },
      update: { role: input.role, status: 'ACTIVE' },
    });
    await this.audit.write({
      organizationId: admin.orgId,
      actorId: admin.userId,
      action: 'admin.teacher',
      targetType: 'user',
      targetId: user.id,
      metadata: { role: input.role },
    });
    return { userId: user.id, role: membership.role };
  }

  @Patch('admin/teachers/:userId')
  async patchTeacher(@Req() req: Request, @Param('userId') userId: string, @Body() body: unknown) {
    const admin = this.admin(req);
    const input = z.object({ role: z.enum(['TEACHER', 'COAUTHOR', 'ADMIN']).optional(), status: z.enum(['ACTIVE', 'DISABLED']).optional() }).parse(body);
    if (userId === admin.userId && input.role && input.role !== 'ADMIN') throw apiError('INVALID_STATE', 'Không tự bỏ quyền quản trị');
    const membership = await this.prisma.membership.findUnique({ where: { organizationId_userId: { organizationId: admin.orgId, userId } } });
    if (!membership) throw apiError('FORBIDDEN', 'Không thấy giáo viên trong trường');
    const updated = await this.prisma.membership.update({
      where: { id: membership.id },
      data: { role: input.role, status: input.status },
    });
    return { userId, role: updated.role, status: updated.status };
  }

  @Post('admin/classes')
  async addClass(@Req() req: Request, @Body() body: unknown) {
    const admin = this.admin(req);
    const input = classSchema.parse(body);
    const created = await this.prisma.classGroup.create({ data: { organizationId: admin.orgId, name: input.name.trim() } });
    return { id: created.id, name: created.name };
  }

  @Post('admin/classes/:id/students')
  async addStudent(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    const admin = this.admin(req);
    const input = studentSchema.parse(body);
    if (input.displayName.includes('@') || /\d{8,}/.test(input.displayName)) {
      throw apiError('INVALID_PAYLOAD', 'Không lưu email, số điện thoại hay ngày sinh');
    }
    const room = await this.prisma.classGroup.findFirst({ where: { id, organizationId: admin.orgId } });
    if (!room) throw apiError('FORBIDDEN', 'Không thấy lớp');
    const student = await this.prisma.rosterStudent.create({
      data: {
        organizationId: admin.orgId,
        classId: id,
        displayName: input.displayName.trim(),
        internalCode: input.internalCode,
      },
    });
    return { id: student.id, displayName: student.displayName, internalCode: student.internalCode };
  }

  @Patch('admin/retention')
  async retention(@Req() req: Request, @Body() body: unknown) {
    const admin = this.admin(req);
    const input = retentionSchema.parse(body);
    await this.prisma.organization.update({ where: { id: admin.orgId }, data: { retentionDays: input.days } });
    await this.audit.write({
      organizationId: admin.orgId,
      actorId: admin.userId,
      action: 'admin.retention',
      targetType: 'organization',
      targetId: admin.orgId,
      metadata: { days: input.days },
    });
    return { days: input.days };
  }

  @Post('admin/retention/apply')
  async applyRetention(@Req() req: Request) {
    const admin = this.admin(req);
    const org = await this.prisma.organization.findUnique({ where: { id: admin.orgId } });
    const days = org?.retentionDays ?? 365;
    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const sessions = await this.prisma.session.findMany({
      where: { organizationId: admin.orgId, phase: { in: ['FINISHED', 'CANCELLED'] }, updatedAt: { lt: cutoff } },
      select: { id: true },
    });
    const ids = sessions.map((session) => session.id);
    if (ids.length) {
      await this.prisma.participant.updateMany({ where: { sessionId: { in: ids } }, data: { alias: 'Ẩn danh', studentCode: null } });
      await this.prisma.attempt.updateMany({ where: { sessionId: { in: ids } }, data: { answer: {} as Prisma.InputJsonValue } });
    }
    await this.audit.write({
      organizationId: admin.orgId,
      actorId: admin.userId,
      action: 'admin.retention.apply',
      targetType: 'organization',
      targetId: admin.orgId,
      metadata: { sessions: ids.length, days },
    });
    return { anonymizedSessions: ids.length, days };
  }

  @Get('admin/reports')
  async reports(@Req() req: Request) {
    const admin = this.admin(req);
    return this.classReport(admin.orgId, null);
  }

  @Get('classes/:id/report')
  async classTeacherReport(@Req() req: Request, @Param('id') id: string) {
    const teacher = teacherFromRequest(req);
    const room = await this.prisma.classGroup.findFirst({ where: { id, organizationId: teacher.orgId } });
    if (!room) throw apiError('FORBIDDEN', 'Không thấy lớp');
    const report = await this.classReport(teacher.orgId, teacher.staffRole === 'ADMIN' ? null : teacher.userId);
    return report.find((entry) => entry.id === id) ?? { id, name: room.name, students: [] };
  }

  @Get('classes')
  async classes(@Req() req: Request) {
    const teacher = teacherFromRequest(req);
    const rows = await this.prisma.classGroup.findMany({
      where: { organizationId: teacher.orgId },
      include: { students: { orderBy: { displayName: 'asc' } }, _count: { select: { assignments: true } } },
      orderBy: { name: 'asc' },
    });
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      assignmentCount: row._count.assignments,
      students: row.students.map((student) => ({ displayName: student.displayName, internalCode: student.internalCode })),
    }));
  }

  @Post('shares')
  async share(@Req() req: Request, @Body() body: unknown) {
    const teacher = teacherFromRequest(req);
    const input = shareSchema.parse(body);
    const set = await this.prisma.contentSet.findFirst({ where: { id: input.contentSetId, organizationId: teacher.orgId } });
    if (!set) throw apiError('FORBIDDEN', 'Không thấy bộ nội dung');
    if (teacher.staffRole !== 'ADMIN' && set.ownerId !== teacher.userId) {
      throw apiError('FORBIDDEN', 'Chỉ chủ bộ nội dung hoặc quản trị trường được chia sẻ');
    }
    const user = await this.prisma.user.findUnique({ where: { email: input.email.trim().toLowerCase() } });
    if (!user) throw apiError('INVALID_PAYLOAD', 'Chưa có tài khoản với email này trong hệ thống');
    const membership = await this.prisma.membership.findUnique({
      where: { organizationId_userId: { organizationId: teacher.orgId, userId: user.id } },
    });
    if (!membership || membership.status !== 'ACTIVE') throw apiError('FORBIDDEN', 'Người này không thuộc trường');
    const grant = await this.prisma.contentGrant.upsert({
      where: { contentSetId_userId: { contentSetId: set.id, userId: user.id } },
      create: { contentSetId: set.id, userId: user.id, canEdit: input.canEdit, canPublish: input.canPublish, canHost: input.canHost },
      update: { canEdit: input.canEdit, canPublish: input.canPublish, canHost: input.canHost },
    });
    await this.audit.write({
      organizationId: teacher.orgId,
      actorId: teacher.userId,
      action: 'content.share',
      targetType: 'contentSet',
      targetId: set.id,
      metadata: { userId: user.id, canEdit: grant.canEdit, canPublish: grant.canPublish, canHost: grant.canHost },
    });
    return { userId: user.id, canEdit: grant.canEdit, canPublish: grant.canPublish, canHost: grant.canHost };
  }

  @Post('assignments')
  async assign(@Req() req: Request, @Body() body: unknown) {
    const teacher = teacherFromRequest(req);
    const input = assignmentSchema.parse(body);
    const version = await this.prisma.contentVersion.findUnique({ where: { id: input.contentVersionId }, include: { contentSet: true } });
    if (!version || version.contentSet.organizationId !== teacher.orgId) throw apiError('FORBIDDEN', 'Không thấy bản nội dung');
    await assertRights(this.prisma, teacher, version.contentSet, 'host');
    const room = await this.prisma.classGroup.findFirst({ where: { id: input.classId, organizationId: teacher.orgId } });
    if (!room) throw apiError('FORBIDDEN', 'Không thấy lớp');
    const template = getPlayableTemplate(input.templateId);
    const snapshot = version.snapshot as { items?: LearningItem[] };
    if (!snapshot.items?.length || snapshot.items.some((item) => !itemMatchesSpec(learningItemSchema.parse(item)))) {
      throw apiError('INVALID_PAYLOAD', 'Bản nội dung chưa có câu hợp lệ');
    }
    const config = defaultConfig();
    const game = await this.prisma.gameDefinition.create({
      data: {
        organizationId: teacher.orgId,
        ownerId: teacher.userId,
        title: input.title,
        templateId: template.id,
        templateVersion: template.version,
        contentVersionId: version.id,
        config: config as unknown as Prisma.InputJsonValue,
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
        config: config as unknown as Prisma.InputJsonValue,
        contentSnapshot: version.snapshot as Prisma.InputJsonValue,
      },
    });
    const token = randomBytes(18).toString('base64url');
    const assignment = await this.prisma.assignment.create({
      data: {
        organizationId: teacher.orgId,
        classId: room.id,
        gameVersionId: published.id,
        createdBy: teacher.userId,
        title: input.title,
        deadlineAt: input.deadlineAt ? new Date(input.deadlineAt) : null,
        tokenHash: hmacPractice(token),
        tokenEnc: encryptSecret(token),
      },
    });
    return { id: assignment.id, path: `/practice/${token}` };
  }

  @Get('practice/:token')
  async practice(@Param('token') token: string) {
    const assignment = await this.assignmentByToken(token);
    const students = await this.prisma.rosterStudent.findMany({
      where: { classId: assignment.classId },
      orderBy: { displayName: 'asc' },
    });
    const closed = assignment.deadlineAt ? assignment.deadlineAt.getTime() < Date.now() : false;
    return {
      title: assignment.title,
      deadlineAt: assignment.deadlineAt,
      closed,
      notice: 'Chỉ dùng mã học sinh nội bộ. Không nhập email, số điện thoại hay ngày sinh.',
      students: students.map((student) => ({ displayName: student.displayName, internalCode: student.internalCode })),
    };
  }

  @Post('practice/:token/start')
  async startPractice(@Param('token') token: string, @Body() body: unknown) {
    const assignment = await this.assignmentByToken(token);
    if (assignment.deadlineAt && assignment.deadlineAt.getTime() < Date.now()) {
      throw apiError('DEADLINE_PASSED', 'Đã hết hạn bài tự luyện');
    }
    const input = z.object({ internalCode: z.string().regex(/^[A-Za-z0-9-]{2,20}$/) }).parse(body);
    const student = await this.prisma.rosterStudent.findFirst({
      where: { classId: assignment.classId, internalCode: input.internalCode },
    });
    if (!student) throw apiError('FORBIDDEN', 'Mã không thuộc lớp này');
    const attempt = await this.prisma.practiceAttempt.create({
      data: { assignmentId: assignment.id, studentCode: student.internalCode, displayName: student.displayName },
    });
    return { attemptId: attempt.id, displayName: student.displayName, questions: (await this.questions(assignment.gameVersionId)).map((item) => this.publicQuestion(item, attempt.id)) };
  }

  @Post('practice/:token/attempts/:attemptId/answers')
  async answer(@Param('token') token: string, @Param('attemptId') attemptId: string, @Body() body: unknown) {
    const assignment = await this.assignmentByToken(token);
    const attempt = await this.prisma.practiceAttempt.findFirst({ where: { id: attemptId, assignmentId: assignment.id } });
    if (!attempt || attempt.finishedAt) throw apiError('INVALID_STATE', 'Lượt luyện không còn mở');
    const input = z.object({ itemId: z.string().min(1), answer: z.unknown() }).parse(body);
    const item = (await this.questions(assignment.gameVersionId)).find((entry) => entry.id === input.itemId);
    if (!item) throw apiError('INVALID_PAYLOAD', 'Không thấy câu hỏi');
    const prior = (attempt.answers as unknown as PracticeRow[]).filter((row) => row.itemId === item.id);
    if (prior.some((row) => row.status === 'correct' || row.status === 'partial') || prior.length >= 2) {
      throw apiError('INVALID_STATE', 'Câu này đã chốt');
    }
    const graded = grade(learningItemSchema.parse(item), input.answer);
    const row: PracticeRow = { itemId: item.id, status: graded.status, score: graded.score, attemptNo: prior.length + 1 };
    const answers = [...(attempt.answers as unknown as PracticeRow[]), row];
    const terminal = graded.status !== 'incorrect' || prior.length === 1;
    const items = await this.questions(assignment.gameVersionId);
    const finished = items.every((entry) => {
      const rows = answers.filter((answer) => answer.itemId === entry.id);
      return rows.some((answer) => answer.status === 'correct' || answer.status === 'partial') || rows.length >= 2;
    });
    await this.prisma.practiceAttempt.update({
      where: { id: attempt.id },
      data: { answers: answers as unknown as Prisma.InputJsonValue, finishedAt: finished ? new Date() : null },
    });
    return {
      status: graded.status,
      terminal,
      explanation: terminal ? item.explanation : '',
      finished,
    };
  }

  private admin(req: Request) {
    const teacher = teacherFromRequest(req);
    if (!canManageSchool(teacher.staffRole)) throw apiError('FORBIDDEN', 'Chỉ quản trị trường');
    return teacher;
  }

  private async assignmentByToken(token: string) {
    const assignment = await this.prisma.assignment.findUnique({
      where: { tokenHash: hmacPractice(token) },
    });
    if (!assignment) throw apiError('FORBIDDEN', 'Link tự luyện không đúng');
    return assignment;
  }

  private async questions(gameVersionId: string): Promise<LearningItem[]> {
    const version = await this.prisma.gameVersion.findUnique({ where: { id: gameVersionId } });
    const snapshot = version?.contentSnapshot as { items?: LearningItem[] } | undefined;
    return snapshot?.items ?? [];
  }

  private publicQuestion(item: LearningItem, attemptId: string) {
    return {
      id: item.id,
      type: item.type,
      prompt: item.prompt,
      options: item.type === 'ORDERING' ? shuffleOptions(item.options ?? [], attemptId) : item.options,
    };
  }

  private async classReport(organizationId: string, createdBy: string | null) {
    const classes = await this.prisma.classGroup.findMany({
      where: { organizationId },
      include: { students: true, assignments: { include: { attempts: true } } },
    });
    return classes.map((room) => ({
      id: room.id,
      name: room.name,
      students: room.students.map((student) => {
        const attempts = room.assignments
          .filter((assignment) => !createdBy || assignment.createdBy === createdBy)
          .flatMap((assignment) => assignment.attempts)
          .filter((attempt) => attempt.studentCode === student.internalCode);
        const first = attempts.flatMap((attempt) => (attempt.answers as unknown as PracticeRow[]).filter((row) => row.attemptNo === 1));
        const correct = first.filter((row) => row.status === 'correct').length;
        return {
          displayName: student.displayName,
          internalCode: student.internalCode,
          practiceRuns: attempts.length,
          firstTryAccuracy: first.length ? correct / first.length : null,
        };
      }),
    }));
  }
}

interface PracticeRow {
  itemId: string;
  status: string;
  score: number;
  attemptNo: number;
}

function shuffleOptions(options: { id: string; text: string }[], seed: string) {
  const copy = [...options];
  let state = [...seed].reduce((sum, char) => (sum + char.charCodeAt(0)) >>> 0, 17);
  for (let index = copy.length - 1; index > 0; index -= 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const swap = state % (index + 1);
    const current = copy[index];
    copy[index] = copy[swap] as { id: string; text: string };
    copy[swap] = current as { id: string; text: string };
  }
  return copy;
}

function hmacPractice(token: string): string {
  return sha256(`practice:${token}`);
}
