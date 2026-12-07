import { Prisma, type PrismaClient } from './generated/prisma/client.js';
import { buildReport, type CoreState } from '@eduplay/game-core';

export async function saveSessionReport(prisma: PrismaClient, sessionId: string) {
  const session = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!session) return null;
  const report = buildReport(session.serverState as unknown as CoreState);
  await prisma.report.upsert({
    where: { sessionId },
    create: {
      sessionId,
      learning: report.learning as unknown as Prisma.InputJsonValue,
      game: report.game as unknown as Prisma.InputJsonValue,
    },
    update: {
      learning: report.learning as unknown as Prisma.InputJsonValue,
      game: report.game as unknown as Prisma.InputJsonValue,
    },
  });
  return report;
}
