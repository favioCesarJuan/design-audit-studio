import type { ApcaContrastCheck, DtcgTokens } from '../../contracts/design-tokens.schema.js';
import type { DeterministicHook, HookErrorDetail, HookResult } from '../hook-runner.js';

export interface ColorApcaWcagInput {
  tokens: DtcgTokens;
  contrastChecks: ApcaContrastCheck[];
  variablesCssContent: string;
}

const CREAM_RE = /#(?:faf8f5|fbf9f5|fdfbf7|f5f2eb|faf7f2|fffdf7)\b/i;

export class ColorApcaWcagGateHook implements DeterministicHook<ColorApcaWcagInput> {
  readonly name = 'color-apca-wcag-gate' as const;

  async run(phase: string, input: ColorApcaWcagInput): Promise<HookResult> {
    const errors: HookErrorDetail[] = [];

    for (const chk of input.contrastChecks) {
      if (!chk.passesWcagAA) {
        errors.push({
          code: 'WCAG_AA_CONTRAST_FAIL',
          message: `Pair "${chk.pairName}" (${chk.foreground} on ${chk.background}) has ratio ${chk.wcagRatio}:1 (< 4.5:1).`,
        });
      }
      if (!chk.passesApcaUi) {
        errors.push({
          code: 'APCA_UI_CONTRAST_FAIL',
          message: `Pair "${chk.pairName}" has APCA Lc=${chk.apcaLc} (|Lc| < 60).`,
        });
      }
    }

    if (!/:focus-visible\b/.test(input.variablesCssContent)) {
      errors.push({
        code: 'MISSING_FOCUS_VISIBLE',
        message: 'Generated variables.css must include :focus-visible outline rules.',
      });
    }
    if (!/tabular-nums/.test(input.variablesCssContent)) {
      errors.push({
        code: 'MISSING_TABULAR_NUMS',
        message: 'Generated variables.css must include .tabular-nums rule.',
      });
    }
    if (CREAM_RE.test(input.variablesCssContent) || CREAM_RE.test(JSON.stringify(input.tokens))) {
      errors.push({
        code: 'FORBIDDEN_CREAM_HEX',
        message: 'Generic AI cream background hex detected in generated tokens.',
      });
    }

    return {
      hookName: this.name,
      phase,
      passed: errors.length === 0,
      timestamp: new Date().toISOString(),
      errors,
      metrics: { checkedPairs: input.contrastChecks.length },
    };
  }
}
