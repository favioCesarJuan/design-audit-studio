import { computeDirectoryTreeHash } from '../utils/hash.js';
import type { DeterministicHook, HookErrorDetail, HookResult } from './hook-runner.js';

export interface RepoImmutabilityInput {
  repoPath: string | null;
  expectedHash: string | null;
}

export class RepoImmutabilityHook implements DeterministicHook<RepoImmutabilityInput> {
  readonly name = 'repo-immutability' as const;

  async run(phase: string, input: RepoImmutabilityInput): Promise<HookResult> {
    const errors: HookErrorDetail[] = [];
    let currentHash: string | null = null;

    if (input.repoPath && input.expectedHash) {
      const tree = await computeDirectoryTreeHash(input.repoPath);
      currentHash = tree.hash;
      if (currentHash !== input.expectedHash) {
        errors.push({
          code: 'REPO_MUTATION_DETECTED',
          message: `Target repository "${input.repoPath}" was modified during read-only audit (expected hash ${input.expectedHash}, got ${currentHash}).`,
          path: input.repoPath,
        });
      }
    }

    return {
      hookName: this.name,
      phase,
      passed: errors.length === 0,
      timestamp: new Date().toISOString(),
      errors,
    };
  }
}
