import type { SubagentInputEnvelope, SubagentOutputEnvelope } from '../contracts/common.schema.js';
import type { Phase1Payload } from '../contracts/phase1-capabilities.schema.js';
import { discoverAndGateCapabilities } from '../discovery/capability-registry.js';
import type { LlmGateway } from '../orchestrator/llm-gateway.js';
import type { SpecializedAgent } from './base-agent.js';

export interface CapabilityScoutContext {
  repoPath: string | null;
  extraSkillDirs?: string[];
}

export class CapabilityScoutAgent implements SpecializedAgent<CapabilityScoutContext, Phase1Payload> {
  readonly manifest = {
    id: 'capability-scout' as const,
    roleTitle: 'Explorador de Capacidades, Skills y Seguridad MCP',
    preferredModel: 'hydrogen' as const,
    allowedTools: ['capability-registry', 'skill-security-gate'],
    prohibitions: [
      'Prohibido habilitar skills o MCPs sin aprobación previa de skill-security-gate',
    ],
  };

  async execute(
    input: SubagentInputEnvelope<CapabilityScoutContext>,
    gateway: LlmGateway
  ): Promise<SubagentOutputEnvelope<Phase1Payload>> {
    const discovery = await discoverAndGateCapabilities(
      input.context.repoPath,
      input.context.extraSkillDirs ?? []
    );

    const payload: Phase1Payload = {
      scannedLocations: discovery.scannedLocations,
      totalDiscovered: discovery.capabilities.length,
      approvedCount: discovery.approvedCount,
      blockedCount: discovery.blockedCount,
      capabilities: discovery.capabilities,
    };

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
