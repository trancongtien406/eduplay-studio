import type { AttemptStatus, LearningItem } from '@eduplay/contracts';

export interface GradeResult {
  status: AttemptStatus;
  score: number;
}

/** NFC + casefold + collapsed spaces. Diacritics are significant. */
export function normalizeAnswer(value: string): string {
  return value.normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function gradeItem(item: LearningItem, answer: unknown): GradeResult {
  switch (item.type) {
    case 'MULTIPLE_CHOICE':
      return gradeChoice(item, answer);
    case 'TRUE_FALSE':
      return gradeBool(item, answer);
    case 'SHORT_ANSWER':
      return gradeText(item, answer);
    case 'ORDERING':
      return gradeOrder(item, answer);
    case 'MATCHING':
      return gradeMatch(item, answer);
    case 'HOTSPOT':
      return gradeHotspot(item, answer);
    case 'ESSAY':
      return { status: 'pending', score: 0 };
    case 'VARIABLE':
      return gradeVariable(item, answer);
    default:
      return { status: 'incorrect', score: 0 };
  }
}

export function bindVariables(item: LearningItem, seed: string): void {
  if (item.type !== 'VARIABLE' || item.answerSpec.kind !== 'VARIABLE') return;
  const bound: Record<string, number> = {};
  for (const variable of item.answerSpec.variables) {
    const step = variable.step ?? 1;
    const steps = Math.max(1, Math.floor((variable.max - variable.min) / step) + 1);
    const hash = hash32(`${seed}:${item.id}:${variable.name}`);
    bound[variable.name] = roundStep(variable.min + (hash % steps) * step);
  }
  item.bound = bound;
}

export function evalArithmetic(expression: string, vars: Record<string, number>): number | null {
  const compact = expression.replace(/\s+/g, '');
  const tokens = compact.match(/\d+(?:\.\d+)?|[a-z][a-z0-9]*|[+\-*/()]/g);
  if (!tokens || tokens.join('') !== compact) return null;
  let index = 0;
  const peek = () => tokens[index];
  const eat = () => tokens[index++];
  function parseExpr(): number | null {
    let left = parseTerm();
    if (left == null) return null;
    while (peek() === '+' || peek() === '-') {
      const op = eat();
      const right = parseTerm();
      if (right == null) return null;
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }
  function parseTerm(): number | null {
    let left = parseFactor();
    if (left == null) return null;
    while (peek() === '*' || peek() === '/') {
      const op = eat();
      const right = parseFactor();
      if (right == null || (op === '/' && right === 0)) return null;
      left = op === '*' ? left * right : left / right;
    }
    return left;
  }
  function parseFactor(): number | null {
    const token = eat();
    if (!token) return null;
    if (token === '(') {
      const value = parseExpr();
      if (eat() !== ')') return null;
      return value;
    }
    if (/^\d/.test(token)) return Number(token);
    if (Object.prototype.hasOwnProperty.call(vars, token)) return vars[token] ?? null;
    return null;
  }
  const value = parseExpr();
  if (value == null || index !== tokens.length || !Number.isFinite(value)) return null;
  return value;
}

function asStrings(answer: unknown): string[] {
  if (Array.isArray(answer)) return answer.map((value) => String(value));
  if (answer == null) return [];
  return [String(answer)];
}

function gradeChoice(item: LearningItem, answer: unknown): GradeResult {
  if (item.answerSpec.kind !== 'MULTIPLE_CHOICE') return { status: 'incorrect', score: 0 };
  const selected = new Set(asStrings(answer).filter(Boolean));
  const correct = new Set(item.answerSpec.correctOptionIds);
  if (selected.size === correct.size && [...selected].every((id) => correct.has(id))) {
    return { status: 'correct', score: 1 };
  }
  if (correct.size > 1) {
    const hit = [...selected].filter((id) => correct.has(id)).length;
    if (hit > 0) return { status: 'partial', score: hit / correct.size };
  }
  return { status: 'incorrect', score: 0 };
}

function gradeBool(item: LearningItem, answer: unknown): GradeResult {
  if (item.answerSpec.kind !== 'TRUE_FALSE') return { status: 'incorrect', score: 0 };
  const value = answer === true || answer === 'true' ? true : answer === false || answer === 'false' ? false : null;
  if (value == null) return { status: 'incorrect', score: 0 };
  return value === item.answerSpec.correct ? { status: 'correct', score: 1 } : { status: 'incorrect', score: 0 };
}

function gradeText(item: LearningItem, answer: unknown): GradeResult {
  if (item.answerSpec.kind !== 'SHORT_ANSWER') return { status: 'incorrect', score: 0 };
  const text = normalizeAnswer(String(answer ?? ''));
  if (!text) return { status: 'incorrect', score: 0 };
  const ok = item.answerSpec.accepted.some((accepted) => normalizeAnswer(accepted) === text);
  return ok ? { status: 'correct', score: 1 } : { status: 'incorrect', score: 0 };
}

function gradeOrder(item: LearningItem, answer: unknown): GradeResult {
  if (item.answerSpec.kind !== 'ORDERING') return { status: 'incorrect', score: 0 };
  const order = asStrings(answer);
  const correct = item.answerSpec.correctOrder;
  if (order.length !== correct.length) return { status: 'incorrect', score: 0 };
  const hits = order.filter((id, index) => id === correct[index]).length;
  const score = hits / correct.length;
  if (score === 1) return { status: 'correct', score: 1 };
  if (score > 0) return { status: 'partial', score };
  return { status: 'incorrect', score: 0 };
}

export function correctLabel(item: LearningItem): string {
  if (item.type === 'TRUE_FALSE' && item.answerSpec.kind === 'TRUE_FALSE') {
    return item.answerSpec.correct ? 'Đúng' : 'Sai';
  }
  if (item.type === 'SHORT_ANSWER' && item.answerSpec.kind === 'SHORT_ANSWER') {
    return item.answerSpec.accepted[0] ?? '';
  }
  if (item.type === 'MULTIPLE_CHOICE' && item.answerSpec.kind === 'MULTIPLE_CHOICE') {
    return item.answerSpec.correctOptionIds
      .map((id) => item.options?.find((option) => option.id === id)?.text ?? id)
      .join(', ');
  }
  if (item.type === 'ORDERING' && item.answerSpec.kind === 'ORDERING') {
    return item.answerSpec.correctOrder
      .map((id) => item.options?.find((option) => option.id === id)?.text ?? id)
      .join(' → ');
  }
  if (item.type === 'MATCHING' && item.answerSpec.kind === 'MATCHING') {
    return item.answerSpec.pairs
      .map((pair) => `${labelOf(item, pair.left)} → ${labelOf(item, pair.right)}`)
      .join('; ');
  }
  if (item.type === 'HOTSPOT' && item.answerSpec.kind === 'HOTSPOT') {
    return item.answerSpec.correctIds.map((id) => labelOf(item, id)).join(', ');
  }
  if (item.type === 'VARIABLE' && item.answerSpec.kind === 'VARIABLE') {
    const value = evalArithmetic(item.answerSpec.expression, item.bound ?? {});
    return value == null ? '' : String(value);
  }
  if (item.type === 'ESSAY') return 'Giáo viên chấm theo rubric';
  return '';
}

function labelOf(item: LearningItem, id: string): string {
  return item.options?.find((option) => option.id === id)?.text ?? id;
}

function gradeMatch(item: LearningItem, answer: unknown): GradeResult {
  if (item.answerSpec.kind !== 'MATCHING') return { status: 'incorrect', score: 0 };
  const pairs = Array.isArray(answer) ? answer : [];
  const given = new Set(pairs.map((pair) => {
    if (!pair || typeof pair !== 'object') return '';
    const row = pair as { left?: unknown; right?: unknown };
    return `${String(row.left ?? '')}:${String(row.right ?? '')}`;
  }));
  const correct = item.answerSpec.pairs;
  const hits = correct.filter((pair) => given.has(`${pair.left}:${pair.right}`)).length;
  if (hits === 0) return { status: 'incorrect', score: 0 };
  if (hits === correct.length && given.size === correct.length) return { status: 'correct', score: 1 };
  return { status: 'partial', score: hits / correct.length };
}

function gradeHotspot(item: LearningItem, answer: unknown): GradeResult {
  if (item.answerSpec.kind !== 'HOTSPOT') return { status: 'incorrect', score: 0 };
  const point = answer && typeof answer === 'object' ? answer as { x?: unknown; y?: unknown; id?: unknown } : null;
  const picked = typeof point?.id === 'string'
    ? item.answerSpec.regions.find((region) => region.id === point.id)
    : item.answerSpec.regions.find((region) => {
        const x = Number(point?.x);
        const y = Number(point?.y);
        return Number.isFinite(x) && Number.isFinite(y) && x >= region.x && y >= region.y && x <= region.x + region.w && y <= region.y + region.h;
      });
  if (!picked) return { status: 'incorrect', score: 0 };
  return item.answerSpec.correctIds.includes(picked.id) ? { status: 'correct', score: 1 } : { status: 'incorrect', score: 0 };
}

function gradeVariable(item: LearningItem, answer: unknown): GradeResult {
  if (item.answerSpec.kind !== 'VARIABLE') return { status: 'incorrect', score: 0 };
  const value = typeof answer === 'number' ? answer : Number(String(answer ?? '').replace(',', '.'));
  if (!Number.isFinite(value)) return { status: 'incorrect', score: 0 };
  const expected = evalArithmetic(item.answerSpec.expression, item.bound ?? {});
  if (expected == null) return { status: 'incorrect', score: 0 };
  return Math.abs(value - expected) <= item.answerSpec.tolerance ? { status: 'correct', score: 1 } : { status: 'incorrect', score: 0 };
}

function hash32(text: string): number {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function roundStep(value: number): number {
  return Math.round(value * 1000) / 1000;
}
