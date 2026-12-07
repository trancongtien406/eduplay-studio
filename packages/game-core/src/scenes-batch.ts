import type { LearningItem } from '@eduplay/contracts';
import type { CoreState, RoundOutcome, SideState } from './state.js';

const CLASS = new Set(['summit', 'relay-story', 'world-director', 'siege', 'logistics', 'tree-of-life', 'safe-crack']);

export function isBatchClass(templateId: string): boolean {
  return CLASS.has(templateId);
}

export function initBatch(state: CoreState): boolean {
  const one = (id: string, label: string, value: number, max: number) => [{ id, label, value, max }];
  switch (state.templateId) {
    case 'summit':
      state.board = {
        kind: 'summit',
        meters: [
          { id: 'offer', label: 'Đề nghị', value: 0, max: 1 },
          { id: 'demand', label: 'Yêu cầu', value: 0, max: 1 },
          { id: 'deal', label: 'Thỏa thuận', value: 0, max: 2 },
        ],
      };
      return true;
    case 'relay-story':
      state.board = { kind: 'relay', meters: one('beats', 'Nhịp chuyện', 0, 6) };
      return true;
    case 'world-director':
      state.board = {
        kind: 'director',
        meters: [
          { id: 'scenes', label: 'Cảnh', value: 0, max: 4 },
          { id: 'pathA', label: 'Nhánh A', value: 0, max: 1 },
          { id: 'pathB', label: 'Nhánh B', value: 0, max: 1 },
        ],
      };
      return true;
    case 'siege':
      state.board = {
        kind: 'siege',
        meters: [
          { id: 'wall', label: 'Tường', value: 100, max: 100 },
          { id: 'ram', label: 'Trục phá', value: 0, max: 4 },
        ],
      };
      return true;
    case 'territory':
      state.board = { kind: 'territory', meters: one('tiles', 'Ô đã giữ', 0, 6) };
      return true;
    case 'investor':
      state.board = { kind: 'investor', meters: one('portfolio', 'Danh mục', 0, 60) };
      return true;
    case 'logistics':
      state.board = {
        kind: 'logistics',
        meters: [
          { id: 'yard', label: 'Bãi hàng', value: 8, max: 8 },
          { id: 'truck', label: 'Trên xe', value: 0, max: 4 },
          { id: 'delivered', label: 'Đã giao', value: 0, max: 8 },
        ],
      };
      return true;
    case 'tree-of-life':
      state.board = {
        kind: 'tree',
        meters: [
          { id: 'water', label: 'Nước', value: 2, max: 12 },
          { id: 'sun', label: 'Nắng', value: 2, max: 12 },
          { id: 'soil', label: 'Đất', value: 2, max: 12 },
          { id: 'growth', label: 'Cây lớn', value: 0, max: 6 },
        ],
      };
      return true;
    case 'safe-crack':
      state.board = { kind: 'safe', meters: one('tumblers', 'Chốt két', 0, 4) };
      return true;
    case 'wisdom-tower':
      state.board = { kind: 'wisdom', meters: one('floor', 'Tầng', 0, 4) };
      return true;
    default:
      return false;
  }
}

export function choicesBatch(state: CoreState, side: SideState): string[] | null {
  const scored = side.roundOutcome === 'correct' || side.roundOutcome === 'partial' || side.roundOutcome === 'corrected';
  switch (state.templateId) {
    case 'summit':
      return side.roundOutcome === 'correct' ? ['offer', 'demand', 'compromise'] : [];
    case 'world-director':
      return side.roundOutcome === 'correct' ? ['path-a', 'path-b'] : [];
    case 'siege':
      return side.roundOutcome === 'correct' && meter(state, 'ram') >= 1 ? ['breach', 'fortify'] : [];
    case 'territory':
      return side.energy >= 1 ? ['claim-tile', 'pass'] : [];
    case 'investor':
      return side.energy >= 10 ? ['invest', 'hold'] : [];
    case 'logistics':
      return scored ? ['load', 'dispatch'] : [];
    case 'tree-of-life':
      return side.roundOutcome === 'correct' ? ['water', 'sun', 'soil'] : [];
    default:
      return null;
  }
}

export function defaultBatchAction(state: CoreState): string | null {
  switch (state.templateId) {
    case 'summit':
      return 'compromise';
    case 'world-director':
      return 'path-a';
    case 'siege':
      return meter(state, 'ram') >= 2 ? 'breach' : 'fortify';
    case 'territory':
      return 'claim-tile';
    case 'investor':
      return 'invest';
    case 'logistics':
      return 'load';
    case 'tree-of-life':
      return 'water';
    default:
      return null;
  }
}

export function outcomeBatch(state: CoreState, side: SideState, outcome: RoundOutcome, item: LearningItem): boolean {
  switch (state.templateId) {
    case 'summit':
    case 'world-director':
    case 'tree-of-life':
      return true;
    case 'siege':
      if (outcome === 'correct') setMeter(state, 'ram', meter(state, 'ram') + 1);
      return true;
    case 'logistics':
      if (outcome === 'incorrect' || outcome === 'timeout') setMeter(state, 'truck', Math.max(0, meter(state, 'truck') - 1));
      return true;
    case 'relay-story': {
      const code = item.type === 'MULTIPLE_CHOICE' ? 1 : item.type === 'TRUE_FALSE' ? 2 : item.type === 'SHORT_ANSWER' ? 3 : 4;
      if (outcome === 'correct' && side.energy !== code) {
        setMeter(state, 'beats', Math.min(6, meter(state, 'beats') + 1));
        side.energy = code;
      } else if (outcome === 'incorrect' || outcome === 'timeout') {
        setMeter(state, 'beats', Math.max(0, meter(state, 'beats') - 1));
      }
      return true;
    }
    case 'territory':
      if (outcome === 'correct') side.energy += 1;
      else if (outcome === 'incorrect' || outcome === 'timeout') side.position = Math.max(0, side.position - 1);
      return true;
    case 'investor':
      if (outcome === 'correct') side.energy += 10;
      else if (outcome === 'incorrect' || outcome === 'timeout') side.position = Math.max(0, side.position - 5);
      return true;
    case 'safe-crack':
      if ((outcome === 'correct' || outcome === 'corrected') && item.difficulty >= 2) {
        setMeter(state, 'tumblers', Math.min(4, meter(state, 'tumblers') + 1));
      } else if (outcome === 'incorrect' || outcome === 'timeout') setMeter(state, 'tumblers', 0);
      return true;
    case 'wisdom-tower':
      if (outcome === 'correct' && item.difficulty >= side.position + 1) side.position = Math.min(4, side.position + 1);
      else if (outcome === 'incorrect' || outcome === 'timeout') side.position = Math.max(0, side.position - 1);
      return true;
    default:
      return false;
  }
}

export function choiceApplyBatch(state: CoreState, side: SideState, action: string): boolean {
  switch (state.templateId) {
    case 'summit':
      if (action === 'offer' || action === 'demand') setMeter(state, action, 1);
      if (action === 'compromise') setMeter(state, 'deal', meter(state, 'deal') + 1);
      if (meter(state, 'offer') === 1 && meter(state, 'demand') === 1) setMeter(state, 'deal', 2);
      return true;
    case 'world-director':
      if (action === 'path-a') setMeter(state, 'pathA', 1);
      if (action === 'path-b') setMeter(state, 'pathB', 1);
      setMeter(state, 'scenes', meter(state, 'scenes') + 1);
      return true;
    case 'siege':
      if (action === 'breach' && meter(state, 'ram') >= 2) {
        setMeter(state, 'ram', meter(state, 'ram') - 2);
        setMeter(state, 'wall', meter(state, 'wall') - 30);
      }
      if (action === 'fortify') setMeter(state, 'wall', Math.min(100, meter(state, 'wall') + 15));
      return true;
    case 'territory':
      if (action === 'claim-tile' && side.energy >= 1) {
        side.energy -= 1;
        side.position = Math.min(6, side.position + 1);
      }
      return true;
    case 'investor':
      if (action === 'invest' && side.energy >= 10) {
        side.energy -= 10;
        side.position = Math.min(60, side.position + 15);
      }
      return true;
    case 'logistics':
      if (action === 'load' && meter(state, 'yard') > 0 && meter(state, 'truck') < 4) {
        setMeter(state, 'yard', meter(state, 'yard') - 1);
        setMeter(state, 'truck', meter(state, 'truck') + 1);
      }
      if (action === 'dispatch') {
        setMeter(state, 'delivered', meter(state, 'delivered') + meter(state, 'truck'));
        setMeter(state, 'truck', 0);
      }
      return true;
    case 'tree-of-life': {
      if (action === 'water' || action === 'sun' || action === 'soil') setMeter(state, action, meter(state, action) + 4);
      const values = ['water', 'sun', 'soil'].map((id) => meter(state, id));
      const spread = Math.max(...values) - Math.min(...values);
      if (spread <= 5) setMeter(state, 'growth', meter(state, 'growth') + 1);
      return true;
    }
    default:
      return false;
  }
}

export function rowsBatch(state: CoreState): { id: string; name: string; value: number; max: number; detail: string }[] {
  if (state.templateId === 'territory') {
    return state.sides.map((side) => ({ id: side.id, name: side.name, value: side.position, max: 6, detail: `Tiếp tế ${side.energy}` }));
  }
  if (state.templateId === 'investor') {
    return state.sides.map((side) => ({ id: side.id, name: side.name, value: side.position, max: 60, detail: `Tiền ${side.energy}` }));
  }
  if (state.templateId === 'wisdom-tower') {
    return state.sides.map((side) => ({ id: side.id, name: side.name, value: side.position, max: 4, detail: `Cần độ khó ${side.position + 1}` }));
  }
  return [];
}

function meter(state: CoreState, id: string): number {
  return state.board?.meters.find((row) => row.id === id)?.value ?? 0;
}

function setMeter(state: CoreState, id: string, value: number): void {
  const row = state.board?.meters.find((entry) => entry.id === id);
  if (!row) return;
  row.value = Math.max(0, Math.min(row.max, value));
}
