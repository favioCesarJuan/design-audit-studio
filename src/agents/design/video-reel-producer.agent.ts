import type { SubagentInputEnvelope, SubagentOutputEnvelope } from '../../contracts/common.schema.js';
import type { DesignBrief } from '../../contracts/design-brief.schema.js';
import type { DtcgTokens } from '../../contracts/design-tokens.schema.js';
import type { ReelRenderResult, ReelStoryboard, VideoFormat } from '../../contracts/reel-campaign.schema.js';
import { runReelProductionEngine } from '../../engines/reel-storyboard.engine.js';
import type { LlmGateway } from '../../orchestrator/llm-gateway.js';
import type { SpecializedAgent } from '../base-agent.js';

export interface VideoReelContext {
  outDir: string;
  brief: DesignBrief;
  tokens: DtcgTokens;
  format?: VideoFormat;
  engine?: 'auto' | 'remotion' | 'ffmpeg';
  durationScale?: number;
  burnCaptions?: boolean;
}

export interface VideoReelResult {
  storyboard: ReelStoryboard;
  renderResult: ReelRenderResult;
}

export class VideoReelProducerAgent implements SpecializedAgent<VideoReelContext, VideoReelResult> {
  readonly manifest = {
    id: 'video-reel-producer' as const,
    roleTitle: 'Productor de Reels, Demos y Video Programático',
    preferredModel: 'argon' as const,
    allowedTools: ['reel-storyboard.engine', 'remotion', 'ffmpeg'],
    prohibitions: ['No entrega videos sin archivo .srt ni sin validación ffprobe'],
  };

  async execute(
    input: SubagentInputEnvelope<VideoReelContext>,
    gateway: LlmGateway
  ): Promise<SubagentOutputEnvelope<VideoReelResult>> {
    const payload = await runReelProductionEngine(input.context.outDir, input.context.brief, input.context.tokens, {
      format: input.context.format,
      engine: input.context.engine,
      durationScale: input.context.durationScale,
      burnCaptions: input.context.burnCaptions,
    });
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
