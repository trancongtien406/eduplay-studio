'use client';

import { Topbar } from '@/components/chrome';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { AssetSlot } from '@eduplay/game-templates/renderers';
import Link from 'next/link';
import { useEffect, useState } from 'react';

interface SetRow {
  id: string;
  title: string;
  subject: string;
  itemCount: number;
  publishedVersion: number | null;
}
interface SessionRow {
  id: string;
  title: string;
  phase: string;
  mode: string;
  templateId: string;
}

export default function StudioPage() {
  const { m, assets } = useI18n();
  const [me, setMe] = useState<{ name: string; organizationName: string; role?: string } | null>(
    null,
  );
  const [sets, setSets] = useState<SetRow[]>([]);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  useEffect(() => {
    void api<{ name: string; organizationName: string; role?: string }>('/v1/auth/me')
      .then(setMe)
      .catch(() => (window.location.href = '/login'));
    void api<SetRow[]>('/v1/content-sets').then(setSets);
    void api<SessionRow[]>('/v1/sessions').then(setSessions);
  }, []);
  return (
    <>
      <Topbar studio />
      <main
        id="content"
        className="mx-auto grid max-w-6xl gap-6 px-4 pb-12 md:grid-cols-[1.4fr_0.8fr]"
      >
        <section>
          <p className="text-sm">{me ? `${me.organizationName} · ${me.name}` : '…'}</p>
          <h1 className="serif text-4xl">{m.studio}</h1>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              className="inline-flex min-h-11 items-center rounded-full bg-[var(--ink)] px-4 py-2 text-[var(--paper)]"
              href="/studio/library/new"
            >
              Tạo bộ nội dung
            </Link>
            <Link
              className="inline-flex min-h-11 items-center rounded-full border bg-white px-4 py-2"
              href="/studio/catalog"
            >
              {m.catalog}
            </Link>
            <Link
              className="inline-flex min-h-11 items-center rounded-full border bg-white px-4 py-2"
              href="/studio/classes"
            >
              Lớp và bài tự luyện
            </Link>
            <Link
              className="inline-flex min-h-11 items-center rounded-full border bg-white px-4 py-2"
              href="/studio/tournaments"
            >
              Giải đấu
            </Link>
            <Link
              className="inline-flex min-h-11 items-center rounded-full border bg-white px-4 py-2"
              href="/studio/worlds"
            >
              Thế giới lưu
            </Link>
            <Link
              className="inline-flex min-h-11 items-center rounded-full border bg-white px-4 py-2"
              href="/studio/offline"
            >
              Máy chiếu ngoại tuyến
            </Link>
            {me?.role === 'PLATFORM' ? (
              <Link
                className="inline-flex min-h-11 items-center rounded-full bg-[var(--ink)] px-4 py-2 text-white"
                href="/platform"
              >
                Nền tảng
              </Link>
            ) : null}
            {me?.role === 'ADMIN' ? (
              <Link
                className="inline-flex min-h-11 items-center rounded-full bg-[var(--teal)] px-4 py-2 text-white"
                href="/studio/admin"
              >
                Quản trị trường
              </Link>
            ) : null}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <AssetSlot
              templateId="knowledge-fighter"
              assetKey="fighter.background.arena"
              index={assets}
              fit="cover"
              className="h-24 w-full rounded-2xl md:h-32"
            />
            <AssetSlot
              templateId="knowledge-race"
              assetKey="race.background.track"
              index={assets}
              fit="cover"
              className="h-24 w-full rounded-2xl md:h-32"
            />
          </div>
          <div className="mt-6 space-y-3">
            {sets.length === 0 ? (
              <AssetSlot
                templateId="platform"
                assetKey="platform.empty.library"
                index={assets}
                fit="cover"
                className="aspect-[4/3] w-full max-w-sm rounded-3xl"
              />
            ) : null}
            {sets.map((row) => (
              <Link
                key={row.id}
                href={`/studio/library/${row.id}`}
                className="block rounded-3xl bg-white p-4"
              >
                <h2 className="serif text-2xl">{row.title}</h2>
                <p className="text-sm">
                  {row.subject} · {row.itemCount} câu ·{' '}
                  {row.publishedVersion ? `đã xuất bản v${row.publishedVersion}` : 'nháp'}
                </p>
              </Link>
            ))}
          </div>
        </section>
        <aside className="rounded-3xl bg-white p-4">
          <h2 className="serif text-2xl">Phòng gần đây</h2>
          {sessions.length === 0 ? (
            <>
              <p className="mt-2 text-sm">Chưa mở phòng.</p>
              <AssetSlot
                templateId="platform"
                assetKey="platform.empty.session"
                index={assets}
                fit="cover"
                className="mt-3 aspect-[4/3] w-full rounded-2xl"
              />
            </>
          ) : null}
          <ul className="mt-3 space-y-2">
            {sessions.map((session) => (
              <li key={session.id}>
                <Link
                  href={`/studio/sessions/${session.id}/host`}
                  className="block rounded-2xl bg-[var(--paper)] p-3"
                >
                  <span className="font-semibold">{session.title}</span>
                  <span className="block text-sm">
                    {session.phase} · {session.mode}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      </main>
    </>
  );
}
