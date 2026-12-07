import type { CoreState } from './state.js';

export interface LearningReport {
  accuracy: number | null;
  firstTryCorrect: number;
  assessedFirst: number;
  correctionRate: number | null;
  correctedCount: number;
  retryOpportunities: number;
  completion: number | null;
  submitted: number;
  assigned: number;
  skipped: number;
  pending: number;
  byObjective: Array<{
    objectiveId: string;
    title: string;
    evidence: number;
    max: number;
    mastery: number | null;
    sampleSize: number;
  }>;
  commonlyWrong: Array<{
    itemId: string;
    prompt: string;
    objectiveId: string | null;
    incorrectRate: number | null;
    assessed: number;
    wrong: number;
    correctLabel: string;
    distribution: Array<{ label: string; count: number }>;
  }>;
  perLearner: Array<{
    id: string;
    label: string;
    source: 'player' | 'host';
    avatarId: string | null;
    firstTryCorrect: number;
    assessed: number;
    corrected: number;
    accuracy: number | null;
  }>;
}

export interface GameReport {
  templateId: string;
  note: string;
  standings: Array<{
    id: string;
    name: string;
    hp: number;
    position: number;
    nitro: number;
    finished: boolean;
    finishPlace: number | null;
    streak: number;
  }>;
}

export interface SessionReport {
  learning: LearningReport;
  game: GameReport;
}

export function buildReport(state: CoreState): SessionReport {
  const learners =
    state.mode === 'HOST_ONLY'
      ? state.sides.map((side) => ({ id: `host:${side.id}`, label: side.name, source: 'host' as const, avatarId: null as string | null }))
      : state.players.filter((player) => !player.kicked).map((player) => ({
          id: player.id,
          label: player.alias,
          source: 'player' as const,
          avatarId: player.avatarId ?? null,
        }));
  const openedIds = state.roundIndex < 0 ? [] : state.itemOrder.slice(0, state.roundIndex + (state.roundPhase === 'PREPARE' ? 0 : 1));
  const items = openedIds
    .map((id) => state.items.find((item) => item.id === id))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const rows = learners.flatMap((learner) =>
    items.map((item) => {
      const attempts = state.attempts
        .filter((attempt) => attempt.participantId === learner.id && attempt.itemId === item.id)
        .sort((a, b) => a.attemptNo - b.attemptNo);
      return { learner, item, attempts };
    }),
  );

  const assessed = rows.filter((row) => ['correct', 'partial', 'incorrect'].includes(row.attempts[0]?.status ?? ''));
  const firstTryCorrect = assessed.filter((row) => row.attempts[0]?.status === 'correct' && row.attempts[0]?.firstTry);
  const retryOpportunities = assessed.filter((row) => row.attempts[0]?.status !== 'correct');
  const corrected = retryOpportunities.filter((row) => row.attempts.some((attempt) => attempt.corrected && attempt.status === 'correct'));
  const skipped = rows.filter((row) => row.attempts[0]?.status === 'skipped').length;
  const pending = rows.filter((row) => row.attempts[0]?.status === 'pending').length;
  const submitted = rows.filter((row) => row.attempts.some((attempt) => attempt.source === 'player' || attempt.source === 'host')).length;
  const assigned = learners.length * items.length;

  const byObjective = state.objectives.map((objective) => {
    const relevant = assessed.filter((row) => row.item.objectiveId === objective.id);
    const evidence = relevant.reduce((sum, row) => sum + bestScore(row.attempts), 0);
    return {
      objectiveId: objective.id,
      title: objective.title,
      evidence,
      max: relevant.length,
      mastery: relevant.length ? evidence / relevant.length : null,
      sampleSize: relevant.length,
    };
  });

  const commonlyWrong = items
    .map((item) => {
      const firsts = assessed.filter((row) => row.item.id === item.id);
      const wrong = firsts.filter((row) => row.attempts[0]?.status !== 'correct');
      const counts = new Map<string, number>();
      for (const row of firsts) {
        const label = answerLabel(item, row.attempts[0]?.answer);
        counts.set(label, (counts.get(label) ?? 0) + 1);
      }
      return {
        itemId: item.id,
        prompt: item.prompt,
        objectiveId: item.objectiveId,
        incorrectRate: firsts.length ? wrong.length / firsts.length : null,
        assessed: firsts.length,
        wrong: wrong.length,
        correctLabel: labelOf(item),
        distribution: [...counts.entries()].map(([label, count]) => ({ label, count })),
      };
    })
    .sort((a, b) => (b.incorrectRate ?? 0) - (a.incorrectRate ?? 0));

  return {
    learning: {
      accuracy: assessed.length ? firstTryCorrect.length / assessed.length : null,
      firstTryCorrect: firstTryCorrect.length,
      assessedFirst: assessed.length,
      correctionRate: retryOpportunities.length ? corrected.length / retryOpportunities.length : null,
      correctedCount: corrected.length,
      retryOpportunities: retryOpportunities.length,
      completion: assigned ? submitted / assigned : null,
      submitted,
      assigned,
      skipped,
      pending,
      byObjective,
      commonlyWrong,
      perLearner: learners.map((learner) => {
        const mine = assessed.filter((row) => row.learner.id === learner.id);
        const mineCorrect = mine.filter((row) => row.attempts[0]?.status === 'correct');
        const mineCorrected = mine.filter((row) => row.attempts.some((attempt) => attempt.corrected && attempt.status === 'correct'));
        return {
          id: learner.id,
          label: learner.label,
          source: learner.source,
          avatarId: learner.avatarId,
          firstTryCorrect: mineCorrect.length,
          assessed: mine.length,
          corrected: mineCorrected.length,
          accuracy: mine.length ? mineCorrect.length / mine.length : null,
        };
      }),
    },
    game: {
      templateId: state.templateId,
      note: 'HP, vị trí, nitro và thứ hạng là kết quả trò chơi, không phải điểm học tập.',
      standings: state.sides.map((side) => ({
        id: side.id,
        name: side.name,
        hp: side.hp,
        position: side.position,
        nitro: side.nitro,
        finished: side.finished,
        finishPlace: side.finishPlace,
        streak: side.streak,
      })),
    },
  };
}

function bestScore(attempts: { score: number }[]): number {
  return attempts.reduce((max, attempt) => Math.max(max, attempt.score), 0);
}

function labelOf(item: CoreState['items'][number]): string {
  if (item.answerSpec.kind === 'SHORT_ANSWER') return item.answerSpec.accepted[0] ?? '';
  if (item.answerSpec.kind === 'TRUE_FALSE') return item.answerSpec.correct ? 'Đúng' : 'Sai';
  if (item.answerSpec.kind === 'MULTIPLE_CHOICE') {
    return item.answerSpec.correctOptionIds
      .map((id) => item.options?.find((option) => option.id === id)?.text ?? id)
      .join(', ');
  }
  if (item.answerSpec.kind === 'ORDERING') {
    return item.answerSpec.correctOrder.map((id) => item.options?.find((option) => option.id === id)?.text ?? id).join(' → ');
  }
  return '';
}

function answerLabel(item: CoreState['items'][number], answer: unknown): string {
  if (item.type === 'MULTIPLE_CHOICE') {
    const id = Array.isArray(answer) ? String(answer[0] ?? '') : String(answer ?? '');
    return item.options?.find((option) => option.id === id)?.text ?? (id || '(trống)');
  }
  if (item.type === 'TRUE_FALSE') return answer === true || answer === 'true' ? 'Đúng' : 'Sai';
  if (answer == null || answer === '') return '(trống)';
  return String(answer);
}
