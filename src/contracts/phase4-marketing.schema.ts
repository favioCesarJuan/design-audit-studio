import { z } from 'zod';
import { createSubagentOutputEnvelopeSchema, FindingSchema } from './common.schema.js';

export const SeoAuditSummarySchema = z.object({
  hasTitle: z.boolean(),
  hasMetaDescription: z.boolean(),
  hasOpenGraph: z.boolean(),
  h1Count: z.number().int().nonnegative(),
  hasCanonicalOrLang: z.boolean(),
});

export const Phase4PayloadSchema = z.object({
  marketingScore: z.number().min(0).max(100),
  valuePropClarityScore: z.number().min(0).max(100),
  ctaEffectivenessScore: z.number().min(0).max(100),
  seoSummary: SeoAuditSummarySchema,
  detectedCtas: z.array(z.string()),
  findings: z.array(FindingSchema),
});

export const Phase4ArtifactSchema = createSubagentOutputEnvelopeSchema(Phase4PayloadSchema);
export type Phase4Payload = z.infer<typeof Phase4PayloadSchema>;
export type Phase4Artifact = z.infer<typeof Phase4ArtifactSchema>;
