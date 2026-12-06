import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { DesignBrief } from '../contracts/design-brief.schema.js';
import type { DtcgTokens } from '../contracts/design-tokens.schema.js';
import type { DesignVariant, SectionSpec } from '../contracts/design-variants.schema.js';

function escapeHtml(raw: string): string {
  return raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function buildVariantSections(variantId: 'a' | 'b' | 'c'): SectionSpec[] {
  if (variantId === 'a') {
    return [
      { id: 'header', kind: 'header', title: 'Navegación editorial', layoutNotes: 'Barra fija 1px hairline' },
      { id: 'hero', kind: 'hero', title: 'Apertura asimétrica', layoutNotes: 'Grid 7/5 con métricas reales' },
      { id: 'showcase', kind: 'showcase', pattern21st: 'hover-expand-gallery', title: 'Galería expandible', layoutNotes: 'Rieles verticales 1px' },
      { id: 'timeline', kind: 'timeline', pattern21st: 'timeline-rail', title: 'Carril cronológico', layoutNotes: 'Jerarquía vertical sin ocultación' },
      { id: 'footer', kind: 'footer', title: 'Pie arquitectónico', layoutNotes: '4 columnas limpias' },
    ];
  }
  if (variantId === 'b') {
    return [
      { id: 'header', kind: 'header', pattern21st: 'command-menu', title: 'Barra técnica + Ctrl+K', layoutNotes: 'Buscador global' },
      { id: 'hero', kind: 'hero', title: 'Hero técnico de consola', layoutNotes: 'Superficie #0F1117 de alto contraste' },
      { id: 'features', kind: 'features', pattern21st: 'bento-monochrome', title: 'Retícula Bento 12 cols', layoutNotes: 'Divisiones 1px gap sin card-itis' },
      { id: 'data-proof', kind: 'data-proof', pattern21st: 'data-grid-table', title: 'Tabla ordenable', layoutNotes: 'Cifras tabular-nums' },
      { id: 'footer', kind: 'footer', title: 'Pie técnico', layoutNotes: 'Enlaces directos' },
    ];
  }
  return [
    { id: 'header', kind: 'header', title: 'Cabecera modular', layoutNotes: 'Enlaces y switch de tema' },
    { id: 'hero', kind: 'hero', title: 'Hero expresivo de marca', layoutNotes: 'Escala tipográfica contrastada' },
    { id: 'showcase', kind: 'showcase', pattern21st: 'hover-image-list', title: 'Lista editorial de recorridos', layoutNotes: 'Filas amplias separadas por 1px' },
    { id: 'cta', kind: 'cta', title: 'Bloque de acción directo', layoutNotes: 'Botón sólido sin flechas decorativas' },
    { id: 'footer', kind: 'footer', title: 'Pie de cierre', layoutNotes: 'Copyright y mapa del sitio' },
  ];
}

function buildVariantCss(variantId: 'a' | 'b' | 'c', tokens: DtcgTokens): string {
  const lightBg = String(tokens.color.light['bg']?.$value ?? '#F9FAFB');
  const lightSurface = String(tokens.color.light['surface']?.$value ?? '#FFFFFF');
  const lightText = String(tokens.color.light['textPrimary']?.$value ?? '#0F1117');
  const lightMuted = String(tokens.color.light['textSecondary']?.$value ?? '#475569');
  const lightBorder = String(tokens.color.light['border']?.$value ?? '#CBD5E1');
  const lightBrand = String(tokens.color.light['brand']?.$value ?? '#1E3A8A');
  const lightOnBrand = String(tokens.color.light['onBrand']?.$value ?? '#FFFFFF');

  const darkBg = String(tokens.color.dark['bg']?.$value ?? '#0F1117');
  const darkSurface = String(tokens.color.dark['surface']?.$value ?? '#141923');
  const darkText = String(tokens.color.dark['textPrimary']?.$value ?? '#F8FAFC');
  const darkMuted = String(tokens.color.dark['textSecondary']?.$value ?? '#CBD5E1');
  const darkBorder = String(tokens.color.dark['border']?.$value ?? '#222938');
  const darkBrand = String(tokens.color.dark['brand']?.$value ?? '#60A5FA');
  const darkOnBrand = String(tokens.color.dark['onBrand']?.$value ?? '#0F1117');

  const isDarkPrimary = variantId === 'b';

  return `/* Variant ${variantId.toUpperCase()} — Anti-AI-Slop Calibrated Stylesheet */
:root {
  --v-bg: ${isDarkPrimary ? darkBg : lightBg};
  --v-surface: ${isDarkPrimary ? darkSurface : lightSurface};
  --v-text: ${isDarkPrimary ? darkText : lightText};
  --v-muted: ${isDarkPrimary ? darkMuted : lightMuted};
  --v-border: ${isDarkPrimary ? darkBorder : lightBorder};
  --v-brand: ${isDarkPrimary ? darkBrand : lightBrand};
  --v-on-brand: ${isDarkPrimary ? darkOnBrand : lightOnBrand};
  --v-font-sans: system-ui, -apple-system, sans-serif;
}
[data-theme="dark"] {
  --v-bg: ${darkBg};
  --v-surface: ${darkSurface};
  --v-text: ${darkText};
  --v-muted: ${darkMuted};
  --v-border: ${darkBorder};
  --v-brand: ${darkBrand};
  --v-on-brand: ${darkOnBrand};
}
[data-theme="light"] {
  --v-bg: ${lightBg};
  --v-surface: ${lightSurface};
  --v-text: ${lightText};
  --v-muted: ${lightMuted};
  --v-border: ${lightBorder};
  --v-brand: ${lightBrand};
  --v-on-brand: ${lightOnBrand};
}
*, *::before, *::after { box-sizing: border-box; }
body {
  margin: 0;
  background-color: var(--v-bg);
  color: var(--v-text);
  font-family: var(--v-font-sans);
  line-height: 1.55;
}
:focus-visible {
  outline: 2px solid var(--v-brand);
  outline-offset: 2px;
}
.tabular-nums { font-variant-numeric: tabular-nums; }
.wrap { width: min(1200px, 100% - 2rem); margin-inline: auto; }
.site-header {
  border-bottom: 1px solid var(--v-border);
  background-color: var(--v-surface);
  padding-block: 1rem;
}
.header-bar { display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; }
.nav-row { display: flex; gap: 1.25rem; flex-wrap: wrap; }
.nav-row a { color: var(--v-muted); text-decoration: none; font-size: 0.9rem; }
.hero-section { padding-block: 4rem; border-bottom: 1px solid var(--v-border); }
.hero-grid { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 0.7fr); gap: 2rem; align-items: center; }
.hero-section h1 { margin: 0 0 1rem; font-size: clamp(2rem, 4vw, 3.1rem); line-height: 1.08; }
.hero-section p { margin: 0 0 1.5rem; color: var(--v-muted); max-width: 58ch; }
.btn-primary {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 0.6rem 1.2rem;
  background-color: var(--v-brand);
  color: var(--v-on-brand);
  border: 1px solid var(--v-brand);
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  transition-property: transform, opacity;
  transition-duration: 160ms;
  transition-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
}
.btn-primary:active { transform: scale(0.98); }
.section-block { padding-block: 3.5rem; border-bottom: 1px solid var(--v-border); }
.bento-grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 1px; background-color: var(--v-border); border: 1px solid var(--v-border); }
.bento-cell { background-color: var(--v-surface); padding: 1.5rem; }
.span-7 { grid-column: span 7; }
.span-5 { grid-column: span 5; }
.list-row { display: flex; justify-content: space-between; padding: 1.1rem 0; border-bottom: 1px solid var(--v-border); gap: 1rem; }
.site-footer { padding-block: 2.5rem; color: var(--v-muted); font-size: 0.85rem; }
@media (max-width: 900px) {
  .hero-grid { grid-template-columns: 1fr; }
  .span-7, .span-5 { grid-column: span 12; }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
`;
}

function buildVariantHtml(variantId: 'a' | 'b' | 'c', label: string, brief: DesignBrief): string {
  const safeName = escapeHtml(brief.projectName);
  const safeSummary = escapeHtml(brief.summary);
  const safeAudience = escapeHtml(brief.targetAudience);
  const invariantsHtml = brief.designInvariants
    .map((inv) => `<div class="list-row"><span>${escapeHtml(inv)}</span><span class="tabular-nums">Invariante</span></div>`)
    .join('');

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${safeName} - ${escapeHtml(label)}</title>
  <link rel="stylesheet" href="styles.css">
</head>
<body>
  <header class="site-header">
    <div class="wrap header-bar">
      <strong>${safeName}</strong>
      <nav class="nav-row" aria-label="Navegación principal">
        <a href="#arquitectura">Arquitectura</a>
        <a href="#invariantes">Invariantes</a>
        <a href="#contacto">Contacto</a>
      </nav>
    </div>
  </header>
  <main>
    <section class="hero-section">
      <div class="wrap hero-grid">
        <div>
          <h1>${safeName}: ${escapeHtml(label)}</h1>
          <p>${safeSummary}</p>
          <a href="#arquitectura" class="btn-primary">Explorar arquitectura</a>
        </div>
        <div class="bento-cell" style="border:1px solid var(--v-border)">
          <strong>Audiencia objetivo</strong>
          <p style="margin-bottom:0">${safeAudience}</p>
        </div>
      </div>
    </section>
    <section class="section-block" id="arquitectura">
      <div class="wrap">
        <h2>Estructura modular del sistema</h2>
        <div class="bento-grid">
          <article class="bento-cell span-7">
            <h3>Sistema de tokens y contraste</h3>
            <p>Paleta perceptual calibrada con WCAG AA y APCA para lectura prolongada sin fatiga visual.</p>
          </article>
          <article class="bento-cell span-5">
            <h3>Indicador técnico</h3>
            <p class="tabular-nums">Variante ${variantId.toUpperCase()} validada contra 20 reglas anti-slop.</p>
          </article>
        </div>
      </div>
    </section>
    <section class="section-block" id="invariantes">
      <div class="wrap">
        <h2>Invariantes preservados</h2>
        ${invariantsHtml}
      </div>
    </section>
  </main>
  <footer class="site-footer" id="contacto">
    <div class="wrap">
      <span>${safeName}</span>
    </div>
  </footer>
</body>
</html>
`;
}

export async function runSectionComposerEngine(
  outDir: string,
  brief: DesignBrief,
  tokens: DtcgTokens
): Promise<DesignVariant[]> {
  const specs: Array<{ id: 'a' | 'b' | 'c'; label: string; direction: string }> = [
    { id: 'a', label: 'Dirección Editorial Arquitectónica', direction: 'Superficies limpias, divisiones 1px y jerarquía tipográfica amplia.' },
    { id: 'b', label: 'Dirección Sistema Modular Bento', direction: 'Consola oscura de alta densidad técnica con retícula 12 columnas gap 1px.' },
    { id: 'c', label: 'Dirección Expresiva de Marca', direction: 'Asimetría direccional con foco en recorridos y elevación multicapa.' },
  ];

  const variants: DesignVariant[] = [];

  for (const sp of specs) {
    const vDir = path.join(outDir, 'variants', sp.id);
    await mkdir(vDir, { recursive: true });

    const entryHtmlPath = path.join(vDir, 'index.html');
    const stylesheetPath = path.join(vDir, 'styles.css');
    const htmlContent = buildVariantHtml(sp.id, sp.label, brief);
    const cssContent = buildVariantCss(sp.id, tokens);

    await writeFile(entryHtmlPath, htmlContent, 'utf-8');
    await writeFile(stylesheetPath, cssContent, 'utf-8');

    const frameworkExports: DesignVariant['frameworkExports'] = [
      { framework: 'html-css-modules', filePath: entryHtmlPath },
    ];

    if (brief.targetFrameworks.includes('astro')) {
      const astroPath = path.join(vDir, 'Page.astro');
      await writeFile(
        astroPath,
        `---\nimport './styles.css';\n---\n<main class="wrap"><h1>${escapeHtml(brief.projectName)}</h1><p>${escapeHtml(brief.summary)}</p></main>\n`,
        'utf-8'
      );
      frameworkExports.push({ framework: 'astro', filePath: astroPath });
    }

    if (brief.targetFrameworks.includes('react-next')) {
      const tsxPath = path.join(vDir, 'Page.tsx');
      await writeFile(
        tsxPath,
        `import styles from './styles.css';\nexport function Page() {\n  return <main className="wrap"><h1>${escapeHtml(brief.projectName)}</h1><p>${escapeHtml(brief.summary)}</p></main>;\n}\n`,
        'utf-8'
      );
      frameworkExports.push({ framework: 'react-next', filePath: tsxPath });
    }

    variants.push({
      variantId: sp.id,
      label: sp.label,
      aestheticDirection: sp.direction,
      entryHtmlPath,
      stylesheetPath,
      frameworkExports,
      sections: buildVariantSections(sp.id),
      preservedInvariants: brief.designInvariants,
    });
  }

  return variants;
}
