import type { SubagentInputEnvelope, SubagentOutputEnvelope } from '../../contracts/common.schema.js';
import type { DesignBrief } from '../../contracts/design-brief.schema.js';
import type { DtcgTokens } from '../../contracts/design-tokens.schema.js';
import type { CampaignKit } from '../../contracts/reel-campaign.schema.js';
import { runCampaignKitEngine } from '../../engines/campaign-kit.engine.js';
import type { LlmGateway } from '../../orchestrator/llm-gateway.js';
import type { SpecializedAgent } from '../base-agent.js';

export interface CampaignDesignerContext {
  outDir: string;
  brief: DesignBrief;
  tokens: DtcgTokens;
}

export class CampaignTemplateDesignerAgent implements SpecializedAgent<CampaignDesignerContext, CampaignKit> {
  readonly manifest = {
    id: 'campaign-template-designer' as const,
    roleTitle: 'Diseñador de Campañas Multicanal y Templates',
    preferredModel: 'argon' as const,
    allowedTools: ['campaign-kit.engine', 'canva-bridge', 'sharp'],
    prohibitions: ['No genera emails sin enlace de desuscripción CAN-SPAM'],
  };

  async execute(
    input: SubagentInputEnvelope<CampaignDesignerContext>,
    gateway: LlmGateway
  ): Promise<SubagentOutputEnvelope<CampaignKit>> {
    const payload = await runCampaignKitEngine(input.context.outDir, input.context.brief, input.context.tokens);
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
