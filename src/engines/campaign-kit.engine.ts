import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { CanvaBridge } from '../bridges/canva.bridge.js';
import type { DesignBrief } from '../contracts/design-brief.schema.js';
import type { DtcgTokens } from '../contracts/design-tokens.schema.js';
import type { CampaignKit } from '../contracts/reel-campaign.schema.js';
import { rasterizeSvgToPng } from './logo-vector.engine.js';

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export async function runCampaignKitEngine(outDir: string, brief: DesignBrief, tokens: DtcgTokens): Promise<CampaignKit> {
  const slug = brief.projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'campaign';
  const campDir = path.join(outDir, 'campaigns', slug);
  const slidesDir = path.join(campDir, 'slides');
  await mkdir(slidesDir, { recursive: true });

  const bg = String(tokens.color.dark['bg']?.$value ?? '#0F1117');
  const fg = String(tokens.color.dark['textPrimary']?.$value ?? '#F8FAFC');
  const accent = String(tokens.color.dark['brand']?.$value ?? '#60A5FA');

  // 1. OpenGraph 1200x630
  const ogSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630">
    <rect width="1200" height="630" fill="${bg}"/>
    <rect x="80" y="96" width="1040" height="3" fill="${accent}"/>
    <text x="80" y="270" fill="${fg}" font-family="sans-serif" font-size="62" font-weight="700">${esc(brief.projectName)}</text>
    <text x="80" y="345" fill="${fg}" font-family="sans-serif" font-size="28" opacity="0.82">${esc(brief.summary.slice(0, 74))}</text>
  </svg>`;
  const ogImagePath = path.join(campDir, 'og-card.png');
  await rasterizeSvgToPng(ogSvg, ogImagePath, 1200);

  // 2. Social Carousel 1080x1350 (3 slides)
  const slideContents = [
    { headline: brief.projectName, caption: brief.summary.slice(0, 68) },
    { headline: 'Principio clave', caption: brief.designInvariants[0] ?? 'Arquitectura limpia' },
    { headline: 'Audiencia objetivo', caption: brief.targetAudience.slice(0, 68) },
  ];
  const carouselSlidePaths: string[] = [];
  for (let i = 0; i < slideContents.length; i++) {
    const s = slideContents[i]!;
    const slideSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1350" width="1080" height="1350">
      <rect width="1080" height="1350" fill="${bg}"/>
      <rect x="90" y="160" width="900" height="3" fill="${accent}"/>
      <text x="90" y="540" fill="${fg}" font-family="sans-serif" font-size="66" font-weight="700">${esc(s.headline)}</text>
      <text x="90" y="640" fill="${fg}" font-family="sans-serif" font-size="34" opacity="0.85">${esc(s.caption)}</text>
    </svg>`;
    const slidePng = path.join(slidesDir, `slide-${i + 1}.png`);
    await rasterizeSvgToPng(slideSvg, slidePng, 1080);
    carouselSlidePaths.push(slidePng);
  }

  // 3. Web Banner 1200x300
  const bannerSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 300" width="1200" height="300">
    <rect width="1200" height="300" fill="${bg}"/>
    <rect x="60" y="50" width="1080" height="2" fill="${accent}"/>
    <text x="60" y="155" fill="${fg}" font-family="sans-serif" font-size="46" font-weight="700">${esc(brief.projectName)}</text>
    <text x="60" y="210" fill="${accent}" font-family="monospace" font-size="22">${esc(brief.vertical)}</text>
  </svg>`;
  const bannerPath = path.join(campDir, 'banner-1200x300.png');
  await rasterizeSvgToPng(bannerSvg, bannerPath, 1200);

  // 4. Responsive Email HTML (CAN-SPAM compliant unsubscribe footer)
  const emailHtmlPath = path.join(campDir, 'email.html');
  const emailHtml = `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>${esc(brief.projectName)}</title></head>
  <body style="margin:0;padding:24px;background:#F9FAFB;color:#0F1117;font-family:system-ui,sans-serif;">
    <table role="presentation" style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #CBD5E1;padding:24px;">
      <tr><td><h1 style="margin:0 0 12px;font-size:26px;">${esc(brief.projectName)}</h1>
      <p style="margin:0 0 16px;line-height:1.5;">${esc(brief.summary)}</p>
      <p style="margin:0 0 24px;"><a href="https://example.com" style="display:inline-block;padding:12px 20px;background:#1E3A8A;color:#FFFFFF;text-decoration:none;font-weight:600;">Conocer más</a></p>
      <hr style="border:0;border-top:1px solid #CBD5E1;margin:20px 0;">
      <p style="font-size:12px;color:#475569;">Si no deseas recibir más comunicaciones, puedes <a href="#unsubscribe">cancelar tu suscripción (unsubscribe)</a> en cualquier momento.</p>
      </td></tr>
    </table>
  </body></html>`;
  await writeFile(emailHtmlPath, emailHtml, 'utf-8');

  const canvaRes = await new CanvaBridge().exportPayload(outDir, { brief, slides: slideContents });

  return {
    slug,
    ogImagePath,
    carouselSlidePaths,
    bannerPaths: [bannerPath],
    emailHtmlPath,
    canvaAutofillJsonPath: canvaRes.outputFiles[0]!,
  };
}
