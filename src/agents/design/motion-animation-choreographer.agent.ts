import type { SubagentInputEnvelope, SubagentOutputEnvelope } from '../../contracts/common.schema.js';
import { type MotionChoreographyOutput, runMotionChoreographyEngine } from '../../engines/motion-choreography.engine.js';
import type { LlmGateway } from '../../orchestrator/llm-gateway.js';
import type { SpecializedAgent } from '../base-agent.js';

export interface MotionChoreographerContext {
  outDir: string;
}

export class MotionAnimationChoreographerAgent implements SpecializedAgent<MotionChoreographerContext, MotionChoreographyOutput> {
  readonly manifest = {
    id: 'motion-animation-choreographer' as const,
    roleTitle: 'Coreógrafo de Animaciones GPU y Microinteracciones',
    preferredModel: 'argon' as const,
    allowedTools: ['motion-choreography.engine'],
    prohibitions: ['No anima width/height/top/left ni omite prefers-reduced-motion'],
  };

  async execute(
    input: SubagentInputEnvelope<MotionChoreographerContext>,
    gateway: LlmGateway
  ): Promise<SubagentOutputEnvelope<MotionChoreographyOutput>> {
    const payload = await runMotionChoreographyEngine(input.context.outDir);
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
