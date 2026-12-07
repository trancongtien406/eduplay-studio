'use client';

import { Topbar } from '@/components/chrome';
import { api } from '@/lib/api';
import { Button } from '@eduplay/ui';
import { useEffect, useState } from 'react';

interface ClassRow {
  id: string;
  name: string;
  students: { displayName: string; internalCode: string }[];
}
interface SetDetail {
  id: string;
  title: string;
  versions: { id: string; version: number }[];
}

export default function ClassesPage() {
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [sets, setSets] = useState<{ id: string; title: string }[]>([]);
  const [link, setLink] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    void api<ClassRow[]>('/v1/classes')
      .then(setClasses)
      .catch((err: Error) => setError(err.message));
    void api<{ id: string; title: string }[]>('/v1/content-sets').then(setSets);
  }, []);
  return (
    <>
      <Topbar studio />
      <main id="content" className="mx-auto max-w-3xl space-y-6 px-4 pb-16">
        <h1 className="serif text-4xl">Lớp và bài tự luyện</h1>
        <p className="text-sm">
          Học sinh vào bằng mã nội bộ. Không dùng email, số điện thoại hay ngày sinh. Hết hạn thì
          link không mở lượt mới.
        </p>
        {classes.map((room) => (
          <section key={room.id} className="rounded-3xl bg-white p-4">
            <h2 className="serif text-2xl">{room.name}</h2>
            <ul className="mt-2">
              {room.students.map((student) => (
                <li key={student.internalCode}>
                  {student.displayName} · {student.internalCode}
                </li>
              ))}
            </ul>
            <form
              className="mt-3 space-y-2"
              onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                const contentId = String(form.get('content') ?? '');
                void api<SetDetail>(`/v1/content-sets/${contentId}`)
                  .then((detail) => {
                    const versionId = detail.versions[0]?.id;
                    if (!versionId) throw new Error('Hãy xuất bản bộ nội dung trước');
                    const deadline = String(form.get('deadline') ?? '');
                    return api<{ path: string }>('/v1/assignments', {
                      method: 'POST',
                      body: JSON.stringify({
                        classId: room.id,
                        contentVersionId: versionId,
                        templateId: 'knowledge-race',
                        title: `${detail.title} · ${room.name}`,
                        deadlineAt: deadline ? new Date(deadline).toISOString() : undefined,
                      }),
                    });
                  })
                  .then((created) => setLink(created.path))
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
              <label className="block text-sm">
                Hạn nộp, để trống nếu mở
                <input
                  name="deadline"
                  type="datetime-local"
                  className="mt-1 w-full rounded-xl border px-3 py-2"
                />
              </label>
              <Button type="submit">Giao bài tự luyện</Button>
            </form>
          </section>
        ))}
        {link ? (
          <p className="rounded-2xl bg-white p-4">
            Link cho học sinh:{' '}
            <a className="underline" href={link}>
              {link}
            </a>
          </p>
        ) : null}
        {error ? <p className="text-[var(--vermilion)]">{error}</p> : null}
      </main>
    </>
  );
}
