# Agents.md — product-audit-studio

> **Engine**: ISS-Enterprise (`v2.1.0`, Governance Companion) + Hydrogen Local Engine (`src/hooks/*.hook.ts`)  
> **Theme**: `local` (`AGENT_THEME=local`, resolved dynamically outside Git via `.agent-theme.local.json`)

## Important Ownership Boundary
- `.agents/hooks.json` (`"executionModel": "hydrogen"`) and `src/hooks/*.hook.ts` belong strictly to `product-audit-studio`'s native Hydrogen runtime. Do **not** overwrite `.agents/hooks.json`.
- `.agents/hooks/*.js` (`pre-tool-shell-guard.js`, `post-edit-policy-check.js`, `edit-circuit-breaker.js`, `skill-security-scanner.js`, `audit-log-writer.js`, `theme-loader.js`) provide ISS-Enterprise deterministic governance checks.

## Verification & Governance Roles
- Roles: `.agents/roles/` (Bridge + Lower-Deck Evaluator Cold Review & Lower-Deck Runner).
- Commands: `pnpm run typecheck`, `pnpm test`, `pnpm run build`.
- **Zero Theatrical Filler**: Keep agent output concise and strictly technical.
