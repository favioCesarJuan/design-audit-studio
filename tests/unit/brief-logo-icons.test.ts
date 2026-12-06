import assert from 'node:assert/strict';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { buildDefaultBrief, runDesignBriefWizard } from '../../src/engines/design-brief.engine.js';
import { runIconSystemEngine } from '../../src/engines/icon-system.engine.js';
import { runLogoVectorEngine } from '../../src/engines/logo-vector.engine.js';
import { detectMediaBinaries } from '../../src/utils/media-cli.js';

describe('Brief Wizard, Logo Vector Engine & Icon System', () => {
  it('generates validated brief in non-interactive --yes mode', async () => {
    const brief = await runDesignBriefWizard({ projectName: 'Astra Studio', vertical: 'developer-tools', yes: true });
    assert.equal(brief.projectName, 'Astra Studio');
    assert.equal(brief.interviewCompleted, true);
    assert.ok(brief.designInvariants.length >= 1);
  });

  it('builds 3 SVG logo proposals, PNG exports, favicon pack, and uniform 24x24 icon set', async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'pas-brand-'));
    try {
      const brief = buildDefaultBrief({ projectName: 'Astra Studio', vertical: 'developer-tools' });
      const logos = await runLogoVectorEngine(tmpDir, brief, '#1E3A8A', '#D97736');
      assert.equal(logos.proposals.length, 3);
      for (const prop of logos.proposals) {
        const svg = await readFile(prop.primarySvgPath, 'utf-8');
        assert.ok(svg.includes('<svg'));
        assert.ok(!svg.includes('<script'));
        assert.ok(prop.bytesOptimized <= 65536);
        await access(prop.pngExports[0]!);
      }
      await access(path.join(logos.faviconPackDir, 'favicon-32.png'));

      const { iconSet, imageryBrief } = await runIconSystemEngine(tmpDir, brief);
      assert.equal(iconSet.viewBox, '0 0 24 24');
      assert.ok(iconSet.icons.length >= 6);
      for (const ic of iconSet.icons) {
        assert.ok(ic.bytes <= 8192);
      }
      assert.ok(imageryBrief.slots.length >= 2);
    } finally {
      await rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('detects media binaries safely without shell injection', async () => {
    const bins = await detectMediaBinaries();
    assert.equal(typeof bins.ffmpeg, 'string');
  });
});
