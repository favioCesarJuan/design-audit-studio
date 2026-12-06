import { createHash } from 'node:crypto';
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';

const DEFAULT_IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  '.audit-runs',
  '.pas-backup',
  'dist',
  'build',
  'out',
  '.next',
  '.nuxt',
  '.turbo',
  '.vercel',
  '.vercel.web.backup',
  'coverage',
  'lcov-report',
  'playwright-report',
  'test-results',
  'target',
  '.pnpm-store',
  '.venv',
  '.astro',
  '.output',
  '.wxt',
  '__pycache__',
  'instaladores',
]);

export function sha256String(content: string | Buffer): string {
  return createHash('sha256').update(content).digest('hex');
}

export async function sha256File(filePath: string): Promise<string> {
  const buf = await readFile(filePath);
  return sha256String(buf);
}

export async function computeDirectoryTreeHash(rootDir: string): Promise<{ hash: string; fileCount: number }> {
  const entries: string[] = [];

  async function walk(currentDir: string): Promise<void> {
    const dirEntries = await readdir(currentDir, { withFileTypes: true });
    dirEntries.sort((a, b) => a.name.localeCompare(b.name));

    for (const entry of dirEntries) {
      if (DEFAULT_IGNORED_DIRS.has(entry.name)) continue;
      const fullPath = path.join(currentDir, entry.name);
      const relPath = path.relative(rootDir, fullPath).replace(/\\/g, '/');

      if (entry.isDirectory()) {
        await walk(fullPath);
      } else if (entry.isFile()) {
        const fileStat = await stat(fullPath);
        const contentHash = await sha256File(fullPath);
        entries.push(`${relPath}:${fileStat.size}:${contentHash}`);
      }
    }
  }

  await walk(path.resolve(rootDir));
  return {
    hash: sha256String(entries.join('\n')),
    fileCount: entries.length,
  };
}
