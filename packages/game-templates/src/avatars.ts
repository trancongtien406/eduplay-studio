import type { AssetManifestEntry } from './assets.js';

export const EDUPLAY_PACK = 'avatar-pack-eduplay';
export const CARTOON_PACK = 'avatar-pack-cartoon';

export interface AvatarDef {
  id: string;
  packId: string;
  name: string;
  templateId: string;
  assetKey: string;
}

export interface AvatarChoice extends AvatarDef {
  taken: boolean;
  selectable: boolean;
}

const eduplay: AvatarDef[] = [
  face('eduplay.fox-red', EDUPLAY_PACK, 'Cáo đỏ EduPlay', 'knowledge-fighter', 'fighter.character.red'),
  face('eduplay.fox-blue', EDUPLAY_PACK, 'Cáo lam EduPlay', 'knowledge-fighter', 'fighter.character.blue'),
  face('eduplay.car-red', EDUPLAY_PACK, 'Xe đỏ EduPlay', 'knowledge-race', 'race.character.car-red'),
  face('eduplay.car-blue', EDUPLAY_PACK, 'Xe lam EduPlay', 'knowledge-race', 'race.character.car-blue'),
  face('eduplay.car-gold', EDUPLAY_PACK, 'Xe vàng EduPlay', 'knowledge-race', 'race.character.car-gold'),
  face('eduplay.car-teal', EDUPLAY_PACK, 'Xe teal EduPlay', 'knowledge-race', 'race.character.car-teal'),
];

const cartoonNames: Array<[string, string]> = [
  ['mario', 'Mario'],
  ['pikachu', 'Pikachu'],
  ['nobita', 'Nobita'],
  ['doraemon', 'Doraemon'],
  ['spiderman', 'Người Nhện'],
  ['hellokitty', 'Hello Kitty'],
  ['jerry', 'Jerry'],
  ['spongebob', 'SpongeBob'],
  ['naruto', 'Naruto'],
  ['luffy', 'Luffy'],
  ['elsa', 'Elsa'],
  ['conan', 'Conan'],
  ['shin', 'Shin'],
  ['tom', 'Tom'],
  ['minion', 'Minion'],
  ['sonic', 'Sonic'],
];

const cartoon: AvatarDef[] = cartoonNames.map(([slug, name]) =>
  face(`cartoon.${slug}`, CARTOON_PACK, name, CARTOON_PACK, `avatar.cartoon.${slug}`),
);

export const avatarPacks = [
  { id: EDUPLAY_PACK, name: 'EduPlay', optional: false, defaultEnabled: true },
  { id: CARTOON_PACK, name: 'Hoạt hình', optional: true, defaultEnabled: true },
] as const;

export const allAvatars: AvatarDef[] = [...eduplay, ...cartoon];

export const cartoonAvatarAssets: AssetManifestEntry[] = cartoon.map((avatar) => ({
  key: avatar.assetKey,
  kind: 'character' as const,
  intended: `Chân dung ${avatar.name}, nền trong suốt, chỉ dùng trong gói avatar tùy chọn.`,
  alt: avatar.name,
  width: 512,
  height: 512,
  aspectRatio: '1:1',
  format: 'png' as const,
  shape: 'circle' as const,
  color: '#1c2430',
  label: avatar.name.slice(0, 2),
}));

export function avatarById(id: string): AvatarDef | undefined {
  return allAvatars.find((avatar) => avatar.id === id);
}

export function normalizeEnabledPacks(value: unknown): string[] {
  const requested = Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [CARTOON_PACK];
  return avatarPacks.filter((pack) => pack.optional && requested.includes(pack.id)).map((pack) => pack.id);
}

/** EduPlay faces are always included. Taken faces are blocked only while a free face remains. */
export function avatarChoices(enabledOptionalPacks: string[], takenIds: string[]): AvatarChoice[] {
  const enabled = new Set([EDUPLAY_PACK, ...normalizeEnabledPacks(enabledOptionalPacks)]);
  const list = allAvatars.filter((avatar) => enabled.has(avatar.packId));
  const taken = new Set(takenIds);
  const freeRemains = list.some((avatar) => !taken.has(avatar.id));
  return list.map((avatar) => {
    const isTaken = taken.has(avatar.id);
    return { ...avatar, taken: isTaken, selectable: !isTaken || !freeRemains };
  });
}

export function validateAvatarChoice(
  avatarId: string,
  enabledOptionalPacks: string[],
  takenIds: string[],
): { ok: true } | { ok: false; message: string } {
  const choices = avatarChoices(enabledOptionalPacks, takenIds);
  const found = choices.find((avatar) => avatar.id === avatarId);
  if (!found) return { ok: false, message: 'Avatar không thuộc gói đang bật' };
  if (!found.selectable) return { ok: false, message: 'Avatar này đã có bạn chọn. Hãy chọn gương mặt còn trống.' };
  return { ok: true };
}

function face(id: string, packId: string, name: string, templateId: string, assetKey: string): AvatarDef {
  return { id, packId, name, templateId, assetKey };
}
