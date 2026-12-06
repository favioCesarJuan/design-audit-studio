import { access, mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { BridgeExportResult, DesignBridgeAdapter } from './mcp-bridge.types.js';

export interface TwentyFirstPattern {
  id: string;
  label: string;
  category: 'gallery' | 'bento' | 'list' | 'timeline' | 'command' | 'table' | 'tabs';
  antiSlopNotes: string;
}

export const CATALOG_21ST_PATTERNS: TwentyFirstPattern[] = [
  { id: 'hover-expand-gallery', label: 'Hover Expand Gallery', category: 'gallery', antiSlopNotes: 'Separación hairline 1px, sin sombras neón ni emojis.' },
  { id: 'bento-monochrome', label: 'Bento Monochrome', category: 'bento', antiSlopNotes: 'Retícula 12 columnas con gap 1px, cero card-itis.' },
  { id: 'hover-image-list', label: 'Hover Image List', category: 'list', antiSlopNotes: 'Lista tipográfica con preview SVG flotante.' },
  { id: 'timeline-rail', label: 'Timeline Rail', category: 'timeline', antiSlopNotes: 'Carril cronológico sin scroll-reveal que oculte contenido.' },
  { id: 'command-menu', label: 'Command Menu (Ctrl+K)', category: 'command', antiSlopNotes: 'Buscador modal accesible con foco instantáneo.' },
  { id: 'data-grid-table', label: 'Sortable Data Table', category: 'table', antiSlopNotes: 'Cifras tabulares tabular-nums, ordenable por teclado.' },
  { id: 'expandable-tabs', label: 'Expandable Dock Tabs', category: 'tabs', antiSlopNotes: 'ARIA tablist/tabpanel con transición GPU-only.' },
];

/** Strips common AI-slop tokens from external 21st.dev snippets before code emission. */
export function sanitize21stSnippet(rawSnippet: string): string {
  return rawSnippet
    .replace(/\btransition-all\b/g, 'transition-transform')
    .replace(/transition\s*:\s*all\b/gi, 'transition-property: transform, opacity')
    .replace(/Instrument[\s+_-]?Serif/gi, 'Fraunces')
    .replace(/#(?:faf8f5|fbf9f5|fdfbf7|f5f2eb|faf7f2|fffdf7)\b/gi, '#F9FAFB')
    .replace(/\b(?:animate-pulse|animate-ping)\b/g, '')
    .replace(/(?:→|->|✨|✦|✧)/g, '')
    .replace(/\s+[·•]\s+/g, ' / ');
}

export interface TwentyFirstExportInput {
  selectedPatternIds: string[];
}

export class TwentyFirstBridge implements DesignBridgeAdapter<TwentyFirstExportInput> {
  readonly name = '21st' as const;

  async checkAvailability(): Promise<boolean> {
    try {
      await access(path.join(os.homedir(), '.gemini', 'antigravity', 'mcp', '21st'));
      return true;
    } catch {
      return false;
    }
  }

  async exportPayload(outDir: string, input: TwentyFirstExportInput): Promise<BridgeExportResult> {
    const dir = path.join(outDir, 'bridges', '21st');
    await mkdir(dir, { recursive: true });

    const patterns = CATALOG_21ST_PATTERNS.filter((p) => input.selectedPatternIds.includes(p.id));
    const manifestPath = path.join(dir, 'patterns-21st.json');
    await writeFile(manifestPath, JSON.stringify({ patterns }, null, 2), 'utf-8');

    const available = await this.checkAvailability();
    return {
      bridgeName: this.name,
      availableMcpDir: available,
      outputFiles: [manifestPath],
      notes: available
        ? '21st.dev MCP activo con saneamiento Anti-Slop habilitado.'
        : '21st MCP no inicializado en ~/.gemini/antigravity/mcp/21st; usando catálogo local + saneador Anti-Slop.',
    };
  }
}
