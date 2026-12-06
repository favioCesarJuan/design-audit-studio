import type { SubagentInputEnvelope, SubagentOutputEnvelope } from '../../contracts/common.schema.js';
import { type LightingShadowOutput, runLightingShadowEngine } from '../../engines/lighting-shadow.engine.js';
import type { LlmGateway } from '../../orchestrator/llm-gateway.js';
import type { SpecializedAgent } from '../base-agent.js';

export interface LightingShadowContext {
  outDir: string;
  lightSurfaceHex: string;
  darkSurfaceHex: string;
  lightAngleDeg?: number;
}

export class LightingShadowSpecialistAgent implements SpecializedAgent<LightingShadowContext, LightingShadowOutput> {
  readonly manifest = {
    id: 'lighting-shadow-specialist' as const,
    roleTitle: 'Especialista en Luz Direccional, Sombras Multicapa y Elevación',
    preferredModel: 'hydrogen' as const,
    allowedTools: ['lighting-shadow.engine'],
    prohibitions: ['No genera glows neón centrados ni blurs >= 40px'],
  };

  async execute(
    input: SubagentInputEnvelope<LightingShadowContext>,
    gateway: LlmGateway
  ): Promise<SubagentOutputEnvelope<LightingShadowOutput>> {
    const payload = await runLightingShadowEngine(
      input.context.outDir,
      input.context.lightSurfaceHex,
      input.context.darkSurfaceHex,
      input.context.lightAngleDeg ?? 135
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
