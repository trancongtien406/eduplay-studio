'use client';

import { Topbar } from '@/components/chrome';
import { api } from '@/lib/api';
import { Button } from '@eduplay/ui';
import { useEffect, useState } from 'react';

interface Overview {
  templates: {
    id: string;
    name: string;
    version: string | null;
    rulesetVersion: string | null;
    hidden: boolean;
    reason: string;
  }[];
  incidents: { id: string; title: string; status: string }[];
  audits: { id: string; action: string; targetType: string; createdAt: string }[];
}

export default function PlatformPage() {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState('');
  function load() {
    void api<Overview>('/v1/platform/overview')
      .then(setData)
      .catch((err: Error) => setError(err.message));
  }
  useEffect(() => {
    load();
  }, []);
  if (!data) return <p className="p-8">{error || '…'}</p>;
  return (
    <>
      <Topbar studio />
      <main id="content" className="mx-auto max-w-4xl space-y-6 px-4 pb-16">
        <h1 className="serif text-4xl">Quản trị nền tảng</h1>
        <p className="text-sm">
          Ẩn mẫu, ghi sự cố, và xem nhật ký. Mở dữ liệu phòng chỉ khi có lý do và luôn được ghi
          audit.
        </p>
        <section className="rounded-3xl bg-white p-4">
          <h2 className="serif text-2xl">Mẫu và phiên bản runtime</h2>
          <ul className="mt-2 max-h-80 space-y-1 overflow-auto text-sm">
            {data.templates.map((template) => (
              <li key={template.id} className="flex items-center justify-between gap-2">
                <span>
                  {template.name} · {template.version}/{template.rulesetVersion}
                  {template.hidden ? ' · đã ẩn' : ''}
                </span>
                <Button
                  variant="ghost"
                  onClick={() =>
                    void api(`/v1/platform/templates/${template.id}/moderate`, {
                      method: 'POST',
                      body: JSON.stringify({
                        hidden: !template.hidden,
                        reason: template.hidden ? 'Mở lại mẫu' : 'Tạm ẩn để kiểm duyệt',
                      }),
                    }).then(load)
                  }
                >
                  {template.hidden ? 'Hiện' : 'Ẩn'}
                </Button>
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-3xl bg-white p-4">
          <h2 className="serif text-2xl">Sự cố</h2>
          <ul>
            {data.incidents.map((row) => (
              <li key={row.id}>
                {row.title} · {row.status}
              </li>
            ))}
          </ul>
          <form
            className="mt-3 flex flex-wrap gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              void api('/v1/platform/incidents', {
                method: 'POST',
                body: JSON.stringify({ title: form.get('title'), detail: form.get('detail') }),
              }).then(load);
            }}
          >
            <input
              name="title"
              required
              placeholder="Tiêu đề"
              className="rounded-xl border px-3 py-2"
            />
            <input
              name="detail"
              required
              placeholder="Mô tả"
              className="rounded-xl border px-3 py-2"
            />
            <Button type="submit">Ghi sự cố</Button>
          </form>
        </section>
        <section className="rounded-3xl bg-white p-4">
          <h2 className="serif text-2xl">Nhật ký</h2>
          <ul className="text-sm">
            {data.audits.map((row) => (
              <li key={row.id}>
                {row.action} · {row.targetType}
              </li>
            ))}
          </ul>
        </section>
        {error ? <p className="text-[var(--vermilion)]">{error}</p> : null}
      </main>
    </>
  );
}
