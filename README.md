# Design Audit Studio (`pas` / `das`) v0.2.0-alpha.1 — Nativo para Antigravity

Suite dual determinista con enrutamiento inteligente entre **Argon** y **Hydrogen** para **auditar** proyectos existentes y **diseñar** interfaces, sistemas de tokens (OKLCH + APCA + W3C DTCG), logos vectoriales, iconos, componentes saneados desde `21st.dev`, campañas multicanal y reels/videos (`Remotion` + `FFmpeg`) con cero AI-slop.

> **Estado Alpha (`0.2.0-alpha.1`):** El CLI determinista, los 12 hooks *fail-closed*, QA vivo con Playwright + `@axe-core/playwright`, `das pack` y el pipeline de video FFmpeg están verificados con tests automatizados. La orquestación con APIs LLM reales, el renderizado Remotion, las auditorías sobre repositorios externos complejos y la sincronización MCP bidireccional en vivo permanecen en fase experimental.

## Requisitos
- Node.js >= 20 LTS
- Binarios recomendados en `PATH`: `ffmpeg`, `ffprobe`, `convert` (ImageMagick), `potrace`

## Instalación
```bash
pnpm install
pnpm run build
```

## Comandos de Auditoría
```bash
node dist/cli/index.js audit --repo /ruta/proyecto --mode auto --inspection static
node dist/cli/index.js audit --repo /ruta/proyecto --url http://localhost:3000 --mode auto --inspection hybrid
node dist/cli/index.js scout --repo /ruta/proyecto
node dist/cli/index.js verify --run-dir ./.audit-runs/<run-id>
node dist/cli/index.js apply-theme --run-dir ./.audit-runs/<run-id> --repo /ruta/proyecto --confirm
```

## Comandos de Design Studio (Anti-AI-Slop)
```bash
# Entrevista interactiva de proyecto (o --yes para preset)
node dist/cli/index.js brief --out .studio-runs/brief.json --locale es

# Pipeline completo: 3 variantes A/B/C, OKLCH/APCA, luz/sombras, logos, iconos, campaña, reel y Workbench
node dist/cli/index.js design --brief .studio-runs/brief.json --locale es --with-campaign --with-reel --live-qa

# Solo identidad (paleta OKLCH/APCA, DESIGN.md, logos SVG/PNG, iconos)
node dist/cli/index.js brand --project "Mi Marca"

# Componente individual saneado con matriz de 8 estados
node dist/cli/index.js component --name action-button

# Reel vertical 9:16 (o 16x9 / 1x1) con subtítulos SRT
node dist/cli/index.js reel --project "Mi Marca" --format 9x16 --burn-captions

# Campaña multicanal (OG 1200x630, slides 1080x1350, banners, email)
node dist/cli/index.js campaign --project "Mi Marca"

# Empaquetar una variante autocontenida para despliegue estático (Netlify / Vercel / Static)
node dist/cli/index.js pack --run-dir .studio-runs/<run-id> --variant a --out ./deploy/site --target netlify

# Servir Workbench local de comparación A/B/C
node dist/cli/index.js workbench --run-dir .studio-runs/<run-id> --serve --port 4173

# Diagnóstico de MCPs (Stitch, Penpot, Figma, 21st, Canva, Mobbin), binarios y hooks
node dist/cli/index.js doctor
```
