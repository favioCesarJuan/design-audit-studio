import { access, copyFile, mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { logger } from '../logger.js';

export async function runApplyThemeCommand(args: {
  runDir?: string;
  repo?: string;
  confirm?: boolean;
}): Promise<number> {
  if (!args.runDir || !args.repo) {
    logger.error('Debe especificar --run-dir <ruta> y --repo <ruta>.');
    return 1;
  }
  if (!args.confirm) {
    logger.error('Operación bloqueada: agregue --confirm para aplicar theme.variables.css al repositorio objetivo.');
    return 1;
  }

  const runDir = path.resolve(args.runDir);
  const repoDir = path.resolve(args.repo);
  const sourceCss = path.join(runDir, 'theme', 'theme.variables.css');
  const destCss = path.join(repoDir, 'pas-theme.variables.css');

  try {
    await readFile(sourceCss, 'utf-8');
    try {
      await access(destCss);
      const backupDir = path.join(repoDir, '.pas-backup');
      await mkdir(backupDir, { recursive: true });
      await copyFile(destCss, path.join(backupDir, `pas-theme.variables.css.${Date.now()}.bak`));
    } catch {
      // no previous file to backup
    }
    await copyFile(sourceCss, destCss);
    logger.info(`Tema aplicado de forma segura en: ${destCss}`);
    return 0;
  } catch (err) {
    logger.error(err instanceof Error ? err.message : String(err));
    return 4;
  }
}
