import { access, mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { DesignBrief } from '../contracts/design-brief.schema.js';
import type { DtcgTokens } from '../contracts/design-tokens.schema.js';
import type { BridgeExportResult, DesignBridgeAdapter } from './mcp-bridge.types.js';

export interface PenpotExportInput {
  brief: DesignBrief;
  tokens: DtcgTokens;
}

export class PenpotBridge implements DesignBridgeAdapter<PenpotExportInput> {
  readonly name = 'penpot' as const;

  async checkAvailability(): Promise<boolean> {
    try {
      await access(path.join(os.homedir(), '.gemini', 'antigravity', 'mcp', 'penpot'));
      return true;
    } catch {
      return false;
    }
  }

  async exportPayload(outDir: string, input: PenpotExportInput): Promise<BridgeExportResult> {
    const dir = path.join(outDir, 'bridges', 'penpot');
    await mkdir(dir, { recursive: true });

    const lightBg = String(input.tokens.color.light['bg']?.$value ?? '#F9FAFB');
    const darkBg = String(input.tokens.color.dark['bg']?.$value ?? '#0F1117');
    const brand = String(input.tokens.color.light['brand']?.$value ?? '#1E3A8A');

    const scriptContent = [
      `// Generated script for Penpot MCP execute_code tool`,
      `const page = penpot.currentPage;`,
      `const desktopFrame = penpot.createBoard();`,
      `desktopFrame.name = ${JSON.stringify(input.brief.projectName + ' Desktop 1440')};`,
      `desktopFrame.resize(1440, 900);`,
      `desktopFrame.fills = [{ fillColor: ${JSON.stringify(lightBg)} }];`,
      `const darkHero = penpot.createRectangle();`,
      `darkHero.resize(1440, 520);`,
      `darkHero.fills = [{ fillColor: ${JSON.stringify(darkBg)} }];`,
      `desktopFrame.appendChild(darkHero);`,
      `const mobileFrame = penpot.createBoard();`,
      `mobileFrame.name = ${JSON.stringify(input.brief.projectName + ' Mobile 390')};`,
      `mobileFrame.x = 1520;`,
      `mobileFrame.resize(390, 844);`,
      `mobileFrame.fills = [{ fillColor: ${JSON.stringify(lightBg)} }];`,
      `return { ok: true, brand: ${JSON.stringify(brand)}, page: page.name };`,
    ].join('\n');

    const scriptPath = path.join(dir, 'penpot-board-script.js');
    await writeFile(scriptPath, scriptContent, 'utf-8');

    const available = await this.checkAvailability();
    return {
      bridgeName: this.name,
      availableMcpDir: available,
      outputFiles: [scriptPath],
      notes: available
        ? 'Penpot MCP activo: script listo para ejecutar con penpot.execute_code.'
        : 'Penpot MCP no detectado; script JS generado en disco.',
    };
  }
}
