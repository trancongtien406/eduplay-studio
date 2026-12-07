import { z } from 'zod';

export const itemTypes = ['MULTIPLE_CHOICE', 'TRUE_FALSE', 'SHORT_ANSWER', 'ORDERING', 'MATCHING', 'HOTSPOT', 'ESSAY', 'VARIABLE'] as const;
export const sessionPhases = [
  'CREATED',
  'LOBBY',
  'RUNNING',
  'PAUSED',
  'FINISHING',
  'FINISHED',
  'CANCELLED',
] as const;
export const roundPhases = [
  'PREPARE',
  'QUESTION_OPEN',
  'LOCKED',
  'ASSESSING',
  'ACTION',
  'RESOLVED',
  'EXPLAIN',
  'DONE',
] as const;
export const playModes = ['HOST_ONLY', 'INDIVIDUAL', 'TEAM', 'HYBRID'] as const;
export const commandTypes = [
  'ENTER_LOBBY',
  'JOIN',
  'LOCK_LOBBY',
  'KICK',
  'START',
  'PAUSE',
  'RESUME',
  'OPEN_ROUND',
  'LOCK',
  'TIMEOUT',
  'SKIP',
  'SUBMIT_ANSWER',
  'GRADE_ESSAY',
  'MANUAL_ASSESS',
  'SELECT_ACTION',
  'USE_NITRO',
  'NEXT',
  'ADJUST_TIME',
  'RESTORE_WORLD',
  'END',
  'CANCEL',
  'COMPLETE',
] as const;
export const errorCodes = [
  'AUTH_REQUIRED',
  'FORBIDDEN',
  'ROOM_CLOSED',
  'INVALID_STATE',
  'DEADLINE_PASSED',
  'REVISION_CONFLICT',
  'INVALID_PAYLOAD',
  'RATE_LIMITED',
] as const;

export type ItemType = (typeof itemTypes)[number];
export type SessionPhase = (typeof sessionPhases)[number];
export type RoundPhase = (typeof roundPhases)[number];
export type PlayMode = (typeof playModes)[number];
export type CommandType = (typeof commandTypes)[number];
export type ErrorCode = (typeof errorCodes)[number];
export type ActorRole = 'host' | 'player' | 'system' | 'display';
export type AttemptStatus = 'correct' | 'partial' | 'incorrect' | 'pending' | 'skipped';

export const answerSpecSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('MULTIPLE_CHOICE'), correctOptionIds: z.array(z.string().min(1)).min(1) }),
  z.object({ kind: z.literal('TRUE_FALSE'), correct: z.boolean() }),
  z.object({ kind: z.literal('SHORT_ANSWER'), accepted: z.array(z.string().min(1)).min(1) }),
  z.object({ kind: z.literal('ORDERING'), correctOrder: z.array(z.string().min(1)).min(2) }),
  z.object({
    kind: z.literal('MATCHING'),
    pairs: z.array(z.object({ left: z.string().min(1), right: z.string().min(1) })).min(2),
  }),
  z.object({
    kind: z.literal('HOTSPOT'),
    regions: z.array(z.object({
      id: z.string().min(1),
      x: z.number().min(0).max(1),
      y: z.number().min(0).max(1),
      w: z.number().positive().max(1),
      h: z.number().positive().max(1),
    })).min(1),
    correctIds: z.array(z.string().min(1)).min(1),
  }),
  z.object({
    kind: z.literal('ESSAY'),
    rubric: z.array(z.object({
      id: z.string().min(1),
      label: z.string().min(1).max(160),
      points: z.number().int().positive().max(20),
    })).min(1),
  }),
  z.object({
    kind: z.literal('VARIABLE'),
    variables: z.array(z.object({
      name: z.string().regex(/^[a-z][a-z0-9]{0,12}$/),
      min: z.number(),
      max: z.number(),
      step: z.number().positive().optional(),
    })).min(1),
    expression: z.string().min(1).max(80),
    tolerance: z.number().nonnegative(),
  }),
]);
export type AnswerSpec = z.infer<typeof answerSpecSchema>;

export const optionSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  group: z.enum(['left', 'right']).optional(),
});

export const learningItemSchema = z.object({
  id: z.string().min(1),
  type: z.enum(itemTypes),
  prompt: z.string().min(1).max(2000),
  options: z.array(optionSchema).nullable(),
  answerSpec: answerSpecSchema,
  explanation: z.string().max(4000),
  difficulty: z.number().int().min(1).max(5),
  timeLimitSec: z.number().int().min(0).max(600),
  objectiveId: z.string().min(1).nullable(),
  bound: z.record(z.string(), z.number()).optional(),
});
export type LearningItem = z.infer<typeof learningItemSchema>;

export const objectiveSchema = z.object({
  id: z.string().min(1),
  code: z.string().min(1).max(40),
  title: z.string().min(1).max(200),
  description: z.string().max(1000).default(''),
});
export type Objective = z.infer<typeof objectiveSchema>;

export const gameConfigSchema = z.object({
  questionSeconds: z.number().int().min(0).max(600).nullable(),
  actionSeconds: z.number().int().min(0).max(120),
  shuffleItems: z.boolean(),
  fighter: z.object({
    maxHp: z.number().int().positive(),
    attackDamage: z.number().int().nonnegative(),
    shieldAmount: z.number().int().nonnegative(),
    comboDamage: z.number().int().nonnegative(),
    supportShield: z.number().int().nonnegative(),
    healOnCorrected: z.number().int().nonnegative(),
    energyCorrect: z.number().int().nonnegative(),
    energyPartial: z.number().int().nonnegative(),
    streakForCombo: z.number().int().positive(),
  }),
  race: z.object({
    trackLength: z.number().int().positive(),
    correctDistance: z.number().int().nonnegative(),
    partialDistance: z.number().int().nonnegative(),
    correctedDistance: z.number().int().nonnegative(),
    nitroBoost: z.number().int().nonnegative(),
    hardDifficultyMin: z.number().int().min(1).max(5),
  }),
});
export type GameConfig = z.infer<typeof gameConfigSchema>;

export const DEFAULT_GAME_CONFIG: GameConfig = {
  questionSeconds: null,
  actionSeconds: 15,
  shuffleItems: false,
  fighter: {
    maxHp: 1000,
    attackDamage: 100,
    shieldAmount: 80,
    comboDamage: 150,
    supportShield: 40,
    healOnCorrected: 50,
    energyCorrect: 20,
    energyPartial: 10,
    streakForCombo: 3,
  },
  race: {
    trackLength: 100,
    correctDistance: 10,
    partialDistance: 5,
    correctedDistance: 3,
    nitroBoost: 5,
    hardDifficultyMin: 2,
  },
};

export const commandBodySchema = z.object({
  sessionId: z.string().min(1).optional(),
  commandId: z.string().min(8).max(80),
  expectedRevision: z.number().int().nonnegative(),
  type: z.enum(commandTypes),
  payload: z.record(z.string(), z.unknown()).optional(),
});

export const signupSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.email().max(200),
  password: z.string().min(8).max(200),
  organizationName: z.string().min(2).max(120),
});

export const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1).max(200),
});

export const contentSetCreateSchema = z.object({
  title: z.string().min(2).max(160),
  subject: z.string().min(1).max(80),
  level: z.string().min(1).max(80),
  language: z.string().min(2).max(12).default('vi'),
});

export const objectiveCreateSchema = z.object({
  code: z.string().min(1).max(40),
  title: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
});

export const itemDraftSchema = z.object({
  type: z.enum(itemTypes),
  prompt: z.string().min(1).max(2000),
  options: z.array(optionSchema).nullable().optional(),
  answerSpec: answerSpecSchema,
  explanation: z.string().max(4000).optional(),
  difficulty: z.number().int().min(1).max(5).optional(),
  timeLimitSec: z.number().int().min(0).max(600).optional(),
  objectiveId: z.string().min(1).nullable().optional(),
});

export const gameCreateSchema = z.object({
  contentVersionId: z.string().min(1),
  templateId: z.string().min(1),
  title: z.string().min(2).max(160),
  config: gameConfigSchema.optional(),
});

export const gamePatchSchema = z.object({
  title: z.string().min(2).max(160).optional(),
  config: gameConfigSchema.optional(),
});

export const sessionCreateSchema = z.object({
  gameVersionId: z.string().min(1),
  mode: z.enum(playModes),
  worldId: z.string().min(1).optional(),
});

export const joinSchema = z.object({
  code: z.string().min(4).max(12),
  alias: z.string().min(1).max(40),
  avatarId: z.string().min(3).max(80),
  studentCode: z.string().regex(/^[A-Za-z0-9-]{2,20}$/).optional(),
});

export const avatarPackToggleSchema = z.object({
  cartoon: z.boolean(),
});

export function itemMatchesSpec(item: LearningItem): boolean {
  if (item.answerSpec.kind !== item.type) return false;
  if (item.type === 'MULTIPLE_CHOICE' || item.type === 'ORDERING') {
    if (!item.options || item.options.length < 2) return false;
  }
  if (item.type === 'ORDERING' && item.answerSpec.kind === 'ORDERING') {
    const ids = new Set(item.options?.map((o) => o.id) ?? []);
    if (item.answerSpec.correctOrder.length !== ids.size) return false;
    if (!item.answerSpec.correctOrder.every((id) => ids.has(id))) return false;
  }
  if (item.type === 'MULTIPLE_CHOICE' && item.answerSpec.kind === 'MULTIPLE_CHOICE') {
    const ids = new Set(item.options?.map((o) => o.id) ?? []);
    if (!item.answerSpec.correctOptionIds.every((id) => ids.has(id))) return false;
  }
  if (item.type === 'MATCHING' && item.answerSpec.kind === 'MATCHING') {
    const left = new Set(item.options?.filter((option) => option.group === 'left').map((option) => option.id));
    const right = new Set(item.options?.filter((option) => option.group === 'right').map((option) => option.id));
    if (item.answerSpec.pairs.some((pair) => !left.has(pair.left) || !right.has(pair.right))) return false;
  }
  if (item.type === 'HOTSPOT' && item.answerSpec.kind === 'HOTSPOT') {
    const ids = new Set(item.answerSpec.regions.map((region) => region.id));
    if (!item.answerSpec.correctIds.every((id) => ids.has(id))) return false;
  }
  return true;
}
