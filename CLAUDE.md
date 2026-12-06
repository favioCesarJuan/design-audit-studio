# Claude Guidelines for product-audit-studio

> Governed by **ISS-Enterprise v2.1.0** (`.agents/hooks/*.js`) alongside native **Hydrogen Runtime** (`.agents/hooks.json`)

## AI Discovery Gate
Project context was seeded automatically (`interviewCompleted: false` in `.agents/project-context.json`). Before introducing major Vital Logic changes, confirm target scope, invariants, and non-goals with the user.

## Critical Guardrails
1. **Runtime Preservation**: NEVER overwrite `.agents/hooks.json` (`executionModel: "hydrogen"`) or `.agents/rules/model-routing.md`.
2. **Quality & Simplicity**: Follow `.agents/rules/kiss-simplicity-protocol.md` and run `pnpm run typecheck` + `pnpm test` before finishing changes.
3. **Security**: Never run destructive shell commands or write outside repository boundaries; verify `.agents/hooks/pre-tool-shell-guard.js --test` and `.agents/hooks/post-edit-policy-check.js --test`.
