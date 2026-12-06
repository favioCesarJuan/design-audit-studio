# Tactical Instincts & Learned Heuristics for product-audit-studio

> **Source**: ISS-Enterprise Continuous Learning System  
> **Purpose**: Dynamic repository memory capturing architecture invariants, debugging discoveries, and avoided pitfalls.

## Core Project Invariants
- Keep `.agents/hooks.json` (`"executionModel": "hydrogen"`) owned strictly by `product-audit-studio`'s TypeScript runtime (`src/hooks/*.hook.ts`).
- Governance shell/policy hooks live in `.agents/hooks/*.js` and resolve private local themes dynamically via `AGENT_THEME=local`.
- Preserve `zod` schema contracts, `tsc --noEmit`, and `pnpm test` cleanliness on every edit.
