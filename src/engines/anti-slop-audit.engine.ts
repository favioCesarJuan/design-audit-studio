/**
 * Deterministic static anti-slop audit rules for CSS, Markup, and Copy.
 * Selected static ("Class M") gates selectively adapted from Nutlope/hallmark (MIT License).
 */
import type { EvidenceRef, Finding, FindingCategory, Severity } from '../contracts/common.schema.js';
import type { RepoScanResult } from '../discovery/repo-scanner.js';

export type AntiSlopTier = 'floor' | 'reflex' | 'finish';

export interface AntiSlopSummary {
  floorCount: number;
  reflexCount: number;
  finishCount: number;
  gatesTriggered: string[];
}

export interface AntiSlopAuditOutput {
  findings: Finding[];
  summary: AntiSlopSummary;
}

interface CssRuleBlock {
  selector: string;
  body: string;
  selectorLine: number;
  bodyStartIndex: number;
  inKeyframes: boolean;
  inFontFace: boolean;
  inStartingStyle: boolean;
}

interface HtmlTagToken {
  name: string;
  attrs: string;
  isClose: boolean;
  isSelfClosing: boolean;
  startIndex: number;
  endIndex: number;
  line: number;
}

const VOID_HTML_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr',
]);

const CARD_WORD_RE = /(^|-)card(--[\w-]+)?$/i;
const CONTAINER_CLASS_RE = /(grid|list|rail|row|wrap|deck|group|stack|container|section|scroller|track)/i;
const SAFE_EMOJI_RE = /(?![©®™‼⁉\u2190-\u21FF])\p{Extended_Pictographic}/u;

const ICON_LIBRARY_PATTERNS: Array<{ name: string; regex: RegExp }> = [
  { name: 'lucide', regex: /\blucide(?:-[a-z0-9-]+)?\b|data-lucide=/i },
  { name: 'heroicons', regex: /heroicon(?:s)?/i },
  { name: 'material-symbols', regex: /material-(?:icons|symbols)/i },
  { name: 'phosphor', regex: /phosphor-icons|\bph-(?:bold|fill|light|duotone|thin|regular)\b/i },
  { name: 'font-awesome', regex: /font-?awesome|\bfa-(?:solid|regular|brands|light)\b/i },
  { name: 'tabler', regex: /tabler-icons|\bti\s+ti-[a-z]/i },
  { name: 'bootstrap-icons', regex: /bootstrap-icons|\bbi\s+bi-[a-z]/i },
  { name: 'feather', regex: /feather-icons|data-feather=/i },
];

const AI_BUZZWORD_RE =
  /\b(?:seamless|robust|empower|supercharge|elevate|effortless(?:ly)?|unlock|unleash|next-generation|world-class|best-in-class|industry-leading|mission-critical|future-proof|sin\s+esfuerzo|transforma(?:\s+tu)?)\b/gi;
const DUMMY_NAME_RE = /\b(?:jane\s+doe|john\s+doe|lorem\s+ipsum|99\.9%\s+uptime|10,000\+\s+(?:users|teams|usuarios))\b/i;
const STARTUP_CLICHE_RE = /\b(?:acme|nexus|globex|synergy\s+corp)\b/i;
const FILLER_OPENER_RE =
  /\b(?:built\s+for\s+the\s+modern\s+team|in\s+today['’]s\s+(?:fast-paced\s+)?landscape)\b|made\s+with\s+(?:♥|❤|love\s+by)|^(?:zero\s+friction|build\s+faster|ship\s+smarter|sin\s+límites|más\s+rápido)\.?$/i;

export function createEmptyAntiSlopSummary(): AntiSlopSummary {
  return { floorCount: 0, reflexCount: 0, finishCount: 0, gatesTriggered: [] };
}

export function mergeAntiSlopSummaries(a: AntiSlopSummary, b: AntiSlopSummary): AntiSlopSummary {
  return {
    floorCount: a.floorCount + b.floorCount,
    reflexCount: a.reflexCount + b.reflexCount,
    finishCount: a.finishCount + b.finishCount,
    gatesTriggered: Array.from(new Set([...a.gatesTriggered, ...b.gatesTriggered])).sort(),
  };
}

function lineNumberAt(content: string, index: number): number {
  const safeIdx = Math.max(0, Math.min(index, content.length));
  return content.slice(0, safeIdx).split(/\r?\n/).length;
}

function stripCssCommentsPreservingLines(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, ' '));
}

function stripHtmlCommentsPreservingLines(markup: string): string {
  return markup.replace(/<!--[\s\S]*?-->/g, (match) => match.replace(/[^\n]/g, ' '));
}

function stripScriptAndStylePreservingLines(markup: string): string {
  return stripHtmlCommentsPreservingLines(markup).replace(
    /<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,
    (match) => match.replace(/[^\n]/g, ' ')
  );
}

/** Walk CSS rule blocks while preserving brace hierarchy and original line numbers. */
function iterCssRuleBlocks(strippedCss: string): CssRuleBlock[] {
  const blocks: CssRuleBlock[] = [];
  interface Frame {
    header: string;
    headerIndex: number;
    openBraceIndex: number;
    hasChildBlocks: boolean;
  }
  const stack: Frame[] = [];
  let tokenStart = 0;
  let quote: string | null = null;

  for (let i = 0; i < strippedCss.length; i++) {
    const ch = strippedCss[i]!;
    if (quote) {
      if (ch === '\\') {
        i++;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === ';') {
      tokenStart = i + 1;
      continue;
    }
    if (ch === '{') {
      const rawHeader = strippedCss.slice(tokenStart, i).trim();
      const wsOffset = strippedCss.slice(tokenStart, i).search(/\S/);
      const headerIndex = tokenStart + (wsOffset >= 0 ? wsOffset : 0);
      if (stack.length > 0) stack[stack.length - 1]!.hasChildBlocks = true;
      stack.push({ header: rawHeader, headerIndex, openBraceIndex: i, hasChildBlocks: false });
      tokenStart = i + 1;
      continue;
    }
    if (ch === '}' && stack.length > 0) {
      const top = stack.pop()!;
      if (!top.hasChildBlocks) {
        const ancestors = stack.map((f) => f.header.toLowerCase());
        const lowerSel = top.header.toLowerCase();
        blocks.push({
          selector: top.header,
          body: strippedCss.slice(top.openBraceIndex + 1, i),
          selectorLine: lineNumberAt(strippedCss, top.headerIndex),
          bodyStartIndex: top.openBraceIndex + 1,
          inKeyframes: ancestors.some((a) => a.startsWith('@keyframes')) || lowerSel.startsWith('@keyframes'),
          inFontFace: lowerSel.startsWith('@font-face') || ancestors.some((a) => a.startsWith('@font-face')),
          inStartingStyle:
            ancestors.some((a) => a.startsWith('@starting-style')) || lowerSel.startsWith('@starting-style'),
        });
      }
      tokenStart = i + 1;
    }
  }
  return blocks;
}

function extractGradientCalls(value: string): string[] {
  const calls: string[] = [];
  const startRe = /(?:linear|radial|conic)-gradient\(/gi;
  let m: RegExpExecArray | null;
  while ((m = startRe.exec(value)) !== null) {
    let depth = 1;
    let i = m.index + m[0].length;
    for (; i < value.length && depth > 0; i++) {
      if (value[i] === '(') depth++;
      else if (value[i] === ')') depth--;
    }
    calls.push(value.slice(m.index, i));
  }
  return calls;
}

function isAiSlopGradient(gradientCall: string): boolean {
  const hasPurple =
    /#(?:6d28d9|7c3aed|8b5cf6|9333ea|a855f7|c084fc|6366f1|4f46e5|818cf8)\b|\b(?:purple|violet|indigo)\b|hsla?\(\s*(?:2[5-9]\d|30\d)|oklch\(\s*[^)]+\s+(?:2[6-9]\d|3[0-2]\d)(?:\.\d+)?(?:\s|deg|\))/i.test(
      gradientCall
    );
  const hasBlueCyan =
    /#(?:2563eb|3b82f6|1d4ed8|06b6d4|22d3ee|00f5ff|38bdf8|0ea5e9)\b|\b(?:blue|cyan|aqua|skyblue)\b|hsla?\(\s*(?:1[89]\d|2[0-4]\d)|oklch\(\s*[^)]+\s+(?:1[89]\d|2[0-5]\d)(?:\.\d+)?(?:\s|deg|\))/i.test(
      gradientCall
    );
  const hasPink =
    /#(?:ec4899|db2777|f43f5e|d946ef|e879f9)\b|\b(?:pink|fuchsia|magenta)\b|hsla?\(\s*(?:31\d|3[2-4]\d)|oklch\(\s*[^)]+\s+(?:32\d|3[3-5]\d)(?:\.\d+)?(?:\s|deg|\))/i.test(
      gradientCall
    );
  return (hasPurple && (hasBlueCyan || hasPink)) || (/\bcyan\b|#00f5ff|#22d3ee|#06b6d4/i.test(gradientCall) && /#0|#1|black|rgb\(\s*[0-2]?\d,/i.test(gradientCall));
}

function isChromaticColor(rawColor: string): boolean {
  const trimmed = rawColor.trim().toLowerCase();
  if (trimmed.startsWith('#')) {
    const hex = trimmed.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      return !(hex[0] === hex[1] && hex[1] === hex[2]);
    }
    if (hex.length === 6 || hex.length === 8) {
      return !(hex.slice(0, 2) === hex.slice(2, 4) && hex.slice(2, 4) === hex.slice(4, 6));
    }
    return false;
  }
  const rgbMatch = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/.exec(trimmed);
  if (rgbMatch) {
    const alpha = rgbMatch[4] !== undefined ? Number(rgbMatch[4]) : 1;
    if (alpha === 0) return false;
    return !(rgbMatch[1] === rgbMatch[2] && rgbMatch[2] === rgbMatch[3]);
  }
  const oklchMatch = /^oklch\(\s*[\d.%]+(?:\s+)([\d.]+)/.exec(trimmed);
  if (oklchMatch) return Number(oklchMatch[1]) > 0.02;
  const hslaMatch = /^hsla?\(\s*[\d.]+\s*,\s*([\d.]+)%/.exec(trimmed);
  if (hslaMatch) return Number(hslaMatch[1]) > 5;
  return true;
}

interface FindingBuilderInput {
  id: string;
  agentId: Finding['agentId'];
  category: FindingCategory;
  severity: Severity;
  title: string;
  description: string;
  domainImpact: string;
  recommendation: string;
  effort: Finding['effort'];
  impactScore: number;
  confidenceScore: number;
  file: string;
  line: number;
  snippetOrValue: string;
  affectedTargets?: string[];
}

function buildFinding(input: FindingBuilderInput): Finding {
  const evidence: EvidenceRef[] = [
    {
      type: 'file-line',
      target: `${input.file}:${input.line}`,
      routeOrPath: input.file,
      snippetOrValue: input.snippetOrValue.slice(0, 140),
    },
  ];
  return {
    id: input.id,
    agentId: input.agentId,
    category: input.category,
    severity: input.severity,
    title: input.title,
    description: input.description,
    domainImpact: input.domainImpact,
    recommendation: input.recommendation,
    effort: input.effort,
    impactScore: input.impactScore,
    confidenceScore: input.confidenceScore,
    evidence,
    affectedTargets: input.affectedTargets ?? [input.file],
  };
}

function recordSummary(summary: AntiSlopSummary, tier: AntiSlopTier, gateId: string): void {
  if (tier === 'floor') summary.floorCount++;
  else if (tier === 'reflex') summary.reflexCount++;
  else summary.finishCount++;
  if (!summary.gatesTriggered.includes(gateId)) summary.gatesTriggered.push(gateId);
}

/** Audit CSS stylesheets against selected static Hallmark Floor & Reflex gates. */
export function auditCssAntiSlop(cssFiles: RepoScanResult['cssFiles']): AntiSlopAuditOutput {
  const findings: Finding[] = [];
  const summary = createEmptyAntiSlopSummary();
  const counters: Record<string, number> = {};
  const nextId = (gate: string) => {
    counters[gate] = (counters[gate] ?? 0) + 1;
    return `UX-SLOP-G${gate.toUpperCase()}-${String(counters[gate]).padStart(3, '0')}`;
  };

  const anyReducedMotion = cssFiles.some((f) =>
    /@media[^{]*prefers-reduced-motion\s*:\s*reduce/i.test(stripCssCommentsPreservingLines(f.content))
  );

  for (const css of cssFiles) {
    const stripped = stripCssCommentsPreservingLines(css.content);
    const blocks = iterCssRuleBlocks(stripped);
    const seenGatesInFile = new Set<string>();

    const emitOnce = (tier: AntiSlopTier, gate: string, opts: Omit<FindingBuilderInput, 'id' | 'agentId' | 'file'>) => {
      if (seenGatesInFile.has(gate)) return;
      seenGatesInFile.add(gate);
      recordSummary(summary, tier, gate);
      findings.push(buildFinding({ ...opts, id: nextId(gate), agentId: 'design-polish-themer', file: css.file }));
    };

    const g48Hits: Array<{ line: number; value: string }> = [];
    let g27MotionHit: { line: number; snippet: string } | null = null;

    if (!anyReducedMotion) {
      const kfMatch = /@keyframes\s+[a-zA-Z0-9_-]+/.exec(stripped);
      if (kfMatch) {
        g27MotionHit = { line: lineNumberAt(stripped, kfMatch.index), snippet: kfMatch[0] };
      }
    }

    for (const block of blocks) {
      const isTokenScope =
        block.inFontFace ||
        block.inKeyframes ||
        /^\s*(?::root|\[data-theme[^\]]*\]|\.dark\b|\.light\b|html\[data-theme)/i.test(block.selector);

      // Gate 2a: AI-slop gradients & gradient text
      const clipText = /(?:-webkit-)?background-clip\s*:\s*text\b/i.test(block.body);
      for (const grad of extractGradientCalls(block.body)) {
        if (isAiSlopGradient(grad) || (clipText && /(?:purple|violet|indigo|cyan|pink|#(?:7c3aed|8b5cf6|3b82f6|06b6d4|ec4899))/i.test(grad))) {
          const offset = block.body.indexOf(grad);
          emitOnce('floor', '2a', {
            category: 'art-polish',
            severity: 'medium',
            title: 'Gradiente cliché de alto brillo detectado (Gate 2a)',
            description: `La regla "${block.selector}" en ${css.file} usa un gradiente púrpura/azul/cian o rosa asociado a plantillas genéricas.`,
            domainImpact: 'Reduce la originalidad visual y puede comprometer la legibilidad si se aplica a texto.',
            recommendation: 'Reemplazar por tinta sólida de marca o un gradiente sutil de un solo matiz derivado de tokens del tema.',
            effort: 'xs',
            impactScore: 6,
            confidenceScore: 9,
            line: lineNumberAt(stripped, block.bodyStartIndex + Math.max(0, offset)),
            snippetOrValue: grad,
          });
        }
      }

      // Gate 6a: vh without dvh/svh fallback
      const vhMatch = /(?:^|;|\s)(min-height|height)\s*:\s*[^;{}]*(?:[89]\d|100)vh\b/i.exec(block.body);
      if (vhMatch) {
        const prop = vhMatch[1]!.toLowerCase();
        const fallbackRe = new RegExp(`(?:^|;|\\s)${prop}\\s*:[^;{}]*(?:dvh|svh)\\b`, 'i');
        if (!fallbackRe.test(block.body)) {
          emitOnce('floor', '6a', {
            category: 'art-polish',
            severity: 'medium',
            title: `Altura en viewport 100vh sin respaldo dvh/svh en "${block.selector}" (Gate 6a)`,
            description: `${css.file} define ${prop} en unidades vh sin una declaración alternativa en dvh/svh para navegadores móviles.`,
            domainImpact: 'Causa recorte de botones y saltos de scroll bajo la barra dinámica en iOS/Android.',
            recommendation: `Agregar "${prop}: 100dvh;" (o svh) inmediatamente después de la regla en vh.`,
            effort: 'xs',
            impactScore: 7,
            confidenceScore: 10,
            line: lineNumberAt(stripped, block.bodyStartIndex + vhMatch.index),
            snippetOrValue: vhMatch[0].trim(),
          });
        }
      }

      // Gate 10a: transition: all or layout-thrashing transition properties
      const transMatch = /(?:^|;|\s)(?:transition|transition-property)\s*:\s*([^;}{]+)/i.exec(block.body);
      if (transMatch?.[1] && !/^\s*(?:none|inherit|initial)\b/i.test(transMatch[1])) {
        const transVal = transMatch[1].trim();
        if (/\ball\b|\b(?:width|height|top|left|right|bottom|grid-template-columns|grid-template-rows)\b/i.test(transVal)) {
          emitOnce('floor', '10a', {
            category: 'art-polish',
            severity: 'high',
            title: `Transición costosa de layout ("${transVal.slice(0, 40)}") (Gate 10a)`,
            description: `La regla "${block.selector}" en ${css.file} anima "all" o propiedades geométricas que disparan reflow.`,
            domainImpact: 'Degrada los FPS durante interacciones y provoca tirones visuales en dispositivos móviles.',
            recommendation: 'Limitar transition-property a transform y opacity con curvas explícitas.',
            effort: 's',
            impactScore: 8,
            confidenceScore: 9,
            line: lineNumberAt(stripped, block.bodyStartIndex + transMatch.index),
            snippetOrValue: transMatch[0].trim(),
          });
        }
        if (!anyReducedMotion && !g27MotionHit && /\b(?:transform|all)\b/i.test(transVal)) {
          g27MotionHit = {
            line: lineNumberAt(stripped, block.bodyStartIndex + transMatch.index),
            snippet: transMatch[0].trim(),
          };
        }
      }

      if (!anyReducedMotion && !g27MotionHit) {
        const animMatch = /(?:^|;|\s)animation(?:-name)?\s*:\s*(?!none\b)([^;}{]+)/i.exec(block.body);
        if (animMatch) {
          g27MotionHit = {
            line: lineNumberAt(stripped, block.bodyStartIndex + animMatch.index),
            snippet: animMatch[0].trim(),
          };
        }
      }

      // Gate 15: Focus ring transition latency
      if (/:focus(?:-visible|-within)?\b/i.test(block.selector) && transMatch?.[1]) {
        if (/\b(?:outline|outline-color|outline-offset|box-shadow|all)\b/i.test(transMatch[1])) {
          emitOnce('floor', '15', {
            category: 'accessibility',
            severity: 'medium',
            title: `Anillo de foco con latencia por transición en "${block.selector}" (Gate 15)`,
            description: `La regla de foco en ${css.file} aplica transición sobre outline o box-shadow, retardando la respuesta visual al tabular.`,
            domainImpact: 'Reduce la sensación de inmediatez para usuarios que navegan por teclado.',
            recommendation: 'Renderizar el anillo :focus-visible de forma instantánea sin transición en outline/box-shadow.',
            effort: 'xs',
            impactScore: 6,
            confidenceScore: 9,
            line: lineNumberAt(stripped, block.bodyStartIndex + transMatch.index),
            snippetOrValue: transMatch[0].trim(),
          });
        }
      }

      // Gate 29: Glow & blurred floating orb wash
      const blurMatch = /filter\s*:\s*[^;{}]*blur\(\s*(\d+(?:\.\d+)?)px\s*\)/i.exec(block.body);
      if (blurMatch && parseFloat(blurMatch[1]!) >= 40) {
        emitOnce('reflex', '29', {
          category: 'art-polish',
          severity: 'low',
          title: `Orbe/halo con blur excesivo (${blurMatch[1]}px) en "${block.selector}" (Gate 29)`,
          description: `${css.file} usa filter: blur(${blurMatch[1]}px), patrón típico de brillos ambientales pesados en GPU.`,
          domainImpact: 'Recarga el compositor gráfico y añade ruido decorativo sin valor informativo.',
          recommendation: 'Preferir superficies sólidas con escala de luminosidad o sombras con desplazamiento moderado.',
          effort: 's',
          impactScore: 5,
          confidenceScore: 8,
          line: lineNumberAt(stripped, block.bodyStartIndex + blurMatch.index),
          snippetOrValue: blurMatch[0].trim(),
        });
      } else {
        const glowMatch =
          /box-shadow\s*:\s*(?:inset\s+)?0(?:px)?\s+0(?:px)?\s+(\d+(?:\.\d+)?)px\s+(?:[0-9.]+px\s+)?(#[0-9a-fA-F]{3,8}|rgba?\([^)]+\)|hsla?\([^)]+\)|oklch\([^)]+\))/i.exec(
            block.body
          );
        if (glowMatch && parseFloat(glowMatch[1]!) >= 12 && isChromaticColor(glowMatch[2]!)) {
          emitOnce('reflex', '29', {
            category: 'art-polish',
            severity: 'low',
            title: `Glow cromático sin desplazamiento en "${block.selector}" (Gate 29)`,
            description: `La sombra box-shadow en ${css.file} emite un resplandor neón centrado (offset 0 0).`,
            domainImpact: 'Genera estética sintética y compite visualmente con estados reales de foco o alerta.',
            recommendation: 'Usar elevación mediante pasos de contraste de superficie o sombras con offset vertical positivo.',
            effort: 's',
            impactScore: 5,
            confidenceScore: 8,
            line: lineNumberAt(stripped, block.bodyStartIndex + glowMatch.index),
            snippetOrValue: glowMatch[0].trim(),
          });
        }
      }

      // Gate 34: 100vw horizontal overflow hazard
      const vwMatch = /(?:^|;|\s)(?:min-|max-)?width\s*:\s*100vw\b/i.exec(block.body);
      if (vwMatch) {
        emitOnce('floor', '34', {
          category: 'art-polish',
          severity: 'high',
          title: `Uso de 100vw con riesgo de desborde horizontal en "${block.selector}" (Gate 34)`,
          description: `${css.file} asigna width: 100vw, medida que no descuenta el ancho de la barra de scroll vertical.`,
          domainImpact: 'Produce desplazamiento horizontal fantasma y recorte de layout en escritorio y móvil.',
          recommendation: 'Reemplazar 100vw por width: 100% y asegurar overflow-x: clip en el contenedor raíz.',
          effort: 'xs',
          impactScore: 8,
          confidenceScore: 10,
          line: lineNumberAt(stripped, block.bodyStartIndex + vwMatch.index),
          snippetOrValue: vwMatch[0].trim(),
        });
      }

      // Gate 62: Reveal classes hidden at rest without .js scoping, animation, or @starting-style
      if (
        !block.inKeyframes &&
        !block.inStartingStyle &&
        /\.(?:reveal|fade-in|fade-up|slide-up|scroll-reveal|aos|animate-on-scroll)\b|\[data-aos/i.test(block.selector) &&
        !/\.js\b|\.has-js\b|\[data-js/i.test(block.selector) &&
        !/\b(?:animation|animation-name)\s*:\s*(?!none\b)/i.test(block.body)
      ) {
        const hiddenMatch = /(?:^|;|\s)(?:opacity\s*:\s*0(?:\.0+)?\s*(?:;|}|!|$)|visibility\s*:\s*hidden\b)/i.exec(
          block.body
        );
        if (hiddenMatch) {
          emitOnce('floor', '62', {
            category: 'accessibility',
            severity: 'high',
            title: `Contenido oculto en reposo sin fallback progresivo en "${block.selector}" (Gate 62)`,
            description: `${css.file} oculta "${block.selector}" por defecto dependiendo exclusivamente de JavaScript para hacerlo visible.`,
            domainImpact: 'Si el script falla o tarda en hidratar, secciones completas quedan en blanco.',
            recommendation: 'Hacer visible el contenido por defecto o acotar la ocultación a ".js .reveal" / "@starting-style".',
            effort: 'xs',
            impactScore: 8,
            confidenceScore: 9,
            line: lineNumberAt(stripped, block.bodyStartIndex + hiddenMatch.index),
            snippetOrValue: hiddenMatch[0].trim(),
          });
        }
      }

      // Gate 48: Un-tokenized color / font literals outside token blocks
      if (!isTokenScope) {
        let pos = 0;
        for (const decl of block.body.split(';')) {
          const colonIdx = decl.indexOf(':');
          if (colonIdx > 0) {
            const prop = decl.slice(0, colonIdx).trim().toLowerCase();
            const val = decl.slice(colonIdx + 1).trim();
            if (prop && !prop.startsWith('--')) {
              const withoutVars = val
                .replace(/var\([^)]+\)/gi, '')
                .replace(/url\([^)]+\)/gi, '')
                .replace(/(?:rgba|hsla)\(\s*[^,]+,\s*[^,]+,\s*[^,]+,\s*0(?:\.0+)?\s*\)/gi, '');
              const colorHit = /(#[0-9a-fA-F]{3,8}\b|rgba?\([^)]+\)|oklch\([^)]+\))/i.exec(withoutVars);
              const genericFonts = /^(?:sans-serif|serif|monospace|cursive|fantasy|system-ui|ui-sans-serif|ui-serif|ui-monospace|ui-rounded|emoji|math|fangsong|inherit|initial)$/i;
              const nonGenericFont =
                prop === 'font-family' &&
                !/^\s*var\(/i.test(val) &&
                val.split(',').some((f) => !genericFonts.test(f.trim().replace(/^["']|["']$/g, '')));
              if (colorHit || nonGenericFont) {
                g48Hits.push({
                  line: lineNumberAt(stripped, block.bodyStartIndex + pos),
                  value: colorHit ? colorHit[1]! : `font-family: ${val}`,
                });
              }
            }
          }
          pos += decl.length + 1;
        }
      }
    }

    if (g27MotionHit) {
      emitOnce('floor', '27', {
        category: 'accessibility',
        severity: 'high',
        title: 'Animaciones CSS sin soporte @media (prefers-reduced-motion: reduce) (Gate 27)',
        description: `Se detectaron animaciones o transiciones de movimiento en ${css.file} sin regla prefers-reduced-motion en las hojas analizadas.`,
        domainImpact: 'Afecta a usuarios con sensibilidad vestibular y contraviene buenas prácticas de accesibilidad WCAG.',
        recommendation: 'Añadir @media (prefers-reduced-motion: reduce) anulando o suavizando animaciones y transiciones.',
        effort: 'xs',
        impactScore: 8,
        confidenceScore: 10,
        line: g27MotionHit.line,
        snippetOrValue: g27MotionHit.snippet,
      });
    }

    if (g48Hits.length > 0) {
      const sample = g48Hits.slice(0, 3).map((h) => h.value).join(', ');
      emitOnce('floor', '48', {
        category: 'art-polish',
        severity: 'medium',
        title: `Literales de color/tipografía sin tokenizar (${g48Hits.length} ocurrencias) (Gate 48)`,
        description: `${css.file} declara valores literales fuera de bloques :root/[data-theme] (${sample}).`,
        domainImpact: 'Dificulta el soporte dark/light consistente y fragmenta la identidad visual del producto.',
        recommendation: 'Centralizar colores y fuentes en variables CSS de theme.variables.css (--pas-color-*, --pas-font-*).',
        effort: 's',
        impactScore: 6,
        confidenceScore: 9,
        line: g48Hits[0]!.line,
        snippetOrValue: `${g48Hits.length} literales: ${sample}`,
      });
    }

    // Landing Anti-AI-Slop CSS signals (LS04, LS12, LS13, LS20)
    const creamMatch = /#(?:faf8f5|fbf9f5|fdfbf7|f5f2eb|faf7f2|fffdf7|f8f5f0|fdfaf5)\b/i.exec(stripped);
    if (creamMatch) {
      emitOnce('floor', 'ls04', {
        category: 'art-polish',
        severity: 'medium',
        title: 'Fondo crema genérico de plantilla IA detectado (Gate LS04)',
        description: `${css.file} usa un tono crema genérico (${creamMatch[0]}).`,
        domainImpact: 'Refuerza la estética estándar de landing generada por IA.',
        recommendation: 'Usar superficies neutras de marca (#F9FAFB claro / #0F1117 oscuro).',
        effort: 'xs',
        impactScore: 5,
        confidenceScore: 9,
        line: lineNumberAt(stripped, creamMatch.index),
        snippetOrValue: creamMatch[0],
      });
    }

    const instrumentMatch = /Instrument[\s+_-]?Serif/i.exec(stripped);
    if (instrumentMatch) {
      emitOnce('floor', 'ls12', {
        category: 'art-polish',
        severity: 'high',
        title: 'Tipografía Instrument Serif prohibida detectada (Gate LS12)',
        description: `${css.file} referencia la fuente Instrument Serif.`,
        domainImpact: 'Es una de las señales tipográficas más reconocibles de diseño genérico con IA.',
        recommendation: 'Reemplazar por la tipografía editorial/sans-serif definida en el design system.',
        effort: 'xs',
        impactScore: 7,
        confidenceScore: 10,
        line: lineNumberAt(stripped, instrumentMatch.index),
        snippetOrValue: instrumentMatch[0],
      });
    }

    const leftBorderMatch = /border-left\s*:\s*[2-9]px\s+solid\s+(?:#|rgb|var\(--)/i.exec(stripped);
    if (leftBorderMatch) {
      emitOnce('reflex', 'ls13', {
        category: 'art-polish',
        severity: 'low',
        title: 'Borde de color decorativo a la izquierda detectado (Gate LS13)',
        description: `${css.file} usa borde izquierdo de color decorativo (${leftBorderMatch[0]}).`,
        domainImpact: 'Patrón repetitivo de tarjetas/callouts generados por LLM.',
        recommendation: 'Usar espaciado tipográfico o contraste de superficie limpio.',
        effort: 'xs',
        impactScore: 4,
        confidenceScore: 8,
        line: lineNumberAt(stripped, leftBorderMatch.index),
        snippetOrValue: leftBorderMatch[0],
      });
    }

    const dotBgMatch = /radial-gradient\(\s*circle[^)]*\)\s*;\s*background-size/is.exec(stripped);
    if (dotBgMatch) {
      emitOnce('reflex', 'ls20', {
        category: 'art-polish',
        severity: 'low',
        title: 'Fondo de puntitos decorativo detectado (Gate LS20)',
        description: `${css.file} aplica un patrón radial-gradient de puntitos.`,
        domainImpact: 'Ruido visual típico de plantillas AI-slop.',
        recommendation: 'Usar fondo limpio sólido o gradiente arquitectónico sutil.',
        effort: 'xs',
        impactScore: 4,
        confidenceScore: 9,
        line: lineNumberAt(stripped, dotBgMatch.index),
        snippetOrValue: dotBgMatch[0].slice(0, 80),
      });
    }
  }

  return { findings, summary };
}

function getAttr(attrs: string, name: string): string | null {
  const re = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|\\{([^}]*)\\})`, 'i');
  const m = re.exec(attrs);
  if (!m) return null;
  return m[1] ?? m[2] ?? m[3] ?? null;
}

function iterMarkupTags(strippedMarkup: string): HtmlTagToken[] {
  const tokens: HtmlTagToken[] = [];
  const tagRe = /<(\/?)([a-zA-Z][a-zA-Z0-9.:-]*)((?:\s+(?:[^<>"']|"[^"]*"|'[^']*')*)?)\s*(\/?)>/g;
  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(strippedMarkup)) !== null) {
    const isClose = m[1] === '/';
    const name = m[2]!.toLowerCase();
    const attrs = m[3] ?? '';
    const isSelfClosing = m[4] === '/' || (!isClose && VOID_HTML_TAGS.has(name));
    tokens.push({
      name,
      attrs,
      isClose,
      isSelfClosing,
      startIndex: m.index,
      endIndex: m.index + m[0].length,
      line: lineNumberAt(strippedMarkup, m.index),
    });
  }
  return tokens;
}

function isCardClassList(classValue: string | null): boolean {
  if (!classValue) return false;
  return classValue.split(/\s+/).some((cls) => {
    const base = cls.split('--')[0] ?? '';
    return Boolean(base) && CARD_WORD_RE.test(base) && !CONTAINER_CLASS_RE.test(base);
  });
}

function hasAriaOrRoleLabel(attrs: string): boolean {
  if (/\b(?:aria-hidden|aria-label|aria-labelledby)\b/i.test(attrs)) return true;
  const role = (getAttr(attrs, 'role') ?? '').trim().toLowerCase();
  return role === 'img' || role === 'presentation' || role === 'none';
}

/** Audit HTML/JSX/Vue/Svelte pages against selected static Hallmark Floor, Reflex & Finish markup gates. */
export function auditMarkupAntiSlop(pages: RepoScanResult['pages']): AntiSlopAuditOutput {
  const findings: Finding[] = [];
  const summary = createEmptyAntiSlopSummary();
  const counters: Record<string, number> = {};
  const nextId = (gate: string) => {
    counters[gate] = (counters[gate] ?? 0) + 1;
    return `UX-SLOP-G${gate.toUpperCase()}-${String(counters[gate]).padStart(3, '0')}`;
  };

  for (const page of pages) {
    const stripped = stripScriptAndStylePreservingLines(page.rawHtml);
    const tokens = iterMarkupTags(stripped);
    const seenGatesInPage = new Set<string>();

    const emitOnce = (tier: AntiSlopTier, gate: string, opts: Omit<FindingBuilderInput, 'id' | 'agentId' | 'file'>) => {
      if (seenGatesInPage.has(gate)) return;
      seenGatesInPage.add(gate);
      recordSummary(summary, tier, gate);
      findings.push(buildFinding({ ...opts, id: nextId(gate), agentId: 'ux-ui-art-director', file: page.file }));
    };

    // Walk tag stack for Gate 4 (card nesting) & Gate 33 (unlabeled svg/canvas)
    const stack: Array<{ name: string; isCard: boolean; ariaLabeled: boolean }> = [];
    const unlabeledMediaLines: Array<{ line: number; tag: string }> = [];

    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i]!;
      if (tok.isClose) {
        for (let s = stack.length - 1; s >= 0; s--) {
          if (stack[s]!.name === tok.name) {
            stack.splice(s);
            break;
          }
        }
        continue;
      }

      const cls = getAttr(tok.attrs, 'class') ?? getAttr(tok.attrs, 'classname');
      const isCard = isCardClassList(cls);
      const ariaLabeled = hasAriaOrRoleLabel(tok.attrs);

      if (isCard && stack.some((anc) => anc.isCard)) {
        emitOnce('floor', '4', {
          category: 'art-polish',
          severity: 'medium',
          title: `Contenedor tipo tarjeta anidado dentro de otra tarjeta en ${page.file} (Gate 4)`,
          description: `El elemento <${tok.name} class="${(cls ?? '').slice(0, 40)}"> se encuentra dentro de otra tarjeta contenedora.`,
          domainImpact: 'Aumenta ruido de bordes/sombras y fragmenta la jerarquía visual de la pantalla.',
          recommendation: 'Mantener una sola capa contenedora de tarjeta y usar espaciado o líneas divisorias en el interior.',
          effort: 's',
          impactScore: 6,
          confidenceScore: 9,
          line: tok.line,
          snippetOrValue: `<${tok.name} class="${cls ?? ''}">`,
        });
      }

      if (tok.name === 'svg' || tok.name === 'canvas') {
        const ancestorLabeled = stack.some((anc) => anc.ariaLabeled);
        let hasSvgTitle = false;
        if (tok.name === 'svg' && !tok.isSelfClosing) {
          const closeIdx = stripped.indexOf('</svg>', tok.endIndex);
          const inner = closeIdx > tok.endIndex ? stripped.slice(tok.endIndex, closeIdx) : '';
          hasSvgTitle = /<title\b[^>]*>[\s\S]*?\S[\s\S]*?<\/title>/i.test(inner);
        }
        if (!ariaLabeled && !ancestorLabeled && !hasSvgTitle) {
          unlabeledMediaLines.push({ line: tok.line, tag: tok.name });
        }
      }

      if (!tok.isSelfClosing) {
        stack.push({ name: tok.name, isCard, ariaLabeled });
      }
    }

    if (unlabeledMediaLines.length > 0) {
      const first = unlabeledMediaLines[0]!;
      emitOnce('floor', '33', {
        category: 'accessibility',
        severity: 'medium',
        title: `Elemento <${first.tag}> sin aria-hidden ni etiqueta accesible (${unlabeledMediaLines.length}) (Gate 33)`,
        description: `${page.file} incluye ${unlabeledMediaLines.length} elemento(s) SVG/Canvas sin aria-hidden="true", aria-label, role ni <title>.`,
        domainImpact: 'Los lectores de pantalla anuncian nodos gráficos mudos o rutas vectoriales vacías.',
        recommendation: 'Añadir aria-hidden="true" si es decorativo o aria-label / <title> descriptivo si transmite información.',
        effort: 'xs',
        impactScore: 6,
        confidenceScore: 9,
        line: first.line,
        snippetOrValue: `<${first.tag}> sin etiqueta accesible en línea ${first.line}`,
      });
    }

    // Gate 28a: autoplay video without muted OR first large img with loading="lazy"
    for (const tok of tokens) {
      if (!tok.isClose && tok.name === 'video' && /\bautoplay\b/i.test(tok.attrs) && !/\bmuted\b/i.test(tok.attrs)) {
        emitOnce('floor', '28a', {
          category: 'ux-flow',
          severity: 'high',
          title: 'Video con autoplay sin atributo muted (Gate 28a)',
          description: `${page.file}:${tok.line} reproduce <video autoplay> sin silenciamiento muted.`,
          domainImpact: 'Los navegadores bloquean el autoplay con sonido y empeora la experiencia inicial.',
          recommendation: 'Agregar muted loop playsinline a videos en autoplay o desactivar autoplay.',
          effort: 'xs',
          impactScore: 8,
          confidenceScore: 10,
          line: tok.line,
          snippetOrValue: `<video ${tok.attrs.trim()}>`,
        });
        break;
      }
    }
    const firstImg = tokens.find((t) => !t.isClose && t.name === 'img');
    if (firstImg && /\bloading\s*=\s*["']lazy["']/i.test(firstImg.attrs)) {
      const cls = getAttr(firstImg.attrs, 'class') ?? getAttr(firstImg.attrs, 'classname') ?? '';
      const widthVal = Number(getAttr(firstImg.attrs, 'width') ?? '999');
      const isTinyThumb = /\b(?:icon|avatar|logo|emoji|badge)\b/i.test(cls) || (Number.isFinite(widthVal) && widthVal <= 48);
      if (!isTinyThumb) {
        emitOnce('floor', '28a', {
          category: 'ux-flow',
          severity: 'high',
          title: 'Primera imagen (LCP candidata) marcada con loading="lazy" (Gate 28a)',
          description: `${page.file}:${firstImg.line} retrasa la carga de la primera imagen visible con loading="lazy".`,
          domainImpact: 'Empeora directamente el Largest Contentful Paint (LCP) percibido por el usuario.',
          recommendation: 'Quitar loading="lazy" de la imagen hero/LCP y usar loading="eager" con fetchpriority="high".',
          effort: 'xs',
          impactScore: 8,
          confidenceScore: 9,
          line: firstImg.line,
          snippetOrValue: `<img ${firstImg.attrs.trim().slice(0, 80)}>`,
        });
      }
    }

    // Gate 30a: Emoji used as UI icon
    const uiEmojiRe =
      /<(button|a|h[1-6]|span|div|i)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
    let emMatch: RegExpExecArray | null;
    while ((emMatch = uiEmojiRe.exec(stripped)) !== null) {
      const tag = emMatch[1]!.toLowerCase();
      const attrs = emMatch[2] ?? '';
      const innerRaw = emMatch[3] ?? '';
      const isContainerIcon =
        tag === 'button' ||
        tag === 'a' ||
        /^h[1-6]$/.test(tag) ||
        /\b(?:icon|badge|chip|feature-icon|card-icon)\b/i.test(attrs);
      if (!isContainerIcon || /<(?:p|section|ul|ol|table|div)\b/i.test(innerRaw)) continue;
      const plain = innerRaw.replace(/<[^>]+>/g, '').trim();
      const emojiHit = SAFE_EMOJI_RE.exec(plain);
      if (emojiHit) {
        emitOnce('floor', '30a', {
          category: 'art-polish',
          severity: 'medium',
          title: `Emoji Unicode usado como ícono UI en <${tag}> (Gate 30a)`,
          description: `${page.file} renderiza el emoji "${emojiHit[0]}" como glifo de interfaz en lugar de iconografía consistente.`,
          domainImpact: 'La apariencia cambia drásticamente entre Windows, macOS, Android y Linux rompiendo consistencia visual.',
          recommendation: 'Reemplazar emojis de interfaz por íconos vectoriales de una única librería SVG (ej. Lucide).',
          effort: 'xs',
          impactScore: 6,
          confidenceScore: 9,
          line: lineNumberAt(stripped, emMatch.index),
          snippetOrValue: `<${tag}>${plain.slice(0, 50)}</${tag}>`,
        });
        break;
      }
    }

    // Gate 30b: Mixed icon libraries
    const foundLibs: Array<{ name: string; line: number; match: string }> = [];
    for (const lib of ICON_LIBRARY_PATTERNS) {
      const libMatch = lib.regex.exec(page.rawHtml);
      if (libMatch) {
        foundLibs.push({
          name: lib.name,
          line: lineNumberAt(page.rawHtml, libMatch.index),
          match: libMatch[0],
        });
      }
    }
    if (foundLibs.length >= 2) {
      const names = foundLibs.map((l) => l.name).join(' + ');
      emitOnce('reflex', '30b', {
        category: 'art-polish',
        severity: 'low',
        title: `Múltiples librerías de íconos mezcladas (${names}) (Gate 30b)`,
        description: `${page.file} referencia ${foundLibs.length} familias distintas de íconos (${names}).`,
        domainImpact: 'Genera grosores de trazo, radios y proporciones inconsistentes entre componentes.',
        recommendation: 'Estandarizar la interfaz sobre una sola librería de íconos en todo el producto.',
        effort: 's',
        impactScore: 5,
        confidenceScore: 8,
        line: foundLibs[1]!.line,
        snippetOrValue: names,
      });
    }

    // Gate F21: Skipped heading hierarchy
    const headings = tokens
      .filter((t) => !t.isClose && /^h[1-6]$/.test(t.name))
      .map((t) => ({ level: Number(t.name[1]), line: t.line }));
    if (headings.length >= 2) {
      for (let h = 1; h < headings.length; h++) {
        const prev = headings[h - 1]!;
        const curr = headings[h]!;
        if (curr.level - prev.level > 1) {
          emitOnce('finish', 'F21', {
            category: 'accessibility',
            severity: 'medium',
            title: `Salto en jerarquía de encabezados (<h${prev.level}> → <h${curr.level}>) (Gate F21)`,
            description: `${page.file}:${curr.line} salta niveles semánticos desde <h${prev.level}> directamente a <h${curr.level}>.`,
            domainImpact: 'Desorienta a usuarios que navegan secciones por encabezados mediante tecnologías asistivas.',
            recommendation: `Ajustar el nivel a <h${prev.level + 1}> manteniendo el estilo tipográfico visual mediante clases CSS.`,
            effort: 'xs',
            impactScore: 5,
            confidenceScore: 9,
            line: curr.line,
            snippetOrValue: `<h${prev.level}> seguido de <h${curr.level}>`,
          });
          break;
        }
      }
    }

    // Landing Anti-AI-Slop Markup signals (LS01, LS02, LS05, LS06, LS10, LS11, LS15, LS19)
    const markupChecks: Array<{ gate: string; tier: AntiSlopTier; regex: RegExp; title: string; rec: string }> = [
      { gate: 'ls01', tier: 'reflex', regex: /<(?:button|Button)[^>]*>[\s\S]{0,160}?(?:→|ArrowRight|ChevronRight)/i, title: 'Flecha decorativa dentro de botón CTA (Gate LS01)', rec: 'Eliminar flechas dentro de botones CTA.' },
      { gate: 'ls02', tier: 'reflex', regex: /[A-Za-zÁÉÍÓÚÑáéíóúñ0-9]\s+[·•]\s+[A-Za-zÁÉÍÓÚÑáéíóúñ0-9]/, title: 'Puntitos separadores entre palabras (Gate LS02)', rec: 'Reemplazar puntitos decorativos por separación estructural limpia.' },
      { gate: 'ls05', tier: 'floor', regex: /<h[12]\b[^>]*>[^<]*<(?:em|i)\b[^>]*>[^<\s]+<\/(?:em|i)>/i, title: 'Palabra única en cursiva dentro de título (Gate LS05)', rec: 'Mantener estilo tipográfico uniforme en h1/h2.' },
      { gate: 'ls06', tier: 'floor', regex: /(?:lucide-sparkles|<\s*(?:Sparkles|Wand2)\b|[✨✦✧])/, title: 'Ícono de destellos AI-slop detectado (Gate LS06)', rec: 'Eliminar íconos de destellos/varitas mágicas.' },
      { gate: 'ls10', tier: 'reflex', regex: /class(?:Name)?=["'][^"']*(?:animate-pulse|animate-ping)[^"']*bg-(?:green|emerald)-/i, title: 'Puntito verde parpadeante detectado (Gate LS10)', rec: 'Usar indicadores de estado estáticos o texto claro.' },
      { gate: 'ls11', tier: 'floor', regex: /blur-3xl[^>]*bg-gradient-|hero-glow|title-glow/i, title: 'Brillo borroso detrás del título detectado (Gate LS11)', rec: 'Eliminar halos/brillos difuminados detrás de títulos.' },
      { gate: 'ls15', tier: 'reflex', regex: /<(?:span|div)[^>]*class(?:Name)?=["'][^"']*(?:rounded-full|pill|hero-badge)[^"']*["'][^>]*>[\s\S]{0,100}?<\/(?:span|div)>\s*<h1\b/i, title: 'Pastillita decorativa arriba del título (Gate LS15)', rec: 'Ir directo al titular principal sin pastilla previa.' },
      { gate: 'ls19', tier: 'reflex', regex: /(?:\bwhileInView\s*=|\bdata-aos\s*=|\bscroll-reveal\b)/, title: 'Sección oculta con scroll-reveal al bajar (Gate LS19)', rec: 'Renderizar secciones visibles de inmediato sin scroll-reveal.' },
    ];
    for (const chk of markupChecks) {
      const hit = chk.regex.exec(stripped);
      if (hit) {
        emitOnce(chk.tier, chk.gate, {
          category: 'art-polish',
          severity: chk.tier === 'floor' ? 'medium' : 'low',
          title: chk.title,
          description: `${page.file}:${lineNumberAt(stripped, hit.index)} presenta patrón anti-slop (${chk.gate.toUpperCase()}).`,
          domainImpact: 'Señal visual característica de landing generada automáticamente con IA.',
          recommendation: chk.rec,
          effort: 'xs',
          impactScore: 5,
          confidenceScore: 9,
          line: lineNumberAt(stripped, hit.index),
          snippetOrValue: hit[0].slice(0, 80),
        });
      }
    }
  }

  return { findings, summary };
}

/** Audit visible HTML/JSX copy for AI clichés, dummy names, and filler openers (Hallmark Gate 19). */
export function auditCopyAntiSlop(pages: RepoScanResult['pages'], projectName: string): Finding[] {
  const findings: Finding[] = [];
  const projectTokens = new Set(
    projectName
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 3)
  );
  let idx = 1;

  for (const page of pages) {
    const stripped = stripScriptAndStylePreservingLines(page.rawHtml);
    const textChunkRe = />([^<>]{3,})</g;
    const chunks: Array<{ text: string; line: number }> = [];
    let m: RegExpExecArray | null;

    while ((m = textChunkRe.exec(stripped)) !== null) {
      const clean = m[1]!.replace(/\{[^}]*\}/g, ' ').replace(/\s+/g, ' ').trim();
      if (clean.length >= 3) {
        chunks.push({ text: clean, line: lineNumberAt(stripped, m.index + 1) });
      }
    }

    const buzzwordsFound = new Set<string>();
    let firstBuzzLine = 1;
    let emittedDummy = false;
    let emittedFiller = false;

    for (const chunk of chunks) {
      if (!emittedDummy) {
        const dummyHit = DUMMY_NAME_RE.exec(chunk.text);
        const startupHit = !dummyHit ? STARTUP_CLICHE_RE.exec(chunk.text) : null;
        const startupExcluded = startupHit && projectTokens.has(startupHit[0].toLowerCase().split(/\s+/)[0]!);
        const hit = dummyHit ?? (!startupExcluded ? startupHit : null);
        if (hit) {
          emittedDummy = true;
          findings.push(
            buildFinding({
              id: `MKT-SLOP-G19-${String(idx++).padStart(3, '0')}`,
              agentId: 'marketing-strategist',
              category: 'marketing-copy',
              severity: 'high',
              title: 'Copy genérico o nombres ficticios de plantilla detectados (Gate 19)',
              description: `${page.file}:${chunk.line} contiene texto ficticio de ejemplo o nombres genéricos sin reemplazar por datos reales del negocio.`,
              domainImpact: 'Transmite producto inacabado y destruye credibilidad comercial al instante.',
              recommendation: 'Reemplazar nombres y textos de ejemplo por casos, entidades y copy auténticos del dominio.',
              effort: 'xs',
              impactScore: 8,
              confidenceScore: 10,
              file: page.file,
              line: chunk.line,
              snippetOrValue: chunk.text,
            })
          );
        }
      }

      if (!emittedFiller) {
        const fillerHit = FILLER_OPENER_RE.exec(chunk.text);
        if (fillerHit) {
          emittedFiller = true;
          findings.push(
            buildFinding({
              id: `MKT-SLOP-G19-${String(idx++).padStart(3, '0')}`,
              agentId: 'marketing-strategist',
              category: 'marketing-copy',
              severity: 'medium',
              title: 'Frase de apertura o pie cliché de plantilla detectada (Gate 19)',
              description: `${page.file}:${chunk.line} incluye una fórmula genérica sin diferenciación real de producto.`,
              domainImpact: 'Reduce claridad de propuesta de valor y hace indistinguible la marca frente a plantillas estándar.',
              recommendation: 'Sustituir por el problema concreto que resuelve el producto y su resultado medible.',
              effort: 'xs',
              impactScore: 6,
              confidenceScore: 9,
              file: page.file,
              line: chunk.line,
              snippetOrValue: fillerHit[0],
            })
          );
        }
      }

      AI_BUZZWORD_RE.lastIndex = 0;
      let bm: RegExpExecArray | null;
      while ((bm = AI_BUZZWORD_RE.exec(chunk.text)) !== null) {
        if (buzzwordsFound.size === 0) firstBuzzLine = chunk.line;
        buzzwordsFound.add(bm[0].toLowerCase());
      }
    }

    if (buzzwordsFound.size >= 2) {
      const sample = Array.from(buzzwordsFound).slice(0, 4).join(', ');
      findings.push(
        buildFinding({
          id: `MKT-SLOP-G19-${String(idx++).padStart(3, '0')}`,
          agentId: 'marketing-strategist',
          category: 'marketing-copy',
          severity: 'medium',
          title: `Acumulación de buzzwords genéricos (${buzzwordsFound.size} términos) (Gate 19)`,
          description: `${page.file} abusa de adjetivos vacíos frecuentes en textos generados sin pruebas ni sustantivos concretos (${sample}).`,
          domainImpact: 'Diluye la credibilidad frente a compradores técnicos o B2B que buscan evidencia operativa.',
          recommendation: 'Reescribir el copy con acciones verificables, métricas reales y vocabulario específico del usuario objetivo.',
          effort: 'xs',
          impactScore: 7,
          confidenceScore: 9,
          file: page.file,
          line: firstBuzzLine,
          snippetOrValue: sample,
        })
      );
    }
  }

  return findings;
}
