import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import { optimize } from 'svgo';
import type { LogoPackage, LogoProposal } from '../contracts/brand-assets.schema.js';
import type { DesignBrief } from '../contracts/design-brief.schema.js';
import { detectMediaBinaries, runSafeBinary } from '../utils/media-cli.js';

function optimizeSvg(rawSvg: string): string {
  const res = optimize(rawSvg, {
    multipass: true,
    plugins: ['preset-default'],
  });
  return res.data;
}

function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return ((words[0]?.[0] ?? 'A') + (words[1]?.[0] ?? 'B')).toUpperCase();
  }
  return (name.slice(0, 2) || 'ST').toUpperCase();
}

function buildLogoSvg(
  type: LogoProposal['geometryType'],
  initials: string,
  projectName: string,
  fg: string,
  accent: string,
  markOnly = false
): string {
  const safeTitle = projectName.replace(/[<>&"']/g, '');
  if (type === 'monogram-grid') {
    const mark = `
      <rect x="8" y="8" width="48" height="48" fill="none" stroke="${fg}" stroke-width="2.5"/>
      <line x1="32" y1="8" x2="32" y2="56" stroke="${accent}" stroke-width="2"/>
      <line x1="8" y1="32" x2="56" y2="32" stroke="${accent}" stroke-width="2"/>
      <text x="32" y="38" fill="${fg}" font-family="monospace" font-size="18" font-weight="700" text-anchor="middle">${initials}</text>
    `;
    if (markOnly) {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="${safeTitle} isotipo"><title>${safeTitle}</title>${mark}</svg>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 64" role="img" aria-label="${safeTitle} logo"><title>${safeTitle}</title>${mark}<text x="72" y="40" fill="${fg}" font-family="sans-serif" font-size="22" font-weight="700">${safeTitle}</text></svg>`;
  }
  if (type === 'modular-emblem') {
    const mark = `
      <polygon points="32,6 56,19 56,45 32,58 8,45 8,19" fill="none" stroke="${fg}" stroke-width="2.5"/>
      <polygon points="32,16 46,24 46,40 32,48 18,40 18,24" fill="${accent}"/>
    `;
    if (markOnly) {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="${safeTitle} emblema"><title>${safeTitle}</title>${mark}</svg>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 64" role="img" aria-label="${safeTitle} logo"><title>${safeTitle}</title>${mark}<text x="72" y="40" fill="${fg}" font-family="sans-serif" font-size="22" font-weight="700">${safeTitle}</text></svg>`;
  }
  const mark = `
    <circle cx="32" cy="32" r="22" fill="none" stroke="${fg}" stroke-width="2.5"/>
    <rect x="24" y="24" width="16" height="16" fill="${accent}"/>
  `;
  if (markOnly) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="${safeTitle} marca"><title>${safeTitle}</title>${mark}</svg>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 64" role="img" aria-label="${safeTitle} logo"><title>${safeTitle}</title>${mark}<text x="72" y="39" fill="${fg}" font-family="serif" font-size="23" font-weight="700">${safeTitle}</text></svg>`;
}

export async function rasterizeSvgToPng(svgContent: string, pngPath: string, widthPx: number): Promise<void> {
  const resvg = new Resvg(svgContent, {
    fitTo: { mode: 'width', value: widthPx },
  });
  const pngBuffer = resvg.render().asPng();
  await sharp(pngBuffer).png({ compressionLevel: 9 }).toFile(pngPath);
}

export async function vectorizeBitmapToSvg(inputImagePath: string, outputSvgPath: string): Promise<string> {
  const bins = await detectMediaBinaries();
  if (!bins.convert || !bins.potrace) {
    throw new Error('Vectorization requires ImageMagick (convert) and potrace installed on PATH.');
  }
  const pbmPath = `${outputSvgPath}.tmp.pbm`;
  await runSafeBinary('convert', [inputImagePath, '-colorspace', 'Gray', '-threshold', '55%', pbmPath]);
  await runSafeBinary('potrace', [pbmPath, '-s', '-o', outputSvgPath]);
  return outputSvgPath;
}

export async function runLogoVectorEngine(
  outDir: string,
  brief: DesignBrief,
  brandColor: string,
  accentColor: string
): Promise<LogoPackage> {
  const brandDir = path.join(outDir, 'brand');
  const faviconPackDir = path.join(brandDir, 'favicons');
  await mkdir(faviconPackDir, { recursive: true });

  const initials = initialsOf(brief.projectName);
  const specs: Array<{ id: string; conceptName: string; geometryType: LogoProposal['geometryType'] }> = [
    { id: 'logo-a', conceptName: 'Grilla Constructiva', geometryType: 'monogram-grid' },
    { id: 'logo-b', conceptName: 'Emblema Modular', geometryType: 'modular-emblem' },
    { id: 'logo-c', conceptName: 'Marca Editorial', geometryType: 'editorial-wordmark' },
  ];

  const proposals: LogoProposal[] = [];

  for (const spec of specs) {
    const dir = path.join(brandDir, spec.id);
    await mkdir(dir, { recursive: true });

    const primarySvg = optimizeSvg(buildLogoSvg(spec.geometryType, initials, brief.projectName, brandColor, accentColor, false));
    const monoDarkSvg = optimizeSvg(buildLogoSvg(spec.geometryType, initials, brief.projectName, '#0F1117', '#0F1117', false));
    const monoLightSvg = optimizeSvg(buildLogoSvg(spec.geometryType, initials, brief.projectName, '#F8FAFC', '#F8FAFC', false));
    const markOnlySvg = optimizeSvg(buildLogoSvg(spec.geometryType, initials, brief.projectName, brandColor, accentColor, true));

    const primarySvgPath = path.join(dir, 'primary.svg');
    const monoDarkSvgPath = path.join(dir, 'mono-dark.svg');
    const monoLightSvgPath = path.join(dir, 'mono-light.svg');
    const markOnlySvgPath = path.join(dir, 'mark-only.svg');

    await Promise.all([
      writeFile(primarySvgPath, primarySvg, 'utf-8'),
      writeFile(monoDarkSvgPath, monoDarkSvg, 'utf-8'),
      writeFile(monoLightSvgPath, monoLightSvg, 'utf-8'),
      writeFile(markOnlySvgPath, markOnlySvg, 'utf-8'),
    ]);

    const png512 = path.join(dir, 'primary-512.png');
    const pngMark192 = path.join(dir, 'mark-192.png');
    await rasterizeSvgToPng(primarySvg, png512, 512);
    await rasterizeSvgToPng(markOnlySvg, pngMark192, 192);

    if (spec.id === 'logo-a') {
      await rasterizeSvgToPng(markOnlySvg, path.join(faviconPackDir, 'favicon-32.png'), 32);
      await rasterizeSvgToPng(markOnlySvg, path.join(faviconPackDir, 'apple-touch-180.png'), 180);
      await writeFile(path.join(faviconPackDir, 'favicon.svg'), markOnlySvg, 'utf-8');
    }

    proposals.push({
      id: spec.id,
      conceptName: spec.conceptName,
      geometryType: spec.geometryType,
      primarySvgPath,
      monoDarkSvgPath,
      monoLightSvgPath,
      markOnlySvgPath,
      pngExports: [png512, pngMark192],
      bytesOptimized: Buffer.byteLength(primarySvg, 'utf-8'),
    });
  }

  const constructionSheetHtmlPath = path.join(brandDir, 'logo-construction-sheet.html');
  const sheetHtml = [
    `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>Hoja de Construcción - ${brief.projectName}</title>`,
    `<style>body{font-family:system-ui,sans-serif;background:#F9FAFB;color:#0F1117;margin:2rem;}`,
    `.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:1.5rem;}`,
    `.slot{border:1px solid #CBD5E1;padding:1.25rem;background:#FFFFFF;}`,
    `.dark-box{background:#0F1117;padding:1rem;margin-top:0.75rem;}</style></head>`,
    `<body><h1>Propuestas Vectoriales de Marca: ${brief.projectName}</h1><div class="grid">`,
    ...proposals.map(
      (p) =>
        `<div class="slot"><h2>${p.conceptName}</h2><p>Área de respeto mínima: 16px alrededor del isotipo.</p>` +
        `<img src="${p.id}/primary.svg" alt="${p.conceptName}" width="220">` +
        `<div class="dark-box"><img src="${p.id}/mono-light.svg" alt="${p.conceptName} monocromo claro" width="220"></div></div>`
    ),
    `</div></body></html>`,
  ].join('\n');

  await writeFile(constructionSheetHtmlPath, sheetHtml, 'utf-8');

  return {
    proposals,
    constructionSheetHtmlPath,
    faviconPackDir,
  };
}
