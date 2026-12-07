'use client';

import { Topbar } from '@/components/chrome';
import { api } from '@/lib/api';
import { Button } from '@eduplay/ui';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

interface SetDetail {
  versions: { id: string }[];
}

export default function WorldsPage() {
  const router = useRouter();
  const [sets, setSets] = useState<{ id: string; title: string }[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    void api<{ id: string; title: string }[]>('/v1/content-sets').then(setSets);
  }, []);
  return (
    <>
      <Topbar studio />
      <main id="content" className="mx-auto max-w-xl px-4 pb-16">
        <h1 className="serif text-4xl">Thế giới lưu</h1>
        <p className="mt-2 text-sm">
          Mỗi buổi là một phòng mới, nhưng thanh tiến độ được giữ lại. Có thể chụp, đặt lại hoặc
          đóng.
        </p>
        <form
          className="mt-4 space-y-3 rounded-3xl bg-white p-4"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            const contentId = String(form.get('content') ?? '');
            void api<SetDetail>(`/v1/content-sets/${contentId}`)
              .then((detail) =>
                api<{ id: string }>('/v1/worlds', {
                  method: 'POST',
                  body: JSON.stringify({
                    title: form.get('title'),
                    templateId: 'tree-of-life',
                    contentVersionId: detail.versions[0]?.id,
                  }),
                }),
              )
              .then((row) => router.push(`/studio/worlds/${row.id}`))
              .catch((err: Error) => setError(err.message));
          }}
        >
          <input
            name="title"
            required
            defaultValue="Khu vườn của lớp"
            className="w-full rounded-xl border px-3 py-2"
          />
          <select name="content" className="w-full rounded-xl border px-3 py-2">
            {sets.map((set) => (
              <option key={set.id} value={set.id}>
                {set.title}
              </option>
            ))}
          </select>
          <Button type="submit">Mở thế giới</Button>
        </form>
        {error ? <p className="mt-3 text-[var(--vermilion)]">{error}</p> : null}
      </main>
    </>
  );
}
