import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { inferVertical } from '../../src/agents/domain-specialist.agent.js';
import { selectArchetypeKey } from '../../src/engines/inspiration-theme.engine.js';
import { contrastRatio, meetsWcagAA, parseColor } from '../../src/utils/wcag-contrast.js';
import { computeDirectoryTreeHash, sha256String } from '../../src/utils/hash.js';
import { resolveSafePath, readLinesRangeSafe } from '../../src/utils/fs-safe.js';

describe('WCAG Contrast Math & Core Utilities', () => {
  it('computes exact contrast ratio for black on white (21:1) and low contrast grey', () => {
    assert.equal(contrastRatio('#000000', '#FFFFFF'), 21);
    assert.equal(meetsWcagAA('#0F172A', '#FFFFFF'), true);
    assert.equal(meetsWcagAA('#999999', '#FFFFFF'), false);
    assert.ok(contrastRatio('#999999', '#FFFFFF') < 3.0);
  });

  it('parses shorthand hex and rgb() strings', () => {
    assert.deepEqual(parseColor('#fff'), { r: 255, g: 255, b: 255 });
    assert.deepEqual(parseColor('rgb(15, 23, 42)'), { r: 15, g: 23, b: 42 });
    assert.equal(parseColor('not-a-color'), null);
  });

  it('blocks path traversal in resolveSafePath and validates line ranges', async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'pas-fs-test-'));
    try {
      const sampleFile = path.join(tmpDir, 'sample.txt');
      await writeFile(sampleFile, 'line1\nline2\nline3', 'utf-8');

      assert.throws(() => resolveSafePath(tmpDir, '../../etc/passwd'), /Path traversal blocked/);

      const rangeOk = await readLinesRangeSafe(tmpDir, 'sample.txt', 1, 2);
      assert.equal(rangeOk.validRange, true);
      assert.equal(rangeOk.totalLines, 3);
      assert.equal(rangeOk.content, 'line1\nline2');

      const rangeOut = await readLinesRangeSafe(tmpDir, 'sample.txt', 1, 99);
      assert.equal(rangeOut.validRange, false);

      const tree1 = await computeDirectoryTreeHash(tmpDir);
      const tree2 = await computeDirectoryTreeHash(tmpDir);
      assert.equal(tree1.hash, tree2.hash);
      assert.equal(tree1.fileCount, 1);
      assert.equal(sha256String('abc').length, 64);
    } finally {
      await rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('validates WCAG AA (>= 4.5:1) across all 8 theme archetypes and vertical mapping', async () => {
    const raw = await readFile(path.resolve('config/design-references.catalog.json'), 'utf-8');
    const catalog = JSON.parse(raw) as {
      archetypes: Record<
        string,
        {
          palette: {
            light: { textPrimary: string; bg: string; textSecondary: string; surface: string; onBrand: string; brand: string };
            dark: { textPrimary: string; bg: string; textSecondary: string; surface: string; onBrand: string; brand: string };
          };
        }
      >;
    };

    const keys = Object.keys(catalog.archetypes);
    assert.equal(keys.length, 8);

    for (const key of keys) {
      const archetype = catalog.archetypes[key]!;
      for (const mode of ['light', 'dark'] as const) {
        const p = archetype.palette[mode];
        assert.equal(meetsWcagAA(p.textPrimary, p.bg, false), true, `${key} ${mode} textPrimary/bg failed AA`);
        assert.equal(meetsWcagAA(p.textSecondary, p.surface, false), true, `${key} ${mode} textSecondary/surface failed AA`);
        assert.equal(meetsWcagAA(p.onBrand, p.brand, false), true, `${key} ${mode} onBrand/brand failed AA`);
      }
      assert.equal(selectArchetypeKey(key), key);
    }

    assert.equal(inferVertical('acme-invoice-flow billing'), 'fintech-payments');
    assert.equal(inferVertical('medihub patient clinic portal'), 'healthcare-clinical');
    assert.equal(inferVertical('sorora cycle mindfulness wellness'), 'consumer-mobile-wellness');
    assert.equal(inferVertical('cosmo-hub spacecraft magazine article'), 'editorial-content-media');
    assert.equal(inferVertical('artisan marketplace cart checkout'), 'ecommerce-marketplace');
    assert.equal(inferVertical('academy student course lesson'), 'education-community');
    assert.equal(inferVertical('cloud cli sdk developer'), 'developer-tools');
    assert.equal(inferVertical('b2b analytics crm dashboard'), 'b2b-saas-analytics');
  });
});
