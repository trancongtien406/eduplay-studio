import { describe, expect, it } from 'vitest';
import { demoTeacher, playableTemplates } from '../src/index.js';

describe('shared fixtures', () => {
  it('pins the seeded teacher and the two playable templates', () => {
    expect(demoTeacher.email).toContain('@');
    expect(playableTemplates).toEqual(['knowledge-fighter', 'knowledge-race']);
  });
});
