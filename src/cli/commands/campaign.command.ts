import path from 'node:path';
import { runCampaignKitEngine } from '../../engines/campaign-kit.engine.js';
import { runColorScienceEngine } from '../../engines/color-science.engine.js';
import { runDesignBriefWizard } from '../../engines/design-brief.engine.js';
import { logger } from '../logger.js';

export interface CampaignCommandArgs {
  brief?: string;
  projectName?: string;
  out?: string;
}

export async function runCampaignCommand(args: CampaignCommandArgs): Promise<number> {
  const brief = await runDesignBriefWizard({ fromFile: args.brief, projectName: args.projectName, yes: true });
  const outDir = path.resolve(args.out ?? `.studio-runs/campaign-${Date.now()}`);
  const colorOut = await runColorScienceEngine(outDir, brief);
  const camp = await runCampaignKitEngine(outDir, brief, colorOut.tokens);
  logger.info(`Campaña multicanal generada en ${path.dirname(camp.ogImagePath)}`);
  logger.info(`OpenGraph: ${camp.ogImagePath}`);
  logger.info(`Email HTML: ${camp.emailHtmlPath}`);
  return 0;
}
