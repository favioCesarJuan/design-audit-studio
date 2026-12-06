import type { DeterministicHook, HookErrorDetail, HookResult } from '../hook-runner.js';

export interface ResponsiveMediaInput {
  stylesheets: Array<{ file: string; content: string }>;
  viewportOverflowCount: number;
  axeCriticalViolations: number;
  videoCheck?: {
    width: number;
    height: number;
    expectedWidth: number;
    expectedHeight: number;
    srtContent: string;
  };
}

export class ResponsiveMediaGateHook implements DeterministicHook<ResponsiveMediaInput> {
  readonly name = 'responsive-media-gate' as const;

  async run(phase: string, input: ResponsiveMediaInput): Promise<HookResult> {
    const errors: HookErrorDetail[] = [];

    for (const s of input.stylesheets) {
      if (/(?:min-|max-)?width\s*:\s*100vw\b/i.test(s.content)) {
        errors.push({
          code: 'VW_100_OVERFLOW_HAZARD',
          message: `Stylesheet "${s.file}" uses width: 100vw which causes horizontal overflow.`,
          path: s.file,
        });
      }
    }

    if (input.viewportOverflowCount > 0) {
      errors.push({
        code: 'VIEWPORT_HORIZONTAL_OVERFLOW',
        message: `Detected ${input.viewportOverflowCount} viewport(s) with horizontal overflow.`,
      });
    }

    if (input.axeCriticalViolations > 0) {
      errors.push({
        code: 'AXE_CRITICAL_VIOLATIONS',
        message: `Detected ${input.axeCriticalViolations} critical accessibility violation(s).`,
      });
    }

    if (input.videoCheck) {
      const v = input.videoCheck;
      if (v.width !== v.expectedWidth || v.height !== v.expectedHeight) {
        errors.push({
          code: 'VIDEO_RESOLUTION_MISMATCH',
          message: `Video resolution ${v.width}x${v.height} does not match expected ${v.expectedWidth}x${v.expectedHeight}.`,
        });
      }
      if (!v.srtContent.trim() || !v.srtContent.includes('-->')) {
        errors.push({
          code: 'VIDEO_CAPTIONS_INVALID',
          message: 'Video SRT captions file is empty or malformed.',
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
