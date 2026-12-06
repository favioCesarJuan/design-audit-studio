import { access, mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { DesignBrief } from '../contracts/design-brief.schema.js';
import type { BridgeExportResult, DesignBridgeAdapter } from './mcp-bridge.types.js';

export interface CanvaExportInput {
  brief: DesignBrief;
  slides: Array<{ headline: string; caption: string }>;
}

export class CanvaBridge implements DesignBridgeAdapter<CanvaExportInput> {
  readonly name = 'canva' as const;

  async checkAvailability(): Promise<boolean> {
    try {
      await access(path.join(os.homedir(), '.gemini', 'antigravity', 'mcp', 'canva_canva'));
      return true;
    } catch {
      return false;
    }
  }

  async exportPayload(outDir: string, input: CanvaExportInput): Promise<BridgeExportResult> {
    const dir = path.join(outDir, 'bridges', 'canva');
    await mkdir(dir, { recursive: true });
    const autofillPath = path.join(dir, 'canva-autofill.json');
    await writeFile(
      autofillPath,
      JSON.stringify(
        {
          project: input.brief.projectName,
          rows: input.slides.map((s, idx) => ({
            slideNumber: idx + 1,
            headline: s.headline,
            caption: s.caption,
          })),
        },
        null,
        2
      ),
      'utf-8'
    );

    const available = await this.checkAvailability();
    return {
      bridgeName: this.name,
      availableMcpDir: available,
      outputFiles: [autofillPath],
      notes: available ? 'Canva MCP activo para campañas.' : 'Canva MCP no detectado; dataset exportado.',
    };
  }
}
