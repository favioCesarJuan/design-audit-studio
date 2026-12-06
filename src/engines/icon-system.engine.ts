import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { optimize } from 'svgo';
import type { IconAsset, IconSet, ImageryBrief } from '../contracts/brand-assets.schema.js';
import type { DesignBrief } from '../contracts/design-brief.schema.js';

const ICON_PATHS: Record<string, string> = {
  grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
  layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/>',
  sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  compass: '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  code: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
};

export async function runIconSystemEngine(outDir: string, brief: DesignBrief): Promise<{ iconSet: IconSet; imageryBrief: ImageryBrief }> {
  const iconsDir = path.join(outDir, 'assets', 'icons');
  await mkdir(iconsDir, { recursive: true });

  const strokeWidth = 1.75;
  const viewBox = '0 0 24 24';
  const icons: IconAsset[] = [];
  const symbols: string[] = [];

  for (const [name, body] of Object.entries(ICON_PATHS)) {
    const rawSvg =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
    const optimized = optimize(rawSvg, { multipass: true, plugins: ['preset-default'] }).data;
    const svgPath = path.join(iconsDir, `${name}.svg`);
    await writeFile(svgPath, optimized, 'utf-8');
    icons.push({
      name,
      svgPath,
      bytes: Buffer.byteLength(optimized, 'utf-8'),
      viewBox,
    });
    symbols.push(`<symbol id="icon-${name}" viewBox="${viewBox}" fill="none" stroke="currentColor" stroke-width="${strokeWidth}">${body}</symbol>`);
  }

  const spritePath = path.join(iconsDir, 'sprite.svg');
  await writeFile(spritePath, `<svg xmlns="http://www.w3.org/2000/svg" style="display:none">${symbols.join('')}</svg>`, 'utf-8');

  const imageryBrief: ImageryBrief = {
    artDirectionPrompt: `Editorial photography and clean technical visuals for ${brief.projectName} (${brief.vertical}), personality ${brief.brandPersonality}, avoiding generic AI neon gradients.`,
    slots: [
      {
        slotId: 'hero-visual',
        aspectRatio: '16:9',
        purpose: 'Key visual principal del producto sin texto superpuesto',
        recommendedTool: 'image-generator',
        prompt: `Minimalist architectural composition representing ${brief.summary}, clean directional studio lighting, neutral surfaces.`,
      },
      {
        slotId: 'social-campaign-bg',
        aspectRatio: '4:5',
        purpose: 'Fondo limpio para carrusel de campaña en Canva',
        recommendedTool: 'canva',
        prompt: `Structured editorial texture aligned with ${brief.brandPersonality} for ${brief.projectName}.`,
      },
    ],
  };

  await writeFile(path.join(outDir, 'assets', 'imagery-manifest.json'), JSON.stringify(imageryBrief, null, 2), 'utf-8');

  return {
    iconSet: { strokeWidth, viewBox, icons, spritePath },
    imageryBrief,
  };
}

export async function optimizeRasterToWebpAndAvif(inputPath: string, outDir: string, baseName: string): Promise<{ webpPath: string; avifPath: string }> {
  await mkdir(outDir, { recursive: true });
  const webpPath = path.join(outDir, `${baseName}.webp`);
  const avifPath = path.join(outDir, `${baseName}.avif`);
  await sharp(inputPath).webp({ quality: 88 }).toFile(webpPath);
  await sharp(inputPath).avif({ quality: 65 }).toFile(avifPath);
  return { webpPath, avifPath };
}
