import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { DomainDigest, Finding } from '../contracts/common.schema.js';
import type { Phase3Payload } from '../contracts/phase3-ux-theme.schema.js';
import type { RepoScanResult } from '../discovery/repo-scanner.js';
import { contrastRatio, meetsWcagAA, parseColor } from '../utils/wcag-contrast.js';
import { resolvePackagePath } from '../utils/package-root.js';
import {
  auditCssAntiSlop,
  createEmptyAntiSlopSummary,
  mergeAntiSlopSummaries,
  type AntiSlopSummary,
} from './anti-slop-audit.engine.js';

interface DesignPalette {
  bg: string;
  surface: string;
  surfaceElevated: string;
  textPrimary: string;
  textSecondary: string;
  border: string;
  brand: string;
  brandHover: string;
  onBrand: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
}

interface DesignArchetype {
  label: string;
  references: string[];
  artDirection: string;
  typography: {
    display: string;
    sans: string;
    mono: string;
  };
  palette: {
    light: DesignPalette;
    dark: DesignPalette;
  };
  radius: { sm: string; md: string; lg: string; pill: string };
}

interface DesignCatalog {
  version: string;
  archetypes: Record<string, DesignArchetype>;
}

/** Map inferred vertical or keywords to one of the catalog's visual archetypes. */
export function selectArchetypeKey(vertical: string): string {
  const lower = vertical.toLowerCase();
  if (/fintech|payment|invoice|billing|bank|cashflow/.test(lower)) return 'fintech-payments';
  if (/healthcare|health|clinic|patient|medic|hospital|ehr/.test(lower)) return 'healthcare-clinical';
  if (/wellness|consumer-mobile|mindful|sleep|habit|fitness|sorora/.test(lower)) return 'consumer-mobile-wellness';
  if (/editorial|content-media|magazine|article|spacecraft|news|publish/.test(lower)) {
    return 'editorial-content-media';
  }
  if (/ecommerce|marketplace|shop|store|commerce|retail/.test(lower)) return 'ecommerce-marketplace';
  if (/education|community|learn|course|academy|student/.test(lower)) return 'education-community';
  if (/dev|cli|api|infra|sdk|cloud/.test(lower)) return 'developer-tools';
  return 'b2b-saas-analytics';
}

export async function runInspirationAndThemeEngine(
  runDir: string,
  domainDigest: DomainDigest,
  repoScan: RepoScanResult | null,
  uxAntiSlopSummary?: AntiSlopSummary
): Promise<Phase3Payload> {
  const catalogPath = resolvePackagePath('config', 'design-references.catalog.json');
  const catalogRaw = await readFile(catalogPath, 'utf-8');
  const catalog = JSON.parse(catalogRaw) as DesignCatalog;

  const archetypeKey = selectArchetypeKey(domainDigest.vertical);
  const archetype = catalog.archetypes[archetypeKey] ?? Object.values(catalog.archetypes)[0]!;

  const findings: Finding[] = [];
  let missingFocusVisible = false;
  let inconsistentSpacingDetected = false;
  let missingTabularNums = false;
  let lowContrastPairsCount = 0;
  let idx = 1;

  if (repoScan && repoScan.cssFiles.length > 0) {
    for (const css of repoScan.cssFiles) {
      if (!css.hasFocusVisible) {
        missingFocusVisible = true;
        findings.push({
          id: `UX-POLISH-${String(idx++).padStart(3, '0')}`,
          agentId: 'design-polish-themer',
          category: 'accessibility',
          severity: 'high',
          title: 'Ausencia de estilos :focus-visible para navegación por teclado',
          description: `La hoja de estilos ${css.file} no define reglas :focus-visible accesibles.`,
          domainImpact: 'Impide a usuarios de teclado identificar el elemento activo en formularios y acciones clave.',
          recommendation: 'Agregar anillo de foco visible (:focus-visible { outline: 2px solid var(--pas-color-brand); outline-offset: 2px; }).',
          effort: 'xs',
          impactScore: 8,
          confidenceScore: 9,
          evidence: [
            {
              type: 'file-line',
              target: `${css.file}:1`,
              routeOrPath: css.file,
              snippetOrValue: 'Sin selector :focus-visible en hoja de estilos',
            },
          ],
          affectedTargets: [css.file],
        });
      }

      if (css.magicPixels.length > 0) {
        inconsistentSpacingDetected = true;
        const first = css.magicPixels[0]!;
        findings.push({
          id: `UX-POLISH-${String(idx++).padStart(3, '0')}`,
          agentId: 'design-polish-themer',
          category: 'art-polish',
          severity: 'medium',
          title: 'Espaciados inconsistentes fuera de grilla base 4px/8px',
          description: `Se detectaron valores mágicos en ${css.file} (${css.magicPixels.map((m) => m.value).join(', ')}) que rompen el ritmo visual.`,
          domainImpact: 'Genera desalineación visual y percepción de falta de acabado profesional.',
          recommendation: 'Normalizar padding/margin/gap usando tokens de escala 4px/8px (--pas-space-2, --pas-space-3, --pas-space-4).',
          effort: 'xs',
          impactScore: 6,
          confidenceScore: 9,
          evidence: [
            {
              type: 'file-line',
              target: `${css.file}:${first.line}`,
              routeOrPath: css.file,
              snippetOrValue: `Valor fuera de escala: ${first.value}`,
            },
          ],
          affectedTargets: [css.file],
        });
      }

      if (!css.hasTabularNums) {
        missingTabularNums = true;
      }

      for (const pair of css.colorPairs) {
        if (parseColor(pair.foreground) && parseColor(pair.background)) {
          const ratio = contrastRatio(pair.foreground, pair.background);
          if (!meetsWcagAA(pair.foreground, pair.background, false)) {
            lowContrastPairsCount++;
            findings.push({
              id: `UX-A11Y-${String(idx++).padStart(3, '0')}`,
              agentId: 'ux-ui-art-director',
              category: 'accessibility',
              severity: 'critical',
              title: `Contraste insuficiente WCAG AA (${ratio}:1) en "${pair.selector}"`,
              description: `El par ${pair.foreground} sobre ${pair.background} en ${pair.file} tiene ratio ${ratio}:1 (mínimo requerido: 4.5:1).`,
              domainImpact: 'Dificulta la lectura de datos críticos y afecta el cumplimiento básico de accesibilidad.',
              recommendation: 'Adoptar --pas-color-text-primary o --pas-color-text-secondary del tema propuesto con contraste >= 4.5:1.',
              effort: 'xs',
              impactScore: 9,
              confidenceScore: 10,
              evidence: [
                {
                  type: 'file-line',
                  target: `${pair.file}:${pair.line}`,
                  routeOrPath: pair.file,
                  snippetOrValue: `color: ${pair.foreground} on ${pair.background} (${ratio}:1)`,
                },
              ],
              affectedTargets: [pair.file, pair.selector],
            });
          }
        }
      }
    }
  }

  const cssAntiSlop =
    repoScan && repoScan.cssFiles.length > 0
      ? auditCssAntiSlop(repoScan.cssFiles)
      : { findings: [], summary: createEmptyAntiSlopSummary() };
  findings.push(...cssAntiSlop.findings);
  const mergedAntiSlop = mergeAntiSlopSummaries(
    uxAntiSlopSummary ?? createEmptyAntiSlopSummary(),
    cssAntiSlop.summary
  );

  const light = archetype.palette.light;
  const dark = archetype.palette.dark;

  const proposedThemeContrastChecks = [
    { pairName: 'light:textPrimary/bg', fg: light.textPrimary, bg: light.bg },
    { pairName: 'light:textSecondary/surface', fg: light.textSecondary, bg: light.surface },
    { pairName: 'light:onBrand/brand', fg: light.onBrand, bg: light.brand },
    { pairName: 'dark:textPrimary/bg', fg: dark.textPrimary, bg: dark.bg },
    { pairName: 'dark:textSecondary/surface', fg: dark.textSecondary, bg: dark.surface },
    { pairName: 'dark:onBrand/brand', fg: dark.onBrand, bg: dark.brand },
  ].map((item) => {
    const ratio = contrastRatio(item.fg, item.bg);
    return {
      pairName: item.pairName,
      foreground: item.fg,
      background: item.bg,
      ratio,
      passesNormalAA: meetsWcagAA(item.fg, item.bg, false),
      passesLargeAA: meetsWcagAA(item.fg, item.bg, true),
    };
  });

  const themeDir = path.join(runDir, 'theme');
  await mkdir(themeDir, { recursive: true });

  const tokensJson = {
    $schema: 'https://tr.designtokens.org/format/',
    archetype: archetypeKey,
    references: archetype.references,
    color: {
      light: Object.fromEntries(Object.entries(light).map(([k, v]) => [k, { $value: v, $type: 'color' }])),
      dark: Object.fromEntries(Object.entries(dark).map(([k, v]) => [k, { $value: v, $type: 'color' }])),
    },
    typography: {
      display: { $value: archetype.typography.display, $type: 'fontFamily' },
      sans: { $value: archetype.typography.sans, $type: 'fontFamily' },
      mono: { $value: archetype.typography.mono, $type: 'fontFamily' },
    },
    spacing: {
      1: { $value: '4px', $type: 'dimension' },
      2: { $value: '8px', $type: 'dimension' },
      3: { $value: '12px', $type: 'dimension' },
      4: { $value: '16px', $type: 'dimension' },
      6: { $value: '24px', $type: 'dimension' },
      8: { $value: '32px', $type: 'dimension' },
    },
    radius: {
      sm: { $value: archetype.radius.sm, $type: 'dimension' },
      md: { $value: archetype.radius.md, $type: 'dimension' },
      lg: { $value: archetype.radius.lg, $type: 'dimension' },
      pill: { $value: archetype.radius.pill, $type: 'dimension' },
    },
  };

  const tokensJsonRel = 'theme/theme.tokens.json';
  const variablesCssRel = 'theme/theme.variables.css';

  await writeFile(path.join(runDir, tokensJsonRel), JSON.stringify(tokensJson, null, 2), 'utf-8');

  const cssContent = `/* Product Audit Studio - Proposed Design Tokens (${archetype.label}) */
:root {
  --pas-color-bg: ${light.bg};
  --pas-color-surface: ${light.surface};
  --pas-color-surface-elevated: ${light.surfaceElevated};
  --pas-color-text-primary: ${light.textPrimary};
  --pas-color-text-secondary: ${light.textSecondary};
  --pas-color-border: ${light.border};
  --pas-color-brand: ${light.brand};
  --pas-color-brand-hover: ${light.brandHover};
  --pas-color-on-brand: ${light.onBrand};
  --pas-color-success: ${light.success};
  --pas-color-warning: ${light.warning};
  --pas-color-danger: ${light.danger};
  --pas-color-info: ${light.info};

  --pas-font-display: ${archetype.typography.display};
  --pas-font-sans: ${archetype.typography.sans};
  --pas-font-mono: ${archetype.typography.mono};

  --pas-space-1: 4px;
  --pas-space-2: 8px;
  --pas-space-3: 12px;
  --pas-space-4: 16px;
  --pas-space-6: 24px;
  --pas-space-8: 32px;

  --pas-radius-sm: ${archetype.radius.sm};
  --pas-radius-md: ${archetype.radius.md};
  --pas-radius-lg: ${archetype.radius.lg};
  --pas-radius-pill: ${archetype.radius.pill};
}

[data-theme="dark"] {
  --pas-color-bg: ${dark.bg};
  --pas-color-surface: ${dark.surface};
  --pas-color-surface-elevated: ${dark.surfaceElevated};
  --pas-color-text-primary: ${dark.textPrimary};
  --pas-color-text-secondary: ${dark.textSecondary};
  --pas-color-border: ${dark.border};
  --pas-color-brand: ${dark.brand};
  --pas-color-brand-hover: ${dark.brandHover};
  --pas-color-on-brand: ${dark.onBrand};
  --pas-color-success: ${dark.success};
  --pas-color-warning: ${dark.warning};
  --pas-color-danger: ${dark.danger};
  --pas-color-info: ${dark.info};
}

:focus-visible {
  outline: 2px solid var(--pas-color-brand);
  outline-offset: 2px;
}

.pas-tabular-nums {
  font-variant-numeric: tabular-nums;
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
`;

  await writeFile(path.join(runDir, variablesCssRel), cssContent, 'utf-8');

  const uxArtScore = Math.max(
    25,
    92 -
      lowContrastPairsCount * 18 -
      (missingFocusVisible ? 12 : 0) -
      Math.min(18, mergedAntiSlop.floorCount * 3)
  );
  const polishThemeScore = Math.max(
    25,
    90 -
      (inconsistentSpacingDetected ? 15 : 0) -
      (missingTabularNums ? 8 : 0) -
      (missingFocusVisible ? 10 : 0) -
      Math.min(20, mergedAntiSlop.floorCount * 3 + mergedAntiSlop.reflexCount * 2)
  );

  return {
    uxArtScore,
    polishThemeScore,
    matchedArchetype: archetypeKey,
    designReferences: archetype.references,
    artDirectionSummary: archetype.artDirection,
    detectedIssuesSummary: {
      missingFocusVisible,
      inconsistentSpacingDetected,
      missingTabularNums,
      lowContrastPairsCount,
      antiSlopFloorCount: mergedAntiSlop.floorCount,
      antiSlopReflexCount: mergedAntiSlop.reflexCount,
      antiSlopFinishCount: mergedAntiSlop.finishCount,
      antiSlopGatesTriggered: mergedAntiSlop.gatesTriggered,
    },
    proposedThemeContrastChecks,
    themeFilesGenerated: {
      tokensJsonPath: tokensJsonRel,
      variablesCssPath: variablesCssRel,
    },
    findings,
  };
}
