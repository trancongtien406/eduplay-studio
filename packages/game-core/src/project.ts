import { choiceList } from './choices.js';
import { sceneRows } from './scenes.js';
import { correctLabel } from './grade.js';
import type { AttemptState, CoreState, Projection, ProjectionRole, PublicQuestion, PublicSide, StoredEvent } from './state.js';

const SECRET_KEYS = new Set([
  'answerSpec',
  'accepted',
  'correctOptionIds',
  'correctOrder',
  'items',
  'attempts',
]);

export function project(
  state: CoreState,
  role: ProjectionRole,
  participantId: string | undefined,
  now: number,
  mineOnly = false,
): Projection {
  const item = state.items.find((entry) => entry.id === state.currentItemId) ?? null;
  const me = role === 'player' ? state.players.find((player) => player.id === participantId) ?? null : null;
  const sides = mineOnly && me ? state.sides.filter((side) => side.id === me.sideId) : state.sides;
  const players = mineOnly && me ? state.players.filter((player) => player.id === me.id) : state.players;
  const revealed = state.revealed && item ? { correctLabel: correctLabel(item), explanation: item.explanation } : null;
  const showOutcome = role === 'host' || state.revealed;
  return {
    role,
    sessionId: state.sessionId,
    revision: state.revision,
    phase: state.phase,
    roundPhase: state.roundPhase,
    templateId: state.templateId,
    templateVersion: state.templateVersion,
    mode: state.mode,
    roundIndex: state.roundIndex,
    roundsTotal: state.itemOrder.length,
    serverNow: now,
    deadlineAt: state.phase === 'PAUSED' ? null : state.deadlineAt,
    joinLocked: state.joinLocked,
    backgroundKey: state.revealed ? state.backgroundExplainKey : state.backgroundPlayKey,
    question: item ? publicQuestion(state, item) : null,
    revealed,
    ...(role === 'host' && item ? { answerKey: { correctLabel: correctLabel(item), explanation: item.explanation } } : {}),
    fighter:
      state.templateId === 'knowledge-fighter'
        ? { maxHp: state.config.fighter.maxHp, sides: sides.map((side) => publicSide(state, side, showOutcome)) }
        : null,
    race:
      state.templateId === 'knowledge-race'
        ? { trackLength: state.config.race.trackLength, sides: sides.map((side) => publicSide(state, side, showOutcome)) }
        : null,
    boss: state.boss,
    board: projectBoard(state),
    actionChoices:
      role === 'host' && state.roundPhase === 'ACTION' && state.templateId !== 'knowledge-fighter' && state.templateId !== 'knowledge-race'
        ? state.sides
            .filter((side) => !side.acted && choiceList(state, side).length > 0)
            .map((side) => ({ sideId: side.id, name: side.name, actions: choiceList(state, side) }))
        : null,
    participants: players.map((player) => ({
      id: player.id,
      alias: player.alias,
      sideId: player.sideId,
      kicked: player.kicked,
      submitted: role === 'host' ? playerHasFinal(state, player.id) : false,
      avatarId: player.avatarId ?? null,
    })),
    me: me
      ? {
          participantId: me.id,
          alias: me.alias,
          avatarId: me.avatarId ?? null,
          sideId: me.sideId,
          submitted: playerHasFinal(state, me.id),
          canRetry: canRetry(state, me.id),
          lastStatus: lastStatus(state, me.id),
          canAct: canAct(state, me.sideId),
          actions: canAct(state, me.sideId) ? legalActions(state, me.sideId) : [],
          canNitro: canNitro(state, me.sideId),
        }
      : null,
    submittedCount: submittedCount(state),
    expectedCount: expectedCount(state),
    teams: state.teams,
    hostManual:
      role === 'host' && state.mode === 'HOST_ONLY'
        ? state.sides.map((side) => {
            const attempts = roundAttempts(state).filter((attempt) => attempt.sideId === side.id);
            const last = attempts[attempts.length - 1];
            return {
              teamId: side.id,
              name: side.name,
              pending: state.roundPhase === 'QUESTION_OPEN' && !isTerminal(attempts),
              lastStatus: last?.status ?? null,
            };
          })
        : null,
  };
}

export function projectEvents(events: StoredEvent[], role: ProjectionRole, participantId?: string): StoredEvent[] {
  return events
    .filter((event) => {
      if (event.visibility === 'public') return true;
      if (event.visibility === 'host') return role === 'host';
      if (event.visibility === 'self') {
        return role === 'host' || (role === 'player' && event.subjectId === participantId);
      }
      return false;
    })
    .map((event) => {
      if (role === 'host') return event;
      const payload = { ...event.payload };
      for (const key of SECRET_KEYS) delete payload[key];
      const own = role === 'player' && event.subjectId === participantId;
      if (!own) delete payload.answer;
      return { ...event, payload };
    });
}

export function collectKeys(value: unknown, keys = new Set<string>()): Set<string> {
  if (Array.isArray(value)) {
    for (const entry of value) collectKeys(entry, keys);
    return keys;
  }
  if (value && typeof value === 'object') {
    for (const [key, entry] of Object.entries(value)) {
      keys.add(key);
      collectKeys(entry, keys);
    }
  }
  return keys;
}

function publicQuestion(state: CoreState, item: CoreState['items'][number]): PublicQuestion {
  let options = item.options?.map((option) => ({ id: option.id, text: option.text, group: option.group })) ?? null;
  if (item.type === 'ORDERING' && options && state.presentationOrder) {
    options = state.presentationOrder.map((id) => options?.find((option) => option.id === id) ?? { id, text: id, group: undefined });
  }
  let prompt = item.prompt;
  for (const [name, value] of Object.entries(item.bound ?? {})) {
    prompt = prompt.replaceAll(`{{${name}}}`, String(value));
  }
  let input: PublicQuestion['input'] = 'text';
  if (item.type === 'TRUE_FALSE') input = 'boolean';
  else if (item.type === 'ORDERING') input = 'order';
  else if (item.type === 'SHORT_ANSWER' || item.type === 'ESSAY' || item.type === 'VARIABLE') input = item.type === 'ESSAY' ? 'essay' : item.type === 'VARIABLE' ? 'variable' : 'text';
  else if (item.type === 'MATCHING') input = 'match';
  else if (item.type === 'HOTSPOT') input = 'hotspot';
  else if (item.answerSpec.kind === 'MULTIPLE_CHOICE' && item.answerSpec.correctOptionIds.length > 1) input = 'multiple';
  else input = 'single';
  return {
    itemId: item.id,
    type: item.type,
    prompt,
    input,
    options,
    objectiveId: item.objectiveId,
    hotspots: item.answerSpec.kind === 'HOTSPOT'
      ? item.answerSpec.regions.map((region) => ({ ...region, label: item.options?.find((option) => option.id === region.id)?.text ?? region.id }))
      : undefined,
    rubric: item.answerSpec.kind === 'ESSAY' ? item.answerSpec.rubric.map((row) => ({ ...row })) : undefined,
  };
}

function publicSide(state: CoreState, side: CoreState['sides'][number], showOutcome: boolean): PublicSide {
  const hideChoice = state.roundPhase === 'ACTION';
  return {
    id: side.id,
    name: side.name,
    color: side.color,
    assetKey: side.assetKey,
    hp: side.hp,
    energy: side.energy,
    shield: state.revealed ? side.shield : 0,
    streak: side.streak,
    comboAvailable: showOutcome ? side.comboAvailable : false,
    position: side.position,
    nitro: side.nitro,
    nitroUsed: side.nitroUsed,
    finished: side.finished,
    finishPlace: side.finishPlace,
    roundOutcome: showOutcome ? side.roundOutcome : null,
    action: hideChoice ? null : side.action,
  };
}

function roundAttempts(state: CoreState): AttemptState[] {
  return state.attempts.filter((attempt) => attempt.roundIndex === state.roundIndex && attempt.itemId === state.currentItemId);
}

function attemptsOf(state: CoreState, participantId: string): AttemptState[] {
  return roundAttempts(state).filter((attempt) => attempt.participantId === participantId);
}

function isTerminal(attempts: AttemptState[]): boolean {
  if (attempts.length === 0) return false;
  const last = attempts[attempts.length - 1];
  if (!last) return false;
  if (last.status === 'correct' || last.status === 'partial' || last.status === 'skipped' || last.status === 'pending') return true;
  return attempts.length >= 2;
}

function playerHasFinal(state: CoreState, participantId: string): boolean {
  return isTerminal(attemptsOf(state, participantId));
}

function canRetry(state: CoreState, participantId: string): boolean {
  if (state.phase !== 'RUNNING' || state.roundPhase !== 'QUESTION_OPEN') return false;
  const attempts = attemptsOf(state, participantId);
  if (attempts.length === 0 || attempts.length >= 2) return false;
  return attempts[0]?.status === 'incorrect';
}

function lastStatus(state: CoreState, participantId: string): AttemptState['status'] | null {
  const attempts = attemptsOf(state, participantId);
  return attempts[attempts.length - 1]?.status ?? null;
}

function canAct(state: CoreState, sideId: string): boolean {
  if (state.phase !== 'RUNNING' || state.roundPhase !== 'ACTION') return false;
  const side = state.sides.find((entry) => entry.id === sideId);
  if (!side || side.acted) return false;
  return choiceList(state, side).length > 0;
}

function canNitro(state: CoreState, sideId: string): boolean {
  if (state.phase !== 'RUNNING' || state.roundPhase !== 'ACTION' || state.templateId !== 'knowledge-race') return false;
  const side = state.sides.find((entry) => entry.id === sideId);
  return Boolean(side && side.nitro > 0 && !side.nitroUsed && !side.acted);
}

function legalActions(state: CoreState, sideId: string): string[] {
  const side = state.sides.find((entry) => entry.id === sideId);
  if (!side) return [];
  return choiceList(state, side);
}

function projectBoard(state: CoreState): Projection['board'] {
  const board = state.board;
  if (!board) return null;
  if (board.kind === 'climb' || board.kind === 'startup') {
    const max = board.meters[0]?.max ?? 1;
    const label = board.meters[0]?.label ?? '';
    return {
      kind: board.kind,
      meters: state.sides.map((side) => ({ id: side.id, label: side.name, value: side.position, max })),
      rows: state.sides.map((side) => ({ id: side.id, name: side.name, value: side.position, max, detail: label })),
    };
  }
  if (board.kind === 'kingdom') {
    return {
      kind: 'kingdom',
      meters: board.meters,
      rows: state.sides.map((side) => ({
        id: side.id,
        name: side.name,
        value: Math.min(side.bag.food, side.bag.wood, side.bag.stone),
        max: 20,
        detail: `Lương ${side.bag.food} · Gỗ ${side.bag.wood} · Đá ${side.bag.stone}`,
      })),
    };
  }
  const rows = sceneRows(state);
  if (rows.length > 0) return { kind: board.kind, meters: board.meters, rows };
  if (board.kind === 'wave') {
    return {
      kind: 'wave',
      meters: board.meters,
      rows: state.sides.map((side) => ({
        id: side.id,
        name: side.name,
        value: side.energy,
        max: Math.max(16, side.energy),
        detail: `Vàng ${side.energy}`,
      })),
    };
  }
  return { kind: board.kind, meters: board.meters, rows: [] };
}

function submittedCount(state: CoreState): number {
  if (state.mode === 'HOST_ONLY') return state.sides.filter((side) => isTerminal(roundAttempts(state).filter((attempt) => attempt.sideId === side.id))).length;
  return state.players.filter((player) => !player.kicked && playerHasFinal(state, player.id)).length;
}

function expectedCount(state: CoreState): number {
  if (state.mode === 'HOST_ONLY') return state.sides.length;
  return state.players.filter((player) => !player.kicked).length;
}
