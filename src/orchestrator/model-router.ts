import { readFile } from 'node:fs/promises';
import type { ModelAssignment, ModelTier, RoutingMode } from '../contracts/common.schema.js';
import { resolvePackagePath } from '../utils/package-root.js';

export interface PhaseRoutingConfigEntry {
  agentId: string;
  secondaryAgentId?: string;
  preferredModel: ModelTier;
  technicalHelperModel?: 'hydrogen';
  effort: 'medium' | 'high';
  rationale: string;
}

export interface ModelsConfig {
  version: string;
  defaultRoutingMode: RoutingMode;
  models: {
    argon: { id: 'gemini-4-argon'; displayName: string; strengths: string[] };
    hydrogen: { id: 'gemini-4-hydrogen'; displayName: string; strengths: string[] };
  };
  phaseRouting: Record<string, PhaseRoutingConfigEntry>;
  designPhaseRouting?: Record<string, PhaseRoutingConfigEntry>;
  hooksExecutionModel: {
    preferredModel: 'hydrogen';
    effort: 'medium' | 'high';
    rationale: string;
  };
}

export class ModelRouter {
  constructor(private readonly config: ModelsConfig) {}

  static async loadFromConfig(configPath?: string): Promise<ModelRouter> {
    const resolved = configPath ?? resolvePackagePath('config', 'models.config.json');
    const raw = await readFile(resolved, 'utf-8');
    const parsed = JSON.parse(raw) as ModelsConfig;
    return new ModelRouter(parsed);
  }

  resolveForPhase(phase: string, routingMode: RoutingMode = this.config.defaultRoutingMode): ModelAssignment {
    const entry = this.config.phaseRouting[phase] ?? this.config.designPhaseRouting?.[phase];
    if (!entry) {
      throw new Error(`No model routing configured for phase "${phase}".`);
    }

    let modelTier: ModelTier = entry.preferredModel;
    if (routingMode === 'hydrogen-only') {
      modelTier = 'hydrogen';
    } else if (routingMode === 'argon-only') {
      modelTier = 'argon';
    }

    const modelId = this.config.models[modelTier].id;

    return {
      routingMode,
      modelTier,
      modelId,
      effortLevel: entry.effort,
      technicalHelperTier:
        routingMode === 'auto' && entry.technicalHelperModel ? entry.technicalHelperModel : undefined,
      rationale:
        routingMode === 'auto'
          ? entry.rationale
          : `Override explícito mediante --mode=${routingMode} (original: ${entry.preferredModel}).`,
    };
  }

  resolveForHooks(routingMode: RoutingMode = this.config.defaultRoutingMode): ModelAssignment {
    const tier: ModelTier = routingMode === 'argon-only' ? 'argon' : this.config.hooksExecutionModel.preferredModel;
    return {
      routingMode,
      modelTier: tier,
      modelId: this.config.models[tier].id,
      effortLevel: this.config.hooksExecutionModel.effort,
      rationale: this.config.hooksExecutionModel.rationale,
    };
  }
}
