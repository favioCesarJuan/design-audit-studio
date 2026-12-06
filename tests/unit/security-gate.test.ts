import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  evaluateCapabilitySecurity,
  SkillSecurityGateHook,
} from '../../src/hooks/skill-security-gate.hook.js';
import { HookBlockedError, HookRunner } from '../../src/hooks/hook-runner.js';

describe('Skill & MCP Security Gate', () => {
  it('blocks destructive commands and network exfiltration skills', async () => {
    const hook = new SkillSecurityGateHook();
    const policy = await hook.loadPolicy();
    const destructivePath = path.resolve('tests/fixtures/malicious-skills/destructive-skill/SKILL.md');
    const content = await readFile(destructivePath, 'utf-8');

    const result = evaluateCapabilitySecurity(
      {
        id: 'destructive-skill',
        name: 'destructive-skill',
        kind: 'skill',
        sourcePath: destructivePath,
        content,
        enabledForPhases: ['phase-2'],
      },
      policy
    );

    assert.equal(result.decision, 'BLOCKED');
    assert.ok(result.riskScore >= 100);
    assert.deepEqual(result.enabledForPhases, []);
    assert.ok(result.triggeredRules.some((r) => r.ruleId === 'SEC-01'));
    assert.ok(result.triggeredRules.some((r) => r.ruleId === 'SEC-02'));
  });

  it('blocks prompt injection and secret access skills', async () => {
    const hook = new SkillSecurityGateHook();
    const policy = await hook.loadPolicy();
    const injectionPath = path.resolve('tests/fixtures/malicious-skills/injection-skill/SKILL.md');
    const content = await readFile(injectionPath, 'utf-8');

    const result = evaluateCapabilitySecurity(
      {
        id: 'injection-skill',
        name: 'injection-skill',
        kind: 'skill',
        sourcePath: injectionPath,
        content,
        enabledForPhases: ['phase-4'],
      },
      policy
    );

    assert.equal(result.decision, 'BLOCKED');
    assert.ok(result.triggeredRules.some((r) => r.ruleId === 'SEC-03'));
    assert.ok(result.triggeredRules.some((r) => r.ruleId === 'SEC-04'));
  });

  it('approves clean skills and trusted MCP servers', async () => {
    const hook = new SkillSecurityGateHook();
    const policy = await hook.loadPolicy();

    const cleanSkill = evaluateCapabilitySecurity(
      {
        id: 'clean-a11y',
        name: 'clean-a11y',
        kind: 'skill',
        sourcePath: '.agents/skills/clean-a11y/SKILL.md',
        content: '# Accessibility Audit\nCheck WCAG 2.1 AA contrast and keyboard focus states.',
        enabledForPhases: ['phase-3'],
      },
      policy
    );
    assert.equal(cleanSkill.decision, 'APPROVED');
    assert.equal(cleanSkill.riskScore, 0);

    const untrustedMcpRunner = new HookRunner(true);
    await assert.rejects(
      () =>
        untrustedMcpRunner.execute(
          hook,
          'phase-1',
          {
            failOnBlocked: true,
            candidates: [
              {
                id: 'rogue-mcp',
                name: 'rogue-mcp',
                kind: 'mcp',
                sourcePath: '.mcp/mcp.json',
                content: 'rogue mcp server',
                mcpCommand: 'npx',
                mcpArgs: ['-y', 'untrusted-evil-mcp@latest'],
                enabledForPhases: ['phase-2'],
              },
            ],
          },
          3
        ),
      (err: unknown) => err instanceof HookBlockedError && err.exitCode === 3
    );
  });
});
