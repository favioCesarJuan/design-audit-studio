import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { BriefLocale, DesignBrief } from '../contracts/design-brief.schema.js';
import type { DtcgTokens } from '../contracts/design-tokens.schema.js';
import type { DesignVariant, SectionSpec } from '../contracts/design-variants.schema.js';

interface LocaleStrings {
  navArchitecture: string;
  navInvariants: string;
  navContact: string;
  openMenuLabel: string;
  closeMenuLabel: string;
  mobileNavLabel: string;
  mainNavLabel: string;
  heroCta: string;
  heroSecondary: string;
  audienceTitle: string;
  architectureTitle: string;
  tokensTitle: string;
  tokensBody: string;
  metricTitle: string;
  invariantsTitle: string;
  invariantTag: string;
  contactTitle: string;
  contactSubtitle: string;
  fieldName: string;
  fieldEmail: string;
  fieldMessage: string;
  submitLabel: string;
  errPrefix: string;
  errName: string;
  errEmail: string;
  okMessage: string;
}

const LOCALE_COPY: Record<BriefLocale, LocaleStrings> = {
  es: {
    navArchitecture: 'Arquitectura',
    navInvariants: 'Invariantes',
    navContact: 'Contacto',
    openMenuLabel: 'Abrir menú de navegación',
    closeMenuLabel: 'Cerrar menú de navegación',
    mobileNavLabel: 'Navegación móvil',
    mainNavLabel: 'Navegación principal',
    heroCta: 'Explorar arquitectura',
    heroSecondary: 'Solicitar contacto',
    audienceTitle: 'Audiencia objetivo',
    architectureTitle: 'Estructura modular del sistema',
    tokensTitle: 'Sistema de tokens y contraste',
    tokensBody: 'Paleta perceptual OKLCH calibrada con WCAG AA y APCA para lectura prolongada sin fatiga visual.',
    metricTitle: 'Certificación técnica',
    invariantsTitle: 'Invariantes preservados',
    invariantTag: 'Invariante',
    contactTitle: 'Contacto directo',
    contactSubtitle: 'Envía una consulta o registra tu interés en el sistema.',
    fieldName: 'Nombre',
    fieldEmail: 'Correo electrónico',
    fieldMessage: 'Mensaje (opcional)',
    submitLabel: 'Enviar solicitud',
    errPrefix: 'Revisa los siguientes campos:',
    errName: 'un nombre válido',
    errEmail: 'un correo electrónico válido',
    okMessage: 'Solicitud registrada correctamente. Responderemos a la brevedad.',
  },
  en: {
    navArchitecture: 'Architecture',
    navInvariants: 'Invariants',
    navContact: 'Contact',
    openMenuLabel: 'Open navigation menu',
    closeMenuLabel: 'Close navigation menu',
    mobileNavLabel: 'Mobile navigation',
    mainNavLabel: 'Main navigation',
    heroCta: 'Explore architecture',
    heroSecondary: 'Request contact',
    audienceTitle: 'Target audience',
    architectureTitle: 'Modular system architecture',
    tokensTitle: 'Token & contrast system',
    tokensBody: 'Perceptual OKLCH palette calibrated to WCAG AA and APCA standards for effortless reading.',
    metricTitle: 'Technical verification',
    invariantsTitle: 'Preserved invariants',
    invariantTag: 'Invariant',
    contactTitle: 'Direct contact',
    contactSubtitle: 'Send a note or register your interest in this system.',
    fieldName: 'Full name',
    fieldEmail: 'Email address',
    fieldMessage: 'Message (optional)',
    submitLabel: 'Submit request',
    errPrefix: 'Please verify:',
    errName: 'a valid name',
    errEmail: 'a valid email address',
    okMessage: 'Request recorded cleanly. We will reply shortly.',
  },
  it: {
    navArchitecture: 'Architettura',
    navInvariants: 'Principi',
    navContact: 'Contatti',
    openMenuLabel: 'Apri menu di navigazione',
    closeMenuLabel: 'Chiudi menu di navigazione',
    mobileNavLabel: 'Menu mobile',
    mainNavLabel: 'Navigazione principale',
    heroCta: 'Esplora il metodo',
    heroSecondary: 'Richiedi contatto',
    audienceTitle: 'Pubblico di riferimento',
    architectureTitle: 'Struttura modulare del sistema',
    tokensTitle: 'Sistema cromatico e contrasto',
    tokensBody: 'Tavolozza percettiva OKLCH verificata secondo gli standard WCAG AA e APCA per la massima leggibilità.',
    metricTitle: 'Verifica tecnica',
    invariantsTitle: 'Principi progettuali',
    invariantTag: 'Principio',
    contactTitle: 'Contatto riservato',
    contactSubtitle: 'Compila il modulo per ricevere informazioni dettagliate.',
    fieldName: 'Nome e cognome',
    fieldEmail: 'Indirizzo e-mail',
    fieldMessage: 'Messaggio (facoltativo)',
    submitLabel: 'Invia richiesta',
    errPrefix: 'Verifica i seguenti campi:',
    errName: 'un nome valido',
    errEmail: 'un indirizzo e-mail valido',
    okMessage: 'Richiesta registrata correttamente. Risponderemo entro 48 ore.',
  },
  fr: {
    navArchitecture: 'Architecture',
    navInvariants: 'Principes',
    navContact: 'Contact',
    openMenuLabel: 'Ouvrir le menu',
    closeMenuLabel: 'Fermer le menu',
    mobileNavLabel: 'Navigation mobile',
    mainNavLabel: 'Navigation principale',
    heroCta: 'Explorer le système',
    heroSecondary: 'Demander un contact',
    audienceTitle: 'Public cible',
    architectureTitle: 'Architecture modulaire',
    tokensTitle: 'Système de jetons et contraste',
    tokensBody: 'Palette OKLCH calibrée WCAG AA et APCA pour une lecture sereine et durable.',
    metricTitle: 'Validation technique',
    invariantsTitle: 'Invariants préservés',
    invariantTag: 'Invariant',
    contactTitle: 'Contact direct',
    contactSubtitle: 'Transmettez votre demande via ce formulaire accessible.',
    fieldName: 'Nom complet',
    fieldEmail: 'Adresse e-mail',
    fieldMessage: 'Message (facultatif)',
    submitLabel: 'Envoyer la demande',
    errPrefix: 'Veuillez vérifier :',
    errName: 'un nom valide',
    errEmail: 'une adresse e-mail valide',
    okMessage: 'Demande enregistrée avec succès.',
  },
  pt: {
    navArchitecture: 'Arquitetura',
    navInvariants: 'Invariantes',
    navContact: 'Contato',
    openMenuLabel: 'Abrir menu',
    closeMenuLabel: 'Fechar menu',
    mobileNavLabel: 'Navegação móvel',
    mainNavLabel: 'Navegação principal',
    heroCta: 'Explorar arquitetura',
    heroSecondary: 'Solicitar contato',
    audienceTitle: 'Público-alvo',
    architectureTitle: 'Estrutura modular do sistema',
    tokensTitle: 'Sistema de tokens e contraste',
    tokensBody: 'Paleta perceptual OKLCH calibrada em WCAG AA e APCA para leitura confortável.',
    metricTitle: 'Certificação técnica',
    invariantsTitle: 'Invariantes preservados',
    invariantTag: 'Invariante',
    contactTitle: 'Contato direto',
    contactSubtitle: 'Envie sua mensagem pelo formulário acessível abaixo.',
    fieldName: 'Nome completo',
    fieldEmail: 'E-mail',
    fieldMessage: 'Mensagem (opcional)',
    submitLabel: 'Enviar solicitação',
    errPrefix: 'Verifique os campos:',
    errName: 'um nome válido',
    errEmail: 'um e-mail válido',
    okMessage: 'Solicitação registrada com sucesso.',
  },
  de: {
    navArchitecture: 'Architektur',
    navInvariants: 'Prinzipien',
    navContact: 'Kontakt',
    openMenuLabel: 'Menü öffnen',
    closeMenuLabel: 'Menü schließen',
    mobileNavLabel: 'Mobile Navigation',
    mainNavLabel: 'Hauptnavigation',
    heroCta: 'Architektur ansehen',
    heroSecondary: 'Kontakt anfragen',
    audienceTitle: 'Zielgruppe',
    architectureTitle: 'Modulare Systemstruktur',
    tokensTitle: 'Farbsystem und Kontrast',
    tokensBody: 'Wahrnehmungsorientierte OKLCH-Palette mit WCAG AA und APCA Kontrastprüfung.',
    metricTitle: 'Technische Prüfung',
    invariantsTitle: 'Entwurfsprinzipien',
    invariantTag: 'Prinzip',
    contactTitle: 'Direkter Kontakt',
    contactSubtitle: 'Senden Sie Ihre Anfrage über das barrierefreie Formular.',
    fieldName: 'Name',
    fieldEmail: 'E-Mail-Adresse',
    fieldMessage: 'Nachricht (optional)',
    submitLabel: 'Anfrage senden',
    errPrefix: 'Bitte prüfen Sie:',
    errName: 'einen gültigen Namen',
    errEmail: 'eine gültige E-Mail-Adresse',
    okMessage: 'Ihre Anfrage wurde erfolgreich erfasst.',
  },
};

function escapeHtml(raw: string): string {
  return raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function buildFaviconSvg(variantId: 'a' | 'b' | 'c', tokens: DtcgTokens, projectName: string): string {
  const isDark = variantId === 'c' || variantId === 'b';
  const bg = String(
    isDark ? tokens.color.dark['bg']?.$value ?? '#141815' : tokens.color.light['bg']?.$value ?? '#F4F2ED'
  );
  const fg = String(
    isDark ? tokens.color.dark['brand']?.$value ?? '#C9B182' : tokens.color.light['brand']?.$value ?? '#1E3A8A'
  );
  const line = String(
    isDark ? tokens.color.dark['textPrimary']?.$value ?? '#F8FAFC' : tokens.color.light['textPrimary']?.$value ?? '#0F1117'
  );

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" fill="none" role="img" aria-label="${escapeHtml(projectName)} favicon">
  <rect width="64" height="64" rx="14" fill="${bg}" />
  <path d="M16 46L32 16L48 46H16Z" stroke="${fg}" stroke-width="3.2" stroke-linejoin="round" />
  <line x1="12" y1="52" x2="52" y2="52" stroke="${line}" stroke-width="2.4" stroke-linecap="round" />
</svg>
`;
}

function buildStudioMotionJs(copy: LocaleStrings, enableScrollMotion: boolean): string {
  return `(() => {
  'use strict';
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scrollEnabled = ${enableScrollMotion ? 'true' : 'false'} && !reduced;

  const progress = document.querySelector('[data-scroll-progress]');
  const heroMedia = document.querySelector('[data-hero-media]');
  const heroContent = document.querySelector('[data-hero-content]');
  const parallaxNodes = Array.from(document.querySelectorAll('[data-parallax]'));
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

  let targetY = window.scrollY || 0;
  let currentY = targetY;
  let rafId = 0;

  function renderFrame() {
    const vh = window.innerHeight || 900;
    const maxScroll = Math.max(document.documentElement.scrollHeight - vh, 1);
    if (scrollEnabled && progress) {
      progress.style.transform = 'scaleX(' + clamp(currentY / maxScroll, 0, 1).toFixed(4) + ')';
    }
    if (scrollEnabled && heroMedia) {
      const p = clamp(currentY / Math.max(vh, 420), 0, 1);
      heroMedia.style.transform = 'translate3d(0,' + (p * 48).toFixed(2) + 'px,0) scale(' + (1.03 + p * 0.08).toFixed(4) + ')';
    }
    if (scrollEnabled && heroContent) {
      const p = clamp(currentY / Math.max(vh, 420), 0, 1);
      heroContent.style.transform = 'translate3d(0,' + (-p * 36).toFixed(2) + 'px,0)';
    }
    if (scrollEnabled) {
      for (const el of parallaxNodes) {
        const speed = parseFloat(el.getAttribute('data-parallax') || '0.12');
        const rect = el.getBoundingClientRect();
        const norm = clamp((rect.top + rect.height * 0.5 - vh * 0.5) / vh, -1, 1);
        el.style.transform = 'translate3d(0,' + (norm * speed * 120).toFixed(2) + 'px,0)';
      }
    }
  }

  function tick() {
    const diff = targetY - currentY;
    if (Math.abs(diff) < 0.1 || !scrollEnabled) {
      currentY = targetY;
      renderFrame();
      rafId = 0;
      return;
    }
    currentY += diff * 0.16;
    renderFrame();
    rafId = window.requestAnimationFrame(tick);
  }

  window.addEventListener('scroll', () => {
    targetY = window.scrollY || 0;
    if (!rafId) rafId = window.requestAnimationFrame(tick);
  }, { passive: true });
  renderFrame();

  const toggle = document.querySelector('[data-nav-toggle]');
  const drawer = document.querySelector('[data-nav-drawer]');
  const header = document.querySelector('[data-site-header]');
  if (toggle && drawer) {
    const close = (restore) => {
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', ${JSON.stringify(copy.openMenuLabel)});
      drawer.setAttribute('hidden', '');
      if (header) header.setAttribute('data-menu-open', 'false');
      if (restore) toggle.focus();
    };
    toggle.addEventListener('click', () => {
      const open = toggle.getAttribute('aria-expanded') === 'true';
      if (open) close(false);
      else {
        toggle.setAttribute('aria-expanded', 'true');
        toggle.setAttribute('aria-label', ${JSON.stringify(copy.closeMenuLabel)});
        drawer.removeAttribute('hidden');
        if (header) header.setAttribute('data-menu-open', 'true');
      }
    });
    drawer.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => close(false)));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') close(true);
    });
    window.addEventListener('resize', () => {
      if (window.getComputedStyle(toggle).display === 'none' && toggle.getAttribute('aria-expanded') === 'true') {
        close(false);
      }
    }, { passive: true });
  }

  document.querySelectorAll('[data-studio-form]').forEach((form) => {
    const status = form.querySelector('[data-form-status]');
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (!status) return;
      const hp = form.querySelector('input[name="website"]');
      if (hp && hp.value.trim() !== '') {
        status.className = 'form-status is-success';
        status.textContent = ${JSON.stringify(copy.okMessage)};
        return;
      }
      const name = (form.querySelector('input[name="name"]')?.value || '').trim();
      const email = (form.querySelector('input[name="email"]')?.value || '').trim();
      const missing = [];
      if (name.length < 2) missing.push(${JSON.stringify(copy.errName)});
      if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(email)) missing.push(${JSON.stringify(copy.errEmail)});
      if (missing.length > 0) {
        status.className = 'form-status is-error';
        status.textContent = ${JSON.stringify(copy.errPrefix)} + ' ' + missing.join(', ');
        return;
      }
      status.className = 'form-status is-success';
      status.textContent = ${JSON.stringify(copy.okMessage)};
      form.reset();
    });
  });
})();
`;
}

function buildVariantSections(variantId: 'a' | 'b' | 'c'): SectionSpec[] {
  if (variantId === 'a') {
    return [
      { id: 'header', kind: 'header', title: 'Navegación editorial', layoutNotes: 'Barra fija responsive 1px hairline' },
      { id: 'hero', kind: 'hero', title: 'Apertura editorial asimétrica', layoutNotes: 'Grid 7/5 con animación GPU en scroll' },
      { id: 'showcase', kind: 'showcase', pattern21st: 'hover-expand-gallery', title: 'Galería modular con parallax', layoutNotes: 'Rieles verticales 1px sin card-itis' },
      { id: 'timeline', kind: 'timeline', pattern21st: 'timeline-rail', title: 'Invariantes tipográficos', layoutNotes: 'Jerarquía vertical sin scroll-reveal oculto' },
      { id: 'contact', kind: 'cta', title: 'Formulario accesible', layoutNotes: 'Validación cliente + aria-live' },
      { id: 'footer', kind: 'footer', title: 'Pie arquitectónico', layoutNotes: 'Estructura limpia multienlace' },
    ];
  }
  if (variantId === 'b') {
    return [
      { id: 'header', kind: 'header', pattern21st: 'command-menu', title: 'Barra racionalista responsive', layoutNotes: 'Navegación y drawer accesible' },
      { id: 'hero', kind: 'hero', title: 'Split 45/55 Sistema Modular', layoutNotes: 'Superficie técnica + métricas tabulares' },
      { id: 'features', kind: 'features', pattern21st: 'bento-monochrome', title: 'Retícula Bento 12 cols', layoutNotes: 'Divisiones 1px gap sin card-itis' },
      { id: 'data-proof', kind: 'data-proof', pattern21st: 'data-grid-table', title: 'Tabla verificable', layoutNotes: 'Cifras tabular-nums' },
      { id: 'contact', kind: 'cta', title: 'Formulario técnico', layoutNotes: 'Campos con foco instantáneo' },
      { id: 'footer', kind: 'footer', title: 'Pie técnico', layoutNotes: 'Enlaces directos' },
    ];
  }
  return [
    { id: 'header', kind: 'header', title: 'Cabecera nocturna', layoutNotes: 'Alto contraste OKLCH + drawer móvil' },
    { id: 'hero', kind: 'hero', title: 'Hero santuario nocturno', layoutNotes: 'Escala tipográfica centrada y zoom inverso' },
    { id: 'showcase', kind: 'showcase', pattern21st: 'hover-image-list', title: 'Lista editorial de recorridos', layoutNotes: 'Filas amplias separadas por 1px' },
    { id: 'contact', kind: 'cta', title: 'Lista prioritaria / contacto', layoutNotes: 'Botón sólido sin flechas decorativas' },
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

  const darkBg = String(tokens.color.dark['bg']?.$value ?? '#141815');
  const darkSurface = String(tokens.color.dark['surface']?.$value ?? '#1D231F');
  const darkText = String(tokens.color.dark['textPrimary']?.$value ?? '#F8FAFC');
  const darkMuted = String(tokens.color.dark['textSecondary']?.$value ?? '#CBD5E1');
  const darkBorder = String(tokens.color.dark['border']?.$value ?? '#2F3731');
  const darkBrand = String(tokens.color.dark['brand']?.$value ?? '#60A5FA');
  const darkOnBrand = String(tokens.color.dark['onBrand']?.$value ?? '#0F1117');

  const displayFont = String(tokens.typography.display?.$value ?? 'Plus Jakarta Sans, system-ui, sans-serif');
  const sansFont = String(tokens.typography.sans?.$value ?? 'DM Sans, system-ui, sans-serif');
  const isDarkPrimary = variantId === 'c';
  const heroCentered = variantId === 'c';

  return `/* Variant ${variantId.toUpperCase()} — Anti-AI-Slop Calibrated Stylesheet */
:root {
  --v-bg: ${isDarkPrimary ? darkBg : lightBg};
  --v-surface: ${isDarkPrimary ? darkSurface : lightSurface};
  --v-text: ${isDarkPrimary ? darkText : lightText};
  --v-muted: ${isDarkPrimary ? darkMuted : lightMuted};
  --v-border: ${isDarkPrimary ? darkBorder : lightBorder};
  --v-brand: ${isDarkPrimary ? darkBrand : lightBrand};
  --v-on-brand: ${isDarkPrimary ? darkOnBrand : lightOnBrand};
  --v-err-bg: ${isDarkPrimary ? '#361C1C' : '#FAEAEA'};
  --v-err-ink: ${isDarkPrimary ? '#F8D4D4' : '#7F1D1D'};
  --v-ok-bg: ${isDarkPrimary ? '#1D3324' : '#E4EDE4'};
  --v-ok-ink: ${isDarkPrimary ? '#D4EDD9' : '#1E462A'};
  --v-font-display: ${displayFont}, system-ui, -apple-system, sans-serif;
  --v-font-sans: ${sansFont}, system-ui, -apple-system, sans-serif;
}
[data-theme="dark"] {
  --v-bg: ${darkBg};
  --v-surface: ${darkSurface};
  --v-text: ${darkText};
  --v-muted: ${darkMuted};
  --v-border: ${darkBorder};
  --v-brand: ${darkBrand};
  --v-on-brand: ${darkOnBrand};
  --v-err-bg: #361C1C;
  --v-err-ink: #F8D4D4;
  --v-ok-bg: #1D3324;
  --v-ok-ink: #D4EDD9;
}
[data-theme="light"] {
  --v-bg: ${lightBg};
  --v-surface: ${lightSurface};
  --v-text: ${lightText};
  --v-muted: ${lightMuted};
  --v-border: ${lightBorder};
  --v-brand: ${lightBrand};
  --v-on-brand: ${lightOnBrand};
  --v-err-bg: #FAEAEA;
  --v-err-ink: #7F1D1D;
  --v-ok-bg: #E4EDE4;
  --v-ok-ink: #1E462A;
}
*, *::before, *::after { box-sizing: border-box; }
html { scroll-behavior: smooth; overflow-x: clip; }
body {
  margin: 0;
  background-color: var(--v-bg);
  color: var(--v-text);
  font-family: var(--v-font-sans);
  line-height: 1.6;
  overflow-x: clip;
}
:focus-visible {
  outline: 2px solid var(--v-brand);
  outline-offset: 2px;
}
.tabular-nums { font-variant-numeric: tabular-nums; }
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
.wrap { width: min(1220px, 100% - 2.5rem); margin-inline: auto; }
.site-header {
  position: sticky;
  top: 0;
  z-index: 40;
  border-bottom: 1px solid var(--v-border);
  background-color: var(--v-surface);
  padding-block: 0.9rem;
}
.header-bar { display: flex; justify-content: space-between; align-items: center; gap: 1rem; }
.brand-link {
  display: inline-flex;
  align-items: center;
  gap: 0.65rem;
  font-family: var(--v-font-display);
  font-weight: 600;
  letter-spacing: 0.06em;
  color: var(--v-text);
  text-decoration: none;
}
.nav-row { display: flex; gap: 1.5rem; align-items: center; }
.nav-row a { color: var(--v-muted); text-decoration: none; font-size: 0.92rem; font-weight: 500; }
.nav-row a:hover { color: var(--v-text); }
.header-actions { display: flex; align-items: center; gap: 0.75rem; }
.nav-toggle {
  display: none;
  min-width: 44px;
  min-height: 44px;
  padding: 0;
  border: 1px solid var(--v-border);
  background-color: transparent;
  color: var(--v-text);
  cursor: pointer;
}
.nav-toggle .icon-close { display: none; }
.nav-toggle[aria-expanded="true"] .icon-menu { display: none; }
.nav-toggle[aria-expanded="true"] .icon-close { display: block; }
.mobile-drawer { display: none; }
.mobile-drawer:not([hidden]) {
  display: block;
  margin-top: 0.75rem;
  padding: 1rem 1.25rem 1.4rem;
  border-top: 1px solid var(--v-border);
  background-color: var(--v-surface);
}
.mobile-drawer-links { display: flex; flex-direction: column; }
.mobile-drawer-links a {
  display: flex;
  align-items: center;
  min-height: 44px;
  color: var(--v-text);
  text-decoration: none;
  border-bottom: 1px solid var(--v-border);
}
.scroll-progress-bar {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2px;
  background-color: var(--v-brand);
  transform-origin: left center;
  transform: scaleX(0);
  pointer-events: none;
}
.hero-section {
  padding-block: clamp(3.5rem, 7vw, 6.5rem);
  border-bottom: 1px solid var(--v-border);
  min-height: 78vh;
  display: flex;
  align-items: center;
}
.hero-grid {
  display: grid;
  grid-template-columns: ${heroCentered ? 'minmax(0, 1fr)' : 'minmax(0, 1.3fr) minmax(0, 0.8fr)'};
  gap: 2.25rem;
  align-items: center;
  text-align: ${heroCentered ? 'center' : 'left'};
}
.hero-section h1 {
  margin: 0 0 1rem;
  font-family: var(--v-font-display);
  font-size: clamp(2.1rem, 4.4vw, 3.4rem);
  line-height: 1.08;
  letter-spacing: -0.02em;
}
.hero-section p {
  margin: 0 ${heroCentered ? 'auto' : '0'} 1.65rem;
  color: var(--v-muted);
  max-width: 58ch;
}
.hero-cta-group {
  display: flex;
  flex-wrap: wrap;
  gap: 0.85rem;
  justify-content: ${heroCentered ? 'center' : 'flex-start'};
}
.btn-primary, .btn-outline {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 0.65rem 1.35rem;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  border: 1px solid var(--v-brand);
  transition-property: transform, opacity, background-color, color;
  transition-duration: 180ms;
  transition-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
}
.btn-primary {
  background-color: var(--v-brand);
  color: var(--v-on-brand);
}
.btn-outline {
  background-color: transparent;
  color: var(--v-text);
  border-color: var(--v-border);
}
.btn-primary:active, .btn-outline:active { transform: scale(0.98); }
.section-block { padding-block: 4rem; border-bottom: 1px solid var(--v-border); scroll-margin-top: 80px; }
.section-block h2 { font-family: var(--v-font-display); margin-top: 0; }
.bento-grid {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 1px;
  background-color: var(--v-border);
  border: 1px solid var(--v-border);
}
.bento-cell { background-color: var(--v-surface); padding: 1.75rem; }
.span-7 { grid-column: span 7; }
.span-5 { grid-column: span 5; }
.list-row { display: flex; justify-content: space-between; padding: 1.1rem 0; border-bottom: 1px solid var(--v-border); gap: 1rem; }
.studio-form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
  background-color: var(--v-surface);
  border: 1px solid var(--v-border);
  padding: 1.75rem;
}
.form-field { display: flex; flex-direction: column; gap: 0.4rem; }
.form-field.is-full { grid-column: 1 / -1; }
.form-field input, .form-field textarea {
  width: 100%;
  min-height: 44px;
  padding: 0.55rem 0.75rem;
  border: 1px solid var(--v-border);
  background-color: var(--v-bg);
  color: var(--v-text);
  font-family: var(--v-font-sans);
}
.form-status { grid-column: 1 / -1; font-size: 0.92rem; }
.form-status.is-error { padding: 0.75rem 1rem; background-color: var(--v-err-bg); color: var(--v-err-ink); }
.form-status.is-success { padding: 0.75rem 1rem; background-color: var(--v-ok-bg); color: var(--v-ok-ink); }
.site-footer { padding-block: 2.5rem; color: var(--v-muted); font-size: 0.88rem; }
@media (max-width: 900px) {
  .nav-row { display: none; }
  .nav-toggle { display: inline-flex; align-items: center; justify-content: center; }
  .hero-grid, .studio-form { grid-template-columns: minmax(0, 1fr); }
  .span-7, .span-5 { grid-column: span 12; }
}
@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior: auto; }
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
`;
}

function buildVariantHtml(variantId: 'a' | 'b' | 'c', label: string, brief: DesignBrief, copy: LocaleStrings): string {
  const safeName = escapeHtml(brief.projectName);
  const safeSummary = escapeHtml(brief.summary);
  const safeAudience = escapeHtml(brief.targetAudience);
  const lang = brief.locale ?? 'es';
  const invariantsHtml = brief.designInvariants
    .map((inv) => `<div class="list-row"><span>${escapeHtml(inv)}</span><span class="tabular-nums">${escapeHtml(copy.invariantTag)}</span></div>`)
    .join('');

  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${safeName} - ${escapeHtml(label)}</title>
  <link rel="icon" type="image/svg+xml" href="./favicon.svg">
  <link rel="stylesheet" href="styles.css">
</head>
<body>
  <header class="site-header" data-site-header data-menu-open="false">
    <div class="wrap header-bar">
      <a href="#top" class="brand-link">
        <svg width="24" height="24" viewBox="0 0 64 64" fill="none" role="img" aria-label="${safeName} mark">
          <path d="M16 46L32 16L48 46H16Z" stroke="currentColor" stroke-width="4" stroke-linejoin="round" />
        </svg>
        <span>${safeName}</span>
      </a>
      <nav class="nav-row" aria-label="${escapeHtml(copy.mainNavLabel)}">
        <a href="#arquitectura">${escapeHtml(copy.navArchitecture)}</a>
        <a href="#invariantes">${escapeHtml(copy.navInvariants)}</a>
        <a href="#contacto">${escapeHtml(copy.navContact)}</a>
      </nav>
      <div class="header-actions">
        <a href="#contacto" class="btn-primary">${escapeHtml(copy.heroSecondary)}</a>
        <button type="button" class="nav-toggle" data-nav-toggle aria-expanded="false" aria-controls="mobile-nav" aria-label="${escapeHtml(copy.openMenuLabel)}">
          <svg class="icon-menu" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <line x1="3" y1="7" x2="21" y2="7" stroke="currentColor" stroke-width="1.8" />
            <line x1="3" y1="12" x2="21" y2="12" stroke="currentColor" stroke-width="1.8" />
            <line x1="3" y1="17" x2="21" y2="17" stroke="currentColor" stroke-width="1.8" />
          </svg>
          <svg class="icon-close" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <line x1="5" y1="5" x2="19" y2="19" stroke="currentColor" stroke-width="1.8" />
            <line x1="19" y1="5" x2="5" y2="19" stroke="currentColor" stroke-width="1.8" />
          </svg>
        </button>
      </div>
    </div>
    <nav id="mobile-nav" class="mobile-drawer" data-nav-drawer aria-label="${escapeHtml(copy.mobileNavLabel)}" hidden>
      <div class="mobile-drawer-links">
        <a href="#arquitectura">${escapeHtml(copy.navArchitecture)}</a>
        <a href="#invariantes">${escapeHtml(copy.navInvariants)}</a>
        <a href="#contacto">${escapeHtml(copy.navContact)}</a>
      </div>
    </nav>
    <div class="scroll-progress-bar" data-scroll-progress aria-hidden="true"></div>
  </header>
  <main id="top">
    <section class="hero-section" data-hero-stage>
      <div class="wrap hero-grid">
        <div data-hero-content>
          <h1>${safeName}: ${escapeHtml(label)}</h1>
          <p>${safeSummary}</p>
          <div class="hero-cta-group">
            <a href="#arquitectura" class="btn-primary">${escapeHtml(copy.heroCta)}</a>
            <a href="#contacto" class="btn-outline">${escapeHtml(copy.heroSecondary)}</a>
          </div>
        </div>
        <div class="bento-cell" data-hero-media style="border:1px solid var(--v-border)">
          <strong>${escapeHtml(copy.audienceTitle)}</strong>
          <p style="margin-bottom:0">${safeAudience}</p>
        </div>
      </div>
    </section>
    <section class="section-block" id="arquitectura">
      <div class="wrap">
        <h2>${escapeHtml(copy.architectureTitle)}</h2>
        <div class="bento-grid">
          <article class="bento-cell span-7" data-parallax="0.08">
            <h3>${escapeHtml(copy.tokensTitle)}</h3>
            <p>${escapeHtml(copy.tokensBody)}</p>
          </article>
          <article class="bento-cell span-5" data-parallax="-0.08">
            <h3>${escapeHtml(copy.metricTitle)}</h3>
            <p class="tabular-nums">${variantId.toUpperCase()} / OKLCH + APCA + WCAG AA</p>
          </article>
        </div>
      </div>
    </section>
    <section class="section-block" id="invariantes">
      <div class="wrap">
        <h2>${escapeHtml(copy.invariantsTitle)}</h2>
        ${invariantsHtml}
      </div>
    </section>
    <section class="section-block" id="contacto">
      <div class="wrap">
        <h2>${escapeHtml(copy.contactTitle)}</h2>
        <p style="color:var(--v-muted);margin-bottom:1.5rem">${escapeHtml(copy.contactSubtitle)}</p>
        <form class="studio-form" data-studio-form novalidate>
          <div class="form-field">
            <label for="${variantId}-name">${escapeHtml(copy.fieldName)}</label>
            <input id="${variantId}-name" name="name" type="text" required>
          </div>
          <div class="form-field">
            <label for="${variantId}-email">${escapeHtml(copy.fieldEmail)}</label>
            <input id="${variantId}-email" name="email" type="email" required>
          </div>
          <div class="form-field is-full">
            <label for="${variantId}-msg">${escapeHtml(copy.fieldMessage)}</label>
            <textarea id="${variantId}-msg" name="message" rows="3"></textarea>
          </div>
          <div class="sr-only" aria-hidden="true">
            <input name="website" type="text" tabindex="-1" autocomplete="off">
          </div>
          <div class="form-field is-full">
            <button type="submit" class="btn-primary">${escapeHtml(copy.submitLabel)}</button>
          </div>
          <div class="form-status" data-form-status role="status" aria-live="polite"></div>
        </form>
      </div>
    </section>
  </main>
  <footer class="site-footer">
    <div class="wrap">
      <span>${safeName}</span>
    </div>
  </footer>
  <script src="../../assets/studio-motion.js" defer></script>
</body>
</html>
`;
}

export async function runSectionComposerEngine(
  outDir: string,
  brief: DesignBrief,
  tokens: DtcgTokens
): Promise<DesignVariant[]> {
  const locale: BriefLocale = brief.locale ?? 'es';
  const copy = LOCALE_COPY[locale] ?? LOCALE_COPY.es;
  const enableScrollMotion = brief.enableScrollMotion ?? true;

  const assetsDir = path.join(outDir, 'assets');
  await mkdir(assetsDir, { recursive: true });
  await writeFile(path.join(assetsDir, 'studio-motion.js'), buildStudioMotionJs(copy, enableScrollMotion), 'utf-8');

  const specs: Array<{ id: 'a' | 'b' | 'c'; label: string; direction: string }> = [
    { id: 'a', label: 'Dirección Editorial Arquitectónica', direction: 'Superficies limpias, divisiones 1px y jerarquía tipográfica amplia.' },
    { id: 'b', label: 'Dirección Sistema Modular Bento', direction: 'Retícula 12 columnas con gap 1px y menú responsive.' },
    { id: 'c', label: 'Dirección Santuario Nocturno', direction: 'Superficie oscura en tono OKLCH de marca y titular centrado.' },
  ];

  const variants: DesignVariant[] = [];

  for (const sp of specs) {
    const vDir = path.join(outDir, 'variants', sp.id);
    await mkdir(vDir, { recursive: true });

    const entryHtmlPath = path.join(vDir, 'index.html');
    const stylesheetPath = path.join(vDir, 'styles.css');
    const faviconPath = path.join(vDir, 'favicon.svg');
    const htmlContent = buildVariantHtml(sp.id, sp.label, brief, copy);
    const cssContent = buildVariantCss(sp.id, tokens);
    const faviconContent = buildFaviconSvg(sp.id, tokens, brief.projectName);

    await writeFile(entryHtmlPath, htmlContent, 'utf-8');
    await writeFile(stylesheetPath, cssContent, 'utf-8');
    await writeFile(faviconPath, faviconContent, 'utf-8');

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
        `import './styles.css';\nexport function Page() {\n  return <main className="wrap"><h1>${escapeHtml(brief.projectName)}</h1><p>${escapeHtml(brief.summary)}</p></main>;\n}\n`,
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
