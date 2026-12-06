import { access, readdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';

async function isAccessible(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

/**
 * Finds the Playwright Chromium binary either via default executablePath()
 * or by scanning ~/.cache/ms-playwright for preinstalled headless shells.
 */
export async function findPlaywrightChromiumExecutable(): Promise<string | null> {
  try {
    const defaultPath = chromium.executablePath();
    if (defaultPath && (await isAccessible(defaultPath))) {
      return defaultPath;
    }
  } catch {
    // fallback to cache scan
  }

  const cacheDir = path.join(os.homedir(), '.cache', 'ms-playwright');
  try {
    const entries = (await readdir(cacheDir)).sort().reverse();
    for (const dirName of entries) {
      if (dirName.startsWith('chromium_headless_shell-')) {
        const shellExe = path.join(cacheDir, dirName, 'chrome-headless-shell-linux64', 'chrome-headless-shell');
        if (await isAccessible(shellExe)) return shellExe;
      }
      if (dirName.startsWith('chromium-')) {
        const fullExe = path.join(cacheDir, dirName, 'chrome-linux64', 'chrome');
        if (await isAccessible(fullExe)) return fullExe;
      }
    }
  } catch {
    return null;
  }

  return null;
}
