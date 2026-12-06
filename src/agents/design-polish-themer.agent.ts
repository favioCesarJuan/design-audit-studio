import type { DomainDigest, SubagentInputEnvelope, SubagentOutputEnvelope } from '../contracts/common.schema.js';
import type { Phase3Payload } from '../contracts/phase3-ux-theme.schema.js';
import type { RepoScanResult } from '../discovery/repo-scanner.js';
import type { AntiSlopSummary } from '../engines/anti-slop-audit.engine.js';
import { runInspirationAndThemeEngine } from '../engines/inspiration-theme.engine.js';
import type { LlmGateway } from '../orchestrator/llm-gateway.js';
import type { SpecializedAgent } from './base-agent.js';

export interface DesignPolishThemerContext {
  runDir: string;
  domainDigest: DomainDigest;
  repoScan: RepoScanResult | null;
  uxAntiSlopSummary?: AntiSlopSummary;
}

export class DesignPolishThemerAgent implements SpecializedAgent<DesignPolishThemerContext, Phase3Payload> {
  readonly manifest = {
    id: 'design-polish-themer' as const,
    roleTitle: 'Especialista en Polish Visual, Tokens y Temas',
    preferredModel: 'argon' as const,
    allowedTools: ['inspiration-theme.engine', 'wcag-contrast'],
    prohibitions: [
      'No genera temas con contraste inferior a WCAG AA (4.5:1)',
      'No sobrescribe estilos en --repo durante pas audit',
    ],
  };

  async execute(
    input: SubagentInputEnvelope<DesignPolishThemerContext>,
    gateway: LlmGateway
  ): Promise<SubagentOutputEnvelope<Phase3Payload>> {
    const payload = await runInspirationAndThemeEngine(
      input.context.runDir,
      input.context.domainDigest,
      input.context.repoScan,
      input.context.uxAntiSlopSummary
    );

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
