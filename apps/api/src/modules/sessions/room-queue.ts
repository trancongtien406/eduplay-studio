import type { PrismaClient } from '@eduplay/db';
import { type CommitResult, type GameCommand, commitBatch } from '@eduplay/game-core';
import { persistRoomLog, prismaSessionStore } from './session.store.js';

interface Waiter {
  command: GameCommand;
  resolve: (result: CommitResult) => void;
  reject: (error: unknown) => void;
}

const buckets = new Map<string, Waiter[]>();
const running = new Set<string>();

/**
 * One room has one writer. Commands that arrive together share a single
 * transaction, so a hundred answers do not each wait on the row lock.
 */
export function enqueueRoomCommand(
  prisma: PrismaClient,
  command: GameCommand,
  onCommit?: (sessionId: string, revision: number) => void,
): Promise<CommitResult> {
  return new Promise((resolve, reject) => {
    const list = buckets.get(command.sessionId) ?? [];
    list.push({ command, resolve, reject });
    buckets.set(command.sessionId, list);
    if (!running.has(command.sessionId)) void drain(prisma, command.sessionId, onCommit);
  });
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function drain(
  prisma: PrismaClient,
  sessionId: string,
  onCommit?: (sessionId: string, revision: number) => void,
): Promise<void> {
  running.add(sessionId);
  try {
    let batch = buckets.get(sessionId) ?? [];
    buckets.set(sessionId, []);
    while (batch.length > 0) {
      const deadline = Date.now() + 8;
      while (Date.now() < deadline) {
        await wait(5);
        const more = buckets.get(sessionId) ?? [];
        if (more.length > 0) {
          buckets.set(sessionId, []);
          batch.push(...more);
        }
      }
      const now = Date.now();
      const results = await commitBatch(
        prismaSessionStore(prisma),
        batch.map((waiter) => waiter.command),
        now,
      );
      batch.forEach((waiter, index) => {
        const result = results[index];
        if (result) waiter.resolve(result);
        else waiter.reject(new Error('Thiếu kết quả lô lệnh'));
      });
      const logged = results.flatMap((result) => (result?.ok ? result.events : []));
      const revision = results.reduce((max, result) => Math.max(max, result?.revision ?? 0), 0);
      setTimeout(() => {
        if (revision > 0) onCommit?.(sessionId, revision);
        void persistRoomLog(prisma, sessionId, logged, revision).catch((error) => {
          console.error('room log', error);
        });
      }, 50);
      batch = buckets.get(sessionId) ?? [];
      buckets.set(sessionId, []);
    }
  } catch (error) {
    const leftover = buckets.get(sessionId) ?? [];
    buckets.set(sessionId, []);
    for (const waiter of leftover) waiter.reject(error);
  } finally {
    if ((buckets.get(sessionId) ?? []).length > 0) void drain(prisma, sessionId, onCommit);
    else running.delete(sessionId);
  }
}
