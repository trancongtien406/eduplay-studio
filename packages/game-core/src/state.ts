import type {
  ActorRole,
  AttemptStatus,
  CommandType,
  ErrorCode,
  GameConfig,
  LearningItem,
  Objective,
  PlayMode,
  RoundPhase,
  SessionPhase,
} from '@eduplay/contracts';

export type RoundOutcome =
  | 'none'
  | 'correct'
  | 'partial'
  | 'corrected'
  | 'incorrect'
  | 'timeout'
  | 'skipped';

export type FighterAction =
  | 'none'
  | 'attack'
  | 'shield'
  | 'combo'
  | 'support'
  | 'pass'
  | 'arrow'
  | 'cannon'
  | 'food'
  | 'wood'
  | 'stone'
  | 'shot'
  | 'claim'
  | 'evidence'
  | 'rebuttal'
  | 'testify'
  | 'argue'
  | 'play'
  | 'row'
  | 'steer'
  | 'offer'
  | 'demand'
  | 'compromise'
  | 'path-a'
  | 'path-b'
  | 'breach'
  | 'fortify'
  | 'claim-tile'
  | 'invest'
  | 'hold'
  | 'load'
  | 'dispatch'
  | 'water'
  | 'sun'
  | 'soil';
export type AttemptSource = 'player' | 'host' | 'timeout' | 'skip';

export interface TeamState {
  id: string;
  name: string;
  color: string;
  assetKey: string;
}

export interface PlayerState {
  id: string;
  alias: string;
  teamId: string | null;
  sideId: string;
  kicked: boolean;
  avatarId: string | null;
}

export interface SideState {
  id: string;
  name: string;
  color: string;
  assetKey: string;
  hp: number;
  energy: number;
  shield: number;
  streak: number;
  comboAvailable: boolean;
  position: number;
  nitro: number;
  nitroUsed: boolean;
  finished: boolean;
  finishPlace: number | null;
  action: FighterAction;
  roundOutcome: RoundOutcome;
  acted: boolean;
  bag: { food: number; wood: number; stone: number };
}

export interface BoardMeter {
  id: string;
  label: string;
  value: number;
  max: number;
}

export type BoardKind =
  | 'boss'
  | 'wave'
  | 'locks'
  | 'tiles'
  | 'lab'
  | 'climb'
  | 'startup'
  | 'kingdom'
  | 'maze'
  | 'pitch'
  | 'debate'
  | 'court'
  | 'kitchen'
  | 'ward'
  | 'tomb'
  | 'cards'
  | 'memory'
  | 'boat'
  | 'summit'
  | 'relay'
  | 'director'
  | 'siege'
  | 'territory'
  | 'investor'
  | 'logistics'
  | 'tree'
  | 'safe'
  | 'wisdom'
  | 'scene';

export interface BoardState {
  kind: BoardKind;
  meters: BoardMeter[];
}

export interface AttemptState {
  id: string;
  roundIndex: number;
  itemId: string;
  participantId: string;
  sideId: string;
  attemptNo: number;
  answer: unknown;
  status: AttemptStatus;
  firstTry: boolean;
  corrected: boolean;
  score: number;
  objectiveId: string | null;
  source: AttemptSource;
}

export interface CoreState {
  sessionId: string;
  phase: SessionPhase;
  roundPhase: RoundPhase;
  revision: number;
  seed: string;
  rngState: number;
  mode: PlayMode;
  templateId: string;
  templateVersion: string;
  rulesetVersion: string;
  config: GameConfig;
  objectives: Objective[];
  items: LearningItem[];
  itemOrder: string[];
  roundIndex: number;
  currentItemId: string | null;
  revealed: boolean;
  deadlineAt: number | null;
  frozenRemainingMs: number | null;
  teams: TeamState[];
  players: PlayerState[];
  sides: SideState[];
  attempts: AttemptState[];
  joinLocked: boolean;
  presentationOrder: string[] | null;
  backgroundPlayKey: string;
  backgroundExplainKey: string;
  characterKeys: string[];
  cancelReason: string | null;
  boss: { hp: number; maxHp: number } | null;
  board: BoardState | null;
}

export interface GameCommand {
  sessionId: string;
  commandId: string;
  expectedRevision: number;
  type: CommandType;
  actorId: string;
  actorRole: ActorRole;
  payload: Record<string, unknown>;
}

export interface DomainEvent {
  type: string;
  visibility: 'public' | 'host' | 'self';
  subjectId: string | null;
  payload: Record<string, unknown>;
}

export type ReduceResult =
  | { ok: true; state: CoreState; events: DomainEvent[]; revision: number }
  | { ok: false; error: ErrorCode; revision: number; message: string };

export interface StoredEvent extends DomainEvent {
  seq: number;
  revision: number;
  commandId: string;
  actorId: string;
}

export type ProjectionRole = 'host' | 'player' | 'display';

export interface PublicQuestion {
  itemId: string;
  type: LearningItem['type'];
  prompt: string;
  input: 'single' | 'multiple' | 'boolean' | 'text' | 'order' | 'match' | 'hotspot' | 'essay' | 'variable';
  options: { id: string; text: string; group?: 'left' | 'right' }[] | null;
  objectiveId: string | null;
  hotspots?: { id: string; x: number; y: number; w: number; h: number; label: string }[];
  rubric?: { id: string; label: string; points: number }[];
}

export interface PublicSide {
  id: string;
  name: string;
  color: string;
  assetKey: string;
  hp: number;
  energy: number;
  shield: number;
  streak: number;
  comboAvailable: boolean;
  position: number;
  nitro: number;
  nitroUsed: boolean;
  finished: boolean;
  finishPlace: number | null;
  roundOutcome: RoundOutcome | null;
  action: FighterAction | null;
}

export interface Projection {
  role: ProjectionRole;
  sessionId: string;
  revision: number;
  phase: SessionPhase;
  roundPhase: RoundPhase;
  templateId: string;
  templateVersion: string;
  mode: PlayMode;
  roundIndex: number;
  roundsTotal: number;
  serverNow: number;
  deadlineAt: number | null;
  joinLocked: boolean;
  backgroundKey: string;
  question: PublicQuestion | null;
  revealed: { correctLabel: string; explanation: string } | null;
  answerKey?: { correctLabel: string; explanation: string };
  fighter: { maxHp: number; sides: PublicSide[] } | null;
  race: { trackLength: number; sides: PublicSide[] } | null;
  boss: { hp: number; maxHp: number } | null;
  board: {
    kind: BoardKind;
    meters: BoardMeter[];
    rows: { id: string; name: string; value: number; max: number; detail: string }[];
  } | null;
  actionChoices: { sideId: string; name: string; actions: string[] }[] | null;
  participants: { id: string; alias: string; sideId: string; kicked: boolean; submitted: boolean; avatarId: string | null }[];
  me: {
    participantId: string;
    alias: string;
    avatarId: string | null;
    sideId: string;
    submitted: boolean;
    canRetry: boolean;
    lastStatus: AttemptStatus | null;
    canAct: boolean;
    actions: string[];
    canNitro: boolean;
  } | null;
  submittedCount: number;
  expectedCount: number;
  teams: TeamState[];
  hostManual: { teamId: string; name: string; pending: boolean; lastStatus: AttemptStatus | null }[] | null;
}
