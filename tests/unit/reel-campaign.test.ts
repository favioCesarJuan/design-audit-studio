import assert from 'node:assert/strict';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import sharp from 'sharp';
import { runCampaignKitEngine } from '../../src/engines/campaign-kit.engine.js';
import { runColorScienceEngine } from '../../src/engines/color-science.engine.js';
import { buildDefaultBrief } from '../../src/engines/design-brief.engine.js';
import { runReelProductionEngine } from '../../src/engines/reel-storyboard.engine.js';

describe('Hybrid Reel/Video Engine & Campaign Kit', () => {
  it('renders a real 9:16 H.264 MP4 reel with SRT captions + 1200x630 OG & slides', async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'pas-media-'));
    try {
      const brief = buildDefaultBrief({ projectName: 'Astra Motion', vertical: 'developer-tools' });
      const colorOut = await runColorScienceEngine(tmpDir, brief);

      const { renderResult } = await runReelProductionEngine(tmpDir, brief, colorOut.tokens, {
        format: '9x16',
        engine: 'ffmpeg',
        durationScale: 0.3, // fast 2.5s render in unit test
      });

      assert.equal(renderResult.width, 1080);
      assert.equal(renderResult.height, 1920);
      assert.equal(renderResult.codec, 'h264');
      await access(renderResult.mp4Path);
      const srt = await readFile(renderResult.srtPath, 'utf-8');
      assert.ok(srt.includes('-->'));

      const camp = await runCampaignKitEngine(tmpDir, brief, colorOut.tokens);
      const ogMeta = await sharp(camp.ogImagePath).metadata();
      assert.equal(ogMeta.width, 1200);
      assert.equal(ogMeta.height, 630);
      assert.equal(camp.carouselSlidePaths.length, 3);
      const email = await readFile(camp.emailHtmlPath, 'utf-8');
      assert.ok(email.includes('unsubscribe'));
    } finally {
      await rm(tmpDir, { recursive: true, force: true });
    }
  });
});
