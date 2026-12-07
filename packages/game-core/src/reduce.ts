import type { AttemptStatus, ErrorCode, LearningItem } from '@eduplay/contracts';
import { bindVariables, correctLabel, gradeItem } from './grade.js';
import { choiceList } from './choices.js';
import { emptySide, shuffle, teamColor } from './create.js';
import {
  applySceneChoice,
  applySceneOutcome,
  defaultSceneAction,
  initSceneBoard,
  isClassScene,
  keepsEnergy,
  keepsShield,
} from './scenes.js';
import type {
  AttemptState,
  CoreState,
  DomainEvent,
  GameCommand,
  ReduceResult,
  RoundOutcome,
  SideState,
} from './state.js';

const HOST = new Set([
  'LOCK_LOBBY',
  'KICK',
  'START',
  'PAUSE',
  'RESUME',
  'OPEN_ROUND',
  'LOCK',
  'SKIP',
  'SUBMIT_ANSWER',
  'GRADE_ESSAY',
  'MANUAL_ASSESS',
  'SELECT_ACTION',
  'USE_NITRO',
  'NEXT',
  'ADJUST_TIME',
  'END',
  'CANCEL',
]);
const PLAYER = new Set(['SUBMIT_ANSWER', 'SELECT_ACTION', 'USE_NITRO']);
const SYSTEM = new Set(['ENTER_LOBBY', 'JOIN', 'TIMEOUT', 'COMPLETE', 'RESTORE_WORLD']);

export function reduce(input: CoreState, command: GameCommand, now: number): ReduceResult {
  const state = cloneState(input);
  return reduceInPlace(state, command, now);
}

/** Mutates `state`. Submit and join reject before they change it. */
export function reduceInPlace(state: CoreState, command: GameCommand, now: number): ReduceResult {
  if (command.actorRole === 'display' || !allowed(command)) {
    return fail(state, 'FORBIDDEN', 'Không đúng quyền với lệnh này');
  }
  const revision = state.revision;
  const events: DomainEvent[] = [];
  const problem = apply(state, command, now, (event) => events.push(event));
  if (problem) return fail(state, problem.error, problem.message);
  state.revision = revision + 1;
  return { ok: true, state, events, revision: state.revision };
}

function allowed(command: GameCommand): boolean {
  if (command.actorRole === 'host') return HOST.has(command.type);
  if (command.actorRole === 'player') return PLAYER.has(command.type);
  if (command.actorRole === 'system') return SYSTEM.has(command.type);
  return false;
}

function fail(input: CoreState, error: ErrorCode, message: string): ReduceResult {
  return { ok: false, error, revision: input.revision, message };
}

type Problem = { error: 'FORBIDDEN' | 'ROOM_CLOSED' | 'INVALID_STATE' | 'DEADLINE_PASSED' | 'INVALID_PAYLOAD'; message: string } | null;

function apply(state: CoreState, command: GameCommand, now: number, emit: (event: DomainEvent) => void): Problem {
  const payload = command.payload ?? {};
  switch (command.type) {
    case 'ENTER_LOBBY':
      return enterLobby(state, emit);
    case 'JOIN':
      return join(state, command, payload, emit);
    case 'LOCK_LOBBY':
      state.joinLocked = true;
      emit(phaseEvent(state, 'Đã khóa phòng'));
      return null;
    case 'KICK':
      return kick(state, payload, emit);
    case 'START':
      return start(state, now, emit);
    case 'PAUSE':
      return pause(state, now, emit);
    case 'RESUME':
      return resume(state, now, emit);
    case 'ADJUST_TIME':
      return adjustTime(state, payload, now, emit);
    case 'RESTORE_WORLD':
      return restore(state, payload);
    case 'OPEN_ROUND':
      return openIfReady(state, now, emit);
    case 'LOCK':
      return lockQuestion(state, now, emit);
    case 'TIMEOUT':
      return timeout(state, now, emit);
    case 'SKIP':
      return skip(state, now, emit);
    case 'SUBMIT_ANSWER':
      return submit(state, command, payload, now, emit);
    case 'GRADE_ESSAY':
      return gradeEssay(state, payload, now, emit);
    case 'MANUAL_ASSESS':
      return manual(state, payload, now, emit);
    case 'SELECT_ACTION':
      return selectAction(state, command, payload, emit);
    case 'USE_NITRO':
      return useNitro(state, command, payload, emit);
    case 'NEXT':
      return next(state, now, emit);
    case 'END':
      return end(state, emit);
    case 'CANCEL':
      return cancel(state, payload, emit);
    case 'COMPLETE':
      return complete(state, emit);
    default:
      return { error: 'INVALID_PAYLOAD', message: 'Lệnh không được hỗ trợ' };
  }
}

function enterLobby(state: CoreState, emit: (event: DomainEvent) => void): Problem {
  if (state.phase !== 'CREATED') return { error: 'INVALID_STATE', message: 'Phòng không ở trạng thái tạo mới' };
  state.phase = 'LOBBY';
  initBoard(state);
  if (sharedBoard(state.templateId) && state.mode === 'HOST_ONLY') {
    const assetKey = state.characterKeys[0] ?? 'platform.brand.mark';
    state.teams.push({ id: 'team-1', name: 'Cả lớp', color: '#6b2d5b', assetKey });
    state.sides.push(emptySide({ id: 'team-1', name: 'Cả lớp', color: '#6b2d5b', assetKey, maxHp: state.config.fighter.maxHp }));
    emit(phaseEvent(state, 'Mở sảnh'));
    return null;
  }
  const needsTeams = state.templateId === 'knowledge-fighter' || (state.mode !== 'INDIVIDUAL' && state.mode !== 'HYBRID');
  if (needsTeams) {
    const names: [string, string] = ['Đội Đỏ', 'Đội Lam'];
    names.forEach((name, index) => {
      const id = `team-${index + 1}`;
      const color = teamColor(index);
      const assetKey = state.characterKeys[index % state.characterKeys.length] ?? state.characterKeys[0];
      state.teams.push({ id, name, color, assetKey });
      state.sides.push(emptySide({ id, name, color, assetKey, maxHp: state.config.fighter.maxHp }));
    });
  }
  if (state.mode === 'HYBRID') {
    const assetKey = state.characterKeys[0] ?? 'platform.brand.mark';
    state.sides.push(emptySide({ id: 'class-local', name: 'Tại lớp', color: '#6b2d5b', assetKey, maxHp: state.config.fighter.maxHp }));
  }
  emit(phaseEvent(state, 'Mở sảnh'));
  return null;
}

function join(state: CoreState, command: GameCommand, payload: Record<string, unknown>, emit: (event: DomainEvent) => void): Problem {
  if (state.joinLocked) return { error: 'ROOM_CLOSED', message: 'Phòng đã khóa danh sách' };
  if (state.phase !== 'LOBBY' && state.phase !== 'RUNNING') {
    return { error: 'INVALID_STATE', message: 'Không thể vào phòng lúc này' };
  }
  if (state.mode === 'HOST_ONLY') return { error: 'INVALID_STATE', message: 'Phòng máy chiếu không nhận thiết bị học sinh' };
  const alias = typeof payload.alias === 'string' ? payload.alias.trim() : '';
  if (alias.length < 2 || alias.length > 20) return { error: 'INVALID_PAYLOAD', message: 'Bí danh không hợp lệ' };
  if (state.players.some((player) => player.id === command.actorId)) {
    return { error: 'INVALID_STATE', message: 'Học sinh đã ở trong phòng' };
  }
  let sideId = command.actorId;
  let teamId: string | null = null;
  if (state.templateId === 'knowledge-fighter' || state.mode === 'TEAM') {
    const team = smallestTeam(state);
    if (!team) return { error: 'INVALID_STATE', message: 'Chưa có đội' };
    teamId = team.id;
    sideId = team.id;
  } else {
    const index = state.sides.length;
    const assetKey = state.characterKeys[index % state.characterKeys.length] ?? state.characterKeys[0];
    const color = ['#d84a2f', '#1f6f93', '#e2a322', '#0f6e62'][index % 4] ?? '#1c2430';
    state.sides.push(emptySide({ id: command.actorId, name: alias, color, assetKey, maxHp: state.config.fighter.maxHp }));
  }
  const avatarId = typeof payload.avatarId === 'string' && payload.avatarId.length > 0 ? payload.avatarId : null;
  state.players.push({ id: command.actorId, alias, teamId, sideId, kicked: false, avatarId });
  emit({ type: 'JOINED', visibility: 'public', subjectId: command.actorId, payload: { alias, sideId, avatarId } });
  return null;
}

function kick(state: CoreState, payload: Record<string, unknown>, emit: (event: DomainEvent) => void): Problem {
  const participantId = stringField(payload, 'participantId');
  const player = state.players.find((entry) => entry.id === participantId);
  if (!player) return { error: 'INVALID_PAYLOAD', message: 'Không thấy học sinh' };
  player.kicked = true;
  emit({ type: 'KICKED', visibility: 'public', subjectId: player.id, payload: { alias: player.alias } });
  return null;
}

function start(state: CoreState, now: number, emit: (event: DomainEvent) => void): Problem {
  if (state.phase !== 'LOBBY') return { error: 'INVALID_STATE', message: 'Chỉ bắt đầu từ sảnh' };
  if (state.itemOrder.length === 0) return { error: 'INVALID_STATE', message: 'Không có câu hỏi' };
  if (state.mode !== 'HOST_ONLY' && state.mode !== 'HYBRID' && state.players.filter((player) => !player.kicked).length === 0) {
    return { error: 'INVALID_STATE', message: 'Chưa có học sinh trong phòng' };
  }
  if (state.sides.length === 0) return { error: 'INVALID_STATE', message: 'Chưa có người chơi' };
  state.phase = 'RUNNING';
  return openRound(state, 0, now, emit);
}

function pause(state: CoreState, now: number, emit: (event: DomainEvent) => void): Problem {
  if (state.phase !== 'RUNNING') return { error: 'INVALID_STATE', message: 'Phòng chưa đang chạy' };
  state.phase = 'PAUSED';
  if (state.deadlineAt != null) {
    state.frozenRemainingMs = Math.max(0, state.deadlineAt - now);
    state.deadlineAt = null;
  }
  emit(phaseEvent(state, 'Tạm dừng'));
  return null;
}

function resume(state: CoreState, now: number, emit: (event: DomainEvent) => void): Problem {
  if (state.phase !== 'PAUSED') return { error: 'INVALID_STATE', message: 'Phòng không tạm dừng' };
  state.phase = 'RUNNING';
  if (state.frozenRemainingMs != null) {
    state.deadlineAt = now + state.frozenRemainingMs;
    state.frozenRemainingMs = null;
  }
  emit(phaseEvent(state, 'Tiếp tục'));
  return null;
}

function openIfReady(state: CoreState, now: number, emit: (event: DomainEvent) => void): Problem {
  if (state.phase !== 'RUNNING' || state.roundPhase !== 'PREPARE') {
    return { error: 'INVALID_STATE', message: 'Chưa tới lượt mở câu' };
  }
  return openRound(state, Math.max(0, state.roundIndex), now, emit);
}

function timeout(state: CoreState, now: number, emit: (event: DomainEvent) => void): Problem {
  if (state.phase !== 'RUNNING' || state.deadlineAt == null || now < state.deadlineAt) {
    return { error: 'INVALID_STATE', message: 'Chưa hết giờ' };
  }
  if (state.roundPhase === 'QUESTION_OPEN') return lockQuestion(state, now, emit);
  if (state.roundPhase === 'ACTION') {
    defaultRemaining(state);
    closeAction(state, emit);
    return null;
  }
  return { error: 'INVALID_STATE', message: 'Không có hạn để khóa' };
}

function skip(state: CoreState, _now: number, emit: (event: DomainEvent) => void): Problem {
  if (state.phase !== 'RUNNING') return { error: 'INVALID_STATE', message: 'Phòng chưa đang chạy' };
  if (state.roundPhase === 'QUESTION_OPEN') {
    fillMissing(state, 'skip', emit);
    for (const side of state.sides) side.roundOutcome = 'skipped';
    enterExplain(state, emit);
    return null;
  }
  if (state.roundPhase === 'ACTION') {
    for (const side of state.sides) {
      if (sideNeedsAction(state, side) && !side.acted) {
        side.action = 'pass';
        side.acted = true;
      }
    }
    closeAction(state, emit);
    return null;
  }
  return { error: 'INVALID_STATE', message: 'Không bỏ qua được lúc này' };
}

function submit(
  state: CoreState,
  command: GameCommand,
  payload: Record<string, unknown>,
  now: number,
  emit: (event: DomainEvent) => void,
): Problem {
  if (state.phase !== 'RUNNING' || state.roundPhase !== 'QUESTION_OPEN') {
    return { error: 'INVALID_STATE', message: 'Chưa mở lượt trả lời' };
  }
  if (state.deadlineAt != null && now > state.deadlineAt) {
    return { error: 'DEADLINE_PASSED', message: 'Hết giờ trả lời' };
  }
  const player = state.players.find((entry) => entry.id === command.actorId && !entry.kicked);
  const hostSide = !player && command.actorRole === 'host' ? hostAnswerSide(state, payload) : null;
  if (!player && !hostSide) return { error: 'FORBIDDEN', message: 'Bạn không ở trong phòng' };
  const participantId = player?.id ?? `host:${hostSide?.id}`;
  const sideId = player?.sideId ?? hostSide?.id ?? '';
  const prev = attemptsFor(state, (attempt) => attempt.participantId === participantId);
  if (prev.some((attempt) => attempt.status === 'correct' || attempt.status === 'pending') || prev.length >= 2) {
    return { error: 'INVALID_STATE', message: 'Bạn đã trả lời xong câu này' };
  }
  const item = currentItem(state);
  if (!item) return { error: 'INVALID_STATE', message: 'Không có câu hỏi' };
  if (hostSide && !['ESSAY', 'MATCHING', 'HOTSPOT', 'VARIABLE'].includes(item.type)) {
    return { error: 'INVALID_STATE', message: 'Câu này chấm bằng nút đúng hoặc sai' };
  }
  const graded = gradeItem(item, payload.answer);
  const corrected = prev.length === 1 && graded.status === 'correct' && prev[0]?.status !== 'correct';
  pushAttempt(state, emit, {
    participantId,
    sideId,
    answer: payload.answer ?? null,
    status: graded.status,
    score: graded.score,
    firstTry: prev.length === 0,
    corrected,
    source: hostSide ? 'host' : 'player',
    objectiveId: item.objectiveId,
  });
  if (everyoneTerminal(state)) return lockQuestion(state, now, emit);
  return null;
}

function hostAnswerSide(state: CoreState, payload: Record<string, unknown>): SideState | null {
  if (state.mode !== 'HOST_ONLY' && state.mode !== 'HYBRID') return null;
  const teamId = typeof payload.teamId === 'string' ? payload.teamId : state.sides[0]?.id;
  if (state.mode === 'HYBRID' && teamId !== 'class-local') return null;
  return state.sides.find((side) => side.id === teamId) ?? null;
}

function gradeEssay(state: CoreState, payload: Record<string, unknown>, now: number, emit: (event: DomainEvent) => void): Problem {
  if (state.phase !== 'RUNNING') return { error: 'INVALID_STATE', message: 'Phòng chưa đang chạy' };
  const item = currentItem(state);
  if (!item || item.type !== 'ESSAY' || item.answerSpec.kind !== 'ESSAY') {
    return { error: 'INVALID_STATE', message: 'Câu này không chấm bằng rubric' };
  }
  const scores = payload.scores;
  if (!scores || typeof scores !== 'object' || Array.isArray(scores)) {
    return { error: 'INVALID_PAYLOAD', message: 'Thiếu điểm rubric' };
  }
  let earned = 0;
  let possible = 0;
  for (const criterion of item.answerSpec.rubric) {
    const raw = Number((scores as Record<string, unknown>)[criterion.id]);
    if (!Number.isInteger(raw) || raw < 0 || raw > criterion.points) {
      return { error: 'INVALID_PAYLOAD', message: 'Điểm rubric không hợp lệ' };
    }
    earned += raw;
    possible += criterion.points;
  }
  const ratio = possible === 0 ? 0 : earned / possible;
  const outcome: RoundOutcome = ratio >= 0.8 ? 'correct' : ratio >= 0.5 ? 'partial' : 'incorrect';
  const teamId = typeof payload.teamId === 'string' ? payload.teamId : null;
  const participantId = typeof payload.participantId === 'string' ? payload.participantId : null;
  const attempt = [...state.attempts].reverse().find((row) =>
    row.itemId === item.id
    && row.roundIndex === state.roundIndex
    && row.status === 'pending'
    && (participantId ? row.participantId === participantId : row.sideId === (teamId ?? row.sideId)),
  );
  if (!attempt) return { error: 'INVALID_STATE', message: 'Chưa có bài chờ chấm' };
  attempt.status = outcome === 'correct' ? 'correct' : outcome === 'partial' ? 'partial' : 'incorrect';
  attempt.score = ratio;
  emit({ type: 'ESSAY_GRADED', visibility: 'host', subjectId: attempt.participantId, payload: { status: attempt.status, score: ratio } });
  if (state.roundPhase === 'QUESTION_OPEN') {
    if (everyoneTerminal(state)) return lockQuestion(state, now, emit);
    return null;
  }
  const side = state.sides.find((entry) => entry.id === attempt.sideId);
  if (side) applyOutcome(state, side, outcome, item);
  return null;
}

function adjustTime(state: CoreState, payload: Record<string, unknown>, now: number, emit: (event: DomainEvent) => void): Problem {
  if (state.phase !== 'RUNNING' || state.deadlineAt == null) return { error: 'INVALID_STATE', message: 'Chưa có đồng hồ để chỉnh' };
  const delta = Number(payload.deltaSec);
  if (!Number.isFinite(delta) || delta < -120 || delta > 180) return { error: 'INVALID_PAYLOAD', message: 'Chỉ cộng hoặc trừ trong khoảng cho phép' };
  state.deadlineAt = Math.max(now + 1000, state.deadlineAt + delta * 1000);
  emit(phaseEvent(state, 'Chỉnh giờ'));
  return null;
}

function restore(state: CoreState, payload: Record<string, unknown>): Problem {
  const meters = Array.isArray(payload.meters) ? payload.meters : [];
  for (const entry of meters) {
    if (!entry || typeof entry !== 'object') continue;
    const id = stringField(entry as Record<string, unknown>, 'id');
    const value = Number((entry as { value?: unknown }).value);
    const row = state.board?.meters.find((meter) => meter.id === id);
    if (row && Number.isFinite(value)) row.value = Math.max(0, Math.min(row.max, value));
  }
  return null;
}

function manual(state: CoreState, payload: Record<string, unknown>, now: number, emit: (event: DomainEvent) => void): Problem {
  const teamIdPreview = stringField(payload, 'teamId');
  const hybridClass = state.mode === 'HYBRID' && teamIdPreview === 'class-local';
  if (state.mode !== 'HOST_ONLY' && !hybridClass) return { error: 'INVALID_STATE', message: 'Chấm tay chỉ dùng ở chế độ máy chiếu hoặc phía tại lớp' };
  if (state.phase !== 'RUNNING' || state.roundPhase !== 'QUESTION_OPEN') {
    return { error: 'INVALID_STATE', message: 'Chưa mở lượt chấm' };
  }
  const teamId = stringField(payload, 'teamId');
  const outcome = stringField(payload, 'outcome');
  if (!teamId || !['correct', 'partial', 'incorrect'].includes(outcome)) {
    return { error: 'INVALID_PAYLOAD', message: 'Thiếu đội hoặc kết quả' };
  }
  const side = state.sides.find((entry) => entry.id === teamId);
  if (!side) return { error: 'INVALID_PAYLOAD', message: 'Không thấy đội' };
  const item = currentItem(state);
  if (!item) return { error: 'INVALID_STATE', message: 'Không có câu hỏi' };
  const prev = attemptsFor(state, (attempt) => attempt.sideId === side.id && attempt.source === 'host');
  if (prev.some((attempt) => attempt.status === 'correct')) {
    return { error: 'INVALID_STATE', message: 'Đội này đã được chấm đúng' };
  }
  if (prev.length >= 2) return { error: 'INVALID_STATE', message: 'Đội này đã hết lượt' };
  const status = outcome as AttemptStatus;
  const corrected = prev.length === 1 && status === 'correct';
  const score = status === 'correct' ? 1 : status === 'partial' ? 0.5 : 0;
  pushAttempt(state, emit, {
    participantId: `host:${side.id}`,
    sideId: side.id,
    answer: { manual: true, outcome },
    status,
    score,
    firstTry: prev.length === 0,
    corrected,
    source: 'host',
    objectiveId: item.objectiveId,
  });
  if (everyoneTerminal(state)) return lockQuestion(state, now, emit);
  return null;
}

function selectAction(state: CoreState, command: GameCommand, payload: Record<string, unknown>, emit: (event: DomainEvent) => void): Problem {
  if (state.phase !== 'RUNNING' || state.roundPhase !== 'ACTION') {
    return { error: 'INVALID_STATE', message: 'Chưa tới lượt chọn hành động' };
  }
  const side = actorSide(state, command, stringField(payload, 'teamId'));
  if (!side) return { error: 'FORBIDDEN', message: 'Không chọn hộ được đội này' };
  if (side.acted) return { error: 'INVALID_STATE', message: 'Đội đã chọn hành động' };
  const action = stringField(payload, 'action');
  const allowedActions = choiceList(state, side);
  if (!allowedActions.includes(action)) return { error: 'INVALID_PAYLOAD', message: 'Hành động không hợp lệ' };
  side.action = action as SideState['action'];
  side.acted = true;
  if (state.templateId !== 'knowledge-fighter') applyChoice(state, side, action);
  emit({
    type: 'ACTION_SELECTED',
    visibility: 'public',
    subjectId: side.id,
    payload: { action },
  });
  if (allRequiredActed(state)) closeAction(state, emit);
  return null;
}

function useNitro(state: CoreState, command: GameCommand, payload: Record<string, unknown>, emit: (event: DomainEvent) => void): Problem {
  if (state.templateId !== 'knowledge-race') return { error: 'INVALID_STATE', message: 'Chỉ đua xe dùng nitro' };
  if (state.phase !== 'RUNNING' || state.roundPhase !== 'ACTION') {
    return { error: 'INVALID_STATE', message: 'Chưa tới lượt nitro' };
  }
  const side = actorSide(state, command, stringField(payload, 'teamId'));
  if (!side) return { error: 'FORBIDDEN', message: 'Không dùng nitro cho đội này' };
  if (side.nitro <= 0 || side.nitroUsed || side.acted) {
    return { error: 'INVALID_STATE', message: 'Không còn lượt nitro' };
  }
  const track = state.config.race.trackLength;
  side.position = clamp(side.position + state.config.race.nitroBoost, 0, track);
  side.nitro -= 1;
  side.nitroUsed = true;
  side.acted = true;
  side.action = 'pass';
  markFinished(state, side);
  emit({
    type: 'NITRO_USED',
    visibility: 'public',
    subjectId: side.id,
    payload: { position: side.position, nitro: side.nitro },
  });
  if (allRequiredActed(state)) closeAction(state, emit);
  return null;
}

function next(state: CoreState, now: number, emit: (event: DomainEvent) => void): Problem {
  if (state.phase !== 'RUNNING') return { error: 'INVALID_STATE', message: 'Phòng chưa đang chạy' };
  if (state.roundPhase === 'ACTION') {
    defaultRemaining(state);
    closeAction(state, emit);
    return null;
  }
  if (state.roundPhase !== 'EXPLAIN') return { error: 'INVALID_STATE', message: 'Hãy chốt câu trước khi sang câu sau' };
  const upcoming = state.roundIndex + 1;
  if (upcoming >= state.itemOrder.length) {
    state.phase = 'FINISHING';
    state.roundPhase = 'DONE';
    state.deadlineAt = null;
    emit(phaseEvent(state, 'Chốt phiên'));
    return null;
  }
  return openRound(state, upcoming, now, emit);
}

function end(state: CoreState, emit: (event: DomainEvent) => void): Problem {
  if (state.phase !== 'RUNNING' && state.phase !== 'PAUSED') {
    return { error: 'INVALID_STATE', message: 'Không kết thúc được lúc này' };
  }
  state.phase = 'FINISHING';
  state.deadlineAt = null;
  state.frozenRemainingMs = null;
  emit(phaseEvent(state, 'Kết thúc'));
  return null;
}

function cancel(state: CoreState, payload: Record<string, unknown>, emit: (event: DomainEvent) => void): Problem {
  if (!['CREATED', 'LOBBY', 'RUNNING', 'PAUSED'].includes(state.phase)) {
    return { error: 'INVALID_STATE', message: 'Phòng đã đóng' };
  }
  state.phase = 'CANCELLED';
  state.cancelReason = stringField(payload, 'reason') || 'host';
  state.deadlineAt = null;
  emit(phaseEvent(state, 'Hủy phòng'));
  return null;
}

function complete(state: CoreState, emit: (event: DomainEvent) => void): Problem {
  if (state.phase !== 'FINISHING') return { error: 'INVALID_STATE', message: 'Phiên chưa ở bước chốt' };
  state.phase = 'FINISHED';
  emit(phaseEvent(state, 'Đã chốt'));
  return null;
}

function lockQuestion(state: CoreState, now: number, emit: (event: DomainEvent) => void): Problem {
  if (state.phase !== 'RUNNING' || state.roundPhase !== 'QUESTION_OPEN') {
    return { error: 'INVALID_STATE', message: 'Không chốt được lúc này' };
  }
  fillMissing(state, 'timeout', emit);
  const item = currentItem(state);
  if (!item) return { error: 'INVALID_STATE', message: 'Không có câu hỏi' };
  state.roundPhase = 'ASSESSING';
  for (const side of state.sides) {
    const outcome = aggregate(attemptsFor(state, (attempt) => attempt.sideId === side.id));
    side.roundOutcome = outcome;
    applyOutcome(state, side, outcome, item);
  }
  emit({
    type: 'ASSESSED',
    visibility: 'host',
    subjectId: null,
    payload: { outcomes: state.sides.map((side) => ({ id: side.id, outcome: side.roundOutcome })) },
  });
  if (state.sides.some((side) => sideNeedsAction(state, side))) {
    state.roundPhase = 'ACTION';
    const seconds = state.config.actionSeconds;
    state.deadlineAt = state.mode === 'HOST_ONLY' || seconds <= 0 ? null : now + seconds * 1000;
    emit(phaseEvent(state, 'Chọn hành động'));
    return null;
  }
  if (state.templateId === 'knowledge-fighter') resolveFighter(state, emit);
  enterExplain(state, emit);
  return null;
}

function openRound(state: CoreState, index: number, now: number, emit: (event: DomainEvent) => void): Problem {
  const itemId = state.itemOrder[index];
  const item = state.items.find((entry) => entry.id === itemId);
  if (!item) return { error: 'INVALID_STATE', message: 'Hết câu hỏi' };
  state.roundIndex = index;
  state.currentItemId = item.id;
  state.roundPhase = 'QUESTION_OPEN';
  state.revealed = false;
  state.presentationOrder = null;
  for (const side of state.sides) {
    side.action = 'none';
    side.acted = false;
    side.roundOutcome = 'none';
    if (!keepsShield(state.templateId)) side.shield = 0;
    if (!keepsEnergy(state.templateId)) side.energy = 0;
    side.comboAvailable = false;
  }
  if (item.type === 'ORDERING' && item.options && item.answerSpec.kind === 'ORDERING') {
    let order = shuffle(state, item.options.map((option) => option.id));
    const correct = item.answerSpec.correctOrder.join('|');
    if (order.join('|') === correct && order.length > 1) {
      const first = order[0];
      order[0] = order[1] as string;
      order[1] = first as string;
    }
    state.presentationOrder = order;
  }
  const seconds = state.config.questionSeconds ?? item.timeLimitSec;
  bindVariables(item, state.seed);
  state.deadlineAt = seconds > 0 ? now + seconds * 1000 : null;
  emit({ type: 'ROUND_OPENED', visibility: 'public', subjectId: null, payload: { itemId: item.id, roundIndex: index } });
  emit(phaseEvent(state, 'Mở câu'));
  return null;
}

function applyFighter(state: CoreState, side: SideState, outcome: RoundOutcome): void {
  const config = state.config.fighter;
  if (outcome === 'correct') {
    side.energy = config.energyCorrect;
    side.streak += 1;
    side.comboAvailable = side.streak >= config.streakForCombo;
    return;
  }
  if (outcome === 'partial') {
    side.energy = config.energyPartial;
    side.streak = 0;
    side.comboAvailable = false;
    return;
  }
  if (outcome === 'corrected') {
    side.hp = clamp(side.hp + config.healOnCorrected, 0, config.maxHp);
    side.energy = 0;
    side.streak = 0;
    side.comboAvailable = false;
    return;
  }
  side.energy = 0;
  if (outcome === 'incorrect' || outcome === 'timeout') {
    side.streak = 0;
    side.comboAvailable = false;
  }
}

function applyOutcome(state: CoreState, side: SideState, outcome: RoundOutcome, item: LearningItem): void {
  switch (state.templateId) {
    case 'knowledge-fighter':
      applyFighter(state, side, outcome);
      return;
    case 'boss-raid':
      applyBoss(state, outcome);
      return;
    case 'tower-defense':
      if (outcome === 'correct') side.energy += 12;
      else if (outcome === 'partial') side.energy += 6;
      else if (outcome === 'corrected') side.energy += 4;
      return;
    case 'escape-room':
      if (outcome === 'correct' || outcome === 'corrected') bumpMeter(state, 'door', 1);
      return;
    case 'knowledge-puzzle':
      if (outcome === 'correct' || outcome === 'corrected') bumpMeter(state, 'tiles', 1);
      return;
    case 'virtual-lab':
      if (item.difficulty >= 2 && (outcome === 'correct' || outcome === 'corrected')) bumpMeter(state, 'lab', 1);
      return;
    case 'mountain-climb':
      applyTrack(state, side, outcome === 'correct' ? 8 : outcome === 'partial' ? 3 : outcome === 'corrected' ? 5 : outcome === 'incorrect' || outcome === 'timeout' ? -4 : 0);
      return;
    case 'startup':
      applyTrack(state, side, outcome === 'correct' ? 12 : outcome === 'partial' ? 4 : outcome === 'corrected' ? 6 : outcome === 'incorrect' || outcome === 'timeout' ? -5 : 0);
      return;
    case 'kingdom-builder':
      return;
    default:
      if (applySceneOutcome(state, side, outcome, item)) return;
      applyRace(state, side, outcome, item);
  }
}

function applyBoss(state: CoreState, outcome: RoundOutcome): void {
  if (!state.boss) state.boss = { hp: 800, maxHp: 800 };
  const damage = outcome === 'correct' ? 120 : outcome === 'partial' ? 50 : outcome === 'corrected' ? 40 : 0;
  state.boss.hp = Math.max(0, state.boss.hp - damage);
  const row = state.board?.meters.find((meter) => meter.id === 'boss');
  if (row) row.value = state.boss.hp;
}

function applyTrack(state: CoreState, side: SideState, delta: number): void {
  const max = state.board?.meters[0]?.max ?? 40;
  side.position = clamp(side.position + delta, 0, max);
  if (side.position >= max) side.finished = true;
}

function applyChoice(state: CoreState, side: SideState, action: string): void {
  if (applySceneChoice(state, side, action)) return;
  if (state.templateId === 'tower-defense') {
    const wave = state.board?.meters.find((meter) => meter.id === 'wave');
    if (!wave) return;
    if (action === 'arrow' && side.energy >= 8) {
      side.energy -= 8;
      wave.value = Math.max(0, wave.value - 10);
    } else if (action === 'cannon' && side.energy >= 16) {
      side.energy -= 16;
      wave.value = Math.max(0, wave.value - 24);
    }
    return;
  }
  if (state.templateId === 'kingdom-builder') {
    const grant = side.roundOutcome === 'correct' ? 10 : side.roundOutcome === 'partial' ? 5 : side.roundOutcome === 'corrected' ? 3 : 0;
    if (action === 'food') side.bag.food += grant;
    if (action === 'wood') side.bag.wood += grant;
    if (action === 'stone') side.bag.stone += grant;
    if (side.bag.food >= 20 && side.bag.wood >= 20 && side.bag.stone >= 20) side.finished = true;
  }
}

function bumpMeter(state: CoreState, id: string, delta: number): void {
  const row = state.board?.meters.find((meter) => meter.id === id);
  if (!row) return;
  row.value = clamp(row.value + delta, 0, row.max);
}

function sharedBoard(templateId: string): boolean {
  return ['boss-raid', 'tower-defense', 'escape-room', 'knowledge-puzzle', 'virtual-lab'].includes(templateId) || isClassScene(templateId);
}

function initBoard(state: CoreState): void {
  const meters = (id: string, label: string, value: number, max: number) => [{ id, label, value, max }];
  if (state.templateId === 'boss-raid') {
    state.boss = { hp: 800, maxHp: 800 };
    state.board = { kind: 'boss', meters: meters('boss', 'Boss', 800, 800) };
  } else if (state.templateId === 'tower-defense') {
    state.board = { kind: 'wave', meters: meters('wave', 'Đợt quái', 160, 160) };
  } else if (state.templateId === 'escape-room') {
    state.board = { kind: 'locks', meters: meters('door', 'Ổ khóa', 0, 4) };
  } else if (state.templateId === 'knowledge-puzzle') {
    state.board = { kind: 'tiles', meters: meters('tiles', 'Mảnh ghép', 0, 8) };
  } else if (state.templateId === 'virtual-lab') {
    state.board = { kind: 'lab', meters: meters('lab', 'Thí nghiệm', 0, 3) };
  } else if (state.templateId === 'mountain-climb') {
    state.board = { kind: 'climb', meters: meters('summit', 'Đỉnh', 0, 40) };
  } else if (state.templateId === 'startup') {
    state.board = { kind: 'startup', meters: meters('cash', 'Quỹ', 0, 40) };
  } else if (state.templateId === 'kingdom-builder') {
    state.board = {
      kind: 'kingdom',
      meters: [
        { id: 'food', label: 'Lương', value: 0, max: 20 },
        { id: 'wood', label: 'Gỗ', value: 0, max: 20 },
        { id: 'stone', label: 'Đá', value: 0, max: 20 },
      ],
    };
  } else {
    initSceneBoard(state);
  }
}

function applyRace(state: CoreState, side: SideState, outcome: RoundOutcome, item: LearningItem): void {
  const config = state.config.race;
  let distance = 0;
  if (outcome === 'correct') distance = config.correctDistance;
  else if (outcome === 'partial') distance = config.partialDistance;
  else if (outcome === 'corrected') distance = config.correctedDistance;
  side.position = clamp(side.position + distance, 0, config.trackLength);
  if (outcome === 'correct' && item.difficulty >= config.hardDifficultyMin) side.nitro += 1;
  markFinished(state, side);
}

function resolveFighter(state: CoreState, emit: (event: DomainEvent) => void): void {
  const config = state.config.fighter;
  const [left, right] = state.sides;
  if (!left || !right) {
    enterExplain(state, emit);
    return;
  }
  const damage = (side: SideState) =>
    side.action === 'attack' ? config.attackDamage : side.action === 'combo' ? config.comboDamage : 0;
  const shield = (side: SideState) =>
    side.action === 'shield' ? config.shieldAmount : side.action === 'support' ? config.supportShield : 0;
  const toLeft = damage(right);
  const toRight = damage(left);
  left.shield = shield(left);
  right.shield = shield(right);
  left.hp = clamp(left.hp - Math.max(0, toLeft - left.shield), 0, config.maxHp);
  right.hp = clamp(right.hp - Math.max(0, toRight - right.shield), 0, config.maxHp);
  emit(standings(state));
}

function closeAction(state: CoreState, emit: (event: DomainEvent) => void): void {
  if (state.templateId === 'knowledge-fighter') resolveFighter(state, emit);
  else emit(standings(state));
  enterExplain(state, emit);
}

function enterExplain(state: CoreState, emit: (event: DomainEvent) => void): void {
  const item = currentItem(state);
  state.roundPhase = 'EXPLAIN';
  state.revealed = true;
  state.deadlineAt = null;
  emit({
    type: 'REVEALED',
    visibility: 'public',
    subjectId: null,
    payload: item ? { correctLabel: correctLabel(item), explanation: item.explanation } : {},
  });
  emit(phaseEvent(state, 'Giải thích'));
}

function defaultRemaining(state: CoreState): void {
  for (const side of state.sides) {
    if (!sideNeedsAction(state, side) || side.acted) continue;
    if (state.templateId === 'knowledge-fighter' && side.roundOutcome === 'correct') side.action = 'attack';
    else if (state.templateId === 'knowledge-fighter' && side.roundOutcome === 'partial') side.action = 'support';
    else if (state.templateId === 'kingdom-builder') side.action = 'food';
    else side.action = (defaultSceneAction(state, side) ?? 'pass') as SideState['action'];
    side.acted = true;
    if (state.templateId !== 'knowledge-fighter') applyChoice(state, side, side.action);
  }
}

function fillMissing(state: CoreState, source: 'timeout' | 'skip', emit: (event: DomainEvent) => void): void {
  const item = currentItem(state);
  if (!item) return;
  if (state.mode === 'HOST_ONLY') {
    for (const side of state.sides) {
      const existing = attemptsFor(state, (attempt) => attempt.sideId === side.id);
      if (existing.length > 0) continue;
      pushAttempt(state, emit, {
        participantId: `host:${side.id}`,
        sideId: side.id,
        answer: null,
        status: source === 'skip' ? 'skipped' : 'incorrect',
        score: 0,
        firstTry: true,
        corrected: false,
        source,
        objectiveId: item.objectiveId,
      });
    }
    return;
  }
  for (const player of state.players) {
    if (player.kicked) continue;
    const existing = attemptsFor(state, (attempt) => attempt.participantId === player.id);
    if (existing.length > 0) continue;
    pushAttempt(state, emit, {
      participantId: player.id,
      sideId: player.sideId,
      answer: null,
      status: source === 'skip' ? 'skipped' : 'incorrect',
      score: 0,
      firstTry: true,
      corrected: false,
      source,
      objectiveId: item.objectiveId,
    });
  }
}

function pushAttempt(
  state: CoreState,
  emit: (event: DomainEvent) => void,
  input: Omit<AttemptState, 'id' | 'roundIndex' | 'itemId' | 'attemptNo'> & { attemptNo?: number },
): void {
  const item = currentItem(state);
  const prev = state.attempts.filter(
    (attempt) => attempt.roundIndex === state.roundIndex && attempt.participantId === input.participantId && attempt.itemId === state.currentItemId,
  );
  const attempt: AttemptState = {
    id: `att-${state.roundIndex}-${input.participantId}-${prev.length + 1}`,
    roundIndex: state.roundIndex,
    itemId: item?.id ?? '',
    participantId: input.participantId,
    sideId: input.sideId,
    attemptNo: prev.length + 1,
    answer: input.answer,
    status: input.status,
    firstTry: input.firstTry,
    corrected: input.corrected,
    score: input.score,
    objectiveId: input.objectiveId,
    source: input.source,
  };
  state.attempts.push(attempt);
  emit({
    type: 'ATTEMPT',
    visibility: 'self',
    subjectId: input.participantId,
    payload: { ...attempt },
  });
}

function everyoneTerminal(state: CoreState): boolean {
  if (state.mode === 'HOST_ONLY') {
    return state.sides.length > 0 && state.sides.every((side) => terminal(attemptsFor(state, (attempt) => attempt.sideId === side.id)));
  }
  if (state.mode === 'HYBRID') {
    const online = state.players.filter((player) => !player.kicked);
    const onlineDone = online.every((player) => terminal(attemptsFor(state, (attempt) => attempt.participantId === player.id)));
    const classAttempts = attemptsFor(state, (attempt) => attempt.sideId === 'class-local');
    const classDone = classAttempts.length === 0 ? online.length > 0 : terminal(classAttempts);
    return (online.length > 0 || classAttempts.length > 0) && onlineDone && classDone;
  }
  const active = state.players.filter((player) => !player.kicked);
  return active.length > 0 && active.every((player) => terminal(attemptsFor(state, (attempt) => attempt.participantId === player.id)));
}

function terminal(attempts: AttemptState[]): boolean {
  if (attempts.length === 0) return false;
  const last = attempts[attempts.length - 1];
  if (!last) return false;
  if (last.status === 'correct' || last.status === 'partial' || last.status === 'skipped') return true;
  return attempts.length >= 2;
}

function aggregate(attempts: AttemptState[]): RoundOutcome {
  const meaningful = attempts.filter((attempt) => attempt.source !== 'skip' && attempt.status !== 'skipped' && attempt.status !== 'pending');
  if (meaningful.length === 0) {
    if (attempts.some((attempt) => attempt.status === 'pending')) return 'none';
    return attempts.length > 0 ? 'skipped' : 'none';
  }
  const groups = new Map<string, AttemptState[]>();
  for (const attempt of meaningful) {
    const list = groups.get(attempt.participantId) ?? [];
    list.push(attempt);
    groups.set(attempt.participantId, list);
  }
  const rank: Record<RoundOutcome, number> = {
    correct: 5,
    corrected: 4,
    partial: 3,
    incorrect: 2,
    timeout: 1,
    skipped: 0,
    none: 0,
  };
  let best: RoundOutcome = 'none';
  for (const list of groups.values()) {
    const ordered = [...list].sort((a, b) => a.attemptNo - b.attemptNo);
    const first = ordered[0];
    if (!first) continue;
    const gotCorrect = ordered.some((attempt) => attempt.status === 'correct');
    let outcome: RoundOutcome = 'incorrect';
    if (gotCorrect && first.status === 'correct' && first.source !== 'timeout') outcome = 'correct';
    else if (gotCorrect) outcome = 'corrected';
    else if (ordered.some((attempt) => attempt.status === 'partial')) outcome = 'partial';
    else if (ordered.every((attempt) => attempt.source === 'timeout')) outcome = 'timeout';
    if (rank[outcome] > rank[best]) best = outcome;
  }
  return best;
}

function sideNeedsAction(state: CoreState, side: SideState): boolean {
  if (state.templateId === 'knowledge-race') return side.nitro > 0 && !side.nitroUsed;
  return choiceList(state, side).length > 0;
}

function allRequiredActed(state: CoreState): boolean {
  return state.sides.filter((side) => sideNeedsAction(state, side)).every((side) => side.acted);
}

function actorSide(state: CoreState, command: GameCommand, teamId: string | null): SideState | null {
  if (command.actorRole === 'host') {
    if (!teamId) return null;
    return state.sides.find((side) => side.id === teamId) ?? null;
  }
  const player = state.players.find((entry) => entry.id === command.actorId && !entry.kicked);
  if (!player) return null;
  return state.sides.find((side) => side.id === player.sideId) ?? null;
}

function markFinished(state: CoreState, side: SideState): void {
  if (side.position < state.config.race.trackLength || side.finished) return;
  side.finished = true;
  const used = state.sides.map((entry) => entry.finishPlace ?? 0);
  side.finishPlace = Math.max(0, ...used) + 1;
}

function attemptsFor(state: CoreState, predicate: (attempt: AttemptState) => boolean): AttemptState[] {
  return state.attempts.filter(
    (attempt) => attempt.roundIndex === state.roundIndex && attempt.itemId === state.currentItemId && predicate(attempt),
  );
}

function currentItem(state: CoreState): LearningItem | null {
  return state.items.find((item) => item.id === state.currentItemId) ?? null;
}

function smallestTeam(state: CoreState) {
  return [...state.teams].sort((a, b) => {
    const diff =
      state.players.filter((player) => player.teamId === a.id && !player.kicked).length -
      state.players.filter((player) => player.teamId === b.id && !player.kicked).length;
    return diff !== 0 ? diff : a.id.localeCompare(b.id);
  })[0];
}

function phaseEvent(state: CoreState, label: string): DomainEvent {
  return {
    type: 'PHASE',
    visibility: 'public',
    subjectId: null,
    payload: { phase: state.phase, roundPhase: state.roundPhase, roundIndex: state.roundIndex, label },
  };
}

function standings(state: CoreState): DomainEvent {
  return {
    type: 'STANDINGS',
    visibility: 'public',
    subjectId: null,
    payload: {
      sides: state.sides.map((side) => ({
        id: side.id,
        hp: side.hp,
        position: side.position,
        nitro: side.nitro,
        finished: side.finished,
      })),
    },
  };
}

function stringField(payload: Record<string, unknown>, key: string): string {
  const value = payload[key];
  return typeof value === 'string' ? value : '';
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function cloneState(input: CoreState): CoreState {
  return JSON.parse(JSON.stringify(input)) as CoreState;
}
