import { itemMatchesSpec, type GameConfig, type LearningItem, type Objective, type PlayMode } from '@eduplay/contracts';
import { hashSeed, mulberry32Step } from './rng.js';
import type { CoreState, SideState } from './state.js';

export interface CreateStateInput {
  sessionId: string;
  templateId: string;
  templateVersion: string;
  rulesetVersion: string;
  mode: PlayMode;
  seed: string;
  items: LearningItem[];
  objectives: Objective[];
  config: GameConfig;
  characterKeys: string[];
  backgroundPlayKey: string;
  backgroundExplainKey: string;
}

const TEAM_COLORS = ['#d84a2f', '#1f6f93'];

export function createInitialState(input: CreateStateInput): CoreState {
  if (input.items.length === 0) throw new Error('Cần ít nhất một câu hỏi');
  for (const item of input.items) {
    if (!itemMatchesSpec(item)) throw new Error(`Câu hỏi không hợp lệ: ${item.id}`);
  }
  if (input.characterKeys.length === 0) throw new Error('Template thiếu nhân vật trong assetManifest');
  const state: CoreState = {
    sessionId: input.sessionId,
    phase: 'CREATED',
    roundPhase: 'PREPARE',
    revision: 0,
    seed: input.seed,
    rngState: hashSeed(input.seed),
    mode: input.mode,
    templateId: input.templateId,
    templateVersion: input.templateVersion,
    rulesetVersion: input.rulesetVersion,
    config: input.config,
    objectives: input.objectives,
    items: input.items,
    itemOrder: input.items.map((item) => item.id),
    roundIndex: -1,
    currentItemId: null,
    revealed: false,
    deadlineAt: null,
    frozenRemainingMs: null,
    teams: [],
    players: [],
    sides: [],
    attempts: [],
    joinLocked: false,
    presentationOrder: null,
    backgroundPlayKey: input.backgroundPlayKey,
    backgroundExplainKey: input.backgroundExplainKey,
    characterKeys: input.characterKeys,
    cancelReason: null,
    boss: null,
    board: null,
  };
  if (input.config.shuffleItems) {
    state.itemOrder = shuffle(state, state.itemOrder);
  }
  return state;
}

export function drawRandom(state: CoreState): number {
  const step = mulberry32Step(state.rngState);
  state.rngState = step.next;
  return step.value;
}

export function shuffle<T>(state: CoreState, values: T[]): T[] {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(drawRandom(state) * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j] as T;
    copy[j] = tmp as T;
  }
  return copy;
}

export function emptySide(input: {
  id: string;
  name: string;
  color: string;
  assetKey: string;
  maxHp: number;
}): SideState {
  return {
    id: input.id,
    name: input.name,
    color: input.color,
    assetKey: input.assetKey,
    hp: input.maxHp,
    energy: 0,
    shield: 0,
    streak: 0,
    comboAvailable: false,
    position: 0,
    nitro: 0,
    nitroUsed: false,
    finished: false,
    finishPlace: null,
    action: 'none',
    roundOutcome: 'none',
    acted: false,
    bag: { food: 0, wood: 0, stone: 0 },
  };
}

export function teamColor(index: number): string {
  return TEAM_COLORS[index % TEAM_COLORS.length] ?? '#1c2430';
}
