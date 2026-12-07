import { Prisma, type PrismaClient } from '@eduplay/db';
import type { CoreState, SessionStore, SessionTx, StoredEvent } from '@eduplay/game-core';

export async function persistRoomLog(
  prisma: PrismaClient,
  sessionId: string,
  events: StoredEvent[],
  revision: number,
): Promise<void> {
  if (events.length === 0) return;
  await prisma.gameEvent.createMany({
    data: events.map((event) => ({
      sessionId,
      seq: event.seq,
      revision: event.revision,
      commandId: event.commandId,
      actorId: event.actorId,
      type: event.type,
      visibility: event.visibility,
      subjectId: event.subjectId,
      payload: event.payload as Prisma.InputJsonValue,
    })),
    skipDuplicates: true,
  });
  const attempts = events.filter((event) => event.type === 'ATTEMPT');
  if (attempts.length > 0) {
    await prisma.attempt.createMany({
      data: attempts.map((event) => attemptData(sessionId, event)),
      skipDuplicates: true,
    });
  }
  await prisma.outbox.create({
    data: { sessionId, revision, payload: { revision } as Prisma.InputJsonValue },
  });
}

export function prismaSessionStore(prisma: PrismaClient): SessionStore {
  return {
    async transaction(sessionId, fn) {
      return prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "Session" WHERE id = ${sessionId} FOR UPDATE`;
        const adapter: SessionTx = {
          async load() {
            const row = await tx.session.findUniqueOrThrow({ where: { id: sessionId } });
            const last = await tx.gameEvent.findFirst({
              where: { sessionId },
              orderBy: { seq: 'desc' },
              select: { seq: true },
            });
            return { state: row.serverState as unknown as CoreState, lastSeq: last?.seq ?? 0 };
          },
          async findReceipt(actorId, commandId) {
            const row = await tx.commandReceipt.findUnique({
              where: { sessionId_actorId_commandId: { sessionId, actorId, commandId } },
            });
            return row ? { revision: row.revision } : null;
          },
          async findReceipts(keys) {
            if (keys.length === 0) return [];
            const rows = await tx.commandReceipt.findMany({
              where: {
                sessionId,
                commandId: { in: [...new Set(keys.map((key) => key.commandId))] },
              },
              select: { actorId: true, commandId: true, revision: true },
            });
            const wanted = new Set(keys.map((key) => `${key.actorId}::${key.commandId}`));
            return rows.filter((row) => wanted.has(`${row.actorId}::${row.commandId}`));
          },
          async save(input) {
            const existing = await tx.session.findUniqueOrThrow({
              where: { id: sessionId },
              select: { startedAt: true, finishedAt: true },
            });
            await tx.session.update({
              where: { id: sessionId },
              data: {
                serverState: input.state as unknown as Prisma.InputJsonValue,
                revision: input.state.revision,
                phase: input.state.phase,
                roundPhase: input.state.roundPhase,
                deadlineAt: input.state.deadlineAt ? new Date(input.state.deadlineAt) : null,
                startedAt:
                  existing.startedAt ?? (input.state.phase === 'RUNNING' ? new Date() : null),
                finishedAt:
                  existing.finishedAt ??
                  (input.state.phase === 'FINISHED' || input.state.phase === 'CANCELLED'
                    ? new Date()
                    : null),
              },
            });
            if (!input.lite && input.events.length > 0) {
              await tx.gameEvent.createMany({
                data: input.events.map((event) => ({
                  sessionId,
                  seq: event.seq,
                  revision: event.revision,
                  commandId: event.commandId,
                  actorId: event.actorId,
                  type: event.type,
                  visibility: event.visibility,
                  subjectId: event.subjectId,
                  payload: event.payload as Prisma.InputJsonValue,
                })),
              });
              const attempts = input.events.filter((event) => event.type === 'ATTEMPT');
              if (attempts.length > 0) {
                await tx.attempt.createMany({
                  data: attempts.map((event) => attemptData(sessionId, event)),
                });
              }
            }
            const receipts = input.receipts?.length ? input.receipts : [input.receipt];
            await tx.commandReceipt.createMany({
              data: receipts.map((receipt) => ({
                sessionId,
                actorId: receipt.actorId,
                commandId: receipt.commandId,
                revision: receipt.revision,
              })),
            });
            if (!input.lite) {
              await tx.outbox.create({
                data: {
                  sessionId,
                  revision: input.state.revision,
                  payload: { revision: input.state.revision } as Prisma.InputJsonValue,
                },
              });
            }
          },
        };
        return fn(adapter);
      });
    },
  };
}

function attemptData(sessionId: string, event: StoredEvent) {
  const payload = event.payload as {
    roundIndex: number;
    itemId: string;
    participantId: string;
    attemptNo: number;
    answer: unknown;
    status: string;
    firstTry: boolean;
    corrected: boolean;
    score: number;
    objectiveId: string | null;
    source: string;
  };
  return {
    sessionId,
    roundKey: `${sessionId}:${payload.roundIndex}:${payload.itemId}`,
    participantId: payload.participantId,
    attemptNo: payload.attemptNo,
    itemId: payload.itemId,
    objectiveId: payload.objectiveId,
    answer:
      payload.answer === undefined ? Prisma.JsonNull : (payload.answer as Prisma.InputJsonValue),
    status: payload.status,
    firstTry: payload.firstTry,
    corrected: payload.corrected,
    score: payload.score,
    source: payload.source,
  };
}
