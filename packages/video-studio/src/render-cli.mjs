import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';

const args = process.argv.slice(2);
const sbIdx = args.indexOf('--storyboard');
const outIdx = args.indexOf('--out');
if (sbIdx === -1 || outIdx === -1 || !args[sbIdx + 1] || !args[outIdx + 1]) {
  console.error('Usage: render-cli.mjs --storyboard <file.json> --out <out.mp4>');
  process.exit(1);
}

const storyboard = JSON.parse(await readFile(path.resolve(args[sbIdx + 1]), 'utf-8'));
const compositionId =
  storyboard.format === '16x9' ? 'ProductDemo16x9' : storyboard.format === '1x1' ? 'SquarePost1x1' : 'VerticalReel9x16';

const bundled = await bundle({ entryPoint: path.resolve('packages/video-studio/src/Root.tsx') });
const composition = await selectComposition({
  serveUrl: bundled,
  id: compositionId,
  inputProps: {
    title: storyboard.scenes?.[0]?.headline ?? storyboard.slug,
    subtitle: storyboard.scenes?.[1]?.captionText ?? '',
    bgColor: '#0F1117',
    textColor: '#F8FAFC',
    accentColor: '#D97736',
  },
});

await renderMedia({
  composition,
  serveUrl: bundled,
  codec: 'h264',
  outputLocation: path.resolve(args[outIdx + 1]),
});
