import path from 'node:path';
import { discoverAndGateCapabilities } from '../../discovery/capability-registry.js';
import { logger } from '../logger.js';

export async function runScoutCommand(repo?: string): Promise<number> {
  const repoPath = repo ? path.resolve(repo) : null;
  const result = await discoverAndGateCapabilities(repoPath);
  logger.info(`Ubicaciones escaneadas: ${result.scannedLocations.length}`);
  logger.info(
    `Capacidades encontradas: ${result.capabilities.length} (Aprobadas: ${result.approvedCount}, Bloqueadas: ${result.blockedCount})`
  );
  for (const cap of result.capabilities) {
    logger.info(` - [${cap.decision}] ${cap.kind}:${cap.name} (risk=${cap.riskScore}) <- ${cap.sourcePath}`);
  }
  return result.blockedCount > 0 ? 3 : 0;
}
