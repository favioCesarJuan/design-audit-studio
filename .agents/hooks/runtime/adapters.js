/**
 * ==============================================================================
 * STNG GOVERNANCE RUNTIME — PROVIDER ADAPTERS
 * ==============================================================================
 * Bidirectional adapters aligned with official hook specs for:
 *   - claude (Claude Code)
 *   - gemini (Gemini CLI)
 *   - cursor (Cursor Hooks)
 *   - antigravity (Antigravity / STNG native)
 *   - generic (CLI / CI / fallback)
 * ==============================================================================
 */

import fs from 'node:fs';
import process from 'node:process';
import {
  classifyTool,
  extractFilePaths,
  normalizeEventType
} from './event-schema.js';

/**
 * @typedef {import('./event-schema.js').AdapterName} AdapterName
 * @typedef {import('./event-schema.js').GovernanceEventType} GovernanceEventType
 * @typedef {import('./event-schema.js').GovernanceEvent} GovernanceEvent
 * @typedef {import('./event-schema.js').GovernanceDecision} GovernanceDecision
 * @typedef {{ exitCode: number, stdoutJson: Record<string, any>, stderrText: string | null }} FormattedResponse
 */

/**
 * Detects the provider adapter from raw JSON payload or explicit hint.
 * @param {Record<string, any>} [raw]
 * @param {string} [explicitAdapter]
 * @returns {AdapterName}
 */
export function detectAdapter(raw = {}, explicitAdapter = 'auto') {
  const explicit = String(explicitAdapter || 'auto').trim().toLowerCase();
  if (explicit === 'claude' || explicit === 'gemini' || explicit === 'cursor' || explicit === 'antigravity' || explicit === 'generic') {
    return explicit;
  }
  if (!raw || typeof raw !== 'object') return 'generic';

  const hookEvent = String(raw.hook_event_name || raw.hookEventName || '');
  if (/^(beforeShellExecution|afterFileEdit|beforeReadFile|beforeMCPExecution)$/i.test(hookEvent) || Array.isArray(raw.workspace_roots) || typeof raw.conversation_id === 'string') {
    return 'cursor';
  }
  if (/^(BeforeTool|AfterTool)$/i.test(hookEvent) || (raw.tool_name && ['run_shell_command', 'replace'].includes(String(raw.tool_name)))) {
    return 'gemini';
  }
  if (/^(PreToolUse|PostToolUse|SessionStart)$/i.test(hookEvent) && ('tool_name' in raw || 'session_id' in raw || 'transcript_path' in raw)) {
    return 'claude';
  }
  if ('tool_name' in raw && 'tool_input' in raw) return 'claude';
  if ('hookEventName' in raw || Array.isArray(raw.workspacePaths) || ('tool' in raw && 'args' in raw)) {
    return 'antigravity';
  }
  return 'generic';
}

/**
 * Parses a provider payload into a canonical GovernanceEvent.
 * @param {Record<string, any>} [raw]
 * @param {{ adapter?: string, eventType?: GovernanceEventType | string, cwd?: string }} [options]
 * @returns {GovernanceEvent}
 */
export function parseProviderPayload(raw = {}, options = {}) {
  const payload = raw && typeof raw === 'object' ? raw : {};
  const adapter = detectAdapter(payload, options.adapter);
  const rawEvent = options.eventType || payload.hook_event_name || payload.hookEventName || payload.event || 'preToolUse';
  const eventType = normalizeEventType(String(rawEvent));
  const cwd = String(
    payload.cwd ||
    (Array.isArray(payload.workspace_roots) && payload.workspace_roots[0]) ||
    (Array.isArray(payload.workspacePaths) && payload.workspacePaths[0]) ||
    options.cwd ||
    process.cwd()
  );

  let toolName = String(payload.tool_name || payload.tool || '');
  /** @type {Record<string, any>} */
  const toolInput = (payload.tool_input && typeof payload.tool_input === 'object')
    ? payload.tool_input
    : (payload.args && typeof payload.args === 'object' ? payload.args : payload);

  if (adapter === 'cursor') {
    if (!toolName && typeof payload.command === 'string') toolName = 'bash';
    else if (!toolName && typeof payload.file_path === 'string') toolName = 'edit_file';
  }

  const commandRaw = toolInput.CommandLine ?? toolInput.command ?? toolInput.cmd ?? payload.command ?? null;
  const command = typeof commandRaw === 'string' ? commandRaw : null;
  const filePaths = extractFilePaths(toolInput);
  if (filePaths.length === 0 && typeof payload.file_path === 'string' && payload.file_path.trim()) {
    filePaths.push(payload.file_path.trim());
  }

  const skillPathRaw = toolInput.skillPath ?? toolInput.skill_path ?? payload.skillPath ?? payload.skill_path ?? null;
  const skillPath = typeof skillPathRaw === 'string' && skillPathRaw.trim() ? skillPathRaw.trim() : null;
  const skillContentRaw = toolInput.skillContent ?? payload.skillContent ?? null;
  const skillContent = typeof skillContentRaw === 'string' ? skillContentRaw : null;

  const sessionId = payload.session_id || payload.sessionId || payload.conversation_id || null;
  const agentId = payload.agent_id || payload.agentId || adapter;

  return {
    eventType,
    adapter,
    sessionId: sessionId ? String(sessionId) : null,
    agentId: agentId ? String(agentId) : null,
    cwd,
    toolName,
    toolCategory: classifyTool(toolName),
    command,
    filePaths,
    skillPath,
    skillContent,
    rawPayload: payload
  };
}

/** @param {GovernanceDecision} decision @param {GovernanceEvent} event @param {string} reason @param {string} warningText @returns {FormattedResponse} */
function formatClaudeResponse(decision, event, reason, warningText) {
  const isBlock = decision.decision === 'block';
  const isWarn = decision.decision === 'warn' || Boolean(warningText);

  if (event.eventType === 'postToolUse') {
    if (isBlock) {
      return { exitCode: 0, stdoutJson: { decision: 'block', reason }, stderrText: null };
    }
    return {
      exitCode: 0,
      stdoutJson: isWarn ? { continue: true, systemMessage: warningText } : { continue: true },
      stderrText: null
    };
  }

  if (isBlock) {
    return {
      exitCode: 0,
      stdoutJson: {
        hookSpecificOutput: {
          hookEventName: 'PreToolUse',
          permissionDecision: 'deny',
          permissionDecisionReason: reason
        }
      },
      stderrText: null
    };
  }

  return {
    exitCode: 0,
    stdoutJson: isWarn ? { continue: true, systemMessage: warningText } : { continue: true },
    stderrText: null
  };
}

/** @param {GovernanceDecision} decision @param {GovernanceEvent} event @param {string} reason @param {string} warningText @returns {FormattedResponse} */
function formatGeminiResponse(decision, event, reason, warningText) {
  const isBlock = decision.decision === 'block';
  const isWarn = decision.decision === 'warn' || Boolean(warningText);

  if (event.eventType === 'postToolUse') {
    const msg = isBlock ? reason : warningText;
    return {
      exitCode: 0,
      stdoutJson: msg ? { decision: 'allow', systemMessage: msg } : { decision: 'allow' },
      stderrText: null
    };
  }

  if (isBlock) {
    return {
      exitCode: 0,
      stdoutJson: { decision: 'deny', reason, systemMessage: reason },
      stderrText: null
    };
  }

  return {
    exitCode: 0,
    stdoutJson: isWarn ? { decision: 'allow', systemMessage: warningText } : { decision: 'allow' },
    stderrText: null
  };
}

/** @param {GovernanceDecision} decision @param {GovernanceEvent} event @param {string} reason @param {string} warningText @returns {FormattedResponse} */
function formatCursorResponse(decision, event, reason, warningText) {
  const isBlock = decision.decision === 'block';
  const isWarn = decision.decision === 'warn' || Boolean(warningText);

  if (event.eventType === 'postToolUse') {
    return {
      exitCode: 0,
      stdoutJson: {},
      stderrText: isBlock ? reason : (isWarn ? warningText : null)
    };
  }

  if (isBlock) {
    return {
      exitCode: 2,
      stdoutJson: { permission: 'deny', user_message: reason, agent_message: reason },
      stderrText: reason
    };
  }

  return {
    exitCode: 0,
    stdoutJson: isWarn ? { permission: 'allow', agent_message: warningText } : { permission: 'allow' },
    stderrText: null
  };
}

/**
 * Formats a GovernanceDecision into the provider-native JSON response and exit code.
 * @param {GovernanceDecision} decision
 * @param {GovernanceEvent} event
 * @returns {FormattedResponse}
 */
export function formatProviderResponse(decision, event) {
  const warnings = Array.isArray(decision.warnings) ? decision.warnings.filter(Boolean) : [];
  const warningText = warnings.join(' | ');
  const reason = decision.reason || 'Blocked by STNG governance policy.';
  const isBlock = decision.decision === 'block';
  const isWarn = decision.decision === 'warn' || warnings.length > 0;

  if (event.eventType === 'sessionStart') {
    const sysMsg = decision.systemMessage || (isBlock ? reason : warningText) || '';
    if (event.adapter === 'claude' || event.adapter === 'gemini') {
      return {
        exitCode: 0,
        stdoutJson: sysMsg ? { continue: true, systemMessage: sysMsg } : { continue: true },
        stderrText: null
      };
    }
    return {
      exitCode: 0,
      stdoutJson: sysMsg ? { injectSteps: [{ systemMessage: { systemMessage: sysMsg } }] } : {},
      stderrText: null
    };
  }

  if (event.adapter === 'claude') return formatClaudeResponse(decision, event, reason, warningText);
  if (event.adapter === 'gemini') return formatGeminiResponse(decision, event, reason, warningText);
  if (event.adapter === 'cursor') return formatCursorResponse(decision, event, reason, warningText);

  if (event.adapter === 'antigravity') {
    if (isBlock) return { exitCode: 1, stdoutJson: { continue: false, reason }, stderrText: reason };
    return { exitCode: 0, stdoutJson: isWarn ? { continue: true, warning: warningText } : { continue: true }, stderrText: null };
  }

  // generic
  return {
    exitCode: isBlock ? 1 : 0,
    stdoutJson: {
      allowed: !isBlock,
      decision: isBlock ? 'block' : (isWarn ? 'warn' : 'allow'),
      hookName: decision.hookName,
      ruleId: decision.ruleId || null,
      reason: isBlock ? reason : undefined,
      warnings,
      findings: decision.findings || []
    },
    stderrText: isBlock ? reason : null
  };
}

/**
 * Reads raw stdin safely when piped (returns '' when attached to TTY or empty).
 * @param {number} [timeoutMs]
 * @returns {Promise<string>}
 */
export function readHookStdin(timeoutMs = 250) {
  if (process.stdin.isTTY) return Promise.resolve('');
  return new Promise((resolve) => {
    try {
      const raw = fs.readFileSync(0, 'utf-8');
      resolve(raw);
      return;
    } catch {
      /* fallback: async stream read when fd 0 is non-blocking pipe */
    }
    let data = '';
    const done = () => {
      clearTimeout(timer);
      try { process.stdin.pause(); } catch { /* ignore pause failure */ }
      resolve(data);
    };
    const timer = setTimeout(done, timeoutMs);
    process.stdin.setEncoding('utf-8');
    process.stdin.on('data', chunk => { data += chunk; });
    process.stdin.on('end', done);
    process.stdin.on('error', done);
  });
}

/**
 * Emits a formatted provider response to stdout/stderr and exits with provider code.
 * @param {GovernanceDecision} decision
 * @param {GovernanceEvent} event
 */
export function emitProviderResponse(decision, event) {
  const out = formatProviderResponse(decision, event);
  if (out.stderrText) console.error(out.stderrText);
  console.log(JSON.stringify(out.stdoutJson));
  process.exit(out.exitCode);
}
