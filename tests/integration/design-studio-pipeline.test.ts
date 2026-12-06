import assert from 'node:assert/strict';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { buildDefaultBrief } from '../../src/engines/design-brief.engine.js';
import { runAuditPipeline } from '../../src/orchestrator/pipeline-engine.js';
import { runDesignPipeline } from '../../src/orchestrator/design-pipeline.engine.js';

describe('Design Studio E2E Pipeline + Self-Audit Certification', () => {
  it('runs full 7-stage design pipeline (A/B/C + brand + campaign + reel + workbench) and passes pas audit with 0 Floor Anti-Slop errors', async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'pas-studio-e2e-'));
    const auditOut = await mkdtemp(path.join(os.tmpdir(), 'pas-self-audit-'));
    try {
      const brief = buildDefaultBrief({
        projectName: 'Vanguard Atlas',
        vertical: 'editorial-content-media',
        deliverables: ['web-variants', 'components', 'design-tokens', 'brand-logo', 'icons', 'campaign-kit', 'reel-video'],
        targetFrameworks: ['html-css-modules', 'astro', 'react-next'],
      });

      const manifest = await runDesignPipeline({
        brief,
        outputDir: tmpDir,
        routingMode: 'auto',
        withCampaign: true,
        withReel: true,
        reelFormat: '9x16',
        reelDurationScale: 0.25,
      });

      assert.equal(manifest.stages.length, 7);
      assert.ok(manifest.deliverables);
      assert.equal(manifest.deliverables.variantPaths.length, 3);

      await access(manifest.deliverables.designMdPath);
      await access(manifest.deliverables.tokensJsonPath);
      await access(manifest.deliverables.variablesCssPath);
      await access(manifest.deliverables.elevationCssPath);
      await access(manifest.deliverables.motionCssPath);
      await access(manifest.deliverables.workbenchHtmlPath);
      await access(manifest.deliverables.logoSheetPath!);
      await access(manifest.deliverables.campaignKitPath!);
      await access(manifest.deliverables.reelMp4Path!);

      const wbHtml = await readFile(manifest.deliverables.workbenchHtmlPath, 'utf-8');
      assert.ok(wbHtml.includes('Vanguard Atlas'));

      // Self-audit Variant A using pas audit pipeline
      const variantADir = path.dirname(manifest.deliverables.variantPaths[0]!);
      const auditManifest = await runAuditPipeline({
        repoPath: variantADir,
        targetUrl: null,
        outputDir: auditOut,
        routingMode: 'hydrogen-only',
        mode: 'static',
      });
      assert.equal(auditManifest.phases.length, 6);
      const phase3 = JSON.parse(await readFile(path.join(auditOut, 'artifacts/phase-3-ux-art-polish.json'), 'utf-8')) as {
        payload: { detectedIssuesSummary: { antiSlopFloorCount: number; lowContrastPairsCount: number } };
      };
      assert.equal(phase3.payload.detectedIssuesSummary.antiSlopFloorCount, 0);
      assert.equal(phase3.payload.detectedIssuesSummary.lowContrastPairsCount, 0);
    } finally {
      await rm(tmpDir, { recursive: true, force: true });
      await rm(auditOut, { recursive: true, force: true });
    }
  });
});
