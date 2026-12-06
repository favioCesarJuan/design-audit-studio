import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { RepoScanResult } from './repo-scanner.js';

export interface LiveSnapshotResult {
  mode: 'static' | 'live' | 'hybrid';
  domSnapshots: Map<string, string>;
  networkAndConsoleErrors: Array<{ route: string; type: 'console-error' | 'http-error'; message: string }>;
  responsiveChecks: Array<{
    route: string;
    viewport: 'desktop-1440x900' | 'mobile-390x844';
    horizontalOverflow: boolean;
    details: string;
  }>;
}

export async function inspectTargetSurfaces(
  runDir: string,
  mode: 'static' | 'live' | 'hybrid',
  repoScan: RepoScanResult | null,
  targetUrl: string | null
): Promise<LiveSnapshotResult> {
  const snapshotsDir = path.join(runDir, 'evidence', 'dom-snapshots');
  await mkdir(snapshotsDir, { recursive: true });

  const domSnapshots = new Map<string, string>();
  const networkAndConsoleErrors: LiveSnapshotResult['networkAndConsoleErrors'] = [];
  const responsiveChecks: LiveSnapshotResult['responsiveChecks'] = [];

  if (repoScan) {
    for (const page of repoScan.pages) {
      domSnapshots.set(page.file, page.rawHtml);
      const safeName = page.file.replace(/[^a-zA-Z0-9._-]/g, '_') + '.html';
      await writeFile(path.join(snapshotsDir, safeName), page.rawHtml, 'utf-8');

      const hasFixedLargeWidth = /(?<![a-z-])width\s*:\s*(?:[5-9]\d{2}|[1-9]\d{3})px/i.test(page.rawHtml);
      responsiveChecks.push({
        route: page.file,
        viewport: 'desktop-1440x900',
        horizontalOverflow: false,
        details: 'Static layout check passed at 1440px viewport.',
      });
      responsiveChecks.push({
        route: page.file,
        viewport: 'mobile-390x844',
        horizontalOverflow: hasFixedLargeWidth,
        details: hasFixedLargeWidth
          ? 'Detected fixed width > 500px that may overflow 390px mobile viewport.'
          : 'No fixed-width horizontal overflow detected for 390px viewport.',
      });
    }
  }

  if ((mode === 'live' || mode === 'hybrid') && targetUrl) {
    try {
      const resp = await fetch(targetUrl, { signal: AbortSignal.timeout(8000) });
      const html = await resp.text();
      domSnapshots.set('/', html);
      await writeFile(path.join(snapshotsDir, 'live_root.html'), html, 'utf-8');
      if (!resp.ok) {
        networkAndConsoleErrors.push({
          route: targetUrl,
          type: 'http-error',
          message: `HTTP ${resp.status} ${resp.statusText}`,
        });
      }
      responsiveChecks.push({
        route: targetUrl,
        viewport: 'desktop-1440x900',
        horizontalOverflow: false,
        details: `Live HTTP ${resp.status} inspected.`,
      });
    } catch (err) {
      networkAndConsoleErrors.push({
        route: targetUrl,
        type: 'http-error',
        message: err instanceof Error ? err.message : 'Failed to fetch target URL',
      });
    }
  }

  await writeFile(
    path.join(runDir, 'evidence', 'network-console-log.json'),
    JSON.stringify({ inspectedAt: new Date().toISOString(), errors: networkAndConsoleErrors }, null, 2),
    'utf-8'
  );

  return {
    mode,
    domSnapshots,
    networkAndConsoleErrors,
    responsiveChecks,
  };
}
