import { z } from 'zod';

export const SubagentIdSchema = z.enum([
  'orchestrator',
  'domain-specialist',
  'capability-scout',
  'functional-data-qa',
  'ux-ui-art-director',
  'design-polish-themer',
  'marketing-strategist',
  'creative-director',
  'inspiration-researcher',
  'color-token-scientist',
  'lighting-shadow-specialist',
  'brand-logo-architect',
  'icon-imagery-artisan',
  'layout-section-architect',
  'component-engineer',
  'motion-animation-choreographer',
  'video-reel-producer',
  'campaign-template-designer',
  'responsive-qa-critic',
]);
export type SubagentId = z.infer<typeof SubagentIdSchema>;

export const FindingCategorySchema = z.enum([
  'domain',
  'functional',
  'displayed-data',
  'requested-data',
  'ux-flow',
  'accessibility',
  'art-polish',
  'marketing-copy',
  'seo',
]);
export type FindingCategory = z.infer<typeof FindingCategorySchema>;

export const SeveritySchema = z.enum(['critical', 'high', 'medium', 'low']);
export type Severity = z.infer<typeof SeveritySchema>;

export const EffortSchema = z.enum(['xs', 's', 'm', 'l']);
export type Effort = z.infer<typeof EffortSchema>;

export const EvidenceRefSchema = z.object({
  type: z.enum(['file-line', 'dom-selector', 'network-trace', 'computed-style', 'screenshot']),
  target: z.string().min(1),
  routeOrPath: z.string().min(1),
  snippetOrValue: z.string().min(1),
  screenshotPath: z.string().optional(),
});
export type EvidenceRef = z.infer<typeof EvidenceRefSchema>;

export const FindingSchema = z.object({
  id: z.string().min(1),
  agentId: SubagentIdSchema,
  category: FindingCategorySchema,
  severity: SeveritySchema,
  title: z.string().min(3),
  description: z.string().min(5),
  domainImpact: z.string().min(5),
  recommendation: z.string().min(5),
  effort: EffortSchema,
  impactScore: z.number().min(1).max(10),
  confidenceScore: z.number().min(1).max(10),
  evidence: z.array(EvidenceRefSchema).min(1),
  affectedTargets: z.array(z.string().min(1)).min(1),
});
export type Finding = z.infer<typeof FindingSchema>;

export const DomainDigestSchema = z.object({
  projectName: z.string().min(1),
  vertical: z.string().min(1),
  businessModel: z.string().min(1),
  targetIcp: z.string().min(1),
  coreJtbd: z.array(z.string().min(1)).min(1),
});
export type DomainDigest = z.infer<typeof DomainDigestSchema>;

export const RoutingModeSchema = z.enum(['auto', 'hydrogen-only', 'argon-only']);
export type RoutingMode = z.infer<typeof RoutingModeSchema>;

export const ModelTierSchema = z.enum(['argon', 'hydrogen']);
export type ModelTier = z.infer<typeof ModelTierSchema>;

export const ModelAssignmentSchema = z.object({
  routingMode: RoutingModeSchema,
  modelTier: ModelTierSchema,
  modelId: z.enum(['gemini-4-argon', 'gemini-4-hydrogen']),
  effortLevel: z.enum(['medium', 'high']),
  technicalHelperTier: z.literal('hydrogen').optional(),
  rationale: z.string().min(1),
});
export type ModelAssignment = z.infer<typeof ModelAssignmentSchema>;

export function createSubagentOutputEnvelopeSchema<T extends z.ZodTypeAny>(payloadSchema: T) {
  return z.object({
    agentId: SubagentIdSchema,
    phase: z.string().min(1),
    generatedAt: z.string().datetime(),
    executionMode: z.enum(['heuristic-deterministic', 'llm-assisted']),
    modelAssignment: ModelAssignmentSchema,
    payload: payloadSchema,
  });
}

export interface SubagentInputEnvelope<TContext> {
  runId: string;
  phase: string;
  domainDigest: DomainDigest | null;
  modelAssignment: ModelAssignment;
  context: TContext;
}

export interface SubagentOutputEnvelope<TPayload> {
  agentId: SubagentId;
  phase: string;
  generatedAt: string;
  executionMode: 'heuristic-deterministic' | 'llm-assisted';
  modelAssignment: ModelAssignment;
  payload: TPayload;
}
