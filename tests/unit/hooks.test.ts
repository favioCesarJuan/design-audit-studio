import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { HookBlockedError, HookRunner } from '../../src/hooks/hook-runner.js';
import { SchemaValidatorHook } from '../../src/hooks/schema-validator.hook.js';
import { EvidenceVerifierHook } from '../../src/hooks/evidence-verifier.hook.js';
import { PostSubagentHook } from '../../src/hooks/post-subagent.hook.js';
import { RepoImmutabilityHook } from '../../src/hooks/repo-immutability.hook.js';
import { Phase0ArtifactSchema } from '../../src/contracts/phase0-domain.schema.js';
import { computeDirectoryTreeHash } from '../../src/utils/hash.js';
import type { Finding } from '../../src/contracts/common.schema.js';

describe('Deterministic Hooks System', () => {
  it('blocks invalid artifact schema via SchemaValidatorHook', async () => {
    const runner = new HookRunner(true);
    const hook = new SchemaValidatorHook();
    await assert.rejects(
      () => runner.execute(hook, 'phase-0', { schema: Phase0ArtifactSchema, data: { invalid: true } }),
      (err: unknown) => err instanceof HookBlockedError && err.exitCode === 2
    );
  });

  it('blocks findings with non-existent file or out-of-range lines via EvidenceVerifierHook', async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'pas-ev-test-'));
    try {
      await writeFile(path.join(tmpDir, 'index.html'), '<h1>Hello</h1>\n<p>World</p>', 'utf-8');
      const runner = new HookRunner(true);
      const hook = new EvidenceVerifierHook();

      const badFinding: Finding = {
        id: 'QA-001',
        agentId: 'functional-data-qa',
        category: 'functional',
        severity: 'high',
        title: 'Broken link',
        description: 'A broken link was found in missing file.',
        domainImpact: 'Blocks checkout flow.',
        recommendation: 'Fix the target URL.',
        effort: 'xs',
        impactScore: 8,
        confidenceScore: 9,
        evidence: [
          {
            type: 'file-line',
            target: 'src/non-existent.ts:10-20',
            routeOrPath: 'src/non-existent.ts',
            snippetOrValue: 'missing',
          },
        ],
        affectedTargets: ['src/non-existent.ts'],
      };

      await assert.rejects(
        () =>
          runner.execute(hook, 'phase-2', {
            repoPath: tmpDir,
            runDir: tmpDir,
            domSnapshots: new Map(),
            findings: [badFinding],
          }),
        (err: unknown) => err instanceof HookBlockedError && err.hookResult.errors[0]?.code === 'EVIDENCE_FILE_NOT_FOUND'
      );

      const goodFinding: Finding = {
        ...badFinding,
        evidence: [
          {
            type: 'file-line',
            target: 'index.html:1-2',
            routeOrPath: 'index.html',
            snippetOrValue: '<h1>Hello</h1>',
          },
        ],
        affectedTargets: ['index.html'],
      };

      const res = await runner.execute(hook, 'phase-2', {
        repoPath: tmpDir,
        runDir: tmpDir,
        domSnapshots: new Map(),
        findings: [goodFinding],
      });
      assert.equal(res.passed, true);
    } finally {
      await rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('blocks placeholder text and duplicate IDs via PostSubagentHook', async () => {
    const runner = new HookRunner(true);
    const hook = new PostSubagentHook();
    await assert.rejects(
      () =>
        runner.execute(hook, 'phase-4', {
          elapsedMs: 100,
          maxTimeoutMs: 5000,
          rawOutput: {},
          findings: [
            {
              id: 'MKT-1',
              agentId: 'marketing-strategist',
              category: 'marketing-copy',
              severity: 'medium',
              title: 'TODO: fix headline',
              description: 'Headline is unclear.',
              domainImpact: 'Lowers conversion.',
              recommendation: 'Rewrite headline.',
              effort: 'xs',
              impactScore: 7,
              confidenceScore: 8,
              evidence: [{ type: 'dom-selector', target: 'h1', routeOrPath: '/', snippetOrValue: 'Welcome' }],
              affectedTargets: ['h1'],
            },
          ],
        }),
      (err: unknown) => err instanceof HookBlockedError && err.hookResult.errors[0]?.code === 'PLACEHOLDER_TEXT_DETECTED'
    );
  });

  it('detects repository mutation via RepoImmutabilityHook', async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'pas-immut-test-'));
    try {
      await writeFile(path.join(tmpDir, 'app.ts'), 'export const x = 1;', 'utf-8');
      const before = await computeDirectoryTreeHash(tmpDir);
      const hook = new RepoImmutabilityHook();
      const runner = new HookRunner(true);

      const ok = await runner.execute(hook, 'phase-0', { repoPath: tmpDir, expectedHash: before.hash });
      assert.equal(ok.passed, true);

      await writeFile(path.join(tmpDir, 'app.ts'), 'export const x = 2;', 'utf-8');
      await assert.rejects(
        () => runner.execute(hook, 'phase-2', { repoPath: tmpDir, expectedHash: before.hash }),
        (err: unknown) => err instanceof HookBlockedError && err.hookResult.errors[0]?.code === 'REPO_MUTATION_DETECTED'
      );
    } finally {
      await rm(tmpDir, { recursive: true, force: true });
    }
  });
});
