# Reglas de Enrutamiento de Modelos y Seguridad — Product Audit Studio (Antigravity)

## 1. Enrutamiento Argon vs. Hydrogen (`config/models.config.json`)
- **Argon (`Medium`/`High`):**
  - `domain-specialist` (`Phase 0`): Comprensión de modelo de negocio, ICP y Jobs-to-be-Done.
  - `ux-ui-art-director` & `design-polish-themer` (`Phase 3`): Dirección de arte, referencias de inspiración, crítica de arquitectura de información y síntesis de sistema de diseño.
  - `marketing-strategist` (`Phase 4`): Propuesta de valor, jerarquía persuasiva, microcopy de CTAs y SEO.
  - `orchestrator` (`Phase 5` y `Phase 6`): Consenso interdisciplinario, arbitraje de conflictos y redacción del Informe Detallado y Plan de Acción.
- **Hydrogen (`Medium`/`High`):**
  - `capability-scout` (`Phase 1`): Descubrimiento rápido de skills/hooks/MCPs y evaluación estática de seguridad.
  - `functional-data-qa` (`Phase 2`): Pruebas funcionales en vivo, inspección DOM/formularios/consola y auditoría campo por campo de datos mostrados y solicitados.
  - Extracción técnica de tokens CSS/WCAG (`Phase 3`) y ejecución de todos los hooks deterministas (`pre-phase`, `post-subagent`, `schema-validator`, `evidence-verifier`, `skill-security-gate`, `repo-immutability`).

## 2. Garantías Deterministas
1. **Zero-Mutation:** El repositorio objetivo auditado nunca debe modificarse durante `pas audit`.
2. **Evidence-First:** Todo hallazgo debe incluir al menos una referencia verificable (`file-line`, `dom-selector`, `computed-style`, `network-trace` o `screenshot`).
3. **Security Gate:** Ninguna skill o servidor MCP puede habilitarse si falla las reglas `SEC-01` a `SEC-05`.
