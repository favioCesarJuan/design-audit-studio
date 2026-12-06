import type { LogoPackage } from '../../contracts/brand-assets.schema.js';
import type { SubagentInputEnvelope, SubagentOutputEnvelope } from '../../contracts/common.schema.js';
import type { DesignBrief } from '../../contracts/design-brief.schema.js';
import { runLogoVectorEngine } from '../../engines/logo-vector.engine.js';
import type { LlmGateway } from '../../orchestrator/llm-gateway.js';
import type { SpecializedAgent } from '../base-agent.js';

export interface BrandLogoContext {
  outDir: string;
  brief: DesignBrief;
  brandColor: string;
  accentColor: string;
}

export class BrandLogoArchitectAgent implements SpecializedAgent<BrandLogoContext, LogoPackage> {
  readonly manifest = {
    id: 'brand-logo-architect' as const,
    roleTitle: 'Arquitecto de Identidad y Logos Vectoriales',
    preferredModel: 'argon' as const,
    allowedTools: ['logo-vector.engine', 'svgo', 'resvg', 'potrace'],
    prohibitions: ['No entrega logos sin versión monocroma ni sin viewBox válido'],
  };

  async execute(
    input: SubagentInputEnvelope<BrandLogoContext>,
    gateway: LlmGateway
  ): Promise<SubagentOutputEnvelope<LogoPackage>> {
    const payload = await runLogoVectorEngine(
      input.context.outDir,
      input.context.brief,
      input.context.brandColor,
      input.context.accentColor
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
