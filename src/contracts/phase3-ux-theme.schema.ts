import { z } from 'zod';
import { createSubagentOutputEnvelopeSchema, FindingSchema } from './common.schema.js';

export const ContrastCheckSchema = z.object({
  pairName: z.string().min(1),
  foreground: z.string().min(1),
  background: z.string().min(1),
  ratio: z.number().positive(),
  passesNormalAA: z.boolean(),
  passesLargeAA: z.boolean(),
});

export const Phase3PayloadSchema = z.object({
  uxArtScore: z.number().min(0).max(100),
  polishThemeScore: z.number().min(0).max(100),
  matchedArchetype: z.string().min(1),
  designReferences: z.array(z.string()).min(1),
  artDirectionSummary: z.string().min(1),
  detectedIssuesSummary: z.object({
    missingFocusVisible: z.boolean(),
    inconsistentSpacingDetected: z.boolean(),
    missingTabularNums: z.boolean(),
    lowContrastPairsCount: z.number().int().nonnegative(),
    antiSlopFloorCount: z.number().int().nonnegative().optional(),
    antiSlopReflexCount: z.number().int().nonnegative().optional(),
    antiSlopFinishCount: z.number().int().nonnegative().optional(),
    antiSlopGatesTriggered: z.array(z.string()).optional(),
  }),
  proposedThemeContrastChecks: z.array(ContrastCheckSchema).min(1),
  themeFilesGenerated: z.object({
    tokensJsonPath: z.string().min(1),
    variablesCssPath: z.string().min(1),
  }),
  findings: z.array(FindingSchema),
});

export const Phase3ArtifactSchema = createSubagentOutputEnvelopeSchema(Phase3PayloadSchema);
export type Phase3Payload = z.infer<typeof Phase3PayloadSchema>;
export type Phase3Artifact = z.infer<typeof Phase3ArtifactSchema>;
