import type { z } from 'zod';
import type { DeterministicHook, HookErrorDetail, HookResult } from './hook-runner.js';

export interface SchemaValidatorInput<T> {
  schema: z.ZodType<T>;
  data: unknown;
}

export class SchemaValidatorHook<T> implements DeterministicHook<SchemaValidatorInput<T>> {
  readonly name = 'schema-validator' as const;

  async run(phase: string, input: SchemaValidatorInput<T>): Promise<HookResult> {
    const parsed = input.schema.safeParse(input.data);
    const errors: HookErrorDetail[] = [];

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        errors.push({
          code: 'SCHEMA_VALIDATION_FAILED',
          message: issue.message,
          path: issue.path.join('.'),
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
