'use client';

import type { Projection } from '@eduplay/game-core';
import { useEffect, useRef, type ReactNode } from 'react';
// The renderers are bundled from source by Next; the data modules come from the
// package build so Turbopack never has to map NodeNext `.js` imports back to `.ts`.
import { avatarById, restScenes } from '@eduplay/game-templates';
import { AssetSlot } from './asset-slot';

export function GameStage({
  projection,
  assetIndex,
  reducedMotion,
}: {
  projection: Projection;
  assetIndex?: Record<string, string>;
  reducedMotion?: boolean;
}) {
  const templateId = projection.templateId;
  return (
    <div className="relative min-h-[22rem] overflow-hidden rounded-3xl bg-[var(--ink)] text-[var(--paper)] md:aspect-video md:min-h-[18rem]">
      <AssetSlot
        templateId={templateId}
        assetKey={projection.backgroundKey}
        index={assetIndex}
        fit="cover"
        className="absolute inset-0 h-full w-full"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/35" />
      <div className="relative z-10 flex h-full flex-col justify-end gap-3 p-3 md:p-5">
        {projection.fighter ? <FighterBoard projection={projection} assetIndex={assetIndex} /> : null}
        {projection.race ? <RaceBoard projection={projection} assetIndex={assetIndex} /> : null}
        {projection.boss ? <BossBoard projection={projection} assetIndex={assetIndex} /> : null}
        {projection.board && projection.board.kind !== 'boss' ? <BoardView projection={projection} assetIndex={assetIndex} /> : null}
      </div>
        {!reducedMotion && projection.fighter ? <PhaserBoard projection={projection} assetIndex={assetIndex} /> : null}
    </div>
  );
}

function FighterBoard({ projection, assetIndex }: { projection: Projection; assetIndex?: Record<string, string> }) {
  const maxHp = projection.fighter?.maxHp ?? 1;
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {projection.fighter?.sides.map((side) => (
        <div key={side.id} className="rounded-2xl bg-black/45 p-3 backdrop-blur-xs">
          <div className="flex items-center gap-3">
            <AssetSlot
              templateId={projection.templateId}
              assetKey={side.assetKey}
              index={assetIndex}
              fit="contain"
              className="h-16 w-16 shrink-0 md:h-20 md:w-20"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-lg font-semibold">{side.name}</p>
                <span className="inline-flex items-center gap-1 text-sm">
                  <AssetSlot templateId={projection.templateId} assetKey="fighter.ui.hp" index={assetIndex} fit="contain" className="h-4 w-4" />
                  {side.hp}
                </span>
              </div>
              <div className="mt-2 h-3 overflow-hidden rounded-full bg-white/25">
                <div className="h-full bg-[var(--paper)]" style={{ width: `${Math.max(0, Math.min(100, (side.hp / maxHp) * 100))}%` }} />
              </div>
              <p className="mt-1 inline-flex items-center gap-1 text-sm text-white/90">
                <AssetSlot templateId={projection.templateId} assetKey="fighter.ui.energy" index={assetIndex} fit="contain" className="h-4 w-4" />
                Năng lượng {side.energy}
                {side.comboAvailable ? ' · Combo' : ''}
              </p>
            </div>
          </div>
          <AvatarRow projection={projection} sideId={side.id} assetIndex={assetIndex} />
        </div>
      ))}
    </div>
  );
}

function RaceBoard({ projection, assetIndex }: { projection: Projection; assetIndex?: Record<string, string> }) {
  const track = projection.race?.trackLength ?? 100;
  return (
    <div className="space-y-3">
      {projection.race?.sides.map((side) => {
        const progress = Math.max(0, Math.min(100, (side.position / track) * 100));
        return (
          <div key={side.id} className="rounded-2xl bg-black/45 p-3 backdrop-blur-xs">
            <div className="mb-2 flex items-center justify-between gap-3 text-sm">
              <span className="inline-flex min-w-0 items-center gap-2 font-semibold">
                <Rider avatarId={riderId(projection, side.id)} assetIndex={assetIndex} className="h-8 w-8" />
                {side.name}
              </span>
              <span className="inline-flex items-center gap-1">
                <AssetSlot templateId={projection.templateId} assetKey="race.ui.position" index={assetIndex} fit="contain" className="h-4 w-4" />
                {side.position}/{track}
                {side.nitro > 0 ? (
                  <span className="inline-flex items-center gap-1">
                    <AssetSlot templateId={projection.templateId} assetKey="race.icon.nitro" index={assetIndex} fit="contain" className="h-5 w-5" />
                    {side.nitro}
                  </span>
                ) : null}
              </span>
            </div>
            <div className="relative h-16 rounded-full bg-white/25">
              <AssetSlot
                templateId={projection.templateId}
                assetKey="race.prop.finish"
                index={assetIndex}
                fit="contain"
                className="absolute right-1 top-1 h-14 w-8"
              />
              <div
                className="absolute top-1/2 -translate-y-1/2"
                style={{ left: `clamp(0.25rem, calc(${progress}% - 3rem), calc(100% - 7.5rem))` }}
              >
                <Rider avatarId={riderId(projection, side.id)} assetIndex={assetIndex} className="h-12 w-12" fallback={
                  <AssetSlot templateId={projection.templateId} assetKey={side.assetKey} index={assetIndex} fit="contain" className="h-12 w-24" />
                } />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function BossBoard({ projection, assetIndex }: { projection: Projection; assetIndex?: Record<string, string> }) {
  const boss = projection.boss;
  if (!boss) return null;
  const ratio = boss.maxHp ? Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100)) : 0;
  return (
    <div className="rounded-2xl bg-black/50 p-3 backdrop-blur-xs">
      <div className="flex items-center gap-3">
        <AssetSlot templateId={projection.templateId} assetKey="boss.character.boss" index={assetIndex} fit="contain" className="h-16 w-16" />
        <div className="min-w-0 flex-1">
          <div className="flex justify-between text-sm"><span className="font-semibold">Boss</span><span>{boss.hp}/{boss.maxHp}</span></div>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-white/25">
            <div className="h-full bg-[var(--vermilion)]" style={{ width: `${ratio}%` }} />
          </div>
        </div>
      </div>
      <AvatarRow projection={projection} sideId={projection.participants[0]?.sideId ?? 'team-1'} assetIndex={assetIndex} />
    </div>
  );
}

const HERO_KEY: Record<string, string> = {
  'tower-defense': 'tower.character.hero',
  'kingdom-builder': 'kingdom.character.hero',
  'escape-room': 'escape.character.hero',
  startup: 'startup.character.hero',
  'knowledge-puzzle': 'puzzle.character.hero',
  'virtual-lab': 'lab.character.hero',
  'mountain-climb': 'climb.character.hero',
  'card-arena': 'card.character.hero',
  'knowledge-soccer': 'soccer.character.hero',
  'boat-race': 'boat.character.hero',
  maze: 'maze.character.hero',
  egypt: 'egypt.character.hero',
  restaurant: 'restaurant.character.hero',
  hospital: 'hospital.character.hero',
  courtroom: 'court.character.hero',
  'memory-battle': 'memory.character.hero',
  debate: 'debate.character.hero',
  siege: 'siege.character.hero',
  territory: 'territory.character.hero',
  'tree-of-life': 'tree.character.hero',
  investor: 'investor.character.hero',
  logistics: 'logistics.character.hero',
  'safe-crack': 'safe.character.hero',
  'wisdom-tower': 'wisdom.character.hero',
  summit: 'summit.character.hero',
  'relay-story': 'relay.character.hero',
  'world-director': 'director.character.hero',
};
for (const scene of restScenes) HERO_KEY[scene.id] = `${scene.prefix}.character.hero`;

function BoardView({ projection, assetIndex }: { projection: Projection; assetIndex?: Record<string, string> }) {
  const board = projection.board;
  if (!board) return null;
  const hero = HERO_KEY[projection.templateId];
  return (
    <div className="space-y-3 rounded-2xl bg-black/50 p-3 backdrop-blur-xs">
      <div className="flex items-center gap-3">
        {hero ? <AssetSlot templateId={projection.templateId} assetKey={hero} index={assetIndex} fit="contain" className="h-16 w-16 shrink-0" /> : null}
        <div className="min-w-0 flex-1 space-y-2">
          {board.meters.map((meter) => (
            <Meter key={meter.id} label={meter.label} value={meter.value} max={meter.max} />
          ))}
        </div>
      </div>
      {board.rows.map((row) => (
        <div key={row.id}>
          <Meter label={row.name} value={row.value} max={row.max} />
          <p className="text-sm text-white/90">{row.detail}</p>
          <AvatarRow projection={projection} sideId={row.id} assetIndex={assetIndex} />
        </div>
      ))}
      {board.rows.length === 0 ? <AvatarRow projection={projection} sideId={projection.participants[0]?.sideId ?? 'team-1'} assetIndex={assetIndex} /> : null}
    </div>
  );
}

function Meter({ label, value, max }: { label: string; value: number; max: number }) {
  const ratio = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div>
      <div className="flex justify-between text-sm"><span className="font-semibold">{label}</span><span>{value}/{max}</span></div>
      <div className="mt-1 h-3 overflow-hidden rounded-full bg-white/25">
        <div className="h-full bg-[var(--paper)]" style={{ width: `${ratio}%` }} />
      </div>
    </div>
  );
}

function riderId(projection: Projection, sideId: string): string | null {
  const riders = projection.participants.filter((person) => person.sideId === sideId && !person.kicked && person.avatarId);
  return riders.length === 1 ? riders[0]?.avatarId ?? null : null;
}

function Rider({
  avatarId,
  assetIndex,
  className,
  fallback,
}: {
  avatarId: string | null;
  assetIndex?: Record<string, string>;
  className: string;
  fallback?: ReactNode;
}) {
  const avatar = avatarId ? avatarById(avatarId) : undefined;
  if (!avatar) return fallback ?? null;
  return <AssetSlot templateId={avatar.templateId} assetKey={avatar.assetKey} index={assetIndex} alt={avatar.name} fit="contain" className={className} />;
}

function AvatarRow({ projection, sideId, assetIndex }: { projection: Projection; sideId: string; assetIndex?: Record<string, string> }) {
  const people = projection.participants.filter((person) => person.sideId === sideId && !person.kicked);
  if (people.length === 0) return null;
  return (
    <ul className="mt-2 flex flex-wrap gap-2">
      {people.map((person) => (
        <li key={person.id} className="inline-flex items-center gap-1 rounded-full bg-black/35 px-2 py-1 text-xs">
          <Rider avatarId={person.avatarId} assetIndex={assetIndex} className="h-8 w-8" />
          {person.alias}
        </li>
      ))}
    </ul>
  );
}

function PhaserBoard({ projection, assetIndex }: { projection: Projection; assetIndex?: Record<string, string> }) {
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef(projection);
  const filesRef = useRef(assetIndex);
  latest.current = projection;
  filesRef.current = assetIndex;
  useEffect(() => {
    const parent = host.current;
    if (!parent) return;
    let destroyed = false;
    let game: { destroy: (removeCanvas: boolean) => void } | null = null;
    void (async () => {
      const Phaser = (await import('phaser')).default;
      if (destroyed || !parent) return;
      const currentRef = latest;
      class LiveScene extends Phaser.Scene {
        private ready = false;
        constructor() {
          super('live');
        }
        create() {
          const current = currentRef.current;
          const files = filesRef.current ?? {};
          const urls = new Map<string, string>();
          for (const side of current.fighter?.sides ?? current.race?.sides ?? []) {
            const url = files[`${current.templateId}/${side.assetKey}`];
            if (url) urls.set(side.assetKey, url);
          }
          if (urls.size === 0) return;
          for (const [key, url] of urls) this.load.image(key, url);
          this.load.once('complete', () => {
            this.ready = true;
          });
          this.load.start();
        }
        private sprites = new Map<string, { sprite: Phaser.GameObjects.Image; hp: number; x: number }>();
        update() {
          if (!this.ready) return;
          const current = currentRef.current;
          const sides = current.fighter?.sides ?? current.race?.sides ?? [];
          sides.forEach((side, index) => {
            if (!this.textures.exists(side.assetKey)) return;
            const x = current.race ? 90 + (side.position / (current.race.trackLength || 1)) * 760 : 300 + index * 360;
            const hp = side.hp;
            let entry = this.sprites.get(side.id);
            if (!entry) {
              // Sprites are created once and moved. Recreating them every frame allocated a new
              // GameObject per side per frame and made hit/move tweens impossible.
              const sprite = this.add.image(x, 96, side.assetKey);
              sprite.setDisplaySize(current.race ? 128 : 120, current.race ? 64 : 120);
              if (!current.race && index === 1) sprite.setFlipX(true);
              entry = { sprite, hp, x };
              this.sprites.set(side.id, entry);
            }
            const live = entry;
            if (live.x !== x) {
              live.x = x;
              this.tweens.add({ targets: live.sprite, x, duration: 500, ease: 'Cubic.easeOut' });
            }
            if (hp < live.hp) {
              this.tweens.add({
                targets: live.sprite,
                x: live.x + (index === 0 ? -14 : 14),
                duration: 70,
                yoyo: true,
                repeat: 3,
                onComplete: () => live.sprite.setX(live.x),
              });
              this.tweens.add({ targets: live.sprite, alpha: 0.35, duration: 90, yoyo: true, repeat: 2 });
            }
            live.hp = hp;
          });
        }
      }
      game = new Phaser.Game({
        // Phaser 4 deprecates the Canvas renderer; AUTO picks WebGL and falls back to Canvas.
        type: Phaser.AUTO,
        parent,
        width: 960,
        height: 180,
        transparent: true,
        audio: { noAudio: true },
        banner: false,
        scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
        scene: LiveScene,
      });
    })();
    return () => {
      destroyed = true;
      game?.destroy(true);
    };
  }, [projection.templateId]);
  return <div ref={host} className="pointer-events-none absolute inset-x-10 top-[18%] z-0 hidden h-40 md:block lg:top-[24%] lg:h-48" aria-hidden="true" />;
}
