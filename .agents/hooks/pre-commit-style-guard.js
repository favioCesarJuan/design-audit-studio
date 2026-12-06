#!/usr/bin/env node
/**
 * ==============================================================================
 * PRE-COMMIT UI/UX STYLE & ANTI-AI-SLOP GUARD (Opt-In Pack: ui-style)
 * ==============================================================================
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { getHookLabel } from './theme-loader.js';
import { readHookStdin, parseProviderPayload, emitProviderResponse } from './runtime/adapters.js';
import { checkStyleFile } from './runtime/style-slop-rules.js';

export { checkStyleFile };

const styleLabel = () => getHookLabel('policy');
const STYLE_UI_EXT_RE = /\.(?:css|scss|sass|less|tsx|jsx|vue|svelte|astro|html)$/i;
const UI_DEPS = new Set([
  'react', 'react-dom', 'next', 'astro', 'vue', 'svelte', 'expo', 'react-native',
  'vite', 'tailwindcss', '@tailwindcss/vite', '@tailwindcss/postcss', 'nativewind',
  '@angular/core', 'solid-js', 'preact', '@tauri-apps/api'
]);
const UI_DIR_HINTS = [
  'apps/web', 'apps/landing', 'apps/mobile', 'apps/extension', 'apps/desktop',
  'src/components', 'src/pages', 'src/app', 'components', 'pages', 'app'
];
const IGNORE_SCAN_DIRS = new Set(['node_modules', '.git', 'dist', 'build', '.next', '.astro', '.expo', 'coverage', '.agents']);

/** @param {string} filePath @returns {any | null} */
function readJsonSafe(filePath) {
  try {
    return fs.existsSync(filePath) ? JSON.parse(fs.readFileSync(filePath, 'utf-8')) : null;
  } catch {
    return null;
  }
}

/** @param {string} rootDir @returns {boolean} */
function hasUiDependencies(rootDir) {
  const pkg = readJsonSafe(path.join(rootDir, 'package.json'));
  if (!pkg) return false;
  const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
  return Object.keys(deps).some((dep) => UI_DEPS.has(dep));
}

/**
 * Determines whether a project has a UI/UX surface.
 * @param {string} [rootDir]
 * @returns {boolean}
 */
export function hasUiSurface(rootDir = process.cwd()) {
  const root = path.resolve(rootDir);
  if (hasUiDependencies(root)) return true;
  if (UI_DIR_HINTS.some((rel) => fs.existsSync(path.join(root, rel)))) return true;

  for (const parent of ['apps', 'packages']) {
    const pDir = path.join(root, parent);
    if (!fs.existsSync(pDir) || !fs.statSync(pDir).isDirectory()) continue;
    for (const ent of fs.readdirSync(pDir, { withFileTypes: true })) {
      if (ent.isDirectory() && hasUiDependencies(path.join(pDir, ent.name))) return true;
    }
  }

  for (const dir of ['src', 'public']) {
    const target = path.join(root, dir);
    if (!fs.existsSync(target) || !fs.statSync(target).isDirectory()) continue;
    try {
      for (const entry of fs.readdirSync(target, { recursive: true })) {
        if (STYLE_UI_EXT_RE.test(String(entry))) return true;
      }
    } catch { /* ignore unreadable directory */ }
  }
  return false;
}

/** @param {string} rootDir @returns {boolean} */
function isTailwindAllowed(rootDir) {
  if (process.env.ALLOW_TAILWIND === 'true') return true;
  const envPath = path.join(rootDir, '.agents', '.env');
  if (!fs.existsSync(envPath)) return false;
  try { return /^ALLOW_TAILWIND\s*=\s*true\b/m.test(fs.readFileSync(envPath, 'utf-8')); } catch { return false; }
}

/** @param {string} rootDir @returns {string[]} */
function collectUiFiles(rootDir) {
  /** @type {string[]} */
  const results = [];
  /** @param {string} dir */
  const walk = (dir) => {
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const ent of entries) {
      if (IGNORE_SCAN_DIRS.has(ent.name)) continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (ent.isFile() && STYLE_UI_EXT_RE.test(ent.name)) results.push(full);
    }
  };
  walk(rootDir);
  return results;
}

/** @param {string} rootDir @returns {string[]} */
function getStagedUiFiles(rootDir) {
  try {
    const out = execFileSync('git', ['-C', rootDir, 'diff', '--cached', '--name-only', '--diff-filter=ACMR'], { encoding: 'utf-8' });
    return out.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && STYLE_UI_EXT_RE.test(l)).map((l) => path.resolve(rootDir, l)).filter((f) => fs.existsSync(f));
  } catch {
    return [];
  }
}

/** @returns {boolean} */
function runSelfTest() {
  let ok = true;
  /** @param {boolean} cond @param {string} msg */
  const assert = (cond, msg) => { if (!cond) { console.error(`[FAIL] ${msg}`); ok = false; } };

  const tmpNonUi = fs.mkdtempSync(path.join(os.tmpdir(), 'style-guard-nonui-'));
  fs.writeFileSync(path.join(tmpNonUi, 'package.json'), JSON.stringify({ name: 'cli-only', dependencies: { zod: '^3.0.0' } }));
  assert(!hasUiSurface(tmpNonUi), 'Non-UI project should return hasUiSurface=false');
  fs.rmSync(tmpNonUi, { recursive: true, force: true });

  const tmpUi = fs.mkdtempSync(path.join(os.tmpdir(), 'style-guard-ui-'));
  fs.writeFileSync(path.join(tmpUi, 'package.json'), JSON.stringify({ name: 'web-app', dependencies: { next: '^15.0.0', react: '^19.0.0' } }));
  assert(hasUiSurface(tmpUi), 'Next.js project should return hasUiSurface=true');
  fs.rmSync(tmpUi, { recursive: true, force: true });

  const badCss = `body { background-color: #FAF8F5; font-family: 'Instrument Serif', serif; }\n.dots { background-image: radial-gradient(circle, #ccc 1px, transparent 1px); background-size: 16px 16px; }\n.card { border-left: 4px solid #3b82f6; }`;
  const cssRes = checkStyleFile('src/styles/landing.css', badCss);
  assert(!cssRes.passed && cssRes.findings.some((f) => f.ruleId === 'SLOP-04') && cssRes.findings.some((f) => f.ruleId === 'SLOP-12'), 'Bad CSS should fail');

  const badTsx = `export function Hero() { return (<section whileInView={{ opacity: 1 }}><span className="rounded-full">New</span><h1>Build <em>faster</em></h1><p>sin esfuerzo · rapido</p><button>Go <ArrowRight /></button><Sparkles /><span className="animate-pulse bg-green-500 rounded-full" /></section>); }`;
  const tsxRes = checkStyleFile('src/components/Hero.tsx', badTsx);
  assert(!tsxRes.passed && ['SLOP-01', 'SLOP-05', 'SLOP-06', 'SLOP-10', 'SLOP-15', 'SLOP-19'].every((id) => tsxRes.findings.some((f) => f.ruleId === id)), 'Bad TSX should fail');

  assert(checkStyleFile('src/styles/Hero.module.css', `.page { background-color: #F9FAFB; color: #0F1117; }`).passed, 'Clean CSS should pass');
  assert(checkStyleFile('src/components/Hero.tsx', `<main><h1>Plataforma</h1><button type="button">Acceso</button></main>`).passed, 'Clean TSX should pass');
  return ok;
}

/**
 * @param {string[]} files
 * @param {string} rootDir
 * @param {{ quietStdout?: boolean }} [options]
 * @returns {number}
 */
function auditFiles(files, rootDir, options = {}) {
  const logOut = options.quietStdout ? console.error : console.log;
  if (!hasUiSurface(rootDir)) { logOut(`${styleLabel()} No UI/UX surface detected — skipping style checks.`); return 0; }
  const allowTailwind = isTailwindAllowed(rootDir);
  let blocking = 0;
  let warns = 0;

  for (const file of files) {
    if (!STYLE_UI_EXT_RE.test(file) || !fs.existsSync(file)) continue;
    const res = checkStyleFile(file, fs.readFileSync(file, 'utf-8'), { allowTailwind, rootDir });
    for (const f of res.findings) {
      const loc = f.line ? `:${f.line}` : '';
      const rel = path.relative(rootDir, file) || file;
      if ((f.severity || 'ERROR') === 'WARNING') { warns++; console.warn(`${styleLabel()} [WARN:${f.ruleId}] ${rel}${loc}: ${f.message}`); }
      else { blocking++; console.error(`${styleLabel()} [${f.ruleId}] ${rel}${loc}: ${f.message}`); }
    }
  }
  if (blocking > 0) { console.error(`${styleLabel()} Blocked: ${blocking} style violation(s) (${warns} warning(s)).`); return 1; }
  if (files.some((f) => STYLE_UI_EXT_RE.test(f))) logOut(`${styleLabel()} Style check PASSED.`);
  return 0;
}

async function main() {
  const args = process.argv.slice(2);
  const rootDir = process.cwd();
  if (args.includes('--test')) { const ok = runSelfTest(); if (ok) console.log(`${styleLabel()} pre-commit-style-guard self-tests PASSED.`); process.exit(ok ? 0 : 1); }
  if (args.includes('--staged')) process.exit(auditFiles(getStagedUiFiles(rootDir), rootDir));
  const auditIdx = args.indexOf('--audit');
  if (auditIdx !== -1) {
    const targetDir = path.resolve(args[auditIdx + 1] && !args[auditIdx + 1].startsWith('--') ? args[auditIdx + 1] : rootDir);
    const code = hasUiSurface(targetDir) ? auditFiles(collectUiFiles(targetDir), targetDir) : 0;
    process.exit(args.includes('--no-exit') ? 0 : code);
  }
  if (args.length > 0) process.exit(auditFiles(args.filter((a) => !a.startsWith('--')).map((a) => path.resolve(rootDir, a)), rootDir));

  const raw = (await readHookStdin(250)).trim();
  if (!raw) process.exit(0);
  let payload = {};
  try { payload = JSON.parse(raw); } catch (err) {
    const reason = `${styleLabel()}: Invalid hook payload JSON (fail-closed): ${err instanceof Error ? err.message : String(err)}`;
    console.error(reason);
    console.log(JSON.stringify({ continue: false, reason }));
    process.exit(1);
  }
  const event = parseProviderPayload(payload, { eventType: 'preToolUse' });
  if (/\bgit\s+commit\b/.test(event.command || '') && hasUiSurface(event.cwd)) {
    const code = auditFiles(getStagedUiFiles(event.cwd), event.cwd, { quietStdout: true });
    emitProviderResponse({
      decision: code === 0 ? 'allow' : 'block',
      hookName: 'pre-commit-style-guard',
      ruleId: code === 0 ? undefined : 'STYLE_PRE_COMMIT_VIOLATION',
      reason: code === 0 ? undefined : `${styleLabel()}: Staged UI/style files failed style check.`
    }, event);
    return;
  }
  emitProviderResponse({ decision: 'allow', hookName: 'pre-commit-style-guard' }, event);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) main();
