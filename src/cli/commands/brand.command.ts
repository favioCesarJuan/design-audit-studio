import path from 'node:path';
import { runColorScienceEngine } from '../../engines/color-science.engine.js';
import { runDesignBriefWizard } from '../../engines/design-brief.engine.js';
import { runIconSystemEngine } from '../../engines/icon-system.engine.js';
import { runLightingShadowEngine } from '../../engines/lighting-shadow.engine.js';
import { runLogoVectorEngine } from '../../engines/logo-vector.engine.js';
import { logger } from '../logger.js';

export interface BrandCommandArgs {
  brief?: string;
  projectName?: string;
  out?: string;
}

export async function runBrandCommand(args: BrandCommandArgs): Promise<number> {
  const brief = await runDesignBriefWizard({ fromFile: args.brief, projectName: args.projectName, yes: true });
  const outDir = path.resolve(args.out ?? `.studio-runs/brand-${Date.now()}`);

  const colorOut = await runColorScienceEngine(outDir, brief);
  await runLightingShadowEngine(
    outDir,
    String(colorOut.tokens.color.light['surface']?.$value ?? '#FFFFFF'),
    String(colorOut.tokens.color.dark['surface']?.$value ?? '#141923')
  );
  const logos = await runLogoVectorEngine(
    outDir,
    brief,
    String(colorOut.tokens.color.light['brand']?.$value ?? '#1E3A8A'),
    String(colorOut.tokens.color.light['accent']?.$value ?? '#D97736')
  );
  await runIconSystemEngine(outDir, brief);

  logger.info(`Identidad y tokens generados en: ${outDir}`);
  logger.info(`Logo sheet: ${logos.constructionSheetHtmlPath}`);
  logger.info(`DESIGN.md:  ${colorOut.designMdPath}`);
  return 0;
}
