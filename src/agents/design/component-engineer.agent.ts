import type { SubagentInputEnvelope, SubagentOutputEnvelope } from '../../contracts/common.schema.js';
import type { DesignBrief } from '../../contracts/design-brief.schema.js';
import type { ComponentArtifact } from '../../contracts/design-variants.schema.js';
import { runComponentFactoryEngine } from '../../engines/component-factory.engine.js';
import type { LlmGateway } from '../../orchestrator/llm-gateway.js';
import type { SpecializedAgent } from '../base-agent.js';

export interface ComponentEngineerContext {
  outDir: string;
  brief: DesignBrief;
  componentName?: string;
  sourcePattern?: string;
}

export class ComponentEngineerAgent implements SpecializedAgent<ComponentEngineerContext, ComponentArtifact> {
  readonly manifest = {
    id: 'component-engineer' as const,
    roleTitle: 'Ingeniero de Componentes Reutilizables y Estados UI',
    preferredModel: 'hydrogen' as const,
    allowedTools: ['component-factory.engine', '21st-bridge'],
    prohibitions: ['No entrega componentes sin estados focus-visible, disabled, loading y error'],
  };

  async execute(
    input: SubagentInputEnvelope<ComponentEngineerContext>,
    gateway: LlmGateway
  ): Promise<SubagentOutputEnvelope<ComponentArtifact>> {
    const payload = await runComponentFactoryEngine(
      input.context.outDir,
      input.context.componentName ?? 'action-button',
      input.context.sourcePattern ?? '21st-sanitized',
      input.context.brief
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
