import { z } from 'zod';
import { createSubagentOutputEnvelopeSchema, DomainDigestSchema, FindingSchema } from './common.schema.js';

export const SurfaceNodeSchema = z.object({
  routeOrFile: z.string().min(1),
  kind: z.enum(['landing', 'dashboard', 'form-flow', 'settings', 'api-endpoint', 'unknown']),
  detectedEntities: z.array(z.string()),
});

export const Phase0PayloadSchema = z.object({
  domainDigest: DomainDigestSchema,
  valuePropositionDetected: z.string().min(1),
  detectedTechStack: z.array(z.string()),
  surfaces: z.array(SurfaceNodeSchema).min(1),
  findings: z.array(FindingSchema),
});

export const Phase0ArtifactSchema = createSubagentOutputEnvelopeSchema(Phase0PayloadSchema);
export type Phase0Payload = z.infer<typeof Phase0PayloadSchema>;
export type Phase0Artifact = z.infer<typeof Phase0ArtifactSchema>;
