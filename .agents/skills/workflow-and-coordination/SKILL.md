---
name: workflow-and-coordination
description: Multi-agent Bridge and Lower-Deck coordination, SDD Cold Review gating, strict TDD workflows, task tracking, pre-launch commercial readiness audits, Git release hygiene, and isolated Simulation Sandbox test runners orchestrated by LeadAIOrchestrator and TestAutomationRunner.
---

# Workflow, Task Coordination & Test Execution

## Architecture: Bridge vs. Lower Deck & Simulation Sandbox
- **Bridge Roles (Long-Context Authority & Design)**:
  - `Human / Product Owner` (Naval: `Captain`): Strategic direction, requirements, and final sign-off.
  - `LeadAIOrchestrator` (Naval: `First Officer`): Plans checklists (`tasks.md`), drafts Vital Logic specs, arbitrates findings, and dispatches subagents.
- **Lower-Deck Squadron (Stateless Zero-Context Ephemeral Subagents)**:
  - `MetaCriticEvaluator` (Naval: `Lower-Deck Evaluator`): Executes stateless Zero-Context Cold Reviews (`Paraphraser` -> `Critic` -> `Verifier`) before Vital Logic code is written.
  - `TestAutomationRunner` (Naval: `Lower-Deck Runner`): Executes unit tests, linters, dry-runs, and hook self-tests inside the isolated **Simulation Sandbox** (`Sim Deck`).

---

## 1. Dual-Track Development Workflow
- **Vital Logic (SDD + Cold Review + Strict TDD)**:
  - Required for new features, architectural changes, auth/security flows, DB/schema changes, and multi-package refactors:
  - Flow: `Draft Spec -> Zero-Context Cold Review (Lower-Deck Evaluator) -> Human Sign-Off (APPROVED) -> Strict TDD in Simulation Sandbox (Red -> Green -> Refactor)`.
  - Zero pull requests merged without automated regression tests proving expected behavior.
- **Fast Path (UI & Static Styling)**:
  - Exempt from Zero-Context Cold Review and Test-First for visual CSS layout, copy changes, translation files, and type definitions (conserves tokens).
  - Validated by static CI pipelines: `check-types`, `lint`, and `build`.

---

## 2. Dynamic Subagent Dispatch Protocol
- Dynamically choose between **In-Line Bridge Phases** (for quick sequential fixes) and **Isolated Lower-Deck Subagents** (`invoke_subagent`):
  - Zero-context spec reviews: MUST run as an isolated, read-only `MetaCriticEvaluator` subagent (Gate 1 Paraphraser on `FAST_ECONOMY`, Gate 2 Critic & Gate 3 Verifier on cross-model `HIGH_REASONING` when available).
  - Heavy suites / simulation runs: Delegated to `TestAutomationRunner` (`FAST_ECONOMY`) inside the **Simulation Sandbox / Sim Deck**.
  - Complex algorithmic modeling: Delegated to `SystemsLogicAnalyst` (`HIGH_REASONING`).
  - Deep UX & layout drafting: Delegated to `DesignSystemEnforcer` (`HIGH_REASONING` / `FAST_ECONOMY`).
- Record spec lifecycle and delegation milestones via `.agents/hooks/audit-log-writer.js`.

---

## 3. Pre-Launch Commercial Readiness & Git Release Hygiene
- **Git Release & Rollback Hygiene (APP #3, WEB #3)**:
  - Before launch or client hand-off, verify Git tracking is clean (no critical uncommitted files), `.env*` and private keys are listed in `.gitignore`, Git history contains no previously committed secrets, the release is tagged, and a 1-step rollback procedure (`git revert` or previous deployment promotion) is documented.
- **Conventional Commits & Automated Daily Log**:
  - Format every commit as `tipo(scope): descripción` (`feat(auth): agregar login con Google`) using the **11 Angular/commitlint types** (`feat` -> `MINOR`, `fix` -> `PATCH`, `refactor`, `perf`, `test`, `docs`, `style` [formatting/whitespace only, NOT CSS], `build`, `ci`, `chore`, `revert`) plus `!` or `BREAKING CHANGE:` footer -> `MAJOR`.
  - Reject low-signal descriptions (`"fix: cambios"`, `"update"`, `"wip"`) and keep commits atomic (never mix `feat`, `fix`, and `refactor` in one commit).
  - Enforced deterministically by `.agents/hooks/git-commit-guard.js` (`commit-msg` + `preToolUse`) and `.agents/rules/conventional-commits-protocol.md`, while Git `post-commit` appends daily summaries to `.agents/daily-log/YYYY-MM-DD.md`; compatible with `commitlint + husky`, `semantic-release`, and `release-please`.
- **Evidence-First Pre-Launch Audit Protocol (APP & WEB)**:
  - Before charging for or shipping an App or Website, run a read-only audit first — never apply sweeping mutations all at once:
    1. Report per item: `OK | FAIL | N/A` with exact `file:line` evidence (ask `Human / Product Owner` if hosting, DB, or form context is missing).
    2. For every `FAIL`, explain the user/business risk in one plain, non-technical sentence.
    3. Propose the smallest minimal-diff fix and wait for explicit `Human / Product Owner` (`Captain`) approval before editing.
- Consult `references/pre-launch-readiness-checklist.md` for the unified 10-point APP + 10-point WEB readiness ledger mapped to Bridge roles, alongside `.agents/skills/legal-and-compliance-guardrails/SKILL.md` for legal preflight.
