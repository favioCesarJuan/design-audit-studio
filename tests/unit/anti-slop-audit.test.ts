import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { FindingSchema } from '../../src/contracts/common.schema.js';
import type { RepoScanResult, ScannedHtmlPage } from '../../src/discovery/repo-scanner.js';
import {
  auditCopyAntiSlop,
  auditCssAntiSlop,
  auditMarkupAntiSlop,
} from '../../src/engines/anti-slop-audit.engine.js';
import { PostSubagentHook } from '../../src/hooks/post-subagent.hook.js';

function makeCssFile(file: string, content: string): RepoScanResult['cssFiles'][number] {
  return {
    file,
    content,
    hasFocusVisible: /:focus-visible\b/.test(content),
    hasTabularNums: /tabular-nums/.test(content),
    magicPixels: [],
    colorPairs: [],
  };
}

function makeHtmlPage(file: string, rawHtml: string): ScannedHtmlPage {
  return {
    file,
    title: 'Test Page',
    metaDescription: 'Descripción de prueba suficientemente larga para SEO.',
    hasOpenGraph: true,
    lang: 'es',
    h1Texts: [],
    ctas: [],
    forms: [],
    rawHtml,
  };
}

describe('Anti-Slop Audit Engine (Hallmark Static Gates)', () => {
  it('flags all ported CSS Floor & Reflex gates with exact file-line evidence', () => {
    const dirtyCss = [
      '.hero-grad {',
      '  background: linear-gradient(135deg, #7c3aed, #2563eb);',
      '  min-height: 100vh;',
      '  width: 100vw;',
      '}',
      '.card {',
      '  transition: all 0.3s ease;',
      '  color: #334155;',
      '  font-family: "Poppins", sans-serif;',
      '}',
      '.card:focus-visible {',
      '  outline: 2px solid var(--brand);',
      '  transition: outline 0.2s ease;',
      '}',
      '.orb {',
      '  filter: blur(48px);',
      '  box-shadow: 0 0 24px #3b82f6;',
      '}',
      '.reveal {',
      '  opacity: 0;',
      '}',
      '@keyframes floaty { from { transform: translateY(0); } to { transform: translateY(-4px); } }',
    ].join('\n');

    const res = auditCssAntiSlop([makeCssFile('src/dirty.css', dirtyCss)]);
    assert.deepEqual(res.summary.gatesTriggered.sort(), ['10a', '15', '27', '29', '2a', '34', '48', '62', '6a']);
    assert.equal(res.summary.floorCount, 8);
    assert.equal(res.summary.reflexCount, 1);

    for (const f of res.findings) {
      FindingSchema.parse(f);
      assert.match(f.evidence[0]!.target, /^src\/dirty\.css:\d+$/);
    }
  });

  it('avoids CSS false positives when proper fallbacks, tokens, and guards exist', () => {
    const cleanCss = [
      '@font-face {',
      '  font-family: "CustomBrand";',
      '  src: url("/brand.woff2") format("woff2");',
      '}',
      ':root {',
      '  --bg: #f8fafc;',
      '  --brand: #0e6b74;',
      '  --shadow-neutral: rgba(0, 0, 0, 0.25);',
      '}',
      '.hero {',
      '  min-height: 100vh;',
      '  min-height: 100dvh;',
      '  width: 100%;',
      '  background: var(--bg);',
      '  border-color: rgba(0, 0, 0, 0);',
      '}',
      '.btn {',
      '  background: var(--brand);',
      '  transition: transform 180ms ease, opacity 180ms ease;',
      '  box-shadow: 0 0 20px var(--shadow-neutral);',
      '  filter: blur(4px);',
      '}',
      '.btn:focus-visible {',
      '  outline: 2px solid var(--brand);',
      '}',
      '.js .reveal {',
      '  opacity: 0;',
      '}',
      '@starting-style {',
      '  .fade-in { opacity: 0; }',
      '}',
      '@keyframes pulse { from { opacity: 0.9; } to { opacity: 1; } }',
      '@media (prefers-reduced-motion: reduce) {',
      '  *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }',
      '}',
    ].join('\n');

    const res = auditCssAntiSlop([makeCssFile('src/clean.css', cleanCss)]);
    assert.equal(res.findings.length, 0);
    assert.deepEqual(res.summary.gatesTriggered, []);

    const neutralGlow = '.shadow { box-shadow: 0 0 20px rgba(0, 0, 0, 0.25); }';
    const neutralRes = auditCssAntiSlop([makeCssFile('src/neutral.css', neutralGlow)]);
    assert.equal(neutralRes.summary.gatesTriggered.includes('29'), false);
  });

  it('flags ported Markup Floor, Reflex & Finish gates (4, 28a, 30a, 30b, 33, F21)', () => {
    const dirtyHtml = [
      '<!DOCTYPE html>',
      '<html lang="es">',
      '<head>',
      '  <script src="https://unpkg.com/lucide@latest"></script>',
      '  <link rel="stylesheet" href="https://cdn.example.com/font-awesome.min.css" />',
      '</head>',
      '<body>',
      '  <h1>Panel principal</h1>',
      '  <h4>Salto directo de h1 a h4</h4>',
      '  <img src="/hero.jpg" class="hero-banner" loading="lazy" alt="Hero" />',
      '  <video autoplay src="/demo.mp4"></video>',
      '  <div class="card">',
      '    <div class="metric-card">Anidada</div>',
      '  </div>',
      '  <button>🚀 Lanzar</button>',
      '  <svg width="24" height="24"><path d="M0 0" /></svg>',
      '</body>',
      '</html>',
    ].join('\n');

    const res = auditMarkupAntiSlop([makeHtmlPage('src/index.html', dirtyHtml)]);
    assert.deepEqual(res.summary.gatesTriggered.sort(), ['28a', '30a', '30b', '33', '4', 'F21']);
    assert.equal(res.summary.floorCount, 4);
    assert.equal(res.summary.reflexCount, 1);
    assert.equal(res.summary.finishCount, 1);

    for (const f of res.findings) {
      FindingSchema.parse(f);
      assert.match(f.evidence[0]!.target, /^src\/index\.html:\d+$/);
    }
  });

  it('avoids Markup false positives on clean BEM cards, accessible SVGs, and proper headings', () => {
    const cleanHtml = [
      '<!DOCTYPE html>',
      '<html lang="es">',
      '<head><script src="https://unpkg.com/lucide@latest"></script></head>',
      '<body>',
      '  <h1>Resumen operativo</h1>',
      '  <h2>Métricas clave</h2>',
      '  <h3>Detalle mensual</h3>',
      '  <img src="/avatar.png" class="avatar" width="32" loading="lazy" alt="Usuario" />',
      '  <video autoplay muted loop playsinline src="/clip.mp4"></video>',
      '  <div class="card">',
      '    <div class="card-header">Encabezado</div>',
      '    <div class="card-body"><div class="card-grid">Contenido</div></div>',
      '  </div>',
      '  <button aria-label="Guardar">',
      '    <svg aria-hidden="true" width="16" height="16"><path d="M0 0" /></svg>',
      '    <span>Guardar © 2026</span>',
      '  </button>',
      '  <span aria-hidden="true"><canvas width="40" height="40"></canvas></span>',
      '  <svg width="16" height="16"><title>Indicador</title><circle cx="8" cy="8" r="6" /></svg>',
      '</body>',
      '</html>',
    ].join('\n');

    const res = auditMarkupAntiSlop([makeHtmlPage('src/clean.html', cleanHtml)]);
    assert.equal(res.findings.length, 0);
  });

  it('flags Copy Gate 19 clichés, exempts own project name, and passes PostSubagentHook cleanly', async () => {
    const slopPage = makeHtmlPage(
      'src/landing.html',
      [
        '<h1>Acme Invoice Flow</h1>',
        '<p>Built for the modern team to empower and supercharge seamless billing.</p>',
        '<p>Testimonial by Jane Doe — Lorem ipsum dolor sit amet.</p>',
        '<footer>Made with ♥ by team</footer>',
      ].join('\n')
    );

    const findings = auditCopyAntiSlop([slopPage], 'acme-invoice-flow');
    assert.equal(findings.length, 3);
    assert.ok(findings.every((f) => f.id.startsWith('MKT-SLOP-G19-')));

    // Own project name "Acme" must NOT emit an extra startup cliché finding when isolated
    const projectOnlyPage = makeHtmlPage('src/brand.html', '<h1>Acme Invoice Flow</h1><p>Facturación clara.</p>');
    const brandFindings = auditCopyAntiSlop([projectOnlyPage], 'acme-invoice-flow');
    assert.equal(brandFindings.length, 0);

    // Every emitted finding must satisfy FindingSchema AND PostSubagentHook (no banned words in text fields)
    for (const f of findings) FindingSchema.parse(f);
    const hook = new PostSubagentHook();
    const hookRes = await hook.run('phase-4', {
      elapsedMs: 10,
      maxTimeoutMs: 5000,
      rawOutput: { findings },
      findings,
    });
    assert.equal(hookRes.passed, true, JSON.stringify(hookRes.errors));
  });

  it('flags Landing Anti-AI-Slop CSS, Markup & Spanish copy signals (LS01-LS20)', () => {
    const slopCss = makeCssFile(
      'src/styles/landing.css',
      [
        'body { background-color: #FAF8F5; font-family: "Instrument Serif", serif; }',
        '.dots { background-image: radial-gradient(circle, #ccc 1px, transparent 1px); background-size: 16px 16px; }',
        '.callout { border-left: 4px solid #3b82f6; }',
      ].join('\n')
    );
    const cssOut = auditCssAntiSlop([slopCss]);
    for (const g of ['ls04', 'ls12', 'ls13', 'ls20']) {
      assert.ok(cssOut.summary.gatesTriggered.includes(g), `Expected CSS gate ${g}`);
    }

    const slopPage = makeHtmlPage(
      'src/pages/index.html',
      [
        '<section whileInView="show">',
        '  <span class="rounded-full">Nuevo</span>',
        '  <h1>Construye <em>mejor</em> hoy</h1>',
        '  <p>Gestiona todo sin esfuerzo y transforma tu equipo · Rápido · Seguro</p>',
        '  <button>Empezar →</button>',
        '  <span>✨</span>',
        '</section>',
      ].join('\n')
    );
    const markupOut = auditMarkupAntiSlop([slopPage]);
    for (const g of ['ls01', 'ls02', 'ls05', 'ls06', 'ls15', 'ls19']) {
      assert.ok(markupOut.summary.gatesTriggered.includes(g), `Expected markup gate ${g}`);
    }

    const copyFindings = auditCopyAntiSlop([slopPage], 'clinica-norte');
    assert.ok(copyFindings.some((f) => f.title.includes('buzzwords')), 'Expected Spanish buzzword finding for sin esfuerzo / transforma');
  });
});
