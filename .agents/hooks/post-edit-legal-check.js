#!/usr/bin/env node
/**
 * ==============================================================================
 * POST-EDIT LEGAL & COMPLIANCE CHECK (postInvocation Hook)
 * ==============================================================================
 * Static deterministic checks: GDPR fonts, COPPA age gate, CAN-SPAM unsubscribe,
 * DMCA §512 upload notice, and HIPAA/GDPR/LGPD sensitive PII/health guard.
 * ==============================================================================
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { getHookLabel } from './theme-loader.js';

const legalLabel = () => getHookLabel('legal');
const simLabel = () => getHookLabel('sim');

/**
 * @typedef {{ id: string, name: string, category: string, message: string, severity: string }} LegalRule
 * @typedef {{ ruleId: string, ruleName: string, category: string, message: string, severity: string, file: string }} LegalViolation
 * @typedef {{ allowExternalFonts?: boolean, rigidity?: string }} LegalCheckOptions
 * @typedef {{ targetDir: string, appSurfaceDetected: boolean, filesScanned: number, ok: boolean, issues: LegalViolation[], passed: string[], warnings: string[], failures: string[] }} LegalAuditReport
 */

/** @type {LegalRule[]} */
export const LEGAL_RULES = [
  { id: 'LEGAL_EXTERNAL_GOOGLE_FONTS', name: 'GDPR Self-Hosted Fonts Policy', category: 'GDPR', message: 'External Google Fonts URL detected (leaks visitor IP). Self-host via @fontsource or next/font/google.', severity: 'ERROR' },
  { id: 'LEGAL_COPPA_AGE_GATE_MISSING', name: 'COPPA Age Verification Gate', category: 'COPPA', message: 'User registration flow lacks age/DOB verification or under-13 parental consent gate.', severity: 'WARNING' },
  { id: 'LEGAL_EMAIL_UNSUBSCRIBE_MISSING', name: 'CAN-SPAM Email Unsubscribe Header', category: 'CAN-SPAM', message: 'Email dispatch lacks List-Unsubscribe/unsubscribe link (mark @legal-transactional-only if strictly transactional).', severity: 'WARNING' },
  { id: 'LEGAL_USER_UPLOAD_DMCA_NOTICE', name: 'DMCA Safe Harbor Upload Notice', category: 'DMCA', message: 'User upload surface requires DMCA takedown channel in Terms and Copyright Agent registration.', severity: 'WARNING' },
  { id: 'LEGAL_SENSITIVE_PII_HEALTH_GUARD', name: 'HIPAA/GDPR/LGPD Sensitive Data Guard', category: 'HIPAA/GDPR/LGPD', message: 'Unmasked sensitive health or identity data logged to console or stored unencrypted in localStorage.', severity: 'WARNING' }
];

const SCANNABLE_EXTENSIONS = new Set([
  '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.astro', '.html', '.htm',
  '.css', '.scss', '.vue', '.svelte', '.py', '.go', '.rs', '.php', '.rb'
]);

const SKIP_DIRS = new Set([
  'node_modules', 'dist', '.next', 'target', '.git', '.turbo', 'build', '.astro',
  '.venv', 'coverage', 'ncc-bundle', '.output', 'instaladores', 'playwright-report',
  '__pycache__', '.cargo', '.agents', '.vercel', 'test', 'tests', 'examples', 'docs', 'scripts', 'templates'
]);

const GOOGLE_FONTS_REGEX = /https?:\/\/fonts\.(?:googleapis|gstatic)\.com/i;
const REGISTER_TRIGGER_REGEX = /(?:['"`]\/(?:api\/)?auth\/register(?:-[a-z-]+)?['"`]|['"`]\/register-(?:client|technician|user)['"`]|\b(?:function|const)\s+handleRegister\b|\bRegisterUserUseCase\b|createUserWithEmailAndPassword|supabase\.auth\.signUp\s*\(|<form[^>]*register)/i;
const AGE_GATE_INDICATOR_REGEX = /(?:dateOfBirth|birthDate|birth_date|fecha_?nacimiento|minAge|age_?verified|isAdult|mayor\s+de\s+(?:13|18)|under.?13|coppa|ageGate|age_gate|confirmAge|@legal-age-verified)/i;
const EMAIL_DISPATCH_REGEX = /(?:api\.resend\.com\/emails|resend\.emails\.send|createTransport\s*\(|sgMail\.send|postmark|SendEmailCommand|\bsendEmail\s*\()/i;
const EMAIL_PAYLOAD_REGEX = /\b(?:html|text|subject)\s*:/i;
const UNSUBSCRIBE_INDICATOR_REGEX = /(?:List-Unsubscribe|unsubscribe|desuscrib|darse\s+de\s+baja|@legal-transactional-only)/i;
const UPLOAD_TRIGGER_REGEX = /(?:type\s*=\s*["']file["']|expo-image-picker|launchImageLibrary|FileInterceptor|multer\s*\(|cloudinary\.uploader|PutObjectCommand)/i;
const DMCA_INDICATOR_REGEX = /(?:dmca|copyright|takedown|@legal-internal-upload|@legal-dmca-covered)/i;
const PII_HEALTH_REGEX = /(?:console\.(?:log|info|debug)|localStorage\.setItem)\s*\([^)\n]*(?:patient|diagnosis|medicalRecord|historia_?clinica|\bdni\b|\bssn\b|passport|birthDate|dateOfBirth)/i;
const APP_SURFACE_PATH_REGEX = /(?:^|\/)(?:apps\/|src\/pages\/|src\/app\/|src\/layouts\/|src\/routes\/)/;
const PRIVACY_TERMS_PATH_REGEX = /(?:privacy|privacidad|terms|terminos)/i;
const DMCA_DOC_REGEX = /(?:dmca|copyright\s+agent|agente\s+de\s+derechos\s+de\s+autor|512\s*\(c\)|takedown)/i;

/** @param {string} code @param {number} startIdx @param {string[]} out @returns {number} */
function consumeQuotedString(code, startIdx, out) {
  const quote = code[startIdx];
  out.push(quote);
  let i = startIdx + 1;
  while (i < code.length) {
    const ch = code[i];
    out.push(ch);
    if (ch === '\\' && i + 1 < code.length) {
      out.push(code[i + 1]);
      i += 2;
      continue;
    }
    i++;
    if (ch === quote) break;
  }
  return i;
}

/** @param {string} code @param {number} startIdx @param {string} endToken @param {string[]} out @returns {number} */
function skipCommentSpan(code, startIdx, endToken, out) {
  let i = startIdx;
  while (i < code.length && !code.startsWith(endToken, i)) {
    out.push(code[i] === '\n' ? '\n' : ' ');
    i++;
  }
  if (i < code.length) {
    for (let k = 0; k < endToken.length; k++) out.push(' ');
    return i + endToken.length;
  }
  return i;
}

/** @param {string} code @returns {string} */
function stripCommentsKeepStrings(code = '') {
  /** @type {string[]} */
  const out = [];
  let i = 0;
  while (i < code.length) {
    const ch = code[i];
    if (ch === "'" || ch === '"' || ch === '`') {
      i = consumeQuotedString(code, i, out);
      continue;
    }
    if (code.startsWith('<!--', i)) { i = skipCommentSpan(code, i + 4, '-->', out); continue; }
    if (code.startsWith('/*', i)) { i = skipCommentSpan(code, i + 2, '*/', out); continue; }
    if (code.startsWith('//', i)) { i = skipCommentSpan(code, i + 2, '\n', out); continue; }
    out.push(ch);
    i++;
  }
  return out.join('');
}

/** @param {string} baseSeverity @param {string} rigidity @returns {string} */
function resolveSeverity(baseSeverity, rigidity) {
  if (rigidity === 'fast-track' && baseSeverity === 'ERROR') return 'WARNING';
  if (rigidity === 'strict' && baseSeverity === 'WARNING') return 'ERROR';
  return baseSeverity;
}

/** @param {string} ruleId @param {string} filePath @param {string} rigidity @returns {LegalViolation | null} */
function createViolation(ruleId, filePath, rigidity) {
  const rule = LEGAL_RULES.find(r => r.id === ruleId);
  if (!rule) return null;
  return {
    ruleId: rule.id,
    ruleName: rule.name,
    category: rule.category,
    message: rule.message,
    severity: resolveSeverity(rule.severity, rigidity),
    file: filePath
  };
}

/**
 * Scans a single file for deterministic legal and regulatory traps.
 * @param {string} filePath
 * @param {string} content
 * @param {LegalCheckOptions} [options]
 * @returns {LegalViolation[]}
 */
export function checkFileLegalCompliance(filePath, content, options = {}) {
  const ext = path.extname(String(filePath || '')).toLowerCase();
  if (!ext || !SCANNABLE_EXTENSIONS.has(ext)) return [];

  const allowExternalFonts = options.allowExternalFonts ?? (process.env.ALLOW_EXTERNAL_FONTS === 'true');
  const rigidity = String(options.rigidity || process.env.SHIELD_RIGIDITY || 'standard').toLowerCase();
  const stripped = stripCommentsKeepStrings(content);
  /** @type {LegalViolation[]} */
  const issues = [];
  /** @param {string} ruleId */
  const pushRule = (ruleId) => {
    const v = createViolation(ruleId, filePath, rigidity);
    if (v) issues.push(v);
  };

  if (!allowExternalFonts && GOOGLE_FONTS_REGEX.test(stripped)) pushRule('LEGAL_EXTERNAL_GOOGLE_FONTS');
  if (REGISTER_TRIGGER_REGEX.test(stripped) && !AGE_GATE_INDICATOR_REGEX.test(content)) pushRule('LEGAL_COPPA_AGE_GATE_MISSING');
  if (EMAIL_DISPATCH_REGEX.test(stripped) && EMAIL_PAYLOAD_REGEX.test(stripped) && !UNSUBSCRIBE_INDICATOR_REGEX.test(content)) pushRule('LEGAL_EMAIL_UNSUBSCRIBE_MISSING');
  if (UPLOAD_TRIGGER_REGEX.test(stripped) && !DMCA_INDICATOR_REGEX.test(content)) pushRule('LEGAL_USER_UPLOAD_DMCA_NOTICE');
  if (PII_HEALTH_REGEX.test(stripped)) pushRule('LEGAL_SENSITIVE_PII_HEALTH_GUARD');
  return issues;
}

/** @param {string} root @returns {{ files: string[], hasPrivacyTerms: boolean, hasDmcaDoc: boolean }} */
function collectProjectArtifacts(root) {
  /** @type {string[]} */
  const files = [];
  let hasPrivacyTerms = false;
  let hasDmcaDoc = false;

  /** @param {string} currentDir */
  function walk(currentDir) {
    /** @type {fs.Dirent[]} */
    let entries = [];
    try { entries = fs.readdirSync(currentDir, { withFileTypes: true }); }
    catch { /* fallback: unreadable directory */ return; }

    for (const entry of entries) {
      const name = entry.name;
      if (SKIP_DIRS.has(name) || name.startsWith('.agents.backup.') || name.startsWith('.tmp-')) continue;
      const fullPath = path.join(currentDir, name);
      const rel = path.relative(root, fullPath).replace(/\\/g, '/');
      const isLegalArea = /^(?:apps|src|docs\/legal)\//.test(rel);

      if (entry.isDirectory()) {
        if (isLegalArea && PRIVACY_TERMS_PATH_REGEX.test(rel)) hasPrivacyTerms = true;
        walk(fullPath);
        continue;
      }
      if (!entry.isFile()) continue;
      if (isLegalArea && PRIVACY_TERMS_PATH_REGEX.test(rel)) hasPrivacyTerms = true;
      if (isLegalArea && /(?:terms|terminos|legal|dmca)/i.test(rel)) {
        try {
          if (DMCA_DOC_REGEX.test(fs.readFileSync(fullPath, 'utf-8'))) hasDmcaDoc = true;
        } catch { /* fallback: unreadable doc file */ }
      }
      const ext = path.extname(name).toLowerCase();
      if (SCANNABLE_EXTENSIONS.has(ext) && !/\.(?:test|spec)\.[cm]?[jt]sx?$/i.test(name)) files.push(fullPath);
    }
  }

  walk(root);
  return { files, hasPrivacyTerms, hasDmcaDoc };
}

/**
 * Audits an entire project directory for legal/compliance risks.
 * @param {string} [rootDir]
 * @param {LegalCheckOptions} [options]
 * @returns {LegalAuditReport}
 */
export function auditProjectLegalCompliance(rootDir = process.cwd(), options = {}) {
  const root = path.resolve(rootDir);
  const { files, hasPrivacyTerms, hasDmcaDoc } = collectProjectArtifacts(root);
  /** @type {LegalViolation[]} */
  const issues = [];
  let appSurfaceDetected = false;
  let hasUploadSurface = false;
  let filesScanned = 0;

  for (const fullPath of files) {
    try {
      if (fs.statSync(fullPath).size > 512 * 1024) continue;
      const content = fs.readFileSync(fullPath, 'utf-8');
      filesScanned++;
      const rel = path.relative(root, fullPath).replace(/\\/g, '/');
      if (APP_SURFACE_PATH_REGEX.test(rel)) appSurfaceDetected = true;
      if (UPLOAD_TRIGGER_REGEX.test(stripCommentsKeepStrings(content)) && !/@legal-internal-upload/i.test(content)) hasUploadSurface = true;
      const fileIssues = checkFileLegalCompliance(rel, content, options);
      if (fileIssues.length > 0) {
        appSurfaceDetected = true;
        issues.push(...fileIssues);
      }
    } catch { /* fallback: skip unreadable file */ }
  }

  /** @type {string[]} */
  const passed = [];
  /** @type {string[]} */
  const warnings = [];
  /** @type {string[]} */
  const failures = [];

  if (!appSurfaceDetected) {
    passed.push('Legal compliance check ready (no public web/auth/upload surface detected).');
    return { targetDir: root, appSurfaceDetected, filesScanned, ok: true, issues, passed, warnings, failures };
  }

  for (const issue of issues) {
    const line = `[${issue.category}] ${issue.ruleId} in ${issue.file}: ${issue.message}`;
    if (issue.severity === 'ERROR') failures.push(line);
    else warnings.push(line);
  }

  if (!issues.some(i => i.ruleId === 'LEGAL_EXTERNAL_GOOGLE_FONTS')) passed.push('GDPR self-hosted fonts policy verified (0 external Google Fonts references).');
  if (hasPrivacyTerms) passed.push('Privacy Policy / Terms legal surface detected.');
  else warnings.push('[GDPR/Legal] LEGAL_PRIVACY_TERMS_MISSING: No Privacy Policy or Terms route/doc found under apps/, src/, or docs/legal/.');
  if (hasUploadSurface && !hasDmcaDoc) warnings.push('[DMCA] LEGAL_DMCA_POLICY_MISSING: Upload surface detected without DMCA Copyright Agent documentation in Terms/legal docs.');

  return { targetDir: root, appSurfaceDetected, filesScanned, ok: failures.length === 0, issues, passed, warnings, failures };
}

function runSelfTest() {
  console.log(`${simLabel()} ${legalLabel()}: Running post-edit legal compliance self-test...`);
  const fontBad = `<link href="https://fonts.googleapis.com/css2?family=Inter" rel="stylesheet" />`;
  const regBad = `app.post('/api/auth/register-client', async (c) => c.json({ ok: true }));`;
  const mailBad = `fetch('https://api.resend.com/emails', { body: JSON.stringify({ subject: 'Promo', html: '<p>Hi</p>' }) });`;
  const upBad = `export const Avatar = () => <input type="file" accept="image/*" />;`;
  const piiBad = `console.log('Patient:', patient.dni, diagnosis);`;
  const clean = [
    `import { Inter } from 'next/font/google';`,
    `<!-- <link href="https://fonts.googleapis.com/css2?family=Inter" /> -->`,
    `app.post('/api/auth/register', (req) => ({ birthDate: req.birthDate }));`,
    `// @legal-transactional-only`,
    `fetch('https://api.resend.com/emails', { body: JSON.stringify({ subject: 'Reset', html: '<p>Code</p>' }) });`,
    `// @legal-internal-upload`,
    `export const SyncImport = () => <input type="file" />;`,
    `export const RegisterQuickSale = () => true;`
  ].join('\n');

  const ok = [
    checkFileLegalCompliance('Layout.astro', fontBad).some(i => i.ruleId === 'LEGAL_EXTERNAL_GOOGLE_FONTS' && i.severity === 'ERROR'),
    checkFileLegalCompliance('auth.routes.ts', regBad).some(i => i.ruleId === 'LEGAL_COPPA_AGE_GATE_MISSING'),
    checkFileLegalCompliance('mailer.ts', mailBad).some(i => i.ruleId === 'LEGAL_EMAIL_UNSUBSCRIBE_MISSING'),
    checkFileLegalCompliance('Avatar.tsx', upBad).some(i => i.ruleId === 'LEGAL_USER_UPLOAD_DMCA_NOTICE'),
    checkFileLegalCompliance('triage.ts', piiBad).some(i => i.ruleId === 'LEGAL_SENSITIVE_PII_HEALTH_GUARD'),
    checkFileLegalCompliance('clean.tsx', clean).length === 0
  ].every(Boolean);

  if (ok) {
    console.log(`${legalLabel()}: All legal compliance checks PASSED.`);
    process.exit(0);
  }
  console.error(`${legalLabel()}: Self-test detected missing or false-positive rule verdict.`);
  process.exit(1);
}

function runCli() {
  if (process.argv.includes('--test')) { runSelfTest(); return; }
  const auditIdx = process.argv.indexOf('--audit');
  if (auditIdx !== -1) {
    const dir = process.argv[auditIdx + 1] && !process.argv[auditIdx + 1].startsWith('--') ? process.argv[auditIdx + 1] : process.cwd();
    const report = auditProjectLegalCompliance(dir);
    console.log(JSON.stringify(report, null, 2));
    process.exit(report.ok ? 0 : 1);
  }

  const files = process.argv.slice(2).filter(f => {
    if (f.startsWith('--') || !fs.existsSync(f)) return false;
    const norm = f.replace(/\\/g, '/');
    return !/(?:^|\/)(?:test|tests)\//.test(norm) && !/\.(?:test|spec)\.[cm]?[jt]sx?$/i.test(norm) && !/(?:^|\/)\.agents\/hooks\/post-edit-legal-check\.js$/.test(norm);
  });
  /** @type {LegalViolation[]} */
  const totalIssues = [];
  for (const file of files) {
    try { totalIssues.push(...checkFileLegalCompliance(file, fs.readFileSync(file, 'utf-8'))); }
    catch { /* fallback: skip unreadable staged file */ }
  }
  if (totalIssues.length === 0) { console.log(JSON.stringify({ compliant: true, issues: [] })); process.exit(0); }
  console.log(JSON.stringify({ compliant: !totalIssues.some(i => i.severity === 'ERROR'), issues: totalIssues, summary: `Legal compliance check found ${totalIssues.length} issue(s).` }, null, 2));
  process.exit(totalIssues.some(i => i.severity === 'ERROR') ? 1 : 0);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  runCli();
}
