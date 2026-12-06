import { z } from 'zod';
import { EffortSchema, EvidenceRefSchema, ModelAssignmentSchema, RoutingModeSchema, SeveritySchema, SubagentIdSchema } from './common.schema.js';

export const ActionTaskSchema = z.object({
  actionId: z.string().min(1),
  horizon: z.enum(['H1-immediate', 'H2-optimization', 'H3-design-system']),
  title: z.string().min(1),
  priorityScore: z.number().positive(),
  severity: SeveritySchema,
  effort: EffortSchema,
  ownerDiscipline: SubagentIdSchema,
  relatedFindingIds: z.array(z.string().min(1)).min(1),
  targetFilesOrSelectors: z.array(z.string().min(1)).min(1),
  concreteChange: z.string().min(1),
  definitionOfDone: z.string().min(1),
  evidence: z.array(EvidenceRefSchema).min(1),
});
export type ActionTask = z.infer<typeof ActionTaskSchema>;

export const ActionPlanJsonSchema = z.object({
  version: z.literal('1.0.0'),
  runId: z.string().min(1),
  projectName: z.string().min(1),
  generatedAt: z.string().datetime(),
  overallScore: z.number().min(0).max(100),
  scorecard: z.object({
    functionalQa: z.number().min(0).max(100),
    displayedData: z.number().min(0).max(100),
    requestedData: z.number().min(0).max(100),
    uxArt: z.number().min(0).max(100),
    polishTheme: z.number().min(0).max(100),
    marketingSeo: z.number().min(0).max(100),
  }),
  tasks: z.array(ActionTaskSchema),
});
export type ActionPlanJson = z.infer<typeof ActionPlanJsonSchema>;

export const PhaseStatusRecordSchema = z.object({
  phase: z.string().min(1),
  status: z.enum(['completed', 'failed']),
  artifactPath: z.string().min(1),
  sha256: z.string().length(64),
  modelAssignment: ModelAssignmentSchema.optional(),
  hooksPassed: z.array(z.string()),
  completedAt: z.string().datetime(),
});

export const RunManifestSchema = z.object({
  version: z.literal('1.0.0'),
  runId: z.string().min(1),
  routingMode: RoutingModeSchema,
  mode: z.enum(['static', 'live', 'hybrid']),
  repoPath: z.string().nullable(),
  targetUrl: z.string().nullable(),
  startedAt: z.string().datetime(),
  completedAt: z.string().datetime().optional(),
  repoTreeHashBefore: z.string().optional(),
  repoTreeHashAfter: z.string().optional(),
  phases: z.array(PhaseStatusRecordSchema),
  deliverables: z.object({
    auditReportMd: z.string(),
    auditReportHtml: z.string(),
    actionPlanMd: z.string(),
    actionPlanJson: z.string(),
    themeTokensJson: z.string(),
    themeVariablesCss: z.string(),
  }).optional(),
});
export type RunManifest = z.infer<typeof RunManifestSchema>;
