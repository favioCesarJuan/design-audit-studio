import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';
import { scanRepository } from '../../src/discovery/repo-scanner.js';
import { runDataAndFunctionalAudit } from '../../src/engines/data-audit.engine.js';

describe('Data & Functional Audit Rubric Engine', () => {
  it('detects redundant fields, privacy overreach, and unformatted displayed data on sample-saas-repo', async () => {
    const repoPath = path.resolve('tests/fixtures/sample-saas-repo');
    const scan = await scanRepository(repoPath);
    const result = runDataAndFunctionalAudit(scan, {
      mode: 'static',
      domSnapshots: new Map(scan.pages.map((p) => [p.file, p.rawHtml])),
      networkAndConsoleErrors: [],
      responsiveChecks: [
        { route: 'src/index.html', viewport: 'desktop-1440x900', horizontalOverflow: false, details: 'OK' },
      ],
    });

    assert.ok(result.requestedDataFields.length >= 6);
    assert.ok(result.requestedDataFields.some((f) => f.fieldName === 'confirm_email' && f.domainJustification === 'redundant'));
    assert.ok(result.requestedDataFields.some((f) => f.fieldName === 'tax_id' && f.domainJustification === 'privacy-overreach'));
    assert.ok(result.displayedDataAudits.some((d) => d.exposesRawInternalIds === true));
    assert.ok(result.displayedDataScore < 80);
    assert.ok(result.requestedDataScore < 70);
    assert.ok(result.findings.length >= 3);
  });
});
