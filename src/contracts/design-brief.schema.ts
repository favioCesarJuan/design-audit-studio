import { z } from 'zod';

export const DeliverableKindSchema = z.enum([
  'web-variants',
  'components',
  'design-tokens',
  'brand-logo',
  'icons',
  'campaign-kit',
  'reel-video',
]);
export type DeliverableKind = z.infer<typeof DeliverableKindSchema>;

export const TargetFrameworkSchema = z.enum(['html-css-modules', 'astro', 'react-next']);
export type TargetFramework = z.infer<typeof TargetFrameworkSchema>;

export const BrandPersonalitySchema = z.enum([
  'editorial-architectural',
  'technical-precision',
  'expressive-warm',
  'clinical-serene',
  'brutalist-minimal',
]);
export type BrandPersonality = z.infer<typeof BrandPersonalitySchema>;

export const BriefLocaleSchema = z.enum(['es', 'en', 'it', 'fr', 'pt', 'de']);
export type BriefLocale = z.infer<typeof BriefLocaleSchema>;

export const DesignBriefSchema = z.object({
  version: z.literal('1.0.0').default('1.0.0'),
  projectName: z.string().min(2),
  vertical: z.string().min(2),
  locale: BriefLocaleSchema.optional(),
  enableScrollMotion: z.boolean().optional(),
  summary: z.string().min(10),
  targetAudience: z.string().min(5),
  brandPersonality: BrandPersonalitySchema,
  designInvariants: z.array(z.string().min(3)).min(1),
  nonGoals: z.array(z.string().min(3)).min(1),
  deliverables: z.array(DeliverableKindSchema).min(1),
  targetFrameworks: z.array(TargetFrameworkSchema).min(1),
  colorSeed: z.string().regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/).optional(),
  referencesLiked: z.array(z.string().min(1)).default([]),
  referencesRejected: z.array(z.string().min(1)).default([]),
  constraints: z.array(z.string().min(2)).min(1),
  interviewCompleted: z.boolean().default(true),
  createdAt: z.string().datetime(),
});
export type DesignBrief = z.infer<typeof DesignBriefSchema>;
