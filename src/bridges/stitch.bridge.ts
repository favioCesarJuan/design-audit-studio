import { access, mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { DesignBrief } from '../contracts/design-brief.schema.js';
import type { SectionSpec } from '../contracts/design-variants.schema.js';
import type { BridgeExportResult, DesignBridgeAdapter } from './mcp-bridge.types.js';

export interface StitchExportInput {
  brief: DesignBrief;
  designMdContent: string;
  sections: SectionSpec[];
}

export class StitchBridge implements DesignBridgeAdapter<StitchExportInput> {
  readonly name = 'stitch' as const;

  async checkAvailability(): Promise<boolean> {
    try {
      await access(path.join(os.homedir(), '.gemini', 'antigravity', 'mcp', 'StitchMCP'));
      return true;
    } catch {
      return false;
    }
  }

  async exportPayload(outDir: string, input: StitchExportInput): Promise<BridgeExportResult> {
    const dir = path.join(outDir, 'bridges', 'stitch');
    await mkdir(dir, { recursive: true });

    const screenPrompts = input.sections.map((s) => ({
      sectionId: s.id,
      kind: s.kind,
      prompt: `Design section "${s.title}" (${s.kind}) for ${input.brief.projectName} following DESIGN.md. ${s.layoutNotes}. Strictly avoid AI-slop gradients, card-itis, and arrows in buttons.`,
    }));

    const bundlePath = path.join(dir, 'stitch-screens.json');
    const designMdCopy = path.join(dir, 'DESIGN.md');
    await writeFile(bundlePath, JSON.stringify({ project: input.brief.projectName, screens: screenPrompts }, null, 2), 'utf-8');
    await writeFile(designMdCopy, input.designMdContent, 'utf-8');

    const available = await this.checkAvailability();
    return {
      bridgeName: this.name,
      availableMcpDir: available,
      outputFiles: [bundlePath, designMdCopy],
      notes: available
        ? 'StitchMCP activo: listo para upload_design_md y generate_screen_from_text.'
        : 'StitchMCP no detectado en disco; bundle exportado para uso posterior.',
    };
  }
}
