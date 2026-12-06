---
name: product-audit-studio
description: Ejecuta auditorías interdisciplinarias deterministas (Dominio, QA Funcional/Datos, UX/UI/Arte/Temas y Marketing/Copy) sobre repositorios locales o URLs en vivo usando enrutamiento híbrido Argon+Hydrogen.
---

# Product Audit Studio (`pas`)

Usa esta skill cuando el usuario solicite auditar un proyecto de software local o una aplicación web en ejecución en Antigravity.

## Comandos Disponibles
```bash
# Auditoría completa (enrutamiento híbrido Argon + Hydrogen por defecto)
node dist/cli/index.js audit --repo <ruta-local> [--url <http://localhost:3000>] --mode auto --inspection hybrid

# Auditoría rápida de regresión solo con Hydrogen
node dist/cli/index.js audit --repo <ruta-local> --mode hydrogen-only --inspection static

# Descubrir y validar seguridad de skills/hooks/MCPs
node dist/cli/index.js scout --repo <ruta-local>

# Verificar integridad SHA-256 de una corrida
node dist/cli/index.js verify --run-dir <ruta-artefactos>
```

## Entregables Generados
- `deliverables/audit-report.md` y `deliverables/audit-report.html`
- `deliverables/action-plan.md` y `deliverables/action-plan.json`
- `theme/theme.tokens.json` y `theme/theme.variables.css`
