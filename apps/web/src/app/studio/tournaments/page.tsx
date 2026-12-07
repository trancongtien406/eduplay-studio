'use client';

import { Topbar } from '@/components/chrome';
import { api } from '@/lib/api';
import { Button } from '@eduplay/ui';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

interface ClassRow {
  id: string;
  name: string;
}
interface SetDetail {
  id: string;
  title: string;
  versions: { id: string }[];
}

export default function TournamentsPage() {
  const router = useRouter();
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [sets, setSets] = useState<{ id: string; title: string }[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    void api<ClassRow[]>('/v1/classes').then(setClasses);
    void api<{ id: string; title: string }[]>('/v1/content-sets').then(setSets);
  }, []);
  return (
    <>
      <Topbar studio />
      <main id="content" className="mx-auto max-w-3xl px-4 pb-16">
        <h1 className="serif text-4xl">Giải liên lớp</h1>
        <p className="mt-2 text-sm">
          Lịch do giáo viên tạo. Chỉ chủ phòng đã xác minh được mở trận. Kết quả xếp theo lớp.
        </p>
        <form
          className="mt-4 space-y-3 rounded-3xl bg-white p-4"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            const contentId = String(form.get('content') ?? '');
            const when = String(form.get('when') ?? '');
            void api<SetDetail>(`/v1/content-sets/${contentId}`)
              .then((detail) =>
                api<{ id: string }>('/v1/tournaments', {
                  method: 'POST',
                  body: JSON.stringify({
                    title: form.get('title'),
                    startsAt: new Date(when || Date.now()).toISOString(),
                    templateId: 'summit',
                    contentVersionId: detail.versions[0]?.id,
                    classIds: picked,
                  }),
                }),
              )
              .then((row) => router.push(`/studio/tournaments/${row.id}`))
              .catch((err: Error) => setError(err.message));
          }}
        >
          <input
            name="title"
            required
            defaultValue="Hội khỏe liên lớp"
            className="w-full rounded-xl border px-3 py-2"
          />
          <input name="when" type="datetime-local" className="w-full rounded-xl border px-3 py-2" />
          <select name="content" className="w-full rounded-xl border px-3 py-2">
            {sets.map((set) => (
              <option key={set.id} value={set.id}>
                {set.title}
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            {classes.map((room) => (
              <label
                key={room.id}
                className="flex min-h-11 items-center gap-2 rounded-xl border px-3"
              >
                <input
                  type="checkbox"
                  checked={picked.includes(room.id)}
                  onChange={(event) =>
                    setPicked((current) =>
                      event.target.checked
                        ? [...current, room.id]
                        : current.filter((id) => id !== room.id),
                    )
                  }
                />
                {room.name}
              </label>
            ))}
          </div>
          <Button type="submit">Tạo lịch</Button>
        </form>
        {error ? <p className="mt-3 text-[var(--vermilion)]">{error}</p> : null}
      </main>
    </>
  );
}
