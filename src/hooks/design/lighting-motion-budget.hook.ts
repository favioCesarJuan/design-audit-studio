import type { DeterministicHook, HookErrorDetail, HookResult } from '../hook-runner.js';

export interface LightingMotionInput {
  elevationCssContent: string;
  motionCssContent: string;
}

export class LightingMotionBudgetHook implements DeterministicHook<LightingMotionInput> {
  readonly name = 'lighting-motion-budget' as const;

  async run(phase: string, input: LightingMotionInput): Promise<HookResult> {
    const errors: HookErrorDetail[] = [];

    if (/box-shadow\s*:\s*0(?:px)?\s+0(?:px)?\s+\d+px/i.test(input.elevationCssContent)) {
      errors.push({
        code: 'CENTERED_GLOW_FORBIDDEN',
        message: 'Centered neon glow box-shadow (0 0 Npx) is forbidden in elevation tokens.',
      });
    }
    if (/filter\s*:\s*[^;]*blur\(\s*(?:[4-9]\d|\d{3,})px\s*\)/i.test(input.elevationCssContent)) {
      errors.push({
        code: 'EXCESSIVE_BLUR_FORBIDDEN',
        message: 'Excessive GPU blur (>= 40px) is forbidden.',
      });
    }
    if (/(?:transition|transition-property)\s*:\s*all\b/i.test(input.motionCssContent)) {
      errors.push({
        code: 'TRANSITION_ALL_FORBIDDEN',
        message: 'transition: all is forbidden; animate only transform and opacity.',
      });
    }
    if (!/@media[^{]*prefers-reduced-motion\s*:\s*reduce/i.test(input.motionCssContent)) {
      errors.push({
        code: 'MISSING_REDUCED_MOTION',
        message: 'motion.css must enforce @media (prefers-reduced-motion: reduce).',
      });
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
