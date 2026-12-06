import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { RunManifestSchema } from '../../contracts/deliverables.schema.js';
import { PrePhaseHook } from '../../hooks/pre-phase.hook.js';
import { logger } from '../logger.js';

export async function runVerifyCommand(runDirArg?: string): Promise<number> {
  if (!runDirArg) {
    logger.error('Debe especificar --run-dir <ruta-artefactos>.');
    return 1;
  }

  const runDir = path.resolve(runDirArg);
  try {
    const raw = await readFile(path.join(runDir, 'manifest.json'), 'utf-8');
    const manifest = RunManifestSchema.parse(JSON.parse(raw));
    const prePhase = new PrePhaseHook();
    const res = await prePhase.run('verify', {
      runDir,
      manifest,
      requiredPredecessorPhases: manifest.phases.map((p) => p.phase),
    });

    if (!res.passed) {
      for (const e of res.errors) logger.error(`[${e.code}] ${e.message}`);
      return 2;
    }

    logger.info(`Verificación exitosa para ${manifest.runId} (${manifest.phases.length} fases válidas).`);
    return 0;
  } catch (err) {
    logger.error(err instanceof Error ? err.message : String(err));
    return 2;
  }
}
