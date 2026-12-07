'use client';

import { Topbar } from '@/components/chrome';
import { api } from '@/lib/api';
import { type LearningItem, learningItemSchema } from '@eduplay/contracts';
import { gradeItem } from '@eduplay/game-core';
import { Button } from '@eduplay/ui';
import { useEffect, useState } from 'react';

const PACK = 'eduplay-offline-pack';

interface Pack {
  title: string;
  items: LearningItem[];
}
interface LocalAttempt {
  itemId: string;
  status: string;
  firstTry: boolean;
}

export default function OfflinePage() {
  const [sets, setSets] = useState<{ id: string; title: string }[]>([]);
  const [pack, setPack] = useState<Pack | null>(null);
  const [index, setIndex] = useState(0);
  const [attempts, setAttempts] = useState<LocalAttempt[]>([]);
  const [note, setNote] = useState('Gói nằm trên máy này. Chấm điểm không cần mạng.');
  const [error, setError] = useState('');
  useEffect(() => {
    const saved = localStorage.getItem(PACK);
    if (saved) setPack(JSON.parse(saved) as Pack);
    void api<{ id: string; title: string }[]>('/v1/content-sets')
      .then(setSets)
      .catch(() => setNote('Đang ngoại tuyến. Dùng gói đã tải.'));
  }, []);
  const item = pack?.items[index];
  return (
    <>
      <Topbar studio />
      <main id="content" className="mx-auto max-w-xl space-y-4 px-4 pb-16">
        <h1 className="serif text-4xl">Máy chiếu ngoại tuyến</h1>
        <p className="text-sm">{note}</p>
        <form
          className="rounded-3xl bg-white p-4"
          onSubmit={(event) => {
            event.preventDefault();
            const contentId = String(new FormData(event.currentTarget).get('content') ?? '');
            void api<{ title: string; items: LearningItem[] }>(`/v1/content-sets/${contentId}`)
              .then((detail) => {
                const next = { title: detail.title, items: detail.items };
                localStorage.setItem(PACK, JSON.stringify(next));
                setPack(next);
                setIndex(0);
                setAttempts([]);
              })
              .catch((err: Error) => setError(err.message));
          }}
        >
          <select name="content" className="w-full rounded-xl border px-3 py-2">
            {sets.map((set) => (
              <option key={set.id} value={set.id}>
                {set.title}
              </option>
            ))}
          </select>
          <Button className="mt-3" type="submit">
            Tải gói về máy
          </Button>
        </form>
        {item ? (
          <section className="rounded-3xl bg-white p-4">
            <p className="text-sm">
              {pack?.title} · câu {index + 1}/{pack?.items.length} · chấm tại máy
            </p>
            <h2 className="serif mt-2 text-2xl">{item.prompt}</h2>
            <form
              className="mt-3 space-y-2"
              onSubmit={(event) => {
                event.preventDefault();
                const raw = new FormData(event.currentTarget).get('answer');
                const answer = item.type === 'TRUE_FALSE' ? raw === 'true' : raw;
                const graded = gradeItem(learningItemSchema.parse(item), answer);
                const prior = attempts.filter((row) => row.itemId === item.id);
                setAttempts([
                  ...attempts,
                  { itemId: item.id, status: graded.status, firstTry: prior.length === 0 },
                ]);
                if (graded.status !== 'incorrect' || prior.length === 1)
                  setIndex(Math.min(index + 1, (pack?.items.length ?? 1) - 1));
              }}
            >
              {item.options ? (
                item.options.map((option) => (
                  <label
                    key={option.id}
                    className="flex min-h-11 items-center gap-2 rounded-xl border px-3"
                  >
                    <input type="radio" name="answer" value={option.id} required /> {option.text}
                  </label>
                ))
              ) : (
                <input name="answer" className="w-full rounded-xl border px-3 py-2" />
              )}
              <Button type="submit">Chấm tại máy</Button>
            </form>
          </section>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="ghost"
            onClick={() => {
              const blob = new Blob([JSON.stringify({ title: pack?.title, attempts }, null, 2)], {
                type: 'application/json',
              });
              const url = URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.href = url;
              link.download = 'eduplay-offline.json';
              link.click();
            }}
          >
            Xuất kết quả
          </Button>
          <Button
            onClick={() =>
              void api('/v1/offline/sync', {
                method: 'POST',
                body: JSON.stringify({ title: pack?.title ?? 'Ngoại tuyến', attempts }),
              })
                .then(() => setNote('Đã đồng bộ khi có mạng.'))
                .catch((err: Error) => setError(err.message))
            }
          >
            Đồng bộ
          </Button>
        </div>
        {attempts.length ? <p>{attempts.length} lượt đã chấm trên máy này.</p> : null}
        {error ? <p className="text-[var(--vermilion)]">{error}</p> : null}
      </main>
    </>
  );
}
