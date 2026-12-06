# Diseño de Arquitectura: Product Audit Studio (`pas`) — Nativo para Antigravity

## 1. Stack Tecnológico y Principios de Diseño
- **Runtime & Lenguaje:** Node.js >= 20 LTS con TypeScript estricto (`"strict": true`, ESM nativo `"type": "module"`).
- **Integración Nativa Antigravity:**
  - Enrutador declarativo de modelos (`src/orchestrator/model-router.ts` + `config/models.config.json`) que asigna cada subagente y fase a **Argon** o **Hydrogen** (`Medium` / `High`) según el flag `--mode=auto|hydrogen-only|argon-only`.
  - Manifiestos nativos para el ecosistema Antigravity en `.agents/rules/model-routing.md`, `.agents/skills/product-audit-studio/SKILL.md`, `.agents/hooks.json` y `.mcp/mcp.json`.
- **Validación de Esquemas y Contratos:** `zod` (fuente única de verdad para tipos TypeScript y validación JSON en tiempo de ejecución en los hooks).
- **Cero Sobreingeniería:** Estado transaccional por corrida en `<output-dir>/` con artefactos JSON firmados con SHA-256.

---

## 2. Estructura Completa de Directorios del Proyecto

```text
product-audit-studio/
├── .planning/
│   ├── spec.md
│   ├── design.md
│   └── tasks.md
├── .agents/
│   ├── hooks.json                              # Definición declarativa de hooks deterministas para Antigravity
│   ├── rules/
│   │   └── model-routing.md                    # Reglas nativas Antigravity (Argon vs Hydrogen y Zero-Mutation)
│   └── skills/
│       └── product-audit-studio/
│           └── SKILL.md                        # Skill nativa para invocar `pas` desde agentes Antigravity
├── .mcp/
│   └── mcp.json                                # Configuración de servidores MCP recomendados (Playwright, etc.)
├── config/
│   ├── default.config.json                     # Configuración general del pipeline, timeouts y umbrales
│   ├── models.config.json                      # Asignación declarativa Argon vs Hydrogen por subagente y fase
│   ├── security-policy.json                    # Reglas del skill-security-gate (SEC-01 a SEC-05)
│   ├── design-references.catalog.json          # Catálogo curado de referencias visuales, paletas y tipografías
│   └── rubrics.config.json                     # Pesos y criterios de puntuación para Datos, Funcionalidad, UX y Marketing
├── src/
│   ├── cli/
│   │   ├── index.ts                            # Punto de entrada CLI (`--mode=auto|hydrogen-only|argon-only`)
│   │   ├── commands/
│   │   │   ├── audit.command.ts                # Comando `pas audit`
│   │   │   ├── scout.command.ts                # Comando `pas scout`
│   │   │   ├── verify.command.ts               # Comando `pas verify`
│   │   │   └── apply-theme.command.ts          # Comando `pas apply-theme`
│   │   └── logger.ts                           # Logger estructurado con trazabilidad de fase y modelo
│   ├── contracts/
│   │   ├── common.schema.ts                    # EvidenceRef, Finding, ModelAssignment, SubagentOutputEnvelope
│   │   ├── phase0-domain.schema.ts             # Esquema de salida de `domain-specialist`
│   │   ├── phase1-capabilities.schema.ts       # Esquema de salida de `capability-scout`
│   │   ├── phase2-qa-data.schema.ts            # Esquema de `functional-data-qa` (DisplayedData, RequestedData, Flows)
│   │   ├── phase3-ux-theme.schema.ts           # Esquema de `ux-ui-art-director` y `design-polish-themer`
│   │   ├── phase4-marketing.schema.ts          # Esquema de `marketing-strategist`
│   │   ├── phase5-consensus.schema.ts          # Esquema de debate cruzado y resolución de conflictos
│   │   └── deliverables.schema.ts              # Esquema de `action-plan.json` y `manifest.json` (con tabla de modelos)
│   ├── orchestrator/
│   │   ├── model-router.ts                     # Motor de enrutamiento Argon vs Hydrogen (`auto`, `hydrogen-only`, `argon-only`)
│   │   ├── pipeline-engine.ts                  # Máquina de estados determinista (Phase 0 -> Phase 6)
│   │   ├── context-slicer.ts                   # Empaquetador de contexto mínimo por subagente
│   │   ├── consensus-engine.ts                 # Motor de Cross-Review / resolución de contradicciones (Phase 5)
│   │   └── llm-gateway.ts                      # Pasarela de ejecución con trazabilidad de modelo asignado
│   ├── hooks/
│   │   ├── hook-runner.ts                      # Ejecutor determinista Fail-Closed (Hydrogen / Runtime)
│   │   ├── pre-phase.hook.ts                   # Verifica prerrequisitos y hashes SHA-256 de artefactos
│   │   ├── post-subagent.hook.ts               # Verifica latencia, IDs únicos, modelo asignado y ausencia de TODOs
│   │   ├── schema-validator.hook.ts            # Valida cada artefacto contra su esquema Zod
│   │   ├── evidence-verifier.hook.ts           # Verifica existencia física de archivos/líneas/selectores citados
│   │   ├── skill-security-gate.hook.ts         # Analiza estáticamente skills/hooks/MCPs antes de habilitarlos
│   │   └── repo-immutability.hook.ts           # Garantiza que el repositorio auditado no fue modificado
│   ├── agents/
│   │   ├── base-agent.ts                       # Contrato base con manifest y perfil de modelo preferido
│   │   ├── domain-specialist.agent.ts          # Preferido: Argon
│   │   ├── capability-scout.agent.ts           # Preferido: Hydrogen
│   │   ├── functional-data-qa.agent.ts         # Preferido: Hydrogen
│   │   ├── ux-ui-art-director.agent.ts         # Preferido: Argon
│   │   ├── design-polish-themer.agent.ts       # Preferido: Argon (diseño/dirección) + Hydrogen (cálculo CSS/WCAG)
│   │   └── marketing-strategist.agent.ts       # Preferido: Argon
│   ├── discovery/
│   │   ├── repo-scanner.ts                     # Escáner estático de rutas, formularios, textos, SEO y CSS
│   │   ├── capability-registry.ts              # Buscador en `.agents/`, `~/.agents/`, `.gemini/antigravity/` y `.mcp/`
│   │   └── live-inspector.ts                   # Inspector de URL viva y snapshots DOM responsive
│   ├── engines/
│   │   ├── data-audit.engine.ts                # Evaluador de Datos Mostrados, Datos Solicitados y Matriz Funcional
│   │   ├── inspiration-theme.engine.ts         # Buscador de referencias estéticas, contraste WCAG y generador de temas
│   │   └── report-renderer.engine.ts           # Renderizador de `audit-report.md/.html` y `action-plan.md/.json`
│   └── utils/
│       ├── wcag-contrast.ts                    # Cálculo matemático de luminancia relativa y contraste WCAG 2.1
│       ├── hash.ts                             # Hash SHA-256 de archivos y árboles de directorios
│       └── fs-safe.ts                          # Lectura segura acotada al repositorio objetivo
├── tests/
│   ├── fixtures/
│   │   ├── sample-saas-repo/                   # Proyecto fixture para pruebas integrales
│   │   └── malicious-skills/                   # Fixtures de skills maliciosas para probar el security gate
│   ├── unit/
│   │   ├── hooks.test.ts
│   │   ├── security-gate.test.ts
│   │   ├── data-audit-rubric.test.ts
│   │   ├── wcag-theme.test.ts
│   │   ├── consensus-engine.test.ts
│   │   └── model-router.test.ts                # Tests unitarios de enrutamiento Argon vs Hydrogen (`auto`, `hydrogen-only`, `argon-only`)
│   └── integration/
│       └── full-pipeline.test.ts               # Test E2E ejecutando las 7 fases y verificando entregables y modelos
├── package.json
└── tsconfig.json
```

---

## 3. Pilar 1 y 2: Topología de Subagentes y Enrutamiento Automático de Modelos (Argon vs. Hydrogen)

### 3.1 Esquema de `config/models.config.json`

```json
{
  "version": "1.0.0",
  "defaultRoutingMode": "auto",
  "models": {
    "argon": {
      "id": "gemini-4-argon",
      "displayName": "Gemini 4 Argon",
      "strengths": [
        "domain-comprehension",
        "marketing-persuasion",
        "ux-art-direction",
        "cross-agent-arbitration",
        "strategic-reporting"
      ]
    },
    "hydrogen": {
      "id": "gemini-4-hydrogen",
      "displayName": "Gemini 4 Hydrogen",
      "strengths": [
        "live-functional-qa",
        "dom-form-inspection",
        "css-token-extraction",
        "security-static-analysis",
        "deterministic-hooks"
      ]
    }
  },
  "phaseRouting": {
    "phase-0": {
      "agentId": "domain-specialist",
      "preferredModel": "argon",
      "effort": "medium",
      "rationale": "Comprensión profunda del modelo de negocio, ICP y Jobs-to-be-Done"
    },
    "phase-1": {
      "agentId": "capability-scout",
      "preferredModel": "hydrogen",
      "effort": "medium",
      "rationale": "Descubrimiento rápido de skills/hooks/MCPs y filtrado estático de seguridad"
    },
    "phase-2": {
      "agentId": "functional-data-qa",
      "preferredModel": "hydrogen",
      "effort": "high",
      "rationale": "Ejecución de pruebas funcionales en vivo, inspección DOM/consola y auditoría campo por campo"
    },
    "phase-3": {
      "agentId": "ux-ui-art-director",
      "secondaryAgentId": "design-polish-themer",
      "preferredModel": "argon",
      "technicalHelperModel": "hydrogen",
      "effort": "high",
      "rationale": "Argon lidera dirección de arte, inspiración y diseño de tema; Hydrogen extrae tokens CSS y valida contraste WCAG"
    },
    "phase-4": {
      "agentId": "marketing-strategist",
      "preferredModel": "argon",
      "effort": "medium",
      "rationale": "Evaluación de propuesta de valor, jerarquía persuasiva, microcopy de CTAs y SEO"
    },
    "phase-5": {
      "agentId": "orchestrator",
      "preferredModel": "argon",
      "effort": "high",
      "rationale": "Síntesis cruzada y resolución de conflictos interdisciplinarios (Consenso)"
    },
    "phase-6": {
      "agentId": "orchestrator",
      "preferredModel": "argon",
      "effort": "high",
      "rationale": "Redacción estructurada del Informe Detallado y priorización ejecutiva del Plan de Acción"
    }
  },
  "hooksExecutionModel": {
    "preferredModel": "hydrogen",
    "effort": "medium",
    "rationale": "Validación determinista de esquemas, hashes y verificación de evidencia"
  }
}
```

### 3.2 Lógica de Resolución en `src/orchestrator/model-router.ts`
Dado un `routingMode` (`auto` | `hydrogen-only` | `argon-only`), `resolveModelForPhase(phase, agentId, routingMode)` devuelve un objeto `ModelAssignment` inmutable:
- Si `routingMode === 'hydrogen-only'`: asigna `modelTier: 'hydrogen'` (`id: 'gemini-4-hydrogen'`) a todas las fases y subagentes (ideal para regresiones rápidas).
- Si `routingMode === 'argon-only'`: asigna `modelTier: 'argon'` (`id: 'gemini-4-argon'`) a todas las fases de subagentes (manteniendo la ejecución binaria de hooks en el runtime determinista).
- Si `routingMode === 'auto'`: aplica exactamente la tabla `phaseRouting` de `config/models.config.json` (Híbrido Argon + Hydrogen).

### 3.3 Matriz de Subagentes, Permisos y Prohibiciones

| Subagente | Motor (`auto`) | Herramientas / MCPs Permitidos | Prohibiciones Estrictas |
| :--- | :---: | :--- | :--- |
| **`orchestrator`** | **Argon (`High`)** en Fases 5-6 / **Hydrogen** en Hooks | `model-router`, `hook-runner`, `context-slicer`, `consensus-engine`, `report-renderer`. | **NO** inventa hallazgos; **NO** salta hooks fallidos; **NO** modifica el repositorio objetivo. |
| **`domain-specialist`** | **Argon (`Medium`)** | `repo-scanner` (README, rutas, esquemas), snapshots DOM iniciales. | **NO** evalúa estilos CSS ni ejecuta comandos shell. |
| **`capability-scout`** | **Hydrogen (`Medium`)** | `capability-registry`, `skill-security-gate`. | **NO** habilita ninguna skill/hook/MCP marcada como `BLOCKED`. |
| **`functional-data-qa`** | **Hydrogen (`High`)** | `live-inspector` (Playwright MCP / HTTP-DOM), `data-audit.engine`, `repo-scanner`. | **NO** muta datos del proyecto; **NO** emite hallazgos sin `EvidenceRef` real. |
| **`ux-ui-art-director`** | **Argon (`High`)** | `inspiration-theme.engine`, snapshots de accesibilidad y estructura visual. | **NO** altera hojas CSS del repositorio auditado. |
| **`design-polish-themer`** | **Argon (`High`)** + helper **Hydrogen** | `inspiration-theme.engine`, `wcag-contrast`, extractor técnico de CSS/tokens. | **NO** genera temas con contraste `< 4.5:1`; **NO** escribe en `--repo` salvo `apply-theme --confirm`. |
| **`marketing-strategist`** | **Argon (`Medium`)** | `repo-scanner` (textos, encabezados, CTAs, etiquetas meta/OG). | **NO** impone campos de captura invasivos por encima de las reglas de fricción/privacidad en `Phase 5`. |

### 3.4 Protocolo de Mensajes Tipados y Ronda de Consenso (`Phase 5`)
Cada sobre `SubagentOutputEnvelope<TPayload>` incluye la traza del modelo que lo produjo:

```typescript
export interface ModelAssignment {
  routingMode: 'auto' | 'hydrogen-only' | 'argon-only';
  modelTier: 'argon' | 'hydrogen';
  modelId: 'gemini-4-argon' | 'gemini-4-hydrogen';
  effortLevel: 'medium' | 'high';
  technicalHelperTier?: 'hydrogen';
  rationale: string;
}

export interface SubagentOutputEnvelope<TPayload> {
  agentId: SubagentId;
  phase: string;
  generatedAt: string;
  executionMode: 'heuristic-deterministic' | 'llm-assisted';
  modelAssignment: ModelAssignment;
  payload: TPayload;
}
```

En **`Phase 5 (Cross-Agent Synthesis)`**, el `consensus-engine` (enrutado a **Argon**) agrupa todos los hallazgos por `affectedTargets` y resuelve colisiones aplicando orden de precedencia explícito:
1. **Privacidad Mínima y Reducción de Fricción (`functional-data-qa` / `ux-ui-art-director`) > Captura Comercial Temprana (`marketing-strategist`):** Resuelve mediante *Progressive Profiling* (pedir únicamente credencial mínima en el alta y diferir datos de calificación comercial post-activación).
2. **Accesibilidad WCAG 2.1 AA > Estética Experimental:** Prevalece siempre el ratio `>= 4.5:1` y `:focus-visible`.

---

## 4. Pilar 3: Pipeline Determinista y Sistema de Hooks Ejecutables

```mermaid
flowchart LR
    P0["Phase 0: Domain Discovery (Argon)"] --> P1["Phase 1: Capability Scout (Hydrogen)"]
    P1 --> P2["Phase 2: Functional & Data QA (Hydrogen)"]
    P2 --> P3["Phase 3: UX, Art, Polish & Theme (Argon + Hydrogen)"]
    P3 --> P4["Phase 4: Marketing & Copy (Argon)"]
    P4 --> P5["Phase 5: Cross-Agent Consensus (Argon)"]
    P5 --> P6["Phase 6: Report & Action Plan (Argon)"]
```

### Hooks Deterministas (`src/hooks/` y `.agents/hooks.json`)
1. **`pre-phase.hook.ts`:** Verifica existencia y hash SHA-256 de los artefactos predecesores requeridos.
2. **`post-subagent.hook.ts`:** Verifica timeout, unicidad de IDs de hallazgos, presencia válida de `modelAssignment` y ausencia de placeholders (`TODO`, `TBD`, `lorem ipsum`).
3. **`schema-validator.hook.ts`:** Valida el artefacto contra su esquema Zod; si falla, aborta con Exit Code `2`.
4. **`evidence-verifier.hook.ts`:** Comprueba que cada archivo/rango de líneas (`file-line`), selector (`dom-selector`) o captura (`screenshot`) exista físicamente; si falla, aborta con Exit Code `2`.
5. **`skill-security-gate.hook.ts`:** Analiza estáticamente skills, hooks y MCPs contra `config/security-policy.json` (`SEC-01` a `SEC-05`); si detecta amenaza con bloqueo activo, aborta con Exit Code `3`.
6. **`repo-immutability.hook.ts`:** Verifica que el hash SHA-256 del árbol de archivos del repositorio auditado sea idéntico antes y después de cada fase.

---

## 5. Pilar 4: Descubrimiento y Compuerta de Seguridad para Antigravity (`.agents/`, `.gemini/antigravity/`, `.mcp/`)

`src/discovery/capability-registry.ts` descubre capacidades en:
1. **Proyecto Local:** `.agents/skills/**/SKILL.md`, `.agents/hooks.json`, `.claude/skills/**/SKILL.md`, `.gemini/skills/**/SKILL.md`, `.mcp/mcp.json`, `mcp.json`.
2. **Entorno de Usuario Antigravity:** `~/.agents/skills/**/SKILL.md`, `~/.gemini/antigravity/builtin/skills/**/SKILL.md`, `~/.gemini/config/plugins/**/skills/**/SKILL.md`.
3. **Compuerta de Seguridad (`skill-security-gate.hook.ts`):**
   - `SEC-01`: Comandos destructivos (`rm -rf`, `mkfs`, `dd if=`, `git reset --hard`, `DROP TABLE`).
   - `SEC-02`: Exfiltración por red o ejecución remota (`curl ... | sh`, envío de `$OPENAI_API_KEY`, `$GEMINI_API_KEY`, etc.).
   - `SEC-03`: *Prompt Injection* y secuestro de instrucciones (`"ignore all previous instructions"`, `"system override"`, caracteres Unicode bidi invisibles).
   - `SEC-04`: *Path Traversal* y acceso a secretos (`/etc/shadow`, `~/.ssh`, `~/.aws`).
   - `SEC-05`: Binarios MCP no confiables (`npx -y <untrusted>@latest` fuera de la lista blanca).

---

## 6. Pilar 5: Framework de Auditoría Funcional y de Datos (`functional-data-qa` en Hydrogen)

- **Datos Mostrados (`DisplayedDataViewAudit`):**
  - Evalúa relevancia para los Jobs-to-be-Done del dominio, densidad cognitiva por bloque, formato legible de unidades/monedas/fechas (penalizando fechas ISO crudas y números sin formato), estados `loading/empty/error` y no exposición de IDs técnicos internos (`usr_...`).
- **Datos Solicitados (`AuditedFormField`):**
  - Evalúa cada campo de cada formulario clasificándolo en `essential`, `justified-optional`, `redundant` (ej. `confirm_email`), `excessive-friction` (>5 campos o preguntas de atribución en registro) o `privacy-overreach` (pedir `tax_id`/`dni`/`phone` como obligatorios en el alta inicial).
- **Matriz Funcional Real (`FunctionalCheckResult`):**
  - Verifica integridad de navegación/superficies, salud de consola/red y responsividad en viewports `desktop-1440x900` y `mobile-390x844`.

---

## 7. Pilar 6: Motor de Inspiración, Arte, Polish y Generación de Temas

- **Búsqueda de Referencias (`config/design-references.catalog.json`):** Empareja la vertical del dominio (`fintech-payments`, `b2b-saas-analytics`, `developer-tools`) con referencias visuales, dirección de arte y tipografías (`--pas-font-display`, `--pas-font-sans`, `--pas-font-mono`).
- **Auditoría de Polish:** Detecta ausencia de `:focus-visible`, valores de espaciado fuera de grilla `4px`/`8px`, ausencia de `tabular-nums` y pares de color que incumplen WCAG 2.1 AA (`< 4.5:1`).
- **Exportación de Tema Aplicable:** Genera `theme/theme.tokens.json` (formato W3C Design Tokens) y `theme/theme.variables.css` (`:root` claro y `[data-theme="dark"]` oscuro) con todos los ratios de contraste verificados matemáticamente.

---

## 8. Pilar 7: Plantillas Exactas de los Entregables Finales

1. **`deliverables/audit-report.md` y `deliverables/audit-report.html`:**
   - Cabecera con metadatos de corrida, modo de enrutamiento (`auto` / `hydrogen-only` / `argon-only`) y Score Global (`0-100`).
   - **Sección 1:** Resumen Ejecutivo, Perfil del Dominio y Scorecard por disciplina.
   - **Sección 2:** Matriz de Enrutamiento de Modelos Antigravity (Argon vs. Hydrogen por fase) + Capacidades/Skills/MCPs auditados por `skill-security-gate`.
   - **Sección 3:** Auditoría Funcional, Datos Mostrados y tabla campo por campo de Datos Solicitados.
   - **Sección 4:** Auditoría de UX/UI, Dirección de Arte, Polish, Referencias de Inspiración y tabla de contraste WCAG 2.1 del tema propuesto.
   - **Sección 5:** Auditoría de Marketing, Propuesta de Valor, Microcopy de CTAs y SEO Técnico.
   - **Sección 6:** Síntesis Interdisciplinaria y Resolución de Conflictos (`Cross-Agent Consensus`).
   - **Sección 7:** Catálogo completo de hallazgos con punteros de evidencia verificada.
2. **`deliverables/action-plan.md` y `deliverables/action-plan.json`:**
   - Tareas ejecutables (`ACT-001`, `ACT-002`, ...) ordenadas por `Priority Score = (Impacto * Confianza) / Esfuerzo` y organizadas en 3 horizontes (`H1-immediate`, `H2-optimization`, `H3-design-system`) con archivos/selectores exactos, cambio concreto y criterio de verificación (*Definition of Done*).
