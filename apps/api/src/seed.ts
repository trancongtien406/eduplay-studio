import 'reflect-metadata';
import type { LearningItem, Objective } from '@eduplay/contracts';
import { createPrisma, Prisma, type PrismaClient } from '@eduplay/db';
import bcrypt from 'bcryptjs';

const EMAIL = 'giao.vien@eduplay.local';
const PASSWORD = 'EduPlay123!';

async function main(): Promise<void> {
  const prisma = createPrisma();
  const existing = await prisma.user.findUnique({
    where: { email: EMAIL },
    include: { memberships: true },
  });
  if (existing) {
    const orgId = existing.memberships[0]?.organizationId;
    if (orgId) await ensureSchool(prisma, orgId);
    console.log(`seed ready: ${EMAIL}`);
    await prisma.$disconnect();
    return;
  }
  const user = await prisma.user.create({
    data: { email: EMAIL, name: 'Cô Lan', passwordHash: await bcrypt.hash(PASSWORD, 10) },
  });
  const org = await prisma.organization.create({ data: { name: 'Trường Tiểu học Demo' } });
  await prisma.membership.create({
    data: { userId: user.id, organizationId: org.id, role: 'TEACHER' },
  });
  await ensureSchool(prisma, org.id);
  const set = await prisma.contentSet.create({
    data: {
      organizationId: org.id,
      ownerId: user.id,
      title: 'Việt Nam quanh em',
      subject: 'Địa lý & Khoa học',
      level: 'Tiểu học',
      language: 'vi',
      status: 'PUBLISHED',
      revision: 1,
    },
  });
  const dia = await prisma.objective.create({
    data: {
      contentSetId: set.id,
      code: 'dia-ly',
      title: 'Địa lý Việt Nam',
      description: 'Vị trí và địa danh',
    },
  });
  const sci = await prisma.objective.create({
    data: {
      contentSetId: set.id,
      code: 'khoa-hoc',
      title: 'Khoa học tự nhiên',
      description: 'Hiện tượng quen thuộc',
    },
  });
  const items = questions(dia.id, sci.id);
  for (const [index, item] of items.entries()) {
    await prisma.learningItem.create({
      data: {
        id: item.id,
        contentSetId: set.id,
        objectiveId: item.objectiveId,
        type: item.type,
        prompt: item.prompt,
        options: item.options === null ? Prisma.JsonNull : (item.options as Prisma.InputJsonValue),
        answerSpec: item.answerSpec as Prisma.InputJsonValue,
        explanation: item.explanation,
        difficulty: item.difficulty,
        timeLimitSec: item.timeLimitSec,
        position: index,
      },
    });
  }
  const objectives: Objective[] = [dia, sci].map((row) => ({
    id: row.id,
    code: row.code,
    title: row.title,
    description: row.description,
  }));
  await prisma.contentVersion.create({
    data: {
      contentSetId: set.id,
      version: 1,
      sourceRevision: 1,
      publishedBy: user.id,
      snapshot: {
        title: set.title,
        subject: set.subject,
        level: set.level,
        language: set.language,
        objectives,
        items,
      } as Prisma.InputJsonValue,
    },
  });
  console.log(`seeded ${EMAIL} / ${PASSWORD}`);
  await prisma.$disconnect();
}

function questions(dia: string, sci: string): LearningItem[] {
  return [
    mc(
      'q-capital',
      'Thủ đô của Việt Nam là thành phố nào?',
      ['Hà Nội', 'Huế', 'Đà Nẵng', 'Cần Thơ'],
      0,
      'Hà Nội là thủ đô từ năm 1976.',
      dia,
      1,
    ),
    tf(
      'q-sea',
      'Việt Nam có đường bờ biển phía đông.',
      true,
      'Biển Đông nằm phía đông đất nước.',
      dia,
      1,
    ),
    short(
      'q-mountain',
      'Dãy núi lớn chạy dọc miền Trung Việt Nam là dãy nào?',
      ['Trường Sơn', 'dãy Trường Sơn'],
      'Dãy Trường Sơn án ngữ phía tây miền Trung.',
      dia,
      2,
    ),
    order(
      'q-cities',
      'Sắp xếp các thành phố từ Bắc vào Nam.',
      ['Hà Nội', 'Huế', 'Đà Nẵng', 'Thành phố Hồ Chí Minh'],
      'Hà Nội ở phía bắc, Thành phố Hồ Chí Minh ở phía nam.',
      dia,
      1,
    ),
    mc(
      'q-planet',
      'Hành tinh nào gần Mặt Trời nhất?',
      ['Sao Thủy', 'Sao Kim', 'Trái Đất', 'Sao Hỏa'],
      0,
      'Sao Thủy là hành tinh trong cùng.',
      sci,
      1,
    ),
    tf(
      'q-boil',
      'Ở điều kiện tiêu chuẩn, nước sôi ở 100°C.',
      true,
      '100°C là điểm sôi của nước ở áp suất tiêu chuẩn.',
      sci,
      1,
    ),
    short(
      'q-water',
      'Công thức hóa học của nước là gì?',
      ['H2O', 'h2o'],
      'Một phân tử nước có hai hydro và một oxy.',
      sci,
      2,
    ),
    order(
      'q-butterfly',
      'Sắp xếp vòng đời của bướm.',
      ['Trứng', 'Sâu', 'Nhộng', 'Bướm'],
      'Bướm trải qua biến thái hoàn toàn.',
      sci,
      1,
    ),
  ];
}

function mc(
  id: string,
  prompt: string,
  choices: string[],
  correct: number,
  explanation: string,
  objectiveId: string,
  difficulty: number,
): LearningItem {
  const options = choices.map((text, index) => ({ id: `o${index + 1}`, text }));
  return {
    id,
    type: 'MULTIPLE_CHOICE',
    prompt,
    options,
    answerSpec: { kind: 'MULTIPLE_CHOICE', correctOptionIds: [options[correct]?.id ?? 'o1'] },
    explanation,
    difficulty,
    timeLimitSec: 20,
    objectiveId,
  };
}

function tf(
  id: string,
  prompt: string,
  correct: boolean,
  explanation: string,
  objectiveId: string,
  difficulty: number,
): LearningItem {
  return {
    id,
    type: 'TRUE_FALSE',
    prompt,
    options: null,
    answerSpec: { kind: 'TRUE_FALSE', correct },
    explanation,
    difficulty,
    timeLimitSec: 20,
    objectiveId,
  };
}

function short(
  id: string,
  prompt: string,
  accepted: string[],
  explanation: string,
  objectiveId: string,
  difficulty: number,
): LearningItem {
  return {
    id,
    type: 'SHORT_ANSWER',
    prompt,
    options: null,
    answerSpec: { kind: 'SHORT_ANSWER', accepted },
    explanation,
    difficulty,
    timeLimitSec: 25,
    objectiveId,
  };
}

function order(
  id: string,
  prompt: string,
  texts: string[],
  explanation: string,
  objectiveId: string,
  difficulty: number,
): LearningItem {
  const options = texts.map((text, index) => ({ id: `o${index + 1}`, text }));
  return {
    id,
    type: 'ORDERING',
    prompt,
    options,
    answerSpec: { kind: 'ORDERING', correctOrder: options.map((option) => option.id) },
    explanation,
    difficulty,
    timeLimitSec: 30,
    objectiveId,
  };
}

async function ensureSchool(prisma: PrismaClient, organizationId: string): Promise<void> {
  const email = 'hieu.truong@eduplay.local';
  const admin = await prisma.user.upsert({
    where: { email },
    update: {},
    create: { email, name: 'Hiệu trưởng Demo', passwordHash: await bcrypt.hash(PASSWORD, 10) },
  });
  await prisma.membership.upsert({
    where: { organizationId_userId: { organizationId, userId: admin.id } },
    update: { role: 'ADMIN', status: 'ACTIVE' },
    create: { organizationId, userId: admin.id, role: 'ADMIN', status: 'ACTIVE' },
  });
  for (const name of ['Lớp 3A', 'Lớp 3B', 'Lớp 4A', 'Lớp 4B']) {
    const found = await prisma.classGroup.findFirst({ where: { organizationId, name } });
    if (found) continue;
    const room = await prisma.classGroup.create({ data: { organizationId, name } });
    if (name === 'Lớp 3A') {
      await prisma.rosterStudent.createMany({
        data: [
          { organizationId, classId: room.id, displayName: 'An', internalCode: 'HS-3A-01' },
          { organizationId, classId: room.id, displayName: 'Bình', internalCode: 'HS-3A-02' },
        ],
      });
    }
  }
  const platformEmail = 'nen.tang@eduplay.local';
  const platform = await prisma.user.upsert({
    where: { email: platformEmail },
    update: {},
    create: {
      email: platformEmail,
      name: 'Quản trị nền tảng',
      passwordHash: await bcrypt.hash(PASSWORD, 10),
    },
  });
  const platformOrg = await prisma.organization.upsert({
    where: { id: 'platform-org' },
    update: {},
    create: { id: 'platform-org', name: 'EduPlay Nền tảng' },
  });
  await prisma.membership.upsert({
    where: { organizationId_userId: { organizationId: platformOrg.id, userId: platform.id } },
    update: { role: 'PLATFORM', status: 'ACTIVE' },
    create: {
      organizationId: platformOrg.id,
      userId: platform.id,
      role: 'PLATFORM',
      status: 'ACTIVE',
    },
  });
}

void main();
