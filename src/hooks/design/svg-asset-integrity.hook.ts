import type { DeterministicHook, HookErrorDetail, HookResult } from '../hook-runner.js';

export interface SvgAssetEntry {
  filePath: string;
  content: string;
  kind: 'logo' | 'icon';
}

export interface SvgAssetIntegrityInput {
  assets: SvgAssetEntry[];
  maxLogoBytes?: number;
  maxIconBytes?: number;
}

export class SvgAssetIntegrityHook implements DeterministicHook<SvgAssetIntegrityInput> {
  readonly name = 'svg-asset-integrity' as const;

  async run(phase: string, input: SvgAssetIntegrityInput): Promise<HookResult> {
    const errors: HookErrorDetail[] = [];
    const maxLogo = input.maxLogoBytes ?? 65536;
    const maxIcon = input.maxIconBytes ?? 8192;

    for (const asset of input.assets) {
      const trimmed = asset.content.trim();
      if (!trimmed.startsWith('<svg') || !trimmed.includes('</svg>')) {
        errors.push({
          code: 'INVALID_SVG_XML',
          message: `File "${asset.filePath}" is not a valid closed <svg> document.`,
          path: asset.filePath,
        });
        continue;
      }
      if (!/\bviewBox\s*=\s*["'][^"']+["']/i.test(trimmed)) {
        errors.push({
          code: 'MISSING_SVG_VIEWBOX',
          message: `SVG "${asset.filePath}" is missing explicit viewBox attribute.`,
          path: asset.filePath,
        });
      }
      if (/<script\b|\bon[a-z]+\s*=/i.test(trimmed)) {
        errors.push({
          code: 'SVG_SCRIPT_XSS_FORBIDDEN',
          message: `SVG "${asset.filePath}" contains forbidden <script> or inline event handler.`,
          path: asset.filePath,
        });
      }
      if (!/(?:aria-hidden|aria-label|<title\b)/i.test(trimmed)) {
        errors.push({
          code: 'SVG_MISSING_A11Y',
          message: `SVG "${asset.filePath}" lacks aria-hidden, aria-label, or <title>.`,
          path: asset.filePath,
        });
      }
      const bytes = Buffer.byteLength(trimmed, 'utf-8');
      const limit = asset.kind === 'logo' ? maxLogo : maxIcon;
      if (bytes > limit) {
        errors.push({
          code: 'SVG_BUDGET_EXCEEDED',
          message: `SVG "${asset.filePath}" (${bytes} bytes) exceeds ${limit} byte budget.`,
          path: asset.filePath,
        });
      }
    }

    return {
      hookName: this.name,
      phase,
      passed: errors.length === 0,
      timestamp: new Date().toISOString(),
      errors,
      metrics: { checkedSvgs: input.assets.length },
    };
  }
}
