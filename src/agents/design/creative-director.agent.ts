import type { SubagentInputEnvelope, SubagentOutputEnvelope } from '../../contracts/common.schema.js';
import type { DesignBrief } from '../../contracts/design-brief.schema.js';
import { runDesignBriefWizard } from '../../engines/design-brief.engine.js';
import type { LlmGateway } from '../../orchestrator/llm-gateway.js';
import type { SpecializedAgent } from '../base-agent.js';

export interface CreativeDirectorContext {
  brief?: DesignBrief;
  projectName?: string;
  vertical?: string;
}

export interface CreativeDirectorResult {
  brief: DesignBrief;
  directions: Array<{ id: 'a' | 'b' | 'c'; title: string; rationale: string }>;
}

export class CreativeDirectorAgent implements SpecializedAgent<CreativeDirectorContext, CreativeDirectorResult> {
  readonly manifest = {
    id: 'creative-director' as const,
    roleTitle: 'Director Creativo y Estratega de Marca',
    preferredModel: 'argon' as const,
    allowedTools: ['design-brief.engine'],
    prohibitions: ['No inicia diseño sin brief validado ni invariantes explícitos'],
  };

  async execute(
    input: SubagentInputEnvelope<CreativeDirectorContext>,
    gateway: LlmGateway
  ): Promise<SubagentOutputEnvelope<CreativeDirectorResult>> {
    const brief =
      input.context.brief ??
      (await runDesignBriefWizard({
        projectName: input.context.projectName,
        vertical: input.context.vertical,
        yes: true,
      }));

    return {
      agentId: this.manifest.id,
      phase: input.phase,
      generatedAt: new Date().toISOString(),
      executionMode: gateway.mode,
      modelAssignment: input.modelAssignment,
      payload: {
        brief,
        directions: [
          { id: 'a', title: 'Editorial Arquitectónica', rationale: 'Superficies planas, hairlines 1px y lectura clara.' },
          { id: 'b', title: 'Sistema Modular Bento', rationale: 'Consola oscura de alta densidad técnica sin card-itis.' },
          { id: 'c', title: 'Expresiva de Marca', rationale: 'Asimetría direccional y elevación multicapa OKLCH.' },
        ],
      },
    };
  }
}
