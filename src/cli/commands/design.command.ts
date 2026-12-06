import path from 'node:path';
import type { RoutingMode } from '../../contracts/common.schema.js';
import type { BriefLocale } from '../../contracts/design-brief.schema.js';
import { runDesignBriefWizard } from '../../engines/design-brief.engine.js';
import { HookBlockedError } from '../../hooks/hook-runner.js';
import { runDesignPipeline } from '../../orchestrator/design-pipeline.engine.js';
import { logger } from '../logger.js';

export interface DesignCommandArgs {
  brief?: string;
  projectName?: string;
  vertical?: string;
  locale?: BriefLocale;
  out?: string;
  mode?: RoutingMode;
  withCampaign?: boolean;
  withReel?: boolean;
  burnCaptions?: boolean;
  liveQa?: boolean;
  yes?: boolean;
}

export async function runDesignCommand(args: DesignCommandArgs): Promise<number> {
  const brief = await runDesignBriefWizard({
    fromFile: args.brief,
    projectName: args.projectName,
    vertical: args.vertical,
    locale: args.locale,
    yes: args.yes ?? !args.brief,
  });

  const outDir = path.resolve(args.out ?? `.studio-runs/studio-${Date.now()}`);
  try {
    logger.info(`Iniciando Design Studio Pipeline (${args.mode ?? 'auto'}) -> ${outDir}`);
    const manifest = await runDesignPipeline({
      brief,
      outputDir: outDir,
      routingMode: args.mode ?? 'auto',
      withCampaign: args.withCampaign,
      withReel: args.withReel,
      burnCaptions: args.burnCaptions,
      runLiveQa: args.liveQa,
    });
    logger.info(`Diseño completado (${manifest.runId}).`);
    logger.info(`Workbench: ${manifest.deliverables?.workbenchHtmlPath ?? ''}`);
    logger.info(`DESIGN.md: ${manifest.deliverables?.designMdPath ?? ''}`);
    return 0;
  } catch (err) {
    if (err instanceof HookBlockedError) {
      logger.error(err.message);
      return err.exitCode;
    }
    logger.error(err instanceof Error ? err.message : String(err));
    return 5;
  }
}
