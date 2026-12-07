import { describe, expect, it } from 'vitest';
import { cleanAlias } from '../src/alias.js';
import { parseContentCsv } from '../src/csv.js';

const SAMPLE = `type,prompt,options,answer,explanation,objective,difficulty,time_limit
multiple_choice,Thủ đô của Việt Nam là đâu?,Hà Nội|Huế|Đà Nẵng,Hà Nội,Hà Nội là thủ đô,dia-ly,1,20
true_false,Việt Nam giáp biển phía đông.,,true,Đúng,dia-ly,1,15
short_answer,2 + 2 bằng mấy?,,4|bốn,Tổng là 4,toan,1,20
ordering,Xếp từ Bắc vào Nam,"Hà Nội|Huế|Đà Nẵng",Hà Nội|Huế|Đà Nẵng,Thứ tự địa lý,dia-ly,2,25
`;

describe('csv import', () => {
  it('parses the four supported item types', () => {
    const result = parseContentCsv(SAMPLE);
    expect(result.errors).toEqual([]);
    expect(result.items.map((item) => item.type)).toEqual([
      'MULTIPLE_CHOICE',
      'TRUE_FALSE',
      'SHORT_ANSWER',
      'ORDERING',
    ]);
    expect(result.items[0].answerSpec).toEqual({ kind: 'MULTIPLE_CHOICE', correctOptionIds: ['o1'] });
    expect(result.items[1].answerSpec).toEqual({ kind: 'TRUE_FALSE', correct: true });
    expect(result.items[2].answerSpec).toEqual({ kind: 'SHORT_ANSWER', accepted: ['4', 'bốn'] });
    expect(result.items[3].answerSpec).toEqual({ kind: 'ORDERING', correctOrder: ['o1', 'o2', 'o3'] });
  });

  it('keeps Vietnamese diacritics in short answers', () => {
    const result = parseContentCsv('type,prompt,answer\nshort_answer,Dãy núi?,Trường Sơn\n');
    expect(result.errors).toEqual([]);
    expect(result.items[0].answerSpec).toEqual({ kind: 'SHORT_ANSWER', accepted: ['Trường Sơn'] });
  });
});

describe('cleanAlias', () => {
  it('accepts a classroom nickname and rejects secrets-looking or abusive text', () => {
    expect(cleanAlias('  Bé Na  ')).toBe('Bé Na');
    expect(cleanAlias('a')).toBeNull();
    expect(cleanAlias('na@school.edu')).toBeNull();
    expect(cleanAlias('fuck')).toBeNull();
  });
});
