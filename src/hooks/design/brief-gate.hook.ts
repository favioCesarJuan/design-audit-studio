import { DesignBriefSchema, type DesignBrief } from '../../contracts/design-brief.schema.js';
import type { DeterministicHook, HookErrorDetail, HookResult } from '../hook-runner.js';

export interface BriefGateInput {
  brief: DesignBrief;
}

export class BriefGateHook implements DeterministicHook<BriefGateInput> {
  readonly name = 'brief-gate' as const;

  async run(phase: string, input: BriefGateInput): Promise<HookResult> {
    const errors: HookErrorDetail[] = [];
    const parsed = DesignBriefSchema.safeParse(input.brief);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        errors.push({
          code: 'INVALID_DESIGN_BRIEF',
          message: `${issue.path.join('.') || 'brief'}: ${issue.message}`,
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
