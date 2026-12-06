/**
 * ==============================================================================
 * STNG GOVERNANCE RUNTIME — STYLE & ANTI-AI-SLOP RULE ENGINE (Opt-In: ui-style)
 * ==============================================================================
 */

import process from 'node:process';
import {
  loadPolicyConfig,
  resolveRuleSeverity,
  matchGlob,
  parseInlineSuppressions,
  findMatchingSuppression
} from './policy-loader.js';

const STYLE_UI_EXT_RE = /\.(?:css|scss|sass|less|tsx|jsx|vue|svelte|astro|html)$/i;
const CSS_ONLY_EXT_RE = /\.(?:css|scss|sass|less)$/i;
const MARKUP_EXT_RE = /\.(?:tsx|jsx|vue|svelte|astro|html)$/i;
const SUBJECTIVE_SLOP_RULES = new Set(['SLOP-02', 'SLOP-07', 'SLOP-08', 'SLOP-13', 'SLOP-16']);

/**
 * @typedef {{ ruleId: string, signal: string, message: string, severity?: string, line?: number }} StyleFinding
 */

/** @type {Array<{ id: string, signal: string, scope: 'all'|'markup'|'css', regex: RegExp, message: string }>} */
export const SLOP_RULES = [
  { id: 'SLOP-01', signal: 'Arrows in buttons', scope: 'markup', regex: /<(?:button|Button|a\b[^>]*class(?:Name)?=["'][^"']*\bbtn\b[^"']*["'])[^>]*>[\s\S]{0,200}?(?:→|->|ArrowRight|ChevronRight|arrow-right)/i, message: 'Avoid arrows (→, ArrowRight, ChevronRight) inside CTA buttons.' },
  { id: 'SLOP-02', signal: 'Middle dots between words', scope: 'markup', regex: /[A-Za-zÁÉÍÓÚÑáéíóúñ0-9]\s+[·•]\s+[A-Za-zÁÉÍÓÚÑáéíóúñ0-9]/, message: 'Avoid decorative middle dots (· or •) separating words/attributes.' },
  { id: 'SLOP-03', signal: 'Uppercase eyebrow above title', scope: 'markup', regex: /<(?:span|p|div)[^>]*class(?:Name)?=["'][^"']*\buppercase\b[^"']*(?:tracking-wider|tracking-widest|eyebrow|kicker)[^"']*["'][^>]*>[\s\S]{0,120}?<\/(?:span|p|div)>\s*<h[12]\b/i, message: 'Avoid tiny uppercase eyebrow/kicker labels stacked above headings.' },
  { id: 'SLOP-03', signal: 'Uppercase eyebrow CSS', scope: 'css', regex: /\.(?:eyebrow|kicker)[^{]*\{[^}]*text-transform:\s*uppercase[^}]*letter-spacing:/is, message: 'Avoid uppercase + wide letter-spacing eyebrow/kicker classes above titles.' },
  { id: 'SLOP-04', signal: 'Cream background', scope: 'all', regex: /(?:#(?:faf8f5|fbf9f5|fdfbf7|f5f2eb|faf7f2|fffdf7|f8f5f0|fdfaf5)\b|background(?:-color)?\s*:\s*(?:cream|ivory)\b)/i, message: 'Avoid generic AI cream background colors; use canonical #F9FAFB or #0F1117.' },
  { id: 'SLOP-05', signal: 'Single italic word in heading', scope: 'markup', regex: /<h[12]\b[^>]*>[^<]*<(?:em|i|span[^>]*class(?:Name)?=["'][^"']*\bitalic\b[^"']*["'])[^>]*>[^<\s]+<\/(?:em|i|span)>/i, message: 'Avoid highlighting a single italic word inside <h1>/<h2>.' },
  { id: 'SLOP-06', signal: 'Sparkle icons', scope: 'all', regex: /(?:lucide-sparkles|<\s*(?:Sparkles|Wand2)\b|data-lucide=["']sparkles["']|[✨✦✧])/, message: 'Avoid sparkle/magic-wand icons (Sparkles, Wand2, ✨, ✦, ✧).' },
  { id: 'SLOP-08', signal: 'Phrase «sin esfuerzo» / effortless', scope: 'markup', regex: /\b(?:sin\s+esfuerzo|effortless(?:ly)?)\b/i, message: 'Avoid cliché phrase «sin esfuerzo» / «effortless».' },
  { id: 'SLOP-09', signal: 'Numbered decorative sections', scope: 'markup', regex: /<(?:span|div)[^>]*class(?:Name)?=["'][^"']*(?:step-num|section-num|num-badge)[^"']*["'][^>]*>\s*0[1-9]\s*(?:\/)?\s*<\/(?:span|div)>/i, message: 'Avoid decorative numbered section prefixes (01, 02, 03).' },
  { id: 'SLOP-10', signal: 'Blinking green status dot', scope: 'markup', regex: /<(?:span|div)[^>]*class(?:Name)?=["'][^"']*(?:animate-pulse|animate-ping)[^"']*(?:bg-(?:green|emerald)-|rounded-full)[^"']*["']/i, message: 'Avoid blinking/pulsing green status dots.' },
  { id: 'SLOP-10', signal: 'Blinking green status dot CSS', scope: 'css', regex: /\.(?:status-dot|live-dot|pulse-dot)[^{]*\{[^}]*animation\s*:\s*[^;]*(?:pulse|ping|blink)/is, message: 'Avoid blinking/pulsing status-dot CSS animations.' },
  { id: 'SLOP-11', signal: 'Blurred glow behind title', scope: 'all', regex: /(?:blur-3xl[^>]*bg-gradient-|hero-glow|title-glow|backdrop-glow)/i, message: 'Avoid blurred gradient glow blobs behind hero titles.' },
  { id: 'SLOP-12', signal: 'Instrument Serif font', scope: 'all', regex: /Instrument[\s+_-]?Serif/i, message: 'Avoid the overused AI default font "Instrument Serif".' },
  { id: 'SLOP-13', signal: 'Colored left border', scope: 'all', regex: /(?:\bborder-l-[248]\s+border-(?:blue|indigo|purple|violet|emerald|green|amber|rose|cyan|teal|primary|accent)-|border-left\s*:\s*[2-9]px\s+solid\s+(?:#|rgb|var\(--))/i, message: 'Avoid decorative colored left borders on cards/callouts.' },
  { id: 'SLOP-14', signal: 'Three icon-cards in a row', scope: 'markup', regex: /grid-cols-(?:1\s+md:)?3[^>]*>[\s\S]{0,600}?(?:class(?:Name)?=["'][^"']*card[^"']*["']|icon-box)/i, message: 'Avoid generic 3-column icon-card feature rows.' },
  { id: 'SLOP-15', signal: 'Pill above title', scope: 'markup', regex: /<(?:span|div|a)[^>]*class(?:Name)?=["'][^"']*(?:rounded-full|pill|hero-badge)[^"']*["'][^>]*>[\s\S]{0,120}?<\/(?:span|div|a)>\s*<h1\b/i, message: 'Avoid pill badges stacked directly above <h1>.' },
  { id: 'SLOP-16', signal: 'Word «transforma»', scope: 'markup', regex: /\b(?:transforma(?:\s+tu)?|transform\s+your)\b/i, message: 'Avoid generic AI filler word «transforma» / «transform your».' },
  { id: 'SLOP-17', signal: 'Invented or placeholder data', scope: 'markup', regex: /\b(?:jane\s+doe|john\s+doe|lorem\s+ipsum|acme\s+corp|99\.9%\s+uptime|10,000\+\s+(?:users|teams|usuarios))\b/i, message: 'Avoid invented vanity metrics or placeholder names (Jane Doe, Acme, Lorem ipsum).' },
  { id: 'SLOP-18', signal: 'Two-word staccato tagline', scope: 'markup', regex: /<(?:h[12]|p)[^>]*>\s*(?:Zero friction|Build faster|Ship smarter|Scale effortlessly|Sin límites|Más rápido|Cero fricción)\.?\s*<\/(?:h[12]|p)>/i, message: 'Avoid hollow two-word AI taglines.' },
  { id: 'SLOP-19', signal: 'Scroll-reveal sections', scope: 'all', regex: /(?:\bwhileInView\s*=|\bdata-aos\s*=|\bscroll-reveal\b)/, message: 'Avoid scroll-reveal animations (whileInView, data-aos, scroll-reveal) hiding sections until scroll.' },
  { id: 'SLOP-20', signal: 'Dotted background', scope: 'all', regex: /(?:radial-gradient\(\s*circle[^)]*\)\s*;\s*background-size|\bbg-dot-pattern\b|\bdot-grid-bg\b)/is, message: 'Avoid dotted grid backgrounds (radial-gradient circle dot matrices).' }
];

/** @param {string} raw @returns {string} */
function stripStyleComments(raw = '') {
  return String(raw || '')
    .replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|\s)\/\/[^\n]*/g, (m) => m.replace(/[^\n]/g, ' '));
}

/** @param {string} content @param {number} index @returns {number} */
function lineAt(content, index) {
  return content.slice(0, Math.max(0, index)).split(/\r?\n/).length;
}

/**
 * Checks a single style/UI file against Strict Styling Governance and the 20 Anti-AI-Slop signals.
 * @param {string} filePath
 * @param {string} content
 * @param {{ allowTailwind?: boolean, rootDir?: string, rigidity?: string, strictStyleSlop?: boolean }} [options]
 * @returns {{ passed: boolean, findings: StyleFinding[] }}
 */
export function checkStyleFile(filePath, content, options = {}) {
  const normalized = filePath.replace(/\\/g, '/');
  if (!STYLE_UI_EXT_RE.test(normalized)) return { passed: true, findings: [] };

  const policy = loadPolicyConfig(options.rootDir || process.cwd());
  if (matchGlob(normalized, policy.ignorePaths)) return { passed: true, findings: [] };

  const rigidity = String(options.rigidity || policy.rigidity || process.env.SHIELD_RIGIDITY || 'standard').toLowerCase();
  const strictStyleSlop = Boolean(options.strictStyleSlop ?? policy.strictStyleSlop);
  const allowTailwind = options.allowTailwind ?? (policy.rules['STYLE-TAILWIND'] === 'off' || policy.rules.NO_TAILWIND_IMPORT === 'off' || process.env.ALLOW_TAILWIND === 'true');
  const scannable = stripStyleComments(content);
  const suppressions = parseInlineSuppressions(content);
  const isCss = CSS_ONLY_EXT_RE.test(normalized);
  const isMarkup = MARKUP_EXT_RE.test(normalized);

  /** @type {StyleFinding[]} */
  const findings = [];

  if (!allowTailwind) {
    const twMatch = /@import\s+["']tailwindcss["']|@tailwind\s+(?:base|components|utilities)|from\s+["']nativewind["']/.exec(scannable);
    if (twMatch) {
      const line = lineAt(scannable, twMatch.index);
      const effSev = resolveRuleSeverity('STYLE-TAILWIND', 'ERROR', { ...policy, rigidity });
      if (effSev && !findMatchingSuppression('STYLE-TAILWIND', line, suppressions)) {
        findings.push({ ruleId: 'STYLE-TAILWIND', signal: 'Governance', message: 'TailwindCSS/NativeWind detected without ALLOW_TAILWIND=true.', severity: effSev, line });
      }
    }
  }

  for (const rule of SLOP_RULES) {
    if (rule.scope === 'markup' && !isMarkup) continue;
    if (rule.scope === 'css' && !isCss) continue;
    const match = rule.regex.exec(scannable);
    if (!match) continue;
    if (rule.id === 'SLOP-01' && /aria-label=["'][^"']*(?:next|prev|page|siguiente|anterior)/i.test(match[0])) continue;
    if (rule.id === 'SLOP-13' && /<blockquote\b/i.test(scannable.slice(Math.max(0, match.index - 60), match.index))) continue;
    const line = lineAt(scannable, match.index);
    if (findMatchingSuppression(rule.id, line, suppressions)) continue;
    const baseSev = SUBJECTIVE_SLOP_RULES.has(rule.id) && !strictStyleSlop ? 'WARNING' : 'ERROR';
    const effSev = resolveRuleSeverity(rule.id, baseSev, { ...policy, rigidity });
    if (effSev) findings.push({ ruleId: rule.id, signal: rule.signal, message: rule.message, severity: effSev, line });
  }

  if (isMarkup) {
    const cardMatches = scannable.match(/\bclass(?:Name)?=["'][^"']*\bcard\b[^"']*["']/gi) || [];
    if (cardMatches.length >= 6 && !findMatchingSuppression('SLOP-07', undefined, suppressions)) {
      const effSev = resolveRuleSeverity('SLOP-07', strictStyleSlop ? 'ERROR' : 'WARNING', { ...policy, rigidity });
      if (effSev) findings.push({ ruleId: 'SLOP-07', signal: 'Everything wrapped in cards', severity: effSev, message: `Detected ${cardMatches.length} .card containers in one view; avoid wrapping everything in cards.` });
    }
  }

  return { passed: findings.length === 0, findings };
}
