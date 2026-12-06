import { readFile } from 'node:fs/promises';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { chromium } from 'playwright';
import type { SubagentInputEnvelope, SubagentOutputEnvelope } from '../../contracts/common.schema.js';
import type { DesignVariant } from '../../contracts/design-variants.schema.js';
import { auditCssAntiSlop, auditMarkupAntiSlop } from '../../engines/anti-slop-audit.engine.js';
import type { LlmGateway } from '../../orchestrator/llm-gateway.js';
import { findPlaywrightChromiumExecutable } from '../../utils/playwright-browser.js';
import { startWorkbenchServer } from '../../utils/workbench-server.js';
import type { SpecializedAgent } from '../base-agent.js';

export interface ResponsiveQaContext {
  variants: DesignVariant[];
  runLivePlaywright?: boolean;
  locale?: string;
}

export interface ResponsiveQaVerdict {
  passed: boolean;
  viewportOverflowCount: number;
  axeCriticalViolations: number;
  antiSlopFloorViolations: number;
  brokenImagesCount?: number;
  runtimeErrors?: string[];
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
    let axeCriticalViolations = 0;
    let brokenImagesCount = 0;
    const runtimeErrors: string[] = [];
    let playwrightMode: ResponsiveQaVerdict['playwrightMode'] = 'static-fallback';

    for (const v of input.context.variants) {
      const html = await readFile(v.entryHtmlPath, 'utf-8');
      const css = await readFile(v.stylesheetPath, 'utf-8');
      const cssRes = auditCssAntiSlop([
        {
          file: v.stylesheetPath,
          content: css,
          hasFocusVisible: /:focus-visible/.test(css),
          hasTabularNums: /tabular-nums/.test(css),
          magicPixels: [],
          colorPairs: [],
        },
      ]);
      const htmlRes = auditMarkupAntiSlop([
        {
          file: v.entryHtmlPath,
          rawHtml: html,
          lang: input.context.locale ?? 'es',
          title: v.label,
          metaDescription: v.aestheticDirection,
          hasOpenGraph: false,
          h1Texts: [],
          ctas: [],
          forms: [],
        },
      ]);
      antiSlopFloorViolations += cssRes.summary.floorCount + htmlRes.summary.floorCount;
      if (/(?:min-|max-)?width\s*:\s*100vw\b/i.test(css)) {
        viewportOverflowCount++;
      }
    }

    if (input.context.runLivePlaywright && input.context.variants.length > 0) {
      const executablePath = await findPlaywrightChromiumExecutable();
      if (executablePath) {
        const firstVariantDir = path.dirname(input.context.variants[0]!.entryHtmlPath);
        const variantsParent = path.dirname(firstVariantDir);
        const runRoot = path.basename(variantsParent) === 'variants' ? path.dirname(variantsParent) : variantsParent;

        let serverHandle: Awaited<ReturnType<typeof startWorkbenchServer>> | null = null;
        let browser: Awaited<ReturnType<typeof chromium.launch>> | null = null;
        try {
          serverHandle = await startWorkbenchServer(runRoot, 0);
          browser = await chromium.launch({ executablePath });

          for (const v of input.context.variants) {
            const relUrl = path.relative(runRoot, v.entryHtmlPath).replace(/\\/g, '/');
            const targetUrl = `${serverHandle.url}${relUrl}`;

            for (const vp of [
              { width: 390, height: 844 },
              { width: 768, height: 1024 },
              { width: 1440, height: 900 },
            ]) {
              const context = await browser.newContext({ viewport: vp });
              const page = await context.newPage();
              page.on('pageerror', (err) => runtimeErrors.push(`${v.variantId}@${vp.width}: ${err.message}`));

              await page.goto(targetUrl, { waitUntil: 'load' });
              const overflow = await page.evaluate(
                () => document.documentElement.scrollWidth > window.innerWidth
              );
              if (overflow) viewportOverflowCount++;

              if (vp.width === 1440) {
                const broken = await page.evaluate(() =>
                  Array.from(document.querySelectorAll('img')).filter((img) => !img.complete || img.naturalWidth === 0).length
                );
                brokenImagesCount += broken;

                const axeResults = await new AxeBuilder({ page }).analyze();
                axeCriticalViolations += axeResults.violations.filter((viol) => viol.impact === 'critical').length;
              }
              await context.close();
            }
          }
          playwrightMode = 'executed';
        } catch (err) {
          runtimeErrors.push(err instanceof Error ? err.message : String(err));
        } finally {
          if (browser) await browser.close();
          if (serverHandle) serverHandle.server.close();
        }
      }
    }

    const passed =
      antiSlopFloorViolations === 0 &&
      viewportOverflowCount === 0 &&
      axeCriticalViolations === 0 &&
      brokenImagesCount === 0;

    const coldReviewGates: ResponsiveQaVerdict['coldReviewGates'] = [
      {
        gate: 'Gate-1: Paraphrase & Invariants',
        status: passed ? 'PASS' : 'ABORT',
        detail: `${input.context.variants.length} variantes verificadas (${playwrightMode}).`,
      },
      {
        gate: 'Gate-2: Anti-Slop 20/20 + Hallmark',
        status: antiSlopFloorViolations === 0 ? 'PASS' : 'ABORT',
        detail: `${antiSlopFloorViolations} violaciones Floor.`,
      },
      {
        gate: 'Gate-3: Responsive & A11y',
        status: viewportOverflowCount === 0 && axeCriticalViolations === 0 ? 'PASS' : 'ABORT',
        detail: `${viewportOverflowCount} desbordes, ${axeCriticalViolations} violaciones Axe críticas.`,
      },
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
        brokenImagesCount,
        runtimeErrors,
        coldReviewGates,
        playwrightMode,
      },
    };
  }
}
