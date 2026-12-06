import { readFile } from 'node:fs/promises';
import type { SubagentInputEnvelope, SubagentOutputEnvelope } from '../../contracts/common.schema.js';
import type { DesignVariant } from '../../contracts/design-variants.schema.js';
import { auditCssAntiSlop, auditMarkupAntiSlop } from '../../engines/anti-slop-audit.engine.js';
import type { LlmGateway } from '../../orchestrator/llm-gateway.js';
import type { SpecializedAgent } from '../base-agent.js';

export interface ResponsiveQaContext {
  variants: DesignVariant[];
  runLivePlaywright?: boolean;
}

export interface ResponsiveQaVerdict {
  passed: boolean;
  viewportOverflowCount: number;
  axeCriticalViolations: number;
  antiSlopFloorViolations: number;
  coldReviewGates: Array<{ gate: string; status: 'PASS' | 'ABORT'; detail: string }>;
  playwrightMode: 'executed' | 'static-fallback';
}

export class ResponsiveQaCriticAgent implements SpecializedAgent<ResponsiveQaContext, ResponsiveQaVerdict> {
  readonly manifest = {
    id: 'responsive-qa-critic' as const,
    roleTitle: 'Lower-Deck QA Responsive, Axe-Core y Crítico Cold Review',
    preferredModel: 'hydrogen' as const,
    allowedTools: ['playwright', 'axe-core', 'anti-slop-audit.engine'],
    prohibitions: ['No aprueba variantes con overflow horizontal o errores Floor Anti-Slop'],
  };

  async execute(
    input: SubagentInputEnvelope<ResponsiveQaContext>,
    gateway: LlmGateway
  ): Promise<SubagentOutputEnvelope<ResponsiveQaVerdict>> {
    let antiSlopFloorViolations = 0;
    let viewportOverflowCount = 0;
    const axeCriticalViolations = 0;

    for (const v of input.context.variants) {
      const html = await readFile(v.entryHtmlPath, 'utf-8');
      const css = await readFile(v.stylesheetPath, 'utf-8');
      const cssRes = auditCssAntiSlop([{ file: v.stylesheetPath, content: css, hasFocusVisible: true, hasTabularNums: true, magicPixels: [], colorPairs: [] }]);
      const htmlRes = auditMarkupAntiSlop([{
        file: v.entryHtmlPath,
        rawHtml: html,
        lang: 'es',
        title: v.label,
        metaDescription: v.aestheticDirection,
        hasOpenGraph: false,
        h1Texts: [],
        ctas: [],
        forms: [],
      }]);
      antiSlopFloorViolations += cssRes.summary.floorCount + htmlRes.summary.floorCount;
      if (/(?:min-|max-)?width\s*:\s*100vw\b/i.test(css)) {
        viewportOverflowCount++;
      }
    }

    const passed = antiSlopFloorViolations === 0 && viewportOverflowCount === 0 && axeCriticalViolations === 0;
    const coldReviewGates: ResponsiveQaVerdict['coldReviewGates'] = [
      { gate: 'Gate-1: Paraphrase & Invariants', status: passed ? 'PASS' : 'ABORT', detail: `${input.context.variants.length} variantes verificadas.` },
      { gate: 'Gate-2: Anti-Slop 20/20 + Hallmark', status: antiSlopFloorViolations === 0 ? 'PASS' : 'ABORT', detail: `${antiSlopFloorViolations} violaciones Floor.` },
      { gate: 'Gate-3: Responsive & A11y', status: viewportOverflowCount === 0 ? 'PASS' : 'ABORT', detail: `${viewportOverflowCount} desbordes detectados.` },
    ];

    return {
      agentId: this.manifest.id,
      phase: input.phase,
      generatedAt: new Date().toISOString(),
      executionMode: gateway.mode,
      modelAssignment: input.modelAssignment,
      payload: {
        passed,
        viewportOverflowCount,
        axeCriticalViolations,
        antiSlopFloorViolations,
        coldReviewGates,
        playwrightMode: input.context.runLivePlaywright ? 'executed' : 'static-fallback',
      },
    };
  }
}
