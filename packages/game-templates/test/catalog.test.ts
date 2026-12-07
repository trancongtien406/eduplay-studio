import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { assetsFor } from '../src/assets.js';
import { catalog } from '../src/catalog.js';
import { getPlayableTemplate, templates } from '../src/templates.js';

describe('template catalog', () => {
  it('lists 64 games and ships a playable ruleset in each catalog group', () => {
    expect(catalog).toHaveLength(64);
    expect(catalog.filter((entry) => entry.available)).toHaveLength(64);
    expect(catalog.filter((entry) => entry.available).map((entry) => entry.id)).toEqual(catalog.map((entry) => entry.id));
    const groups = new Set(catalog.filter((entry) => entry.available).map((entry) => entry.group));
    expect([...groups].sort()).toEqual(['combat', 'puzzle', 'simulation', 'strategy']);
    expect(new Set(templates.map((entry) => entry.id))).toEqual(new Set(catalog.map((entry) => entry.id)));
    expect(templates).toHaveLength(64);
    expect(getPlayableTemplate('tower-defense').supportedModes).toContain('HOST_ONLY');
    expect(getPlayableTemplate('escape-room').supportedModes).toContain('HOST_ONLY');
  });

  it('documents every asset key with its size and format', () => {
    const doc = readFileSync(path.join(__dirname, '../../../docs/ASSETS.md'), 'utf8');
    const keys = ['platform', 'avatar-pack-cartoon', ...catalog.map((entry) => entry.id)].flatMap((id) => assetsFor(id));
    expect(keys.length).toBeGreaterThan(20);
    for (const entry of keys) {
      expect(doc).toContain(entry.key);
      expect(doc).toContain(`${entry.width}×${entry.height}`);
      expect(doc).toContain(entry.format);
      expect(doc).toContain(entry.aspectRatio);
    }
  });
});
