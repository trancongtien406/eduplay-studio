'use client';

import { Topbar } from '@/components/chrome';
import { api } from '@/lib/api';
import { Button } from '@eduplay/ui';
import { useEffect, useState } from 'react';

interface PracticeInfo {
  title: string;
  closed: boolean;
  notice: string;
  deadlineAt: string | null;
  students: { displayName: string; internalCode: string }[];
}
interface Question {
  id: string;
  type: string;
  prompt: string;
  options: { id: string; text: string }[] | null;
}

export default function PracticePage({ params }: { params: Promise<{ token: string }> }) {
  const [token, setToken] = useState('');
  const [info, setInfo] = useState<PracticeInfo | null>(null);
  const [attemptId, setAttemptId] = useState('');
  const [name, setName] = useState('');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [index, setIndex] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [status, setStatus] = useState('');
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    void params.then((value) => setToken(value.token));
  }, [params]);
  useEffect(() => {
    if (!token) return;
    void api<PracticeInfo>(`/v1/practice/${token}`)
      .then(setInfo)
      .catch((err: Error) => setError(err.message));
  }, [token]);
  const question = questions[index];
  return (
    <>
      <Topbar />
      <main id="content" className="mx-auto max-w-2xl space-y-4 px-4 pb-16">
        <h1 className="serif text-4xl">{info?.title || 'Bài tự luyện'}</h1>
        <p className="text-sm">{info?.notice}</p>
        {info?.closed ? (
          <p className="rounded-2xl bg-white p-4">Đã hết hạn. Không mở lượt mới.</p>
        ) : null}
        {info && !attemptId && !info.closed ? (
          <form
            className="rounded-3xl bg-white p-4"
            onSubmit={(event) => {
              event.preventDefault();
              const code = String(new FormData(event.currentTarget).get('code') ?? '');
              void api<{ attemptId: string; displayName: string; questions: Question[] }>(
                `/v1/practice/${token}/start`,
                {
                  method: 'POST',
                  body: JSON.stringify({ internalCode: code }),
                },
              )
                .then((row) => {
                  setAttemptId(row.attemptId);
                  setName(row.displayName);
                  setQuestions(row.questions);
                })
                .catch((err: Error) => setError(err.message));
            }}
          >
            <label className="block">
              Mã học sinh nội bộ
              <select name="code" className="mt-1 w-full rounded-xl border px-3 py-3">
                {info.students.map((student) => (
                  <option key={student.internalCode} value={student.internalCode}>
                    {student.displayName} · {student.internalCode}
                  </option>
                ))}
              </select>
            </label>
            <Button className="mt-3" type="submit">
              Bắt đầu
            </Button>
          </form>
        ) : null}
        {question ? (
          <section className="rounded-3xl bg-white p-4">
            <p className="text-sm">
              {name} · câu {index + 1}/{questions.length}
            </p>
            <h2 className="serif mt-2 text-2xl">{question.prompt}</h2>
            <form
              className="mt-3 space-y-2"
              onSubmit={(event) => {
                event.preventDefault();
                const answer =
                  question.type === 'TRUE_FALSE'
                    ? new FormData(event.currentTarget).get('answer') === 'true'
                    : new FormData(event.currentTarget).get('answer');
                void api<{
                  status: string;
                  explanation: string;
                  terminal: boolean;
                  finished: boolean;
                }>(`/v1/practice/${token}/attempts/${attemptId}/answers`, {
                  method: 'POST',
                  body: JSON.stringify({ itemId: question.id, answer }),
                })
                  .then((row) => {
                    setStatus(row.status);
                    setFeedback(
                      row.finished
                        ? `${row.explanation}\nĐã xong bài. Phản hồi này chỉ dành cho bạn.`
                        : row.explanation,
                    );
                    if (row.terminal) setLocked(true);
                  })
                  .catch((err: Error) => setError(err.message));
              }}
            >
              {question.options ? (
                question.options.map((option) => (
                  <label
                    key={option.id}
                    className="flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2"
                  >
                    <input type="radio" name="answer" value={option.id} required /> {option.text}
                  </label>
                ))
              ) : question.type === 'TRUE_FALSE' ? (
                <select name="answer" className="w-full rounded-xl border px-3 py-2">
                  <option value="true">Đúng</option>
                  <option value="false">Sai</option>
                </select>
              ) : (
                <input name="answer" required className="w-full rounded-xl border px-3 py-2" />
              )}
              <Button type="submit" disabled={locked}>
                Gửi
              </Button>
            </form>
            {locked && index + 1 < questions.length ? (
              <Button
                className="mt-3"
                type="button"
                onClick={() => {
                  setIndex(index + 1);
                  setLocked(false);
                  setFeedback('');
                  setStatus('');
                }}
              >
                Câu tiếp
              </Button>
            ) : null}
            {status ? (
              <p className="mt-3 text-sm">
                Kết quả:{' '}
                {status === 'correct'
                  ? 'Đúng'
                  : status === 'incorrect'
                    ? 'Sai'
                    : status === 'partial'
                      ? 'Một phần'
                      : status}
              </p>
            ) : null}
            {feedback ? (
              <p className="mt-2 whitespace-pre-wrap rounded-2xl bg-[var(--paper)] p-3">
                {feedback}
              </p>
            ) : null}
          </section>
        ) : null}
        {error ? <p className="text-[var(--vermilion)]">{error}</p> : null}
      </main>
    </>
  );
}
