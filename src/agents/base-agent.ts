import type {
  ModelTier,
  SubagentId,
  SubagentInputEnvelope,
  SubagentOutputEnvelope,
} from '../contracts/common.schema.js';
import type { LlmGateway } from '../orchestrator/llm-gateway.js';

export interface AgentManifest {
  id: SubagentId;
  roleTitle: string;
  preferredModel: ModelTier;
  allowedTools: string[];
  prohibitions: string[];
}

export interface SpecializedAgent<TContext, TPayload> {
  readonly manifest: AgentManifest;
  execute(
    input: SubagentInputEnvelope<TContext>,
    gateway: LlmGateway
  ): Promise<SubagentOutputEnvelope<TPayload>>;
}
