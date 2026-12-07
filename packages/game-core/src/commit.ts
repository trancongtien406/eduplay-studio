import type { ErrorCode } from '@eduplay/contracts';
import type { CoreState, GameCommand, StoredEvent } from './state.js';
import { reduce, reduceInPlace } from './reduce.js';

export interface CommandReceiptKey {
  actorId: string;
  commandId: string;
  revision: number;
}

export interface SessionTx {
  load(): Promise<{ state: CoreState; lastSeq: number }>;
  findReceipt(actorId: string, commandId: string): Promise<{ revision: number } | null>;
  findReceipts(keys: { actorId: string; commandId: string }[]): Promise<CommandReceiptKey[]>;
  save(input: {
    state: CoreState;
    events: StoredEvent[];
    receipt: { actorId: string; commandId: string; revision: number };
    receipts?: { actorId: string; commandId: string; revision: number }[];
    /** Skip the event log. The caller writes it after the ACK. */
    lite?: boolean;
  }): Promise<void>;
}

export interface SessionStore {
  transaction<T>(sessionId: string, fn: (tx: SessionTx) => Promise<T>): Promise<T>;
}

export type CommitResult =
  | { ok: true; duplicate: boolean; revision: number; state: CoreState; events: StoredEvent[] }
  | { ok: false; error: ErrorCode; revision: number; message: string };

export async function commitCommand(store: SessionStore, command: GameCommand, now: number): Promise<CommitResult> {
  return store.transaction(command.sessionId, async (tx) => {
    const row = await tx.load();
    if (command.sessionId !== row.state.sessionId) {
      return { ok: false as const, error: 'FORBIDDEN' as const, revision: row.state.revision, message: 'Sai phòng' };
    }
    const duplicate = await tx.findReceipt(command.actorId, command.commandId);
    if (duplicate) {
      return { ok: true as const, duplicate: true, revision: duplicate.revision, state: row.state, events: [] };
    }
    if (command.expectedRevision !== row.state.revision) {
      return {
        ok: false as const,
        error: 'REVISION_CONFLICT' as const,
        revision: row.state.revision,
        message: 'Phiên đã đổi, hãy đồng bộ rồi gửi lại',
      };
    }
    const reduced = reduce(row.state, command, now);
    if (!reduced.ok) {
      return { ok: false as const, error: reduced.error, revision: row.state.revision, message: reduced.message };
    }
    let seq = row.lastSeq;
    const events: StoredEvent[] = reduced.events.map((event) => {
      seq += 1;
      return {
        ...event,
        seq,
        revision: reduced.revision,
        commandId: command.commandId,
        actorId: command.actorId,
      };
    });
    await tx.save({
      state: reduced.state,
      events,
      receipt: { actorId: command.actorId, commandId: command.commandId, revision: reduced.revision },
    });
    return { ok: true as const, duplicate: false, revision: reduced.revision, state: reduced.state, events };
  });
}

/** Player answers and joins are safe to apply against a newer revision. Host control commands are not. */
const REBASE = new Set(['SUBMIT_ANSWER', 'JOIN']);

/**
 * Apply a burst of commands for one room in a single transaction.
 * Answers that observed an older revision are rebased instead of rejected.
 */
export async function commitBatch(store: SessionStore, commands: GameCommand[], now: number): Promise<CommitResult[]> {
  if (commands.length === 0) return [];
  const sessionId = commands[0]?.sessionId;
  if (!sessionId || commands.some((command) => command.sessionId !== sessionId)) {
    return commands.map(() => ({
      ok: false as const,
      error: 'INVALID_PAYLOAD' as const,
      revision: 0,
      message: 'Một lô chỉ thuộc một phòng',
    }));
  }
  return store.transaction(sessionId, async (tx) => {
    const row = await tx.load();
    let state = row.state;
    let seq = row.lastSeq;
    const results: CommitResult[] = [];
    const events: StoredEvent[] = [];
    const receipts: { actorId: string; commandId: string; revision: number }[] = [];
    const known = new Map<string, number>();
    const found = await tx.findReceipts(commands.map((command) => ({ actorId: command.actorId, commandId: command.commandId })));
    for (const hit of found) known.set(`${hit.actorId}::${hit.commandId}`, hit.revision);

    for (const command of commands) {
      if (command.sessionId !== state.sessionId) {
        results.push({ ok: false, error: 'FORBIDDEN', revision: state.revision, message: 'Sai phòng' });
        continue;
      }
      const key = `${command.actorId}::${command.commandId}`;
      const prior = known.get(key);
      if (prior != null) {
        results.push({ ok: true, duplicate: true, revision: prior, state, events: [] });
        continue;
      }
      const behind = command.expectedRevision < state.revision;
      const mismatch = command.expectedRevision !== state.revision;
      if (mismatch && !(behind && REBASE.has(command.type))) {
        results.push({
          ok: false,
          error: 'REVISION_CONFLICT',
          revision: state.revision,
          message: 'Phiên đã đổi, hãy đồng bộ rồi gửi lại',
        });
        continue;
      }
      const reduced = reduceInPlace(state, command, now);
      if (!reduced.ok) {
        results.push({ ok: false, error: reduced.error, revision: state.revision, message: reduced.message });
        continue;
      }
      const stored: StoredEvent[] = reduced.events.map((event) => {
        seq += 1;
        return { ...event, seq, revision: reduced.revision, commandId: command.commandId, actorId: command.actorId };
      });
      events.push(...stored);
      state = reduced.state;
      known.set(key, reduced.revision);
      receipts.push({ actorId: command.actorId, commandId: command.commandId, revision: reduced.revision });
      results.push({ ok: true, duplicate: false, revision: reduced.revision, state, events: stored });
    }
    if (receipts.length > 0) {
      await tx.save({
        state,
        events,
        receipt: receipts[0] as { actorId: string; commandId: string; revision: number },
        receipts,
        lite: true,
      });
    }
    return results;
  });
}
