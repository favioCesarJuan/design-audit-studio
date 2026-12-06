import type { SubagentInputEnvelope, SubagentOutputEnvelope } from '../../contracts/common.schema.js';
import type { DesignBrief } from '../../contracts/design-brief.schema.js';
import { type ColorScienceOutput, runColorScienceEngine } from '../../engines/color-science.engine.js';
import type { LlmGateway } from '../../orchestrator/llm-gateway.js';
import type { SpecializedAgent } from '../base-agent.js';

export interface ColorScienceContext {
  outDir: string;
  brief: DesignBrief;
}

export class ColorTokenScientistAgent implements SpecializedAgent<ColorScienceContext, ColorScienceOutput> {
  readonly manifest = {
    id: 'color-token-scientist' as const,
    roleTitle: 'Científico de Color OKLCH, APCA y Tokens W3C DTCG',
    preferredModel: 'hydrogen' as const,
    allowedTools: ['color-science.engine', 'style-dictionary'],
    prohibitions: ['No emite paletas con contraste WCAG < 4.5:1 ni APCA |Lc| < 60', 'No usa tonos crema prohibidos'],
  };

  async execute(
    input: SubagentInputEnvelope<ColorScienceContext>,
    gateway: LlmGateway
  ): Promise<SubagentOutputEnvelope<ColorScienceOutput>> {
    const payload = await runColorScienceEngine(input.context.outDir, input.context.brief);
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
