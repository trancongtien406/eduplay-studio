import { commitCommand, type SessionStore, type SessionTx } from './commit.js';
import type { CoreState, GameCommand, StoredEvent } from './state.js';

export interface MemoryStore extends SessionStore {
  read(): { state: CoreState; lastSeq: number };
  events: StoredEvent[];
}

export function createMemoryStore(initial: CoreState, hooks?: { onSave?: () => void }): MemoryStore {
  let state = clone(initial);
  let lastSeq = 0;
  const events: StoredEvent[] = [];
  const receipts = new Map<string, { revision: number }>();
  let queue: Promise<unknown> = Promise.resolve();

  const tx: SessionTx = {
    async load() {
      return { state: clone(state), lastSeq };
    },
    async findReceipt(actorId, commandId) {
      return receipts.get(`${actorId}::${commandId}`) ?? null;
    },
    async findReceipts(keys) {
      return keys.flatMap((key) => {
        const hit = receipts.get(`${key.actorId}::${key.commandId}`);
        return hit ? [{ actorId: key.actorId, commandId: key.commandId, revision: hit.revision }] : [];
      });
    },
    async save(input) {
      hooks?.onSave?.();
      state = clone(input.state);
      lastSeq = input.events.reduce((max, event) => Math.max(max, event.seq), lastSeq);
      events.push(...input.events.map((event) => clone(event)));
      const saved = input.receipts?.length ? input.receipts : [input.receipt];
      for (const receipt of saved) {
        receipts.set(`${receipt.actorId}::${receipt.commandId}`, { revision: receipt.revision });
      }
    },
  };

  return {
    events,
    read: () => ({ state: clone(state), lastSeq }),
    transaction(_sessionId, fn) {
      const run = queue.then(() => fn(tx));
      queue = run.then(
        () => undefined,
        () => undefined,
      );
      return run;
    },
  };
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export async function applyAll(store: MemoryStore, commands: Array<{ command: GameCommand; now: number }>) {
  const results = [];
  for (const entry of commands) {
    results.push(await commitCommand(store, entry.command, entry.now));
  }
  return results;
}
