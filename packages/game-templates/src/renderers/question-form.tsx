'use client';

import type { PublicQuestion } from '@eduplay/game-core';

export function QuestionForm({
  question,
  mode,
  value,
  onChange,
  disabled,
}: {
  question: PublicQuestion;
  mode: 'answer' | 'readonly';
  value: unknown;
  onChange?: (value: unknown) => void;
  disabled?: boolean;
}) {
  const locked = mode === 'readonly' || disabled;
  if (question.input === 'boolean') {
    return (
      <div className="grid grid-cols-2 gap-3">
        {[
          { label: 'Đúng', current: true },
          { label: 'Sai', current: false },
        ].map((choice) => (
          <button
            key={choice.label}
            type="button"
            disabled={locked}
            className={choiceClass(value === choice.current)}
            aria-pressed={value === choice.current}
            onClick={() => onChange?.(choice.current)}
          >
            {choice.label}
          </button>
        ))}
      </div>
    );
  }
  if (question.input === 'text') {
    return (
      <label className="block text-sm font-medium">
        Câu trả lời
        <input
          className="mt-2 w-full rounded-xl border border-[var(--line)] bg-white px-4 py-3 text-lg"
          value={typeof value === 'string' ? value : ''}
          disabled={locked}
          onChange={(event) => onChange?.(event.target.value)}
        />
      </label>
    );
  }
  if (question.input === 'order') {
    const order = Array.isArray(value)
      ? (value as string[])
      : (question.options?.map((option) => option.id) ?? []);
    const move = (index: number, direction: -1 | 1) => {
      const next = [...order];
      const target = index + direction;
      if (target < 0 || target >= next.length) return;
      const current = next[index];
      next[index] = next[target] as string;
      next[target] = current as string;
      onChange?.(next);
    };
    return (
      <ol className="space-y-2">
        {order.map((id, index) => {
          const text = question.options?.find((option) => option.id === id)?.text ?? id;
          return (
            <li
              key={id}
              className="flex items-center gap-2 rounded-xl bg-white px-3 py-2"
              tabIndex={locked ? undefined : 0}
              aria-keyshortcuts={locked ? undefined : 'ArrowUp ArrowDown'}
              onKeyDown={(event) => {
                if (locked) return;
                if (event.key === 'ArrowUp') {
                  event.preventDefault();
                  move(index, -1);
                }
                if (event.key === 'ArrowDown') {
                  event.preventDefault();
                  move(index, 1);
                }
              }}
            >
              <span className="w-6 font-semibold">{index + 1}</span>
              <span className="flex-1">{text}</span>
              {mode === 'answer' ? (
                <span className="flex gap-1">
                  <button
                    type="button"
                    className="min-h-11 min-w-11 rounded-lg border px-3"
                    aria-label={`Đưa lên: ${text}`}
                    disabled={locked}
                    onClick={() => move(index, -1)}
                  >
                    Lên
                  </button>
                  <button
                    type="button"
                    className="min-h-11 min-w-11 rounded-lg border px-3"
                    aria-label={`Đưa xuống: ${text}`}
                    disabled={locked}
                    onClick={() => move(index, 1)}
                  >
                    Xuống
                  </button>
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
    );
  }
  if (question.input === 'essay' || question.input === 'variable') {
    return (
      <label className="block text-sm font-medium">
        {question.input === 'essay' ? 'Bài viết' : 'Kết quả'}
        <textarea
          className="mt-2 min-h-28 w-full rounded-xl border border-[var(--line)] bg-white px-4 py-3 text-lg"
          value={typeof value === 'string' || typeof value === 'number' ? String(value) : ''}
          disabled={locked}
          onChange={(event) => onChange?.(event.target.value)}
        />
      </label>
    );
  }
  if (question.input === 'match') {
    const pairs = Array.isArray(value) ? (value as { left?: string; right?: string }[]) : [];
    const lefts = question.options?.filter((option) => option.group === 'left') ?? [];
    const rights = question.options?.filter((option) => option.group === 'right') ?? [];
    return (
      <div className="space-y-2">
        {lefts.map((left) => (
          <label key={left.id} className="flex items-center gap-2 rounded-xl bg-white px-3 py-2">
            <span className="flex-1">{left.text}</span>
            <select
              className="rounded-lg border px-2 py-2"
              disabled={locked}
              value={pairs.find((pair) => pair.left === left.id)?.right ?? ''}
              onChange={(event) => {
                const next = lefts
                  .map((row) => ({
                    left: row.id,
                    right:
                      row.id === left.id
                        ? event.target.value
                        : (pairs.find((pair) => pair.left === row.id)?.right ?? ''),
                  }))
                  .filter((pair) => pair.right);
                onChange?.(next);
              }}
            >
              <option value="">Chọn</option>
              {rights.map((right) => (
                <option key={right.id} value={right.id}>
                  {right.text}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
    );
  }
  if (question.input === 'hotspot') {
    const picked =
      value && typeof value === 'object' ? String((value as { id?: string }).id ?? '') : '';
    return (
      <div className="relative min-h-56 rounded-2xl bg-[var(--ink)]">
        {question.hotspots?.map((region, index) => (
          <button
            key={region.id}
            type="button"
            disabled={locked}
            className={`absolute rounded-xl border px-2 py-1 text-sm ${picked === region.id ? 'bg-white text-[var(--ink)]' : 'bg-white/80'}`}
            style={{
              left: `${region.x * 100}%`,
              top: `${region.y * 100}%`,
              width: `${region.w * 100}%`,
              height: `${region.h * 100}%`,
            }}
            onClick={() =>
              onChange?.({ id: region.id, x: region.x + region.w / 2, y: region.y + region.h / 2 })
            }
          >
            {index + 1}. {region.label}
          </button>
        ))}
      </div>
    );
  }
  const selected = new Set(Array.isArray(value) ? value.map(String) : value ? [String(value)] : []);
  return (
    <div className="grid gap-3">
      {question.options?.map((option, index) => {
        const active = selected.has(option.id);
        return (
          <button
            key={option.id}
            type="button"
            disabled={locked}
            className={choiceClass(active)}
            aria-pressed={active}
            onClick={() => {
              if (question.input === 'multiple') {
                const next = new Set(selected);
                if (next.has(option.id)) next.delete(option.id);
                else next.add(option.id);
                onChange?.([...next]);
              } else {
                onChange?.(option.id);
              }
            }}
          >
            <span className="mr-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--paper)] text-sm">
              {index + 1}
            </span>
            {option.text}
          </button>
        );
      })}
    </div>
  );
}

function choiceClass(active: boolean): string {
  return `min-h-14 rounded-2xl border px-4 py-3 text-left text-lg font-medium ${
    active
      ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]'
      : 'border-[var(--line)] bg-white'
  }`;
}
