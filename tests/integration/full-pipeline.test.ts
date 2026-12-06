import assert from 'node:assert/strict';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { runAuditCommand } from '../../src/cli/commands/audit.command.js';
import { runVerifyCommand } from '../../src/cli/commands/verify.command.js';
import { ActionPlanJsonSchema, RunManifestSchema } from '../../src/contracts/deliverables.schema.js';
import { Phase5ArtifactSchema } from '../../src/contracts/phase5-consensus.schema.js';

describe('Full 7-Phase Pipeline E2E Integration (Antigravity Argon/Hydrogen)', () => {
  it('runs pas audit in auto mode (Argon+Hydrogen) on sample-saas-repo producing all artifacts, consensus, theme, and deliverables', async () => {
    const repoPath = path.resolve('tests/fixtures/sample-saas-repo');
    const outputDir = await mkdtemp(path.join(os.tmpdir(), 'pas-e2e-auto-'));

    try {
      const exitCode = await runAuditCommand({
        repo: repoPath,
        output: outputDir,
        routingMode: 'auto',
        inspection: 'static',
        llmProvider: 'deterministic-mock',
        strict: true,
      });
      assert.equal(exitCode, 0);

      const manifestRaw = await readFile(path.join(outputDir, 'manifest.json'), 'utf-8');
      const manifest = RunManifestSchema.parse(JSON.parse(manifestRaw));

      assert.equal(manifest.routingMode, 'auto');
      assert.equal(manifest.phases.length, 6);
      assert.equal(manifest.repoTreeHashBefore, manifest.repoTreeHashAfter);
      assert.ok(manifest.deliverables);

      // Verify Argon vs Hydrogen routing per phase
      const p0 = manifest.phases.find((p) => p.phase === 'phase-0');
      const p1 = manifest.phases.find((p) => p.phase === 'phase-1');
      const p2 = manifest.phases.find((p) => p.phase === 'phase-2');
      const p3 = manifest.phases.find((p) => p.phase === 'phase-3');
      const p4 = manifest.phases.find((p) => p.phase === 'phase-4');
      const p5 = manifest.phases.find((p) => p.phase === 'phase-5');
      assert.equal(p0?.modelAssignment?.modelTier, 'argon');
      assert.equal(p1?.modelAssignment?.modelTier, 'hydrogen');
      assert.equal(p2?.modelAssignment?.modelTier, 'hydrogen');
      assert.equal(p3?.modelAssignment?.modelTier, 'argon');
      assert.equal(p3?.modelAssignment?.technicalHelperTier, 'hydrogen');
      assert.equal(p4?.modelAssignment?.modelTier, 'argon');
      assert.equal(p5?.modelAssignment?.modelTier, 'argon');

      const requiredFiles = [
        manifest.deliverables.auditReportMd,
        manifest.deliverables.auditReportHtml,
        manifest.deliverables.actionPlanMd,
        manifest.deliverables.actionPlanJson,
        manifest.deliverables.themeTokensJson,
        manifest.deliverables.themeVariablesCss,
      ];

      for (const rel of requiredFiles) {
        await access(path.join(outputDir, rel));
      }

      const consensusRaw = await readFile(
        path.join(outputDir, 'artifacts', 'phase-5-consensus-ledger.json'),
        'utf-8'
      );
      const consensus = Phase5ArtifactSchema.parse(JSON.parse(consensusRaw));
      assert.ok(consensus.payload.conflictsDetected >= 1);

      const actionPlanRaw = await readFile(path.join(outputDir, manifest.deliverables.actionPlanJson), 'utf-8');
      const actionPlan = ActionPlanJsonSchema.parse(JSON.parse(actionPlanRaw));
      assert.ok(actionPlan.tasks.length >= 4);

      const reportMd = await readFile(path.join(outputDir, manifest.deliverables.auditReportMd), 'utf-8');
      assert.ok(reportMd.includes('acme-invoice-flow'));
      assert.ok(reportMd.includes('Matriz de Modelos Asignados'));
      assert.ok(reportMd.includes('Cross-Agent Consensus'));

      const verifyCode = await runVerifyCommand(outputDir);
      assert.equal(verifyCode, 0);
    } finally {
      await rm(outputDir, { recursive: true, force: true });
    }
  });

  it('supports --mode=hydrogen-only for fast regression audits', async () => {
    const repoPath = path.resolve('tests/fixtures/sample-saas-repo');
    const outputDir = await mkdtemp(path.join(os.tmpdir(), 'pas-e2e-h2-'));

    try {
      const exitCode = await runAuditCommand({
        repo: repoPath,
        output: outputDir,
        routingMode: 'hydrogen-only',
        inspection: 'static',
      });
      assert.equal(exitCode, 0);

      const manifestRaw = await readFile(path.join(outputDir, 'manifest.json'), 'utf-8');
      const manifest = RunManifestSchema.parse(JSON.parse(manifestRaw));
      assert.equal(manifest.routingMode, 'hydrogen-only');
      assert.ok(manifest.phases.every((p) => p.modelAssignment?.modelTier === 'hydrogen'));
    } finally {
      await rm(outputDir, { recursive: true, force: true });
    }
  });
});
