import { DEFAULT_GAME_CONFIG, type LearningItem, type Objective } from '@eduplay/contracts';
import { describe, expect, it } from 'vitest';
import {
  bindVariables,
  buildReport,
  collectKeys,
  commitBatch,
  commitCommand,
  createInitialState,
  evalArithmetic,
  createMemoryStore,
  gradeItem,
  normalizeAnswer,
  project,
  projectEvents,
  reduce,
  type CoreState,
  type GameCommand,
} from '../src/index.js';

const OBJECTIVES: Objective[] = [
  { id: 'obj-dia', code: 'dia-ly', title: 'Địa lý Việt Nam', description: '' },
  { id: 'obj-kh', code: 'khoa-hoc', title: 'Khoa học', description: '' },
];

const MC: LearningItem = {
  id: 'mc',
  type: 'MULTIPLE_CHOICE',
  prompt: 'Thủ đô của Việt Nam là đâu?',
  options: [
    { id: 'a', text: 'Hà Nội' },
    { id: 'b', text: 'Huế' },
    { id: 'c', text: 'Đà Nẵng' },
  ],
  answerSpec: { kind: 'MULTIPLE_CHOICE', correctOptionIds: ['a'] },
  explanation: 'Hà Nội là thủ đô.',
  difficulty: 1,
  timeLimitSec: 20,
  objectiveId: 'obj-dia',
};

const SHORT: LearningItem = {
  id: 'short',
  type: 'SHORT_ANSWER',
  prompt: 'Mật mã kiểm thử là gì?',
  options: null,
  answerSpec: { kind: 'SHORT_ANSWER', accepted: ['CANARY_ANSWER_Z9'] },
  explanation: 'CANARY_EXPLAIN_Z9',
  difficulty: 2,
  timeLimitSec: 20,
  objectiveId: 'obj-kh',
};

const ORDER: LearningItem = {
  id: 'order',
  type: 'ORDERING',
  prompt: 'Xếp từ nhỏ đến lớn',
  options: [
    { id: 'o1', text: 'Một' },
    { id: 'o2', text: 'Hai' },
    { id: 'o3', text: 'Ba' },
  ],
  answerSpec: { kind: 'ORDERING', correctOrder: ['o1', 'o2', 'o3'] },
  explanation: 'Thứ tự số đếm.',
  difficulty: 1,
  timeLimitSec: 20,
  objectiveId: 'obj-dia',
};

const TF: LearningItem = {
  id: 'tf',
  type: 'TRUE_FALSE',
  prompt: 'Nước sôi ở 100°C trong điều kiện chuẩn.',
  options: null,
  answerSpec: { kind: 'TRUE_FALSE', correct: true },
  explanation: 'Đó là điểm sôi chuẩn.',
  difficulty: 1,
  timeLimitSec: 20,
  objectiveId: 'obj-kh',
};

function base(templateId: string, mode: 'HOST_ONLY' | 'INDIVIDUAL' | 'TEAM', items: LearningItem[], seed = 'seed-a'): CoreState {
  return createInitialState({
    sessionId: 'sess-1',
    templateId,
    templateVersion: '1.0.0',
    rulesetVersion: '1.0.0',
    mode,
    seed,
    items,
    objectives: OBJECTIVES,
    config: structuredClone(DEFAULT_GAME_CONFIG),
    characterKeys:
      templateId === 'knowledge-race'
        ? ['race.character.car-red', 'race.character.car-blue', 'race.character.car-gold', 'race.character.car-teal']
        : ['fighter.character.red', 'fighter.character.blue'],
    backgroundPlayKey: templateId === 'knowledge-race' ? 'race.background.track' : 'fighter.background.arena',
    backgroundExplainKey: templateId === 'knowledge-race' ? 'race.background.explain' : 'fighter.background.explain',
  });
}

function cmd(state: CoreState, patch: Partial<GameCommand> & Pick<GameCommand, 'type' | 'actorId' | 'actorRole'>): GameCommand {
  return {
    sessionId: state.sessionId,
    commandId: patch.commandId ?? `${patch.type}-${patch.actorId}-${state.revision}`,
    expectedRevision: patch.expectedRevision ?? state.revision,
    type: patch.type,
    actorId: patch.actorId,
    actorRole: patch.actorRole,
    payload: patch.payload ?? {},
  };
}

function must(state: CoreState, command: GameCommand, now: number): CoreState {
  const result = reduce(state, command, now);
  if (!result.ok) throw new Error(`${command.type}: ${result.error} ${result.message}`);
  return result.state;
}

function bootFighter(items: LearningItem[] = [MC, TF, SHORT]): { state: CoreState; now: number } {
  let state = base('knowledge-fighter', 'INDIVIDUAL', items);
  const now = 1_000_000;
  state = must(state, cmd(state, { type: 'ENTER_LOBBY', actorId: 'system', actorRole: 'system' }), now);
  state = must(state, cmd(state, { type: 'JOIN', actorId: 'p1', actorRole: 'system', payload: { alias: 'An' } }), now);
  state = must(state, cmd(state, { type: 'JOIN', actorId: 'p2', actorRole: 'system', payload: { alias: 'Bình' } }), now);
  state = must(state, cmd(state, { type: 'START', actorId: 'host', actorRole: 'host' }), now);
  return { state, now };
}

describe('grading', () => {
  it('keeps Vietnamese diacritics and ignores surrounding space and case', () => {
    expect(normalizeAnswer('  Trường   Sơn ')).toBe('trường sơn');
    expect(gradeItem(SHORT, 'canary_answer_z9').status).toBe('correct');
    const mountain: LearningItem = {
      ...SHORT,
      answerSpec: { kind: 'SHORT_ANSWER', accepted: ['Trường Sơn'] },
    };
    expect(gradeItem(mountain, 'trường sơn').status).toBe('correct');
    expect(gradeItem(mountain, 'truong son').status).toBe('incorrect');
  });

  it('scores ordering partially when at least half the positions match', () => {
    expect(gradeItem(ORDER, ['o1', 'o2', 'o3']).status).toBe('correct');
    expect(gradeItem(ORDER, ['o1', 'o3', 'o2']).status).toBe('partial');
    expect(gradeItem(ORDER, ['o3', 'o1', 'o2']).status).toBe('incorrect');
  });
});

describe('knowledge fighter', () => {
  it('resolves attack and shield at the same time and ignores client damage', () => {
    let { state, now } = bootFighter();
    state = must(state, cmd(state, { type: 'SUBMIT_ANSWER', actorId: 'p1', actorRole: 'player', payload: { answer: 'a' } }), now);
    state = must(state, cmd(state, { type: 'SUBMIT_ANSWER', actorId: 'p2', actorRole: 'player', payload: { answer: 'a' } }), now);
    expect(state.roundPhase).toBe('ACTION');
    state = must(
      state,
      cmd(state, { type: 'SELECT_ACTION', actorId: 'p1', actorRole: 'player', payload: { action: 'shield', damage: 9999 } }),
      now,
    );
    state = must(state, cmd(state, { type: 'SELECT_ACTION', actorId: 'p2', actorRole: 'player', payload: { action: 'attack' } }), now);
    const red = state.sides.find((side) => side.id === 'team-1');
    const blue = state.sides.find((side) => side.id === 'team-2');
    expect(red?.hp).toBe(980);
    expect(blue?.hp).toBe(1000);
    expect(state.revealed).toBe(true);
  });

  it('unlocks a combo on the third first-try streak and heals a corrected retry', () => {
    let { state, now } = bootFighter([TF, TF, TF, TF]);
    const playCorrectRound = (attack: 'attack' | 'combo') => {
      state = must(state, cmd(state, { type: 'SUBMIT_ANSWER', actorId: 'p1', actorRole: 'player', payload: { answer: true } }), now);
      state = must(state, cmd(state, { type: 'SUBMIT_ANSWER', actorId: 'p2', actorRole: 'player', payload: { answer: true } }), now);
      expect(state.roundPhase).toBe('ACTION');
      state = must(state, cmd(state, { type: 'SELECT_ACTION', actorId: 'p1', actorRole: 'player', payload: { action: attack } }), now);
      state = must(state, cmd(state, { type: 'SELECT_ACTION', actorId: 'p2', actorRole: 'player', payload: { action: 'attack' } }), now);
      state = must(state, cmd(state, { type: 'NEXT', actorId: 'host', actorRole: 'host' }), now);
    };
    playCorrectRound('attack');
    playCorrectRound('attack');
    state = must(state, cmd(state, { type: 'SUBMIT_ANSWER', actorId: 'p1', actorRole: 'player', payload: { answer: true } }), now);
    state = must(state, cmd(state, { type: 'SUBMIT_ANSWER', actorId: 'p2', actorRole: 'player', payload: { answer: true } }), now);
    expect(state.sides.find((side) => side.id === 'team-1')?.comboAvailable).toBe(true);
    state = must(state, cmd(state, { type: 'SELECT_ACTION', actorId: 'p1', actorRole: 'player', payload: { action: 'combo' } }), now);
    state = must(state, cmd(state, { type: 'SELECT_ACTION', actorId: 'p2', actorRole: 'player', payload: { action: 'attack' } }), now);
    expect(state.sides.find((side) => side.id === 'team-2')?.hp).toBe(650);
    expect(state.sides.find((side) => side.id === 'team-1')?.hp).toBe(700);
    state = must(state, cmd(state, { type: 'NEXT', actorId: 'host', actorRole: 'host' }), now);
    state = must(state, cmd(state, { type: 'SUBMIT_ANSWER', actorId: 'p1', actorRole: 'player', payload: { answer: false } }), now);
    expect(state.roundPhase).toBe('QUESTION_OPEN');
    state = must(state, cmd(state, { type: 'SUBMIT_ANSWER', actorId: 'p1', actorRole: 'player', payload: { answer: true } }), now);
    state = must(state, cmd(state, { type: 'SUBMIT_ANSWER', actorId: 'p2', actorRole: 'player', payload: { answer: true } }), now);
    expect(state.sides.find((side) => side.id === 'team-1')?.hp).toBe(750);
    expect(state.sides.find((side) => side.id === 'team-1')?.roundOutcome).toBe('corrected');
  });

  it('never drives HP below zero', () => {
    let { state, now } = bootFighter([TF, TF, TF, TF, TF, TF, TF, TF, TF, TF, TF, TF]);
    for (let round = 0; round < 12; round++) {
      state = must(state, cmd(state, { type: 'SUBMIT_ANSWER', actorId: 'p1', actorRole: 'player', payload: { answer: true } }), now);
      state = must(state, cmd(state, { type: 'SUBMIT_ANSWER', actorId: 'p2', actorRole: 'player', payload: { answer: true } }), now);
      state = must(state, cmd(state, { type: 'SELECT_ACTION', actorId: 'p1', actorRole: 'player', payload: { action: 'attack' } }), now);
      state = must(state, cmd(state, { type: 'SELECT_ACTION', actorId: 'p2', actorRole: 'player', payload: { action: 'attack' } }), now);
      if (state.roundIndex < 11) state = must(state, cmd(state, { type: 'NEXT', actorId: 'host', actorRole: 'host' }), now);
    }
    expect(state.sides.every((side) => side.hp >= 0 && side.hp <= 1000)).toBe(true);
  });
});

describe('knowledge race', () => {
  it('moves by the rules, grants nitro once on a hard item, and caps the track', () => {
    let state = base('knowledge-race', 'INDIVIDUAL', [SHORT, MC]);
    const now = 5_000;
    state = must(state, cmd(state, { type: 'ENTER_LOBBY', actorId: 'system', actorRole: 'system' }), now);
    state = must(state, cmd(state, { type: 'JOIN', actorId: 'p1', actorRole: 'system', payload: { alias: 'An' } }), now);
    state = must(state, cmd(state, { type: 'START', actorId: 'host', actorRole: 'host' }), now);
    state = must(state, cmd(state, { type: 'SUBMIT_ANSWER', actorId: 'p1', actorRole: 'player', payload: { answer: 'CANARY_ANSWER_Z9' } }), now);
    expect(state.roundPhase).toBe('ACTION');
    expect(state.sides[0]?.position).toBe(10);
    expect(state.sides[0]?.nitro).toBe(1);
    state = must(state, cmd(state, { type: 'USE_NITRO', actorId: 'p1', actorRole: 'player' }), now);
    expect(state.sides[0]?.position).toBe(15);
    expect(state.sides[0]?.nitroUsed).toBe(true);
    const again = reduce(state, cmd(state, { type: 'USE_NITRO', actorId: 'p1', actorRole: 'player', commandId: 'nitro-2' }), now);
    expect(again.ok).toBe(false);
    state = must(state, cmd(state, { type: 'NEXT', actorId: 'host', actorRole: 'host' }), now);
    state = must(state, cmd(state, { type: 'SUBMIT_ANSWER', actorId: 'p1', actorRole: 'player', payload: { answer: 'b' } }), now);
    state = must(state, cmd(state, { type: 'SUBMIT_ANSWER', actorId: 'p1', actorRole: 'player', payload: { answer: 'a' } }), now);
    expect(state.sides[0]?.position).toBe(18);
    expect(state.sides[0]?.position).toBeLessThanOrEqual(100);
    expect(state.sides[0]?.nitro).toBeGreaterThanOrEqual(0);
  });

  it('is deterministic for the same seed', () => {
    const run = (seed: string) => {
      let state = base('knowledge-race', 'INDIVIDUAL', [ORDER, MC], seed);
      state.config = { ...state.config, shuffleItems: true };
      const now = 10;
      state = must(state, cmd(state, { type: 'ENTER_LOBBY', actorId: 'system', actorRole: 'system' }), now);
      state = must(state, cmd(state, { type: 'JOIN', actorId: 'p1', actorRole: 'system', payload: { alias: 'An' } }), now);
      state = must(state, cmd(state, { type: 'START', actorId: 'host', actorRole: 'host' }), now);
      return { order: state.itemOrder, presentation: state.presentationOrder, rng: state.rngState };
    };
    expect(run('seed-a')).toEqual(run('seed-a'));
    expect(run('seed-a').rng).not.toBe(run('seed-b').rng);
  });
});

describe('session runtime', () => {
  it('commits events before ack and ignores a duplicate command', async () => {
    let state = base('knowledge-fighter', 'INDIVIDUAL', [MC]);
    const now = 1_000_000;
    state = must(state, cmd(state, { type: 'ENTER_LOBBY', actorId: 'system', actorRole: 'system' }), now);
    state = must(state, cmd(state, { type: 'JOIN', actorId: 'p1', actorRole: 'system', payload: { alias: 'An' } }), now);
    state = must(state, cmd(state, { type: 'JOIN', actorId: 'p2', actorRole: 'system', payload: { alias: 'Bình' } }), now);
    state = must(state, cmd(state, { type: 'START', actorId: 'host', actorRole: 'host' }), now);
    state = must(state, cmd(state, { type: 'SUBMIT_ANSWER', actorId: 'p1', actorRole: 'player', payload: { answer: 'a' } }), now);
    state = must(state, cmd(state, { type: 'SUBMIT_ANSWER', actorId: 'p2', actorRole: 'player', payload: { answer: 'a' } }), now);
    state = must(state, cmd(state, { type: 'SELECT_ACTION', actorId: 'p1', actorRole: 'player', payload: { action: 'shield' } }), now);
    const order: string[] = [];
    const store = createMemoryStore(state, { onSave: () => order.push('commit') });
    const attack = cmd(state, {
      type: 'SELECT_ACTION',
      actorId: 'p2',
      actorRole: 'player',
      commandId: 'atk-1',
      payload: { action: 'attack' },
    });
    const first = await commitCommand(store, attack, now);
    order.push('ack');
    expect(order).toEqual(['commit', 'ack']);
    expect(first.ok).toBe(true);
    const hpAfter = store.read().state.sides.find((side) => side.id === 'team-1')?.hp;
    expect(hpAfter).toBe(980);
    const [again, parallel] = await Promise.all([
      commitCommand(store, attack, now),
      commitCommand(store, attack, now),
    ]);
    expect(again.ok && again.duplicate).toBe(true);
    expect(parallel.ok && parallel.duplicate).toBe(true);
    expect(store.read().state.sides.find((side) => side.id === 'team-1')?.hp).toBe(hpAfter);
  });

  it('returns the current revision on conflict and replays to the same state', async () => {
    let state = base('knowledge-fighter', 'HOST_ONLY', [TF]);
    const now = 2_000;
    const store = createMemoryStore(state);
    const step = async (type: GameCommand['type'], actorId: string, role: GameCommand['actorRole'], payload: Record<string, unknown> = {}) => {
      const current = store.read().state;
      const result = await commitCommand(store, cmd(current, { type, actorId, actorRole: role, payload, commandId: `${type}-${current.revision}` }), now);
      if (!result.ok) throw new Error(result.message);
      return result;
    };
    await step('ENTER_LOBBY', 'system', 'system');
    await step('START', 'host', 'host');
    const stale = await commitCommand(
      store,
      cmd(store.read().state, { type: 'PAUSE', actorId: 'host', actorRole: 'host', expectedRevision: 0, commandId: 'pause-stale' }),
      now,
    );
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(stale.error).toBe('REVISION_CONFLICT');
    const paused = await step('PAUSE', 'host', 'host');
    expect(paused.state.phase).toBe('PAUSED');
    const resumed = await commitCommand(
      store,
      cmd(store.read().state, { type: 'RESUME', actorId: 'host', actorRole: 'host', commandId: 'resume-1' }),
      now + 500,
    );
    expect(resumed.ok && resumed.state.deadlineAt).toBeTruthy();

    let replay = base('knowledge-fighter', 'HOST_ONLY', [TF]);
    const commands: GameCommand[] = [
      cmd(replay, { type: 'ENTER_LOBBY', actorId: 'system', actorRole: 'system', commandId: 'c1' }),
      cmd(replay, { type: 'START', actorId: 'host', actorRole: 'host', commandId: 'c2' }),
    ];
    for (const command of commands) {
      const next = reduce({ ...replay, revision: replay.revision }, { ...command, expectedRevision: replay.revision }, now);
      if (!next.ok) throw new Error(next.message);
      replay = next.state;
    }
    expect(replay.phase).toBe('RUNNING');
    expect(replay.roundPhase).toBe('QUESTION_OPEN');
  });

  it('catches a player up from lastSeenRevision without leaking answers', async () => {
    let state = base('knowledge-fighter', 'INDIVIDUAL', [SHORT]);
    const now = 3_000;
    const store = createMemoryStore(state);
    const apply = async (type: GameCommand['type'], actorId: string, role: GameCommand['actorRole'], payload: Record<string, unknown> = {}) => {
      const current = store.read().state;
      const result = await commitCommand(
        store,
        cmd(current, { type, actorId, actorRole: role, payload, commandId: `${type}-${actorId}-${current.revision}-${payload.answer ?? ''}` }),
        now,
      );
      if (!result.ok) throw new Error(result.message);
    };
    await apply('ENTER_LOBBY', 'system', 'system');
    await apply('JOIN', 'p1', 'system', { alias: 'An' });
    await apply('START', 'host', 'host');
    const beforeAnswer = store.read().state.revision;
    const openProjection = project(store.read().state, 'player', 'p1', now);
    const displayProjection = project(store.read().state, 'display', undefined, now);
    const hidden = JSON.stringify({ openProjection, displayProjection });
    expect(hidden).not.toContain('CANARY_ANSWER_Z9');
    expect(hidden).not.toContain('CANARY_EXPLAIN_Z9');
    expect(hidden).not.toContain('answerSpec');
    expect(collectKeys(openProjection).has('answerSpec')).toBe(false);
    expect(collectKeys(displayProjection).has('accepted')).toBe(false);
    expect(project(store.read().state, 'host', undefined, now).answerKey?.correctLabel).toBe('CANARY_ANSWER_Z9');
    expect(store.read().state.presentationOrder).toBeNull();

    await apply('SUBMIT_ANSWER', 'p1', 'player', { answer: 'sai' });
    const whileOpen = projectEvents(
      store.events.filter((event) => event.revision > beforeAnswer),
      'player',
      'p1',
    );
    expect(JSON.stringify(whileOpen)).not.toContain('CANARY_ANSWER_Z9');
    expect(JSON.stringify(projectEvents(store.events, 'display'))).not.toContain('CANARY_ANSWER_Z9');
    await apply('SUBMIT_ANSWER', 'p1', 'player', { answer: 'vẫn sai' });
    const latest = project(store.read().state, 'player', 'p1', now);
    const displayAfter = project(store.read().state, 'display', undefined, now);
    expect(latest.revision).toBe(store.read().state.revision);
    expect(latest.revealed?.explanation).toContain('CANARY_EXPLAIN_Z9');
    expect(JSON.stringify(displayAfter)).not.toContain('answerSpec');
    expect(collectKeys(displayAfter).has('accepted')).toBe(false);
  });

  it('shuffles ordering choices away from the answer key', () => {
    const { state } = bootFighter([ORDER]);
    expect(state.presentationOrder?.join('|')).not.toBe('o1|o2|o3');
    const view = project(state, 'player', 'p1', 1);
    expect(JSON.stringify(view)).not.toContain('correctOrder');
    expect(view.question?.options?.map((option) => option.id).join('|')).toBe(state.presentationOrder?.join('|'));
  });

  it('rejects illegal transitions and pauses the server deadline', () => {
    let state = base('knowledge-fighter', 'HOST_ONLY', [MC]);
    const now = 50_000;
    const early = reduce(state, cmd(state, { type: 'START', actorId: 'host', actorRole: 'host' }), now);
    expect(early.ok).toBe(false);
    state = must(state, cmd(state, { type: 'ENTER_LOBBY', actorId: 'system', actorRole: 'system' }), now);
    const display = reduce(state, cmd(state, { type: 'START', actorId: 'board', actorRole: 'display' }), now);
    expect(display.ok).toBe(false);
    state = must(state, cmd(state, { type: 'START', actorId: 'host', actorRole: 'host' }), now);
    const deadline = state.deadlineAt ?? 0;
    state = must(state, cmd(state, { type: 'PAUSE', actorId: 'host', actorRole: 'host' }), now + 5_000);
    expect(state.deadlineAt).toBeNull();
    expect(state.frozenRemainingMs).toBe(deadline - (now + 5_000));
    const late = reduce(state, cmd(state, { type: 'MANUAL_ASSESS', actorId: 'host', actorRole: 'host', payload: { teamId: 'team-1', outcome: 'correct' } }), now + 5_000);
    expect(late.ok).toBe(false);
    state = must(state, cmd(state, { type: 'RESUME', actorId: 'host', actorRole: 'host' }), now + 8_000);
    expect(state.deadlineAt).toBe(now + 8_000 + (deadline - (now + 5_000)));
  });
});

describe('boss raid', () => {
  it('damages the shared boss once per correct answer and never below zero', () => {
    let state = base('boss-raid', 'HOST_ONLY', [TF, TF, TF, TF, TF, TF, TF, TF]);
    const now = 8_000;
    state = must(state, cmd(state, { type: 'ENTER_LOBBY', actorId: 'system', actorRole: 'system' }), now);
    expect(state.boss?.hp).toBe(800);
    state = must(state, cmd(state, { type: 'START', actorId: 'host', actorRole: 'host' }), now);
    state = must(state, cmd(state, { type: 'MANUAL_ASSESS', actorId: 'host', actorRole: 'host', payload: { teamId: 'team-1', outcome: 'correct' } }), now);
    expect(state.boss?.hp).toBe(680);
    const again = reduce(state, cmd(state, { type: 'MANUAL_ASSESS', actorId: 'host', actorRole: 'host', commandId: 'dup', payload: { teamId: 'team-1', outcome: 'correct' } }), now);
    expect(again.ok).toBe(false);
    expect(state.boss?.hp).toBe(680);
    for (let i = 0; i < 7; i++) {
      if (state.roundPhase === 'EXPLAIN') state = must(state, cmd(state, { type: 'NEXT', actorId: 'host', actorRole: 'host' }), now);
      state = must(state, cmd(state, { type: 'MANUAL_ASSESS', actorId: 'host', actorRole: 'host', payload: { teamId: 'team-1', outcome: 'correct' } }), now);
    }
    expect(state.boss?.hp).toBe(0);
  });
});

describe('more templates', () => {
  const easy = { ...TF, id: 'easy', difficulty: 1 };
  const hard = { ...TF, id: 'hard', difficulty: 2 };

  function boot(templateId: string, items: LearningItem[]) {
    let state = base(templateId, 'HOST_ONLY', items);
    const now = 9_000;
    state = must(state, cmd(state, { type: 'ENTER_LOBBY', actorId: 'system', actorRole: 'system' }), now);
    state = must(state, cmd(state, { type: 'START', actorId: 'host', actorRole: 'host' }), now);
    return { state, now };
  }

  function assess(state: CoreState, teamId: string, outcome: string, now: number) {
    return must(state, cmd(state, { type: 'MANUAL_ASSESS', actorId: 'host', actorRole: 'host', payload: { teamId, outcome } }), now);
  }

  it('spends tower gold once and never drops the wave below zero', () => {
    let { state, now } = boot('tower-defense', [easy, hard]);
    state = assess(state, 'team-1', 'correct', now);
    expect(state.sides[0]?.energy).toBe(12);
    expect(state.roundPhase).toBe('ACTION');
    const refused = reduce(state, cmd(state, { type: 'SELECT_ACTION', actorId: 'host', actorRole: 'host', payload: { teamId: 'team-1', action: 'cannon' } }), now);
    expect(refused.ok).toBe(false);
    expect(state.board?.meters[0]?.value).toBe(160);
    state = must(state, cmd(state, { type: 'SELECT_ACTION', actorId: 'host', actorRole: 'host', payload: { teamId: 'team-1', action: 'arrow' } }), now);
    expect(state.sides[0]?.energy).toBe(4);
    expect(state.board?.meters[0]?.value).toBe(150);
    const again = reduce(state, cmd(state, { type: 'SELECT_ACTION', actorId: 'host', actorRole: 'host', commandId: 'arrow-2', payload: { teamId: 'team-1', action: 'arrow' } }), now);
    expect(again.ok).toBe(false);
    expect(state.board?.meters[0]?.value).toBe(150);
    state = must(state, cmd(state, { type: 'NEXT', actorId: 'host', actorRole: 'host' }), now);
    state = assess(state, 'team-1', 'correct', now);
    expect(state.sides[0]?.energy).toBe(16);
    state = must(state, cmd(state, { type: 'SELECT_ACTION', actorId: 'host', actorRole: 'host', payload: { teamId: 'team-1', action: 'cannon' } }), now);
    expect(state.sides[0]?.energy).toBe(0);
    expect(state.board?.meters[0]?.value).toBe(126);
  });

  it('lets a kingdom side pick one resource and ignores a pass', () => {
    let { state, now } = boot('kingdom-builder', [easy, hard]);
    state = assess(state, 'team-1', 'correct', now);
    state = assess(state, 'team-2', 'incorrect', now);
    state = assess(state, 'team-2', 'incorrect', now);
    expect(state.roundPhase).toBe('ACTION');
    const view = project(state, 'host', undefined, now);
    expect(view.actionChoices?.[0]?.actions).toEqual(['food', 'wood', 'stone', 'pass']);
    state = must(state, cmd(state, { type: 'SELECT_ACTION', actorId: 'host', actorRole: 'host', payload: { teamId: 'team-1', action: 'wood' } }), now);
    expect(state.sides[0]?.bag).toEqual({ food: 0, wood: 10, stone: 0 });
    expect(state.sides[1]?.bag.wood).toBe(0);
    state = must(state, cmd(state, { type: 'NEXT', actorId: 'host', actorRole: 'host' }), now);
    state = assess(state, 'team-1', 'correct', now);
    state = assess(state, 'team-2', 'incorrect', now);
    state = assess(state, 'team-2', 'incorrect', now);
    state = must(state, cmd(state, { type: 'SELECT_ACTION', actorId: 'host', actorRole: 'host', payload: { teamId: 'team-1', action: 'pass' } }), now);
    expect(state.sides[0]?.bag.wood).toBe(10);
  });

  it('opens an escape lock only on a full correct and caps the door', () => {
    const items = [0, 1, 2, 3, 4, 5].map((index) => ({ ...TF, id: `door-${index}` }));
    let { state, now } = boot('escape-room', items);
    state = assess(state, 'team-1', 'partial', now);
    expect(state.board?.meters[0]?.value).toBe(0);
    for (let i = 0; i < 5; i++) {
      state = must(state, cmd(state, { type: 'NEXT', actorId: 'host', actorRole: 'host' }), now);
      state = assess(state, 'team-1', 'correct', now);
    }
    expect(state.board?.meters[0]?.value).toBe(4);
    expect(state.board?.meters[0]?.value).toBe(4);
  });

  it('fills a puzzle tile only when the answer is correct or corrected', () => {
    let { state, now } = boot('knowledge-puzzle', [easy, hard]);
    state = assess(state, 'team-1', 'partial', now);
    expect(state.board?.meters[0]?.value).toBe(0);
    state = must(state, cmd(state, { type: 'NEXT', actorId: 'host', actorRole: 'host' }), now);
    state = assess(state, 'team-1', 'incorrect', now);
    state = assess(state, 'team-1', 'correct', now);
    expect(state.board?.meters[0]?.value).toBe(1);
  });

  it('moves the lab only on a hard correct item', () => {
    let { state, now } = boot('virtual-lab', [easy, hard]);
    state = assess(state, 'team-1', 'correct', now);
    expect(state.board?.meters[0]?.value).toBe(0);
    state = must(state, cmd(state, { type: 'NEXT', actorId: 'host', actorRole: 'host' }), now);
    state = assess(state, 'team-1', 'correct', now);
    expect(state.board?.meters[0]?.value).toBe(1);
  });

  it('slips a climber on a wrong answer and keeps altitude at zero', () => {
    let { state, now } = boot('mountain-climb', [easy, hard]);
    state = assess(state, 'team-1', 'correct', now);
    state = assess(state, 'team-2', 'incorrect', now);
    state = assess(state, 'team-2', 'incorrect', now);
    expect(state.sides.map((side) => side.position)).toEqual([8, 0]);
    state = must(state, cmd(state, { type: 'NEXT', actorId: 'host', actorRole: 'host' }), now);
    state = assess(state, 'team-1', 'incorrect', now);
    state = assess(state, 'team-1', 'incorrect', now);
    state = assess(state, 'team-2', 'incorrect', now);
    state = assess(state, 'team-2', 'incorrect', now);
    expect(state.sides.map((side) => side.position)).toEqual([4, 0]);
  });

  it('adds and removes startup cash without going negative', () => {
    let { state, now } = boot('startup', [easy, hard]);
    state = assess(state, 'team-1', 'incorrect', now);
    state = assess(state, 'team-1', 'incorrect', now);
    state = assess(state, 'team-2', 'correct', now);
    expect(state.sides.map((side) => side.position)).toEqual([0, 12]);
    state = must(state, cmd(state, { type: 'NEXT', actorId: 'host', actorRole: 'host' }), now);
    state = assess(state, 'team-1', 'incorrect', now);
    state = assess(state, 'team-1', 'incorrect', now);
    state = assess(state, 'team-2', 'incorrect', now);
    state = assess(state, 'team-2', 'incorrect', now);
    expect(state.sides.map((side) => side.position)).toEqual([0, 7]);
  });
});

describe('least-covered templates', () => {
  const easy = { ...TF, id: 'easy', difficulty: 1 };
  const hard = { ...SHORT, id: 'hard', difficulty: 2 };

  function boot(templateId: string, items: LearningItem[]) {
    let state = base(templateId, 'HOST_ONLY', items);
    const now = 11_000;
    state = must(state, cmd(state, { type: 'ENTER_LOBBY', actorId: 'system', actorRole: 'system' }), now);
    state = must(state, cmd(state, { type: 'START', actorId: 'host', actorRole: 'host' }), now);
    return { state, now };
  }

  function assess(state: CoreState, teamId: string, outcome: string, now: number) {
    return must(state, cmd(state, { type: 'MANUAL_ASSESS', actorId: 'host', actorRole: 'host', payload: { teamId, outcome } }), now);
  }

  function bothWrong(state: CoreState, now: number) {
    state = assess(state, 'team-1', 'incorrect', now);
    state = assess(state, 'team-1', 'incorrect', now);
    state = assess(state, 'team-2', 'incorrect', now);
    return assess(state, 'team-2', 'incorrect', now);
  }

  it('steps back in the maze only after two wrong rounds', () => {
    let { state, now } = boot('maze', [easy, hard, easy]);
    state = assess(state, 'team-1', 'correct', now);
    state = assess(state, 'team-2', 'incorrect', now);
    state = assess(state, 'team-2', 'incorrect', now);
    expect(state.sides.map((side) => side.position)).toEqual([1, 0]);
    expect(state.sides[1]?.streak).toBe(1);
    state = must(state, cmd(state, { type: 'NEXT', actorId: 'host', actorRole: 'host' }), now);
    state = bothWrong(state, now);
    expect(state.sides[1]?.position).toBe(0);
    expect(state.sides[1]?.streak).toBe(0);
    expect(state.sides[0]?.position).toBe(1);
  });

  it('scores a soccer shot, then a doubled shot after a pass', () => {
    let { state, now } = boot('knowledge-soccer', [easy, hard, easy]);
    state = assess(state, 'team-1', 'correct', now);
    state = assess(state, 'team-2', 'incorrect', now);
    state = assess(state, 'team-2', 'incorrect', now);
    state = must(state, cmd(state, { type: 'SELECT_ACTION', actorId: 'host', actorRole: 'host', payload: { teamId: 'team-1', action: 'shot' } }), now);
    expect(state.sides[0]?.position).toBe(1);
    state = must(state, cmd(state, { type: 'NEXT', actorId: 'host', actorRole: 'host' }), now);
    state = assess(state, 'team-1', 'correct', now);
    state = assess(state, 'team-2', 'incorrect', now);
    state = assess(state, 'team-2', 'incorrect', now);
    state = must(state, cmd(state, { type: 'SELECT_ACTION', actorId: 'host', actorRole: 'host', payload: { teamId: 'team-1', action: 'pass' } }), now);
    state = must(state, cmd(state, { type: 'NEXT', actorId: 'host', actorRole: 'host' }), now);
    state = assess(state, 'team-1', 'correct', now);
    state = assess(state, 'team-2', 'incorrect', now);
    state = assess(state, 'team-2', 'incorrect', now);
    state = must(state, cmd(state, { type: 'SELECT_ACTION', actorId: 'host', actorRole: 'host', payload: { teamId: 'team-1', action: 'shot' } }), now);
    expect(state.sides[0]?.position).toBe(3);
  });

  it('speeds the boat only when row and steer alternate', () => {
    let { state, now } = boot('boat-race', [easy, hard]);
    state = assess(state, 'team-1', 'correct', now);
    state = assess(state, 'team-2', 'incorrect', now);
    state = assess(state, 'team-2', 'incorrect', now);
    state = must(state, cmd(state, { type: 'SELECT_ACTION', actorId: 'host', actorRole: 'host', payload: { teamId: 'team-1', action: 'row' } }), now);
    expect(state.sides[0]?.position).toBe(6);
    state = must(state, cmd(state, { type: 'NEXT', actorId: 'host', actorRole: 'host' }), now);
    state = assess(state, 'team-1', 'correct', now);
    state = assess(state, 'team-2', 'incorrect', now);
    state = assess(state, 'team-2', 'incorrect', now);
    state = must(state, cmd(state, { type: 'SELECT_ACTION', actorId: 'host', actorRole: 'host', payload: { teamId: 'team-1', action: 'steer' } }), now);
    expect(state.sides[0]?.position).toBe(14);
  });

  it('opens egypt rooms by question type and closes one on a miss', () => {
    let { state, now } = boot('egypt', [ORDER, easy]);
    state = assess(state, 'team-1', 'correct', now);
    expect(state.board?.meters[0]?.value).toBe(2);
    state = must(state, cmd(state, { type: 'NEXT', actorId: 'host', actorRole: 'host' }), now);
    state = assess(state, 'team-1', 'incorrect', now);
    state = assess(state, 'team-1', 'incorrect', now);
    expect(state.board?.meters[0]?.value).toBe(1);
  });

  it('serves a cover only while the kitchen still has stock', () => {
    let { state, now } = boot('restaurant', [easy, hard]);
    state = assess(state, 'team-1', 'correct', now);
    expect(state.board?.meters.map((meter) => meter.value)).toEqual([4, 1]);
    state = must(state, cmd(state, { type: 'NEXT', actorId: 'host', actorRole: 'host' }), now);
    state = assess(state, 'team-1', 'incorrect', now);
    state = assess(state, 'team-1', 'incorrect', now);
    expect(state.board?.meters[0]?.value).toBe(3);
    expect(state.board?.meters[1]?.value).toBe(1);
  });

  it('flags a hard hospital miss for review and clears it on a hard correct', () => {
    let { state, now } = boot('hospital', [easy, hard]);
    state = assess(state, 'team-1', 'correct', now);
    expect(state.board?.meters.map((meter) => meter.value)).toEqual([0, 0]);
    state = must(state, cmd(state, { type: 'NEXT', actorId: 'host', actorRole: 'host' }), now);
    state = assess(state, 'team-1', 'partial', now);
    expect(state.board?.meters.map((meter) => meter.value)).toEqual([0, 1]);
  });

  it('needs three testimonies before a courtroom verdict', () => {
    let { state, now } = boot('courtroom', [easy, hard, easy]);
    state = assess(state, 'team-1', 'correct', now);
    const early = reduce(state, cmd(state, { type: 'SELECT_ACTION', actorId: 'host', actorRole: 'host', payload: { teamId: 'team-1', action: 'argue' } }), now);
    expect(early.ok).toBe(false);
    state = must(state, cmd(state, { type: 'SELECT_ACTION', actorId: 'host', actorRole: 'host', payload: { teamId: 'team-1', action: 'testify' } }), now);
    state = must(state, cmd(state, { type: 'NEXT', actorId: 'host', actorRole: 'host' }), now);
    state = assess(state, 'team-1', 'correct', now);
    state = must(state, cmd(state, { type: 'SELECT_ACTION', actorId: 'host', actorRole: 'host', payload: { teamId: 'team-1', action: 'testify' } }), now);
    state = must(state, cmd(state, { type: 'NEXT', actorId: 'host', actorRole: 'host' }), now);
    state = assess(state, 'team-1', 'correct', now);
    state = must(state, cmd(state, { type: 'SELECT_ACTION', actorId: 'host', actorRole: 'host', payload: { teamId: 'team-1', action: 'testify' } }), now);
    expect(state.board?.meters[0]?.value).toBe(3);
    expect(state.roundPhase).toBe('EXPLAIN');
  });

  it('closes a debate only after claim, evidence, and rebuttal', () => {
    let { state, now } = boot('debate', [easy, hard, easy]);
    for (const action of ['claim', 'evidence', 'rebuttal'] as const) {
      if (state.roundPhase === 'EXPLAIN') state = must(state, cmd(state, { type: 'NEXT', actorId: 'host', actorRole: 'host' }), now);
      state = assess(state, 'team-1', 'correct', now);
      state = must(state, cmd(state, { type: 'SELECT_ACTION', actorId: 'host', actorRole: 'host', payload: { teamId: 'team-1', action } }), now);
    }
    expect(state.board?.meters.map((meter) => meter.value)).toEqual([1, 1, 1]);
  });

  it('plays one attack card and does not let the rival hp go below zero', () => {
    let { state, now } = boot('card-arena', [easy]);
    state = assess(state, 'team-1', 'correct', now);
    state = assess(state, 'team-2', 'incorrect', now);
    state = assess(state, 'team-2', 'incorrect', now);
    expect(state.sides[0]?.bag.food).toBe(1);
    state = must(state, cmd(state, { type: 'SELECT_ACTION', actorId: 'host', actorRole: 'host', payload: { teamId: 'team-1', action: 'play' } }), now);
    expect(state.board?.meters[0]?.value).toBe(75);
    expect(state.sides[0]?.bag.food).toBe(0);
  });

  it('matches a memory pair only on two correct answers in a row', () => {
    let { state, now } = boot('memory-battle', [easy, hard, easy]);
    state = assess(state, 'team-1', 'correct', now);
    state = assess(state, 'team-2', 'incorrect', now);
    state = assess(state, 'team-2', 'incorrect', now);
    expect(state.sides[0]?.position).toBe(0);
    expect(state.sides[0]?.streak).toBe(1);
    state = must(state, cmd(state, { type: 'NEXT', actorId: 'host', actorRole: 'host' }), now);
    state = assess(state, 'team-1', 'correct', now);
    state = assess(state, 'team-2', 'incorrect', now);
    state = assess(state, 'team-2', 'incorrect', now);
    expect(state.sides[0]?.position).toBe(1);
    expect(state.sides[0]?.streak).toBe(0);
  });
});

describe('story and strategy templates', () => {
  const easy = { ...TF, id: 'easy', difficulty: 1 };
  const hard = { ...SHORT, id: 'hard', difficulty: 2 };

  function boot(templateId: string, items: LearningItem[]) {
    let state = base(templateId, 'HOST_ONLY', items);
    const now = 12_000;
    state = must(state, cmd(state, { type: 'ENTER_LOBBY', actorId: 'system', actorRole: 'system' }), now);
    state = must(state, cmd(state, { type: 'START', actorId: 'host', actorRole: 'host' }), now);
    return { state, now };
  }
  function assess(state: CoreState, outcome: string, now: number, teamId = 'team-1') {
    return must(state, cmd(state, { type: 'MANUAL_ASSESS', actorId: 'host', actorRole: 'host', payload: { teamId, outcome } }), now);
  }
  function act(state: CoreState, action: string, now: number) {
    return must(state, cmd(state, { type: 'SELECT_ACTION', actorId: 'host', actorRole: 'host', payload: { teamId: 'team-1', action } }), now);
  }

  it('closes a summit when an offer and a demand both exist', () => {
    let { state, now } = boot('summit', [easy, hard]);
    state = assess(state, 'correct', now);
    state = act(state, 'offer', now);
    state = must(state, cmd(state, { type: 'NEXT', actorId: 'host', actorRole: 'host' }), now);
    state = assess(state, 'correct', now);
    state = act(state, 'demand', now);
    expect(state.board?.meters.map((meter) => meter.value)).toEqual([1, 1, 2]);
  });

  it('adds a relay beat only when the question type changes', () => {
    let { state, now } = boot('relay-story', [easy, { ...TF, id: 'easy-2' }, ORDER]);
    state = assess(state, 'correct', now);
    expect(state.board?.meters[0]?.value).toBe(1);
    state = must(state, cmd(state, { type: 'NEXT', actorId: 'host', actorRole: 'host' }), now);
    state = assess(state, 'correct', now);
    expect(state.board?.meters[0]?.value).toBe(1);
    state = must(state, cmd(state, { type: 'NEXT', actorId: 'host', actorRole: 'host' }), now);
    state = assess(state, 'correct', now);
    expect(state.board?.meters[0]?.value).toBe(2);
  });

  it('records both branches for the world director', () => {
    let { state, now } = boot('world-director', [easy, hard]);
    state = assess(state, 'correct', now);
    state = act(state, 'path-a', now);
    state = must(state, cmd(state, { type: 'NEXT', actorId: 'host', actorRole: 'host' }), now);
    state = assess(state, 'correct', now);
    state = act(state, 'path-b', now);
    expect(state.board?.meters.map((meter) => meter.value)).toEqual([2, 1, 1]);
  });

  it('breaches a wall only after two ram segments', () => {
    let { state, now } = boot('siege', [easy, hard]);
    state = assess(state, 'correct', now);
    state = act(state, 'fortify', now);
    expect(state.board?.meters[0]?.value).toBe(100);
    state = must(state, cmd(state, { type: 'NEXT', actorId: 'host', actorRole: 'host' }), now);
    state = assess(state, 'correct', now);
    state = act(state, 'breach', now);
    expect(state.board?.meters.map((meter) => meter.value)).toEqual([70, 0]);
  });

  it('grows the tree only while the three resources stay close', () => {
    let { state, now } = boot('tree-of-life', [easy, hard]);
    state = assess(state, 'correct', now);
    state = act(state, 'water', now);
    expect(state.board?.meters.find((meter) => meter.id === 'growth')?.value).toBe(1);
    state = must(state, cmd(state, { type: 'NEXT', actorId: 'host', actorRole: 'host' }), now);
    state = assess(state, 'correct', now);
    state = act(state, 'water', now);
    expect(state.board?.meters.find((meter) => meter.id === 'water')?.value).toBe(10);
    expect(state.board?.meters.find((meter) => meter.id === 'growth')?.value).toBe(1);
  });

  it('resets the safe when the answer is wrong', () => {
    let { state, now } = boot('safe-crack', [hard, easy]);
    state = assess(state, 'correct', now);
    expect(state.board?.meters[0]?.value).toBe(1);
    state = must(state, cmd(state, { type: 'NEXT', actorId: 'host', actorRole: 'host' }), now);
    state = assess(state, 'incorrect', now);
    state = assess(state, 'incorrect', now);
    expect(state.board?.meters[0]?.value).toBe(0);
  });

  it('climbs the wisdom tower only when the item is hard enough', () => {
    let { state, now } = boot('wisdom-tower', [easy, hard]);
    state = assess(state, 'correct', now);
    state = assess(state, 'incorrect', now, 'team-2');
    state = assess(state, 'incorrect', now, 'team-2');
    expect(state.sides[0]?.position).toBe(1);
    state = must(state, cmd(state, { type: 'NEXT', actorId: 'host', actorRole: 'host' }), now);
    state = assess(state, 'correct', now);
    state = assess(state, 'incorrect', now, 'team-2');
    state = assess(state, 'incorrect', now, 'team-2');
    expect(state.sides[0]?.position).toBe(2);
  });

  it('adjusts the clock and lets a hybrid class start before anyone joins', () => {
    let state = base('knowledge-race', 'HYBRID', [easy]);
    const now = 20_000;
    state = must(state, cmd(state, { type: 'ENTER_LOBBY', actorId: 'system', actorRole: 'system' }), now);
    expect(state.sides.some((side) => side.id === 'class-local')).toBe(true);
    state = must(state, cmd(state, { type: 'START', actorId: 'host', actorRole: 'host' }), now);
    const before = state.deadlineAt ?? 0;
    state = must(state, cmd(state, { type: 'ADJUST_TIME', actorId: 'host', actorRole: 'host', payload: { deltaSec: 15 } }), now);
    expect((state.deadlineAt ?? 0) - before).toBe(15_000);
    state = must(state, cmd(state, { type: 'PAUSE', actorId: 'host', actorRole: 'host' }), now);
    expect(state.phase).toBe('PAUSED');
    state = must(state, cmd(state, { type: 'RESUME', actorId: 'host', actorRole: 'host' }), now + 1000);
    expect(state.phase).toBe('RUNNING');
  });
});

describe('avatars', () => {
  it('stores the chosen face without changing hit points', () => {
    let state = base('knowledge-fighter', 'INDIVIDUAL', [MC]);
    const now = 4_000;
    state = must(state, cmd(state, { type: 'ENTER_LOBBY', actorId: 'system', actorRole: 'system' }), now);
    const before = state.sides.map((side) => side.hp);
    state = must(state, cmd(state, { type: 'JOIN', actorId: 'p1', actorRole: 'system', payload: { alias: 'An', avatarId: 'cartoon.mario' } }), now);
    expect(state.players[0]?.avatarId).toBe('cartoon.mario');
    expect(state.sides.map((side) => side.hp)).toEqual(before);
    const view = project(state, 'player', 'p1', now);
    expect(view.me?.avatarId).toBe('cartoon.mario');
    expect(JSON.stringify(view)).not.toContain('answerSpec');
  });
});

describe('host-only', () => {
  it('lets the teacher resolve a round without student devices', () => {
    let state = base('knowledge-fighter', 'HOST_ONLY', [TF]);
    const now = 9_000;
    state = must(state, cmd(state, { type: 'ENTER_LOBBY', actorId: 'system', actorRole: 'system' }), now);
    state = must(state, cmd(state, { type: 'START', actorId: 'host', actorRole: 'host' }), now);
    const blocked = reduce(state, cmd(state, { type: 'JOIN', actorId: 'p1', actorRole: 'system', payload: { alias: 'An' } }), now);
    expect(blocked.ok).toBe(false);
    state = must(
      state,
      cmd(state, { type: 'MANUAL_ASSESS', actorId: 'host', actorRole: 'host', payload: { teamId: 'team-1', outcome: 'correct' } }),
      now,
    );
    state = must(
      state,
      cmd(state, { type: 'MANUAL_ASSESS', actorId: 'host', actorRole: 'host', payload: { teamId: 'team-2', outcome: 'incorrect' } }),
      now,
    );
    expect(state.roundPhase).toBe('QUESTION_OPEN');
    state = must(state, cmd(state, { type: 'LOCK', actorId: 'host', actorRole: 'host' }), now);
    expect(state.roundPhase).toBe('ACTION');
    const display = project(state, 'display', undefined, now);
    expect(JSON.stringify(display)).not.toContain('answerSpec');
    expect(display.revealed).toBeNull();
    state = must(
      state,
      cmd(state, { type: 'SELECT_ACTION', actorId: 'host', actorRole: 'host', payload: { teamId: 'team-1', action: 'attack' } }),
      now,
    );
    expect(state.sides.find((side) => side.id === 'team-2')?.hp).toBe(900);
    expect(state.revealed).toBe(true);
  });
});

describe('reports', () => {
  it('separates first-try accuracy and corrections from game standings', () => {
    let { state, now } = bootFighter([MC, SHORT]);
    state = must(state, cmd(state, { type: 'SUBMIT_ANSWER', actorId: 'p1', actorRole: 'player', payload: { answer: 'a' } }), now);
    state = must(state, cmd(state, { type: 'SUBMIT_ANSWER', actorId: 'p2', actorRole: 'player', payload: { answer: 'b' } }), now);
    state = must(state, cmd(state, { type: 'SUBMIT_ANSWER', actorId: 'p2', actorRole: 'player', payload: { answer: 'c' } }), now);
    state = must(state, cmd(state, { type: 'SELECT_ACTION', actorId: 'p1', actorRole: 'player', payload: { action: 'attack' } }), now);
    state = must(state, cmd(state, { type: 'NEXT', actorId: 'host', actorRole: 'host' }), now);
    state = must(state, cmd(state, { type: 'SUBMIT_ANSWER', actorId: 'p1', actorRole: 'player', payload: { answer: 'sai' } }), now);
    state = must(state, cmd(state, { type: 'SUBMIT_ANSWER', actorId: 'p1', actorRole: 'player', payload: { answer: 'CANARY_ANSWER_Z9' } }), now);
    state = must(state, cmd(state, { type: 'SUBMIT_ANSWER', actorId: 'p2', actorRole: 'player', payload: { answer: 'cũng sai' } }), now);
    state = must(state, cmd(state, { type: 'SUBMIT_ANSWER', actorId: 'p2', actorRole: 'player', payload: { answer: 'vẫn sai' } }), now);
    const report = buildReport(state);
    expect(report.learning.assessedFirst).toBe(4);
    expect(report.learning.firstTryCorrect).toBe(1);
    expect(report.learning.accuracy).toBeCloseTo(0.25);
    expect(report.learning.correctedCount).toBe(1);
    expect(report.learning.correctionRate).toBeCloseTo(1 / 3);
    expect(report.learning.byObjective.find((row) => row.objectiveId === 'obj-dia')?.sampleSize).toBe(2);
    expect(report.game.note).toMatch(/không phải điểm học tập/);
    expect(report.game.standings.some((side) => side.hp < 1000)).toBe(true);
    expect('accuracy' in report.game).toBe(false);
    expect(report.learning.commonlyWrong[0]?.prompt.length).toBeGreaterThan(0);
  });
});

describe('batched answers and new item types', () => {
  it('applies a burst of answers that share one revision', async () => {
    let state = base('knowledge-race', 'INDIVIDUAL', [MC]);
    const now = 9_000;
    const store = createMemoryStore(state);
    const step = async (command: GameCommand) => {
      const result = await commitCommand(store, command, now);
      if (!result.ok) throw new Error(result.message);
    };
    await step(cmd(store.read().state, { type: 'ENTER_LOBBY', actorId: 'system', actorRole: 'system', commandId: 'lobby-batch' }));
    for (const id of ['p1', 'p2', 'p3']) {
      const current = store.read().state;
      await step(cmd(current, { type: 'JOIN', actorId: id, actorRole: 'system', payload: { alias: id }, commandId: `join-${id}` }));
    }
    await step(cmd(store.read().state, { type: 'START', actorId: 'host', actorRole: 'host', commandId: 'start-batch' }));
    const open = store.read().state;
    const results = await commitBatch(store, ['p1', 'p2', 'p3'].map((id) => cmd(open, {
      type: 'SUBMIT_ANSWER',
      actorId: id,
      actorRole: 'player',
      payload: { answer: 'a' },
      commandId: `answer-${id}`,
      expectedRevision: open.revision,
    })), now);
    expect(results.every((result) => result.ok)).toBe(true);
    expect(store.read().state.attempts).toHaveLength(3);
    const again = await commitBatch(store, [cmd(open, {
      type: 'SUBMIT_ANSWER',
      actorId: 'p1',
      actorRole: 'player',
      payload: { answer: 'a' },
      commandId: 'answer-p1',
      expectedRevision: open.revision,
    })], now);
    expect(again[0]?.ok && again[0].duplicate).toBe(true);
    expect(store.read().state.attempts).toHaveLength(3);
  });

  it('keeps an essay pending until the rubric is graded', () => {
    const essay: LearningItem = {
      id: 'essay',
      type: 'ESSAY',
      prompt: 'Vì sao Hà Nội là thủ đô?',
      options: null,
      answerSpec: { kind: 'ESSAY', rubric: [{ id: 'r1', label: 'Nêu được mốc 1976', points: 2 }, { id: 'r2', label: 'Có dẫn chứng', points: 2 }] },
      explanation: 'Hà Nội là thủ đô từ năm 1976.',
      difficulty: 2,
      timeLimitSec: 60,
      objectiveId: 'obj-dia',
    };
    let state = base('software-company', 'HOST_ONLY', [essay]);
    const now = 10_000;
    state = must(state, cmd(state, { type: 'ENTER_LOBBY', actorId: 'system', actorRole: 'system' }), now);
    state = must(state, cmd(state, { type: 'START', actorId: 'host', actorRole: 'host' }), now);
    state = must(state, cmd(state, { type: 'SUBMIT_ANSWER', actorId: 'host', actorRole: 'host', payload: { answer: 'Vì năm 1976.', teamId: 'team-1' } }), now);
    expect(state.roundPhase).toBe('QUESTION_OPEN');
    expect(state.attempts[0]?.status).toBe('pending');
    expect(state.board?.meters.find((row) => row.id === 'bugs')?.value).toBe(4);
    state = must(state, cmd(state, { type: 'GRADE_ESSAY', actorId: 'host', actorRole: 'host', payload: { teamId: 'team-1', scores: { r1: 2, r2: 2 } } }), now);
    expect(state.attempts[0]?.status).toBe('correct');
    expect(state.board?.meters.find((row) => row.id === 'bugs')?.value).toBe(3);
  });

  it('grades a parameterized question from the bound variables', () => {
    const item: LearningItem = {
      id: 'var',
      type: 'VARIABLE',
      prompt: '{{a}} nhân 2 bằng bao nhiêu?',
      options: null,
      answerSpec: { kind: 'VARIABLE', variables: [{ name: 'a', min: 2, max: 9, step: 1 }], expression: 'a*2', tolerance: 0 },
      explanation: 'Nhân đôi số đã cho.',
      difficulty: 1,
      timeLimitSec: 20,
      objectiveId: 'obj-kh',
    };
    bindVariables(item, 'seed-a');
    expect(item.bound?.a).toBeGreaterThanOrEqual(2);
    expect(gradeItem(item, (item.bound?.a ?? 0) * 2).status).toBe('correct');
    expect(gradeItem(item, 0).status).toBe('incorrect');
    expect(evalArithmetic('a*2', { a: 4 })).toBe(8);
    const hidden = JSON.stringify(project(must(base('knowledge-fighter', 'HOST_ONLY', [item]), cmd(base('knowledge-fighter', 'HOST_ONLY', [item]), { type: 'ENTER_LOBBY', actorId: 'system', actorRole: 'system' }), 1), 'display', undefined, 1));
    expect(hidden.includes('a*2') || hidden.includes('expression')).toBe(false);
  });

  it('moves the marathon and fixes a software bug from a correct answer', () => {
    let state = base('marathon', 'HOST_ONLY', [MC]);
    const now = 11_000;
    state = must(state, cmd(state, { type: 'ENTER_LOBBY', actorId: 'system', actorRole: 'system' }), now);
    state = must(state, cmd(state, { type: 'START', actorId: 'host', actorRole: 'host' }), now);
    state = must(state, cmd(state, { type: 'MANUAL_ASSESS', actorId: 'host', actorRole: 'host', payload: { teamId: 'team-1', outcome: 'correct' } }), now);
    state = must(state, cmd(state, { type: 'MANUAL_ASSESS', actorId: 'host', actorRole: 'host', payload: { teamId: 'team-2', outcome: 'incorrect' } }), now);
    state = must(state, cmd(state, { type: 'MANUAL_ASSESS', actorId: 'host', actorRole: 'host', payload: { teamId: 'team-2', outcome: 'incorrect' } }), now);
    expect(state.sides[0]?.position).toBe(3);
    let office = base('software-company', 'HOST_ONLY', [MC]);
    office = must(office, cmd(office, { type: 'ENTER_LOBBY', actorId: 'system', actorRole: 'system' }), now);
    office = must(office, cmd(office, { type: 'START', actorId: 'host', actorRole: 'host' }), now);
    expect(office.board?.meters.find((row) => row.id === 'bugs')?.value).toBe(4);
    office = must(office, cmd(office, { type: 'MANUAL_ASSESS', actorId: 'host', actorRole: 'host', payload: { teamId: 'team-1', outcome: 'correct' } }), now);
    expect(office.board?.meters.find((row) => row.id === 'bugs')?.value).toBe(3);
  });
});
