import { z } from 'zod';

export const VideoFormatSchema = z.enum(['9x16', '16x9', '1x1']);
export type VideoFormat = z.infer<typeof VideoFormatSchema>;

export const ReelSceneSchema = z.object({
  sceneIndex: z.number().int().nonnegative(),
  role: z.enum(['hook', 'problem', 'showcase', 'metrics', 'cta']),
  durationSec: z.number().positive(),
  headline: z.string().min(2),
  captionText: z.string().min(2),
  visualCue: z.string().min(3),
  bRollPrompt: z.string().optional(),
});
export type ReelScene = z.infer<typeof ReelSceneSchema>;

export const ReelStoryboardSchema = z.object({
  slug: z.string().min(1),
  format: VideoFormatSchema,
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  fps: z.number().int().positive(),
  totalDurationSec: z.number().positive(),
  scenes: z.array(ReelSceneSchema).min(3),
});
export type ReelStoryboard = z.infer<typeof ReelStoryboardSchema>;

export const ReelRenderResultSchema = z.object({
  engineUsed: z.enum(['remotion-ffmpeg', 'resvg-ffmpeg']),
  mp4Path: z.string().min(1),
  srtPath: z.string().min(1),
  gifPreviewPath: z.string().optional(),
  aiBrollPromptsPath: z.string().min(1),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  codec: z.string().min(1),
  durationSec: z.number().positive(),
});
export type ReelRenderResult = z.infer<typeof ReelRenderResultSchema>;

export const CampaignKitSchema = z.object({
  slug: z.string().min(1),
  ogImagePath: z.string().min(1),
  carouselSlidePaths: z.array(z.string().min(1)).min(3),
  bannerPaths: z.array(z.string().min(1)).min(1),
  emailHtmlPath: z.string().min(1),
  canvaAutofillJsonPath: z.string().min(1),
});
export type CampaignKit = z.infer<typeof CampaignKitSchema>;
