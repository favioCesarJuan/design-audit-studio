export type LlmProviderName = 'auto' | 'anthropic' | 'openai' | 'gemini' | 'ollama' | 'deterministic-mock';

export interface LlmGatewayOptions {
  provider: LlmProviderName;
}

export class LlmGateway {
  public readonly mode: 'heuristic-deterministic' | 'llm-assisted';

  constructor(private readonly options: LlmGatewayOptions = { provider: 'deterministic-mock' }) {
    const hasKey = Boolean(
      process.env['ANTHROPIC_API_KEY'] || process.env['OPENAI_API_KEY'] || process.env['GEMINI_API_KEY']
    );
    this.mode =
      options.provider !== 'deterministic-mock' && hasKey
        ? 'llm-assisted'
        : 'heuristic-deterministic';
  }

  getProviderLabel(): string {
    return this.options.provider;
  }
}
