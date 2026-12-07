import type { LearningItem } from '@eduplay/contracts';
import { choiceApplyBatch, choicesBatch, defaultBatchAction, initBatch, isBatchClass, outcomeBatch, rowsBatch } from './scenes-batch.js';
import { choiceApplyRest, choicesRest, defaultRestAction, initRest, isRestClass, outcomeRest, rowsRest } from './scenes-rest.js';
import type { CoreState, RoundOutcome, SideState } from './state.js';

const CLASS_SCENES = new Set(['debate', 'courtroom', 'restaurant', 'hospital', 'egypt']);

export function isClassScene(templateId: string): boolean {
  return CLASS_SCENES.has(templateId) || isBatchClass(templateId) || isRestClass(templateId);
}

export function keepsEnergy(templateId: string): boolean {
  return templateId === 'tower-defense' || templateId === 'knowledge-soccer' || templateId === 'relay-story' || templateId === 'territory' || templateId === 'investor';
}

export function keepsShield(templateId: string): boolean {
  return templateId === 'knowledge-soccer' || templateId === 'boat-race';
}

export function initSceneBoard(state: CoreState): void {
  if (initRest(state) || initBatch(state)) return;
  const one = (id: string, label: string, value: number, max: number) => [{ id, label, value, max }];
  switch (state.templateId) {
    case 'maze':
      state.board = { kind: 'maze', meters: one('path', 'Lối đi', 0, 8) };
      return;
    case 'knowledge-soccer':
      state.board = { kind: 'pitch', meters: one('goals', 'Bàn thắng', 0, 5) };
      return;
    case 'debate':
      state.board = {
        kind: 'debate',
        meters: [
          { id: 'claim', label: 'Luận điểm', value: 0, max: 1 },
          { id: 'evidence', label: 'Dẫn chứng', value: 0, max: 1 },
          { id: 'rebuttal', label: 'Phản biện', value: 0, max: 1 },
        ],
      };
      return;
    case 'courtroom':
      state.board = {
        kind: 'court',
        meters: [
          { id: 'evidence', label: 'Chứng cứ', value: 0, max: 3 },
          { id: 'verdict', label: 'Kết luận', value: 0, max: 1 },
        ],
      };
      return;
    case 'restaurant':
      state.board = {
        kind: 'kitchen',
        meters: [
          { id: 'stock', label: 'Nguyên liệu', value: 5, max: 5 },
          { id: 'covers', label: 'Suất đã phục vụ', value: 0, max: 5 },
        ],
      };
      return;
    case 'hospital':
      state.board = {
        kind: 'ward',
        meters: [
          { id: 'cases', label: 'Ca đã xử lý', value: 0, max: 3 },
          { id: 'review', label: 'Chờ giáo viên xem', value: 0, max: 1 },
        ],
      };
      return;
    case 'egypt':
      state.board = { kind: 'tomb', meters: one('rooms', 'Phòng đã mở', 0, 6) };
      return;
    case 'card-arena':
      state.board = { kind: 'cards', meters: one('rival', 'Đối thủ', 90, 90) };
      return;
    case 'memory-battle':
      state.board = { kind: 'memory', meters: one('pairs', 'Cặp đã ghép', 0, 4) };
      return;
    case 'boat-race':
      state.board = { kind: 'boat', meters: one('distance', 'Quãng đường', 0, 40) };
      return;
    default:
      return;
  }
}

export function sceneChoices(state: CoreState, side: SideState): string[] | null {
  const rest = choicesRest(state, side);
  if (rest) return rest;
  const batch = choicesBatch(state, side);
  if (batch) return batch;
  switch (state.templateId) {
    case 'knowledge-soccer':
      return side.energy > 0 ? ['shot', 'pass'] : [];
    case 'debate':
      return side.roundOutcome === 'correct' ? ['claim', 'evidence', 'rebuttal', 'pass'] : [];
    case 'courtroom':
      if (side.roundOutcome !== 'correct') return [];
      return meter(state, 'evidence') >= 3 ? ['testify', 'argue', 'pass'] : ['testify', 'pass'];
    case 'card-arena':
      return side.bag.food > 0 ? ['play', 'pass'] : [];
    case 'boat-race':
      return side.roundOutcome === 'correct' || side.roundOutcome === 'partial' || side.roundOutcome === 'corrected'
        ? ['row', 'steer']
        : [];
    default:
      return null;
  }
}

export function defaultSceneAction(state: CoreState, side: SideState): string | null {
  const rest = defaultRestAction(state, side);
  if (rest) return rest;
  const batch = defaultBatchAction(state);
  if (batch && (choicesBatch(state, side)?.includes(batch) ?? false)) return batch;
  const choices = sceneChoices(state, side);
  if (!choices || choices.length === 0) return null;
  if (state.templateId === 'knowledge-soccer') return 'shot';
  if (state.templateId === 'debate') return 'claim';
  if (state.templateId === 'courtroom') return meter(state, 'evidence') >= 3 ? 'argue' : 'testify';
  if (state.templateId === 'card-arena') return 'play';
  if (state.templateId === 'boat-race') return 'row';
  return choices[0] ?? null;
}

export function applySceneOutcome(state: CoreState, side: SideState, outcome: RoundOutcome, item: LearningItem): boolean {
  if (outcomeRest(state, side, outcome, item)) return true;
  if (outcomeBatch(state, side, outcome, item)) return true;
  switch (state.templateId) {
    case 'maze': {
      if (outcome === 'correct') {
        side.position = Math.min(8, side.position + 1);
        side.streak = 0;
      } else if (outcome === 'incorrect' || outcome === 'timeout') {
        side.streak += 1;
        if (side.streak >= 2) {
          side.position = Math.max(0, side.position - 1);
          side.streak = 0;
        }
      }
      return true;
    }
    case 'knowledge-soccer':
      if (outcome === 'correct') side.energy = 1;
      else if (outcome === 'incorrect' || outcome === 'timeout') {
        side.energy = 0;
        side.shield = 0;
      }
      return true;
    case 'debate':
    case 'courtroom':
    case 'card-arena':
      if (state.templateId === 'card-arena') {
        side.bag.food = outcome === 'correct' ? 1 : outcome === 'partial' ? 2 : outcome === 'corrected' ? 3 : 0;
      }
      return true;
    case 'restaurant': {
      const stock = meter(state, 'stock');
      if (outcome === 'correct' && stock > 0) {
        setMeter(state, 'stock', stock - 1);
        setMeter(state, 'covers', meter(state, 'covers') + 1);
      } else if (outcome === 'incorrect' || outcome === 'timeout') {
        setMeter(state, 'stock', Math.max(0, stock - 1));
      }
      return true;
    }
    case 'hospital':
      if (item.difficulty >= 2 && (outcome === 'correct' || outcome === 'corrected')) {
        setMeter(state, 'cases', Math.min(3, meter(state, 'cases') + 1));
        setMeter(state, 'review', 0);
      } else if (item.difficulty >= 2 && (outcome === 'partial' || outcome === 'incorrect')) {
        setMeter(state, 'review', 1);
      }
      return true;
    case 'egypt': {
      const rooms = meter(state, 'rooms');
      if (outcome === 'correct' && item.type === 'ORDERING') setMeter(state, 'rooms', Math.min(6, rooms + 2));
      else if (outcome === 'correct' || outcome === 'corrected') setMeter(state, 'rooms', Math.min(6, rooms + 1));
      else if (outcome === 'incorrect' || outcome === 'timeout') setMeter(state, 'rooms', Math.max(0, rooms - 1));
      return true;
    }
    case 'memory-battle':
      if (outcome === 'correct') {
        side.streak += 1;
        if (side.streak >= 2) {
          side.position = Math.min(4, side.position + 1);
          side.streak = 0;
        }
      } else if (outcome === 'incorrect' || outcome === 'partial' || outcome === 'timeout') {
        side.streak = 0;
      }
      return true;
    case 'boat-race':
      return true;
    default:
      return false;
  }
}

export function applySceneChoice(state: CoreState, side: SideState, action: string): boolean {
  if (choiceApplyRest(state, side, action)) return true;
  if (choiceApplyBatch(state, side, action)) return true;
  switch (state.templateId) {
    case 'knowledge-soccer':
      if (action === 'shot' && side.energy > 0) {
        side.position = Math.min(5, side.position + (side.shield > 0 ? 2 : 1));
        side.energy = 0;
        side.shield = 0;
      } else if (action === 'pass' && side.energy > 0) {
        side.shield = 1;
      }
      return true;
    case 'debate':
      if (action === 'claim' || action === 'evidence' || action === 'rebuttal') setMeter(state, action, 1);
      return true;
    case 'courtroom':
      if (action === 'testify') setMeter(state, 'evidence', Math.min(3, meter(state, 'evidence') + 1));
      if (action === 'argue' && meter(state, 'evidence') >= 3) setMeter(state, 'verdict', 1);
      return true;
    case 'card-arena':
      if (action === 'play') {
        const card = side.bag.food;
        const rival = meter(state, 'rival');
        if (card === 1) setMeter(state, 'rival', Math.max(0, rival - 15));
        if (card === 2) side.hp = Math.min(state.config.fighter.maxHp, side.hp + 10);
        if (card === 3) side.hp = Math.min(state.config.fighter.maxHp, side.hp + 20);
      }
      side.bag.food = 0;
      return true;
    case 'boat-race': {
      const last = side.shield;
      const gain = action === 'row' ? (last === 2 ? 8 : last === 1 ? 2 : 6) : last === 1 ? 8 : 2;
      side.position = Math.min(40, side.position + gain);
      side.shield = action === 'row' ? 1 : 2;
      if (side.position >= 40) side.finished = true;
      return true;
    }
    default:
      return false;
  }
}

export function sceneRows(state: CoreState): { id: string; name: string; value: number; max: number; detail: string }[] {
  const rest = rowsRest(state);
  if (rest.length > 0) return rest;
  const batch = rowsBatch(state);
  if (batch.length > 0) return batch;
  if (state.templateId === 'maze') {
    return state.sides.map((side) => ({ id: side.id, name: side.name, value: side.position, max: 8, detail: `Ngõ cụt ${side.streak}/2` }));
  }
  if (state.templateId === 'knowledge-soccer') {
    return state.sides.map((side) => ({
      id: side.id,
      name: side.name,
      value: side.position,
      max: 5,
      detail: side.energy > 0 ? (side.shield > 0 ? 'Có bóng · kiến tạo' : 'Có bóng') : 'Mất bóng',
    }));
  }
  if (state.templateId === 'memory-battle') {
    return state.sides.map((side) => ({ id: side.id, name: side.name, value: side.position, max: 4, detail: `Chuỗi ${side.streak}/2` }));
  }
  if (state.templateId === 'boat-race') {
    const detail = (side: SideState) => (side.shield === 1 ? 'Vừa chèo' : side.shield === 2 ? 'Vừa lái' : 'Chưa nhịp');
    return state.sides.map((side) => ({ id: side.id, name: side.name, value: side.position, max: 40, detail: detail(side) }));
  }
  if (state.templateId === 'card-arena') {
    const card = (side: SideState) => (side.bag.food === 1 ? 'Thẻ đánh' : side.bag.food === 2 ? 'Thẻ khiên' : side.bag.food === 3 ? 'Thẻ hồi' : 'Không có thẻ');
    return state.sides.map((side) => ({ id: side.id, name: side.name, value: side.hp, max: state.config.fighter.maxHp, detail: card(side) }));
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
