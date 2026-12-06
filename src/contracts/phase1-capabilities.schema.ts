import { z } from 'zod';
import { createSubagentOutputEnvelopeSchema } from './common.schema.js';

export const SecurityDecisionSchema = z.enum(['APPROVED', 'WARN_RESTRICTED', 'BLOCKED']);
export type SecurityDecision = z.infer<typeof SecurityDecisionSchema>;

export const CapabilityEntrySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  kind: z.enum(['skill', 'hook', 'mcp']),
  sourcePath: z.string().min(1),
  riskScore: z.number().min(0).max(100),
  decision: SecurityDecisionSchema,
  triggeredRules: z.array(
    z.object({
      ruleId: z.string(),
      ruleName: z.string(),
      severity: z.enum(['critical', 'high', 'medium', 'low']),
      matchedSnippet: z.string(),
    })
  ),
  enabledForPhases: z.array(z.string()),
});
export type CapabilityEntry = z.infer<typeof CapabilityEntrySchema>;

export const Phase1PayloadSchema = z.object({
  scannedLocations: z.array(z.string()),
  totalDiscovered: z.number().int().nonnegative(),
  approvedCount: z.number().int().nonnegative(),
  blockedCount: z.number().int().nonnegative(),
  capabilities: z.array(CapabilityEntrySchema),
});

export const Phase1ArtifactSchema = createSubagentOutputEnvelopeSchema(Phase1PayloadSchema);
export type Phase1Payload = z.infer<typeof Phase1PayloadSchema>;
export type Phase1Artifact = z.infer<typeof Phase1ArtifactSchema>;
