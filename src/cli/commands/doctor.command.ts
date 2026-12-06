import { access, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { detectMediaBinaries } from '../../utils/media-cli.js';
import { logger } from '../logger.js';

async function exists(p: string): Promise<boolean> {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

export async function runDoctorCommand(): Promise<number> {
  const bins = await detectMediaBinaries();
  const mcpBase = path.join(os.homedir(), '.gemini', 'antigravity', 'mcp');

  const mcpChecks = {
    StitchMCP: await exists(path.join(mcpBase, 'StitchMCP')),
    penpot: await exists(path.join(mcpBase, 'penpot')),
    canva_canva: await exists(path.join(mcpBase, 'canva_canva')),
    '21st': await exists(path.join(mcpBase, '21st')),
    figma: (await exists(path.join(mcpBase, 'figma'))) || (await exists(path.join(mcpBase, 'figma_figma'))),
    mobbin: (await exists(path.join(mcpBase, 'mobbin'))) || (await exists(path.join(mcpBase, 'mobbin_mobbin'))),
  };

  const hooksJsonPath = path.resolve(process.cwd(), '.agents/hooks.json');
  const hooksJson = JSON.parse(await readFile(hooksJsonPath, 'utf-8')) as {
    executionModel: string;
    hooks: Array<{ name: string }>;
  };

  const remotionInstalled = await exists(path.resolve(process.cwd(), 'packages/video-studio/node_modules'));

  const report = {
    nodeVersion: process.version,
    executionModel: hooksJson.executionModel,
    registeredHooksCount: hooksJson.hooks.length,
    binaries: bins,
    remotionStudioInstalled: remotionInstalled,
    mcpsLoaded: mcpChecks,
  };

  console.log(JSON.stringify(report, null, 2));
  if (!mcpChecks['21st']) {
    logger.warn('MCP "21st" no aparece inicializado en ~/.gemini/antigravity/mcp/21st; se usará el catálogo local saneado hasta recargar MCPs o configurar @21st-dev/magic.');
  }
  return 0;
}
