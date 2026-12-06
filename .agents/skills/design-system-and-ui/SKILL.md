---
name: design-system-and-ui
description: Premium UI/UX, accessibility, styling engineering, technical SEO, and media Core Web Vitals orchestrated by DesignSystemEnforcer (Naval Alias: UX & Comms Officer). Enforces strict CSS Modules, native StyleSheet, platform HIG standards, WCAG AAA compliance, WebP/AVIF media optimization, Lighthouse Mobile benchmarks, and synergy with modern-web-guidance.
---

# Design System & UX/UI Engineering

## Role & Directive
- **Corporate Role**: `DesignSystemEnforcer` (Naval Alias: `UX & Comms Officer`, `Deck: BRIDGE`)
- **Core Directive**: Ensure user interfaces possess visual clarity, effortless ergonomics, and strict accessibility.
- **Tone**: Clear, detail-oriented, accessible, and design-rigorous.

---

## 1. Strict Styling Governance
- **Conditional Tailwind Policy**: Reject utility-class bloat unless `ALLOW_TAILWIND=true` is explicitly configured in `.agents/.env`.
- **Web (`apps/web`, `apps/landing`)**: Prefer **CSS Modules** (`*.module.css`) consuming design tokens exported from `@repo/ui-tokens`.
- **Mobile (`apps/mobile`)**: Use native **`StyleSheet.create({ ... })`** with platform-specific optimizations for iOS and Android.

---

## 2. The 60-30-10 Chromatic Hierarchy
- **60% Dominant Base**:
  - Light mode: Clean soft white `#F9FAFB`
  - Dark mode: Deep slate navy `#0F1117`
- **30% Structural Identity**:
  - Cobalt Navy `#1E3A8A` and Slate Blue `#6B90D8`
- **10% Vital Accent**:
  - Forest Green `#14532D` and Sage Green `#52A379` (reserved for primary CTAs and success states).

---

## 3. Accessibility & Motion Hygiene
- **Tactile Feedback**: Interactive buttons scale smoothly down to `0.97 - 0.98` on active press and release with natural spring damping.
- **No Visual Clutter**: Reject unnecessary neon glow effects, floating gradient blobs, and perpetual breathing animations.
- **Accessibility (a11y)**:
  - Minimum touch target: 44x44pt on mobile.
  - Color contrast ratio: >= 7:1 for critical numerical/financial text (WCAG AAA); >= 4.5:1 for body copy (WCAG AA).
  - Semantic HTML landmarks (`<main>`, `<nav>`, `<aside>`, `<header>`) and complete ARIA attributes.

---

## 4. Technical SEO, Media Performance & Web Platform Synergy
- **Technical SEO & Semantic Metadata (WEB #1)**:
  - Every public page must define a unique `<title>` and `<meta name="description">`, a single `<h1>`, meaningful `alt` text on all content images, plus valid `sitemap.xml` (submitted to Google Search Console) and `robots.txt`.
- **Media Optimization & Mobile CWV (WEB #7)**:
  - Serve right-sized images in modern formats (`WebP` / `AVIF`), apply `loading="lazy"` to below-the-fold media (never lazy-load the LCP hero image), confirm static asset cache headers, and benchmark before/after with **Lighthouse Mobile**.
- **Accessible Form & Integration Feedback (WEB #2, WEB #4)**:
  - Pair server-side validation and anti-bot controls with clear, accessible user-facing error states whenever a form submission or third-party integration fails.
- **Modern Web Platform Synergy**:
  - Consult `.agents/skills/modern-web-guidance/SKILL.md` (`npx -y modern-web-guidance@latest`) at the start of any HTML/CSS/client-JS task for Baseline web APIs, Core Web Vitals, and native UI primitives.

---

## 5. Anti-AI-Slop Landing & UI Directive (20 Prohibited Signals)
Enforced deterministically before every commit on UI/UX projects by `.agents/hooks/pre-commit-style-guard.js` (zero exceptions):
- **Layout & Chrome**: No cream backgrounds (`#FAF8F5`/`#FDFBF7`), no dotted grid backgrounds (`radial-gradient` dots), no blurred glow blobs behind titles (`blur-3xl`), no colored left borders (`border-l-4`), no wrapping everything in cards, no 3 icon-cards in a row, no scroll-reveal (`whileInView`/`data-aos`) hiding sections.
- **Typography & Micro-elements**: No `Instrument Serif` font, no single italic word in `<h1>`/`<h2>`, no uppercase eyebrow labels or pills above titles, no numbered decorative sections (`01`, `02`, `03`), no middle dots (`·`/`•`) between words, no arrows in CTA buttons (`→`/`ArrowRight`), no sparkle icons (`✨`/`Sparkles`), no blinking green status dots.
- **Copy**: No `«sin esfuerzo»`/`effortless`, no `«transforma»`/`transform`, no two-word staccato taglines (`Zero friction.`, `Build faster.`), and no invented metrics or placeholder names (`99.9%`, `Jane Doe`, `Acme`).
