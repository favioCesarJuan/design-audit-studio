import path from 'node:path';
import type { VideoFormat } from '../../contracts/reel-campaign.schema.js';
import { runColorScienceEngine } from '../../engines/color-science.engine.js';
import { runDesignBriefWizard } from '../../engines/design-brief.engine.js';
import { runReelProductionEngine } from '../../engines/reel-storyboard.engine.js';
import { logger } from '../logger.js';

export interface ReelCommandArgs {
  brief?: string;
  projectName?: string;
  format?: VideoFormat;
  engine?: 'auto' | 'remotion' | 'ffmpeg';
  burnCaptions?: boolean;
  out?: string;
}

export async function runReelCommand(args: ReelCommandArgs): Promise<number> {
  const brief = await runDesignBriefWizard({ fromFile: args.brief, projectName: args.projectName, yes: true });
  const outDir = path.resolve(args.out ?? `.studio-runs/reel-${Date.now()}`);
  const colorOut = await runColorScienceEngine(outDir, brief);
  const res = await runReelProductionEngine(outDir, brief, colorOut.tokens, {
    format: args.format ?? '9x16',
    engine: args.engine ?? 'auto',
    burnCaptions: args.burnCaptions,
  });
  logger.info(`Reel generado (${res.renderResult.engineUsed}): ${res.renderResult.mp4Path}`);
  logger.info(`Subtítulos SRT: ${res.renderResult.srtPath}`);
  return 0;
}
