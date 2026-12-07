'use client';

import { getAsset, type AssetManifestEntry } from '@eduplay/game-templates';

export function AssetSlot({
  templateId,
  assetKey,
  className,
  index,
  alt,
  fit,
}: {
  templateId: string;
  assetKey: string;
  className?: string;
  index?: Record<string, string>;
  alt?: string;
  /** Cover fills a frame. Contain keeps the whole sprite visible. */
  fit?: 'cover' | 'contain';
}) {
  const entry = getAsset(templateId, assetKey);
  const url = index?.[`${templateId}/${assetKey}`];
  const mode = fit ?? (entry.kind === 'background' ? 'cover' : 'contain');
  if (url) {
    return (
      <img
        src={url}
        alt={alt ?? entry.alt}
        className={`${mode === 'cover' ? 'object-cover' : 'object-contain'} ${className ?? ''}`}
      />
    );
  }
  return <Placeholder entry={entry} className={className} alt={alt} />;
}

export function Placeholder({
  entry,
  className,
  alt,
}: {
  entry: AssetManifestEntry;
  className?: string;
  alt?: string;
}) {
  const radius = entry.shape === 'circle' ? Math.min(entry.width, entry.height) / 2 : entry.shape === 'roundRect' ? 28 : 0;
  return (
    <svg
      viewBox={`0 0 ${entry.width} ${entry.height}`}
      role="img"
      aria-label={alt ?? entry.alt}
      className={className}
      style={{ aspectRatio: `${entry.width} / ${entry.height}` }}
    >
      <rect width={entry.width} height={entry.height} rx={radius} fill={entry.color} />
    </svg>
  );
}
