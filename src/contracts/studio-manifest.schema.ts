import { z } from 'zod';
import { ModelAssignmentSchema, RoutingModeSchema } from './common.schema.js';

export const StudioStageRecordSchema = z.object({
  stage: z.string().min(1),
  agentId: z.string().min(1),
  status: z.enum(['completed', 'failed']),
  artifactPath: z.string().min(1),
  sha256: z.string().length(64),
  modelAssignment: ModelAssignmentSchema.optional(),
  hooksPassed: z.array(z.string()),
  completedAt: z.string().datetime(),
});

export const StudioRunManifestSchema = z.object({
  version: z.literal('2.0.0'),
  runId: z.string().min(1),
  projectName: z.string().min(1),
  routingMode: RoutingModeSchema,
  startedAt: z.string().datetime(),
  completedAt: z.string().datetime().optional(),
  stages: z.array(StudioStageRecordSchema),
  deliverables: z.object({
    briefPath: z.string(),
    designMdPath: z.string(),
    tokensJsonPath: z.string(),
    variablesCssPath: z.string(),
    elevationCssPath: z.string(),
    motionCssPath: z.string(),
    workbenchHtmlPath: z.string(),
    variantPaths: z.array(z.string()),
    logoSheetPath: z.string().optional(),
    campaignKitPath: z.string().optional(),
    reelMp4Path: z.string().optional(),
  }).optional(),
});
export type StudioRunManifest = z.infer<typeof StudioRunManifestSchema>;
