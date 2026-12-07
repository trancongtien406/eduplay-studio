import { z } from 'zod';
import type { AnswerSpec } from './domain.js';

export const draftItemSchema = z.object({
  type: z.enum(['MULTIPLE_CHOICE', 'TRUE_FALSE', 'SHORT_ANSWER', 'ORDERING']),
  prompt: z.string().min(1).max(2000),
  options: z.array(z.string().min(1)).max(8).optional(),
  answer: z.string().min(1).max(500),
  explanation: z.string().max(2000).default(''),
  difficulty: z.number().int().min(1).max(5).default(1),
});

export type DraftItem = z.infer<typeof draftItemSchema>;

export function textToDrafts(text: string): DraftItem[] {
  const chunks = text
    .replace(/\r/g, '')
    .split(/\n{2,}/)
    .map((chunk) => chunk.replace(/\s+/g, ' ').trim())
    .filter((chunk) => chunk.length >= 40)
    .slice(0, 12);
  return chunks.map((prompt) => ({
    type: 'SHORT_ANSWER' as const,
    prompt: prompt.slice(0, 400),
    answer: 'cần giáo viên xác nhận',
    explanation: 'Nhập từ tài liệu. Giáo viên cần sửa đáp án trước khi xuất bản.',
    difficulty: 1,
  }));
}

export function parseAiItems(raw: unknown): DraftItem[] {
  const body = z.object({ items: z.array(draftItemSchema).min(1).max(12) }).parse(raw);
  return body.items;
}

export function textFromOfficeXml(xml: string): string {
  return xml
    .replace(/<a:t[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

export function draftToItemDraft(item: DraftItem): {
  type: DraftItem['type'];
  prompt: string;
  options: { id: string; text: string }[] | null;
  answerSpec: AnswerSpec;
  explanation: string;
  difficulty: number;
} {
  const explanation = item.explanation;
  const difficulty = item.difficulty;
  if (item.type === 'TRUE_FALSE') {
    const token = item.answer.trim().toLowerCase();
    const correct = token === 'true' || token === 'đúng' || token === 'dung' || token === 'yes' || token === '1';
    return { type: item.type, prompt: item.prompt, options: null, explanation, difficulty, answerSpec: { kind: 'TRUE_FALSE', correct } };
  }
  if (item.type === 'SHORT_ANSWER') {
    const accepted = item.answer.split('|').map((part) => part.trim()).filter(Boolean);
    if (accepted.length === 0) throw new Error('Thiếu đáp án ngắn');
    return { type: item.type, prompt: item.prompt, options: null, explanation, difficulty, answerSpec: { kind: 'SHORT_ANSWER', accepted } };
  }
  const options = (item.options ?? []).map((text, index) => ({ id: `o${index + 1}`, text: text.trim() })).filter((option) => option.text.length > 0);
  if (options.length < 2) throw new Error('Cần ít nhất hai lựa chọn');
  if (item.type === 'ORDERING') {
    return {
      type: item.type,
      prompt: item.prompt,
      options,
      explanation,
      difficulty,
      answerSpec: { kind: 'ORDERING', correctOrder: options.map((option) => option.id) },
    };
  }
  const wanted = item.answer.trim().toLowerCase();
  const match = options.find((option) => option.text.toLowerCase() === wanted || option.id.toLowerCase() === wanted);
  if (!match) throw new Error('Đáp án trắc nghiệm phải trùng một lựa chọn');
  return {
    type: 'MULTIPLE_CHOICE',
    prompt: item.prompt,
    options,
    explanation,
    difficulty,
    answerSpec: { kind: 'MULTIPLE_CHOICE', correctOptionIds: [match.id] },
  };
}
