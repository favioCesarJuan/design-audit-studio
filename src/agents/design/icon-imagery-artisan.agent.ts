import type { IconSet, ImageryBrief } from '../../contracts/brand-assets.schema.js';
import type { SubagentInputEnvelope, SubagentOutputEnvelope } from '../../contracts/common.schema.js';
import type { DesignBrief } from '../../contracts/design-brief.schema.js';
import { runIconSystemEngine } from '../../engines/icon-system.engine.js';
import type { LlmGateway } from '../../orchestrator/llm-gateway.js';
import type { SpecializedAgent } from '../base-agent.js';

export interface IconImageryContext {
  outDir: string;
  brief: DesignBrief;
}

export interface IconImageryResult {
  iconSet: IconSet;
  imageryBrief: ImageryBrief;
}

export class IconImageryArtisanAgent implements SpecializedAgent<IconImageryContext, IconImageryResult> {
  readonly manifest = {
    id: 'icon-imagery-artisan' as const,
    roleTitle: 'Artesano de Iconografía SVG y Dirección de Imágenes',
    preferredModel: 'argon' as const,
    allowedTools: ['icon-system.engine', 'image-generator', 'sharp', 'svgo'],
    prohibitions: ['No mezcla librerías de iconos ni usa emojis como iconos UI'],
  };

  async execute(
    input: SubagentInputEnvelope<IconImageryContext>,
    gateway: LlmGateway
  ): Promise<SubagentOutputEnvelope<IconImageryResult>> {
    const payload = await runIconSystemEngine(input.context.outDir, input.context.brief);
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
