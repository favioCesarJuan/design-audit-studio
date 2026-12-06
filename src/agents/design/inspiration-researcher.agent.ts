import { CATALOG_21ST_PATTERNS, TwentyFirstBridge } from '../../bridges/twentyfirst.bridge.js';
import type { SubagentInputEnvelope, SubagentOutputEnvelope } from '../../contracts/common.schema.js';
import type { DesignBrief } from '../../contracts/design-brief.schema.js';
import type { LlmGateway } from '../../orchestrator/llm-gateway.js';
import type { SpecializedAgent } from '../base-agent.js';

export interface InspirationContext {
  outDir: string;
  brief: DesignBrief;
}

export interface InspirationResult {
  selectedPatterns: typeof CATALOG_21ST_PATTERNS;
  bridgeOutputFiles: string[];
}

export class InspirationResearcherAgent implements SpecializedAgent<InspirationContext, InspirationResult> {
  readonly manifest = {
    id: 'inspiration-researcher' as const,
    roleTitle: 'Investigador de Referencias Reales (21st.dev y Mobbin)',
    preferredModel: 'argon' as const,
    allowedTools: ['21st-bridge', 'mobbin-mcp', 'stitch-mcp'],
    prohibitions: ['No copia plantillas genéricas ni importa patrones sin saneamiento Anti-Slop'],
  };

  async execute(
    input: SubagentInputEnvelope<InspirationContext>,
    gateway: LlmGateway
  ): Promise<SubagentOutputEnvelope<InspirationResult>> {
    const selectedIds = ['hover-expand-gallery', 'bento-monochrome', 'hover-image-list', 'timeline-rail', 'command-menu'];
    const res = await new TwentyFirstBridge().exportPayload(input.context.outDir, { selectedPatternIds: selectedIds });
    const selectedPatterns = CATALOG_21ST_PATTERNS.filter((p) => selectedIds.includes(p.id));

    return {
      agentId: this.manifest.id,
      phase: input.phase,
      generatedAt: new Date().toISOString(),
      executionMode: gateway.mode,
      modelAssignment: input.modelAssignment,
      payload: { selectedPatterns, bridgeOutputFiles: res.outputFiles },
    };
  }
}
