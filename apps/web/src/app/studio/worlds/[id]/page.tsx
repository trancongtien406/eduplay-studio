'use client';

import { Topbar } from '@/components/chrome';
import { api } from '@/lib/api';
import { Button } from '@eduplay/ui';
import { useEffect, useState } from 'react';

interface WorldView {
  id: string;
  title: string;
  status: string;
  templateId: string;
  state: { meters?: { id: string; label?: string; value: number; max: number }[] };
}

export default function WorldPage({ params }: { params: Promise<{ id: string }> }) {
  const [id, setId] = useState('');
  const [world, setWorld] = useState<WorldView | null>(null);
  const [error, setError] = useState('');
  function load(worldId = id) {
    void api<WorldView>(`/v1/worlds/${worldId}`)
      .then(setWorld)
      .catch((err: Error) => setError(err.message));
  }
  useEffect(() => {
    void params.then((value) => setId(value.id));
  }, [params]);
  useEffect(() => {
    if (id) load(id);
  }, [id]);
  if (!world) return <p className="p-8">{error || '…'}</p>;
  const meters = world.state?.meters ?? [];
  return (
    <>
      <Topbar studio />
      <main id="content" className="mx-auto max-w-xl space-y-4 px-4 pb-16">
        <p className="text-sm">
          {world.templateId} · {world.status}
        </p>
        <h1 className="serif text-4xl">{world.title}</h1>
        <ul className="rounded-3xl bg-white p-4">
          {meters.length === 0 ? <li>Chưa có tiến độ. Buổi đầu sẽ bắt đầu từ số không.</li> : null}
          {meters.map((meter) => (
            <li key={meter.id}>
              {meter.label || meter.id}: {meter.value}/{meter.max}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() =>
              void api<{ sessionId: string }>(`/v1/worlds/${world.id}/continue`, {
                method: 'POST',
              }).then((row) => {
                window.location.href = `/studio/sessions/${row.sessionId}/host`;
              })
            }
          >
            Mở buổi tiếp
          </Button>
          <Button
            variant="ghost"
            onClick={() =>
              void api(`/v1/worlds/${world.id}/snapshot`, { method: 'POST' }).then(() => load())
            }
          >
            Chụp
          </Button>
          <Button
            variant="ghost"
            onClick={() =>
              void api(`/v1/worlds/${world.id}/reset`, { method: 'POST' }).then(() => load())
            }
          >
            Đặt lại
          </Button>
          <Button
            variant="danger"
            onClick={() =>
              void api(`/v1/worlds/${world.id}/close`, { method: 'POST' }).then(() => load())
            }
          >
            Đóng thế giới
          </Button>
        </div>
        {error ? <p className="text-[var(--vermilion)]">{error}</p> : null}
      </main>
    </>
  );
}
