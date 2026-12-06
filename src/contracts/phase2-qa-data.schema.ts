import { z } from 'zod';
import { createSubagentOutputEnvelopeSchema, FindingSchema } from './common.schema.js';

export const AuditedFormFieldSchema = z.object({
  formIdOrSelector: z.string().min(1),
  route: z.string().min(1),
  fieldName: z.string().min(1),
  inputType: z.string().min(1),
  labelText: z.string().nullable(),
  isRequired: z.boolean(),
  domainJustification: z.enum([
    'essential',
    'justified-optional',
    'redundant',
    'excessive-friction',
    'privacy-overreach',
  ]),
  hasInlineValidation: z.boolean(),
  hasHelpfulErrorMessage: z.boolean(),
  hasSmartDefaultOrAutocomplete: z.boolean(),
  findingRef: z.string().optional(),
  recommendation: z.string().min(1),
});
export type AuditedFormField = z.infer<typeof AuditedFormFieldSchema>;

export const DisplayedDataViewAuditSchema = z.object({
  routeOrComponent: z.string().min(1),
  itemsPerBlock: z.number().int().nonnegative(),
  hasClearUnitsAndFormatting: z.boolean(),
  hasLoadingState: z.boolean(),
  hasEmptyState: z.boolean(),
  hasErrorState: z.boolean(),
  exposesRawInternalIds: z.boolean(),
  score: z.number().min(0).max(100),
});
export type DisplayedDataViewAudit = z.infer<typeof DisplayedDataViewAuditSchema>;

export const FunctionalCheckResultSchema = z.object({
  checkName: z.string().min(1),
  route: z.string().min(1),
  viewport: z.enum(['desktop-1440x900', 'mobile-390x844', 'static-ast']),
  status: z.enum(['pass', 'fail', 'warn']),
  details: z.string().min(1),
});

export const Phase2PayloadSchema = z.object({
  functionalScore: z.number().min(0).max(100),
  displayedDataScore: z.number().min(0).max(100),
  requestedDataScore: z.number().min(0).max(100),
  functionalChecks: z.array(FunctionalCheckResultSchema).min(1),
  displayedDataAudits: z.array(DisplayedDataViewAuditSchema),
  requestedDataFields: z.array(AuditedFormFieldSchema),
  findings: z.array(FindingSchema),
});

export const Phase2ArtifactSchema = createSubagentOutputEnvelopeSchema(Phase2PayloadSchema);
export type Phase2Payload = z.infer<typeof Phase2PayloadSchema>;
export type Phase2Artifact = z.infer<typeof Phase2ArtifactSchema>;
