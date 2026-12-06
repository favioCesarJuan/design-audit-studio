import { access } from 'node:fs/promises';
import path from 'node:path';
import type { RunManifest } from '../contracts/deliverables.schema.js';
import { sha256File } from '../utils/hash.js';
import type { DeterministicHook, HookErrorDetail, HookResult } from './hook-runner.js';

export interface PrePhaseInput {
  runDir: string;
  manifest: RunManifest;
  requiredPredecessorPhases: string[];
}

export class PrePhaseHook implements DeterministicHook<PrePhaseInput> {
  readonly name = 'pre-phase' as const;

  async run(phase: string, input: PrePhaseInput): Promise<HookResult> {
    const errors: HookErrorDetail[] = [];

    for (const reqPhase of input.requiredPredecessorPhases) {
      const record = input.manifest.phases.find((p) => p.phase === reqPhase && p.status === 'completed');
      if (!record) {
        errors.push({
          code: 'MISSING_PREDECESSOR_PHASE',
          message: `Required predecessor phase "${reqPhase}" is not completed.`,
        });
        continue;
      }

      const fullArtifactPath = path.resolve(input.runDir, record.artifactPath);
      try {
        await access(fullArtifactPath);
        const actualHash = await sha256File(fullArtifactPath);
        if (actualHash !== record.sha256) {
          errors.push({
            code: 'ARTIFACT_HASH_MISMATCH',
            message: `Artifact "${record.artifactPath}" SHA-256 mismatch (expected ${record.sha256}, got ${actualHash}).`,
            path: record.artifactPath,
          });
        }
      } catch {
        errors.push({
          code: 'ARTIFACT_FILE_MISSING',
          message: `Artifact file "${record.artifactPath}" does not exist on disk.`,
          path: record.artifactPath,
        });
      }
    }

    return {
      hookName: this.name,
      phase,
      passed: errors.length === 0,
      timestamp: new Date().toISOString(),
      errors,
      metrics: { checkedPredecessors: input.requiredPredecessorPhases.length },
    };
  }
}
