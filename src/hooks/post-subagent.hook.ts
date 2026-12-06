import type { Finding } from '../contracts/common.schema.js';
import type { DeterministicHook, HookErrorDetail, HookResult } from './hook-runner.js';

export interface PostSubagentInput {
  elapsedMs: number;
  maxTimeoutMs: number;
  rawOutput: unknown;
  findings?: Finding[];
}

const PLACEHOLDER_REGEX = /\b(TODO|TBD|FIXME|lorem\s+ipsum|placeholder)\b/i;

export class PostSubagentHook implements DeterministicHook<PostSubagentInput> {
  readonly name = 'post-subagent' as const;

  async run(phase: string, input: PostSubagentInput): Promise<HookResult> {
    const errors: HookErrorDetail[] = [];

    if (input.elapsedMs > input.maxTimeoutMs) {
      errors.push({
        code: 'SUBAGENT_TIMEOUT_EXCEEDED',
        message: `Subagent execution took ${input.elapsedMs}ms, exceeding limit ${input.maxTimeoutMs}ms.`,
      });
    }

    if (input.rawOutput === null || input.rawOutput === undefined || typeof input.rawOutput !== 'object') {
      errors.push({
        code: 'EMPTY_OR_NON_OBJECT_OUTPUT',
        message: 'Subagent returned empty or non-object output.',
      });
    }

    if (input.findings) {
      const seenIds = new Set<string>();
      for (const f of input.findings) {
        if (seenIds.has(f.id)) {
          errors.push({
            code: 'DUPLICATE_FINDING_ID',
            message: `Duplicate finding ID "${f.id}" detected.`,
          });
        }
        seenIds.add(f.id);

        const textFields = [f.title, f.description, f.domainImpact, f.recommendation];
        for (const text of textFields) {
          if (PLACEHOLDER_REGEX.test(text)) {
            errors.push({
              code: 'PLACEHOLDER_TEXT_DETECTED',
              message: `Finding "${f.id}" contains forbidden placeholder text: "${text.slice(0, 60)}".`,
            });
          }
        }
      }
    }

    return {
      hookName: this.name,
      phase,
      passed: errors.length === 0,
      timestamp: new Date().toISOString(),
      errors,
      metrics: {
        elapsedMs: input.elapsedMs,
        findingsCount: input.findings?.length ?? 0,
      },
    };
  }
}
