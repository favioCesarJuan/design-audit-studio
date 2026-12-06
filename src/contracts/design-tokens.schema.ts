import { z } from 'zod';

export const ApcaContrastCheckSchema = z.object({
  pairName: z.string().min(1),
  foreground: z.string().min(1),
  background: z.string().min(1),
  wcagRatio: z.number().positive(),
  apcaLc: z.number(),
  passesWcagAA: z.boolean(),
  passesApcaUi: z.boolean(),
  passesApcaBody: z.boolean(),
});
export type ApcaContrastCheck = z.infer<typeof ApcaContrastCheckSchema>;

export const DtcgTokenEntrySchema = z.object({
  $value: z.union([z.string(), z.number(), z.record(z.unknown())]),
  $type: z.string().min(1),
  $description: z.string().optional(),
});

export const DtcgTokensSchema = z.object({
  $schema: z.string().min(1),
  archetype: z.string().min(1),
  harmony: z.string().min(1),
  color: z.object({
    light: z.record(DtcgTokenEntrySchema),
    dark: z.record(DtcgTokenEntrySchema),
    scale: z.record(DtcgTokenEntrySchema).optional(),
  }),
  typography: z.record(DtcgTokenEntrySchema),
  spacing: z.record(DtcgTokenEntrySchema),
  radius: z.record(DtcgTokenEntrySchema),
});
export type DtcgTokens = z.infer<typeof DtcgTokensSchema>;

export const ElevationLevelSchema = z.object({
  level: z.number().int().min(0).max(5),
  lightShadow: z.string().min(1),
  darkSurfaceHex: z.string().min(1),
  darkSpecularBorder: z.string().min(1),
});

export const LightingElevationSchema = z.object({
  lightAngleDeg: z.number().min(0).max(360),
  tintHueOklch: z.number().min(0).max(360),
  levels: z.array(ElevationLevelSchema).min(6),
});
export type LightingElevation = z.infer<typeof LightingElevationSchema>;

export const MotionTokensSchema = z.object({
  durationsMs: z.object({
    instant: z.number().positive(),
    fast: z.number().positive(),
    base: z.number().positive(),
    editorial: z.number().positive(),
  }),
  easings: z.object({
    standard: z.string().min(1),
    exit: z.string().min(1),
    spring: z.string().min(1),
  }),
  tactilePressScale: z.number().min(0.95).max(0.995),
  reducedMotionEnforced: z.literal(true),
});
export type MotionTokens = z.infer<typeof MotionTokensSchema>;
