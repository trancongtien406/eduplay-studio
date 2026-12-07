'use client';

import { Topbar } from '@/components/chrome';
import { useI18n } from '@/lib/i18n';
import { AssetSlot } from '@eduplay/game-templates/renderers';
import Link from 'next/link';

export default function HomePage() {
  const { m, assets } = useI18n();
  return (
    <>
      <Topbar />
      <main
        id="content"
        className="mx-auto grid max-w-6xl gap-8 px-4 pb-16 md:grid-cols-[1.2fr_0.8fr] md:px-8"
      >
        <section>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--vermilion)]">
            Web · Giáo viên dẫn nhịp
          </p>
          <h1 className="serif mt-3 text-5xl leading-tight md:text-6xl">{m.tagline}</h1>
          <p className="mt-4 max-w-xl text-lg">
            Một bộ câu hỏi dùng được cho hai cách chơi khác nhau. Điểm học tập không bị trộn với HP
            hay thứ hạng đua.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              className="rounded-full bg-[var(--ink)] px-5 py-3 text-[var(--paper)]"
              href="/signup"
            >
              {m.signup}
            </Link>
            <Link
              className="rounded-full border border-[var(--line)] bg-white px-5 py-3"
              href="/join"
            >
              {m.join}
            </Link>
          </div>
        </section>
        <AssetSlot
          templateId="platform"
          assetKey="platform.brand.hero"
          index={assets}
          fit="cover"
          className="aspect-video w-full rounded-3xl"
        />
        <section className="grid gap-4 md:col-span-2 md:grid-cols-3">
          {[
            [
              'Một nội dung, nhiều game',
              'Ngân hàng câu hỏi đứng riêng. Đấu võ và đua xe đọc cùng một bản đã xuất bản.',
            ],
            [
              'Gameplay thật',
              'Đấu võ chọn đòn hoặc khiên sau câu đúng. Đua xe tích nitro ở bài khó, vị trí do server tính.',
            ],
            [
              'Máy chiếu vẫn chơi được',
              'Không có điện thoại học sinh vẫn mở phòng host-only. Giáo viên chấm miệng.',
            ],
          ].map(([title, body]) => (
            <article key={title} className="rounded-3xl bg-white p-5">
              <h2 className="serif text-2xl">{title}</h2>
              <p className="mt-2">{body}</p>
            </article>
          ))}
        </section>
      </main>
    </>
  );
}
