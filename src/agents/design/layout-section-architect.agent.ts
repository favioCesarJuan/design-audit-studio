import { FigmaBridge } from '../../bridges/figma.bridge.js';
import { PenpotBridge } from '../../bridges/penpot.bridge.js';
import { StitchBridge } from '../../bridges/stitch.bridge.js';
import type { SubagentInputEnvelope, SubagentOutputEnvelope } from '../../contracts/common.schema.js';
import type { DesignBrief } from '../../contracts/design-brief.schema.js';
import type { DtcgTokens } from '../../contracts/design-tokens.schema.js';
import type { DesignVariant } from '../../contracts/design-variants.schema.js';
import { runSectionComposerEngine } from '../../engines/section-composer.engine.js';
import type { LlmGateway } from '../../orchestrator/llm-gateway.js';
import type { SpecializedAgent } from '../base-agent.js';

export interface LayoutSectionContext {
  outDir: string;
  brief: DesignBrief;
  tokens: DtcgTokens;
  designMdContent: string;
}

export interface LayoutSectionResult {
  variants: DesignVariant[];
  bridgeFiles: string[];
}

export class LayoutSectionArchitectAgent implements SpecializedAgent<LayoutSectionContext, LayoutSectionResult> {
  readonly manifest = {
    id: 'layout-section-architect' as const,
    roleTitle: 'Arquitecto de Secciones, Variantes A/B/C y Puentes Stitch/Penpot/Figma',
    preferredModel: 'argon' as const,
    allowedTools: ['section-composer.engine', 'stitch-bridge', 'penpot-bridge', 'figma-bridge'],
    prohibitions: ['No rompe los designInvariants del brief ni genera card-itis'],
  };

  async execute(
    input: SubagentInputEnvelope<LayoutSectionContext>,
    gateway: LlmGateway
  ): Promise<SubagentOutputEnvelope<LayoutSectionResult>> {
    const variants = await runSectionComposerEngine(input.context.outDir, input.context.brief, input.context.tokens);

    const [stitchRes, penpotRes, figmaRes] = await Promise.all([
      new StitchBridge().exportPayload(input.context.outDir, {
        brief: input.context.brief,
        designMdContent: input.context.designMdContent,
        sections: variants[0]?.sections ?? [],
      }),
      new PenpotBridge().exportPayload(input.context.outDir, {
        brief: input.context.brief,
        tokens: input.context.tokens,
      }),
      new FigmaBridge().exportPayload(input.context.outDir, {
        brief: input.context.brief,
        tokens: input.context.tokens,
        componentNames: ['ActionButton', 'DataTable'],
      }),
    ]);

    return {
      agentId: this.manifest.id,
      phase: input.phase,
      generatedAt: new Date().toISOString(),
      executionMode: gateway.mode,
      modelAssignment: input.modelAssignment,
      payload: {
        variants,
        bridgeFiles: [...stitchRes.outputFiles, ...penpotRes.outputFiles, ...figmaRes.outputFiles],
      },
    };
  }
}
