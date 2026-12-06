import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

let cachedPackageRoot: string | null = null;

/**
 * Resolves the installation root of design-audit-studio by walking up from
 * this module's directory until package.json is found (works under tsx and dist/).
 */
export function resolvePackageRoot(): string {
  if (cachedPackageRoot) return cachedPackageRoot;

  let current = path.dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 8; i++) {
    const candidatePkg = path.join(current, 'package.json');
    if (existsSync(candidatePkg)) {
      try {
        const parsed = JSON.parse(readFileSync(candidatePkg, 'utf-8')) as { name?: string };
        if (parsed.name === 'design-audit-studio' || parsed.name === 'product-audit-studio') {
          cachedPackageRoot = current;
          return current;
        }
      } catch {
        // ignore malformed package.json
      }
      if (!cachedPackageRoot) {
        cachedPackageRoot = current;
        return current;
      }
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }

  cachedPackageRoot = process.cwd();
  return cachedPackageRoot;
}

export function resolvePackagePath(...segments: string[]): string {
  return path.join(resolvePackageRoot(), ...segments);
}

let cachedPackageVersion: string | null = null;

/**
 * Reads the package version from the resolved package.json (cached after first read).
 */
export function readPackageVersion(): string {
  if (cachedPackageVersion) return cachedPackageVersion;
  try {
    const raw = readFileSync(resolvePackagePath('package.json'), 'utf-8');
    const parsed = JSON.parse(raw) as { version?: unknown };
    if (typeof parsed.version === 'string' && parsed.version.trim().length > 0) {
      cachedPackageVersion = parsed.version.trim();
      return cachedPackageVersion;
    }
  } catch {
    // fallback below
  }
  cachedPackageVersion = '0.0.0';
  return cachedPackageVersion;
}
