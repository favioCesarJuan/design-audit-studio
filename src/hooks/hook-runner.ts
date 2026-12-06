export type HookName =
  | 'pre-phase'
  | 'post-subagent'
  | 'schema-validator'
  | 'skill-security-gate'
  | 'evidence-verifier'
  | 'repo-immutability'
  | 'brief-gate'
  | 'color-apca-wcag-gate'
  | 'lighting-motion-budget'
  | 'svg-asset-integrity'
  | 'anti-slop-design-gate'
  | 'responsive-media-gate';

export interface HookErrorDetail {
  code: string;
  message: string;
  path?: string;
}

export interface HookResult {
  hookName: HookName;
  phase: string;
  passed: boolean;
  timestamp: string;
  errors: HookErrorDetail[];
  metrics?: Record<string, number>;
}

export interface DeterministicHook<TInput> {
  readonly name: HookName;
  run(phase: string, input: TInput): Promise<HookResult>;
}

export class HookBlockedError extends Error {
  public readonly exitCode: number;
  public readonly hookResult: HookResult;

  constructor(hookResult: HookResult, exitCode = 2) {
    const summary = hookResult.errors.map((e) => `[${e.code}] ${e.message}`).join('; ');
    super(`Hook "${hookResult.hookName}" blocked phase "${hookResult.phase}": ${summary}`);
    this.name = 'HookBlockedError';
    this.exitCode = exitCode;
    this.hookResult = hookResult;
  }
}

export class HookRunner {
  constructor(private readonly strictMode = true) {}

  async execute<TInput>(hook: DeterministicHook<TInput>, phase: string, input: TInput, exitCodeOnFail = 2): Promise<HookResult> {
    const result = await hook.run(phase, input);
    if (!result.passed && this.strictMode) {
      throw new HookBlockedError(result, exitCodeOnFail);
    }
    return result;
  }
}
