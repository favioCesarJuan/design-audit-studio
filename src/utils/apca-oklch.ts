import { contrastRatio, parseColor, type RgbColor } from './wcag-contrast.js';

export interface OklchColor {
  l: number; // 0..1
  c: number; // 0..0.4
  h: number; // 0..360
}

export type ColorHarmony = 'monochromatic' | 'analogous' | 'split-complementary' | 'triadic-restrained';

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function srgbToLinear(c255: number): number {
  const c = c255 / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function linearToSrgb255(lin: number): number {
  const clamped = clamp01(lin);
  const s = clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  return Math.round(clamp01(s) * 255);
}

export function rgbToHex(rgb: RgbColor): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(rgb.r)}${toHex(rgb.g)}${toHex(rgb.b)}`;
}

export function hexToRgb(hex: string): RgbColor {
  const parsed = parseColor(hex);
  if (!parsed) {
    throw new Error(`Invalid hex color: "${hex}"`);
  }
  return parsed;
}

export function rgbToOklch(rgb: RgbColor): OklchColor {
  const r = srgbToLinear(rgb.r);
  const g = srgbToLinear(rgb.g);
  const b = srgbToLinear(rgb.b);

  const l_ = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m_ = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s_ = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);

  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const a = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const bOk = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;

  const C = Math.hypot(a, bOk);
  let h = (Math.atan2(bOk, a) * 180) / Math.PI;
  if (h < 0) h += 360;

  return {
    l: Number(clamp01(L).toFixed(4)),
    c: Number(Math.max(0, C).toFixed(4)),
    h: Number((C < 0.0001 ? 0 : h).toFixed(2)),
  };
}

function oklchToLinearRgb(oklch: OklchColor): { r: number; g: number; b: number } {
  const rad = (oklch.h * Math.PI) / 180;
  const a = oklch.c * Math.cos(rad);
  const b = oklch.c * Math.sin(rad);

  const l_ = oklch.l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = oklch.l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = oklch.l - 0.0894841775 * a - 1.291485548 * b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  return {
    r: +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    g: -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    b: -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  };
}

function inGamut(lin: { r: number; g: number; b: number }): boolean {
  const eps = -0.001;
  return lin.r >= eps && lin.r <= 1.001 && lin.g >= eps && lin.g <= 1.001 && lin.b >= eps && lin.b <= 1.001;
}

/** Converts OKLCH to sRGB Hex using binary-search chroma reduction for gamut safety. */
export function oklchToHex(oklch: OklchColor): string {
  const targetL = clamp01(oklch.l);
  let low = 0;
  let high = Math.max(0, oklch.c);
  let best = oklchToLinearRgb({ l: targetL, c: 0, h: oklch.h });

  const full = oklchToLinearRgb({ l: targetL, c: high, h: oklch.h });
  if (inGamut(full)) {
    best = full;
  } else {
    for (let i = 0; i < 16; i++) {
      const mid = (low + high) / 2;
      const cand = oklchToLinearRgb({ l: targetL, c: mid, h: oklch.h });
      if (inGamut(cand)) {
        best = cand;
        low = mid;
      } else {
        high = mid;
      }
    }
  }

  return rgbToHex({
    r: linearToSrgb255(best.r),
    g: linearToSrgb255(best.g),
    b: linearToSrgb255(best.b),
  });
}

export function generateOklchScale(baseHex: string): Record<string, string> {
  const base = rgbToOklch(hexToRgb(baseHex));
  const steps: Array<[string, number, number]> = [
    ['50', 0.97, 0.18],
    ['100', 0.93, 0.28],
    ['200', 0.86, 0.45],
    ['300', 0.76, 0.68],
    ['400', 0.66, 0.88],
    ['500', 0.56, 1.0],
    ['600', 0.48, 0.96],
    ['700', 0.40, 0.86],
    ['800', 0.31, 0.72],
    ['900', 0.23, 0.56],
    ['950', 0.15, 0.42],
  ];
  const scale: Record<string, string> = {};
  for (const [step, l, cMult] of steps) {
    scale[step] = oklchToHex({ l, c: base.c * cMult, h: base.h });
  }
  return scale;
}

export function deriveHarmonyHues(baseHue: number, harmony: ColorHarmony): { primary: number; secondary: number; accent: number } {
  const norm = (deg: number) => ((deg % 360) + 360) % 360;
  if (harmony === 'monochromatic') {
    return { primary: norm(baseHue), secondary: norm(baseHue + 6), accent: norm(baseHue) };
  }
  if (harmony === 'analogous') {
    return { primary: norm(baseHue), secondary: norm(baseHue + 28), accent: norm(baseHue - 28) };
  }
  if (harmony === 'split-complementary') {
    return { primary: norm(baseHue), secondary: norm(baseHue + 150), accent: norm(baseHue + 210) };
  }
  return { primary: norm(baseHue), secondary: norm(baseHue + 120), accent: norm(baseHue + 240) };
}

/**
 * APCA W3 (0.0.98G) perceptual luminance contrast algorithm.
 * Returns signed Lc (-108..+106); dark-on-light is positive, light-on-dark is negative.
 */
export function apcaContrast(fgHex: string, bgHex: string): number {
  const fg = hexToRgb(fgHex);
  const bg = hexToRgb(bgHex);

  const lum = (rgb: RgbColor) =>
    0.2126729 * Math.pow(rgb.r / 255, 2.4) +
    0.7151522 * Math.pow(rgb.g / 255, 2.4) +
    0.0721750 * Math.pow(rgb.b / 255, 2.4);

  const softClamp = (y: number) => (y > 0.022 ? y : y + Math.pow(0.022 - y, 1.414));

  const yTxt = softClamp(lum(fg));
  const yBg = softClamp(lum(bg));

  if (Math.abs(yBg - yTxt) < 0.0005) return 0;

  let sapc = 0;
  if (yBg > yTxt) {
    sapc = (Math.pow(yBg, 0.56) - Math.pow(yTxt, 0.57)) * 1.14;
    return Number(((sapc < 0.1 ? 0 : sapc - 0.027) * 100).toFixed(1));
  }
  sapc = (Math.pow(yBg, 0.65) - Math.pow(yTxt, 0.62)) * 1.14;
  return Number(((sapc > -0.1 ? 0 : sapc + 0.027) * 100).toFixed(1));
}

/** Adjusts foreground OKLCH lightness until both WCAG AA and APCA thresholds pass. */
export function tuneLightnessForContrast(
  fgHex: string,
  bgHex: string,
  minWcag = 4.5,
  minApcaLc = 60
): string {
  const bgOklch = rgbToOklch(hexToRgb(bgHex));
  const fgOklch = rgbToOklch(hexToRgb(fgHex));
  const goDarker = bgOklch.l > 0.52;

  let curHex = fgHex;
  let curL = fgOklch.l;
  for (let i = 0; i < 45; i++) {
    const wcag = contrastRatio(curHex, bgHex);
    const lc = Math.abs(apcaContrast(curHex, bgHex));
    if (wcag >= minWcag && lc >= minApcaLc) {
      return curHex;
    }
    curL = goDarker ? Math.max(0.05, curL - 0.025) : Math.min(0.98, curL + 0.025);
    curHex = oklchToHex({ l: curL, c: fgOklch.c * (curL < 0.18 || curL > 0.92 ? 0.65 : 1), h: fgOklch.h });
  }
  return goDarker ? '#0F1117' : '#F8FAFC';
}
