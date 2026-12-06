import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { FigmaBridge } from '../../src/bridges/figma.bridge.js';
import { PenpotBridge } from '../../src/bridges/penpot.bridge.js';
import { StitchBridge } from '../../src/bridges/stitch.bridge.js';
import { sanitize21stSnippet, TwentyFirstBridge } from '../../src/bridges/twentyfirst.bridge.js';
import { auditCssAntiSlop, auditMarkupAntiSlop } from '../../src/engines/anti-slop-audit.engine.js';
import { runColorScienceEngine } from '../../src/engines/color-science.engine.js';
import { runComponentFactoryEngine } from '../../src/engines/component-factory.engine.js';
import { buildDefaultBrief } from '../../src/engines/design-brief.engine.js';
import { runSectionComposerEngine } from '../../src/engines/section-composer.engine.js';

describe('MCP Bridges, Anti-Slop Sanitizer & Section Composer (A/B/C)', () => {
  it('sanitizes 21st.dev snippets removing AI-slop signals', () => {
    const dirty = `<button className="transition-all animate-pulse">Go →</button><span>Fast · Clean</span><style>body{background:#FAF8F5;font-family:Instrument Serif;transition:all 0.2s;}</style>`;
    const clean = sanitize21stSnippet(dirty);
    assert.ok(!clean.includes('transition-all'));
    assert.ok(!clean.includes('Instrument Serif'));
    assert.ok(!clean.includes('#FAF8F5'));
    assert.ok(!clean.includes('→'));
    assert.ok(!clean.includes('·'));
  });

  it('generates 3 variants (A/B/C) passing zero Floor Anti-Slop errors + valid MCP bridge exports', async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'pas-compose-'));
    try {
      const brief = buildDefaultBrief({
        projectName: 'Helios Archive',
        vertical: 'editorial-content-media',
        targetFrameworks: ['html-css-modules', 'astro', 'react-next'],
      });
      const colorOut = await runColorScienceEngine(tmpDir, brief);
      const variants = await runSectionComposerEngine(tmpDir, brief, colorOut.tokens);
      assert.equal(variants.length, 3);

      for (const v of variants) {
        const html = await readFile(v.entryHtmlPath, 'utf-8');
        const css = await readFile(v.stylesheetPath, 'utf-8');
        const cssAudit = auditCssAntiSlop([{ file: v.stylesheetPath, content: css, hasFocusVisible: true, hasTabularNums: true, magicPixels: [], colorPairs: [] }]);
        const markupAudit = auditMarkupAntiSlop([{ file: v.entryHtmlPath, rawHtml: html, lang: 'es', forms: [], hasViewportMeta: true, hasTitle: true, hasH1: true }]);
        assert.equal(cssAudit.summary.floorCount, 0, `CSS Floor violations on variant ${v.variantId}: ${cssAudit.summary.gatesTriggered.join(',')}`);
        assert.equal(markupAudit.summary.floorCount, 0, `Markup Floor violations on variant ${v.variantId}: ${markupAudit.summary.gatesTriggered.join(',')}`);
      }

      const comp = await runComponentFactoryEngine(tmpDir, 'ActionButton', '21st-button', brief);
      assert.equal(comp.coveredStates.length, 8);

      const designMd = await readFile(colorOut.designMdPath, 'utf-8');
      const stitchRes = await new StitchBridge().exportPayload(tmpDir, {
        brief,
        designMdContent: designMd,
        sections: variants[0]!.sections,
      });
      const penpotRes = await new PenpotBridge().exportPayload(tmpDir, { brief, tokens: colorOut.tokens });
      const figmaRes = await new FigmaBridge().exportPayload(tmpDir, { brief, tokens: colorOut.tokens, componentNames: [comp.name] });
      const tfRes = await new TwentyFirstBridge().exportPayload(tmpDir, { selectedPatternIds: ['bento-monochrome', 'hover-expand-gallery'] });

      assert.ok(stitchRes.outputFiles.length >= 2);
      assert.ok(penpotRes.outputFiles.length >= 1);
      assert.ok(figmaRes.outputFiles.length >= 2);
      assert.ok(tfRes.outputFiles.length >= 1);
    } finally {
      await rm(tmpDir, { recursive: true, force: true });
    }
  });
});
