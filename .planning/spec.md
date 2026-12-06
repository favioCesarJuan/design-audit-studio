# Especificación del Sistema: Product Audit Studio (`pas`) — Nativo para Antigravity

## 1. Visión y Propósito
**Product Audit Studio (`pas`)** es una herramienta CLI local y motor de orquestación multi-agente determinista en Node.js (ESM, TypeScript estricto) diseñada nativamente para **Google Antigravity** (con enrutamiento inteligente entre motores **Argon** y **Hydrogen**). Permite apuntar a cualquier proyecto de software local (ruta de repositorio) y/o aplicación web en ejecución (URL local o staging) y auditarlo como un equipo interdisciplinario de alto nivel.

Opera coordinando 6 subagentes especializados y un orquestador central que inspeccionan evidencia verificable, ejecutan pruebas funcionales y de datos en vivo, debaten contradicciones en una ronda de consenso cruzado y emiten dos entregables deterministas obligatorios:
1. **Informe Detallado de Diagnóstico (`audit-report.md` + `audit-report.html`)**
2. **Plan de Acción Priorizado y Ejecutable (`action-plan.md` + `action-plan.json` + `theme.tokens.json` + `theme.variables.css`)**

---

## 2. Alcance Funcional y Los 7 Pilares

### 2.1 Capacidades Nucleares del Equipo Multi-Agente
1. **Especialista en el Dominio del Proyecto (`domain-specialist` — Motor Argon):**
   - Detecta automáticamente de qué trata el producto/negocio, su modelo de monetización, quién es su usuario objetivo (ICP), cuáles son sus objetivos críticos (Core Jobs-to-be-Done) y el mapa de superficies de la aplicación.
2. **Especialista en Marketing, Conversión y Copy (`marketing-strategist` — Motor Argon):**
   - Evalúa propuesta de valor (Above the Fold), claridad del mensaje, jerarquía persuasiva, microcopy, fricción en embudos/CTAs, manejo de objeciones y SEO técnico básico (`<title>`, `<meta name="description">`, OpenGraph, estructura `H1-H6`, `lang`).
3. **Especialista en UX, UI, Diseño, Arte y Polish (`ux-ui-art-director` & `design-polish-themer` — Híbrido Argon + Hydrogen):**
   - Evalúa arquitectura de información, flujos de usuario, accesibilidad WCAG 2.1 AA, contraste matemático, tipografía, espaciado (grilla `4px`/`8px`), microinteracciones (`:hover`, `:focus-visible`, `:active`, `:disabled`), consistencia estética, búsqueda de referencias/inspiración por dominio y propuesta/aplicación segura de temas (`theme.tokens.json` y `theme.variables.css`).
4. **Auditor Funcional y de Datos — QA Senior (`functional-data-qa` — Motor Hydrogen):**
   - Prueba el funcionamiento real de la aplicación (flujos felices, estados `loading/empty/error`, validaciones, consola/red, responsive `1440x900` vs `390x844`).
   - Audita con rúbrica cuantitativa y cualitativa **si los datos que se muestran** (relevancia para el dominio, orden, densidad cognitiva, formato humano de unidades/monedas/fechas, legibilidad, no exposición de IDs crudos) y **los datos que se piden al usuario** (justificación campo por campo en formularios, fricción, redundancias, validaciones inline, autocompletado y privacidad mínima necesaria) son los adecuados para el dominio.
5. **Descubrimiento Dinámico de Skills, Hooks y MCPs (`capability-scout` — Motor Hydrogen):**
   - Busca, evalúa con compuerta de seguridad (`skill-security-gate`) e integra skills locales (`.agents/skills/`, `~/.agents/`, `.gemini/antigravity/`), hooks (`.agents/hooks.json`) y servidores MCP (`.mcp/mcp.json`) o registros externos compatibles.
6. **Ejecución Determinista y Colaboración Cruzada entre Subagentes:**
   - Pipeline secuencial estricto (`Phase 0` a `Phase 6`) gobernado por hooks deterministas ejecutables (`pre-phase`, `post-subagent`, `schema-validator`, `skill-security-gate`, `evidence-verifier`, `repo-immutability`).
   - Ronda de **Revisión Cruzada / Consenso (`Phase 5`)** donde los subagentes contrastan hallazgos y resuelven contradicciones (ej. *Marketing pidiendo más campos de calificación comercial vs. UX/QA exigiendo reducir fricción y proteger privacidad*).

---

## 3. Política de Enrutamiento Automático de Modelos para Antigravity (Argon vs. Hydrogen)

El sistema define explícitamente en `config/models.config.json` y en `.agents/rules/model-routing.md` qué motor ejecuta cada responsabilidad:

| Subagente / Componente | Fase | Motor Asignado (`auto`) | Justificación Arquitectónica |
| :--- | :---: | :--- | :--- |
| **`domain-specialist`** | `Phase 0` | **Argon (`Medium`/`High`)** | Razonamiento estratégico profundo para inferir modelo de negocio, ICPs, JTBD y matices del dominio. |
| **`capability-scout`** | `Phase 1` | **Hydrogen (`Medium`/`High`)** | Escaneo rápido y determinista de sistema de archivos, manifests MCP y evaluación estática de reglas de seguridad. |
| **`functional-data-qa`** | `Phase 2` | **Hydrogen (`High`)** | Ejecución técnica de pruebas funcionales, inspección de DOM/formularios/consola y auditoría estructurada campo por campo. |
| **Extractor Técnico CSS/WCAG** | `Phase 3a` | **Hydrogen (`Medium`)** | Extracción AST de selectores CSS, cálculo matemático de ratios de contraste WCAG 2.1 y detección de grilla espacial. |
| **`ux-ui-art-director` & `design-polish-themer`** | `Phase 3b` | **Argon (`Medium`/`High`)** | Dirección de arte, selección de referencias visuales por vertical, crítica de arquitectura de información y síntesis de sistema de diseño. |
| **`marketing-strategist`** | `Phase 4` | **Argon (`Medium`/`High`)** | Evaluación semántica de propuesta de valor, psicología de conversión, persuasión de copy y posicionamiento. |
| **`orchestrator` (Consenso & Entregables)** | `Phase 5` & `Phase 6` | **Argon (`High`)** | Arbitraje interdisciplinario complejo entre posturas enfrentadas y redacción ejecutiva del Informe Detallado y Plan de Acción. |
| **Hooks Deterministas (`src/hooks/*`)** | Todas | **Hydrogen / Runtime Nativo** | Validación estricta de esquemas Zod, hashes SHA-256 y verificación física de evidencia con latencia cero. |

### Modos de Enrutamiento de Modelos (`--mode`)
- `--mode=auto` *(Default)*: Usa el enrutamiento híbrido óptimo **Argon + Hydrogen** detallado en la tabla superior.
- `--mode=hydrogen-only`: Fuerza todas las fases y subagentes sobre **Hydrogen (`Medium`/`High`)** para auditorías rápidas de regresión continua o CI local.
- `--mode=argon-only`: Fuerza todas las fases de análisis de subagentes sobre **Argon** para máxima profundidad analítica en cada etapa.

---

## 4. Contratos de Entrada/Salida de la CLI

### 4.1 Comandos y Flags Principales
Binario ejecutable: `pas` (o `node dist/cli/index.js`)

```bash
# 1. Ejecutar auditoría completa con enrutamiento Antigravity
pas audit --repo <ruta-local> [--url <http://localhost:3000>] [--mode auto|hydrogen-only|argon-only] [--inspection static|live|hybrid]

# 2. Explorar y validar skills/hooks/MCPs disponibles (incluyendo .gemini/antigravity/)
pas scout --repo <ruta-local> [--registry <ruta-o-url>]

# 3. Validar artefactos y trazas de enrutamiento de una corrida existente
pas verify --run-dir <ruta-artefactos>

# 4. Aplicar (con backup previo) el tema propuesto al repositorio objetivo
pas apply-theme --run-dir <ruta-artefactos> --repo <ruta-local> --confirm
```

#### Flags de `pas audit`:
| Flag | Tipo | Requerido | Default | Descripción |
| :--- | :--- | :---: | :--- | :--- |
| `--repo <path>` | `string` | Condicional* | `.` | Ruta al repositorio local a auditar (*requerido si no se pasa `--url`). |
| `--url <url>` | `string` | Condicional* | — | URL en ejecución (`http://localhost:*` o staging) para auditoría en vivo (*requerido si no se pasa `--repo`). |
| `--mode <routing>` | `enum` | No | `auto` | Modo de enrutamiento de modelos Antigravity: `auto` (híbrido Argon+Hydrogen), `hydrogen-only`, `argon-only` (también acepta alias legacy `static\|live\|hybrid` mapeándolos a `--inspection`). |
| `--inspection <type>` | `enum` | No | `hybrid` | Superficie de inspección: `static` (solo repositorio), `live` (solo URL), `hybrid` (repositorio + URL en vivo). |
| `--output <dir>` | `string` | No | `./.audit-runs/<timestamp>` | Directorio donde se guardan artefactos intermedios, trazas de modelos y entregables finales. |
| `--allow-external-skills` | `boolean` | No | `false` | Permite consultar registros externos de skills/MCPs (siempre pasa por `skill-security-gate`). |
| `--strict` | `boolean` | No | `true` | Aborta la fase si cualquier hook determinista o validador de evidencia falla. |
| `--apply-theme` | `boolean` | No | `false` | Aplica las variables CSS propuestas en una copia segura tras finalizar la auditoría (requiere `--confirm`). |

### 4.2 Códigos de Salida (Exit Codes Deterministas)
- `0`: Auditoría completada exitosamente; todos los hooks, enrutamientos y validaciones de evidencia pasaron.
- `1`: Error de argumentos CLI o configuración inválida.
- `2`: Fallo en compuerta de esquema o evidencia (`schema-validator` o `evidence-verifier`).
- `3`: Violación crítica en compuerta de seguridad de Skills/MCP (`skill-security-gate`).
- `4`: Objetivo inalcanzable (ruta de repositorio inexistente o `--url` caída).
- `5`: Fallo irrecuperable en el pipeline de orquestación o timeout de subagente.

---

## 5. Requisitos No Funcionales y de Determinismo

1. **Integración Nativa con Antigravity (`.agents/` y `.mcp/`):**
   - El proyecto incluye reglas nativas en `.agents/rules/`, una skill reutilizable en `.agents/skills/product-audit-studio/SKILL.md`, configuración de hooks en `.agents/hooks.json` y definición de servidores MCP recomendados en `.mcp/mcp.json`.
2. **Trazabilidad del Enrutamiento de Modelos:**
   - Cada sobre de salida de subagente (`SubagentOutputEnvelope`) y el manifiesto global (`manifest.json`) registran explícitamente qué modelo (`assignedModel`: `argon` o `hydrogen`, `effortLevel`: `medium` o `high`) fue asignado y utilizado en esa fase según la política `--mode`.
3. **Inmutabilidad del Proyecto Objetivo por Defecto (Zero-Mutation Guarantee):**
   - Durante `pas audit`, el proyecto auditado en `--repo` es estrictamente de solo lectura, verificado por `repo-immutability.hook.ts` mediante hash SHA-256 del árbol de archivos.
4. **Evidencia Obligatoria por Hallazgo (No-Hallucination Policy):**
   - Todo `Finding` incluye al menos un `EvidenceRef` verificable (`file-line`, `dom-selector`, `computed-style`, `network-trace` o `screenshot`) validado por `evidence-verifier.hook.ts`.

---

## 6. Criterios de Aceptación Verificables

- **CA-01 (Pipeline de 7 Fases y Hooks Deterministas):** `pas audit` ejecuta `Phase 0` a `Phase 6` secuencialmente validando `pre-phase`, `post-subagent`, `schema-validator`, `evidence-verifier`, `skill-security-gate` y `repo-immutability`.
- **CA-02 (Enrutamiento Automático Argon vs. Hydrogen):**
  - Con `--mode=auto`, `domain-specialist`, `ux-ui-art-director`, `design-polish-themer`, `marketing-strategist` y `orchestrator` (`Phase 5` y `Phase 6`) se enrutan a **Argon**, mientras que `capability-scout`, `functional-data-qa` y los hooks técnicos se enrutan a **Hydrogen**.
  - Con `--mode=hydrogen-only`, todos los subagentes se enrutan a **Hydrogen**.
  - Con `--mode=argon-only`, todos los subagentes se enrutan a **Argon**.
- **CA-03 (Descubrimiento Antigravity y Compuerta de Seguridad):** `capability-scout` descubre skills en `.agents/skills/`, `~/.agents/` y `~/.gemini/antigravity/`, así como `.agents/hooks.json` y `.mcp/mcp.json`, bloqueando cualquier skill con comandos destructivos, exfiltración o *prompt injection*.
- **CA-04 (Auditoría de Datos Mostrados y Solicitados):** `phase-2-functional-data-qa.json` y `audit-report.md` incluyen evaluación cuantitativa y tabla campo por campo de cada formulario y vista de datos.
- **CA-05 (Consenso Cruzado Real en Phase 5):** `phase-5-consensus-ledger.json` registra y resuelve contradicciones entre subagentes (ej. Marketing vs. UX/QA).
- **CA-06 (Propuesta de Tema Validada con WCAG 2.1 AA):** Genera `theme/theme.tokens.json` y `theme/theme.variables.css` con todos los pares texto/fondo `>= 4.5:1`.
- **CA-07 (Doble Entregable Completo):** Genera `deliverables/audit-report.md` (+ `.html`) y `deliverables/action-plan.md` (+ `.json`) con matriz de enrutamiento de modelos, evidencia verificada y tareas priorizadas listas para ejecutar.

---

## 7. Fuera de Alcance en v1
1. Mutación automática de código de negocio del proyecto auditado sin confirmación explícita del usuario.
2. Pentesting ofensivo destructivo o pruebas de denegación de servicio (DDoS).
3. Dependencia obligatoria de servicios cloud propietarios para correr el motor determinista local.
