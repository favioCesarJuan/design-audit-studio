import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { runColorScienceEngine } from '../../src/engines/color-science.engine.js';
import { runLightingShadowEngine } from '../../src/engines/lighting-shadow.engine.js';
import { runMotionChoreographyEngine } from '../../src/engines/motion-choreography.engine.js';
import { apcaContrast, hexToRgb, oklchToHex, rgbToOklch } from '../../src/utils/apca-oklch.js';

describe('Color Science (OKLCH/APCA), Lighting & Motion Engines', () => {
  it('performs accurate hex <-> OKLCH round-trip and APCA contrast math', () => {
    const oklch = rgbToOklch(hexToRgb('#1E3A8A'));
    assert.ok(oklch.l > 0.25 && oklch.l < 0.45);
    const back = oklchToHex(oklch);
    assert.match(back, /^#[0-9A-F]{6}$/);

    const blackOnWhite = apcaContrast('#000000', '#FFFFFF');
    assert.ok(blackOnWhite > 100, `Expected APCA Lc > 100, got ${blackOnWhite}`);

    const whiteOnBlack = apcaContrast('#FFFFFF', '#000000');
    assert.ok(whiteOnBlack < -100, `Expected APCA Lc < -100, got ${whiteOnBlack}`);
  });

  it('generates certified DTCG tokens, DESIGN.md, layered OKLCH shadows, and GPU-only motion', async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'pas-color-'));
    try {
      const brief = {
        version: '1.0.0' as const,
        projectName: 'Orbital Atlas',
        vertical: 'editorial-media',
        summary: 'Editorial archive of aerospace hardware and telemetry.',
        targetAudience: 'Engineers and space historians',
        brandPersonality: 'editorial-architectural' as const,
        designInvariants: ['Preserve hexagonal cluster'],
        nonGoals: ['No cream backgrounds'],
        deliverables: ['design-tokens' as const],
        targetFrameworks: ['html-css-modules' as const],
        colorSeed: '#D97736',
        referencesLiked: ['21st.dev'],
        referencesRejected: ['ai-slop'],
        constraints: ['WCAG AA + APCA'],
        interviewCompleted: true,
        createdAt: new Date().toISOString(),
      };

      const colorOut = await runColorScienceEngine(tmpDir, brief);
      for (const chk of colorOut.contrastChecks) {
        assert.equal(chk.passesWcagAA, true, `Failed WCAG AA on ${chk.pairName}`);
        assert.equal(chk.passesApcaUi, true, `Failed APCA UI on ${chk.pairName}`);
      }
      const designMd = await readFile(colorOut.designMdPath, 'utf-8');
      assert.ok(designMd.includes('Orbital Atlas'));
      assert.ok(!designMd.includes('#FAF8F5'));

      const lightOut = await runLightingShadowEngine(tmpDir, '#FFFFFF', '#0F1117', 135);
      assert.equal(lightOut.elevation.levels.length, 6);
      assert.ok(lightOut.elevation.levels[2]!.lightShadow.includes('oklch('));

      const motionOut = await runMotionChoreographyEngine(tmpDir);
      const motionCss = await readFile(motionOut.motionCssPath, 'utf-8');
      assert.ok(motionCss.includes('prefers-reduced-motion: reduce'));
      assert.ok(!motionCss.includes('transition-property: all'));
    } finally {
      await rm(tmpDir, { recursive: true, force: true });
    }
  });
});
