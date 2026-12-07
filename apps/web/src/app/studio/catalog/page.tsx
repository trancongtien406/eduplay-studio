'use client';

import { Topbar } from '@/components/chrome';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { AssetSlot } from '@eduplay/game-templates/renderers';
import { useEffect, useState } from 'react';

interface TemplateCard {
  id: string;
  name: string;
  summary: string;
  available: boolean;
  supportedModes: string[];
  assetManifest?: { key: string; kind: string }[];
}

export default function CatalogPage() {
  const { assets } = useI18n();
  const [rows, setRows] = useState<TemplateCard[]>([]);
  useEffect(() => {
    void api<TemplateCard[]>('/v1/templates').then(setRows);
  }, []);
  return (
    <>
      <Topbar studio />
      <main id="content" className="mx-auto max-w-5xl px-4 pb-12">
        <h1 className="serif text-4xl">
          64 mẫu, {rows.filter((row) => row.available).length || '…'} luật đang chơi được
        </h1>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {rows.map((row) => (
            <article key={row.id} className="rounded-3xl bg-white p-4">
              {row.available ? (
                <AssetSlot
                  templateId={row.id}
                  assetKey={
                    row.assetManifest?.find(
                      (asset) => asset.kind === 'background' && !asset.key.includes('explain'),
                    )?.key ?? 'platform.brand.hero'
                  }
                  index={assets}
                  fit="cover"
                  className="mb-3 aspect-video w-full rounded-2xl"
                />
              ) : null}
              <h2 className="serif text-2xl">{row.name}</h2>
              <p className="mt-1 text-sm">{row.summary}</p>
              <p className="mt-2 text-sm font-semibold">
                {row.available ? 'Chơi được' : 'Sắp có'} · {row.supportedModes.join(', ')}
              </p>
            </article>
          ))}
        </div>
      </main>
    </>
  );
}
