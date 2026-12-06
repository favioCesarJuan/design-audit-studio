#!/usr/bin/env node
import { parseArgs } from 'node:util';
import type { RoutingMode } from '../contracts/common.schema.js';
import type { BriefLocale } from '../contracts/design-brief.schema.js';
import type { VideoFormat } from '../contracts/reel-campaign.schema.js';
import type { LlmProviderName } from '../orchestrator/llm-gateway.js';
import { runApplyThemeCommand } from './commands/apply-theme.command.js';
import { runAuditCommand } from './commands/audit.command.js';
import { runBrandCommand } from './commands/brand.command.js';
import { runBriefCommand } from './commands/brief.command.js';
import { runCampaignCommand } from './commands/campaign.command.js';
import { runComponentCommand } from './commands/component.command.js';
import { runDesignCommand } from './commands/design.command.js';
import { runDoctorCommand } from './commands/doctor.command.js';
import { type PackDeployTarget, runPackCommand } from './commands/pack.command.js';
import { runReelCommand } from './commands/reel.command.js';
import { runScoutCommand } from './commands/scout.command.js';
import { runVerifyCommand } from './commands/verify.command.js';
import { runWorkbenchCommand } from './commands/workbench.command.js';
import { logger } from './logger.js';
import { readPackageVersion } from '../utils/package-root.js';

async function main(): Promise<void> {
  const [command, ...rest] = process.argv.slice(2);

  if (command === '--version' || command === '-v') {
    console.log(readPackageVersion());
    process.exit(0);
  }

  if (!command || command === '--help' || command === '-h') {
    console.log(`Design Audit Studio (das / pas) v${readPackageVersion()} — Nativo para Antigravity
Comandos de Auditoría:
  das audit --repo <ruta> [--url <url>] [--mode auto|hydrogen-only|argon-only] [--inspection static|live|hybrid] [--output <dir>]
  das scout --repo <ruta>
  das verify --run-dir <dir>
  das apply-theme --run-dir <dir> --repo <ruta> --confirm

Comandos de Design Studio (Anti-AI-Slop):
  das brief [--out <brief.json>] [--project <nombre>] [--vertical <vertical>] [--locale es|en|it|fr|pt|de] [--yes]
  das design [--brief <brief.json>] [--project <nombre>] [--locale es|en|it|fr|pt|de] [--out <dir>] [--mode auto|hydrogen-only|argon-only] [--with-campaign] [--with-reel] [--live-qa]
  das brand [--brief <brief.json>] [--project <nombre>] [--out <dir>]
  das component --name <nombre> [--brief <brief.json>] [--out <dir>]
  das reel [--brief <brief.json>] [--format 9x16|16x9|1x1] [--engine auto|remotion|ffmpeg] [--burn-captions] [--out <dir>]
  das campaign [--brief <brief.json>] [--out <dir>]
  das pack --run-dir <dir> [--variant a|b|c] --out <dest> [--target netlify|vercel|static]
  das workbench --run-dir <dir> [--serve] [--port 4173]
  das doctor`);
    process.exit(0);
  }

  const { values } = parseArgs({
    args: rest,
    options: {
      repo: { type: 'string' },
      url: { type: 'string' },
      output: { type: 'string' },
      out: { type: 'string' },
      mode: { type: 'string' },
      inspection: { type: 'string' },
      'llm-provider': { type: 'string' },
      'run-dir': { type: 'string' },
      brief: { type: 'string' },
      project: { type: 'string' },
      vertical: { type: 'string' },
      locale: { type: 'string' },
      name: { type: 'string' },
      format: { type: 'string' },
      engine: { type: 'string' },
      source: { type: 'string' },
      variant: { type: 'string' },
      target: { type: 'string' },
      port: { type: 'string' },
      confirm: { type: 'boolean', default: false },
      strict: { type: 'boolean', default: true },
      yes: { type: 'boolean', default: false },
      serve: { type: 'boolean', default: false },
      'with-campaign': { type: 'boolean', default: false },
      'with-reel': { type: 'boolean', default: false },
      'live-qa': { type: 'boolean', default: false },
      'burn-captions': { type: 'boolean', default: false },
    },
    strict: false,
  });

  let exitCode = 0;
  if (command === 'audit') {
    const rawMode = typeof values.mode === 'string' ? values.mode : undefined;
    const rawInspection = typeof values.inspection === 'string' ? values.inspection : undefined;
    let routingMode: RoutingMode = 'auto';
    let inspection = rawInspection as 'static' | 'live' | 'hybrid' | undefined;
    if (rawMode === 'auto' || rawMode === 'hydrogen-only' || rawMode === 'argon-only') {
      routingMode = rawMode;
    } else if (rawMode === 'static' || rawMode === 'live' || rawMode === 'hybrid') {
      inspection = inspection ?? rawMode;
    } else if (rawMode !== undefined) {
      logger.error(`Modo inválido "--mode=${rawMode}".`);
      process.exit(1);
    }
    exitCode = await runAuditCommand({
      repo: typeof values.repo === 'string' ? values.repo : undefined,
      url: typeof values.url === 'string' ? values.url : undefined,
      output: typeof values.output === 'string' ? values.output : undefined,
      routingMode,
      inspection,
      llmProvider: values['llm-provider'] as LlmProviderName | undefined,
      strict: Boolean(values.strict),
    });
  } else if (command === 'scout') {
    exitCode = await runScoutCommand(typeof values.repo === 'string' ? values.repo : undefined);
  } else if (command === 'verify') {
    exitCode = await runVerifyCommand(typeof values['run-dir'] === 'string' ? values['run-dir'] : undefined);
  } else if (command === 'apply-theme') {
    exitCode = await runApplyThemeCommand({
      runDir: typeof values['run-dir'] === 'string' ? values['run-dir'] : undefined,
      repo: typeof values.repo === 'string' ? values.repo : undefined,
      confirm: Boolean(values.confirm),
    });
  } else if (command === 'brief') {
    exitCode = await runBriefCommand({
      out: typeof values.out === 'string' ? values.out : undefined,
      projectName: typeof values.project === 'string' ? values.project : undefined,
      vertical: typeof values.vertical === 'string' ? values.vertical : undefined,
      locale: typeof values.locale === 'string' ? (values.locale as BriefLocale) : undefined,
      yes: Boolean(values.yes),
      fromFile: typeof values.brief === 'string' ? values.brief : undefined,
    });
  } else if (command === 'design') {
    const rawMode = typeof values.mode === 'string' ? (values.mode as RoutingMode) : 'auto';
    exitCode = await runDesignCommand({
      brief: typeof values.brief === 'string' ? values.brief : undefined,
      projectName: typeof values.project === 'string' ? values.project : undefined,
      vertical: typeof values.vertical === 'string' ? values.vertical : undefined,
      locale: typeof values.locale === 'string' ? (values.locale as BriefLocale) : undefined,
      out: typeof values.out === 'string' ? values.out : (typeof values.output === 'string' ? values.output : undefined),
      mode: rawMode,
      withCampaign: Boolean(values['with-campaign']),
      withReel: Boolean(values['with-reel']),
      burnCaptions: Boolean(values['burn-captions']),
      liveQa: Boolean(values['live-qa']),
      yes: Boolean(values.yes),
    });
  } else if (command === 'brand') {
    exitCode = await runBrandCommand({
      brief: typeof values.brief === 'string' ? values.brief : undefined,
      projectName: typeof values.project === 'string' ? values.project : undefined,
      out: typeof values.out === 'string' ? values.out : undefined,
    });
  } else if (command === 'component') {
    exitCode = await runComponentCommand({
      name: typeof values.name === 'string' ? values.name : undefined,
      brief: typeof values.brief === 'string' ? values.brief : undefined,
      source: typeof values.source === 'string' ? values.source : undefined,
      out: typeof values.out === 'string' ? values.out : undefined,
    });
  } else if (command === 'reel') {
    exitCode = await runReelCommand({
      brief: typeof values.brief === 'string' ? values.brief : undefined,
      projectName: typeof values.project === 'string' ? values.project : undefined,
      format: typeof values.format === 'string' ? (values.format as VideoFormat) : undefined,
      engine: typeof values.engine === 'string' ? (values.engine as 'auto' | 'remotion' | 'ffmpeg') : undefined,
      burnCaptions: Boolean(values['burn-captions']),
      out: typeof values.out === 'string' ? values.out : undefined,
    });
  } else if (command === 'campaign') {
    exitCode = await runCampaignCommand({
      brief: typeof values.brief === 'string' ? values.brief : undefined,
      projectName: typeof values.project === 'string' ? values.project : undefined,
      out: typeof values.out === 'string' ? values.out : undefined,
    });
  } else if (command === 'pack') {
    exitCode = await runPackCommand({
      runDir: typeof values['run-dir'] === 'string' ? values['run-dir'] : undefined,
      variant: typeof values.variant === 'string' ? values.variant : undefined,
      out: typeof values.out === 'string' ? values.out : (typeof values.output === 'string' ? values.output : undefined),
      target: typeof values.target === 'string' ? (values.target as PackDeployTarget) : undefined,
    });
  } else if (command === 'workbench') {
    exitCode = await runWorkbenchCommand({
      runDir: typeof values['run-dir'] === 'string' ? values['run-dir'] : undefined,
      serve: Boolean(values.serve),
      port: typeof values.port === 'string' ? Number(values.port) : undefined,
    });
  } else if (command === 'doctor') {
    exitCode = await runDoctorCommand();
  } else {
    logger.error(`Comando desconocido: "${command}"`);
    exitCode = 1;
  }

  process.exit(exitCode);
}

main().catch((err) => {
  logger.error(err instanceof Error ? err.message : String(err));
  process.exit(5);
});
