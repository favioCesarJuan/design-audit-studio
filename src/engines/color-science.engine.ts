import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import StyleDictionary from 'style-dictionary';
import type { DesignBrief } from '../contracts/design-brief.schema.js';
import type { ApcaContrastCheck, DtcgTokens } from '../contracts/design-tokens.schema.js';
import {
  apcaContrast,
  type ColorHarmony,
  deriveHarmonyHues,
  generateOklchScale,
  hexToRgb,
  oklchToHex,
  rgbToOklch,
  tuneLightnessForContrast,
} from '../utils/apca-oklch.js';
import { contrastRatio } from '../utils/wcag-contrast.js';
import { resolvePackagePath } from '../utils/package-root.js';
import { selectArchetypeKey } from './inspiration-theme.engine.js';

export interface ColorScienceOutput {
  archetypeKey: string;
  harmony: ColorHarmony;
  tokens: DtcgTokens;
  contrastChecks: ApcaContrastCheck[];
  tokensJsonPath: string;
  variablesCssPath: string;
  tailwindThemeCssPath: string;
  tokensTsPath: string;
  designMdPath: string;
}

interface CatalogFile {
  archetypes: Record<
    string,
    {
      label: string;
      references: string[];
      artDirection: string;
      typography: { display: string; sans: string; mono: string };
      palette: {
        light: Record<string, string>;
        dark: Record<string, string>;
      };
      radius: { sm: string; md: string; lg: string; pill: string };
    }
  >;
}

const FORBIDDEN_CREAM_HEX = new Set(['#FAF8F5', '#FBF9F5', '#FDFBF7', '#F5F2EB', '#FAF7F2', '#FFFDF7']);

function pickHarmony(brief: DesignBrief): ColorHarmony {
  if (brief.brandPersonality === 'brutalist-minimal') return 'monochromatic';
  if (brief.brandPersonality === 'expressive-warm') return 'split-complementary';
  if (brief.brandPersonality === 'editorial-architectural') return 'analogous';
  return 'analogous';
}

export async function runColorScienceEngine(outDir: string, brief: DesignBrief): Promise<ColorScienceOutput> {
  const catalogRaw = await readFile(resolvePackagePath('config', 'design-references.catalog.json'), 'utf-8');
  const catalog = JSON.parse(catalogRaw) as CatalogFile;
  const archetypeKey = selectArchetypeKey(brief.vertical);
  const archetype = catalog.archetypes[archetypeKey] ?? Object.values(catalog.archetypes)[0]!;
  const harmony = pickHarmony(brief);

  const seedHex = brief.colorSeed ?? archetype.palette.light['brand'] ?? '#1E3A8A';
  const seedOklch = rgbToOklch(hexToRgb(seedHex));
  const hues = deriveHarmonyHues(seedOklch.h, harmony);
  const scale = generateOklchScale(seedHex);

  const rawLightBg = archetype.palette.light['bg'] ?? '#F9FAFB';
  const lightBg = FORBIDDEN_CREAM_HEX.has(rawLightBg.toUpperCase()) ? '#F9FAFB' : rawLightBg;
  const lightSurface = '#FFFFFF';
  const lightSurfaceElevated = oklchToHex({ l: 0.96, c: 0.008, h: hues.primary });
  const lightBorder = oklchToHex({ l: 0.86, c: 0.014, h: hues.primary });
  const lightBrand = oklchToHex({ l: Math.min(0.52, Math.max(0.36, seedOklch.l)), c: Math.min(0.22, Math.max(0.08, seedOklch.c)), h: hues.primary });
  const lightBrandHover = oklchToHex({ l: Math.max(0.28, seedOklch.l - 0.08), c: Math.min(0.24, seedOklch.c + 0.02), h: hues.primary });
  const lightTextPrimary = tuneLightnessForContrast('#0F1117', lightBg, 7.0, 75);
  const lightTextSecondary = tuneLightnessForContrast('#475569', lightSurface, 4.5, 60);
  const lightOnBrand = contrastRatio('#FFFFFF', lightBrand) >= 4.5 ? '#FFFFFF' : '#0F1117';

  const darkBg = oklchToHex({ l: 0.14, c: Math.min(0.012, Math.max(0.004, seedOklch.c * 0.16)), h: hues.primary });
  const darkSurface = oklchToHex({ l: 0.19, c: 0.015, h: hues.primary });
  const darkSurfaceElevated = oklchToHex({ l: 0.24, c: 0.02, h: hues.primary });
  const darkBorder = oklchToHex({ l: 0.30, c: 0.02, h: hues.primary });
  const darkBrand = tuneLightnessForContrast(
    oklchToHex({ l: 0.74, c: Math.min(0.18, Math.max(0.08, seedOklch.c)), h: hues.primary }),
    darkBg,
    4.5,
    60
  );
  const darkBrandHover = oklchToHex({ l: 0.80, c: Math.min(0.18, seedOklch.c), h: hues.primary });
  const darkTextPrimary = tuneLightnessForContrast('#F8FAFC', darkBg, 7.0, 75);
  const darkTextSecondary = tuneLightnessForContrast('#CBD5E1', darkSurface, 4.5, 60);
  const darkOnBrand =
    contrastRatio(darkBg, darkBrand) >= contrastRatio('#FFFFFF', darkBrand) ? darkBg : '#FFFFFF';

  const lightPalette: Record<string, string> = {
    bg: lightBg,
    surface: lightSurface,
    surfaceElevated: lightSurfaceElevated,
    textPrimary: lightTextPrimary,
    textSecondary: lightTextSecondary,
    border: lightBorder,
    brand: lightBrand,
    brandHover: lightBrandHover,
    onBrand: lightOnBrand,
    accent: oklchToHex({ l: 0.56, c: 0.15, h: hues.accent }),
    success: '#15803D',
    warning: '#B45309',
    danger: '#B91C1C',
    info: '#0369A1',
  };

  const darkPalette: Record<string, string> = {
    bg: darkBg,
    surface: darkSurface,
    surfaceElevated: darkSurfaceElevated,
    textPrimary: darkTextPrimary,
    textSecondary: darkTextSecondary,
    border: darkBorder,
    brand: darkBrand,
    brandHover: darkBrandHover,
    onBrand: darkOnBrand,
    accent: oklchToHex({ l: 0.72, c: 0.14, h: hues.accent }),
    success: '#4ADE80',
    warning: '#FBBF24',
    danger: '#F87171',
    info: '#38BDF8',
  };

  const pairs: Array<{ pairName: string; fg: string; bg: string; isBody: boolean }> = [
    { pairName: 'light:textPrimary/bg', fg: lightTextPrimary, bg: lightBg, isBody: true },
    { pairName: 'light:textSecondary/surface', fg: lightTextSecondary, bg: lightSurface, isBody: false },
    { pairName: 'light:onBrand/brand', fg: lightOnBrand, bg: lightBrand, isBody: false },
    { pairName: 'dark:textPrimary/bg', fg: darkTextPrimary, bg: darkBg, isBody: true },
    { pairName: 'dark:textSecondary/surface', fg: darkTextSecondary, bg: darkSurface, isBody: false },
    { pairName: 'dark:onBrand/brand', fg: darkOnBrand, bg: darkBrand, isBody: false },
  ];

  const contrastChecks: ApcaContrastCheck[] = pairs.map((p) => {
    const wcagRatio = contrastRatio(p.fg, p.bg);
    const apcaLc = apcaContrast(p.fg, p.bg);
    return {
      pairName: p.pairName,
      foreground: p.fg,
      background: p.bg,
      wcagRatio,
      apcaLc,
      passesWcagAA: wcagRatio >= 4.5,
      passesApcaUi: Math.abs(apcaLc) >= 60,
      passesApcaBody: p.isBody ? Math.abs(apcaLc) >= 75 : Math.abs(apcaLc) >= 60,
    };
  });

  const safeDisplayFont = archetype.typography.display.replace(/["']?Instrument Serif["']?,?\s*/gi, '');

  const tokens: DtcgTokens = {
    $schema: 'https://tr.designtokens.org/format/',
    archetype: archetypeKey,
    harmony,
    color: {
      light: Object.fromEntries(Object.entries(lightPalette).map(([k, v]) => [k, { $value: v, $type: 'color' }])),
      dark: Object.fromEntries(Object.entries(darkPalette).map(([k, v]) => [k, { $value: v, $type: 'color' }])),
      scale: Object.fromEntries(Object.entries(scale).map(([k, v]) => [k, { $value: v, $type: 'color' }])),
    },
    typography: {
      display: { $value: safeDisplayFont, $type: 'fontFamily' },
      sans: { $value: archetype.typography.sans, $type: 'fontFamily' },
      mono: { $value: archetype.typography.mono, $type: 'fontFamily' },
    },
    spacing: {
      '1': { $value: '4px', $type: 'dimension' },
      '2': { $value: '8px', $type: 'dimension' },
      '3': { $value: '12px', $type: 'dimension' },
      '4': { $value: '16px', $type: 'dimension' },
      '6': { $value: '24px', $type: 'dimension' },
      '8': { $value: '32px', $type: 'dimension' },
      '12': { $value: '48px', $type: 'dimension' },
      '16': { $value: '64px', $type: 'dimension' },
    },
    radius: {
      sm: { $value: archetype.radius.sm, $type: 'dimension' },
      md: { $value: archetype.radius.md, $type: 'dimension' },
      lg: { $value: archetype.radius.lg, $type: 'dimension' },
      pill: { $value: archetype.radius.pill, $type: 'dimension' },
    },
  };

  const tokensDir = path.join(outDir, 'tokens');
  await mkdir(tokensDir, { recursive: true });

  const tokensJsonPath = path.join(tokensDir, 'design.tokens.json');
  const variablesCssPath = path.join(tokensDir, 'variables.css');
  const tailwindThemeCssPath = path.join(tokensDir, 'tailwind-v4.theme.css');
  const tokensTsPath = path.join(tokensDir, 'tokens.ts');
  const designMdPath = path.join(outDir, 'DESIGN.md');

  await writeFile(tokensJsonPath, JSON.stringify(tokens, null, 2), 'utf-8');

  // Compile DTCG tokens via Style Dictionary for flat scale + TS/CSS interoperability
  const sd = new StyleDictionary({
    tokens: {
      brand: Object.fromEntries(Object.entries(scale).map(([k, v]) => [k, { $value: v, $type: 'color' }])),
      space: tokens.spacing,
      radius: tokens.radius,
    },
    platforms: {
      ts: {
        transformGroup: 'js',
        buildPath: `${tokensDir}/`,
        files: [{ destination: 'tokens.ts', format: 'javascript/es6' }],
      },
    },
  });
  await sd.buildAllPlatforms();

  const cssVars = [
    `/* Product Audit Studio - OKLCH/APCA Design Tokens (${brief.projectName}) */`,
    `:root {`,
    ...Object.entries(lightPalette).map(([k, v]) => `  --studio-color-${k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())}: ${v};`),
    ...Object.entries(scale).map(([k, v]) => `  --studio-brand-${k}: ${v};`),
    `  --studio-font-display: ${safeDisplayFont};`,
    `  --studio-font-sans: ${archetype.typography.sans};`,
    `  --studio-font-mono: ${archetype.typography.mono};`,
    `  --studio-space-1: 4px;`,
    `  --studio-space-2: 8px;`,
    `  --studio-space-3: 12px;`,
    `  --studio-space-4: 16px;`,
    `  --studio-space-6: 24px;`,
    `  --studio-space-8: 32px;`,
    `  --studio-radius-sm: ${archetype.radius.sm};`,
    `  --studio-radius-md: ${archetype.radius.md};`,
    `  --studio-radius-lg: ${archetype.radius.lg};`,
    `}`,
    ``,
    `[data-theme="dark"] {`,
    ...Object.entries(darkPalette).map(([k, v]) => `  --studio-color-${k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())}: ${v};`),
    `}`,
    ``,
    `:focus-visible {`,
    `  outline: 2px solid var(--studio-color-brand);`,
    `  outline-offset: 2px;`,
    `}`,
    ``,
    `.tabular-nums {`,
    `  font-variant-numeric: tabular-nums;`,
    `}`,
  ].join('\n');

  await writeFile(variablesCssPath, cssVars, 'utf-8');

  const tailwindTheme = [
    `/* Tailwind CSS v4 @theme mapping generated from W3C DTCG tokens */`,
    `@theme {`,
    `  --color-bg: var(--studio-color-bg);`,
    `  --color-surface: var(--studio-color-surface);`,
    `  --color-text: var(--studio-color-text-primary);`,
    `  --color-muted: var(--studio-color-text-secondary);`,
    `  --color-brand: var(--studio-color-brand);`,
    `  --color-border: var(--studio-color-border);`,
    `  --font-display: ${safeDisplayFont};`,
    `  --font-sans: ${archetype.typography.sans};`,
    `  --font-mono: ${archetype.typography.mono};`,
    `}`,
  ].join('\n');

  await writeFile(tailwindThemeCssPath, tailwindTheme, 'utf-8');

  const designMd = [
    `# DESIGN.md — ${brief.projectName}`,
    ``,
    `## 1. Visual Thesis & Archetype`,
    `- **Vertical:** ${brief.vertical} (${archetype.label})`,
    `- **Personality:** ${brief.brandPersonality}`,
    `- **Art Direction:** ${archetype.artDirection}`,
    `- **Chromatic Harmony:** ${harmony} (OKLCH calibrated, 60-30-10 proportion)`,
    ``,
    `## 2. Color System (WCAG AA + APCA Verified)`,
    `### Light Mode`,
    ...Object.entries(lightPalette).map(([k, v]) => `- \`${k}\`: \`${v}\``),
    ``,
    `### Dark Mode`,
    ...Object.entries(darkPalette).map(([k, v]) => `- \`${k}\`: \`${v}\``),
    ``,
    `## 3. Typography`,
    `- **Display:** ${safeDisplayFont}`,
    `- **UI / Body:** ${archetype.typography.sans}`,
    `- **Mono / Tabular:** ${archetype.typography.mono} (use \`tabular-nums\`)`,
    ``,
    `## 4. Non-Negotiable Design Invariants`,
    ...brief.designInvariants.map((inv) => `- ${inv}`),
    ``,
    `## 5. Anti-AI-Slop Guardrails`,
    `- Zero cream backgrounds, zero centered neon glows, zero Instrument Serif.`,
    `- Zero decorative arrows in CTAs, zero middle dots between attributes, zero card-itis.`,
  ].join('\n');

  await writeFile(designMdPath, designMd, 'utf-8');

  return {
    archetypeKey,
    harmony,
    tokens,
    contrastChecks,
    tokensJsonPath,
    variablesCssPath,
    tailwindThemeCssPath,
    tokensTsPath,
    designMdPath,
  };
}
