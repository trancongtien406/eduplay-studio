import type { ItemType } from './domain.js';

export interface CsvDraft {
  type: ItemType;
  prompt: string;
  options: { id: string; text: string }[] | null;
  answerSpec:
    | { kind: 'MULTIPLE_CHOICE'; correctOptionIds: string[] }
    | { kind: 'TRUE_FALSE'; correct: boolean }
    | { kind: 'SHORT_ANSWER'; accepted: string[] }
    | { kind: 'ORDERING'; correctOrder: string[] };
  explanation: string;
  difficulty: number;
  timeLimitSec: number;
  objectiveCode: string | null;
}

const TYPE_MAP: Record<string, ItemType> = {
  multiple_choice: 'MULTIPLE_CHOICE',
  mc: 'MULTIPLE_CHOICE',
  trac_nghiem: 'MULTIPLE_CHOICE',
  true_false: 'TRUE_FALSE',
  tf: 'TRUE_FALSE',
  dung_sai: 'TRUE_FALSE',
  short_answer: 'SHORT_ANSWER',
  short: 'SHORT_ANSWER',
  dien: 'SHORT_ANSWER',
  ordering: 'ORDERING',
  order: 'ORDERING',
  sap_xep: 'ORDERING',
};

export function parseCsvTable(input: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const source = input.replace(/^\uFEFF/, '');
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += char;
      }
      continue;
    }
    if (char === '"') quoted = true;
    else if (char === ',') {
      row.push(cell);
      cell = '';
    } else if (char === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (char !== '\r') cell += char;
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((entry) => entry.some((value) => value.trim() !== ''));
}

function splitPipes(value: string): string[] {
  return value
    .split('|')
    .map((part) => part.trim())
    .filter(Boolean);
}

function optionId(index: number): string {
  return `o${index + 1}`;
}

export function parseContentCsv(input: string): { items: CsvDraft[]; errors: string[] } {
  const table = parseCsvTable(input.trim());
  const errors: string[] = [];
  if (table.length < 2) return { items: [], errors: ['Tệp CSV cần dòng tiêu đề và ít nhất một câu.'] };
  const header = table[0].map((cell) => cell.trim().toLowerCase());
  const index = (name: string) => header.indexOf(name);
  const required = ['type', 'prompt', 'answer'];
  for (const name of required) {
    if (index(name) < 0) errors.push(`Thiếu cột ${name}.`);
  }
  if (errors.length) return { items: [], errors };

  const items: CsvDraft[] = [];
  for (let r = 1; r < table.length; r++) {
    const line = table[r];
    const get = (name: string) => (index(name) >= 0 ? (line[index(name)] ?? '').trim() : '');
    const type = TYPE_MAP[get('type').toLowerCase()];
    const prompt = get('prompt');
    if (!type || !prompt) {
      errors.push(`Dòng ${r + 1}: loại hoặc đề bài không hợp lệ.`);
      continue;
    }
    const optionTexts = splitPipes(get('options'));
    const explanation = get('explanation');
    const difficulty = Number(get('difficulty') || '1');
    const timeLimitSec = Number(get('time_limit') || '20');
    const objectiveCode = get('objective') || null;
    const answer = get('answer');
    try {
      if (type === 'TRUE_FALSE') {
        const token = answer.toLowerCase();
        const correct = token === 'true' || token === 'đúng' || token === 'dung';
        const incorrect = token === 'false' || token === 'sai';
        if (!correct && !incorrect) throw new Error('đáp án đúng/sai');
        items.push({
          type,
          prompt,
          options: null,
          answerSpec: { kind: 'TRUE_FALSE', correct },
          explanation,
          difficulty: clampDifficulty(difficulty),
          timeLimitSec: clampTime(timeLimitSec),
          objectiveCode,
        });
        continue;
      }
      if (type === 'SHORT_ANSWER') {
        const accepted = splitPipes(answer);
        if (!accepted.length) throw new Error('thiếu đáp án');
        items.push({
          type,
          prompt,
          options: null,
          answerSpec: { kind: 'SHORT_ANSWER', accepted },
          explanation,
          difficulty: clampDifficulty(difficulty),
          timeLimitSec: clampTime(timeLimitSec),
          objectiveCode,
        });
        continue;
      }
      if (optionTexts.length < 2) throw new Error('cần ít nhất 2 lựa chọn, phân tách bằng |');
      const options = optionTexts.map((text, i) => ({ id: optionId(i), text }));
      if (type === 'MULTIPLE_CHOICE') {
        const tokens = splitPipes(answer);
        const ids = tokens.map((token) => resolveOption(token, options));
        items.push({
          type,
          prompt,
          options,
          answerSpec: { kind: 'MULTIPLE_CHOICE', correctOptionIds: ids },
          explanation,
          difficulty: clampDifficulty(difficulty),
          timeLimitSec: clampTime(timeLimitSec),
          objectiveCode,
        });
        continue;
      }
      const tokens = splitPipes(answer);
      const order = tokens.map((token) => resolveOption(token, options));
      if (new Set(order).size !== options.length) throw new Error('thứ tự phải gồm mỗi lựa chọn một lần');
      items.push({
        type,
        prompt,
        options,
        answerSpec: { kind: 'ORDERING', correctOrder: order },
        explanation,
        difficulty: clampDifficulty(difficulty),
        timeLimitSec: clampTime(timeLimitSec),
        objectiveCode,
      });
    } catch (error) {
      errors.push(`Dòng ${r + 1}: ${error instanceof Error ? error.message : 'không đọc được'}`);
    }
  }
  return { items, errors };
}

function clampDifficulty(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(5, Math.max(1, Math.round(value)));
}

function clampTime(value: number): number {
  if (!Number.isFinite(value)) return 20;
  return Math.min(600, Math.max(0, Math.round(value)));
}

function resolveOption(token: string, options: { id: string; text: string }[]): string {
  const letter = token.trim().toUpperCase();
  if (/^[A-Z]$/.test(letter)) {
    const index = letter.charCodeAt(0) - 65;
    if (options[index]) return options[index].id;
  }
  const found = options.find((option) => option.text.normalize('NFC').toLowerCase() === token.normalize('NFC').toLowerCase());
  if (!found) throw new Error(`không khớp lựa chọn "${token}"`);
  return found.id;
}
