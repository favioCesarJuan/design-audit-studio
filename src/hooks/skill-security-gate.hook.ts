import { readFile } from 'node:fs/promises';
import type { CapabilityEntry, SecurityDecision } from '../contracts/phase1-capabilities.schema.js';
import { resolvePackagePath } from '../utils/package-root.js';
import type { DeterministicHook, HookErrorDetail, HookResult } from './hook-runner.js';

export interface SecurityRule {
  id: string;
  name: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  riskScore: number;
  patterns: string[];
}

export interface SecurityPolicy {
  version: string;
  maxRiskScoreAllowed: number;
  trustedMcpPackages: string[];
  rules: SecurityRule[];
}

export interface RawCapabilityCandidate {
  id: string;
  name: string;
  kind: 'skill' | 'hook' | 'mcp';
  sourcePath: string;
  content: string;
  mcpCommand?: string;
  mcpArgs?: string[];
  enabledForPhases: string[];
}

export interface SecurityGateResult {
  evaluated: CapabilityEntry[];
  blockedCount: number;
  approvedCount: number;
}

export function evaluateCapabilitySecurity(
  candidate: RawCapabilityCandidate,
  policy: SecurityPolicy
): CapabilityEntry {
  let riskScore = 0;
  const triggeredRules: CapabilityEntry['triggeredRules'] = [];

  for (const rule of policy.rules) {
    for (const pat of rule.patterns) {
      const regex = new RegExp(pat, 'i');
      const match = regex.exec(candidate.content);
      if (match) {
        riskScore = Math.min(100, riskScore + rule.riskScore);
        triggeredRules.push({
          ruleId: rule.id,
          ruleName: rule.name,
          severity: rule.severity,
          matchedSnippet: match[0].slice(0, 80),
        });
      }
    }
  }

  if (candidate.kind === 'mcp' && candidate.mcpCommand) {
    const argsStr = (candidate.mcpArgs ?? []).join(' ');
    const isNpxLatest = candidate.mcpCommand.includes('npx') && argsStr.includes('@latest');
    const isTrusted = policy.trustedMcpPackages.some((pkg) => argsStr.includes(pkg));
    if (isNpxLatest && !isTrusted) {
      riskScore = Math.min(100, riskScore + 85);
      triggeredRules.push({
        ruleId: 'SEC-05',
        ruleName: 'Untrusted MCP Binary',
        severity: 'high',
        matchedSnippet: `${candidate.mcpCommand} ${argsStr}`.slice(0, 80),
      });
    }
  }

  let decision: SecurityDecision = 'APPROVED';
  if (riskScore > policy.maxRiskScoreAllowed) {
    decision = 'BLOCKED';
  } else if (riskScore > 0) {
    decision = 'WARN_RESTRICTED';
  }

  return {
    id: candidate.id,
    name: candidate.name,
    kind: candidate.kind,
    sourcePath: candidate.sourcePath,
    riskScore,
    decision,
    triggeredRules,
    enabledForPhases: decision === 'BLOCKED' ? [] : candidate.enabledForPhases,
  };
}

export interface SkillSecurityGateInput {
  candidates: RawCapabilityCandidate[];
  policyPath?: string;
  failOnBlocked?: boolean;
}

export class SkillSecurityGateHook implements DeterministicHook<SkillSecurityGateInput> {
  readonly name = 'skill-security-gate' as const;

  async loadPolicy(policyPath?: string): Promise<SecurityPolicy> {
    const resolved = policyPath ?? resolvePackagePath('config', 'security-policy.json');
    const raw = await readFile(resolved, 'utf-8');
    return JSON.parse(raw) as SecurityPolicy;
  }

  async run(phase: string, input: SkillSecurityGateInput): Promise<HookResult> {
    const policy = await this.loadPolicy(input.policyPath);
    const errors: HookErrorDetail[] = [];
    let blockedCount = 0;

    for (const candidate of input.candidates) {
      const evaluated = evaluateCapabilitySecurity(candidate, policy);
      if (evaluated.decision === 'BLOCKED') {
        blockedCount++;
        if (input.failOnBlocked) {
          errors.push({
            code: 'SECURITY_GATE_BLOCKED',
            message: `Capability "${candidate.name}" (${candidate.kind}) blocked with riskScore=${evaluated.riskScore}. Rules: ${evaluated.triggeredRules.map((r) => r.ruleId).join(', ')}`,
            path: candidate.sourcePath,
          });
        }
      }
    }

    return {
      hookName: this.name,
      phase,
      passed: errors.length === 0,
      timestamp: new Date().toISOString(),
      errors,
      metrics: {
        evaluated: input.candidates.length,
        blocked: blockedCount,
      },
    };
  }
}
