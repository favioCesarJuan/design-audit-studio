import { access } from 'node:fs/promises';
import path from 'node:path';
import type { RoutingMode } from '../../contracts/common.schema.js';
import { HookBlockedError } from '../../hooks/hook-runner.js';
import type { LlmProviderName } from '../../orchestrator/llm-gateway.js';
import { runAuditPipeline } from '../../orchestrator/pipeline-engine.js';
import { logger } from '../logger.js';

export interface AuditCommandArgs {
  repo?: string;
  url?: string;
  output?: string;
  routingMode?: RoutingMode;
  inspection?: 'static' | 'live' | 'hybrid';
  llmProvider?: LlmProviderName;
  strict?: boolean;
}

export async function runAuditCommand(args: AuditCommandArgs): Promise<number> {
  if (!args.repo && !args.url) {
    logger.error('Debe especificar al menos --repo <ruta> o --url <url>.');
    return 1;
  }

  const repoPath = args.repo ? path.resolve(args.repo) : null;
  if (repoPath) {
    try {
      await access(repoPath);
    } catch {
      logger.error(`La ruta de repositorio no existe: ${repoPath}`);
      return 4;
    }
  }

  const routingMode: RoutingMode = args.routingMode ?? 'auto';
  const inspectionMode = args.inspection ?? (repoPath && args.url ? 'hybrid' : repoPath ? 'static' : 'live');
  const outputDir = path.resolve(args.output ?? `./.audit-runs/run-${Date.now()}`);

  try {
    logger.info(`Iniciando auditoría (routing=${routingMode}, inspection=${inspectionMode}) -> ${outputDir}`);
    const manifest = await runAuditPipeline({
      repoPath,
      targetUrl: args.url ?? null,
      outputDir,
      routingMode,
      mode: inspectionMode,
      llmProvider: args.llmProvider ?? 'deterministic-mock',
      strict: args.strict ?? true,
    });

    logger.info(`Auditoría completada (${manifest.runId}).`);
    logger.info(`Informe Detallado: ${path.join(outputDir, manifest.deliverables?.auditReportMd ?? '')}`);
    logger.info(`Plan de Acción:    ${path.join(outputDir, manifest.deliverables?.actionPlanMd ?? '')}`);
    logger.info(`Tema CSS:          ${path.join(outputDir, manifest.deliverables?.themeVariablesCss ?? '')}`);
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
