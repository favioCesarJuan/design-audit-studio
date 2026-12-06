import { z } from 'zod';

export type LlmProviderName = 'auto' | 'anthropic' | 'openai' | 'gemini' | 'ollama' | 'deterministic-mock';

export interface LlmGatewayOptions {
  provider: LlmProviderName;
}

export interface StructuredLlmRequest<T> {
  systemPrompt: string;
  userPrompt: string;
  schema: z.ZodType<T>;
  fallback: () => T;
  modelHint?: string;
  timeoutMs?: number;
}

export interface StructuredLlmResult<T> {
  data: T;
  source: 'llm' | 'fallback';
  provider: LlmProviderName;
  warning?: string;
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return fenceMatch?.[1] ? fenceMatch[1].trim() : trimmed;
}

export class LlmGateway {
  public readonly mode: 'heuristic-deterministic' | 'llm-assisted';

  constructor(private readonly options: LlmGatewayOptions = { provider: 'deterministic-mock' }) {
    const hasKey = Boolean(
      process.env['GEMINI_API_KEY'] || process.env['ANTHROPIC_API_KEY'] || process.env['OPENAI_API_KEY']
    );
    const isOllama = options.provider === 'ollama';
    this.mode = options.provider !== 'deterministic-mock' && (hasKey || isOllama) ? 'llm-assisted' : 'heuristic-deterministic';
  }

  getProviderLabel(): string {
    return this.options.provider;
  }

  private resolveActiveProvider(): Exclude<LlmProviderName, 'auto' | 'deterministic-mock'> | null {
    if (this.options.provider === 'deterministic-mock') return null;
    if (this.options.provider !== 'auto') return this.options.provider;
    if (process.env['GEMINI_API_KEY']) return 'gemini';
    if (process.env['ANTHROPIC_API_KEY']) return 'anthropic';
    if (process.env['OPENAI_API_KEY']) return 'openai';
    return null;
  }

  async generateStructured<T>(request: StructuredLlmRequest<T>): Promise<StructuredLlmResult<T>> {
    if (this.mode === 'heuristic-deterministic') {
      return {
        data: request.fallback(),
        source: 'fallback',
        provider: this.options.provider,
      };
    }

    const active = this.resolveActiveProvider();
    if (!active) {
      return {
        data: request.fallback(),
        source: 'fallback',
        provider: this.options.provider,
        warning: 'No API credentials detected; using deterministic fallback.',
      };
    }

    try {
      const text = await this.invokeProviderJson(active, request.systemPrompt, request.userPrompt, request.modelHint, request.timeoutMs ?? 25000);
      const parsed = request.schema.parse(JSON.parse(stripJsonFences(text)));
      return {
        data: parsed,
        source: 'llm',
        provider: active,
      };
    } catch (err) {
      return {
        data: request.fallback(),
        source: 'fallback',
        provider: active,
        warning: err instanceof Error ? err.message : String(err),
      };
    }
  }

  private async invokeProviderJson(
    provider: Exclude<LlmProviderName, 'auto' | 'deterministic-mock'>,
    systemPrompt: string,
    userPrompt: string,
    modelHint?: string,
    timeoutMs = 25000
  ): Promise<string> {
    const signal = AbortSignal.timeout(timeoutMs);

    if (provider === 'gemini') {
      const apiKey = process.env['GEMINI_API_KEY'];
      if (!apiKey) throw new Error('GEMINI_API_KEY not configured.');
      const model = modelHint ?? process.env['GEMINI_MODEL'] ?? 'gemini-2.5-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
        signal,
      });
      if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
      const json = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
      const out = json.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!out) throw new Error('Empty response from Gemini');
      return out;
    }

    if (provider === 'anthropic') {
      const apiKey = process.env['ANTHROPIC_API_KEY'];
      if (!apiKey) throw new Error('ANTHROPIC_API_KEY not configured.');
      const model = modelHint ?? process.env['ANTHROPIC_MODEL'] ?? 'claude-3-5-sonnet-latest';
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model,
          max_tokens: 2048,
          system: `${systemPrompt}\nRespond strictly with valid JSON.`,
          messages: [{ role: 'user', content: userPrompt }],
        }),
        signal,
      });
      if (!res.ok) throw new Error(`Anthropic HTTP ${res.status}`);
      const json = (await res.json()) as { content?: Array<{ text?: string }> };
      const out = json.content?.[0]?.text;
      if (!out) throw new Error('Empty response from Anthropic');
      return out;
    }

    if (provider === 'openai') {
      const apiKey = process.env['OPENAI_API_KEY'];
      if (!apiKey) throw new Error('OPENAI_API_KEY not configured.');
      const model = modelHint ?? process.env['OPENAI_MODEL'] ?? 'gpt-4o-mini';
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
        signal,
      });
      if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
      const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const out = json.choices?.[0]?.message?.content;
      if (!out) throw new Error('Empty response from OpenAI');
      return out;
    }

    // ollama local REST API
    const host = process.env['OLLAMA_HOST'] ?? 'http://127.0.0.1:11434';
    const model = modelHint ?? process.env['OLLAMA_MODEL'] ?? 'qwen2.5-coder:7b';
    const res = await fetch(`${host.replace(/\/+$/, '')}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        stream: false,
        format: 'json',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
      signal,
    });
    if (!res.ok) throw new Error(`Ollama HTTP ${res.status}`);
    const json = (await res.json()) as { message?: { content?: string } };
    const out = json.message?.content;
    if (!out) throw new Error('Empty response from Ollama');
    return out;
  }
}
