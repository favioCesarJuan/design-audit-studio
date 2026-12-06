import { access, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { AiVideoBridge } from '../bridges/ai-video.bridge.js';
import type { DesignBrief } from '../contracts/design-brief.schema.js';
import type { DtcgTokens } from '../contracts/design-tokens.schema.js';
import type { ReelRenderResult, ReelStoryboard, VideoFormat } from '../contracts/reel-campaign.schema.js';
import { detectPreferredVideoEncoder, probeVideoFile, runSafeBinary } from '../utils/media-cli.js';
import { rasterizeSvgToPng } from './logo-vector.engine.js';

const execFileAsync = promisify(execFile);

function formatSrtTime(sec: number): string {
  const ms = Math.round((sec % 1) * 1000);
  const totalS = Math.floor(sec);
  const s = totalS % 60;
  const m = Math.floor(totalS / 60) % 60;
  const h = Math.floor(totalS / 3600);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function buildReelStoryboard(brief: DesignBrief, format: VideoFormat = '9x16', durationScale = 1): ReelStoryboard {
  const dims =
    format === '9x16'
      ? { width: 1080, height: 1920 }
      : format === '1x1'
        ? { width: 1080, height: 1080 }
        : { width: 1920, height: 1080 };

  const scenes: ReelStoryboard['scenes'] = [
    {
      sceneIndex: 0,
      role: 'hook',
      durationSec: Number((2.5 * durationScale).toFixed(2)),
      headline: brief.projectName,
      captionText: `${brief.projectName}: diseño sin plantillas genéricas`,
      visualCue: 'Titular tipográfico de alto contraste y entrada direccional',
    },
    {
      sceneIndex: 1,
      role: 'showcase',
      durationSec: Number((3.5 * durationScale).toFixed(2)),
      headline: 'Arquitectura y tokens calibrados',
      captionText: brief.summary.slice(0, 90),
      visualCue: 'Muestra de variantes A/B/C y contraste APCA/WCAG',
    },
    {
      sceneIndex: 2,
      role: 'cta',
      durationSec: Number((2.5 * durationScale).toFixed(2)),
      headline: 'Explora el sistema completo',
      captionText: `Diseñado para ${brief.targetAudience.slice(0, 65)}`,
      visualCue: 'Cierre de marca con isotipo vectorial limpio',
    },
  ];

  const totalDurationSec = Number(scenes.reduce((acc, s) => acc + s.durationSec, 0).toFixed(2));
  const slug = brief.projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'reel';

  return {
    slug,
    format,
    width: dims.width,
    height: dims.height,
    fps: 30,
    totalDurationSec,
    scenes,
  };
}

export function buildSrtCaptions(storyboard: ReelStoryboard): string {
  let cursor = 0;
  return storyboard.scenes
    .map((sc, idx) => {
      const start = cursor;
      const end = cursor + sc.durationSec;
      cursor = end;
      return `${idx + 1}\n${formatSrtTime(start)} --> ${formatSrtTime(end)}\n${sc.captionText}\n`;
    })
    .join('\n');
}

function escapeXml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function buildSceneSvg(storyboard: ReelStoryboard, sceneIdx: number, bg: string, fg: string, accent: string): string {
  const sc = storyboard.scenes[sceneIdx]!;
  const w = storyboard.width;
  const h = storyboard.height;
  const titleSize = Math.round(w * 0.068);
  const subSize = Math.round(w * 0.036);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
    <rect width="${w}" height="${h}" fill="${bg}" />
    <rect x="${Math.round(w * 0.08)}" y="${Math.round(h * 0.16)}" width="${Math.round(w * 0.84)}" height="2" fill="${accent}" />
    <text x="${Math.round(w * 0.08)}" y="${Math.round(h * 0.42)}" fill="${fg}" font-family="sans-serif" font-size="${titleSize}" font-weight="700">${escapeXml(sc.headline)}</text>
    <text x="${Math.round(w * 0.08)}" y="${Math.round(h * 0.50)}" fill="${accent}" font-family="monospace" font-size="${subSize}">${escapeXml(sc.role.toUpperCase())} / ${sc.durationSec}s</text>
    <text x="${Math.round(w * 0.08)}" y="${Math.round(h * 0.62)}" fill="${fg}" font-family="sans-serif" font-size="${subSize}" opacity="0.88">${escapeXml(sc.captionText.slice(0, 56))}</text>
  </svg>`;
}

export async function runReelProductionEngine(
  outDir: string,
  brief: DesignBrief,
  tokens: DtcgTokens,
  options: { format?: VideoFormat; engine?: 'auto' | 'remotion' | 'ffmpeg'; durationScale?: number } = {}
): Promise<{ storyboard: ReelStoryboard; renderResult: ReelRenderResult }> {
  const storyboard = buildReelStoryboard(brief, options.format ?? '9x16', options.durationScale ?? 1);
  const reelDir = path.join(outDir, 'reels', storyboard.slug);
  const framesDir = path.join(reelDir, 'frames');
  await mkdir(framesDir, { recursive: true });

  const storyboardPath = path.join(reelDir, 'storyboard.json');
  const srtPath = path.join(reelDir, 'captions.srt');
  const mp4Path = path.join(reelDir, 'render.mp4');
  const gifPreviewPath = path.join(reelDir, 'preview.gif');

  await writeFile(storyboardPath, JSON.stringify(storyboard, null, 2), 'utf-8');
  await writeFile(srtPath, buildSrtCaptions(storyboard), 'utf-8');

  const aiBridgeRes = await new AiVideoBridge().exportPayload(outDir, { storyboard });
  const aiBrollPromptsPath = aiBridgeRes.outputFiles[0]!;

  const remotionEntry = path.resolve(process.cwd(), 'packages/video-studio/src/render-cli.mjs');
  const remotionNodeMods = path.resolve(process.cwd(), 'packages/video-studio/node_modules');
  let canUseRemotion = false;
  if (options.engine !== 'ffmpeg') {
    try {
      await access(remotionEntry);
      await access(remotionNodeMods);
      canUseRemotion = true;
    } catch {
      canUseRemotion = false;
    }
  }

  let engineUsed: ReelRenderResult['engineUsed'] = 'resvg-ffmpeg';
  if (canUseRemotion) {
    try {
      await execFileAsync('node', [remotionEntry, '--storyboard', storyboardPath, '--out', mp4Path], {
        timeout: 180000,
      });
      engineUsed = 'remotion-ffmpeg';
    } catch {
      canUseRemotion = false;
    }
  }

  if (!canUseRemotion) {
    const bg = String(tokens.color.dark['bg']?.$value ?? '#0F1117');
    const fg = String(tokens.color.dark['textPrimary']?.$value ?? '#F8FAFC');
    const accent = String(tokens.color.dark['brand']?.$value ?? '#60A5FA');

    const concatLines: string[] = [];
    for (let i = 0; i < storyboard.scenes.length; i++) {
      const sc = storyboard.scenes[i]!;
      const svg = buildSceneSvg(storyboard, i, bg, fg, accent);
      const pngPath = path.join(framesDir, `scene-${i}.png`);
      await rasterizeSvgToPng(svg, pngPath, storyboard.width);
      concatLines.push(`file '${pngPath.replace(/'/g, "'\\''")}'`);
      concatLines.push(`duration ${sc.durationSec}`);
    }
    const lastPng = path.join(framesDir, `scene-${storyboard.scenes.length - 1}.png`);
    concatLines.push(`file '${lastPng.replace(/'/g, "'\\''")}'`);

    const concatFile = path.join(framesDir, 'concat.txt');
    await writeFile(concatFile, concatLines.join('\n'), 'utf-8');

    const encoder = await detectPreferredVideoEncoder();
    const codecArgs =
      encoder === 'libx264'
        ? ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23']
        : encoder === 'libopenh264'
          ? ['-c:v', 'libopenh264', '-b:v', '4M']
          : ['-c:v', 'mpeg4', '-q:v', '4'];

    await runSafeBinary('ffmpeg', [
      '-y',
      '-f', 'concat',
      '-safe', '0',
      '-i', concatFile,
      '-vf', `fps=${storyboard.fps},format=yuv420p`,
      ...codecArgs,
      '-movflags', '+faststart',
      mp4Path,
    ]);

    await runSafeBinary('ffmpeg', [
      '-y',
      '-i', mp4Path,
      '-vf', 'fps=10,scale=360:-1:flags=lanczos',
      gifPreviewPath,
    ]);
  }

  const probe = await probeVideoFile(mp4Path);
  return {
    storyboard,
    renderResult: {
      engineUsed,
      mp4Path,
      srtPath,
      gifPreviewPath,
      aiBrollPromptsPath,
      width: probe.width,
      height: probe.height,
      codec: probe.codec,
      durationSec: probe.durationSec,
    },
  };
}
