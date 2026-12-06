import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { LightingElevation } from '../contracts/design-tokens.schema.js';
import { hexToRgb, oklchToHex, rgbToOklch } from '../utils/apca-oklch.js';

export interface LightingShadowOutput {
  elevation: LightingElevation;
  elevationJsonPath: string;
  elevationCssPath: string;
}

export async function runLightingShadowEngine(
  outDir: string,
  lightSurfaceHex: string,
  darkSurfaceHex: string,
  lightAngleDeg = 135
): Promise<LightingShadowOutput> {
  const lightOklch = rgbToOklch(hexToRgb(lightSurfaceHex));
  const darkOklch = rgbToOklch(hexToRgb(darkSurfaceHex));
  const rad = (lightAngleDeg * Math.PI) / 180;
  const dirX = Math.cos(rad);
  const dirY = Math.sin(rad);

  const shadowHue = lightOklch.h;
  const levels = [0, 1, 2, 3, 4, 5].map((level) => {
    if (level === 0) {
      return {
        level,
        lightShadow: 'none',
        darkSurfaceHex,
        darkSpecularBorder: oklchToHex({ l: Math.min(0.45, darkOklch.l + 0.08), c: darkOklch.c, h: darkOklch.h }),
      };
    }
    const ox1 = (dirX * level * 0.5).toFixed(1);
    const oy1 = Math.max(1, Math.abs(dirY) * level * 1.2).toFixed(1);
    const blur1 = (level * 2.2).toFixed(1);
    const oy2 = Math.max(2, Math.abs(dirY) * level * 3.8).toFixed(1);
    const blur2 = (level * 7.5).toFixed(1);

    const alpha1 = Math.min(0.14, 0.04 + level * 0.018).toFixed(3);
    const alpha2 = Math.min(0.12, 0.03 + level * 0.015).toFixed(3);

    const lightShadow =
      `0 ${oy1}px ${blur1}px oklch(0.22 0.02 ${shadowHue.toFixed(0)} / ${alpha1}), ` +
      `${ox1}px ${oy2}px ${blur2}px oklch(0.18 0.025 ${shadowHue.toFixed(0)} / ${alpha2})`;

    return {
      level,
      lightShadow,
      darkSurfaceHex: oklchToHex({ l: Math.min(0.32, darkOklch.l + level * 0.026), c: darkOklch.c, h: darkOklch.h }),
      darkSpecularBorder: oklchToHex({ l: Math.min(0.48, darkOklch.l + 0.12 + level * 0.02), c: darkOklch.c, h: darkOklch.h }),
    };
  });

  const elevation: LightingElevation = {
    lightAngleDeg,
    tintHueOklch: Number(shadowHue.toFixed(1)),
    levels,
  };

  const tokensDir = path.join(outDir, 'tokens');
  await mkdir(tokensDir, { recursive: true });
  const elevationJsonPath = path.join(tokensDir, 'elevation.tokens.json');
  const elevationCssPath = path.join(tokensDir, 'elevation.css');

  await writeFile(elevationJsonPath, JSON.stringify(elevation, null, 2), 'utf-8');

  const css = [
    `/* Layered OKLCH Shadows (Light) & Luminance+Specular Elevation (Dark) */`,
    `:root {`,
    ...levels.map((lv) => `  --studio-shadow-z${lv.level}: ${lv.lightShadow};`),
    `}`,
    ``,
    `[data-theme="dark"] {`,
    ...levels.map((lv) => `  --studio-surface-z${lv.level}: ${lv.darkSurfaceHex};`),
    ...levels.map((lv) => `  --studio-specular-z${lv.level}: inset 0 1px 0 ${lv.darkSpecularBorder};`),
    `}`,
  ].join('\n');

  await writeFile(elevationCssPath, css, 'utf-8');
  return { elevation, elevationJsonPath, elevationCssPath };
}
