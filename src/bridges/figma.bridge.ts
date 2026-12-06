import { access, mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { DesignBrief } from '../contracts/design-brief.schema.js';
import type { DtcgTokens } from '../contracts/design-tokens.schema.js';
import type { BridgeExportResult, DesignBridgeAdapter } from './mcp-bridge.types.js';

export interface FigmaExportInput {
  brief: DesignBrief;
  tokens: DtcgTokens;
  componentNames: string[];
}

export class FigmaBridge implements DesignBridgeAdapter<FigmaExportInput> {
  readonly name = 'figma' as const;

  async checkAvailability(): Promise<boolean> {
    const mcpBase = path.join(os.homedir(), '.gemini', 'antigravity', 'mcp');
    for (const candidate of ['figma', 'figma_figma']) {
      try {
        await access(path.join(mcpBase, candidate));
        return true;
      } catch {
        // check next
      }
    }
    return false;
  }

  async exportPayload(outDir: string, input: FigmaExportInput): Promise<BridgeExportResult> {
    const dir = path.join(outDir, 'bridges', 'figma');
    await mkdir(dir, { recursive: true });

    const varsPath = path.join(dir, 'figma-variables.tokens.json');
    const codeConnectPath = path.join(dir, 'code-connect.json');

    await writeFile(varsPath, JSON.stringify(input.tokens, null, 2), 'utf-8');
    await writeFile(
      codeConnectPath,
      JSON.stringify(
        {
          project: input.brief.projectName,
          mappings: input.componentNames.map((name) => ({
            component: name,
            figmaNodeName: `Studio/${name}`,
            sourcePath: `components/${name}/index.tsx`,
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
      outputFiles: [varsPath, codeConnectPath],
      notes: available
        ? 'Figma MCP detectado: variables y Code Connect listos para sincronizar.'
        : 'Figma plugin/MCP pendiente de recarga en sesión; archivos exportados en disco.',
    };
  }
}
