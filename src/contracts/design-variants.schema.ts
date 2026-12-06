import { z } from 'zod';
import { TargetFrameworkSchema } from './design-brief.schema.js';

export const SectionSpecSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(['header', 'hero', 'showcase', 'features', 'data-proof', 'timeline', 'cta', 'footer']),
  pattern21st: z.string().optional(),
  title: z.string().min(1),
  layoutNotes: z.string().min(3),
});
export type SectionSpec = z.infer<typeof SectionSpecSchema>;

export const DesignVariantSchema = z.object({
  variantId: z.enum(['a', 'b', 'c']),
  label: z.string().min(1),
  aestheticDirection: z.string().min(5),
  entryHtmlPath: z.string().min(1),
  stylesheetPath: z.string().min(1),
  frameworkExports: z.array(
    z.object({
      framework: TargetFrameworkSchema,
      filePath: z.string().min(1),
    })
  ),
  sections: z.array(SectionSpecSchema).min(4),
  preservedInvariants: z.array(z.string()),
});
export type DesignVariant = z.infer<typeof DesignVariantSchema>;

export const ComponentArtifactSchema = z.object({
  name: z.string().min(1),
  sourcePattern: z.string().min(1),
  sanitizedFrom21st: z.boolean(),
  files: z.array(z.string().min(1)).min(1),
  statesSheetPath: z.string().min(1),
  coveredStates: z.array(z.string().min(1)).min(6),
});
export type ComponentArtifact = z.infer<typeof ComponentArtifactSchema>;
