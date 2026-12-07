'use client';

import { AvatarFace } from '@/components/avatar';
import { Topbar } from '@/components/chrome';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { assetsFor } from '@eduplay/game-templates';
import { AssetSlot } from '@eduplay/game-templates/renderers';
import { useEffect, useState } from 'react';

interface Report {
  learning: {
    accuracy: number | null;
    firstTryCorrect: number;
    assessedFirst: number;
    correctionRate: number | null;
    correctedCount: number;
    retryOpportunities: number;
    completion: number | null;
    byObjective: {
      objectiveId: string;
      title: string;
      mastery: number | null;
      sampleSize: number;
    }[];
    commonlyWrong: {
      itemId: string;
      prompt: string;
      incorrectRate: number | null;
      correctLabel: string;
    }[];
    perLearner: {
      id: string;
      label: string;
      source: string;
      avatarId: string | null;
      accuracy: number | null;
      corrected: number;
    }[];
  };
  game: {
    note: string;
    templateId: string;
    standings: {
      id: string;
      name: string;
      hp: number;
      position: number;
      nitro: number;
      finishPlace: number | null;
    }[];
  };
}

export default function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { m, assets } = useI18n();
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    void params.then((value) =>
      api<Report>(`/v1/reports/${value.id}`)
        .then(setReport)
        .catch((err: Error) => setError(err.message)),
    );
  }, [params]);
  return (
    <>
      <Topbar studio />
      <main id="content" className="mx-auto grid max-w-5xl gap-6 px-4 pb-12 md:grid-cols-2">
        {error ? <p>{error}</p> : null}
        {!report ? <p>Đang tổng hợp…</p> : null}
        {report ? (
          <>
            <section className="rounded-3xl bg-white p-5">
              <h1 className="serif flex items-center gap-2 text-3xl">
                <AssetSlot
                  templateId="platform"
                  assetKey="platform.icon.library"
                  index={assets}
                  fit="contain"
                  className="h-8 w-8"
                />
                {m.learning}
              </h1>
              <dl className="mt-4 grid grid-cols-2 gap-3">
                <Stat label="Đúng lần đầu" value={pct(report.learning.accuracy)} />
                <Stat label="Sửa được sau khi sai" value={pct(report.learning.correctionRate)} />
                <Stat label="Hoàn thành" value={pct(report.learning.completion)} />
                <Stat label="Lượt sửa đúng" value={String(report.learning.correctedCount)} />
              </dl>
              <h2 className="mt-6 font-semibold">Theo mục tiêu</h2>
              <ul className="mt-2 space-y-2">
                {report.learning.byObjective.map((row) => (
                  <li key={row.objectiveId}>
                    <div className="flex justify-between text-sm">
                      <span>{row.title}</span>
                      <span>{row.sampleSize ? pct(row.mastery) : 'chưa đủ mẫu'}</span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--paper)]">
                      <div
                        className="h-2 rounded-full bg-[var(--teal)]"
                        style={{ width: `${(row.mastery ?? 0) * 100}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
              <h2 className="mt-6 font-semibold">Câu thường sai</h2>
              <ul className="mt-2 space-y-2 text-sm">
                {report.learning.commonlyWrong
                  .filter((row) => (row.incorrectRate ?? 0) > 0)
                  .map((row) => (
                    <li key={row.itemId} className="rounded-2xl bg-[var(--paper)] p-3">
                      <p>{row.prompt}</p>
                      <p>
                        Sai lần đầu {pct(row.incorrectRate)} · đáp án: {row.correctLabel}
                      </p>
                    </li>
                  ))}
              </ul>
            </section>
            <section className="rounded-3xl bg-[var(--ink)] p-5 text-[var(--paper)]">
              <AssetSlot
                templateId={report.game.templateId}
                assetKey={stageKey(report.game.templateId, 'background')}
                index={assets}
                fit="cover"
                className="mb-4 aspect-video w-full rounded-2xl"
              />
              <h2 className="serif flex items-center gap-2 text-3xl">
                <AssetSlot
                  templateId="platform"
                  assetKey="platform.icon.report"
                  index={assets}
                  fit="contain"
                  className="h-8 w-8"
                />
                {m.gameResults}
              </h2>
              <p className="mt-2 text-sm text-white/80">{report.game.note}</p>
              <table className="mt-4 w-full text-left text-sm">
                <thead>
                  <tr>
                    <th>Tên</th>
                    <th>HP</th>
                    <th>Vị trí</th>
                    <th>Nitro</th>
                  </tr>
                </thead>
                <tbody>
                  {report.game.standings.map((row, index) => (
                    <tr key={row.id} className="border-t border-white/10">
                      <td className="py-2">
                        <span className="inline-flex items-center gap-2">
                          <AssetSlot
                            templateId={report.game.templateId}
                            assetKey={stageKey(report.game.templateId, 'character')}
                            index={assets}
                            fit="contain"
                            className={
                              report.game.templateId === 'knowledge-race' ? 'h-8 w-16' : 'h-10 w-10'
                            }
                          />
                          {row.name}
                        </span>
                      </td>
                      <td>{row.hp}</td>
                      <td>{row.position}</td>
                      <td>{row.nitro}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <h3 className="mt-6 font-semibold">Từng người</h3>
              <ul className="mt-2 text-sm">
                {report.learning.perLearner.map((row) => (
                  <li key={row.id} className="flex items-center gap-2 py-1">
                    <AvatarFace avatarId={row.avatarId} assets={assets} className="h-8 w-8" />
                    {row.label} · đúng lần đầu {pct(row.accuracy)} · sửa {row.corrected}
                    {row.source === 'host' ? ' · giáo viên nhập' : ''}
                  </li>
                ))}
              </ul>
            </section>
          </>
        ) : null}
      </main>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-[var(--paper)] p-3">
      <dt className="text-xs">{label}</dt>
      <dd className="text-2xl font-semibold">{value}</dd>
    </div>
  );
}
function stageKey(templateId: string, kind: 'background' | 'character'): string {
  const entries = assetsFor(templateId).filter((entry) => entry.kind === kind);
  if (kind === 'background') {
    return entries.find((entry) => !entry.key.includes('explain'))?.key ?? entries[0]?.key ?? '';
  }
  return entries[0]?.key ?? '';
}

function pct(value: number | null): string {
  if (value == null) return '—';
  return `${Math.round(value * 100)}%`;
}
