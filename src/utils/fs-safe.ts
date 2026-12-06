import { access, readFile } from 'node:fs/promises';
import path from 'node:path';

export function resolveSafePath(rootDir: string, targetPath: string): string {
  const resolvedRoot = path.resolve(rootDir);
  const resolvedTarget = path.resolve(resolvedRoot, targetPath);
  const rel = path.relative(resolvedRoot, resolvedTarget);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error(`Security error: Path traversal blocked ("${targetPath}" escapes "${resolvedRoot}")`);
  }
  return resolvedTarget;
}

export async function fileExistsSafe(rootDir: string, targetPath: string): Promise<boolean> {
  try {
    const safePath = resolveSafePath(rootDir, targetPath);
    await access(safePath);
    return true;
  } catch {
    return false;
  }
}

export async function readFileSafe(rootDir: string, targetPath: string): Promise<string> {
  const safePath = resolveSafePath(rootDir, targetPath);
  return readFile(safePath, 'utf-8');
}

export async function readLinesRangeSafe(
  rootDir: string,
  targetPath: string,
  startLine: number,
  endLine: number
): Promise<{ content: string; totalLines: number; validRange: boolean }> {
  const raw = await readFileSafe(rootDir, targetPath);
  const lines = raw.split(/\r?\n/);
  const totalLines = lines.length;
  const validRange = startLine >= 1 && endLine >= startLine && endLine <= totalLines;
  const slice = validRange ? lines.slice(startLine - 1, endLine).join('\n') : '';
  return { content: slice, totalLines, validRange };
}
