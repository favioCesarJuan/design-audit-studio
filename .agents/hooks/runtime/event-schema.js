/**
 * ==============================================================================
 * STNG GOVERNANCE RUNTIME — CANONICAL EVENT & DECISION SCHEMA
 * ==============================================================================
 * Self-contained, zero-dependency schema and tool taxonomy shared by all
 * provider adapters and governance hooks.
 * ==============================================================================
 */

/**
 * @typedef {'sessionStart'|'preToolUse'|'postToolUse'|'preSkillInvocation'} GovernanceEventType
 * @typedef {'shell'|'file_write'|'file_edit'|'file_read'|'skill'|'other'} ToolCategory
 * @typedef {'claude'|'gemini'|'cursor'|'antigravity'|'generic'} AdapterName
 * @typedef {'allow'|'warn'|'block'} DecisionKind
 *
 * @typedef {{
 *   eventType: GovernanceEventType,
 *   adapter: AdapterName,
 *   sessionId: string | null,
 *   agentId: string | null,
 *   cwd: string,
 *   toolName: string,
 *   toolCategory: ToolCategory,
 *   command: string | null,
 *   filePaths: string[],
 *   skillPath: string | null,
 *   skillContent: string | null,
 *   rawPayload: Record<string, any>
 * }} GovernanceEvent
 *
 * @typedef {{
 *   decision: DecisionKind,
 *   hookName: string,
 *   ruleId?: string,
 *   reason?: string,
 *   warnings?: string[],
 *   systemMessage?: string,
 *   findings?: Array<Record<string, any>>,
 *   suppressed?: Array<Record<string, any>>,
 *   durationMs?: number,
 *   override?: string | null
 * }} GovernanceDecision
 */

export const SHELL_TOOL_NAMES = new Set([
  'run_command',
  'bash',
  'execute_command',
  'run_shell_command',
  'shell',
  'terminal',
  'execute_bash',
  'run_terminal_command',
  'launch-process',
  'powershell',
  'execute_pwsh',
  'execute_cmd',
  'exec'
]);

export const FILE_WRITE_TOOL_NAMES = new Set([
  'write_to_file',
  'write_file',
  'write',
  'create_file',
  'save_file'
]);

export const FILE_EDIT_TOOL_NAMES = new Set([
  'replace_file_content',
  'multi_replace_file_content',
  'edit_file',
  'edit',
  'multiedit',
  'multi_edit',
  'patch_file',
  'apply_patch',
  'replace',
  'notebookedit',
  'str_replace_editor'
]);

export const FILE_READ_TOOL_NAMES = new Set([
  'read_file',
  'read',
  'view_file',
  'view_file_outline',
  'view_code_item'
]);

export const SKILL_TOOL_NAMES = new Set([
  'invoke_skill',
  'load_skill',
  'use_skill',
  'skill'
]);

/**
 * Classifies a provider-specific tool name into a canonical ToolCategory.
 * @param {string} [toolName]
 * @returns {ToolCategory}
 */
export function classifyTool(toolName = '') {
  const normalized = String(toolName || '').trim().toLowerCase();
  if (!normalized) return 'other';
  if (SHELL_TOOL_NAMES.has(normalized)) return 'shell';
  if (FILE_WRITE_TOOL_NAMES.has(normalized)) return 'file_write';
  if (FILE_EDIT_TOOL_NAMES.has(normalized)) return 'file_edit';
  if (FILE_READ_TOOL_NAMES.has(normalized)) return 'file_read';
  if (SKILL_TOOL_NAMES.has(normalized)) return 'skill';
  return 'other';
}

/**
 * Normalizes event type aliases across providers.
 * @param {string} [rawEvent]
 * @returns {GovernanceEventType}
 */
export function normalizeEventType(rawEvent = '') {
  const e = String(rawEvent || '').trim().toLowerCase();
  if (e === 'sessionstart' || e === 'session_start') return 'sessionStart';
  if (
    e === 'posttooluse' ||
    e === 'postinvocation' ||
    e === 'aftertool' ||
    e === 'afterfileedit' ||
    e === 'post_tool_use'
  ) {
    return 'postToolUse';
  }
  if (e === 'preskillinvocation' || e === 'pre_skill_invocation') {
    return 'preSkillInvocation';
  }
  return 'preToolUse';
}

/**
 * Extracts unique non-empty file paths from common provider input shapes.
 * @param {Record<string, any>} [input]
 * @returns {string[]}
 */
export function extractFilePaths(input = {}) {
  if (!input || typeof input !== 'object') return [];
  /** @type {Set<string>} */
  const paths = new Set();
  const candidates = [
    input.TargetFile,
    input.target_file,
    input.file_path,
    input.filePath,
    input.Path,
    input.path,
    input.file
  ];
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim()) paths.add(c.trim());
  }
  if (Array.isArray(input.files)) {
    for (const f of input.files) {
      if (typeof f === 'string' && f.trim()) paths.add(f.trim());
      else if (f && typeof f.file_path === 'string' && f.file_path.trim()) paths.add(f.file_path.trim());
      else if (f && typeof f.path === 'string' && f.path.trim()) paths.add(f.path.trim());
    }
  }
  if (Array.isArray(input.edits)) {
    for (const ed of input.edits) {
      if (ed && typeof ed.file_path === 'string' && ed.file_path.trim()) paths.add(ed.file_path.trim());
    }
  }
  return Array.from(paths);
}
