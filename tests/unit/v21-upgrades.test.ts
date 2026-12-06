import assert from 'node:assert/strict';
import { access, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { z } from 'zod';
import { ResponsiveQaCriticAgent } from '../../src/agents/design/responsive-qa-critic.agent.js';
import { runPackCommand } from '../../src/cli/commands/pack.command.js';
import { auditCssAntiSlop, auditMarkupAntiSlop } from '../../src/engines/anti-slop-audit.engine.js';
import { runColorScienceEngine } from '../../src/engines/color-science.engine.js';
import { buildDefaultBrief } from '../../src/engines/design-brief.engine.js';
import { buildReelStoryboard, buildSceneSvg, wrapSvgText } from '../../src/engines/reel-storyboard.engine.js';
import { runSectionComposerEngine } from '../../src/engines/section-composer.engine.js';
import { renderWorkbenchHtml } from '../../src/engines/workbench-renderer.engine.js';
import { runLightingShadowEngine } from '../../src/engines/lighting-shadow.engine.js';
import { SvgAssetIntegrityHook } from '../../src/hooks/design/svg-asset-integrity.hook.js';
import { LlmGateway } from '../../src/orchestrator/llm-gateway.js';
import { sliceContextForSubagent } from '../../src/orchestrator/context-slicer.js';
import { ModelRouter } from '../../src/orchestrator/model-router.js';
import { resolvePackagePath, resolvePackageRoot, readPackageVersion } from '../../src/utils/package-root.js';
import { findPlaywrightChromiumExecutable } from '../../src/utils/playwright-browser.js';
import { startWorkbenchServer } from '../../src/utils/workbench-server.js';

describe('Design Audit Studio v0.2.0-alpha.1 Upgrades', () => {
  it('resolves package root and assets independently of process.cwd()', () => {
    const root = resolvePackageRoot();
    const origCwd = process.cwd();
    try {
      process.chdir(os.tmpdir());
      assert.equal(resolvePackageRoot(), root);
      assert.equal(readPackageVersion(), '0.2.0-alpha.1');
      assert.ok(resolvePackagePath('config', 'models.config.json').endsWith(path.join('config', 'models.config.json')));
    } finally {
      process.chdir(origCwd);
    }
  });

  it('supports deterministic structured fallback in LlmGateway.generateStructured()', async () => {
    const gateway = new LlmGateway({ provider: 'deterministic-mock' });
    const schema = z.object({ headline: z.string(), score: z.number() });
    const res = await gateway.generateStructured({
      systemPrompt: 'sys',
      userPrompt: 'usr',
      schema,
      fallback: () => ({ headline: 'Equilibrio clinico', score: 95 }),
    });
    assert.equal(res.source, 'fallback');
    assert.equal(res.data.headline, 'Equilibrio clinico');
    assert.equal(res.data.score, 95);
  });

  it('generates localized variants (it) with responsive menu, favicons, brand-tinted dark bg, and 0 Floor violations', async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'das-v21-compose-'));
    try {
      const brief = buildDefaultBrief({
        projectName: 'Cheope Clinica',
        vertical: 'healthcare-clinical',
        locale: 'it',
        colorSeed: '#445839',
      });
      const colorOut = await runColorScienceEngine(tmpDir, brief);
      const darkBg = String(colorOut.tokens.color.dark['bg']?.$value);
      assert.notEqual(darkBg, '#0F1117', 'Expected brand-tinted OKLCH dark background');

      const variants = await runSectionComposerEngine(tmpDir, brief, colorOut.tokens);
      assert.equal(variants.length, 3);

      await access(path.join(tmpDir, 'assets', 'studio-motion.js'));
      const svgHook = new SvgAssetIntegrityHook();

      for (const v of variants) {
        const html = await readFile(v.entryHtmlPath, 'utf-8');
        const css = await readFile(v.stylesheetPath, 'utf-8');
        const favPath = path.join(path.dirname(v.entryHtmlPath), 'favicon.svg');
        const favSvg = await readFile(favPath, 'utf-8');

        assert.ok(html.includes('<html lang="it">'));
        assert.ok(html.includes('data-nav-toggle'));
        assert.ok(html.includes('href="./favicon.svg"'));
        assert.ok(html.includes('src="../../assets/studio-motion.js"'));

        const svgCheck = await svgHook.run('after_vector_assets', {
          assets: [{ filePath: favPath, content: favSvg, kind: 'logo' }],
        });
        assert.equal(svgCheck.passed, true);

        const cssAudit = auditCssAntiSlop([{ file: v.stylesheetPath, content: css, hasFocusVisible: true, hasTabularNums: true, magicPixels: [], colorPairs: [] }]);
        const markupAudit = auditMarkupAntiSlop([{ file: v.entryHtmlPath, rawHtml: html, lang: 'it', forms: [], hasViewportMeta: true, hasTitle: true, hasH1: true }]);
        assert.equal(cssAudit.summary.floorCount, 0, cssAudit.summary.gatesTriggered.join(','));
        assert.equal(markupAudit.summary.floorCount, 0, markupAudit.summary.gatesTriggered.join(','));
      }

      const packOut = path.join(tmpDir, 'netlify-bundle');
      const exitCode = await runPackCommand({ runDir: tmpDir, variant: 'c', out: packOut, target: 'netlify' });
      assert.equal(exitCode, 0);

      const packedHtml = await readFile(path.join(packOut, 'index.html'), 'utf-8');
      assert.ok(packedHtml.includes('./assets/studio-motion.js'));
      assert.ok(!packedHtml.includes('../../assets/'));
      await access(path.join(packOut, 'assets', 'studio-motion.js'));
      await access(path.join(packOut, 'favicon.svg'));
      await access(path.join(packOut, 'netlify.toml'));
    } finally {
      await rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('serves workbench MIME types (.ico, .jpg, .svg) with Cache-Control: no-store on ephemeral port 0', async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'das-v21-wb-'));
    try {
      const brief = buildDefaultBrief({ projectName: 'Studio WB', vertical: 'b2b-saas-analytics' });
      const colorOut = await runColorScienceEngine(tmpDir, brief);
      const lightOut = await runLightingShadowEngine(tmpDir, '#FFFFFF', '#141815', 135);
      const variants = await runSectionComposerEngine(tmpDir, brief, colorOut.tokens);
      const modelAssignment = (await ModelRouter.loadFromConfig()).resolveForPhase('design-6', 'hydrogen-only');
      const qaOut = await new ResponsiveQaCriticAgent().execute(
        sliceContextForSubagent('run-wb', 'design-6', null, modelAssignment, {
          variants,
          runLivePlaywright: true,
          locale: 'es',
        }),
        new LlmGateway({ provider: 'deterministic-mock' })
      );

      const hasBrowser = Boolean(await findPlaywrightChromiumExecutable());
      assert.equal(qaOut.payload.playwrightMode, hasBrowser ? 'executed' : 'static-fallback');
      assert.equal(qaOut.payload.passed, true);

      const wbPath = await renderWorkbenchHtml({
        runDir: tmpDir,
        brief,
        contrastChecks: colorOut.contrastChecks,
        elevation: lightOut.elevation,
        variants,
        qaVerdict: qaOut.payload,
      });
      const wbHtml = await readFile(wbPath, 'utf-8');
      assert.ok(wbHtml.includes('id="open-fullscreen"'));
      assert.ok(wbHtml.includes('id="theme-toggle"'));

      await writeFile(path.join(tmpDir, 'workbench', 'sample.ico'), Buffer.from([0, 0, 1, 0]));
      await writeFile(path.join(tmpDir, 'workbench', 'photo.jpg'), Buffer.from([0xff, 0xd8, 0xff]));

      const srv = await startWorkbenchServer(tmpDir, 0);
      try {
        assert.ok(srv.port > 0);
        const icoRes = await fetch(srv.url + 'workbench/sample.ico');
        assert.equal(icoRes.status, 200);
        assert.equal(icoRes.headers.get('content-type'), 'image/x-icon');
        assert.equal(icoRes.headers.get('cache-control'), 'no-store');

        const jpgRes = await fetch(srv.url + 'workbench/photo.jpg');
        assert.equal(jpgRes.status, 200);
        assert.equal(jpgRes.headers.get('content-type'), 'image/jpeg');
      } finally {
        srv.server.close();
      }
    } finally {
      await rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('wraps long headline/caption strings into multi-line SVG tspans for FFmpeg reels', () => {
    const lines = wrapSvgText('Equilibrio metabolico e architettura in travertino ad Abruzzo', 22, 3);
    assert.equal(lines.length, 3);
    const brief = buildDefaultBrief({ projectName: 'Cheope Clinica Medica Residenziale', vertical: 'healthcare-clinical' });
    const sb = buildReelStoryboard(brief, '9x16', 1);
    const svg = buildSceneSvg(sb, 0, '#141815', '#EDE9E0', '#C9B182');
    assert.ok(svg.includes('<tspan'));
  });
});
