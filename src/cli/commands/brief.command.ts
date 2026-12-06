import path from 'node:path';
import { logger } from '../../cli/logger.js';
import type { BriefLocale } from '../../contracts/design-brief.schema.js';
import { runDesignBriefWizard, saveDesignBrief } from '../../engines/design-brief.engine.js';

export interface BriefCommandArgs {
  out?: string;
  projectName?: string;
  vertical?: string;
  locale?: BriefLocale;
  yes?: boolean;
  fromFile?: string;
}

export async function runBriefCommand(args: BriefCommandArgs): Promise<number> {
  const brief = await runDesignBriefWizard({
    projectName: args.projectName,
    vertical: args.vertical,
    locale: args.locale,
    yes: args.yes,
    fromFile: args.fromFile,
  });
  const outPath = path.resolve(args.out ?? `.studio-runs/brief-${Date.now()}.json`);
  await saveDesignBrief(outPath, brief);
  logger.info(`Design Brief guardado y validado: ${outPath}`);
  return 0;
}
