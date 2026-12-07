'use client';

import { Topbar } from '@/components/chrome';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { Button } from '@eduplay/ui';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Suspense } from 'react';

function Wizard() {
  const params = useSearchParams();
  const content = params.get('content') ?? '';
  const { m } = useI18n();
  const [versions, setVersions] = useState<{ id: string; version: number }[]>([]);
  const [templates, setTemplates] = useState<{ id: string; name: string; summary: string }[]>([]);
  const [templateId, setTemplateId] = useState('knowledge-fighter');
  const [mode, setMode] = useState('INDIVIDUAL');
  const [error, setError] = useState('');
  useEffect(() => {
    if (!content) return;
    void api<{ versions: { id: string; version: number }[] }>(`/v1/content-sets/${content}`).then(
      (row) => setVersions(row.versions),
    );
  }, [content]);
  useEffect(() => {
    void api<{ id: string; name: string; summary: string }[]>('/v1/templates?available=true').then(
      setTemplates,
    );
  }, []);
  return (
    <>
      <Topbar studio />
      <main id="content" className="mx-auto max-w-xl px-4">
        <h1 className="serif text-4xl">Mở phòng</h1>
        <form
          className="mt-6 space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            const versionId = versions[0]?.id;
            if (!versionId) {
              setError('Hãy xuất bản bộ nội dung trước');
              return;
            }
            const title = templates.find((entry) => entry.id === templateId)?.name ?? templateId;
            void (async () => {
              const game = await api<{ id: string }>('/v1/games', {
                method: 'POST',
                body: JSON.stringify({ contentVersionId: versionId, templateId, title }),
              });
              const published = await api<{ id: string }>(`/v1/games/${game.id}/publish`, {
                method: 'POST',
              });
              const session = await api<{ sessionId: string }>('/v1/sessions', {
                method: 'POST',
                body: JSON.stringify({ gameVersionId: published.id, mode }),
              });
              window.location.href = `/studio/sessions/${session.sessionId}/host`;
            })().catch((err: Error) => setError(err.message));
          }}
        >
          <label className="block">
            Mẫu game
            <select
              className="mt-1 w-full rounded-xl border px-3 py-3"
              value={templateId}
              onChange={(event) => setTemplateId(event.target.value)}
            >
              {templates.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            Chế độ
            <select
              className="mt-1 w-full rounded-xl border px-3 py-3"
              value={mode}
              onChange={(event) => setMode(event.target.value)}
            >
              <option value="HOST_ONLY">{m.hostOnly}</option>
              <option value="INDIVIDUAL">{m.individual}</option>
              <option value="TEAM">{m.team}</option>
              <option value="HYBRID">{m.hybrid}</option>
            </select>
          </label>
          {error ? <p className="text-[var(--vermilion)]">{error}</p> : null}
          <Button type="submit">Tạo phòng</Button>
        </form>
      </main>
    </>
  );
}

export default function NewPlayPage() {
  return (
    <Suspense fallback={<p className="p-8">…</p>}>
      <Wizard />
    </Suspense>
  );
}
