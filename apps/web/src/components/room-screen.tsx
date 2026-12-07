'use client';

import { AvatarFace } from '@/components/avatar';
import { ApiError, api, newCommandId } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { type Projection, type PublicQuestion, restActionLabel } from '@eduplay/game-core';
import { AssetSlot, GameStage, QuestionForm } from '@eduplay/game-templates/renderers';
import { Button } from '@eduplay/ui';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { type Socket, io } from 'socket.io-client';

export function RoomScreen({
  sessionId,
  role,
  token,
}: {
  sessionId: string;
  role: 'host' | 'player' | 'display';
  token?: string;
}) {
  const { m, assets } = useI18n();
  const [projection, setProjection] = useState<Projection | null>(null);
  const [offset, setOffset] = useState(0);
  const [error, setError] = useState('');
  const [answer, setAnswer] = useState<unknown>(null);
  const [qr, setQr] = useState('');
  const [codes, setCodes] = useState<{ joinCode?: string; displayToken?: string }>({});
  const [cartoon, setCartoon] = useState(true);
  const reduced = usePrefersReducedMotion();
  const remain = useRemaining(projection?.deadlineAt ?? null, offset);

  useEffect(() => {
    let socket: Socket | null = null;
    let stop = false;
    const pull = async () => {
      try {
        const path =
          role === 'host' ? `/v1/sessions/${sessionId}` : `/v1/sessions/${sessionId}/snapshot`;
        const data = await api<{
          projection: Projection;
          serverNow: number;
          joinCode?: string;
          displayToken?: string;
          cartoonAvatars?: boolean;
        }>(path, { token });
        if (stop) return;
        setProjection(data.projection);
        setOffset(data.serverNow - Date.now());
        if (data.joinCode) setCodes({ joinCode: data.joinCode, displayToken: data.displayToken });
        if (typeof data.cartoonAvatars === 'boolean') setCartoon(data.cartoonAvatars);
      } catch (err) {
        if (!stop) setError(err instanceof Error ? err.message : 'Lỗi');
      }
    };
    void pull();
    socket = io({ path: '/socket.io', withCredentials: true, auth: { token, role } });
    socket.on('clock.sync', (msg: { serverNow: number }) => setOffset(msg.serverNow - Date.now()));
    socket.on('room.snapshot', (msg: { projection: Projection; serverNow: number }) => {
      setProjection(msg.projection);
      setOffset(msg.serverNow - Date.now());
    });
    socket.on('room.delta', (msg: { projection: Projection; serverNow: number }) => {
      setProjection((prev) =>
        !prev || msg.projection.revision >= prev.revision ? msg.projection : prev,
      );
      setOffset(msg.serverNow - Date.now());
    });
    socket.on('connect', () => socket?.emit('room.subscribe', { sessionId, lastSeenRevision: 0 }));
    const poll = window.setInterval(() => void pull(), 4000);
    return () => {
      stop = true;
      window.clearInterval(poll);
      socket?.disconnect();
    };
  }, [sessionId, role, token]);

  useEffect(() => {
    if (!codes.joinCode || typeof window === 'undefined') return;
    const url = `${window.location.origin}/join?code=${codes.joinCode}`;
    void QRCode.toDataURL(url, { margin: 1, width: 280 }).then(setQr);
  }, [codes.joinCode]);

  useEffect(() => {
    const question = projection?.question;
    if (!question) return;
    if (question.input === 'order') setAnswer(question.options?.map((option) => option.id) ?? []);
    else setAnswer(null);
  }, [projection?.question?.itemId, projection?.roundPhase]);

  async function send(type: string, payload: Record<string, unknown> = {}) {
    if (!projection) return;
    try {
      const result = await api<{ projection: Projection; serverNow: number }>(
        `/v1/sessions/${sessionId}/commands`,
        {
          method: 'POST',
          token,
          body: JSON.stringify({
            commandId: newCommandId(),
            expectedRevision: projection.revision,
            type,
            payload,
          }),
        },
      );
      setProjection(result.projection);
      setOffset(result.serverNow - Date.now());
      setError('');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'REVISION_CONFLICT') {
        const snap = await api<{ projection: Projection }>(`/v1/sessions/${sessionId}/snapshot`, {
          token,
        });
        setProjection(snap.projection);
      }
      setError(err instanceof Error ? err.message : 'Lỗi');
    }
  }

  if (!projection)
    return (
      <main id="content" className="p-8">
        <p role="status">{error || 'Đang vào phòng…'}</p>
      </main>
    );
  const dark = role === 'display';

  return (
    <main
      id="content"
      className={
        dark
          ? 'min-h-screen bg-(--ink) px-4 py-4 text-(--paper) md:px-8 md:py-6'
          : 'mx-auto max-w-5xl px-4 py-4'
      }
    >
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm uppercase tracking-wide opacity-70">
            {labelMode(projection.mode, m)}
          </p>
          <h1 className="serif text-3xl md:text-5xl">
            {projection.roundIndex >= 0
              ? `Câu ${projection.roundIndex + 1}/${projection.roundsTotal}`
              : 'Sảnh'}
          </h1>
        </div>
        {remain != null ? (
          <p className="text-3xl font-semibold tabular-nums">{Math.ceil(remain / 1000)}s</p>
        ) : null}
      </div>
      {role === 'player' && projection.me ? (
        <div className="mb-3 flex items-center gap-2">
          <AvatarFace avatarId={projection.me.avatarId} assets={assets} className="h-12 w-12" />
          <span className="text-lg font-semibold">{projection.me.alias}</span>
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="mb-3 rounded-xl bg-(--vermilion) px-3 py-2 text-white">
          {error}
        </p>
      ) : null}
      {projection.phase === 'FINISHED' || projection.phase === 'FINISHING' ? (
        <FinalPanel projection={projection} dark={dark} />
      ) : null}
      {projection.fighter || projection.race || projection.boss || projection.board ? (
        <GameStage projection={projection} assetIndex={assets} reducedMotion={reduced} />
      ) : null}
      {projection.phase === 'LOBBY' && role === 'host' ? (
        <section className="grid gap-4 md:grid-cols-[1fr_220px]">
          <div className="rounded-3xl bg-white p-5">
            <p className="text-sm">Mã phòng</p>
            <p className="serif text-6xl tracking-widest">{codes.joinCode}</p>
            <p className="mt-2 text-sm">Học sinh mở /join trên trình duyệt, không cần tài khoản.</p>
            {projection.mode !== 'HOST_ONLY' ? (
              <ul className="mt-4 space-y-2">
                {projection.participants.map((person) => (
                  <li key={person.id} className="flex items-center gap-2">
                    <AvatarFace avatarId={person.avatarId} assets={assets} className="h-10 w-10" />
                    {person.alias}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4">
                Chế độ máy chiếu: học sinh giơ tay, giáo viên chấm trên màn này.
              </p>
            )}
            <label className="mt-4 flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={cartoon}
                onChange={(event) => {
                  const next = event.target.checked;
                  setCartoon(next);
                  void api(`/v1/sessions/${sessionId}/avatar-packs`, {
                    method: 'PATCH',
                    body: JSON.stringify({ cartoon: next }),
                  });
                }}
              />
              Cho học sinh chọn avatar hoạt hình trong phòng này
            </label>
            <Button className="mt-4" onClick={() => void send('START')}>
              {m.start}
            </Button>
          </div>
          <div className="rounded-3xl bg-white p-3 text-center">
            {qr ? <img src={qr} alt="Mã QR vào phòng" className="mx-auto h-48 w-48" /> : null}
            {codes.displayToken ? (
              <a
                className="mt-2 block text-sm underline"
                href={`/display/${sessionId}?token=${codes.displayToken}`}
                target="_blank"
                rel="noreferrer"
              >
                Mở màn chiếu
              </a>
            ) : null}
          </div>
        </section>
      ) : null}
      {projection.phase !== 'LOBBY' ? (
        <div className="mt-4 space-y-4">
          {projection.question ? (
            <section className={dark ? 'rounded-3xl bg-white/10 p-5' : 'rounded-3xl bg-white p-5'}>
              <h2 className="serif mb-4 text-2xl md:text-4xl">{projection.question.prompt}</h2>
              {role === 'player' && projection.roundPhase === 'QUESTION_OPEN' ? (
                <>
                  <QuestionForm
                    question={projection.question}
                    mode="answer"
                    value={answer}
                    onChange={setAnswer}
                  />
                  <Button className="mt-4" onClick={() => void send('SUBMIT_ANSWER', { answer })}>
                    {projection.me?.canRetry ? m.retry : m.submit}
                  </Button>
                </>
              ) : role === 'host' &&
                projection.mode === 'HOST_ONLY' &&
                projection.roundPhase === 'QUESTION_OPEN' &&
                richInput(projection.question.input) ? (
                <>
                  <QuestionForm
                    question={projection.question}
                    mode="answer"
                    value={answer}
                    onChange={setAnswer}
                  />
                  <Button
                    className="mt-4"
                    onClick={() =>
                      void send('SUBMIT_ANSWER', {
                        answer,
                        teamId: projection.hostManual?.[0]?.teamId,
                      })
                    }
                  >
                    Gửi đáp án
                  </Button>
                </>
              ) : (
                <QuestionForm
                  question={projection.question}
                  mode="readonly"
                  value={
                    projection.question.input === 'order'
                      ? projection.question.options?.map((o) => o.id)
                      : null
                  }
                />
              )}
              {role === 'player' && projection.me?.canAct ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {projection.me.actions.map((action) => (
                    <Button
                      key={action}
                      variant="ghost"
                      className="gap-2"
                      onClick={() => void send('SELECT_ACTION', { action })}
                    >
                      <ActionIcon action={action} assets={assets} />
                      {actionLabel(action, m)}
                    </Button>
                  ))}
                </div>
              ) : null}
              {role === 'player' && projection.me?.canNitro ? (
                <Button className="mt-4 gap-2" onClick={() => void send('USE_NITRO')}>
                  <ActionIcon action="nitro" assets={assets} />
                  {m.nitro}
                </Button>
              ) : null}
              {projection.revealed ? (
                <div className="mt-4 rounded-2xl bg-(--paper) p-4 text-(--ink)">
                  <p className="text-sm">{m.explain}</p>
                  <p className="text-xl font-semibold">{projection.revealed.correctLabel}</p>
                  <p>{projection.revealed.explanation}</p>
                </div>
              ) : null}
            </section>
          ) : null}
          {role === 'host' && projection.answerKey && !projection.revealed ? (
            <aside className="rounded-3xl border border-dashed border-(--vermilion) bg-white p-4">
              <p className="text-sm text-(--vermilion)">{m.teacherOnly}</p>
              <p className="text-xl font-semibold">{projection.answerKey.correctLabel}</p>
              <p>{projection.answerKey.explanation}</p>
            </aside>
          ) : null}
          {role === 'host' &&
          projection.question?.input === 'essay' &&
          projection.hostManual?.some((team) => team.lastStatus === 'pending') ? (
            <EssayRubric
              question={projection.question}
              onGrade={(scores) =>
                void send('GRADE_ESSAY', {
                  teamId: projection.hostManual?.find((team) => team.lastStatus === 'pending')
                    ?.teamId,
                  scores,
                })
              }
            />
          ) : null}
          {role === 'host' &&
          projection.mode === 'HOST_ONLY' &&
          projection.roundPhase === 'QUESTION_OPEN' &&
          !richInput(projection.question?.input) ? (
            <div className="grid gap-3 md:grid-cols-2">
              {projection.hostManual?.map((team) => (
                <div key={team.teamId} className="rounded-2xl bg-white p-3">
                  <p className="font-semibold">{team.name}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button
                      onClick={() =>
                        void send('MANUAL_ASSESS', { teamId: team.teamId, outcome: 'correct' })
                      }
                    >
                      {m.correct}
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() =>
                        void send('MANUAL_ASSESS', { teamId: team.teamId, outcome: 'partial' })
                      }
                    >
                      {m.partial}
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() =>
                        void send('MANUAL_ASSESS', { teamId: team.teamId, outcome: 'incorrect' })
                      }
                    >
                      {m.incorrect}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
          {role === 'host' && projection.roundPhase === 'ACTION' ? (
            <div className="flex flex-wrap gap-2">
              {projection.fighter?.sides
                .filter(
                  (side) => side.roundOutcome === 'correct' || side.roundOutcome === 'partial',
                )
                .map((side) => (
                  <div key={side.id} className="rounded-2xl bg-white p-3">
                    <p className="mb-2 font-semibold">{side.name}</p>
                    <div className="flex flex-wrap gap-2">
                      {(side.roundOutcome === 'partial'
                        ? ['support', 'pass']
                        : ['attack', 'shield', ...(side.comboAvailable ? ['combo'] : []), 'pass']
                      ).map((action) => (
                        <Button
                          key={action}
                          variant="ghost"
                          className="gap-2"
                          onClick={() => void send('SELECT_ACTION', { teamId: side.id, action })}
                        >
                          <ActionIcon action={action} assets={assets} />
                          {actionLabel(action, m)}
                        </Button>
                      ))}
                      {projection.templateId === 'knowledge-race' ? (
                        <Button
                          className="gap-2"
                          onClick={() => void send('USE_NITRO', { teamId: side.id })}
                        >
                          <ActionIcon action="nitro" assets={assets} />
                          {m.nitro}
                        </Button>
                      ) : null}
                    </div>
                  </div>
                ))}
              {projection.actionChoices?.map((choice) => (
                <div key={choice.sideId} className="rounded-2xl bg-white p-3">
                  <p className="mb-2 font-semibold">{choice.name}</p>
                  <div className="flex flex-wrap gap-2">
                    {choice.actions.map((action) => (
                      <Button
                        key={action}
                        variant="ghost"
                        onClick={() =>
                          void send('SELECT_ACTION', { teamId: choice.sideId, action })
                        }
                      >
                        {actionLabel(action, m)}
                      </Button>
                    ))}
                  </div>
                </div>
              ))}
              {projection.templateId === 'knowledge-race'
                ? projection.race?.sides
                    .filter((side) => side.nitro > 0 && !side.nitroUsed)
                    .map((side) => (
                      <Button
                        key={side.id}
                        className="gap-2"
                        onClick={() => void send('USE_NITRO', { teamId: side.id })}
                      >
                        <ActionIcon action="nitro" assets={assets} />
                        {side.name}: {m.nitro}
                      </Button>
                    ))
                : null}
            </div>
          ) : null}
          {role === 'host' ? (
            <div className="flex flex-wrap gap-2">
              {projection.mode === 'HYBRID' &&
              projection.phase === 'RUNNING' &&
              projection.deadlineAt ? (
                <Button variant="ghost" onClick={() => void send('ADJUST_TIME', { deltaSec: 15 })}>
                  +15 giây
                </Button>
              ) : null}
              {projection.phase === 'RUNNING' ? (
                <Button variant="ghost" onClick={() => void send('PAUSE')}>
                  {m.pause}
                </Button>
              ) : null}
              {projection.phase === 'PAUSED' ? (
                <Button onClick={() => void send('RESUME')}>{m.resume}</Button>
              ) : null}
              {projection.roundPhase === 'QUESTION_OPEN' ? (
                <Button onClick={() => void send('LOCK')}>{m.lock}</Button>
              ) : null}
              {projection.roundPhase === 'QUESTION_OPEN' || projection.roundPhase === 'ACTION' ? (
                <Button variant="ghost" onClick={() => void send('SKIP')}>
                  {m.skip}
                </Button>
              ) : null}
              {projection.roundPhase === 'EXPLAIN' || projection.roundPhase === 'ACTION' ? (
                <Button onClick={() => void send('NEXT')}>{m.next}</Button>
              ) : null}
              <Button variant="danger" onClick={() => void send('END')}>
                {m.end}
              </Button>
              {projection.phase === 'FINISHED' || projection.phase === 'FINISHING' ? (
                <a
                  className="inline-flex min-h-11 items-center rounded-full bg-(--teal) px-4 text-white"
                  href={`/studio/reports/${sessionId}`}
                >
                  {m.report}
                </a>
              ) : null}
            </div>
          ) : null}
          {role !== 'host' &&
          projection.roundPhase === 'QUESTION_OPEN' &&
          projection.me?.submitted ? (
            <p>
              {m.waiting} · {projection.submittedCount}/{projection.expectedCount}
            </p>
          ) : null}
          {role === 'display' ? (
            <p className="text-center text-xl">
              {projection.submittedCount}/{projection.expectedCount} đã trả lời
            </p>
          ) : null}
        </div>
      ) : null}
    </main>
  );
}

function ActionIcon({ action, assets }: { action: string; assets: Record<string, string> }) {
  const key =
    action === 'attack'
      ? 'fighter.icon.attack'
      : action === 'shield'
        ? 'fighter.icon.shield'
        : action === 'combo'
          ? 'fighter.icon.combo'
          : action === 'support'
            ? 'fighter.icon.support'
            : action === 'nitro'
              ? 'race.icon.nitro'
              : null;
  if (!key) return null;
  const templateId = key.startsWith('race.') ? 'knowledge-race' : 'knowledge-fighter';
  return (
    <AssetSlot
      templateId={templateId}
      assetKey={key}
      index={assets}
      fit="contain"
      className="h-7 w-7"
    />
  );
}

function richInput(input: string | undefined): boolean {
  return input === 'match' || input === 'hotspot' || input === 'essay' || input === 'variable';
}

function EssayRubric({
  question,
  onGrade,
}: {
  question: PublicQuestion;
  onGrade: (scores: Record<string, number>) => void;
}) {
  const [scores, setScores] = useState<Record<string, number>>({});
  return (
    <section className="rounded-3xl bg-white p-4">
      <p className="font-semibold">Bài đang chờ chấm</p>
      <div className="mt-3 space-y-2">
        {question.rubric?.map((row) => (
          <label key={row.id} className="flex items-center justify-between gap-3">
            <span>{row.label}</span>
            <input
              type="number"
              min={0}
              max={row.points}
              value={scores[row.id] ?? 0}
              className="w-20 rounded-lg border px-2 py-1"
              onChange={(event) => setScores({ ...scores, [row.id]: Number(event.target.value) })}
            />
          </label>
        ))}
      </div>
      <Button className="mt-3" onClick={() => onGrade(scores)}>
        Chấm theo rubric
      </Button>
    </section>
  );
}

function actionLabel(action: string, m: ReturnType<typeof useI18n>['m']): string {
  if (action === 'attack') return m.attack;
  if (action === 'shield') return m.shield;
  if (action === 'combo') return m.combo;
  if (action === 'support') return m.support;
  if (action === 'pass') return m.pass;
  if (action === 'arrow') return m.arrow;
  if (action === 'cannon') return m.cannon;
  if (action === 'food') return m.food;
  if (action === 'wood') return m.wood;
  if (action === 'stone') return m.stone;
  if (action === 'shot') return m.shot;
  if (action === 'claim') return m.claim;
  if (action === 'evidence') return m.evidence;
  if (action === 'rebuttal') return m.rebuttal;
  if (action === 'testify') return m.testify;
  if (action === 'argue') return m.argue;
  if (action === 'play') return m.play;
  if (action === 'row') return m.row;
  if (action === 'steer') return m.steer;
  if (action === 'offer') return m.offer;
  if (action === 'demand') return m.demand;
  if (action === 'compromise') return m.compromise;
  if (action === 'path-a') return m.pathA;
  if (action === 'path-b') return m.pathB;
  return restActionLabel[action] ?? action;
}

function labelMode(mode: string, m: ReturnType<typeof useI18n>['m']): string {
  if (mode === 'HOST_ONLY') return m.hostOnly;
  if (mode === 'TEAM') return m.team;
  if (mode === 'HYBRID') return m.hybrid;
  return m.individual;
}

function useRemaining(deadlineAt: number | null, offset: number): number | null {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);
  if (deadlineAt == null) return null;
  return Math.max(0, deadlineAt - (now + offset));
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(media.matches);
    const onChange = () => setReduced(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

// End-of-game panel for host, players and the projector. Shows each side's final state in its
// original order; individuals are never ranked on screen (spec: no public ranking by default).
function FinalPanel({ projection, dark }: { projection: Projection; dark: boolean }) {
  const fighter = projection.fighter;
  const race = projection.race;
  let headline = 'Trò chơi đã kết thúc';
  let rows: { id: string; name: string; detail: string }[] = [];
  if (fighter) {
    const byHp = [...fighter.sides].sort((a, b) => b.hp - a.hp);
    if (byHp.length > 1)
      headline = byHp[0].hp > byHp[1].hp ? `${byHp[0].name} thắng!` : 'Hai bên hòa!';
    rows = fighter.sides.map((side) => ({
      id: side.id,
      name: side.name,
      detail: `${side.hp}/${fighter.maxHp} máu`,
    }));
  } else if (race) {
    rows = race.sides.map((side) => ({
      id: side.id,
      name: side.name,
      detail: side.finished ? 'Đã về đích' : `${side.position}/${race.trackLength}`,
    }));
  } else if (projection.boss) {
    if (projection.boss.hp <= 0) headline = 'Cả lớp đã hạ boss!';
    rows = [{ id: 'boss', name: 'Boss', detail: `${projection.boss.hp}/${projection.boss.maxHp}` }];
  } else if (projection.board) {
    rows = projection.board.rows.map((row) => ({
      id: row.id,
      name: row.name,
      detail: `${row.value}/${row.max}`,
    }));
  }
  return (
    <section role="status" className={`mb-4 rounded-3xl p-5 ${dark ? 'bg-white/10' : 'bg-white'}`}>
      <p className="text-sm uppercase tracking-wide opacity-70">Kết thúc</p>
      <h2 className="serif text-3xl md:text-5xl">{headline}</h2>
      {rows.length ? (
        <ul className="mt-4 grid gap-2 md:grid-cols-2">
          {rows.map((row) => (
            <li
              key={row.id}
              className={`flex items-center justify-between rounded-2xl px-4 py-3 ${dark ? 'bg-white/10' : 'bg-(--paper)'}`}
            >
              <span className="text-lg font-semibold">{row.name}</span>
              <span className="tabular-nums">{row.detail}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {projection.me ? (
        <p className="mt-4">
          Cảm ơn {projection.me.alias}! Giáo viên sẽ xem kết quả trong báo cáo.
        </p>
      ) : null}
    </section>
  );
}
