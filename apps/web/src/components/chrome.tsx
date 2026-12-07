'use client';

import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { AssetSlot } from '@eduplay/game-templates/renderers';
import { Button } from '@eduplay/ui';
import Link from 'next/link';

export function Topbar({ studio = false }: { studio?: boolean }) {
  const { m, toggle, assets } = useI18n();
  return (
    <header className="flex items-center justify-between gap-4 px-4 py-4 md:px-8">
      <Link href={studio ? '/studio' : '/'} className="flex items-center gap-3">
        <AssetSlot
          templateId="platform"
          assetKey="platform.brand.mark"
          index={assets}
          fit="contain"
          className="h-10 w-10"
        />
        <span className="serif text-xl">{m.brand}</span>
      </Link>
      <nav aria-label="Chính" className="flex flex-wrap items-center gap-2 text-sm">
        {studio ? (
          <>
            <Link
              className="inline-flex items-center gap-1 rounded-full px-3 py-2 hover:bg-white"
              href="/studio/library"
            >
              <AssetSlot
                templateId="platform"
                assetKey="platform.icon.library"
                index={assets}
                fit="contain"
                className="h-6 w-6"
              />
              {m.library}
            </Link>
            <Link
              className="inline-flex items-center gap-1 rounded-full px-3 py-2 hover:bg-white"
              href="/studio/catalog"
            >
              <AssetSlot
                templateId="platform"
                assetKey="platform.icon.catalog"
                index={assets}
                fit="contain"
                className="h-6 w-6"
              />
              {m.catalog}
            </Link>
            <Button
              variant="ghost"
              onClick={() =>
                void api('/v1/auth/logout', { method: 'POST' }).then(
                  () => (window.location.href = '/'),
                )
              }
            >
              {m.logout}
            </Button>
          </>
        ) : (
          <>
            <Link className="inline-flex items-center gap-1" href="/join">
              <AssetSlot
                templateId="platform"
                assetKey="platform.icon.join"
                index={assets}
                fit="contain"
                className="h-6 w-6"
              />
              {m.join}
            </Link>
            <Link href="/login">{m.login}</Link>
          </>
        )}
        <button
          type="button"
          className="min-h-11 rounded-full border border-[var(--line)] px-3 py-2"
          aria-label={m.language}
          onClick={toggle}
        >
          {m.language}
        </button>
      </nav>
    </header>
  );
}
