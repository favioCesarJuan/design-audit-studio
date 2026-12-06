#!/usr/bin/env node
/**
 * ==============================================================================
 * GIT COMMIT GUARD & DAILY LOG (preToolUse, commit-msg & post-commit Hook)
 * ==============================================================================
 * Zero-dependency Conventional Commits validator (all 11 Angular types +
 * breaking changes) and automatic post-commit daily activity logger.
 * ==============================================================================
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { execFileSync } from 'node:child_process';
import { getHookLabel } from './theme-loader.js';

const commitLabel = () => getHookLabel('commit');
const simLabel = () => getHookLabel('sim');

export const CONVENTIONAL_TYPES = [
  { type: 'feat', semverBump: 'MINOR', description: 'New feature or capability' },
  { type: 'fix', semverBump: 'PATCH', description: 'Bug fix' },
  { type: 'refactor', semverBump: 'NONE', description: 'Code restructure without behavior change' },
  { type: 'perf', semverBump: 'NONE', description: 'Performance improvement' },
  { type: 'test', semverBump: 'NONE', description: 'Add or fix tests' },
  { type: 'docs', semverBump: 'NONE', description: 'Documentation changes only' },
  { type: 'style', semverBump: 'NONE', description: 'Code formatting, whitespace, semicolons (NOT CSS/UI)' },
  { type: 'build', semverBump: 'NONE', description: 'Dependencies, bundler, or build scripts' },
  { type: 'ci', semverBump: 'NONE', description: 'CI/CD pipelines (GitHub Actions, GitLab CI)' },
  { type: 'chore', semverBump: 'NONE', description: 'Routine maintenance not covered above' },
  { type: 'revert', semverBump: 'NONE', description: 'Revert a previous commit' }
];

const TYPE_BUMP_MAP = new Map(CONVENTIONAL_TYPES.map(entry => [entry.type, entry.semverBump]));

export const VAGUE_DESCRIPTIONS = new Set([
  'wip', 'update', 'updates', 'cambios', 'cambio', 'changes', 'change',
  'fix', 'fixes', 'misc', 'stuff', 'temp', 'tmp', 'asdf', 'test', 'tests',
  'minor', 'arreglo', 'arreglos', 'varios', 'actualizacion', 'actualización',
  'commit', 'progress'
]);

const HEADER_REGEX = /^(feat|fix|refactor|perf|test|docs|style|build|ci|chore|revert)(?:\(([a-z0-9][a-z0-9._/-]*)\))?(!)?:\s+(.+)$/;
const AUTO_BYPASS_REGEX = /^(?:Merge\b|Revert\s+"|(?:fixup|squash|amend)!\s+)/;
const SCISSORS_REGEX = /^#\s*-+\s*>8\s*-+\s*$/;
const STYLE_CSS_SMELL_REGEX = /\b(?:css|tailwind|color|colores|layout|margin|padding|font|theme|button|ui|ux|estilos?)\b/i;
const MIXED_CONCERN_REGEX = /\b(?:and|y|\+|&)\s+(?:feat|fix|refactor|perf|test|docs|style|build|ci|chore|corregir|arreglar|refactorizar)\b/i;
const SHELL_TOOLS = new Set(['run_command', 'bash', 'execute_command']);
const GIT_COMMIT_MSG_FLAG_REGEX = /(?:^|\s)(?:-[a-zA-Z]*m|--message(?:=|\s+))\s*(?:"([^"]*)"|'([^']*)')/g;

/** @param {string} [rawMessage] @returns {{ header: string, body: string }} */
function parseRawCommitMessage(rawMessage = '') {
  const lines = String(rawMessage || '').split(/\r?\n/);
  /** @type {string[]} */
  const kept = [];
  for (const line of lines) {
    if (SCISSORS_REGEX.test(line)) break;
    if (!line.startsWith('#')) kept.push(line);
  }
  const firstIdx = kept.findIndex(line => line.trim().length > 0);
  if (firstIdx === -1) return { header: '', body: '' };
  return {
    header: kept[firstIdx].trim(),
    body: kept.slice(firstIdx + 1).join('\n').trim()
  };
}

/**
 * Validates a commit message against Conventional Commits (11 types + breaking change).
 * @param {string} [rawMessage]
 * @param {{ rigidity?: string }} [options]
 */
export function validateCommitMessage(rawMessage = '', options = {}) {
  const rigidity = String(options.rigidity || process.env.SHIELD_RIGIDITY || 'standard').toLowerCase();
  const { header, body } = parseRawCommitMessage(rawMessage);
  /** @type {string[]} */
  const errors = [];
  /** @type {string[]} */
  const warnings = [];

  if (!header) {
    return buildValidationResult({ valid: false, bypassed: false, errors: ['Commit message cannot be empty.'], warnings, rigidity });
  }
  if (AUTO_BYPASS_REGEX.test(header)) {
    return { valid: true, bypassed: true, type: null, scope: null, breaking: false, semverBump: 'NONE', header, description: header, warnings, errors };
  }

  const match = header.match(HEADER_REGEX);
  if (!match) {
    errors.push(`Header must match "type(scope): description". Allowed types: ${CONVENTIONAL_TYPES.map(t => t.type).join(', ')}.`);
    return buildValidationResult({ header, valid: false, bypassed: false, errors, warnings, rigidity });
  }

  const type = match[1];
  const scope = match[2] || null;
  const breaking = Boolean(match[3]) || /^BREAKING[ -]CHANGE:\s*\S/m.test(body);
  const description = match[4].trim();
  const semverBump = breaking ? 'MAJOR' : (TYPE_BUMP_MAP.get(type) || 'NONE');
  const normalizedDesc = description.toLowerCase().replace(/[.!?]+$/, '').trim();

  if (description.length < 4 || VAGUE_DESCRIPTIONS.has(normalizedDesc)) {
    errors.push(`Low-signal commit description "${description}" is prohibited. Describe the concrete change.`);
  }
  if (header.length > 100) {
    warnings.push(`Commit header length (${header.length}) exceeds 100 characters.`);
  }
  if (type === 'style' && STYLE_CSS_SMELL_REGEX.test(description)) {
    warnings.push('Type "style" is for formatting/whitespace only, NOT CSS/UI (use feat/fix/refactor for styling changes).');
  }
  if (MIXED_CONCERN_REGEX.test(description)) {
    warnings.push('Mixed concerns detected in commit header; prefer separate atomic commits per type.');
  }

  return buildValidationResult({ header, type, scope, breaking, semverBump, description, valid: errors.length === 0, bypassed: false, errors, warnings, rigidity });
}

/** @param {Record<string, any>} state */
function buildValidationResult(state) {
  const errors = [...state.errors];
  const warnings = [...state.warnings];
  let valid = state.valid;
  if (state.rigidity === 'fast-track') {
    warnings.unshift(...errors);
    errors.length = 0;
    valid = true;
  } else if (state.rigidity === 'strict' && warnings.length > 0) {
    errors.push(...warnings);
    warnings.length = 0;
    valid = false;
  }
  return {
    valid,
    bypassed: Boolean(state.bypassed),
    type: state.type || null,
    scope: state.scope || null,
    breaking: Boolean(state.breaking),
    semverBump: state.semverBump || 'NONE',
    header: state.header || '',
    description: state.description || '',
    warnings,
    errors
  };
}

/**
 * Evaluates shell tool invocations containing `git commit -m`.
 * @param {{ tool?: string, args?: Record<string, any> }} [payload]
 * @param {{ rigidity?: string }} [options]
 */
export function evaluateCommitShellCommand(payload = {}, options = {}) {
  if (!SHELL_TOOLS.has(payload.tool || '')) return { allowed: true };
  const cmd = String(payload.args?.CommandLine || payload.args?.command || payload.args?.cmd || '');
  if (!/\bgit\s+commit\b/.test(cmd)) return { allowed: true };

  /** @type {string[]} */
  const parts = [];
  let match;
  GIT_COMMIT_MSG_FLAG_REGEX.lastIndex = 0;
  while ((match = GIT_COMMIT_MSG_FLAG_REGEX.exec(cmd)) !== null) {
    parts.push(match[1] ?? match[2] ?? '');
  }
  if (parts.length === 0 || parts.some(p => p.includes('$(') || p.includes('`'))) {
    return { allowed: true };
  }

  const verdict = validateCommitMessage(parts.join('\n\n'), options);
  if (!verdict.valid) {
    return { allowed: false, reason: `${commitLabel()}: ${verdict.errors[0]}` };
  }
  if (verdict.warnings.length > 0) {
    return { allowed: true, warning: `${commitLabel()}: ${verdict.warnings[0]}` };
  }
  return { allowed: true };
}

/**
 * Appends a summarized entry for the latest (or given) commit to `.agents/daily-log/YYYY-MM-DD.md`.
 * @param {{ shortHash?: string, timestamp?: string, subject?: string, header?: string, body?: string } | null} [commitInfo]
 * @param {{ rootDir?: string }} [options]
 */
export function recordDailyCommitLog(commitInfo = null, options = {}) {
  const rootDir = path.resolve(options.rootDir || process.cwd());
  try {
    const info = commitInfo || readHeadCommitInfo(rootDir);
    if (!info) return { recorded: false, reason: 'No git commit metadata available.' };

    const subject = String(info.subject || info.header || '').trim();
    const body = String(info.body || '').trim();
    const shortHash = String(info.shortHash || 'local').trim();
    const rawIso = String(info.timestamp || new Date().toISOString());
    const dt = rawIso.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/) || new Date().toISOString().match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
    const dateStr = dt ? dt[1] : new Date().toISOString().slice(0, 10);
    const timeStr = dt ? dt[2] : '00:00';

    const parsed = validateCommitMessage(body ? `${subject}\n\n${body}` : subject);
    const prefix = parsed.type ? `${parsed.type}${parsed.scope ? `(${parsed.scope})` : ''}${parsed.breaking ? '!' : ''}` : 'git';
    const bumpTag = parsed.semverBump === 'NONE' ? 'MAINT' : parsed.semverBump;
    const summary = parsed.description || subject;
    const entry = `- **${timeStr}** \`${prefix}\` [${bumpTag}] (\`${shortHash}\`) — ${summary}`;

    const logDir = path.join(rootDir, '.agents', 'daily-log');
    fs.mkdirSync(logDir, { recursive: true });
    const logPath = path.join(logDir, `${dateStr}.md`);
    const header = !fs.existsSync(logPath) ? `# Daily Commit Log — ${dateStr}\n\n` : '';
    fs.appendFileSync(logPath, `${header}${entry}\n`, 'utf-8');
    return { recorded: true, logPath, entry, semverBump: parsed.semverBump };
  } catch (err) {
    return { recorded: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/** @param {string} rootDir @returns {{ shortHash?: string, timestamp?: string, subject?: string, header?: string, body?: string } | null} */
function readHeadCommitInfo(rootDir) {
  const raw = execFileSync('git', ['log', '-1', '--format=%H%x1f%h%x1f%aI%x1f%s%x1f%b'], {
    cwd: rootDir,
    encoding: 'utf-8'
  });
  const [hash, shortHash, timestamp, subject, ...bodyParts] = raw.split('\x1f');
  if (!hash && !subject) return null;
  return { shortHash, timestamp, subject, body: bodyParts.join('\x1f').trim() };
}

function runSelfTest() {
  console.log(`${simLabel()} ${commitLabel()}: Running Conventional Commits guard self-test...`);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'stng-commit-guard-'));
  try {
    const allTypesOk = CONVENTIONAL_TYPES.length === 11 && CONVENTIONAL_TYPES.every(entry =>
      validateCommitMessage(`${entry.type}(core): implement valid change for ${entry.type}`).valid
    );
    const featRes = validateCommitMessage('feat(auth): agregar login con Google');
    const fixRes = validateCommitMessage('fix(api): handle timeout cleanly');
    const bangRes = validateCommitMessage('feat(api)!: change /orders payload');
    const footerRes = validateCommitMessage('refactor(api): update response\n\nBREAKING CHANGE: payload is now wrapped');
    const vagueFail = ['fix: cambios', 'chore: update', 'wip'].every(msg => !validateCommitMessage(msg).valid);
    const styleWarn = validateCommitMessage('style(ui): update css button color').warnings.length > 0;
    const mixedWarn = validateCommitMessage('feat(auth): add oauth y fix login bug').warnings.length > 0;
    const mergeOk = validateCommitMessage('Merge branch "main" into feat/auth').bypassed === true;
    const shellBlock = evaluateCommitShellCommand({ tool: 'run_command', args: { CommandLine: 'git commit -m "wip"' } });
    const shellAllow = evaluateCommitShellCommand({ tool: 'run_command', args: { CommandLine: 'git commit -m "feat(auth): agregar login con Google"' } });
    const dailyRes = recordDailyCommitLog({ shortHash: 'abc1234', timestamp: '2026-11-28T14:30:00Z', subject: 'feat(auth): agregar login con Google' }, { rootDir: tmpDir });

    const passed = allTypesOk
      && featRes.semverBump === 'MINOR'
      && fixRes.semverBump === 'PATCH'
      && bangRes.breaking && bangRes.semverBump === 'MAJOR'
      && footerRes.breaking && footerRes.semverBump === 'MAJOR'
      && vagueFail && styleWarn && mixedWarn && mergeOk
      && shellBlock.allowed === false && shellAllow.allowed === true
      && dailyRes.recorded && Boolean(dailyRes.logPath && fs.existsSync(dailyRes.logPath));

    if (!passed) {
      console.error(`${commitLabel()}: Commit guard self-test failed.`);
      process.exit(1);
    }
    console.log(`${commitLabel()}: All commit guard checks PASSED.`);
    process.exit(0);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function handleCliExecution() {
  if (process.argv.includes('--test')) {
    runSelfTest();
    return;
  }
  if (process.argv.includes('--post-commit')) {
    recordDailyCommitLog(null, { rootDir: process.cwd() });
    process.exit(0);
    return;
  }
  const msgFileIdx = process.argv.indexOf('--commit-msg');
  const msgFlagIdx = process.argv.indexOf('--message');
  if (msgFileIdx !== -1 || msgFlagIdx !== -1) {
    const rawMsg = msgFileIdx !== -1
      ? fs.readFileSync(process.argv[msgFileIdx + 1], 'utf-8')
      : String(process.argv[msgFlagIdx + 1] || '');
    const verdict = validateCommitMessage(rawMsg);
    if (verdict.warnings.length > 0) console.error(`${commitLabel()} WARNING: ${verdict.warnings.join(' | ')}`);
    if (!verdict.valid) {
      console.error(`${commitLabel()} BLOCKED: ${verdict.errors.join(' ')}`);
      process.exit(1);
    }
    process.exit(0);
    return;
  }

  let inputData = '';
  process.stdin.setEncoding('utf-8');
  process.stdin.on('data', chunk => { inputData += chunk; });
  process.stdin.on('end', () => {
    try {
      const payload = inputData.trim() ? JSON.parse(inputData) : {};
      const res = evaluateCommitShellCommand(payload);
      if (!res.allowed) {
        console.error(res.reason);
        console.log(JSON.stringify({ continue: false, reason: res.reason }));
        process.exit(1);
      }
      console.log(JSON.stringify(res.warning ? { continue: true, warning: res.warning } : { continue: true }));
      process.exit(0);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const reason = `${commitLabel()}: Invalid hook payload JSON (fail-closed): ${message}`;
      console.error(reason);
      console.log(JSON.stringify({ continue: false, reason }));
      process.exit(1);
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  handleCliExecution();
}
