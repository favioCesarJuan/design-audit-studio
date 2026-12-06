import { access } from 'node:fs/promises';
import path from 'node:path';
import { startWorkbenchServer } from '../../utils/workbench-server.js';
import { logger } from '../logger.js';

export interface WorkbenchCommandArgs {
  runDir?: string;
  serve?: boolean;
  port?: number;
}

export async function runWorkbenchCommand(args: WorkbenchCommandArgs): Promise<number> {
  if (!args.runDir) {
    logger.error('Debe especificar --run-dir <ruta>');
    return 1;
  }
  const resolved = path.resolve(args.runDir);
  const wbPath = path.join(resolved, 'workbench', 'index.html');
  try {
    await access(wbPath);
  } catch {
    logger.error(`No se encontró Workbench en ${wbPath}`);
    return 4;
  }

  if (args.serve) {
    const { url } = await startWorkbenchServer(resolved, args.port ?? 4173);
    logger.info(`Workbench servido en ${url} (Ctrl+C para detener)`);
    await new Promise(() => {});
  } else {
    logger.info(`Workbench HTML disponible en: ${wbPath}`);
  }
  return 0;
}
