import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { ResponsiveQaVerdict } from '../agents/design/responsive-qa-critic.agent.js';
import type { IconSet, LogoPackage } from '../contracts/brand-assets.schema.js';
import type { DesignBrief } from '../contracts/design-brief.schema.js';
import type { ApcaContrastCheck, LightingElevation } from '../contracts/design-tokens.schema.js';
import type { DesignVariant } from '../contracts/design-variants.schema.js';
import type { CampaignKit, ReelRenderResult } from '../contracts/reel-campaign.schema.js';

export interface WorkbenchInput {
  runDir: string;
  brief: DesignBrief;
  contrastChecks: ApcaContrastCheck[];
  elevation: LightingElevation;
  logos?: LogoPackage;
  icons?: IconSet;
  variants: DesignVariant[];
  campaign?: CampaignKit;
  reel?: ReelRenderResult;
  qaVerdict: ResponsiveQaVerdict;
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function relFromWorkbench(runDir: string, targetPath: string): string {
  const wbDir = path.join(runDir, 'workbench');
  return path.relative(wbDir, targetPath).replace(/\\/g, '/');
}

export async function renderWorkbenchHtml(input: WorkbenchInput): Promise<string> {
  const wbDir = path.join(input.runDir, 'workbench');
  await mkdir(wbDir, { recursive: true });
  const outPath = path.join(wbDir, 'index.html');

  const variantButtons = input.variants
    .map(
      (v, idx) =>
        `<button type="button" class="wb-btn${idx === 0 ? ' is-active' : ''}" data-variant-src="${esc(relFromWorkbench(input.runDir, v.entryHtmlPath))}">${esc(v.variantId.toUpperCase())}: ${esc(v.label)}</button>`
    )
    .join('\n');

  const contrastRows = input.contrastChecks
    .map(
      (c) =>
        `<tr><td class="mono">${esc(c.pairName)}</td><td class="mono">${esc(c.foreground)} / ${esc(c.background)}</td><td class="mono">${c.wcagRatio}:1</td><td class="mono">${c.apcaLc}</td><td>${c.passesWcagAA && c.passesApcaUi ? 'PASS' : 'FAIL'}</td></tr>`
    )
    .join('');

  const elevationBoxes = input.elevation.levels
    .map(
      (lv) =>
        `<div class="elev-box" style="box-shadow:${esc(lv.lightShadow)}"><strong class="mono">z${lv.level}</strong><span>${esc(lv.darkSurfaceHex)}</span></div>`
    )
    .join('');

  const logosHtml = input.logos
    ? input.logos.proposals
        .map(
          (p) =>
            `<div class="asset-slot"><strong>${esc(p.conceptName)}</strong><img src="${esc(relFromWorkbench(input.runDir, p.primarySvgPath))}" alt="${esc(p.conceptName)}" width="180"></div>`
        )
        .join('')
    : '<p>Sin logos generados en esta corrida.</p>';

  const reelHtml = input.reel
    ? `<video controls width="280" class="wb-media-frame"><source src="${esc(relFromWorkbench(input.runDir, input.reel.mp4Path))}" type="video/mp4"></video><p class="mono">Codec: ${esc(input.reel.codec)} | ${input.reel.width}x${input.reel.height}</p>`
    : '<p>Sin reel en esta corrida.</p>';

  const campaignHtml = input.campaign
    ? `<img src="${esc(relFromWorkbench(input.runDir, input.campaign.ogImagePath))}" alt="OpenGraph 1200x630" class="wb-og-img">`
    : '<p>Sin campaña en esta corrida.</p>';

  const qaRows = input.qaVerdict.coldReviewGates
    .map((g) => `<tr><td class="mono">${esc(g.gate)}</td><td class="mono">${g.status}</td><td>${esc(g.detail)}</td></tr>`)
    .join('');

  const defaultSrc = input.variants[0] ? relFromWorkbench(input.runDir, input.variants[0].entryHtmlPath) : '';
  const faviconHref = input.variants[0]
    ? relFromWorkbench(input.runDir, path.join(path.dirname(input.variants[0].entryHtmlPath), 'favicon.svg'))
    : '';

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Design Studio Workbench - ${esc(input.brief.projectName)}</title>
  ${faviconHref ? `<link rel="icon" type="image/svg+xml" href="${esc(faviconHref)}">` : ''}
  <style>
    :root {
      --wb-bg: #F4F5F7;
      --wb-surface: #FFFFFF;
      --wb-header-bg: #111613;
      --wb-header-ink: #F4F6F4;
      --wb-text: #0F1117;
      --wb-muted: #475569;
      --wb-line: #CBD5E1;
      --wb-brand: #1E3A8A;
      --wb-active-bg: #111613;
      --wb-active-ink: #FFFFFF;
      --wb-font-sans: system-ui, -apple-system, sans-serif;
      --wb-font-mono: ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    *, *::before, *::after { box-sizing: border-box; }
    body { margin: 0; background-color: var(--wb-bg); color: var(--wb-text); font-family: var(--wb-font-sans); line-height: 1.5; overflow-x: clip; }
    :focus-visible { outline: 2px solid var(--wb-brand); outline-offset: 2px; }
    .mono { font-family: var(--wb-font-mono); font-variant-numeric: tabular-nums; }
    .wrap { width: min(1320px, 100% - 2rem); margin-inline: auto; }
    .wb-header { border-bottom: 1px solid var(--wb-line); background-color: var(--wb-header-bg); color: var(--wb-header-ink); padding-block: 0.9rem; }
    .wb-header-row { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem; }
    .wb-section { padding-block: 2rem; border-bottom: 1px solid var(--wb-line); }
    .toolbar { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 0.85rem; align-items: center; }
    .wb-btn { min-height: 40px; padding: 0.45rem 0.9rem; border: 1px solid var(--wb-line); background: var(--wb-surface); color: var(--wb-text); font-weight: 600; cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; font-size: 0.86rem; }
    .wb-btn.is-active { background: var(--wb-active-bg); color: var(--wb-active-ink); border-color: var(--wb-active-bg); }
    .frame-shell { border: 1px solid var(--wb-line); background: var(--wb-surface); padding: 0.75rem; display: flex; justify-content: center; overflow-x: auto; }
    #preview-frame { display: block; border: 1px solid var(--wb-line); width: 100%; height: 680px; background: var(--wb-surface); }
    table { width: 100%; border-collapse: collapse; font-size: 0.86rem; background: var(--wb-surface); border: 1px solid var(--wb-line); }
    th, td { padding: 0.6rem 0.75rem; border-bottom: 1px solid var(--wb-line); text-align: left; }
    .elev-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 1rem; }
    .elev-box { background: var(--wb-surface); border: 1px solid var(--wb-line); padding: 1rem; display: flex; flex-direction: column; gap: 0.35rem; }
    .assets-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 1rem; }
    .asset-slot { border: 1px solid var(--wb-line); background: var(--wb-surface); padding: 1rem; display: flex; flex-direction: column; gap: 0.65rem; }
    .wb-media-frame { border: 1px solid var(--wb-line); }
    .wb-og-img { max-width: 420px; width: 100%; border: 1px solid var(--wb-line); }
  </style>
</head>
<body>
  <header class="wb-header">
    <div class="wrap wb-header-row">
      <strong>Design Studio Workbench: ${esc(input.brief.projectName)}</strong>
      <span class="mono" style="font-size:0.82rem">${esc(input.brief.vertical)} | ${esc(input.qaVerdict.playwrightMode)}</span>
    </div>
  </header>
  <main class="wrap">
    <section class="wb-section">
      <h1>Comparador de variantes A, B y C</h1>
      <div class="toolbar" id="variant-bar">
        ${variantButtons}
        <a id="open-fullscreen" class="wb-btn" href="${esc(defaultSrc)}" target="_blank" rel="noopener">Abrir pantalla completa</a>
      </div>
      <div class="toolbar" id="viewport-bar">
        <button type="button" class="wb-btn" data-vp="390px">Mobile 390px</button>
        <button type="button" class="wb-btn" data-vp="768px">Tablet 768px</button>
        <button type="button" class="wb-btn is-active" data-vp="100%">Desktop 100%</button>
        <button type="button" class="wb-btn" id="theme-toggle">Alternar tema Claro / Oscuro</button>
      </div>
      <div class="frame-shell">
        <iframe id="preview-frame" title="Vista previa de variante" src="${esc(defaultSrc)}"></iframe>
      </div>
    </section>

    <section class="wb-section">
      <h2>Contraste perceptual OKLCH, APCA y WCAG</h2>
      <table>
        <thead><tr><th>Par</th><th>Colores</th><th>WCAG</th><th>APCA Lc</th><th>Estado</th></tr></thead>
        <tbody>${contrastRows}</tbody>
      </table>
    </section>

    <section class="wb-section">
      <h2>Elevación y sombras multicapa (${input.elevation.lightAngleDeg}°)</h2>
      <div class="elev-grid">${elevationBoxes}</div>
    </section>

    <section class="wb-section">
      <h2>Identidad vectorial (logos)</h2>
      <div class="assets-grid">${logosHtml}</div>
    </section>

    <section class="wb-section">
      <h2>Campaña y Reel</h2>
      <div class="assets-grid">
        <div class="asset-slot"><strong>OpenGraph 1200x630</strong>${campaignHtml}</div>
        <div class="asset-slot"><strong>Reel / Video</strong>${reelHtml}</div>
      </div>
    </section>

    <section class="wb-section">
      <h2>Veredicto QA y Lower-Deck Cold Review</h2>
      <table>
        <thead><tr><th>Puerta</th><th>Estado</th><th>Detalle</th></tr></thead>
        <tbody>${qaRows}</tbody>
      </table>
    </section>
  </main>
  <script>
    (function(){
      var frame = document.getElementById('preview-frame');
      var fs = document.getElementById('open-fullscreen');
      var themeBtn = document.getElementById('theme-toggle');
      var currentTheme = '';
      document.querySelectorAll('[data-variant-src]').forEach(function(btn){
        btn.addEventListener('click', function(){
          var src = btn.getAttribute('data-variant-src');
          frame.src = src;
          if (fs) fs.href = src;
          document.querySelectorAll('[data-variant-src]').forEach(function(b){ b.classList.remove('is-active'); });
          btn.classList.add('is-active');
        });
      });
      document.querySelectorAll('[data-vp]').forEach(function(btn){
        btn.addEventListener('click', function(){
          frame.style.width = btn.getAttribute('data-vp');
          document.querySelectorAll('[data-vp]').forEach(function(b){ b.classList.remove('is-active'); });
          btn.classList.add('is-active');
        });
      });
      if (themeBtn) {
        themeBtn.addEventListener('click', function(){
          try {
            var docEl = frame.contentDocument && frame.contentDocument.documentElement;
            if (!docEl) return;
            currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
            docEl.setAttribute('data-theme', currentTheme);
          } catch (e) {}
        });
      }
    })();
  </script>
</body>
</html>`;

  await writeFile(outPath, html, 'utf-8');
  return outPath;
}
