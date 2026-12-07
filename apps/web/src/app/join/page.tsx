'use client';

import { Topbar } from '@/components/chrome';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import type { AvatarChoice } from '@eduplay/game-templates';
import { AssetSlot } from '@eduplay/game-templates/renderers';
import { Button } from '@eduplay/ui';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';

function JoinForm() {
  const params = useSearchParams();
  const { m, assets } = useI18n();
  const [error, setError] = useState('');
  const [code, setCode] = useState(params.get('code') ?? '');
  const [alias, setAlias] = useState('');
  const [avatars, setAvatars] = useState<AvatarChoice[]>([]);
  const [picked, setPicked] = useState('');

  useEffect(() => {
    if (code.trim().length < 4) return;
    let stop = false;
    const load = () => {
      void api<{ avatars: AvatarChoice[] }>(
        `/v1/sessions/avatars?code=${encodeURIComponent(code.trim())}`,
      )
        .then((row) => {
          if (stop) return;
          setAvatars(row.avatars);
          setPicked((current) =>
            current && row.avatars.some((avatar) => avatar.id === current && avatar.selectable)
              ? current
              : (row.avatars.find((avatar) => avatar.selectable)?.id ?? ''),
          );
        })
        .catch(() => {
          if (!stop) setAvatars([]);
        });
    };
    load();
    const timer = window.setInterval(load, 3000);
    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, [code]);

  return (
    <>
      <Topbar />
      <main id="content" className="mx-auto max-w-3xl px-4 pb-10">
        <AssetSlot
          templateId="platform"
          assetKey="platform.icon.join"
          index={assets}
          fit="contain"
          className="h-20 w-20"
        />
        <h1 className="serif mt-3 text-4xl">{m.join}</h1>
        <p className="mt-2">Không cần email. Chọn bí danh và một gương mặt.</p>
        <form
          className="mt-6 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!picked) {
              setError('Hãy chọn một avatar');
              return;
            }
            void api<{ token: string; sessionId: string }>('/v1/sessions/join', {
              method: 'POST',
              body: JSON.stringify({ code, alias, avatarId: picked }),
            })
              .then((row) => {
                sessionStorage.setItem(`eduplay-token-${row.sessionId}`, row.token);
                window.location.href = `/play/${row.sessionId}`;
              })
              .catch((err: Error) => setError(err.message));
          }}
        >
          <label className="block">
            Mã phòng
            <input
              name="code"
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              required
              className="mt-1 w-full rounded-xl border px-3 py-3 text-2xl uppercase"
            />
          </label>
          <label className="block">
            Bí danh
            <input
              name="alias"
              value={alias}
              onChange={(event) => setAlias(event.target.value)}
              required
              minLength={2}
              maxLength={20}
              className="mt-1 w-full rounded-xl border px-3 py-3 text-lg"
            />
          </label>
          <fieldset>
            <legend className="text-sm font-semibold">Avatar</legend>
            <div
              role="radiogroup"
              aria-label="Chọn avatar"
              className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-6"
            >
              {avatars.map((avatar, index) => (
                <button
                  key={avatar.id}
                  type="button"
                  role="radio"
                  aria-checked={picked === avatar.id}
                  aria-label={avatar.name}
                  disabled={!avatar.selectable}
                  className={`flex min-h-16 flex-col items-center justify-center rounded-2xl border p-1 ${picked === avatar.id ? 'border-[var(--ink)] bg-white' : 'border-transparent bg-white/70'} ${avatar.taken && !avatar.selectable ? 'opacity-35' : ''}`}
                  onClick={() => setPicked(avatar.id)}
                  onKeyDown={(event) => {
                    if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(event.key))
                      return;
                    event.preventDefault();
                    const step = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1;
                    const selectable = avatars.filter((item) => item.selectable);
                    const at = Math.max(
                      0,
                      selectable.findIndex((item) => item.id === picked),
                    );
                    const next = selectable[(at + step + selectable.length) % selectable.length];
                    if (next) setPicked(next.id);
                    void index;
                  }}
                >
                  <AssetSlot
                    templateId={avatar.templateId}
                    assetKey={avatar.assetKey}
                    index={assets}
                    alt={avatar.name}
                    fit="contain"
                    className="h-14 w-14"
                  />
                </button>
              ))}
            </div>
          </fieldset>
          {error ? (
            <p role="alert" className="text-[#7a2618]">
              {error}
            </p>
          ) : null}
          <Button type="submit" className="w-full">
            {m.join}
          </Button>
        </form>
      </main>
    </>
  );
}

export default function JoinPage() {
  return (
    <Suspense fallback={<p className="p-8">…</p>}>
      <JoinForm />
    </Suspense>
  );
}
