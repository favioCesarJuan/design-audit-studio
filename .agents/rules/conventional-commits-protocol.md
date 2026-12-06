# Conventional Commits Protocol (11 Standard Types & Daily Log)

## Format
`tipo(scope): descripción`  
Example: `feat(auth): agregar login con Google`

## The 11 Standard Types & SemVer Impact
| Type | Purpose | SemVer Bump |
| :--- | :--- | :--- |
| `feat` | New feature or user-facing capability | `MINOR` |
| `fix` | Bug fix | `PATCH` |
| `refactor` | Code restructure without changing behavior | `NONE` |
| `perf` | Performance improvement | `NONE` |
| `test` | Adding or fixing automated tests | `NONE` |
| `docs` | Documentation changes only | `NONE` |
| `style` | Code formatting, whitespace, semicolons (**NOT** CSS/UI changes) | `NONE` |
| `build` | Dependencies, bundler config, or build scripts | `NONE` |
| `ci` | CI/CD pipelines (GitHub Actions, GitLab CI) | `NONE` |
| `chore` | Maintenance that does not fit the categories above | `NONE` |
| `revert` | Reverts a previous commit | `NONE` |

## Breaking Changes (`MAJOR`)
Append `!` after type/scope (`feat(api)!: cambiar formato de respuesta de /orders`) or include a `BREAKING CHANGE:` footer line in the commit body to signal a `MAJOR` SemVer bump.

## Prohibited Anti-Patterns
- Never use vague descriptions (`"fix: cambios"`, `"chore: update"`, `"wip"`).
- Never mix unrelated concerns (`feat` + `fix` + `refactor`) in a single commit; keep commits atomic.
- Never use `style:` for CSS/UI styling edits (reserve `style:` strictly for formatting/lint spacing).

## Deterministic Enforcement & Automation
- **Zero-Dependency Native Guard**: Enforced automatically by `.agents/hooks/git-commit-guard.js` via Git `commit-msg`, `preToolUse` (`git commit -m`), and `post-commit` (appends daily summaries to `.agents/daily-log/YYYY-MM-DD.md`).
- **Husky / Release Tools Coexistence**: Repositories using `commitlint + husky` preserve their existing `.husky/` setup without overwriting `core.hooksPath` and may pair with `semantic-release` or `release-please` for automated changelog generation.
