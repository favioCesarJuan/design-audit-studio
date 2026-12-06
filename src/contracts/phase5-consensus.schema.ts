import { z } from 'zod';
import { createSubagentOutputEnvelopeSchema, FindingSchema, SubagentIdSchema } from './common.schema.js';

export const ConflictResolutionSchema = z.object({
  conflictId: z.string().min(1),
  topic: z.string().min(1),
  affectedTarget: z.string().min(1),
  parties: z.array(
    z.object({
      agentId: SubagentIdSchema,
      findingId: z.string().min(1),
      position: z.string().min(1),
    })
  ).min(2),
  arbitrationRuleApplied: z.string().min(1),
  consensusDecision: z.string().min(1),
  winningApproach: z.string().min(1),
  supersededFindingIds: z.array(z.string()),
});
export type ConflictResolution = z.infer<typeof ConflictResolutionSchema>;

export const Phase5PayloadSchema = z.object({
  totalFindingsReviewed: z.number().int().nonnegative(),
  conflictsDetected: z.number().int().nonnegative(),
  resolutions: z.array(ConflictResolutionSchema),
  unifiedFindings: z.array(FindingSchema),
});

export const Phase5ArtifactSchema = createSubagentOutputEnvelopeSchema(Phase5PayloadSchema);
export type Phase5Payload = z.infer<typeof Phase5PayloadSchema>;
export type Phase5Artifact = z.infer<typeof Phase5ArtifactSchema>;
