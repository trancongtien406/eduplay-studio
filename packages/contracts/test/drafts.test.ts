import { describe, expect, it } from 'vitest';
import { draftToItemDraft, parseAiItems, textFromOfficeXml, textToDrafts } from '../src/drafts.js';

describe('drafts', () => {
  it('turns long paragraphs into reviewable short answers', () => {
    const text = `${'Mê Kông chảy qua đồng bằng sông Cửu Long và đổ ra biển. '.repeat(3)}\n\n${'Nước sôi ở một trăm độ C khi áp suất là một atmosphere. '.repeat(2)}`;
    const drafts = textToDrafts(text);
    expect(drafts.length).toBe(2);
    expect(drafts[0]?.type).toBe('SHORT_ANSWER');
    expect(drafts[0]?.answer.length).toBeGreaterThan(0);
  });

  it('rejects AI output that is not the agreed schema', () => {
    expect(() => parseAiItems({ items: [{ type: 'ESSAY', prompt: 'x', answer: 'y' }] })).toThrow();
    const items = parseAiItems({
      items: [{ type: 'TRUE_FALSE', prompt: 'Trái đất quay quanh Mặt Trời?', answer: 'true', explanation: 'Đúng.', difficulty: 1 }],
    });
    expect(items[0]?.type).toBe('TRUE_FALSE');
  });

  it('reads slide text and turns a reviewed draft into a real answer spec', () => {
    const text = textFromOfficeXml('<p:sld><a:t>Sông Hồng chảy qua Hà Nội và đồng bằng Bắc Bộ.</a:t></p:sld>');
    expect(text).toContain('Sông Hồng');
    expect(text).not.toContain('<a:t>');
    const mc = draftToItemDraft({
      type: 'MULTIPLE_CHOICE',
      prompt: 'Thủ đô?',
      options: ['Huế', 'Hà Nội'],
      answer: 'Hà Nội',
      explanation: '',
      difficulty: 1,
    });
    expect(mc.answerSpec).toEqual({ kind: 'MULTIPLE_CHOICE', correctOptionIds: ['o2'] });
    expect(() =>
      draftToItemDraft({ type: 'MULTIPLE_CHOICE', prompt: 'Thủ đô?', options: ['Huế', 'Hà Nội'], answer: 'Đà Nẵng', explanation: '', difficulty: 1 }),
    ).toThrow(/trùng/);
  });
});
