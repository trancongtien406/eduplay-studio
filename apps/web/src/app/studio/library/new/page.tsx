'use client';

import { Topbar } from '@/components/chrome';
import { api } from '@/lib/api';
import { Button } from '@eduplay/ui';
import { useState } from 'react';

export default function NewContentPage() {
  const [error, setError] = useState('');
  return (
    <>
      <Topbar studio />
      <main id="content" className="mx-auto max-w-xl px-4">
        <h1 className="serif text-4xl">Bộ nội dung mới</h1>
        <form
          className="mt-6 space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            void api<{ id: string }>('/v1/content-sets', {
              method: 'POST',
              body: JSON.stringify({
                title: data.get('title'),
                subject: data.get('subject'),
                level: data.get('level'),
                language: 'vi',
              }),
            })
              .then((row) => (window.location.href = `/studio/library/${row.id}`))
              .catch((err: Error) => setError(err.message));
          }}
        >
          <label className="block">
            Tên
            <input name="title" required className="mt-1 w-full rounded-xl border px-3 py-3" />
          </label>
          <label className="block">
            Môn
            <input name="subject" required className="mt-1 w-full rounded-xl border px-3 py-3" />
          </label>
          <label className="block">
            Cấp học
            <input
              name="level"
              required
              className="mt-1 w-full rounded-xl border px-3 py-3"
              placeholder="Tiểu học"
            />
          </label>
          {error ? <p className="text-[var(--vermilion)]">{error}</p> : null}
          <Button type="submit">Tạo</Button>
        </form>
      </main>
    </>
  );
}
