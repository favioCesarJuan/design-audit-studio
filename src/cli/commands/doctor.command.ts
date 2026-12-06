import { access, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { detectMediaBinaries } from '../../utils/media-cli.js';
import { resolvePackagePath } from '../../utils/package-root.js';
import { findPlaywrightChromiumExecutable } from '../../utils/playwright-browser.js';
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
  const pluginsBase = path.join(os.homedir(), '.gemini', 'config', 'plugins');

  const mcpChecks = {
    StitchMCP: await exists(path.join(mcpBase, 'StitchMCP')),
    penpot: await exists(path.join(mcpBase, 'penpot')),
    canva_canva: await exists(path.join(mcpBase, 'canva_canva')),
    '21st': await exists(path.join(mcpBase, '21st')),
    figma: (await exists(path.join(mcpBase, 'figma'))) || (await exists(path.join(mcpBase, 'figma_figma'))),
    mobbin: (await exists(path.join(mcpBase, 'mobbin'))) || (await exists(path.join(mcpBase, 'mobbin_mobbin'))),
    netlify: await exists(path.join(mcpBase, 'netlify')),
  };

  const pluginChecks = {
    netlify: await exists(path.join(pluginsBase, 'netlify', 'plugin.json')),
    figma: await exists(path.join(pluginsBase, 'figma', 'plugin.json')),
    mobbin: await exists(path.join(pluginsBase, 'mobbin', 'plugin.json')),
    canva: await exists(path.join(pluginsBase, 'canva', 'plugin.json')),
  };

  const hooksJsonPath = resolvePackagePath('.agents', 'hooks.json');
  const hooksJson = JSON.parse(await readFile(hooksJsonPath, 'utf-8')) as {
    executionModel: string;
    hooks: Array<{ name: string }>;
  };

  const remotionInstalled = await exists(resolvePackagePath('packages', 'video-studio', 'node_modules'));
  const distBuilt = await exists(resolvePackagePath('dist', 'cli', 'index.js'));
  const playwrightChromium = await findPlaywrightChromiumExecutable();

  const report = {
    nodeVersion: process.version,
    packageRoot: resolvePackagePath(),
    distBuilt,
    executionModel: hooksJson.executionModel,
    registeredHooksCount: hooksJson.hooks.length,
    binaries: bins,
    playwrightChromium: playwrightChromium ?? 'missing',
    remotionStudioInstalled: remotionInstalled,
    mcpsLoaded: mcpChecks,
    pluginsInstalled: pluginChecks,
  };

  console.log(JSON.stringify(report, null, 2));
  if (!mcpChecks['21st']) {
    logger.warn('MCP "21st" no aparece inicializado en ~/.gemini/antigravity/mcp/21st; se usará el catálogo local saneado.');
  }
  if (!playwrightChromium) {
    logger.warn('No se detectó binario Chromium de Playwright en caché; ResponsiveQaCritic usará fallback estático.');
  }
  return 0;
}
