import { z } from 'zod';

export const LogoProposalSchema = z.object({
  id: z.string().min(1),
  conceptName: z.string().min(1),
  geometryType: z.enum(['monogram-grid', 'modular-emblem', 'editorial-wordmark']),
  primarySvgPath: z.string().min(1),
  monoDarkSvgPath: z.string().min(1),
  monoLightSvgPath: z.string().min(1),
  markOnlySvgPath: z.string().min(1),
  pngExports: z.array(z.string().min(1)).min(1),
  bytesOptimized: z.number().int().positive(),
});
export type LogoProposal = z.infer<typeof LogoProposalSchema>;

export const LogoPackageSchema = z.object({
  proposals: z.array(LogoProposalSchema).min(3),
  constructionSheetHtmlPath: z.string().min(1),
  faviconPackDir: z.string().min(1),
});
export type LogoPackage = z.infer<typeof LogoPackageSchema>;

export const IconAssetSchema = z.object({
  name: z.string().min(1),
  svgPath: z.string().min(1),
  bytes: z.number().int().positive(),
  viewBox: z.string().min(1),
});
export type IconAsset = z.infer<typeof IconAssetSchema>;

export const IconSetSchema = z.object({
  strokeWidth: z.number().positive(),
  viewBox: z.string().min(1),
  icons: z.array(IconAssetSchema).min(1),
  spritePath: z.string().min(1),
});
export type IconSet = z.infer<typeof IconSetSchema>;

export const ImageryBriefSchema = z.object({
  artDirectionPrompt: z.string().min(10),
  slots: z.array(
    z.object({
      slotId: z.string().min(1),
      aspectRatio: z.string().min(1),
      purpose: z.string().min(3),
      recommendedTool: z.enum(['image-generator', 'canva', 'svg-procedural']),
      prompt: z.string().min(10),
    })
  ).min(1),
});
export type ImageryBrief = z.infer<typeof ImageryBriefSchema>;
