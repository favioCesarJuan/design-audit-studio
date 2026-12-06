import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { CapabilityScoutAgent } from '../agents/capability-scout.agent.js';
import { DesignPolishThemerAgent } from '../agents/design-polish-themer.agent.js';
import { DomainSpecialistAgent } from '../agents/domain-specialist.agent.js';
import { FunctionalDataQaAgent } from '../agents/functional-data-qa.agent.js';
import { MarketingStrategistAgent } from '../agents/marketing-strategist.agent.js';
import { UxUiArtDirectorAgent } from '../agents/ux-ui-art-director.agent.js';
import type { Finding, ModelAssignment, RoutingMode } from '../contracts/common.schema.js';
import { RunManifestSchema, type RunManifest } from '../contracts/deliverables.schema.js';
import { Phase0ArtifactSchema } from '../contracts/phase0-domain.schema.js';
import { Phase1ArtifactSchema } from '../contracts/phase1-capabilities.schema.js';
import { Phase2ArtifactSchema } from '../contracts/phase2-qa-data.schema.js';
import { Phase3ArtifactSchema } from '../contracts/phase3-ux-theme.schema.js';
import { Phase4ArtifactSchema } from '../contracts/phase4-marketing.schema.js';
import { Phase5ArtifactSchema, type Phase5Artifact } from '../contracts/phase5-consensus.schema.js';
import { inspectTargetSurfaces } from '../discovery/live-inspector.js';
import { scanRepository } from '../discovery/repo-scanner.js';
import { renderDeliverables } from '../engines/report-renderer.engine.js';
import { EvidenceVerifierHook } from '../hooks/evidence-verifier.hook.js';
import { HookRunner } from '../hooks/hook-runner.js';
import { PostSubagentHook } from '../hooks/post-subagent.hook.js';
import { PrePhaseHook } from '../hooks/pre-phase.hook.js';
import { RepoImmutabilityHook } from '../hooks/repo-immutability.hook.js';
import { SchemaValidatorHook } from '../hooks/schema-validator.hook.js';
import { SkillSecurityGateHook } from '../hooks/skill-security-gate.hook.js';
import { computeDirectoryTreeHash, sha256File } from '../utils/hash.js';
import { runCrossAgentConsensus } from './consensus-engine.js';
import { sliceContextForSubagent } from './context-slicer.js';
import { LlmGateway, type LlmProviderName } from './llm-gateway.js';
import { ModelRouter } from './model-router.js';

export interface AuditPipelineOptions {
  repoPath: string | null;
  targetUrl: string | null;
  outputDir: string;
  routingMode?: RoutingMode;
  mode: 'static' | 'live' | 'hybrid';
  llmProvider?: LlmProviderName;
  strict?: boolean;
  extraSkillDirs?: string[];
  phaseTimeoutMs?: number;
}

export async function runAuditPipeline(options: AuditPipelineOptions): Promise<RunManifest> {
  const runId = `run-${Date.now()}`;
  const runDir = path.resolve(options.outputDir);
  await mkdir(path.join(runDir, 'artifacts'), { recursive: true });

  const routingMode: RoutingMode = options.routingMode ?? 'auto';
  const modelRouter = await ModelRouter.loadFromConfig();
  const strict = options.strict ?? true;
  const timeoutMs = options.phaseTimeoutMs ?? 60000;

  const hookRunner = new HookRunner(strict);
  const prePhaseHook = new PrePhaseHook();
  const postSubagentHook = new PostSubagentHook();
  const schemaValidator = new SchemaValidatorHook();
  const evidenceVerifier = new EvidenceVerifierHook();
  const immutabilityHook = new RepoImmutabilityHook();
  const securityGateHook = new SkillSecurityGateHook();

  const gateway = new LlmGateway({ provider: options.llmProvider ?? 'deterministic-mock' });

  const treeBefore = options.repoPath ? await computeDirectoryTreeHash(options.repoPath) : null;
  const manifest: RunManifest = {
    version: '1.0.0',
    runId,
    routingMode,
    mode: options.mode,
    repoPath: options.repoPath,
    targetUrl: options.targetUrl,
    startedAt: new Date().toISOString(),
    repoTreeHashBefore: treeBefore?.hash,
    phases: [],
  };

  const phaseModels: Array<{ phase: string; agentId: string; assignment: ModelAssignment }> = [];

  const persistArtifact = async (
    phase: string,
    agentId: string,
    relPath: string,
    data: unknown,
    assignment: ModelAssignment,
    hooksPassed: string[]
  ) => {
    const fullPath = path.join(runDir, relPath);
    await writeFile(fullPath, JSON.stringify(data, null, 2), 'utf-8');
    const hash = await sha256File(fullPath);
    phaseModels.push({ phase, agentId, assignment });
    manifest.phases.push({
      phase,
      status: 'completed',
      artifactPath: relPath,
      sha256: hash,
      modelAssignment: assignment,
      hooksPassed,
      completedAt: new Date().toISOString(),
    });
  };

  const repoScan = options.repoPath ? await scanRepository(options.repoPath) : null;
  let domSnapshots = new Map<string, string>();

  // PHASE 0: Project & Domain Discovery (Argon)
  const p0Model = modelRouter.resolveForPhase('phase-0', routingMode);
  await hookRunner.execute(prePhaseHook, 'phase-0', { runDir, manifest, requiredPredecessorPhases: [] });
  const t0 = Date.now();
  const domainAgent = new DomainSpecialistAgent();
  const phase0Out = await domainAgent.execute(
    sliceContextForSubagent(runId, 'phase-0', null, p0Model, { repoScan, targetUrl: options.targetUrl }),
    gateway
  );
  await hookRunner.execute(postSubagentHook, 'phase-0', {
    elapsedMs: Date.now() - t0,
    maxTimeoutMs: timeoutMs,
    rawOutput: phase0Out,
    findings: phase0Out.payload.findings,
  });
  await hookRunner.execute(schemaValidator, 'phase-0', { schema: Phase0ArtifactSchema, data: phase0Out });
  await hookRunner.execute(immutabilityHook, 'phase-0', { repoPath: options.repoPath, expectedHash: treeBefore?.hash ?? null });
  await persistArtifact('phase-0', domainAgent.manifest.id, 'artifacts/phase-0-domain-profile.json', phase0Out, p0Model, [
    'pre-phase',
    'post-subagent',
    'schema-validator',
    'repo-immutability',
  ]);
  const domainDigest = phase0Out.payload.domainDigest;

  // PHASE 1: Capability Discovery (Hydrogen)
  const p1Model = modelRouter.resolveForPhase('phase-1', routingMode);
  await hookRunner.execute(prePhaseHook, 'phase-1', { runDir, manifest, requiredPredecessorPhases: ['phase-0'] });
  const t1 = Date.now();
  const scoutAgent = new CapabilityScoutAgent();
  const phase1Out = await scoutAgent.execute(
    sliceContextForSubagent(runId, 'phase-1', domainDigest, p1Model, {
      repoPath: options.repoPath,
      extraSkillDirs: options.extraSkillDirs,
    }),
    gateway
  );
  await hookRunner.execute(securityGateHook, 'phase-1', { candidates: [], failOnBlocked: false }, 3);
  await hookRunner.execute(postSubagentHook, 'phase-1', {
    elapsedMs: Date.now() - t1,
    maxTimeoutMs: timeoutMs,
    rawOutput: phase1Out,
  });
  await hookRunner.execute(schemaValidator, 'phase-1', { schema: Phase1ArtifactSchema, data: phase1Out });
  await persistArtifact('phase-1', scoutAgent.manifest.id, 'artifacts/phase-1-capabilities.json', phase1Out, p1Model, [
    'pre-phase',
    'skill-security-gate',
    'post-subagent',
    'schema-validator',
  ]);

  // PHASE 2: Live Functional & Data Audit (Hydrogen)
  const p2Model = modelRouter.resolveForPhase('phase-2', routingMode);
  await hookRunner.execute(prePhaseHook, 'phase-2', {
    runDir,
    manifest,
    requiredPredecessorPhases: ['phase-0', 'phase-1'],
  });
  const liveSnapshot = await inspectTargetSurfaces(runDir, options.mode, repoScan, options.targetUrl);
  domSnapshots = liveSnapshot.domSnapshots;
  const t2 = Date.now();
  const qaAgent = new FunctionalDataQaAgent();
  const phase2Out = await qaAgent.execute(
    sliceContextForSubagent(runId, 'phase-2', domainDigest, p2Model, { repoScan, liveSnapshot }),
    gateway
  );
  await hookRunner.execute(postSubagentHook, 'phase-2', {
    elapsedMs: Date.now() - t2,
    maxTimeoutMs: timeoutMs,
    rawOutput: phase2Out,
    findings: phase2Out.payload.findings,
  });
  await hookRunner.execute(schemaValidator, 'phase-2', { schema: Phase2ArtifactSchema, data: phase2Out });
  await hookRunner.execute(evidenceVerifier, 'phase-2', {
    repoPath: options.repoPath,
    runDir,
    domSnapshots,
    findings: phase2Out.payload.findings,
  });
  await hookRunner.execute(immutabilityHook, 'phase-2', { repoPath: options.repoPath, expectedHash: treeBefore?.hash ?? null });
  await persistArtifact('phase-2', qaAgent.manifest.id, 'artifacts/phase-2-functional-data-qa.json', phase2Out, p2Model, [
    'pre-phase',
    'post-subagent',
    'schema-validator',
    'evidence-verifier',
    'repo-immutability',
  ]);

  // PHASE 3: UX/UI, Art, Polish, Inspiration & Theme (Argon + Hydrogen helper)
  const p3Model = modelRouter.resolveForPhase('phase-3', routingMode);
  await hookRunner.execute(prePhaseHook, 'phase-3', {
    runDir,
    manifest,
    requiredPredecessorPhases: ['phase-0', 'phase-2'],
  });
  const t3 = Date.now();
  const uxAgent = new UxUiArtDirectorAgent();
  const uxOut = await uxAgent.execute(sliceContextForSubagent(runId, 'phase-3', domainDigest, p3Model, { repoScan }), gateway);
  const themerAgent = new DesignPolishThemerAgent();
  const phase3Out = await themerAgent.execute(
    sliceContextForSubagent(runId, 'phase-3', domainDigest, p3Model, {
      runDir,
      domainDigest,
      repoScan,
      uxAntiSlopSummary: uxOut.payload.antiSlopSummary,
    }),
    gateway
  );
  phase3Out.payload.findings = [...uxOut.payload.findings, ...phase3Out.payload.findings];
  await hookRunner.execute(postSubagentHook, 'phase-3', {
    elapsedMs: Date.now() - t3,
    maxTimeoutMs: timeoutMs,
    rawOutput: phase3Out,
    findings: phase3Out.payload.findings,
  });
  await hookRunner.execute(schemaValidator, 'phase-3', { schema: Phase3ArtifactSchema, data: phase3Out });
  await hookRunner.execute(evidenceVerifier, 'phase-3', {
    repoPath: options.repoPath,
    runDir,
    domSnapshots,
    findings: phase3Out.payload.findings,
  });
  await hookRunner.execute(immutabilityHook, 'phase-3', { repoPath: options.repoPath, expectedHash: treeBefore?.hash ?? null });
  await persistArtifact('phase-3', 'ux-ui-art-director + design-polish-themer', 'artifacts/phase-3-ux-art-polish.json', phase3Out, p3Model, [
    'pre-phase',
    'post-subagent',
    'schema-validator',
    'evidence-verifier',
    'repo-immutability',
  ]);

  // PHASE 4: Marketing, Copy & Domain Alignment (Argon)
  const p4Model = modelRouter.resolveForPhase('phase-4', routingMode);
  await hookRunner.execute(prePhaseHook, 'phase-4', {
    runDir,
    manifest,
    requiredPredecessorPhases: ['phase-0', 'phase-3'],
  });
  const t4 = Date.now();
  const mktAgent = new MarketingStrategistAgent();
  const phase4Out = await mktAgent.execute(
    sliceContextForSubagent(runId, 'phase-4', domainDigest, p4Model, { repoScan }),
    gateway
  );
  await hookRunner.execute(postSubagentHook, 'phase-4', {
    elapsedMs: Date.now() - t4,
    maxTimeoutMs: timeoutMs,
    rawOutput: phase4Out,
    findings: phase4Out.payload.findings,
  });
  await hookRunner.execute(schemaValidator, 'phase-4', { schema: Phase4ArtifactSchema, data: phase4Out });
  await hookRunner.execute(evidenceVerifier, 'phase-4', {
    repoPath: options.repoPath,
    runDir,
    domSnapshots,
    findings: phase4Out.payload.findings,
  });
  await persistArtifact('phase-4', mktAgent.manifest.id, 'artifacts/phase-4-marketing-copy.json', phase4Out, p4Model, [
    'pre-phase',
    'post-subagent',
    'schema-validator',
    'evidence-verifier',
  ]);

  // PHASE 5: Cross-Agent Synthesis & Consensus (Argon)
  const p5Model = modelRouter.resolveForPhase('phase-5', routingMode);
  await hookRunner.execute(prePhaseHook, 'phase-5', {
    runDir,
    manifest,
    requiredPredecessorPhases: ['phase-0', 'phase-2', 'phase-3', 'phase-4'],
  });
  const allFindings: Finding[] = [
    ...phase0Out.payload.findings,
    ...phase2Out.payload.findings,
    ...phase3Out.payload.findings,
    ...phase4Out.payload.findings,
  ];
  const phase5Payload = runCrossAgentConsensus(allFindings);
  const phase5Out: Phase5Artifact = {
    agentId: 'orchestrator',
    phase: 'phase-5',
    generatedAt: new Date().toISOString(),
    executionMode: gateway.mode,
    modelAssignment: p5Model,
    payload: phase5Payload,
  };
  await hookRunner.execute(schemaValidator, 'phase-5', { schema: Phase5ArtifactSchema, data: phase5Out });
  await persistArtifact('phase-5', 'orchestrator', 'artifacts/phase-5-consensus-ledger.json', phase5Out, p5Model, [
    'pre-phase',
    'schema-validator',
  ]);

  // PHASE 6: Action Plan & Detailed Report Generation (Argon)
  const p6Model = modelRouter.resolveForPhase('phase-6', routingMode);
  await hookRunner.execute(prePhaseHook, 'phase-6', {
    runDir,
    manifest,
    requiredPredecessorPhases: ['phase-0', 'phase-1', 'phase-2', 'phase-3', 'phase-4', 'phase-5'],
  });
  phaseModels.push({ phase: 'phase-6', agentId: 'orchestrator', assignment: p6Model });

  const deliverables = await renderDeliverables({
    runId,
    runDir,
    routingMode,
    mode: options.mode,
    repoPath: options.repoPath,
    targetUrl: options.targetUrl,
    phaseModels,
    phase0: phase0Out,
    phase1: phase1Out,
    phase2: phase2Out,
    phase3: phase3Out,
    phase4: phase4Out,
    phase5: phase5Out,
  });
  await hookRunner.execute(immutabilityHook, 'phase-6', { repoPath: options.repoPath, expectedHash: treeBefore?.hash ?? null });

  const treeAfter = options.repoPath ? await computeDirectoryTreeHash(options.repoPath) : null;
  manifest.completedAt = new Date().toISOString();
  manifest.repoTreeHashAfter = treeAfter?.hash;
  manifest.deliverables = {
    auditReportMd: deliverables.auditReportMd,
    auditReportHtml: deliverables.auditReportHtml,
    actionPlanMd: deliverables.actionPlanMd,
    actionPlanJson: deliverables.actionPlanJson,
    themeTokensJson: phase3Out.payload.themeFilesGenerated.tokensJsonPath,
    themeVariablesCss: phase3Out.payload.themeFilesGenerated.variablesCssPath,
  };

  RunManifestSchema.parse(manifest);
  await writeFile(path.join(runDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf-8');

  return manifest;
}
