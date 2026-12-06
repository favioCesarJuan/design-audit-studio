---
name: design-studio-orchestrator
description: Orquesta el flujo completo de diseño profesional Anti-AI-Slop (brief, OKLCH/APCA, luz/sombras, logos, iconos, variantes A/B/C, Stitch, Penpot, Figma, 21st.dev y Workbench local).
---

# Design Studio Orchestrator

## Flujo de Trabajo (7 Etapas Deterministas)
1. **Entrevista (`pas brief`):** Capturar dominio, ICP, personalidad, referencias y `designInvariants` antes de diseñar.
2. **Inspiración Real:** Consultar `21st` MCP / `Mobbin` MCP / `StitchMCP` y pasar todo snippet por `sanitize21stSnippet()`.
3. **Fundación Visual (`pas brand`):** Generar tokens W3C DTCG en OKLCH verificados con APCA (`|Lc| >= 60/75`) + WCAG AA, sombras multicapa, `DESIGN.md`, 3 logos vectoriales y set de iconos `24x24`.
4. **Composición A/B/C (`pas design`):** Construir 3 variantes diferenciadas en HTML/CSS Modules, Astro y React/Next.js + exportar scripts Penpot, `DESIGN.md` para Stitch y variables/Code Connect para Figma.
5. **QA y Hooks Fail-Closed:** Ejecutar los 6 hooks (`brief-gate`, `color-apca-wcag-gate`, `lighting-motion-budget`, `svg-asset-integrity`, `anti-slop-design-gate`, `responsive-media-gate`).
6. **Revisión Visual:** Servir el Workbench local con `pas workbench --run-dir <dir> --serve`.
