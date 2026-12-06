import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { sanitize21stSnippet } from '../bridges/twentyfirst.bridge.js';
import type { DesignBrief } from '../contracts/design-brief.schema.js';
import type { ComponentArtifact } from '../contracts/design-variants.schema.js';

const ALL_STATES = ['default', 'hover', 'active', 'focus-visible', 'disabled', 'loading', 'error', 'empty'];

export async function runComponentFactoryEngine(
  outDir: string,
  componentName: string,
  sourcePattern: string,
  brief: DesignBrief
): Promise<ComponentArtifact> {
  const safeName = componentName.replace(/[^a-zA-Z0-9_-]/g, '-').toLowerCase();
  const compDir = path.join(outDir, 'components', safeName);
  await mkdir(compDir, { recursive: true });

  const rawTsx = `import React from 'react';
import styles from './styles.module.css';

export interface ${safeName.replace(/-/g, '')}Props {
  title: string;
  disabled?: boolean;
  loading?: boolean;
  error?: string;
}

export function Component({ title, disabled, loading, error }: ${safeName.replace(/-/g, '')}Props) {
  if (error) return <div role="alert" className={styles.error}>{error}</div>;
  return (
    <button type="button" className={styles.root} disabled={disabled || loading} aria-busy={Boolean(loading)}>
      {loading ? 'Procesando' : title}
    </button>
  );
}
`;
  const cleanTsx = sanitize21stSnippet(rawTsx);

  const cssModule = `.root {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 0.55rem 1rem;
  border: 1px solid var(--studio-color-border, #CBD5E1);
  background-color: var(--studio-color-brand, #1E3A8A);
  color: var(--studio-color-on-brand, #FFFFFF);
  font-weight: 600;
  cursor: pointer;
  transition-property: transform, opacity;
  transition-duration: 160ms;
  transition-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
}
.root:hover { opacity: 0.92; }
.root:active { transform: scale(0.98); }
.root:focus-visible { outline: 2px solid var(--studio-color-brand, #1E3A8A); outline-offset: 2px; }
.root:disabled { opacity: 0.5; cursor: not-allowed; }
.error { padding: 0.75rem; border: 1px solid var(--studio-color-danger, #B91C1C); color: var(--studio-color-danger, #B91C1C); }
@media (prefers-reduced-motion: reduce) {
  .root { transition-duration: 0.01ms !important; }
}
`;

  const statesHtml = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Estados de componente: ${safeName} (${brief.projectName})</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #F9FAFB; color: #0F1117; margin: 2rem; }
    .states-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 1rem; }
    .state-box { border: 1px solid #CBD5E1; background: #FFFFFF; padding: 1rem; }
    .btn { min-height: 44px; padding: 0.5rem 1rem; border: 1px solid #1E3A8A; background: #1E3A8A; color: #FFFFFF; font-weight: 600; }
    .btn:focus-visible { outline: 2px solid #1E3A8A; outline-offset: 2px; }
  </style>
</head>
<body>
  <h1>Matriz de estados: ${safeName}</h1>
  <div class="states-grid">
    ${ALL_STATES.map((st) => `<div class="state-box"><strong>${st}</strong><p><button type="button" class="btn"${st === 'disabled' ? ' disabled' : ''}>Acción (${st})</button></p></div>`).join('\n    ')}
  </div>
</body>
</html>
`;

  const tsxPath = path.join(compDir, 'index.tsx');
  const cssPath = path.join(compDir, 'styles.module.css');
  const statesSheetPath = path.join(compDir, 'states.html');

  await Promise.all([
    writeFile(tsxPath, cleanTsx, 'utf-8'),
    writeFile(cssPath, cssModule, 'utf-8'),
    writeFile(statesSheetPath, statesHtml, 'utf-8'),
  ]);

  return {
    name: safeName,
    sourcePattern,
    sanitizedFrom21st: true,
    files: [tsxPath, cssPath],
    statesSheetPath,
    coveredStates: ALL_STATES,
  };
}
