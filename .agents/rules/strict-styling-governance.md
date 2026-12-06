# Strict Styling & Design Governance (Anti-Slop Directive)

**TARGET:** `DesignSystemEnforcer` (Naval Alias: `UX & Comms Officer`), AI agents, subagents, and developers.  
**AUTHORITY:** `DesignSystemEnforcer` & `Human / Product Owner` (`Captain`).  
**STATUS:** PERMANENT & MANDATORY.  
**ENFORCED BY:** `.agents/hooks/post-edit-policy-check.js` and `.agents/hooks/pre-commit-style-guard.js`.

---

## 1. Conditional Prohibition of TailwindCSS and NativeWind
- **Default Forbidden**: Unless `ALLOW_TAILWIND=true` is set in `.agents/.env`, installing or importing `tailwindcss`, `@tailwindcss/*`, or `nativewind` is blocked.
- **Web (`apps/web`, `apps/landing`) & Extensions (`apps/extension`)**: Use **CSS Modules** (`*.module.css`) with standard CSS variables exported from `@repo/ui-tokens`.
- **Mobile (`apps/mobile`)**: Use native **`StyleSheet.create({ ... })`** consuming shared design tokens.

---

## 2. Canonical Color Rule (60-30-10)
All user interfaces must respect visual hierarchy and optical balance:
- **60% Dominant Base**: Light background `#F9FAFB` / Deep Slate Navy `#0F1117`.
- **30% Brand Identity**: Cobalt Navy `#1E3A8A` / Porcelain Blue `#6B90D8`.
- **10% Vital Accent**: Forest Green `#14532D` / Sage Green `#52A379`.

---

## 3. Visual Restraint & Accessibility Standard
- **Avoid Clutter**: No gratuitous neon glow borders, generic purple-cyan gradients, endless breathing animation loops, or busy card mosaics.
- **Micro-interactions**: Subtle spring physics (Apple HIG standard) with tactile press scale between `0.97 - 0.98` and immediate haptic feedback on touch devices.
- **Accessibility**: Full WCAG AAA compliance for high-contrast core paths; WCAG AA minimum across all responsive views.

---

## 4. Anti-AI-Slop Landing & UI Directive (20 Prohibited Signals)
**ENFORCED BY:** `.agents/hooks/pre-commit-style-guard.js` (active on UI/UX projects before every commit, zero exceptions).

To eliminate generic AI-generated aesthetics (**AI Slop** / LLM design bias) and achieve a genuinely editorial, premium interface, the following **20 signals** are strictly prohibited in landing pages, marketing views, and UI components:

1. **Arrows in buttons**: No `→`, `->`, `ArrowRight`, or `ChevronRight` appended inside CTA buttons.
2. **Middle dots between words**: No `·` or `•` decorative separators between words/attributes (e.g., `Fast · Secure · Reliable`).
3. **Uppercase eyebrow labels above headings**: No tiny `uppercase` + wide `letter-spacing` kicker labels stacked above `<h1>`/`<h2>`.
4. **Cream backgrounds**: No generic warm-cream AI canvas (`#FAF8F5`, `#FBF9F5`, `#FDFBF7`, `#F5F2EB`, `#FAF7F2`, `#FFFDF7`); use the canonical 60-30-10 surfaces (`#F9FAFB` / `#0F1117`).
5. **Single italic word in headings**: No mixed roman + single `<em>`/`<i>` italic accent word inside `<h1>` or `<h2>`.
6. **Sparkle icons**: No `Sparkles`, `Wand2`, `✨`, `✦`, `✧`, or magic-wand iconography.
7. **Everything wrapped in cards (card-itis)**: Do not wrap every section or text block in bordered/shadowed `.card` containers.
8. **The phrase «sin esfuerzo» / «effortless»**: Prohibited in UI copy and headings.
9. **Numbered decorative sections**: No oversized `01`, `02`, `03` or `01 /` decorative step prefixes on sections.
10. **Blinking green status dots**: No `animate-pulse` / `animate-ping` green dots next to "Live" / "Available" labels.
11. **Blurred glows behind headings**: No `blur-3xl` / `radial-gradient` glow blobs behind hero titles.
12. **Instrument Serif font**: Do not load or reference `Instrument Serif`.
13. **Colored left accent borders**: No decorative `border-l-4` / `border-left` colored stripes on cards or callouts.
14. **Three icon-cards in a row**: No generic 3-column feature card grid (`grid-cols-3` icon-box + title + short paragraph).
15. **Pills above headings**: No `rounded-full` pill/badge stacked directly above `<h1>`/`<h2>`.
16. **The word «transforma» / «transform»**: Prohibited as generic AI marketing filler.
17. **Invented / placeholder data**: No fabricated metrics (`99.9%`, `10,000+ users`), `Jane Doe`/`John Doe`, `Acme`, or `Lorem ipsum`.
18. **Two-word staccato taglines**: No hollow 2-word AI slogans (`Zero friction.`, `Build faster.`, `Ship smarter.`, `Sin límites.`, `Más rápido.`).
19. **Scroll-reveal sections**: No `whileInView`, `data-aos`, or `IntersectionObserver` opacity-0 reveal animations that hide content until scroll.
20. **Dotted grid backgrounds**: No `radial-gradient(circle, ...)` dot-matrix or polka-dot backgrounds.
