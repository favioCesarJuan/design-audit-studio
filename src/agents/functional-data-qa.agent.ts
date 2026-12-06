import type { SubagentInputEnvelope, SubagentOutputEnvelope } from '../contracts/common.schema.js';
import type { Phase2Payload } from '../contracts/phase2-qa-data.schema.js';
import type { LiveSnapshotResult } from '../discovery/live-inspector.js';
import type { RepoScanResult } from '../discovery/repo-scanner.js';
import { runDataAndFunctionalAudit } from '../engines/data-audit.engine.js';
import type { LlmGateway } from '../orchestrator/llm-gateway.js';
import type { SpecializedAgent } from './base-agent.js';

export interface FunctionalDataQaContext {
  repoScan: RepoScanResult | null;
  liveSnapshot: LiveSnapshotResult;
}

export class FunctionalDataQaAgent implements SpecializedAgent<FunctionalDataQaContext, Phase2Payload> {
  readonly manifest = {
    id: 'functional-data-qa' as const,
    roleTitle: 'Auditor Senior Funcional y de Datos (Output/Input)',
    preferredModel: 'hydrogen' as const,
    allowedTools: ['live-inspector', 'data-audit.engine', 'repo-scanner'],
    prohibitions: [
      'No modifica bases de datos ni archivos del repositorio objetivo',
      'No emite hallazgos sin EvidenceRef verificable',
    ],
  };

  async execute(
    input: SubagentInputEnvelope<FunctionalDataQaContext>,
    gateway: LlmGateway
  ): Promise<SubagentOutputEnvelope<Phase2Payload>> {
    const payload = runDataAndFunctionalAudit(input.context.repoScan, input.context.liveSnapshot);

    return {
      agentId: this.manifest.id,
      phase: input.phase,
      generatedAt: new Date().toISOString(),
      executionMode: gateway.mode,
      modelAssignment: input.modelAssignment,
      payload,
    };
  }
}
