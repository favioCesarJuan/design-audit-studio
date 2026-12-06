import path from 'node:path';
import { runComponentFactoryEngine } from '../../engines/component-factory.engine.js';
import { runDesignBriefWizard } from '../../engines/design-brief.engine.js';
import { logger } from '../logger.js';

export interface ComponentCommandArgs {
  name?: string;
  brief?: string;
  source?: string;
  out?: string;
}

export async function runComponentCommand(args: ComponentCommandArgs): Promise<number> {
  const brief = await runDesignBriefWizard({ fromFile: args.brief, yes: true });
  const outDir = path.resolve(args.out ?? `.studio-runs/comp-${Date.now()}`);
  const artifact = await runComponentFactoryEngine(
    outDir,
    args.name ?? 'action-button',
    args.source ?? '21st-sanitized',
    brief
  );
  logger.info(`Componente "${artifact.name}" generado en ${path.join(outDir, 'components', artifact.name)}`);
  logger.info(`Matriz de 8 estados: ${artifact.statesSheetPath}`);
  return 0;
}
