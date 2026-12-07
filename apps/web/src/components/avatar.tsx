'use client';

import { avatarById } from '@eduplay/game-templates';
import { AssetSlot } from '@eduplay/game-templates/renderers';

export function AvatarFace({
  avatarId,
  assets,
  className = 'h-12 w-12',
}: {
  avatarId: string | null | undefined;
  assets: Record<string, string>;
  className?: string;
}) {
  const avatar = avatarId ? avatarById(avatarId) : undefined;
  if (!avatar) return null;
  return (
    <AssetSlot
      templateId={avatar.templateId}
      assetKey={avatar.assetKey}
      index={assets}
      alt={avatar.name}
      fit="contain"
      className={className}
    />
  );
}
