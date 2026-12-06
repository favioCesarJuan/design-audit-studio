import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface MediaBinaryStatus {
  ffmpeg: string | null;
  ffprobe: string | null;
  convert: string | null;
  potrace: string | null;
}

async function resolveBinary(name: string): Promise<string | null> {
  try {
    const { stdout } = await execFileAsync('which', [name], { timeout: 3000 });
    const resolved = stdout.trim().split(/\r?\n/)[0]?.trim();
    return resolved || null;
  } catch {
    return null;
  }
}

export async function detectMediaBinaries(): Promise<MediaBinaryStatus> {
  const [ffmpeg, ffprobe, convert, potrace] = await Promise.all([
    resolveBinary('ffmpeg'),
    resolveBinary('ffprobe'),
    resolveBinary('convert'),
    resolveBinary('potrace'),
  ]);
  return { ffmpeg, ffprobe, convert, potrace };
}

export async function runSafeBinary(
  binary: 'ffmpeg' | 'ffprobe' | 'convert' | 'potrace',
  args: string[],
  timeoutMs = 120000
): Promise<{ stdout: string; stderr: string }> {
  const { stdout, stderr } = await execFileAsync(binary, args, {
    timeout: timeoutMs,
    maxBuffer: 16 * 1024 * 1024,
  });
  return { stdout: String(stdout), stderr: String(stderr) };
}

export interface VideoProbeInfo {
  width: number;
  height: number;
  codec: string;
  durationSec: number;
}

export async function probeVideoFile(filePath: string): Promise<VideoProbeInfo> {
  const { stdout } = await runSafeBinary('ffprobe', [
    '-v', 'quiet',
    '-print_format', 'json',
    '-show_streams',
    '-show_format',
    filePath,
  ]);
  const parsed = JSON.parse(stdout) as {
    streams?: Array<{ codec_type?: string; codec_name?: string; width?: number; height?: number }>;
    format?: { duration?: string };
  };
  const vStream = parsed.streams?.find((s) => s.codec_type === 'video');
  if (!vStream || !vStream.width || !vStream.height || !vStream.codec_name) {
    throw new Error(`No video stream found in ${filePath}`);
  }
  const durationSec = Number(parsed.format?.duration ?? '0');
  return {
    width: vStream.width,
    height: vStream.height,
    codec: vStream.codec_name,
    durationSec: Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 1,
  };
}

export async function detectPreferredVideoEncoder(): Promise<'libx264' | 'libopenh264' | 'mpeg4'> {
  try {
    const { stdout } = await runSafeBinary('ffmpeg', ['-hide_banner', '-encoders']);
    if (/\blibx264\b/.test(stdout)) return 'libx264';
    if (/\blibopenh264\b/.test(stdout)) return 'libopenh264';
  } catch {
    // fallback
  }
  return 'mpeg4';
}
