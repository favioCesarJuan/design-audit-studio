import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildDefaultBrief } from '../../src/engines/design-brief.engine.js';
import { AntiSlopDesignGateHook } from '../../src/hooks/design/anti-slop-design-gate.hook.js';
import { BriefGateHook } from '../../src/hooks/design/brief-gate.hook.js';
import { ColorApcaWcagGateHook } from '../../src/hooks/design/color-apca-wcag-gate.hook.js';
import { LightingMotionBudgetHook } from '../../src/hooks/design/lighting-motion-budget.hook.js';
import { ResponsiveMediaGateHook } from '../../src/hooks/design/responsive-media-gate.hook.js';
import { SvgAssetIntegrityHook } from '../../src/hooks/design/svg-asset-integrity.hook.js';
import { HookBlockedError, HookRunner } from '../../src/hooks/hook-runner.js';

describe('Deterministic Design Hooks (Fail-Closed)', () => {
  it('brief-gate passes valid brief and blocks invalid brief', async () => {
    const runner = new HookRunner(true);
    const hook = new BriefGateHook();
    const ok = await runner.execute(hook, 'design-0', { brief: buildDefaultBrief({ projectName: 'Valid Studio' }) });
    assert.equal(ok.passed, true);

    await assert.rejects(
      () => runner.execute(hook, 'design-0', { brief: { projectName: 'X' } as never }),
      HookBlockedError
    );
  });

  it('color-apca-wcag-gate blocks low contrast and cream hexes', async () => {
    const hook = new ColorApcaWcagGateHook();
    const res = await hook.run('design-2', {
      tokens: {
        $schema: 'https://tr.designtokens.org/format/',
        archetype: 'b2b',
        harmony: 'analogous',
        color: { light: { bg: { $value: '#FAF8F5', $type: 'color' } }, dark: {} },
        typography: {},
        spacing: {},
        radius: {},
      },
      contrastChecks: [
        { pairName: 'bad', foreground: '#999999', background: '#AAAAAA', wcagRatio: 1.2, apcaLc: 12, passesWcagAA: false, passesApcaUi: false, passesApcaBody: false },
      ],
      variablesCssContent: ':root { --bg: #FAF8F5; }',
    });
    assert.equal(res.passed, false);
    assert.ok(res.errors.some((e) => e.code === 'WCAG_AA_CONTRAST_FAIL'));
    assert.ok(res.errors.some((e) => e.code === 'FORBIDDEN_CREAM_HEX'));
  });

  it('lighting-motion-budget blocks centered neon glow and transition: all', async () => {
    const hook = new LightingMotionBudgetHook();
    const res = await hook.run('design-2', {
      elevationCssContent: '.card { box-shadow: 0 0 24px #38BDF8; }',
      motionCssContent: '.btn { transition: all 200ms; }',
    });
    assert.equal(res.passed, false);
    assert.ok(res.errors.some((e) => e.code === 'CENTERED_GLOW_FORBIDDEN'));
    assert.ok(res.errors.some((e) => e.code === 'TRANSITION_ALL_FORBIDDEN'));
  });

  it('svg-asset-integrity blocks <script> XSS and missing viewBox', async () => {
    const hook = new SvgAssetIntegrityHook();
    const res = await hook.run('design-3', {
      assets: [{ filePath: 'bad.svg', kind: 'icon', content: '<svg><script>alert(1)</script></svg>' }],
    });
    assert.equal(res.passed, false);
    assert.ok(res.errors.some((e) => e.code === 'SVG_SCRIPT_XSS_FORBIDDEN'));
    assert.ok(res.errors.some((e) => e.code === 'MISSING_SVG_VIEWBOX'));
  });

  it('anti-slop-design-gate blocks arrows in CTA buttons and Instrument Serif', async () => {
    const hook = new AntiSlopDesignGateHook();
    const res = await hook.run('design-4', {
      pages: [{ file: 'index.html', rawHtml: '<!doctype html><html lang="es"><head><title>T</title></head><body><h1>Hi</h1><button>Go →</button></body></html>' }],
      stylesheets: [{ file: 'styles.css', content: ':root{--f:Instrument Serif;} :focus-visible{outline:2px solid #000;} .t{font-variant-numeric:tabular-nums;}' }],
    });
    assert.equal(res.passed, false);
    assert.ok(res.errors.some((e) => e.code === 'SLOP-01'));
  });

  it('responsive-media-gate blocks 100vw and malformed SRT', async () => {
    const hook = new ResponsiveMediaGateHook();
    const res = await hook.run('design-6', {
      stylesheets: [{ file: 'a.css', content: '.hero { width: 100vw; }' }],
      viewportOverflowCount: 1,
      axeCriticalViolations: 0,
      videoCheck: { width: 1080, height: 1920, expectedWidth: 1080, expectedHeight: 1920, srtContent: '' },
    });
    assert.equal(res.passed, false);
    assert.ok(res.errors.some((e) => e.code === 'VW_100_OVERFLOW_HAZARD'));
    assert.ok(res.errors.some((e) => e.code === 'VIDEO_CAPTIONS_INVALID'));
  });
});
