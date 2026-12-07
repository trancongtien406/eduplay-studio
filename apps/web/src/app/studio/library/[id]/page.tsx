'use client';

import { Topbar } from '@/components/chrome';
import { api } from '@/lib/api';
import { Button } from '@eduplay/ui';
import Link from 'next/link';
import { useEffect, useState } from 'react';

interface Item {
  id: string;
  type: string;
  prompt: string;
  options: { id: string; text: string }[] | null;
  answerSpec: {
    kind: string;
    correctOptionIds?: string[];
    correct?: boolean;
    accepted?: string[];
    correctOrder?: string[];
  };
  explanation: string;
  difficulty: number;
  objectiveId: string | null;
}
interface SetDetail {
  id: string;
  title: string;
  subject: string;
  level: string;
  revision: number;
  objectives: { id: string; code: string; title: string }[];
  items: Item[];
  versions: { id: string; version: number; sourceRevision: number }[];
}

export default function EditorPage({ params }: { params: Promise<{ id: string }> }) {
  const [id, setId] = useState('');
  const [data, setData] = useState<SetDetail | null>(null);
  const [error, setError] = useState('');
  const [type, setType] = useState('MULTIPLE_CHOICE');
  const [drafts, setDrafts] = useState<DraftRow[]>([]);
  const [ai, setAi] = useState<{ enabled: boolean; message: string } | null>(null);
  const [topic, setTopic] = useState('');
  useEffect(() => {
    void params.then((value) => setId(value.id));
  }, [params]);
  function reload(setId = id) {
    if (!setId) return;
    void api<SetDetail>(`/v1/content-sets/${setId}`)
      .then(setData)
      .catch((err: Error) => setError(err.message));
  }
  useEffect(() => {
    reload();
  }, [id]);
  useEffect(() => {
    if (!id) return;
    let stop = false;
    const tick = () => {
      void api<DraftRow[]>(`/v1/content-sets/${id}/drafts`)
        .then((rows) => {
          if (!stop) setDrafts(rows);
        })
        .catch(() => undefined);
    };
    tick();
    const timer = window.setInterval(tick, 2000);
    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, [id]);
  useEffect(() => {
    void api<{ enabled: boolean; message: string }>('/v1/ai/status')
      .then(setAi)
      .catch(() =>
        setAi({
          enabled: false,
          message:
            'Chưa cấu hình AI_API_KEY. Soạn câu bằng tay, nhập CSV, hoặc tải PDF, DOCX, PPTX.',
        }),
      );
  }, []);
  if (!data) return <p className="p-8">{error || '…'}</p>;
  const latest = data.versions[0];
  const dirty = !latest || latest.sourceRevision !== data.revision;
  return (
    <>
      <Topbar studio />
      <main id="content" className="mx-auto max-w-3xl space-y-6 px-4 pb-16">
        <header>
          <p className="text-sm">
            {data.subject} · {data.level}
          </p>
          <h1 className="serif text-4xl">{data.title}</h1>
          <p className="text-sm">
            {latest ? `Bản xuất bản v${latest.version}` : 'Chưa xuất bản'}
            {dirty ? ' · bản nháp có thay đổi' : ''}
          </p>
        </header>
        <section className="rounded-3xl bg-white p-4">
          <h2 className="serif text-2xl">Mục tiêu</h2>
          <ul className="mt-2">
            {data.objectives.map((objective) => (
              <li key={objective.id}>
                {objective.code} — {objective.title}
              </li>
            ))}
          </ul>
          <form
            className="mt-3 flex flex-wrap gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              void api(`/v1/content-sets/${data.id}/objectives`, {
                method: 'POST',
                body: JSON.stringify({ code: form.get('code'), title: form.get('title') }),
              }).then(() => reload());
              event.currentTarget.reset();
            }}
          >
            <input name="code" required placeholder="mã" className="rounded-xl border px-3 py-2" />
            <input
              name="title"
              required
              placeholder="tên mục tiêu"
              className="rounded-xl border px-3 py-2"
            />
            <Button type="submit">Thêm mục tiêu</Button>
          </form>
        </section>
        <section className="space-y-3">
          {data.items.map((item, index) => (
            <article key={item.id} className="rounded-3xl bg-white p-4">
              <p className="text-sm">
                {index + 1}. {item.type} · độ khó {item.difficulty}
              </p>
              <p className="text-lg">{item.prompt}</p>
            </article>
          ))}
        </section>
        <section className="rounded-3xl bg-white p-4">
          <h2 className="serif text-2xl">Thêm câu</h2>
          <label className="mt-2 block text-sm">
            Loại
            <select
              className="mt-1 w-full rounded-xl border px-3 py-2"
              value={type}
              onChange={(event) => setType(event.target.value)}
            >
              <option value="MULTIPLE_CHOICE">Trắc nghiệm</option>
              <option value="TRUE_FALSE">Đúng / sai</option>
              <option value="SHORT_ANSWER">Trả lời ngắn</option>
              <option value="ORDERING">Sắp xếp</option>
              <option value="MATCHING">Ghép cặp</option>
              <option value="HOTSPOT">Chọn vùng ảnh</option>
              <option value="ESSAY">Tự luận</option>
              <option value="VARIABLE">Câu có biến</option>
            </select>
          </label>
          <form
            className="mt-3 space-y-2"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              try {
                const body = buildItem(type, form, data.objectives);
                void api(`/v1/content-sets/${data.id}/items`, {
                  method: 'POST',
                  body: JSON.stringify(body),
                })
                  .then(() => {
                    reload();
                    event.currentTarget.reset();
                  })
                  .catch((err: Error) => setError(err.message));
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Lỗi');
              }
            }}
          >
            <textarea
              name="prompt"
              required
              placeholder="Đề bài"
              className="w-full rounded-xl border px-3 py-2"
            />
            {type === 'MULTIPLE_CHOICE' || type === 'ORDERING' ? (
              <textarea
                name="options"
                required
                placeholder="Mỗi lựa chọn một dòng. Với sắp xếp, dòng trên là thứ đúng."
                className="w-full rounded-xl border px-3 py-2"
              />
            ) : null}
            {type === 'MULTIPLE_CHOICE' ? (
              <input
                name="correct"
                required
                placeholder="Đáp án đúng (đúng chữ lựa chọn)"
                className="w-full rounded-xl border px-3 py-2"
              />
            ) : null}
            {type === 'TRUE_FALSE' ? (
              <select name="correct" className="w-full rounded-xl border px-3 py-2">
                <option value="true">Đúng</option>
                <option value="false">Sai</option>
              </select>
            ) : null}
            {type === 'SHORT_ANSWER' ? (
              <input
                name="accepted"
                required
                placeholder="Đáp án chấp nhận, cách nhau bởi |"
                className="w-full rounded-xl border px-3 py-2"
              />
            ) : null}
            {type === 'MATCHING' ? (
              <textarea
                name="pairs"
                required
                placeholder={'Mỗi dòng: vế trái | vế phải'}
                className="w-full rounded-xl border px-3 py-2"
              />
            ) : null}
            {type === 'HOTSPOT' ? (
              <textarea
                name="regions"
                required
                placeholder={
                  'Mỗi dòng: nhãn | x | y | rộng | cao. Dòng có * ở đầu là vùng đúng. Số từ 0 đến 1.'
                }
                className="w-full rounded-xl border px-3 py-2"
              />
            ) : null}
            {type === 'ESSAY' ? (
              <textarea
                name="rubric"
                required
                placeholder={'Mỗi dòng: tiêu chí | điểm tối đa'}
                className="w-full rounded-xl border px-3 py-2"
              />
            ) : null}
            {type === 'VARIABLE' ? (
              <input
                name="formula"
                required
                placeholder="Biến a=1..9, biểu thức a*2, sai số 0"
                className="w-full rounded-xl border px-3 py-2"
              />
            ) : null}
            <input
              name="explanation"
              placeholder="Giải thích"
              className="w-full rounded-xl border px-3 py-2"
            />
            <select name="objectiveId" className="w-full rounded-xl border px-3 py-2">
              <option value="">Chưa gán mục tiêu</option>
              {data.objectives.map((objective) => (
                <option key={objective.id} value={objective.id}>
                  {objective.title}
                </option>
              ))}
            </select>
            <input
              name="difficulty"
              type="number"
              min={1}
              max={5}
              defaultValue={1}
              className="w-24 rounded-xl border px-3 py-2"
            />
            <Button type="submit">Thêm câu</Button>
          </form>
        </section>
        <section className="rounded-3xl bg-white p-4" id="import-review">
          <h2 className="serif text-2xl">Nhập PDF, DOCX, PPTX</h2>
          <p className="text-sm">
            Worker đọc tệp thành bản nháp. Câu chỉ vào bộ nội dung sau khi bạn sửa và bấm Đưa vào
            bản nháp. Xuất bản vẫn là một bước riêng.
          </p>
          <input
            className="mt-3 block"
            type="file"
            accept=".pdf,.docx,.pptx,application/pdf"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (!file) return;
              void file
                .arrayBuffer()
                .then((buffer) =>
                  api(`/v1/content-sets/${data.id}/imports`, {
                    method: 'POST',
                    body: JSON.stringify({ filename: file.name, dataBase64: toBase64(buffer) }),
                  }),
                )
                .catch((err: Error) => setError(err.message));
            }}
          />
          <h3 className="serif mt-6 text-xl">Soạn với AI</h3>
          {ai?.enabled ? (
            <form
              className="mt-2 flex flex-wrap gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                void api(`/v1/content-sets/${data.id}/generate`, {
                  method: 'POST',
                  body: JSON.stringify({ topic, count: 4 }),
                }).catch((err: Error) => setError(err.message));
              }}
            >
              <input
                value={topic}
                onChange={(event) => setTopic(event.target.value)}
                required
                minLength={3}
                placeholder="Chủ đề"
                className="rounded-xl border px-3 py-2"
              />
              <Button type="submit">Nhờ AI soạn</Button>
            </form>
          ) : (
            <p className="mt-2 text-sm">{ai?.message || 'Đang kiểm tra cấu hình AI…'}</p>
          )}
          <div className="mt-4 space-y-4">
            {drafts.map((draft) => (
              <DraftCard
                key={draft.id}
                draft={draft}
                contentId={data.id}
                onDone={() => reload()}
                onError={setError}
              />
            ))}
          </div>
        </section>
        <section className="rounded-3xl bg-white p-4">
          <h2 className="serif text-2xl">Nhập CSV</h2>
          <p className="text-sm">
            Cột: type, prompt, options, answer, explanation, objective, difficulty, time_limit.{' '}
            <a className="underline" href="/mau-cau-hoi.csv">
              Tải file mẫu
            </a>
          </p>
          <form
            className="mt-2 space-y-2"
            onSubmit={(event) => {
              event.preventDefault();
              const csv = String(new FormData(event.currentTarget).get('csv') ?? '');
              void api(`/v1/content-sets/${data.id}/import`, {
                method: 'POST',
                body: JSON.stringify({ csv }),
              })
                .then(() => reload())
                .catch((err: Error) => setError(err.message));
            }}
          >
            <textarea
              name="csv"
              className="h-32 w-full rounded-xl border px-3 py-2 font-mono text-sm"
            />
            <Button type="submit">Nhập</Button>
          </form>
        </section>
        {error ? <p className="text-[var(--vermilion)]">{error}</p> : null}
        <div className="flex flex-wrap gap-3">
          <Button
            onClick={() =>
              void api(`/v1/content-sets/${data.id}/publish`, { method: 'POST' })
                .then(() => reload())
                .catch((err: Error) => setError(err.message))
            }
          >
            Xuất bản phiên bản
          </Button>
          {latest ? (
            <Link
              className="inline-flex min-h-11 items-center rounded-full bg-[var(--teal)] px-4 text-white"
              href={`/studio/play/new?content=${data.id}`}
            >
              Mở phòng chơi
            </Link>
          ) : null}
        </div>
      </main>
    </>
  );
}

interface DraftProposal {
  type: string;
  prompt: string;
  options?: string[];
  answer: string;
  explanation: string;
  difficulty: number;
}

interface DraftRow {
  id: string;
  source: string;
  status: string;
  title: string;
  note: string;
  error: string;
  proposals: DraftProposal[];
}

function DraftCard({
  draft,
  contentId,
  onDone,
  onError,
}: { draft: DraftRow; contentId: string; onDone: () => void; onError: (message: string) => void }) {
  const signature = JSON.stringify(draft.proposals ?? []);
  const [proposals, setProposals] = useState<DraftProposal[]>(
    Array.isArray(draft.proposals) ? draft.proposals : [],
  );
  useEffect(() => {
    setProposals(Array.isArray(draft.proposals) ? draft.proposals : []);
  }, [draft.id, draft.status, signature]);
  const status =
    draft.status === 'QUEUED'
      ? 'Đang đọc'
      : draft.status === 'REVIEW'
        ? 'Chờ duyệt'
        : draft.status === 'ACCEPTED'
          ? 'Đã đưa vào bản nháp'
          : draft.status === 'FAILED'
            ? 'Lỗi'
            : draft.status;
  return (
    <article className="rounded-2xl border border-dashed p-3">
      <p className="text-sm">
        {draft.source === 'ai' ? 'AI' : 'Tệp'} · {draft.title} · {status}
      </p>
      {draft.error ? <p className="text-sm text-[var(--vermilion)]">{draft.error}</p> : null}
      {draft.status === 'REVIEW'
        ? proposals.map((item, index) => (
            <div key={`${draft.id}-${index}`} className="mt-3 space-y-2">
              <p className="text-sm">{item.type}</p>
              <textarea
                className="w-full rounded-xl border px-3 py-2"
                value={item.prompt}
                onChange={(event) => patch(index, { prompt: event.target.value })}
              />
              {item.type === 'MULTIPLE_CHOICE' || item.type === 'ORDERING' ? (
                <textarea
                  className="w-full rounded-xl border px-3 py-2"
                  value={(item.options ?? []).join('\n')}
                  onChange={(event) =>
                    patch(index, {
                      options: event.target.value
                        .split('\n')
                        .map((line) => line.trim())
                        .filter(Boolean),
                    })
                  }
                />
              ) : null}
              <input
                className="w-full rounded-xl border px-3 py-2"
                value={item.answer}
                onChange={(event) => patch(index, { answer: event.target.value })}
              />
              <input
                className="w-full rounded-xl border px-3 py-2"
                value={item.explanation}
                onChange={(event) => patch(index, { explanation: event.target.value })}
              />
            </div>
          ))
        : null}
      {draft.status === 'REVIEW' ? (
        <Button
          className="mt-3"
          onClick={() => {
            void api(`/v1/content-sets/${contentId}/drafts/${draft.id}/accept`, {
              method: 'POST',
              body: JSON.stringify({ proposals }),
            })
              .then(() => onDone())
              .catch((err: Error) => onError(err.message));
          }}
        >
          Đưa vào bản nháp
        </Button>
      ) : null}
    </article>
  );

  function patch(index: number, change: Partial<DraftProposal>) {
    setProposals((current) =>
      current.map((item, itemIndex) => (itemIndex === index ? { ...item, ...change } : item)),
    );
  }
}

function toBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  return btoa(binary);
}

function buildItem(type: string, form: FormData, objectives: { id: string }[]) {
  const prompt = String(form.get('prompt') ?? '');
  const explanation = String(form.get('explanation') ?? '');
  const difficulty = Number(form.get('difficulty') ?? 1);
  const objectiveId = String(form.get('objectiveId') ?? '') || null;
  if (objectiveId && !objectives.some((objective) => objective.id === objectiveId))
    throw new Error('Mục tiêu không hợp lệ');
  if (type === 'TRUE_FALSE') {
    return {
      type,
      prompt,
      options: null,
      explanation,
      difficulty,
      objectiveId,
      answerSpec: { kind: 'TRUE_FALSE', correct: form.get('correct') === 'true' },
    };
  }
  if (type === 'SHORT_ANSWER') {
    const accepted = String(form.get('accepted') ?? '')
      .split('|')
      .map((part) => part.trim())
      .filter(Boolean);
    return {
      type,
      prompt,
      options: null,
      explanation,
      difficulty,
      objectiveId,
      answerSpec: { kind: 'SHORT_ANSWER', accepted },
    };
  }
  if (type === 'ESSAY') {
    const rubric = String(form.get('rubric') ?? '')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line, index) => {
        const [label, points] = line.split('|').map((part) => part.trim());
        return {
          id: `r${index + 1}`,
          label: label || `Tiêu chí ${index + 1}`,
          points: Number(points) || 1,
        };
      });
    return {
      type,
      prompt,
      options: null,
      explanation,
      difficulty,
      objectiveId,
      answerSpec: { kind: 'ESSAY', rubric },
    };
  }
  if (type === 'VARIABLE') {
    const raw = String(form.get('formula') ?? '');
    const [range, expression, tolerance] = raw.split(',').map((part) => part.trim());
    const match = /^([a-z][a-z0-9]*)=(-?\d+)\.\.(-?\d+)$/.exec(range ?? '');
    if (!match || !expression) throw new Error('Công thức dạng a=1..9, a*2, 0');
    return {
      type,
      prompt,
      options: null,
      explanation,
      difficulty,
      objectiveId,
      answerSpec: {
        kind: 'VARIABLE',
        variables: [{ name: match[1], min: Number(match[2]), max: Number(match[3]) }],
        expression,
        tolerance: Number(tolerance) || 0,
      },
    };
  }
  if (type === 'MATCHING') {
    const rows = String(form.get('pairs') ?? '')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    const pairs = rows.map((line, index) => {
      const [left, right] = line.split('|').map((part) => part.trim());
      return { left: `l${index + 1}`, right: `r${index + 1}`, leftText: left, rightText: right };
    });
    const options = [
      ...pairs.map((pair) => ({
        id: pair.left,
        text: pair.leftText || pair.left,
        group: 'left' as const,
      })),
      ...pairs.map((pair) => ({
        id: pair.right,
        text: pair.rightText || pair.right,
        group: 'right' as const,
      })),
    ];
    return {
      type,
      prompt,
      options,
      explanation,
      difficulty,
      objectiveId,
      answerSpec: {
        kind: 'MATCHING',
        pairs: pairs.map((pair) => ({ left: pair.left, right: pair.right })),
      },
    };
  }
  if (type === 'HOTSPOT') {
    const rows = String(form.get('regions') ?? '')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    const regions = rows.map((line, index) => {
      const correct = line.startsWith('*');
      const parts = line
        .replace(/^\*/, '')
        .split('|')
        .map((part) => part.trim());
      return {
        id: `h${index + 1}`,
        label: parts[0] || `Vùng ${index + 1}`,
        x: Number(parts[1]),
        y: Number(parts[2]),
        w: Number(parts[3]),
        h: Number(parts[4]),
        correct,
      };
    });
    return {
      type,
      prompt,
      options: regions.map((region) => ({ id: region.id, text: region.label })),
      explanation,
      difficulty,
      objectiveId,
      answerSpec: {
        kind: 'HOTSPOT',
        regions: regions.map((region) => ({
          id: region.id,
          x: region.x,
          y: region.y,
          w: region.w,
          h: region.h,
        })),
        correctIds: regions.filter((region) => region.correct).map((region) => region.id),
      },
    };
  }
  const lines = String(form.get('options') ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const options = lines.map((text, index) => ({ id: `o${index + 1}`, text }));
  if (type === 'ORDERING') {
    return {
      type,
      prompt,
      options,
      explanation,
      difficulty,
      objectiveId,
      answerSpec: { kind: 'ORDERING', correctOrder: options.map((option) => option.id) },
    };
  }
  const correctText = String(form.get('correct') ?? '')
    .trim()
    .toLowerCase();
  const match = options.find((option) => option.text.toLowerCase() === correctText);
  if (!match) throw new Error('Đáp án đúng phải trùng một lựa chọn');
  return {
    type,
    prompt,
    options,
    explanation,
    difficulty,
    objectiveId,
    answerSpec: { kind: 'MULTIPLE_CHOICE', correctOptionIds: [match.id] },
  };
}
