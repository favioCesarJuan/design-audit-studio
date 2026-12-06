# Session-Start Auto-Update Protocol

1. **Step 0 Preflight**: At the start of every new work session in a governed project, run `node .agents/hooks/session-auto-update.js` (also wired to `sessionStart` in `.agents/hooks.json`, `iss auto-update`, and `stng auto-update`).
2. **Automatic Check & Apply**: Compares `.agents/framework-lock.json` and installed canonical hooks against the configured framework source (local sibling workspace repo first, then upstream Git repository). When a newer version or missing canonical hook is detected, it automatically stages the update in `os.tmpdir()`, runs the Quadruple Security Gate, backs up `.agents/` to `.agents.backup.<timestamp>`, smart-merges `hooks.json` and canonical files while preserving local `.env`, `instincts.md`, `audit_log.*`, `project-context.json`, and custom skills, verifies hooks via `--test`, and rolls back atomically on failure.
3. **Controls (`.agents/.env` or environment)**:
   - `AUTO_UPDATE=true|false` (set `false` to opt out)
   - `AUTO_UPDATE_MODE=auto|notify` (set `notify` for check-only without applying)
   - `AUTO_UPDATE_COOLDOWN_MS=21600000` (6-hour default cooldown; bypassed with `--force`)
   - `FRAMEWORK_UPDATE_SOURCE=<local-path-or-git-url>`
