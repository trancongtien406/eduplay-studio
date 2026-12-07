import { describe, expect, it } from 'vitest';
import { CARTOON_PACK, avatarChoices, validateAvatarChoice } from '../src/avatars.js';

describe('avatar packs', () => {
  it('keeps EduPlay faces when the cartoon pack is off and rejects a cartoon id', () => {
    const choices = avatarChoices([], []);
    expect(choices.every((avatar) => avatar.packId !== CARTOON_PACK)).toBe(true);
    expect(choices.some((avatar) => avatar.id === 'eduplay.fox-red')).toBe(true);
    expect(validateAvatarChoice('cartoon.mario', [], []).ok).toBe(false);
  });

  it('dims a taken face only while another face is free', () => {
    const enabled = [CARTOON_PACK];
    const first = avatarChoices(enabled, ['cartoon.mario']);
    expect(first.find((avatar) => avatar.id === 'cartoon.mario')?.selectable).toBe(false);
    expect(validateAvatarChoice('cartoon.mario', enabled, ['cartoon.mario']).ok).toBe(false);
    expect(validateAvatarChoice('eduplay.fox-red', enabled, ['cartoon.mario']).ok).toBe(true);

    const allIds = avatarChoices(enabled, []).map((avatar) => avatar.id);
    const full = avatarChoices(enabled, allIds);
    expect(full.every((avatar) => avatar.selectable)).toBe(true);
    expect(validateAvatarChoice('cartoon.mario', enabled, allIds).ok).toBe(true);
  });
});
