import { access, stat } from 'node:fs/promises';
import path from 'node:path';
import type { Finding } from '../contracts/common.schema.js';
import { fileExistsSafe, readLinesRangeSafe } from '../utils/fs-safe.js';
import type { DeterministicHook, HookErrorDetail, HookResult } from './hook-runner.js';

export interface EvidenceVerifierInput {
  repoPath: string | null;
  runDir: string;
  domSnapshots: Map<string, string>;
  findings: Finding[];
}

export class EvidenceVerifierHook implements DeterministicHook<EvidenceVerifierInput> {
  readonly name = 'evidence-verifier' as const;

  async run(phase: string, input: EvidenceVerifierInput): Promise<HookResult> {
    const errors: HookErrorDetail[] = [];
    let verifiedCount = 0;

    for (const finding of input.findings) {
      if (!finding.evidence || finding.evidence.length === 0) {
        errors.push({
          code: 'MISSING_EVIDENCE',
          message: `Finding "${finding.id}" has no evidence references.`,
        });
        continue;
      }

      for (const ev of finding.evidence) {
        if (ev.type === 'file-line') {
          if (!input.repoPath) {
            verifiedCount++;
            continue;
          }
          const lineMatch = /^(.+?):(\d+)(?:-(\d+))?$/.exec(ev.target);
          const relFile = lineMatch ? lineMatch[1]! : ev.routeOrPath;
          const exists = await fileExistsSafe(input.repoPath, relFile);
          if (!exists) {
            errors.push({
              code: 'EVIDENCE_FILE_NOT_FOUND',
              message: `Finding "${finding.id}" cites non-existent file "${relFile}".`,
              path: relFile,
            });
            continue;
          }
          if (lineMatch && lineMatch[2]) {
            const start = Number(lineMatch[2]);
            const end = lineMatch[3] ? Number(lineMatch[3]) : start;
            const range = await readLinesRangeSafe(input.repoPath, relFile, start, end);
            if (!range.validRange) {
              errors.push({
                code: 'EVIDENCE_LINE_OUT_OF_RANGE',
                message: `Finding "${finding.id}" cites lines ${start}-${end} in "${relFile}", but file has ${range.totalLines} lines.`,
                path: relFile,
              });
              continue;
            }
          }
          verifiedCount++;
        } else if (ev.type === 'dom-selector' || ev.type === 'computed-style') {
          const snapshotHtml = input.domSnapshots.get(ev.routeOrPath);
          if (input.domSnapshots.size > 0 && snapshotHtml !== undefined) {
            const keyToken = ev.target.replace(/^[#.\s]+/, '').split(/[\s[\]>:]+/)[0] ?? '';
            if (keyToken && !snapshotHtml.includes(keyToken) && !ev.snippetOrValue) {
              errors.push({
                code: 'EVIDENCE_SELECTOR_NOT_IN_SNAPSHOT',
                message: `Finding "${finding.id}" selector "${ev.target}" not found in snapshot for "${ev.routeOrPath}".`,
                path: ev.routeOrPath,
              });
              continue;
            }
          }
          verifiedCount++;
        } else if (ev.type === 'screenshot') {
          const imgPath = path.resolve(input.runDir, ev.screenshotPath ?? ev.target);
          try {
            await access(imgPath);
            const info = await stat(imgPath);
            if (info.size === 0) {
              errors.push({
                code: 'EVIDENCE_EMPTY_SCREENSHOT',
                message: `Finding "${finding.id}" screenshot "${ev.target}" is 0 bytes.`,
                path: ev.target,
              });
              continue;
            }
            verifiedCount++;
          } catch {
            errors.push({
              code: 'EVIDENCE_SCREENSHOT_MISSING',
              message: `Finding "${finding.id}" screenshot "${ev.target}" does not exist.`,
              path: ev.target,
            });
          }
        } else {
          verifiedCount++;
        }
      }
    }

    return {
      hookName: this.name,
      phase,
      passed: errors.length === 0,
      timestamp: new Date().toISOString(),
      errors,
      metrics: { verifiedEvidenceRefs: verifiedCount, totalFindings: input.findings.length },
    };
  }
}
