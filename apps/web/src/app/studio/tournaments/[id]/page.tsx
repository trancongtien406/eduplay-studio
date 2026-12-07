'use client';

import { Topbar } from '@/components/chrome';
import { api } from '@/lib/api';
import { Button } from '@eduplay/ui';
import { useEffect, useState } from 'react';

interface Bracket {
  title: string;
  startsAt: string;
  status: string;
  hostName: string;
  verifiedHost: boolean;
  entries: {
    id: string;
    className: string;
    score: number | null;
    slot: number;
    sessionId: string | null;
  }[];
}

export default function TournamentPage({ params }: { params: Promise<{ id: string }> }) {
  const [id, setId] = useState('');
  const [data, setData] = useState<Bracket | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    void params.then((value) => setId(value.id));
  }, [params]);
  useEffect(() => {
    if (!id) return;
    void api<Bracket>(`/v1/tournaments/${id}`)
      .then(setData)
      .catch((err: Error) => setError(err.message));
  }, [id]);
  if (!data) return <p className="p-8">{error || '…'}</p>;
  return (
    <>
      <Topbar studio />
      <main id="content" className="mx-auto max-w-3xl px-4 pb-16">
        <p className="text-sm">
          {new Date(data.startsAt).toLocaleString('vi')} · {data.status}
        </p>
        <h1 className="serif text-4xl">{data.title}</h1>
        <p className="mt-2">
          {data.verifiedHost
            ? `Chủ phòng đã xác minh: ${data.hostName}`
            : 'Bạn không phải chủ phòng của giải này.'}
        </p>
        <ol className="mt-6 space-y-3">
          {data.entries.map((entry) => (
            <li
              key={entry.id}
              className="flex items-center justify-between rounded-3xl bg-white px-4 py-3"
            >
              <span>
                <span className="text-sm text-[var(--ink)]/60">Nhánh {entry.slot}</span>
                <br />
                {entry.className}
              </span>
              {data.verifiedHost && entry.score == null && !entry.sessionId ? (
                <Button
                  onClick={() =>
                    void api<{ sessionId: string }>(
                      `/v1/tournaments/${id}/entries/${entry.id}/start`,
                      { method: 'POST' },
                    )
                      .then((row) => {
                        window.location.href = `/studio/sessions/${row.sessionId}/host`;
                      })
                      .catch((err: Error) => setError(err.message))
                  }
                >
                  Mở trận
                </Button>
              ) : (
                <strong>{entry.score == null ? 'Chưa đấu' : `${entry.score} điểm`}</strong>
              )}
            </li>
          ))}
        </ol>
      </main>
    </>
  );
}
