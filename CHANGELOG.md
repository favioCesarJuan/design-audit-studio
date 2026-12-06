# Changelog: product-audit-studio

## [1.1.0] - 2026-12-04

### Added
- **Landing Anti-AI-Slop 20 Signals (`src/engines/anti-slop-audit.engine.ts`)**: Added deterministic CSS, Markup, and Spanish/bilingual Copy gates (`LS01`–`LS20`) covering cream backgrounds, `Instrument Serif`, colored left borders, dotted backgrounds, CTA arrows, middle dots, single italic heading words, sparkle icons, blinking green dots, blurred title glows, pills above `<h1>`, scroll-reveal (`whileInView`/`data-aos`), `«sin esfuerzo»`, `«transforma»`, and two-word staccato taglines.
- **Unit Tests (`tests/unit/anti-slop-audit.test.ts`)**: Added coverage for `LS01`–`LS20` CSS, markup, and Spanish copy detection (23/23 tests passing).
