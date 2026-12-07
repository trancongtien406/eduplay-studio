import { sceneChoices } from './scenes.js';
import type { CoreState, SideState } from './state.js';

export function scoringOutcome(side: SideState): boolean {
  return side.roundOutcome === 'correct' || side.roundOutcome === 'partial' || side.roundOutcome === 'corrected';
}

export function choiceList(state: CoreState, side: SideState): string[] {
  const scene = sceneChoices(state, side);
  if (scene) return scene;
  if (state.templateId === 'tower-defense') {
    if (!scoringOutcome(side) || side.energy < 8) return [];
    return side.energy >= 16 ? ['arrow', 'cannon', 'pass'] : ['arrow', 'pass'];
  }
  if (state.templateId === 'kingdom-builder') {
    if (!scoringOutcome(side)) return [];
    return ['food', 'wood', 'stone', 'pass'];
  }
  if (state.templateId === 'knowledge-fighter') {
    if (side.roundOutcome === 'correct') {
      return side.comboAvailable ? ['attack', 'shield', 'combo', 'pass'] : ['attack', 'shield', 'pass'];
    }
    if (side.roundOutcome === 'partial') return ['support', 'pass'];
  }
  return [];
}
