import { readFile } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { resolveSafePath } from './fs-safe.js';

export const WORKBENCH_MIME_MAP: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.mp4': 'video/mp4',
  '.gif': 'image/gif',
  '.srt': 'text/plain; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

export function startWorkbenchServer(runDir: string, port = 4173): Promise<{ server: http.Server; url: string; port: number }> {
  const rootDir = path.resolve(runDir);
  const server = http.createServer(async (req, res) => {
    try {
      const reqPath = (req.url ?? '/').split('?')[0] ?? '/';
      const rel = reqPath === '/' ? 'workbench/index.html' : reqPath.replace(/^\/+/, '');
      const fullPath = resolveSafePath(rootDir, rel);
      const ext = path.extname(fullPath).toLowerCase();
      const body = await readFile(fullPath);
      res.writeHead(200, {
        'Content-Type': WORKBENCH_MIME_MAP[ext] ?? 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      res.end(body);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end('Not found');
    }
  });

  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => {
      const address = server.address();
      const boundPort = typeof address === 'object' && address ? address.port : port;
      resolve({ server, url: `http://127.0.0.1:${boundPort}/`, port: boundPort });
    });
  });
}
