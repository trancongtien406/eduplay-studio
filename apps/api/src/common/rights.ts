import { type ContentRights, contentRights } from '@eduplay/contracts';
import { type TeacherCtx, apiError } from './http.js';
import type { PrismaService } from './prisma.service.js';

export async function loadRights(
  prisma: PrismaService,
  teacher: TeacherCtx,
  set: { id: string; ownerId: string; organizationId: string },
): Promise<ContentRights> {
  if (set.organizationId !== teacher.orgId)
    return { read: false, edit: false, publish: false, host: false };
  const grant = await prisma.contentGrant.findUnique({
    where: { contentSetId_userId: { contentSetId: set.id, userId: teacher.userId } },
  });
  return contentRights({
    staffRole: teacher.staffRole,
    isOwner: set.ownerId === teacher.userId,
    grant: grant
      ? { canEdit: grant.canEdit, canPublish: grant.canPublish, canHost: grant.canHost }
      : null,
  });
}

export async function assertRights(
  prisma: PrismaService,
  teacher: TeacherCtx,
  set: { id: string; ownerId: string; organizationId: string },
  action: keyof ContentRights,
): Promise<void> {
  const rights = await loadRights(prisma, teacher, set);
  if (!rights[action]) throw apiError('FORBIDDEN', 'Bạn không có quyền này với bộ nội dung');
}
