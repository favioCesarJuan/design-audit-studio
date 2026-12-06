import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { ReelStoryboard } from '../contracts/reel-campaign.schema.js';
import type { BridgeExportResult, DesignBridgeAdapter } from './mcp-bridge.types.js';

export interface AiVideoExportInput {
  storyboard: ReelStoryboard;
}

export class AiVideoBridge implements DesignBridgeAdapter<AiVideoExportInput> {
  readonly name = 'ai-video' as const;

  async checkAvailability(): Promise<boolean> {
    return false; // Optional marketplace plugins (Kling AI / invideo)
  }

  async exportPayload(outDir: string, input: AiVideoExportInput): Promise<BridgeExportResult> {
    const dir = path.join(outDir, 'bridges', 'ai-video');
    await mkdir(dir, { recursive: true });
    const promptsPath = path.join(dir, 'broll-prompts.json');

    const prompts = input.storyboard.scenes.map((scene) => ({
      sceneIndex: scene.sceneIndex,
      durationSec: scene.durationSec,
      role: scene.role,
      klingOrInvideoPrompt:
        scene.bRollPrompt ??
        `Clean architectural B-roll for ${scene.headline}, ${input.storyboard.format} framing, crisp directional lighting, no text overlay.`,
    }));

    await writeFile(promptsPath, JSON.stringify({ format: input.storyboard.format, prompts }, null, 2), 'utf-8');
    return {
      bridgeName: this.name,
      availableMcpDir: false,
      outputFiles: [promptsPath],
      notes: 'Prompts B-roll exportados para uso opcional con Kling AI o invideo.',
    };
  }
}
