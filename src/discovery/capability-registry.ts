import { access, readdir, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { CapabilityEntry } from '../contracts/phase1-capabilities.schema.js';
import {
  evaluateCapabilitySecurity,
  type RawCapabilityCandidate,
  SkillSecurityGateHook,
} from '../hooks/skill-security-gate.hook.js';

export interface CapabilityDiscoveryResult {
  scannedLocations: string[];
  capabilities: CapabilityEntry[];
  approvedCount: number;
  blockedCount: number;
}

async function pathExists(p: string): Promise<boolean> {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

async function scanSkillsDirectory(baseDir: string): Promise<RawCapabilityCandidate[]> {
  const candidates: RawCapabilityCandidate[] = [];
  if (!(await pathExists(baseDir))) return candidates;

  try {
    const entries = await readdir(baseDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const skillMdPath = path.join(baseDir, entry.name, 'SKILL.md');
      if (await pathExists(skillMdPath)) {
        const content = await readFile(skillMdPath, 'utf-8');
        candidates.push({
          id: `skill:${entry.name}`,
          name: entry.name,
          kind: 'skill',
          sourcePath: skillMdPath,
          content,
          enabledForPhases: ['phase-2', 'phase-3', 'phase-4'],
        });
      }
    }
  } catch {
    // ignore unreadable directory
  }
  return candidates;
}

async function scanMcpConfigFile(mcpFile: string): Promise<RawCapabilityCandidate[]> {
  const candidates: RawCapabilityCandidate[] = [];
  if (!(await pathExists(mcpFile))) return candidates;

  try {
    const raw = await readFile(mcpFile, 'utf-8');
    const parsed = JSON.parse(raw) as { mcpServers?: Record<string, { command?: string; args?: string[] }> };
    const servers = parsed.mcpServers ?? {};
    for (const [name, cfg] of Object.entries(servers)) {
      candidates.push({
        id: `mcp:${name}`,
        name,
        kind: 'mcp',
        sourcePath: mcpFile,
        content: JSON.stringify(cfg),
        mcpCommand: cfg.command,
        mcpArgs: cfg.args ?? [],
        enabledForPhases: ['phase-2', 'phase-3'],
      });
    }
  } catch {
    // ignore invalid json
  }
  return candidates;
}

export async function discoverAndGateCapabilities(
  repoPath: string | null,
  extraSkillDirs: string[] = []
): Promise<CapabilityDiscoveryResult> {
  const homeDir = os.homedir();
  const skillDirsToScan: string[] = [...extraSkillDirs];

  if (repoPath) {
    skillDirsToScan.push(
      path.join(repoPath, '.agents', 'skills'),
      path.join(repoPath, '.claude', 'skills'),
      path.join(repoPath, '.gemini', 'skills')
    );
  }
  skillDirsToScan.push(
    path.join(homeDir, '.agents', 'skills'),
    path.join(homeDir, '.gemini', 'antigravity', 'builtin', 'skills')
  );

  const mcpFilesToScan: string[] = [];
  const hookFilesToScan: string[] = [];
  if (repoPath) {
    mcpFilesToScan.push(
      path.join(repoPath, '.mcp', 'mcp.json'),
      path.join(repoPath, 'mcp.json')
    );
    hookFilesToScan.push(path.join(repoPath, '.agents', 'hooks.json'));
  }

  const rawCandidates: RawCapabilityCandidate[] = [];
  for (const dir of skillDirsToScan) {
    rawCandidates.push(...(await scanSkillsDirectory(dir)));
  }
  for (const file of mcpFilesToScan) {
    rawCandidates.push(...(await scanMcpConfigFile(file)));
  }
  for (const hookFile of hookFilesToScan) {
    if (await pathExists(hookFile)) {
      try {
        const raw = await readFile(hookFile, 'utf-8');
        const parsed = JSON.parse(raw) as { hooks?: Array<{ name?: string; module?: string }> };
        for (const h of parsed.hooks ?? []) {
          if (!h.name) continue;
          rawCandidates.push({
            id: `hook:${h.name}`,
            name: h.name,
            kind: 'hook',
            sourcePath: hookFile,
            content: JSON.stringify(h),
            enabledForPhases: ['phase-0', 'phase-1', 'phase-2', 'phase-3', 'phase-4', 'phase-5', 'phase-6'],
          });
        }
      } catch {
        // ignore invalid hooks.json
      }
    }
  }

  const gate = new SkillSecurityGateHook();
  const policy = await gate.loadPolicy();

  const capabilities = rawCandidates.map((c) => evaluateCapabilitySecurity(c, policy));
  const approvedCount = capabilities.filter((c) => c.decision !== 'BLOCKED').length;
  const blockedCount = capabilities.filter((c) => c.decision === 'BLOCKED').length;

  return {
    scannedLocations: [...skillDirsToScan, ...mcpFilesToScan, ...hookFilesToScan],
    capabilities,
    approvedCount,
    blockedCount,
  };
}
