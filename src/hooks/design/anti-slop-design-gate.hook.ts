import { auditCssAntiSlop, auditMarkupAntiSlop } from '../../engines/anti-slop-audit.engine.js';
import type { DeterministicHook, HookErrorDetail, HookResult } from '../hook-runner.js';

export interface AntiSlopDesignInput {
  pages: Array<{ file: string; rawHtml: string }>;
  stylesheets: Array<{ file: string; content: string }>;
}

const EXTRA_SLOP_MARKUP_RULES: Array<{ code: string; regex: RegExp; msg: string }> = [
  { code: 'SLOP-01', regex: /<(?:button|a)\b[^>]*>[^<]*(?:→|->|ArrowRight|ChevronRight)/i, msg: 'Arrows inside CTA buttons are forbidden.' },
  { code: 'SLOP-02', regex: /[A-Za-zÁÉÍÓÚÑáéíóúñ0-9]\s+[·•]\s+[A-Za-zÁÉÍÓÚÑáéíóúñ0-9]/, msg: 'Decorative middle dots between words are forbidden.' },
  { code: 'SLOP-06', regex: /[✨✦✧]/, msg: 'Sparkle icons are forbidden.' },
  { code: 'SLOP-08', regex: /\b(?:sin\s+esfuerzo|effortless(?:ly)?)\b/i, msg: 'Cliché phrase "sin esfuerzo/effortless" is forbidden.' },
  { code: 'SLOP-12', regex: /Instrument[\s+_-]?Serif/i, msg: 'Instrument Serif font is forbidden.' },
  { code: 'SLOP-16', regex: /\b(?:transforma(?:\s+tu)?|transform\s+your)\b/i, msg: 'Cliché filler "transforma/transform" is forbidden.' },
];

export class AntiSlopDesignGateHook implements DeterministicHook<AntiSlopDesignInput> {
  readonly name = 'anti-slop-design-gate' as const;

  async run(phase: string, input: AntiSlopDesignInput): Promise<HookResult> {
    const errors: HookErrorDetail[] = [];

    const cssAudit = auditCssAntiSlop(
      input.stylesheets.map((s) => ({
        file: s.file,
        content: s.content,
        hasFocusVisible: /:focus-visible/.test(s.content),
        hasTabularNums: /tabular-nums/.test(s.content),
        magicPixels: [],
        colorPairs: [],
      }))
    );
    for (const f of cssAudit.findings) {
      if (f.severity === 'critical' || f.severity === 'high' || f.severity === 'medium') {
        errors.push({ code: f.id, message: f.title, path: f.affectedTargets[0] });
      }
    }

    const markupAudit = auditMarkupAntiSlop(
      input.pages.map((p) => ({
        file: p.file,
        rawHtml: p.rawHtml,
        lang: 'es',
        title: 'Studio Output',
        metaDescription: 'Generated UI surface',
        hasOpenGraph: false,
        h1Texts: [],
        ctas: [],
        forms: [],
        hasViewportMeta: /name=["']viewport["']/i.test(p.rawHtml),
        hasTitle: /<title>/i.test(p.rawHtml),
        hasH1: /<h1\b/i.test(p.rawHtml),
      }))
    );
    for (const f of markupAudit.findings) {
      if (f.severity === 'critical' || f.severity === 'high' || f.severity === 'medium') {
        errors.push({ code: f.id, message: f.title, path: f.affectedTargets[0] });
      }
    }

    for (const page of input.pages) {
      const noComments = page.rawHtml.replace(/<!--[\s\S]*?-->/g, '');
      for (const rule of EXTRA_SLOP_MARKUP_RULES) {
        if (rule.regex.test(noComments)) {
          errors.push({ code: rule.code, message: `${rule.msg} (${page.file})`, path: page.file });
        }
      }
    }

    return {
      hookName: this.name,
      phase,
      passed: errors.length === 0,
      timestamp: new Date().toISOString(),
      errors,
      metrics: {
        checkedPages: input.pages.length,
        checkedStylesheets: input.stylesheets.length,
      },
    };
  }
}
