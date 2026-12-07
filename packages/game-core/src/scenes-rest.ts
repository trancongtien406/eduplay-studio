import type { LearningItem } from '@eduplay/contracts';
import type { CoreState, RoundOutcome, SideState } from './state.js';

type Meter = { id: string; label: string; value: number; max: number };

interface Rule {
  classScene: boolean;
  meters: Meter[];
  onScore: (state: CoreState, side: SideState, outcome: RoundOutcome, item: LearningItem) => void;
  choices?: (state: CoreState, side: SideState) => string[];
  onChoice?: (state: CoreState, side: SideState, action: string) => void;
  row?: { max: number; detail: (side: SideState) => string };
}

const good = (outcome: RoundOutcome) => outcome === 'correct' || outcome === 'corrected';
const bad = (outcome: RoundOutcome) => outcome === 'incorrect' || outcome === 'timeout';

function meter(state: CoreState, id: string): number {
  return state.board?.meters.find((row) => row.id === id)?.value ?? 0;
}

function setMeter(state: CoreState, id: string, value: number): void {
  const row = state.board?.meters.find((entry) => entry.id === id);
  if (!row) return;
  row.value = Math.max(0, Math.min(row.max, value));
}

const RULES: Record<string, Rule> = {
  'mage-war': {
    classScene: true,
    meters: [
      { id: 'mana', label: 'Mana', value: 0, max: 6 },
      { id: 'sigil', label: 'Ấn chú', value: 0, max: 3 },
    ],
    onScore: (state, _side, outcome) => {
      if (outcome === 'correct') setMeter(state, 'mana', meter(state, 'mana') + 2);
      else if (outcome === 'partial' || outcome === 'corrected') setMeter(state, 'mana', meter(state, 'mana') + 1);
      else if (bad(outcome)) setMeter(state, 'mana', meter(state, 'mana') - 1);
    },
    choices: (state) => (meter(state, 'mana') >= 3 ? ['spell', 'hold-mana'] : []),
    onChoice: (state, _side, action) => {
      if (action === 'spell' && meter(state, 'mana') >= 3) {
        setMeter(state, 'mana', meter(state, 'mana') - 3);
        setMeter(state, 'sigil', meter(state, 'sigil') + 1);
      }
    },
  },
  'robot-battle': {
    classScene: false,
    meters: [],
    onScore: (_state, side, outcome, item) => {
      if (good(outcome) && item.difficulty >= 1) side.position = Math.min(6, side.position + 1);
      else if (bad(outcome)) side.position = Math.max(0, side.position - 1);
    },
    choices: (_state, side) => (side.position >= 3 ? ['assemble', 'hold-parts'] : []),
    onChoice: (_state, side, action) => {
      if (action === 'assemble' && side.position >= 3) {
        side.position -= 3;
        side.streak = Math.min(2, side.streak + 1);
      }
    },
    row: { max: 6, detail: (side) => `Robot ${side.streak}/2` },
  },
  'beast-arena': {
    classScene: false,
    meters: [],
    onScore: (_state, side, outcome) => {
      if (outcome === 'correct') side.position = Math.min(5, side.position + 1);
      else if (bad(outcome)) side.position = Math.max(0, side.position - 1);
    },
    choices: (_state, side) => (side.position >= 2 ? ['summon', 'hold-bond'] : []),
    onChoice: (_state, side, action) => {
      if (action === 'summon' && side.position >= 2) {
        side.position -= 2;
        side.streak = Math.min(3, side.streak + 1);
      }
    },
    row: { max: 5, detail: (side) => `Thú đã gọi ${side.streak}` },
  },
  'ninja-war': {
    classScene: false,
    meters: [],
    onScore: (_state, side, outcome) => {
      if (good(outcome)) side.position = Math.min(5, side.position + 1);
      else if (bad(outcome)) side.position = 0;
    },
    choices: (_state, side) => (side.position >= 2 ? ['trap', 'hide'] : []),
    onChoice: (_state, side, action) => {
      if (action === 'trap' && side.position >= 2) {
        side.position -= 2;
        side.streak = Math.min(3, side.streak + 1);
      }
    },
    row: { max: 5, detail: (side) => `Bẫy đã qua ${side.streak}` },
  },
  'element-warrior': {
    classScene: true,
    meters: [
      { id: 'fire', label: 'Lửa', value: 0, max: 3 },
      { id: 'water', label: 'Nước', value: 0, max: 3 },
      { id: 'earth', label: 'Đất', value: 0, max: 3 },
      { id: 'air', label: 'Khí', value: 0, max: 3 },
      { id: 'harmony', label: 'Hài hòa', value: 0, max: 3 },
    ],
    onScore: (state, _side, outcome, item) => {
      if (!good(outcome) && outcome !== 'partial') return;
      const lane = item.type === 'TRUE_FALSE' ? 'water' : item.type === 'SHORT_ANSWER' ? 'earth' : item.type === 'ORDERING' ? 'air' : 'fire';
      setMeter(state, lane, meter(state, lane) + 1);
      if (['fire', 'water', 'earth', 'air'].every((id) => meter(state, id) >= 1)) {
        setMeter(state, 'harmony', meter(state, 'harmony') + 1);
        for (const id of ['fire', 'water', 'earth', 'air']) setMeter(state, id, meter(state, id) - 1);
      }
    },
  },
  'knowledge-basketball': {
    classScene: false,
    meters: [],
    onScore: (_state, side, outcome) => {
      if (outcome === 'correct') side.streak = side.streak === 2 ? 2 : 1;
      else if (bad(outcome)) side.streak = 0;
    },
    choices: (_state, side) => (side.streak > 0 ? ['shot', 'assist'] : []),
    onChoice: (_state, side, action) => {
      if (side.streak <= 0) return;
      if (action === 'shot') side.position = Math.min(12, side.position + (side.streak >= 2 ? 3 : 2));
      if (action === 'assist') {
        side.streak = 2;
        return;
      }
      side.streak = 0;
    },
    row: { max: 12, detail: (side) => (side.streak >= 2 ? 'Kiến tạo' : side.streak === 1 ? 'Có bóng' : 'Mất bóng') },
  },
  marathon: {
    classScene: false,
    meters: [],
    onScore: (_state, side, outcome) => {
      const delta = outcome === 'correct' ? 3 : outcome === 'partial' ? 1 : outcome === 'corrected' ? 2 : bad(outcome) ? -1 : 0;
      side.position = Math.max(0, Math.min(21, side.position + delta));
    },
    row: { max: 21, detail: (side) => (side.position > 0 && side.position % 5 === 0 ? 'Trạm nước' : 'Đang chạy') },
  },
  'school-olympics': {
    classScene: true,
    meters: [
      { id: 'token', label: 'Vé môn', value: 0, max: 6 },
      { id: 'gold', label: 'Huy chương', value: 0, max: 2 },
    ],
    onScore: (state, _side, outcome) => {
      if (good(outcome)) setMeter(state, 'token', meter(state, 'token') + 1);
    },
    choices: (state) => (meter(state, 'token') >= 3 ? ['claim-medal', 'save-token'] : []),
    onChoice: (state, _side, action) => {
      if (action === 'claim-medal' && meter(state, 'token') >= 3) {
        setMeter(state, 'token', meter(state, 'token') - 3);
        setMeter(state, 'gold', meter(state, 'gold') + 1);
      }
    },
  },
  'space-race': {
    classScene: false,
    meters: [],
    onScore: (_state, side, outcome) => {
      if (outcome === 'correct') side.position = Math.min(8, side.position + 2);
      else if (outcome === 'partial' || outcome === 'corrected') side.position = Math.min(8, side.position + 1);
      else if (bad(outcome)) side.position = Math.max(0, side.position - 1);
    },
    choices: (_state, side) => (side.position >= 2 ? ['burn', 'coast'] : []),
    onChoice: (_state, side, action) => {
      if (action === 'burn' && side.position >= 2) {
        side.position -= 2;
        side.streak = Math.min(4, side.streak + 1);
      }
    },
    row: { max: 8, detail: (side) => `Quỹ đạo ${side.streak}` },
  },
  civilization: {
    classScene: true,
    meters: [
      { id: 'food', label: 'Lương thực', value: 0, max: 6 },
      { id: 'faith', label: 'Tín ngưỡng', value: 0, max: 6 },
      { id: 'science', label: 'Khoa học', value: 0, max: 6 },
      { id: 'golden', label: 'Hoàng kim', value: 0, max: 2 },
      { id: 'turn', label: 'Lượt', value: 0, max: 3 },
    ],
    onScore: (state, _side, outcome) => {
      if (!good(outcome)) return;
      const lane = ['food', 'faith', 'science'][meter(state, 'turn') % 3] ?? 'food';
      setMeter(state, lane, meter(state, lane) + 2);
      setMeter(state, 'turn', (meter(state, 'turn') + 1) % 3);
      if (['food', 'faith', 'science'].every((id) => meter(state, id) >= 4)) setMeter(state, 'golden', meter(state, 'golden') + 1);
    },
  },
  'tech-empire': {
    classScene: false,
    meters: [],
    onScore: (_state, side, outcome, item) => {
      if (good(outcome)) side.position = Math.min(15, side.position + item.difficulty);
      else if (outcome === 'partial') side.position = Math.min(15, side.position + 1);
    },
    choices: (_state, side) => (side.position >= 5 ? ['unlock', 'save-research'] : []),
    onChoice: (_state, side, action) => {
      if (action === 'unlock' && side.position >= 5) {
        side.position -= 5;
        side.streak = Math.min(3, side.streak + 1);
      }
    },
    row: { max: 15, detail: (side) => `Công nghệ ${side.streak}` },
  },
  'island-war': {
    classScene: false,
    meters: [],
    onScore: (_state, side, outcome) => {
      if (good(outcome)) side.position = Math.min(5, side.position + 1);
    },
    choices: (_state, side) => (side.position >= 1 ? ['settle', 'scout'] : []),
    onChoice: (_state, side, action) => {
      if (action === 'settle' && side.position >= 1) {
        side.position -= 1;
        side.streak = Math.min(4, side.streak + 1);
      }
    },
    row: { max: 5, detail: (side) => `Đảo đã lập ${side.streak}` },
  },
  'future-city': {
    classScene: true,
    meters: [
      { id: 'energy', label: 'Năng lượng', value: 2, max: 8 },
      { id: 'district', label: 'Khu phố', value: 0, max: 4 },
      { id: 'unhappy', label: 'Bức xúc', value: 0, max: 5 },
    ],
    onScore: (state, _side, outcome) => {
      if (good(outcome)) setMeter(state, 'energy', meter(state, 'energy') + 2);
      else if (bad(outcome)) setMeter(state, 'unhappy', meter(state, 'unhappy') + 1);
    },
    choices: (state) => (meter(state, 'energy') >= 2 ? ['house', 'save-energy'] : []),
    onChoice: (state, _side, action) => {
      if (action === 'house' && meter(state, 'energy') >= 2) {
        setMeter(state, 'energy', meter(state, 'energy') - 2);
        setMeter(state, 'district', meter(state, 'district') + 1);
      }
    },
  },
  dungeon: {
    classScene: false,
    meters: [],
    onScore: (_state, side, outcome) => {
      if (good(outcome)) side.position = Math.min(4, side.position + 1);
      else if (bad(outcome)) side.position = Math.max(0, side.position - 1);
    },
    choices: (_state, side) => (side.position >= 1 ? ['door', 'keep-key'] : []),
    onChoice: (_state, side, action) => {
      if (action === 'door' && side.position >= 1) {
        side.position -= 1;
        side.streak = Math.min(4, side.streak + 1);
      }
    },
    row: { max: 4, detail: (side) => `Cửa đã mở ${side.streak}` },
  },
  'rpg-world': {
    classScene: false,
    meters: [],
    onScore: (_state, side, outcome) => {
      if (outcome === 'correct') side.position = Math.min(40, side.position + 10);
      else if (outcome === 'partial' || outcome === 'corrected') side.position = Math.min(40, side.position + 5);
    },
    choices: (_state, side) => (side.position >= 20 ? ['level-up', 'save-xp'] : []),
    onChoice: (_state, side, action) => {
      if (action === 'level-up' && side.position >= 20) {
        side.position -= 20;
        side.streak = Math.min(4, side.streak + 1);
      }
    },
    row: { max: 40, detail: (side) => `Cấp ${side.streak}` },
  },
  'time-travel': {
    classScene: true,
    meters: [{ id: 'era', label: 'Thời đại', value: 0, max: 8 }],
    onScore: (state, _side, outcome, item) => {
      if (outcome === 'correct' && item.type === 'ORDERING') setMeter(state, 'era', meter(state, 'era') + 2);
      else if (good(outcome)) setMeter(state, 'era', meter(state, 'era') + 1);
      else if (bad(outcome)) setMeter(state, 'era', meter(state, 'era') - 1);
    },
  },
  ocean: {
    classScene: true,
    meters: [
      { id: 'depth', label: 'Độ sâu', value: 0, max: 6 },
      { id: 'species', label: 'Loài mới', value: 0, max: 4 },
    ],
    onScore: (state, _side, outcome, item) => {
      if (good(outcome)) {
        setMeter(state, 'depth', meter(state, 'depth') + 1);
        if (item.difficulty >= 2) setMeter(state, 'species', meter(state, 'species') + 1);
      } else if (bad(outcome)) setMeter(state, 'depth', meter(state, 'depth') - 1);
    },
  },
  treasure: {
    classScene: false,
    meters: [],
    onScore: (_state, side, outcome) => {
      if (good(outcome)) side.position = Math.min(6, side.position + 1);
      else if (bad(outcome)) side.position = Math.max(0, side.position - 1);
    },
    choices: (_state, side) => (side.position >= 2 ? ['dig', 'keep-clue'] : []),
    onChoice: (_state, side, action) => {
      if (action === 'dig' && side.position >= 2) {
        side.position -= 2;
        side.streak = Math.min(3, side.streak + 1);
      }
    },
    row: { max: 6, detail: (side) => `Rương ${side.streak}` },
  },
  'magic-academy': {
    classScene: false,
    meters: [],
    onScore: (_state, side, outcome) => {
      if (good(outcome)) side.position = Math.min(6, side.position + 1);
    },
    choices: (_state, side) => (side.position >= 2 ? ['cast', 'study'] : []),
    onChoice: (_state, side, action) => {
      if (action === 'cast' && side.position >= 2) {
        side.position -= 2;
        side.streak = Math.min(3, side.streak + 1);
      }
    },
    row: { max: 6, detail: (side) => `Phép đã học ${side.streak}` },
  },
  'planet-rescue': {
    classScene: true,
    meters: [
      { id: 'saved', label: 'Hành tinh cứu', value: 0, max: 5 },
      { id: 'crisis', label: 'Khủng hoảng', value: 0, max: 3 },
    ],
    onScore: (state, side, outcome, item) => {
      const code = item.type === 'TRUE_FALSE' ? 2 : item.type === 'ORDERING' ? 3 : 1;
      if (good(outcome) && side.streak !== code) {
        setMeter(state, 'saved', meter(state, 'saved') + 1);
        side.streak = code;
      } else if (good(outcome)) setMeter(state, 'crisis', meter(state, 'crisis') + 1);
      else if (bad(outcome)) setMeter(state, 'crisis', meter(state, 'crisis') + 1);
    },
  },
  'deserted-island': {
    classScene: true,
    meters: [
      { id: 'water', label: 'Nước uống', value: 3, max: 6 },
      { id: 'food', label: 'Thức ăn', value: 3, max: 6 },
      { id: 'shelter', label: 'Nơi trú', value: 0, max: 3 },
    ],
    onScore: (state, _side, outcome) => {
      if (bad(outcome)) setMeter(state, 'water', meter(state, 'water') - 1);
    },
    choices: (_state, side) => (side.roundOutcome === 'correct' || side.roundOutcome === 'corrected' ? ['drink', 'eat', 'build-shelter'] : []),
    onChoice: (state, _side, action) => {
      if (action === 'drink') setMeter(state, 'water', meter(state, 'water') + 1);
      if (action === 'eat') setMeter(state, 'food', meter(state, 'food') + 1);
      if (action === 'build-shelter' && meter(state, 'water') > 0 && meter(state, 'food') > 0) {
        setMeter(state, 'water', meter(state, 'water') - 1);
        setMeter(state, 'food', meter(state, 'food') - 1);
        setMeter(state, 'shelter', meter(state, 'shelter') + 1);
      }
    },
  },
  'spaceship-rescue': {
    classScene: true,
    meters: [
      { id: 'broken', label: 'Hệ hỏng', value: 4, max: 4 },
      { id: 'repaired', label: 'Đã sửa', value: 0, max: 4 },
    ],
    onScore: (state, _side, outcome) => {
      if (good(outcome) && meter(state, 'broken') > 0) {
        setMeter(state, 'broken', meter(state, 'broken') - 1);
        setMeter(state, 'repaired', meter(state, 'repaired') + 1);
      } else if (bad(outcome)) setMeter(state, 'broken', Math.min(4, meter(state, 'broken') + 1));
    },
  },
  'city-rescue': {
    classScene: true,
    meters: [
      { id: 'fires', label: 'Đám cháy', value: 3, max: 5 },
      { id: 'out', label: 'Đã dập', value: 0, max: 5 },
    ],
    onScore: (state, _side, outcome) => {
      if (good(outcome) && meter(state, 'fires') > 0) {
        setMeter(state, 'fires', meter(state, 'fires') - 1);
        setMeter(state, 'out', meter(state, 'out') + 1);
      } else if (bad(outcome)) setMeter(state, 'fires', meter(state, 'fires') + 1);
    },
  },
  'survival-train': {
    classScene: true,
    meters: [
      { id: 'stability', label: 'Ổn định', value: 3, max: 8 },
      { id: 'safe', label: 'Toa an toàn', value: 0, max: 3 },
    ],
    onScore: (state, _side, outcome) => {
      if (good(outcome)) setMeter(state, 'stability', meter(state, 'stability') + 1);
      else if (bad(outcome)) setMeter(state, 'stability', meter(state, 'stability') - 1);
    },
    choices: (state) => (meter(state, 'stability') >= 2 ? ['decouple', 'stay'] : []),
    onChoice: (state, _side, action) => {
      if (action === 'decouple' && meter(state, 'stability') >= 2) {
        setMeter(state, 'stability', meter(state, 'stability') - 2);
        setMeter(state, 'safe', meter(state, 'safe') + 1);
      }
    },
  },
  'mystery-agent': {
    classScene: false,
    meters: [],
    onScore: (_state, side, outcome) => {
      if (good(outcome)) side.position = Math.min(5, side.position + 1);
      else if (bad(outcome)) side.position = 0;
    },
    choices: (_state, side) => (side.position >= 3 ? ['accuse', 'watch'] : []),
    onChoice: (_state, side, action) => {
      if (action === 'accuse' && side.position >= 3) {
        side.position = 0;
        side.streak = 1;
      }
    },
    row: { max: 5, detail: (side) => (side.streak === 1 ? 'Đã kết luận' : 'Đang theo dõi') },
  },
  'city-architect': {
    classScene: true,
    meters: [
      { id: 'plots', label: 'Ô đất', value: 0, max: 6 },
      { id: 'parks', label: 'Công viên', value: 0, max: 3 },
    ],
    onScore: (state, _side, outcome) => {
      if (good(outcome)) setMeter(state, 'plots', meter(state, 'plots') + 1);
    },
    choices: (state) => (meter(state, 'plots') >= 2 ? ['park', 'hold-plot'] : []),
    onChoice: (state, _side, action) => {
      if (action === 'park' && meter(state, 'plots') >= 2) {
        setMeter(state, 'plots', meter(state, 'plots') - 2);
        setMeter(state, 'parks', meter(state, 'parks') + 1);
      }
    },
  },
  'software-company': {
    classScene: true,
    meters: [
      { id: 'bugs', label: 'Lỗi', value: 4, max: 8 },
      { id: 'releases', label: 'Bản phát hành', value: 0, max: 3 },
    ],
    onScore: (state, _side, outcome) => {
      if (good(outcome)) setMeter(state, 'bugs', meter(state, 'bugs') - 1);
      else if (bad(outcome)) setMeter(state, 'bugs', meter(state, 'bugs') + 1);
    },
    choices: (state) => (meter(state, 'bugs') === 0 ? ['ship', 'hold-ship'] : []),
    onChoice: (state, _side, action) => {
      if (action === 'ship' && meter(state, 'bugs') === 0) {
        setMeter(state, 'releases', meter(state, 'releases') + 1);
        setMeter(state, 'bugs', 2);
      }
    },
  },
  'school-detective': {
    classScene: false,
    meters: [],
    onScore: (_state, side, outcome) => {
      if (good(outcome)) side.position = Math.min(4, side.position + 1);
      else if (bad(outcome)) side.streak = 1;
    },
    choices: (_state, side) => (side.position >= 2 && side.streak === 0 ? ['theory', 'more-evidence'] : []),
    onChoice: (_state, side, action) => {
      if (action === 'theory') side.streak = 2;
    },
    row: { max: 4, detail: (side) => (side.streak === 2 ? 'Đã lập thuyết' : side.streak === 1 ? 'Mâu thuẫn' : 'Đang gom manh mối') },
  },
  'logic-factory': {
    classScene: true,
    meters: [
      { id: 'gates', label: 'Cổng', value: 0, max: 6 },
      { id: 'wires', label: 'Dây nối', value: 0, max: 3 },
    ],
    onScore: (state, _side, outcome) => {
      if (good(outcome)) setMeter(state, 'gates', meter(state, 'gates') + 1);
      else if (bad(outcome)) setMeter(state, 'gates', meter(state, 'gates') - 1);
    },
    choices: (state) => (meter(state, 'gates') >= 2 ? ['wire', 'hold-gate'] : []),
    onChoice: (state, _side, action) => {
      if (action === 'wire' && meter(state, 'gates') >= 2) {
        setMeter(state, 'gates', meter(state, 'gates') - 2);
        setMeter(state, 'wires', meter(state, 'wires') + 1);
      }
    },
  },
  'knowledge-graph': {
    classScene: false,
    meters: [],
    onScore: (_state, side, outcome) => {
      if (good(outcome)) side.position = Math.min(6, side.position + 1);
    },
    choices: (_state, side) => (side.position >= 2 ? ['link', 'hold-node'] : []),
    onChoice: (_state, side, action) => {
      if (action === 'link' && side.position >= 2) {
        side.position -= 2;
        side.streak = Math.min(3, side.streak + 1);
      }
    },
    row: { max: 6, detail: (side) => `Cạnh ${side.streak}` },
  },
  'ai-roleplay': {
    classScene: true,
    meters: [{ id: 'lines', label: 'Lượt thoại', value: 0, max: 4 }],
    onScore: (state, _side, outcome) => {
      if (good(outcome)) setMeter(state, 'lines', meter(state, 'lines') + 1);
      else if (bad(outcome)) setMeter(state, 'lines', meter(state, 'lines') - 1);
    },
  },
  inventor: {
    classScene: false,
    meters: [],
    onScore: (_state, side, outcome) => {
      if (good(outcome)) side.position = Math.min(4, side.position + 1);
      else if (bad(outcome)) side.position = Math.max(0, side.position - 1);
    },
    choices: (_state, side) => (side.position >= 2 ? ['build', 'sketch'] : []),
    onChoice: (_state, side, action) => {
      if (action === 'build' && side.position >= 2) {
        side.position -= 2;
        side.streak = Math.min(2, side.streak + 1);
      }
    },
    row: { max: 4, detail: (side) => `Mẫu thử ${side.streak}` },
  },
  'tv-show': {
    classScene: true,
    meters: [
      { id: 'host', label: 'Dẫn chương trình', value: 0, max: 1 },
      { id: 'guest', label: 'Khách mời', value: 0, max: 1 },
      { id: 'expert', label: 'Chuyên gia', value: 0, max: 1 },
    ],
    onScore: () => undefined,
    choices: (state, side) => {
      if (side.roundOutcome !== 'correct' && side.roundOutcome !== 'corrected') return [];
      return ['be-host', 'be-guest', 'be-expert'].filter((action) => meter(state, action.slice(3)) === 0);
    },
    onChoice: (state, _side, action) => {
      const id = action === 'be-host' ? 'host' : action === 'be-guest' ? 'guest' : action === 'be-expert' ? 'expert' : '';
      if (id) setMeter(state, id, 1);
    },
  },
  'citizen-city': {
    classScene: true,
    meters: [
      { id: 'voice', label: 'Tiếng nói', value: 0, max: 4 },
      { id: 'policy', label: 'Chính sách', value: 0, max: 2 },
    ],
    onScore: (state, _side, outcome) => {
      if (good(outcome)) setMeter(state, 'voice', meter(state, 'voice') + 1);
      else if (bad(outcome)) setMeter(state, 'voice', meter(state, 'voice') - 1);
    },
    choices: (state) => (meter(state, 'voice') >= 2 ? ['policy', 'listen'] : []),
    onChoice: (state, _side, action) => {
      if (action === 'policy' && meter(state, 'voice') >= 2) {
        setMeter(state, 'voice', meter(state, 'voice') - 2);
        setMeter(state, 'policy', meter(state, 'policy') + 1);
      }
    },
  },
};

export const REST_IDS = Object.keys(RULES);

export function isRestClass(templateId: string): boolean {
  return RULES[templateId]?.classScene ?? false;
}

export function initRest(state: CoreState): boolean {
  const rule = RULES[state.templateId];
  if (!rule) return false;
  state.board = { kind: 'scene', meters: rule.meters.map((meter) => ({ ...meter })) };
  return true;
}

export function choicesRest(state: CoreState, side: SideState): string[] | null {
  const rule = RULES[state.templateId];
  if (!rule) return null;
  return rule.choices?.(state, side) ?? [];
}

export function defaultRestAction(state: CoreState, side: SideState): string | null {
  const choices = choicesRest(state, side);
  if (!choices || choices.length === 0) return null;
  return choices[0] ?? null;
}

export function outcomeRest(state: CoreState, side: SideState, outcome: RoundOutcome, item: LearningItem): boolean {
  const rule = RULES[state.templateId];
  if (!rule) return false;
  rule.onScore(state, side, outcome, item);
  return true;
}

export function choiceApplyRest(state: CoreState, side: SideState, action: string): boolean {
  const rule = RULES[state.templateId];
  if (!rule?.onChoice) return false;
  rule.onChoice(state, side, action);
  return true;
}

export function rowsRest(state: CoreState): { id: string; name: string; value: number; max: number; detail: string }[] {
  const rule = RULES[state.templateId];
  if (!rule?.row) return [];
  return state.sides.map((side) => ({
    id: side.id,
    name: side.name,
    value: side.position,
    max: rule.row?.max ?? 1,
    detail: rule.row?.detail(side) ?? '',
  }));
}

export const restActionLabel: Record<string, string> = {
  spell: 'Phóng phép',
  'hold-mana': 'Giữ mana',
  assemble: 'Lắp robot',
  'hold-parts': 'Giữ linh kiện',
  summon: 'Triệu thú',
  'hold-bond': 'Giữ kết nối',
  trap: 'Đặt bẫy',
  hide: 'Ẩn mình',
  shot: 'Ném rổ',
  assist: 'Kiến tạo',
  'claim-medal': 'Nhận huy chương',
  'save-token': 'Giữ vé',
  burn: 'Đốt nhiên liệu',
  coast: 'Trôi',
  unlock: 'Mở công nghệ',
  'save-research': 'Giữ điểm',
  settle: 'Lập đảo',
  scout: 'Do thám',
  house: 'Dựng khu nhà',
  'save-energy': 'Giữ năng lượng',
  door: 'Mở cửa',
  'keep-key': 'Giữ chìa',
  'level-up': 'Lên cấp',
  'save-xp': 'Giữ kinh nghiệm',
  dig: 'Đào',
  'keep-clue': 'Giữ manh mối',
  cast: 'Thi triển',
  study: 'Học tiếp',
  drink: 'Uống nước',
  eat: 'Ăn',
  'build-shelter': 'Dựng chỗ trú',
  decouple: 'Tách toa',
  stay: 'Ở lại',
  accuse: 'Kết luận',
  watch: 'Theo dõi',
  park: 'Làm công viên',
  'hold-plot': 'Giữ ô đất',
  ship: 'Phát hành',
  'hold-ship': 'Chưa phát hành',
  theory: 'Lập thuyết',
  'more-evidence': 'Tìm thêm',
  wire: 'Nối dây',
  'hold-gate': 'Giữ cổng',
  link: 'Nối khái niệm',
  'hold-node': 'Giữ nút',
  build: 'Dựng mẫu',
  sketch: 'Phác thêm',
  'be-host': 'Làm dẫn chương trình',
  'be-guest': 'Làm khách mời',
  'be-expert': 'Làm chuyên gia',
  policy: 'Ban hành',
  listen: 'Lắng nghe',
};
