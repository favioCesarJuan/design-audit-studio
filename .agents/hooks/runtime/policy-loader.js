/**
 * ==============================================================================
 * STNG GOVERNANCE RUNTIME — ADAPTIVE POLICY LOADER & SUPPRESSION ENGINE
 * ==============================================================================
 * Loads `.agents/policy.json`, resolves built-in stack profiles, evaluates glob
 * exclusions, and parses audited inline suppressions (`stng-disable-next-line`).
 * ==============================================================================
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

/**
 * @typedef {'off'|'warn'|'error'} RuleSeverityOverride
 * @typedef {'ui-style'|'legal-advisory'|'mobile-store'} PolicyPackName
 * @typedef {{
 *   schemaVersion: number,
 *   profile: string,
 *   packs: PolicyPackName[],
 *   rigidity: 'standard' | 'strict' | 'fast-track' | string,
 *   workspaceBoundary: 'off' | 'warn' | 'block',
 *   strictStyleSlop: boolean,
 *   ignorePaths: string[],
 *   rules: Record<string, RuleSeverityOverride>,
 *   thresholds: {
 *     maxFileLines: number,
 *     maxFunctionLines: number,
 *     maxParams: number,
 *     maxControlNesting: number,
 *     circuitMaxEdits: number,
 *     circuitWindowMs: number
 *   },
 *   cascade: {
 *     globalConfigPatterns: string[],
 *     customEdges: Array<{ from: string, affects: string[] }>
 *   },
 *   audit: {
 *     logAllowed: boolean,
 *     jsonl: boolean,
 *     legacyJson: boolean
 *   }
 * }} StngPolicyConfig
 *
 * @typedef {{
 *   line: number,
 *   rules: string[],
 *   reason: string,
 *   scope: 'next-line' | 'block'
 * }} InlineSuppression
 */

export const DEFAULT_THRESHOLDS = {
  maxFileLines: 400,
  maxFunctionLines: 80,
  maxParams: 5,
  maxControlNesting: 4,
  circuitMaxEdits: 5,
  circuitWindowMs: 10 * 60 * 1000
};

/** @type {Record<string, Partial<StngPolicyConfig>>} */
export const BUILT_IN_PROFILES = {
  minimal: {
    packs: [],
    rigidity: 'standard',
    workspaceBoundary: 'warn',
    strictStyleSlop: false,
    rules: {
      NO_TAILWIND_IMPORT: 'off',
      NO_RAW_CONSOLE_LOG_PRODUCTION: 'off',
      KISS_EXCESSIVE_FILE_LENGTH: 'off',
      KISS_LONG_FUNCTION: 'off',
      KISS_EXCESSIVE_PARAMS: 'off',
      KISS_DEEP_NESTING: 'off',
      KISS_SWALLOWED_ERROR: 'warn',
      LEGAL_COPPA_AGE_GATE_MISSING: 'off',
      LEGAL_EMAIL_UNSUBSCRIBE_MISSING: 'off',
      LEGAL_USER_UPLOAD_DMCA_NOTICE: 'off'
    }
  },
  'node-backend': {
    packs: [],
    rigidity: 'standard',
    workspaceBoundary: 'warn',
    strictStyleSlop: false,
    rules: {
      NO_TAILWIND_IMPORT: 'off',
      NO_CONTINUOUS_POLLING: 'error',
      NO_CLIENT_SECRET_ENV: 'error'
    }
  },
  'web-css-modules': {
    packs: ['ui-style', 'legal-advisory'],
    rigidity: 'standard',
    workspaceBoundary: 'warn',
    strictStyleSlop: false,
    rules: {
      NO_TAILWIND_IMPORT: 'error',
      LEGAL_EXTERNAL_GOOGLE_FONTS: 'error'
    }
  },
  'web-tailwind': {
    packs: ['ui-style', 'legal-advisory'],
    rigidity: 'standard',
    workspaceBoundary: 'warn',
    strictStyleSlop: false,
    rules: {
      NO_TAILWIND_IMPORT: 'off',
      'STYLE-TAILWIND': 'off',
      LEGAL_EXTERNAL_GOOGLE_FONTS: 'error'
    }
  },
  'mobile-expo': {
    packs: ['ui-style', 'legal-advisory', 'mobile-store'],
    rigidity: 'standard',
    workspaceBoundary: 'warn',
    strictStyleSlop: false,
    rules: {
      NO_TAILWIND_IMPORT: 'off',
      'STYLE-TAILWIND': 'off'
    }
  },
  'strict-enterprise': {
    packs: ['ui-style', 'legal-advisory', 'mobile-store'],
    rigidity: 'strict',
    workspaceBoundary: 'block',
    strictStyleSlop: true,
    rules: {
      NO_RAW_CONSOLE_LOG_PRODUCTION: 'error',
      KISS_SWALLOWED_ERROR: 'error',
      LEGAL_COPPA_AGE_GATE_MISSING: 'error',
      LEGAL_SENSITIVE_PII_HEALTH_GUARD: 'error'
    }
  },
  polyglot: {
    packs: [],
    rigidity: 'standard',
    workspaceBoundary: 'warn',
    strictStyleSlop: false,
    rules: {
      NO_TAILWIND_IMPORT: 'off',
      'STYLE-TAILWIND': 'off'
    }
  }
};

/**
 * Converts a simple glob pattern (*, **, ?) into a RegExp and tests relPath.
 * @param {string} relPath
 * @param {string[]} [patterns]
 * @returns {boolean}
 */
export function matchGlob(relPath, patterns = []) {
  if (!Array.isArray(patterns) || patterns.length === 0) return false;
  const norm = String(relPath || '').replace(/\\/g, '/').replace(/^\.\//, '');
  for (const pat of patterns) {
    const p = String(pat || '').trim().replace(/\\/g, '/').replace(/^\.\//, '');
    if (!p) continue;
    const regexStr = p
      .replace(/[.+^${}()|[\]\\]/g, '\\$&')
      .replace(/\*\*\//g, '__GLOBSTAR_SLASH__')
      .replace(/\*\*/g, '__GLOBSTAR__')
      .replace(/\*/g, '[^/]*')
      .replace(/\?/g, '[^/]')
      .replace(/__GLOBSTAR_SLASH__/g, '(?:.+/)?')
      .replace(/__GLOBSTAR__/g, '.*');
    if (new RegExp(`^${regexStr}$`).test(norm)) return true;
  }
  return false;
}

/**
 * Loads `.agents/policy.json` merged with its selected built-in profile and env overrides.
 * @param {string} [rootDir]
 * @returns {StngPolicyConfig}
 */
export function loadPolicyConfig(rootDir = process.cwd()) {
  const root = path.resolve(rootDir);
  const policyPath = path.join(root, '.agents', 'policy.json');
  /** @type {Record<string, any>} */
  let raw = {};

  if (fs.existsSync(policyPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(policyPath, 'utf-8'));
      if (parsed && typeof parsed === 'object') raw = parsed;
    } catch { /* fallback: malformed policy.json uses defaults */ }
  }

  const profileName = String(raw.profile || 'default');
  const profileBase = BUILT_IN_PROFILES[profileName] || {};

  const rigidity = String(
    process.env.SHIELD_RIGIDITY ||
    raw.rigidity ||
    profileBase.rigidity ||
    'standard'
  ).toLowerCase();

  /** @type {Record<string, RuleSeverityOverride>} */
  const mergedRules = {
    ...(profileBase.rules || {}),
    ...(raw.rules && typeof raw.rules === 'object' ? raw.rules : {})
  };

  if (process.env.ALLOW_TAILWIND === 'true') {
    mergedRules.NO_TAILWIND_IMPORT = 'off';
    mergedRules['STYLE-TAILWIND'] = 'off';
  }

  const thresholds = {
    ...DEFAULT_THRESHOLDS,
    ...(raw.thresholds && typeof raw.thresholds === 'object' ? raw.thresholds : {})
  };

  const cascade = {
    globalConfigPatterns: Array.isArray(raw.cascade?.globalConfigPatterns) ? raw.cascade.globalConfigPatterns : [],
    customEdges: Array.isArray(raw.cascade?.customEdges) ? raw.cascade.customEdges : []
  };

  const audit = {
    logAllowed: Boolean(raw.audit?.logAllowed ?? false),
    jsonl: raw.audit?.jsonl !== false,
    legacyJson: raw.audit?.legacyJson !== false
  };

  const packs = Array.isArray(raw.packs)
    ? raw.packs.map((/** @type {any} */ p) => /** @type {PolicyPackName} */ (String(p)))
    : (Array.isArray(profileBase.packs) ? [...profileBase.packs] : []);

  return {
    schemaVersion: Number(raw.schemaVersion || 1),
    profile: profileName,
    packs,
    rigidity,
    workspaceBoundary: raw.workspaceBoundary || profileBase.workspaceBoundary || (rigidity === 'strict' ? 'block' : 'warn'),
    strictStyleSlop: Boolean(raw.strictStyleSlop ?? profileBase.strictStyleSlop ?? false),
    ignorePaths: Array.isArray(raw.ignorePaths) ? raw.ignorePaths : [],
    rules: mergedRules,
    thresholds,
    cascade,
    audit
  };
}

/**
 * Resolves effective severity for a rule after policy.json overrides and rigidity.
 * Returns null if the rule is disabled (`off`).
 * @param {string} ruleId
 * @param {string} baseSeverity
 * @param {StngPolicyConfig} policy
 * @returns {'WARNING' | 'ERROR' | 'CRITICAL' | 'HIGH' | null}
 */
export function resolveRuleSeverity(ruleId, baseSeverity, policy) {
  const override = policy?.rules?.[ruleId];
  if (override === 'off') return null;
  let sev = baseSeverity;
  if (override === 'warn') sev = 'WARNING';
  else if (override === 'error') sev = 'ERROR';

  const rigidity = String(policy?.rigidity || 'standard').toLowerCase();
  if (rigidity === 'fast-track' && (sev === 'ERROR' || sev === 'CRITICAL' || sev === 'HIGH')) {
    return 'WARNING';
  }
  if (rigidity === 'strict' && sev === 'WARNING') {
    return 'ERROR';
  }
  return /** @type {'WARNING' | 'ERROR' | 'CRITICAL' | 'HIGH'} */ (sev);
}

/**
 * Parses `// stng-disable-next-line RULE_ID -- reason` and `/* stng-disable RULE_ID -- reason * /`.
 * @param {string} content
 * @returns {InlineSuppression[]}
 */
export function parseInlineSuppressions(content = '') {
  /** @type {InlineSuppression[]} */
  const suppressions = [];
  const lines = String(content || '').split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const nextMatch = line.match(/(?:\/\/|#|<!--)\s*stng-disable-next-line\s+([A-Za-z0-9_,\s-]+?)(?:\s+--\s*(.+?))?(?:\s*-->)?\s*$/);
    if (nextMatch) {
      const rules = nextMatch[1].split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);
      const reason = (nextMatch[2] || 'suppressed inline').trim();
      if (rules.length === 0) continue;
      suppressions.push({ line: i + 2, rules, reason, scope: 'next-line' });
      continue;
    }

    const blockMatch = line.match(/(?:\/\/|\/\*|#|<!--)\s*stng-disable\s+([A-Za-z0-9_,\s-]+?)(?:\s+--\s*(.+?))?(?:\s*\*\/|\s*-->)?\s*$/);
    if (!blockMatch || line.includes('stng-disable-next-line')) continue;
    const rules = blockMatch[1].split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);
    if (rules.length === 0) continue;
    const reason = (blockMatch[2] || 'file/block suppression').trim();
    suppressions.push({ line: i + 1, rules, reason, scope: 'block' });
  }

  return suppressions;
}

/**
 * Checks if a rule violation is suppressed by inline directives.
 * @param {string} ruleId
 * @param {number | undefined} lineNumber
 * @param {InlineSuppression[]} suppressions
 * @returns {InlineSuppression | null}
 */
export function findMatchingSuppression(ruleId, lineNumber, suppressions) {
  for (const sup of suppressions) {
    if (!sup.rules.includes(ruleId) && !sup.rules.includes('*')) continue;
    if (sup.scope === 'block') return sup;
    if (sup.scope === 'next-line' && (!lineNumber || sup.line === lineNumber)) return sup;
  }
  return null;
}
