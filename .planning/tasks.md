# Plan de Tareas de Implementación: Product Audit Studio (`pas`) — Nativo para Antigravity

Cada tarea es atómica, tiene dependencias explícitas, especifica los archivos exactos a crear/actualizar y define su comando determinista de verificación.

---

## [x] T01: Configuración Base del Proyecto y Tabla de Enrutamiento de Modelos (`models.config.json`)
- **Dependencias:** Ninguna
- **Descripción:** Configurar `package.json`, `tsconfig.json` y los archivos en `config/`, incluyendo `config/models.config.json` con la asignación explícita de subagentes y fases entre **Argon** (`domain-specialist`, `marketing-strategist`, `ux-ui-art-director`, `design-polish-themer`, `orchestrator` en Phase 5 y Phase 6) y **Hydrogen** (`capability-scout`, `functional-data-qa`, extracción técnica CSS/WCAG y ejecución de hooks deterministas).
- **Archivos Exactos a Crear / Actualizar:**
  - `package.json`
  - `tsconfig.json`
  - `config/default.config.json`
  - `config/models.config.json`
  - `config/security-policy.json`
  - `config/design-references.catalog.json`
  - `config/rubrics.config.json`
- **Comando de Verificación:**
  ```bash
  npx tsc --noEmit
  ```

---

## [x] T02: Configuraciones Nativas para el Ecosistema Antigravity (`.agents/` y `.mcp/`)
- **Dependencias:** `T01`
- **Descripción:** Crear las reglas nativas de Antigravity (`.agents/rules/model-routing.md`), la skill reutilizable del proyecto (`.agents/skills/product-audit-studio/SKILL.md`), el manifiesto declarativo de hooks (`.agents/hooks.json`) y la configuración recomendada de servidores MCP (`.mcp/mcp.json`).
- **Archivos Exactos a Crear / Actualizar:**
  - `.agents/rules/model-routing.md`
  - `.agents/skills/product-audit-studio/SKILL.md`
  - `.agents/hooks.json`
  - `.mcp/mcp.json`
- **Comando de Verificación:**
  ```bash
  node -e "JSON.parse(require('fs').readFileSync('.agents/hooks.json','utf8')); JSON.parse(require('fs').readFileSync('.mcp/mcp.json','utf8'));"
  ```

---

## [x] T03: Utilidades Nucleares (Contraste WCAG 2.1, Hashing SHA-256 y FS Seguro)
- **Dependencias:** `T01`
- **Descripción:** Verificar e integrar las utilidades matemáticas de luminancia relativa y ratio de contraste WCAG 2.1 (`wcag-contrast.ts`), hash SHA-256 de archivos y árboles de directorios (`hash.ts`) y lectura segura acotada al repositorio objetivo (`fs-safe.ts`).
- **Archivos Exactos a Crear / Actualizar:**
  - `src/utils/wcag-contrast.ts`
  - `src/utils/hash.ts`
  - `src/utils/fs-safe.ts`
  - `tests/unit/wcag-theme.test.ts`
- **Comando de Verificación:**
  ```bash
  npx tsx --test tests/unit/wcag-theme.test.ts
  ```

---

## [x] T04: Contratos Zod y Esquemas con Trazabilidad de Modelos (`ModelAssignment`)
- **Dependencias:** `T01`, `T03`
- **Descripción:** Definir y actualizar los esquemas Zod (`common.schema.ts`, `phase0` a `phase5` y `deliverables.schema.ts`) incorporando `RoutingModeSchema` (`auto` | `hydrogen-only` | `argon-only`), `ModelAssignmentSchema` (`modelTier: 'argon' | 'hydrogen'`, `modelId`, `effortLevel`, `technicalHelperTier`, `rationale`) dentro de cada sobre `SubagentOutputEnvelope` y en `RunManifestSchema`.
- **Archivos Exactos a Crear / Actualizar:**
  - `src/contracts/common.schema.ts`
  - `src/contracts/phase0-domain.schema.ts`
  - `src/contracts/phase1-capabilities.schema.ts`
  - `src/contracts/phase2-qa-data.schema.ts`
  - `src/contracts/phase3-ux-theme.schema.ts`
  - `src/contracts/phase4-marketing.schema.ts`
  - `src/contracts/phase5-consensus.schema.ts`
  - `src/contracts/deliverables.schema.ts`
- **Comando de Verificación:**
  ```bash
  npx tsc --noEmit
  ```

---

## [x] T05: Motor de Enrutamiento Automático de Modelos (`model-router.ts`) y Tests Unitarios
- **Dependencias:** `T01`, `T04`
- **Descripción:** Implementar `src/orchestrator/model-router.ts` que lee `config/models.config.json` y resuelve determinísticamente qué motor (`argon` o `hydrogen`) y nivel de esfuerzo (`medium` o `high`) corresponde a cada subagente, fase y hook bajo los tres modos (`auto`, `hydrogen-only`, `argon-only`).
- **Archivos Exactos a Crear / Actualizar:**
  - `src/orchestrator/model-router.ts`
  - `tests/unit/model-router.test.ts`
- **Comando de Verificación:**
  ```bash
  npx tsx --test tests/unit/model-router.test.ts
  ```

---

## [x] T06: Sistema de Hooks Deterministas y Compuerta de Seguridad (`skill-security-gate`)
- **Dependencias:** `T03`, `T04`
- **Descripción:** Asegurar la ejecución determinista en modo *fail-closed* de los 6 hooks (`pre-phase`, `post-subagent`, `schema-validator`, `evidence-verifier`, `skill-security-gate`, `repo-immutability`), validando que `skill-security-gate` bloquee comandos destructivos, exfiltración, *prompt injection* y MCPs no confiables.
- **Archivos Exactos a Crear / Actualizar:**
  - `src/hooks/hook-runner.ts`
  - `src/hooks/pre-phase.hook.ts`
  - `src/hooks/post-subagent.hook.ts`
  - `src/hooks/schema-validator.hook.ts`
  - `src/hooks/evidence-verifier.hook.ts`
  - `src/hooks/skill-security-gate.hook.ts`
  - `src/hooks/repo-immutability.hook.ts`
  - `tests/fixtures/malicious-skills/destructive-skill/SKILL.md`
  - `tests/fixtures/malicious-skills/injection-skill/SKILL.md`
  - `tests/unit/hooks.test.ts`
  - `tests/unit/security-gate.test.ts`
- **Comando de Verificación:**
  ```bash
  npx tsx --test tests/unit/hooks.test.ts tests/unit/security-gate.test.ts
  ```

---

## [x] T07: Motores de Descubrimiento (Escáner de Repositorio, Inspector Live y Buscador Antigravity)
- **Dependencias:** `T02`, `T06`
- **Descripción:** Actualizar `capability-registry.ts` para descubrir skills y hooks tanto en `.agents/skills/`, `.agents/hooks.json`, `~/.agents/` como en `~/.gemini/antigravity/` y `.mcp/mcp.json`, pasándolos siempre por `skill-security-gate`. Mantener `repo-scanner.ts` y `live-inspector.ts` junto con el fixture `tests/fixtures/sample-saas-repo`.
- **Archivos Exactos a Crear / Actualizar:**
  - `src/discovery/repo-scanner.ts`
  - `src/discovery/capability-registry.ts`
  - `src/discovery/live-inspector.ts`
  - `tests/fixtures/sample-saas-repo/package.json`
  - `tests/fixtures/sample-saas-repo/README.md`
  - `tests/fixtures/sample-saas-repo/src/index.html`
  - `tests/fixtures/sample-saas-repo/src/styles.css`
- **Comando de Verificación:**
  ```bash
  npx tsc --noEmit && npx tsx --test tests/unit/security-gate.test.ts
  ```

---

## [x] T08: Motor de Auditoría Funcional y de Datos (`data-audit.engine.ts`)
- **Dependencias:** `T04`, `T07`
- **Descripción:** Verificar e integrar la rúbrica cuantitativa y cualitativa de Datos Mostrados (`DisplayedDataViewAudit`), Datos Solicitados (`AuditedFormField`) y Matriz Funcional (`FunctionalCheckResult`).
- **Archivos Exactos a Crear / Actualizar:**
  - `src/engines/data-audit.engine.ts`
  - `tests/unit/data-audit-rubric.test.ts`
- **Comando de Verificación:**
  ```bash
  npx tsx --test tests/unit/data-audit-rubric.test.ts
  ```

---

## [x] T09: Motor de Inspiración, Arte, Polish y Generación de Temas (`inspiration-theme.engine.ts`)
- **Dependencias:** `T03`, `T04`, `T07`
- **Descripción:** Verificar e integrar el motor de referencias estéticas por dominio, auditoría de polish (`:focus-visible`, grilla `4px`/`8px`, `tabular-nums`, contraste WCAG 2.1 AA) y generación de `theme/theme.tokens.json` + `theme/theme.variables.css`.
- **Archivos Exactos a Crear / Actualizar:**
  - `src/engines/inspiration-theme.engine.ts`
- **Comando de Verificación:**
  ```bash
  npx tsx --test tests/unit/wcag-theme.test.ts
  ```

---

## [x] T10: Subagentes Especializados y Pasarela con Enrutamiento Argon/Hydrogen
- **Dependencias:** `T05`, `T08`, `T09`
- **Descripción:** Actualizar `llm-gateway.ts`, `base-agent.ts` y los 6 subagentes especializados (`domain-specialist`, `capability-scout`, `functional-data-qa`, `ux-ui-art-director`, `design-polish-themer`, `marketing-strategist`) para que cada uno reciba y estampe su `ModelAssignment` exacto (`argon` vs `hydrogen`) en el sobre de salida.
- **Archivos Exactos a Crear / Actualizar:**
  - `src/orchestrator/llm-gateway.ts`
  - `src/agents/base-agent.ts`
  - `src/agents/domain-specialist.agent.ts`
  - `src/agents/capability-scout.agent.ts`
  - `src/agents/functional-data-qa.agent.ts`
  - `src/agents/ux-ui-art-director.agent.ts`
  - `src/agents/design-polish-themer.agent.ts`
  - `src/agents/marketing-strategist.agent.ts`
- **Comando de Verificación:**
  ```bash
  npx tsc --noEmit
  ```

---

## [x] T11: Consenso Cruzado, Orquestador de 7 Fases y Renderizador de Entregables con Tabla Argon/Hydrogen
- **Dependencias:** `T05`, `T06`, `T10`
- **Descripción:** Actualizar `pipeline-engine.ts` y `report-renderer.engine.ts` para integrar el `ModelRouter`, registrar las asignaciones Argon/Hydrogen en `manifest.json` y renderizar la tabla de enrutamiento de modelos por fase dentro de `deliverables/audit-report.md` y `audit-report.html`.
- **Archivos Exactos a Crear / Actualizar:**
  - `src/orchestrator/context-slicer.ts`
  - `src/orchestrator/consensus-engine.ts`
  - `src/orchestrator/pipeline-engine.ts`
  - `src/engines/report-renderer.engine.ts`
  - `tests/unit/consensus-engine.test.ts`
- **Comando de Verificación:**
  ```bash
  npx tsx --test tests/unit/consensus-engine.test.ts
  ```

---

## [x] T12: CLI con Flag `--mode=auto|hydrogen-only|argon-only` y Suite de Integración E2E
- **Dependencias:** `T11`
- **Descripción:** Actualizar `src/cli/index.ts` y `src/cli/commands/audit.command.ts` para soportar `--mode=auto|hydrogen-only|argon-only` (y `--inspection=static|live|hybrid`), y ampliar `tests/integration/full-pipeline.test.ts` para probar tanto el pipeline completo en modo `auto` (híbrido Argon + Hydrogen) como los modos `hydrogen-only` y `argon-only`.
- **Archivos Exactos a Crear / Actualizar:**
  - `src/cli/index.ts`
  - `src/cli/commands/audit.command.ts`
  - `src/cli/commands/scout.command.ts`
  - `src/cli/commands/verify.command.ts`
  - `src/cli/commands/apply-theme.command.ts`
  - `tests/integration/full-pipeline.test.ts`
- **Comando de Verificación:**
  ```bash
  npm test
  ```
