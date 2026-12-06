import { access, copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { logger } from '../logger.js';

export type PackDeployTarget = 'netlify' | 'vercel' | 'static';

export interface PackCommandArgs {
  runDir?: string;
  variant?: string;
  out?: string;
  target?: PackDeployTarget;
}

const FAVICON_CANDIDATES = ['favicon.svg', 'favicon-32x32.png', 'apple-touch-icon.png', 'favicon.ico'];

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function runPackCommand(args: PackCommandArgs): Promise<number> {
  if (!args.runDir || !args.out) {
    logger.error('Uso: das pack --run-dir <dir> --variant <a|b|c|nombre> --out <dest> [--target netlify|vercel|static]');
    return 1;
  }

  const runRoot = path.resolve(args.runDir);
  const variantName = args.variant ?? 'a';
  const variantDir = path.join(runRoot, 'variants', variantName);
  const entryHtmlPath = path.join(variantDir, 'index.html');
  if (!(await fileExists(entryHtmlPath))) {
    logger.error(`No se encontró variante en "${entryHtmlPath}".`);
    return 1;
  }

  const outDir = path.resolve(args.out);
  const outAssetsDir = path.join(outDir, 'assets');
  await mkdir(outAssetsDir, { recursive: true });

  const rawHtml = await readFile(entryHtmlPath, 'utf-8');
  const cssPath = path.join(variantDir, 'styles.css');
  const hasCss = await fileExists(cssPath);
  const rawCss = hasCss ? await readFile(cssPath, 'utf-8') : '';

  const referencedAssets = new Set<string>();
  const assetRefRe = /(?:\.\.\/)+assets\/([a-zA-Z0-9._/-]+)/g;
  for (const source of [rawHtml, rawCss]) {
    let m: RegExpExecArray | null;
    assetRefRe.lastIndex = 0;
    while ((m = assetRefRe.exec(source)) !== null) {
      if (m[1]) referencedAssets.add(m[1]);
    }
  }

  let copiedAssets = 0;
  for (const relAsset of referencedAssets) {
    const srcAsset = path.join(runRoot, 'assets', relAsset);
    if (await fileExists(srcAsset)) {
      const dstAsset = path.join(outAssetsDir, relAsset);
      await mkdir(path.dirname(dstAsset), { recursive: true });
      await copyFile(srcAsset, dstAsset);
      copiedAssets++;
    }
  }

  const rewrittenHtml = rawHtml.replace(/(?:\.\.\/)+assets\//g, './assets/');
  await writeFile(path.join(outDir, 'index.html'), rewrittenHtml, 'utf-8');

  if (hasCss) {
    const rewrittenCss = rawCss.replace(/(?:\.\.\/)+assets\//g, './assets/');
    await writeFile(path.join(outDir, 'styles.css'), rewrittenCss, 'utf-8');
  }

  for (const fav of FAVICON_CANDIDATES) {
    const srcFav = path.join(variantDir, fav);
    if (await fileExists(srcFav)) {
      await copyFile(srcFav, path.join(outDir, fav));
    }
  }

  const target: PackDeployTarget = args.target ?? 'netlify';
  if (target === 'netlify') {
    const netlifyToml = [
      '[build]',
      '  publish = "."',
      '',
      '[[headers]]',
      '  for = "/*"',
      '  [headers.values]',
      '    X-Content-Type-Options = "nosniff"',
      '    Referrer-Policy = "strict-origin-when-cross-origin"',
      '',
      '[[headers]]',
      '  for = "/assets/*"',
      '  [headers.values]',
      '    Cache-Control = "public, max-age=31536000, immutable"',
      '',
    ].join('\n');
    await writeFile(path.join(outDir, 'netlify.toml'), netlifyToml, 'utf-8');
  } else if (target === 'vercel') {
    await writeFile(
      path.join(outDir, 'vercel.json'),
      JSON.stringify({ cleanUrls: true, trailingSlash: false }, null, 2),
      'utf-8'
    );
  }

  logger.info(`Paquete "${variantName}" listo para despliegue (${target}) -> ${outDir} (${copiedAssets} assets copiados)`);
  return 0;
}
