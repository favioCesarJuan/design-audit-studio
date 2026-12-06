import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { readFileSafe } from '../utils/fs-safe.js';

export interface ScannedFormField {
  file: string;
  line: number;
  formId: string;
  name: string;
  type: string;
  required: boolean;
  label: string | null;
  autocomplete: string | null;
  placeholder: string | null;
}

export interface ScannedCssColorPair {
  file: string;
  line: number;
  selector: string;
  foreground: string;
  background: string;
}

export interface ScannedHtmlPage {
  file: string;
  title: string | null;
  metaDescription: string | null;
  hasOpenGraph: boolean;
  lang: string | null;
  h1Texts: Array<{ text: string; line: number }>;
  ctas: Array<{ text: string; line: number; tag: string }>;
  forms: Array<{ id: string; line: number; fields: ScannedFormField[] }>;
  rawHtml: string;
}

export interface RepoScanResult {
  repoPath: string;
  projectName: string;
  readmeSummary: string;
  packageJson: Record<string, unknown> | null;
  techStack: string[];
  files: string[];
  pages: ScannedHtmlPage[];
  cssFiles: Array<{ file: string; content: string; hasFocusVisible: boolean; hasTabularNums: boolean; magicPixels: Array<{ line: number; value: string }>; colorPairs: ScannedCssColorPair[] }>;
}

const IGNORE_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  'out',
  '.next',
  '.nuxt',
  '.output',
  '.wxt',
  '.turbo',
  '.vercel',
  '.vercel.web.backup',
  '.expo',
  'coverage',
  'lcov-report',
  'playwright-report',
  'test-results',
  '__tests__',
  'tests',
  'test',
  'e2e',
  '.agents',
  '.agents.backup-pre-stng',
  '.claude',
  '.gemini',
  '.audit-runs',
  '.pas-backup',
  'target',
  '.pnpm-store',
  '.venv',
  '.astro',
  '__pycache__',
]);

function findLineNumber(content: string, index: number): number {
  return content.slice(0, index).split(/\r?\n/).length;
}

function parseAttributes(attrStr: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex = /([a-zA-Z0-9_-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  let m: RegExpExecArray | null;
  while ((m = attrRegex.exec(attrStr)) !== null) {
    const key = m[1]?.toLowerCase();
    if (!key) continue;
    attrs[key] = m[2] ?? m[3] ?? m[4] ?? 'true';
  }
  return attrs;
}

function scanHtmlOrJsx(file: string, content: string): ScannedHtmlPage {
  const titleMatch =
    /<title[^>]*>([\s\S]*?)<\/title>/i.exec(content) ??
    /<Layout[^>]*\btitle=(?:"([^"]+)"|'([^']+)'|\{([^}]+)\})/i.exec(content);
  const metaDescMatch =
    /<meta\s+[^>]*name=["']description["'][^>]*content=(?:"([^"]*)"|'([^']*)'|\{([^}]+)\})[^>]*>/i.exec(
      content,
    ) ??
    /<Layout[^>]*\bdescription=(?:"([^"]+)"|'([^']+)'|\{([^}]+)\})/i.exec(content);
  const ogMatch =
    /<meta\s+[^>]*property=["']og:/i.test(content) ||
    /<Layout[^>]*\bdescription=/i.test(content);
  const langMatch = /<html[^>]*\slang=["']([^"']+)["']/i.exec(content);

  const h1Texts: Array<{ text: string; line: number }> = [];
  const h1Regex = /<h1[^>]*>([\s\S]*?)<\/h1>/gi;
  let h1m: RegExpExecArray | null;
  while ((h1m = h1Regex.exec(content)) !== null) {
    const clean = (h1m[1] ?? '').replace(/<[^>]+>/g, '').trim();
    if (clean) h1Texts.push({ text: clean, line: findLineNumber(content, h1m.index) });
  }

  const ctas: Array<{ text: string; line: number; tag: string }> = [];
  const ctaRegex = /<(button|a)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
  let cm: RegExpExecArray | null;
  while ((cm = ctaRegex.exec(content)) !== null) {
    const tag = (cm[1] ?? 'button').toLowerCase();
    const text = (cm[3] ?? '').replace(/<[^>]+>/g, '').trim();
    if (text && (tag === 'button' || /cta|btn|primary|signup|start|try|buy/i.test(cm[2] ?? ''))) {
      ctas.push({ text, line: findLineNumber(content, cm.index), tag });
    }
  }

  const labelMap = new Map<string, string>();
  const labelRegex = /<label\b([^>]*)>([\s\S]*?)<\/label>/gi;
  let lm: RegExpExecArray | null;
  while ((lm = labelRegex.exec(content)) !== null) {
    const attrs = parseAttributes(lm[1] ?? '');
    const forId = attrs['for'] ?? attrs['htmlfor'];
    const text = (lm[2] ?? '').replace(/<[^>]+>/g, '').trim();
    if (forId && text) labelMap.set(forId, text);
  }

  const forms: Array<{ id: string; line: number; fields: ScannedFormField[] }> = [];
  const formRegex = /<form\b([^>]*)>([\s\S]*?)<\/form>/gi;
  let fm: RegExpExecArray | null;
  let formIdx = 0;
  while ((fm = formRegex.exec(content)) !== null) {
    formIdx++;
    const formAttrs = parseAttributes(fm[1] ?? '');
    const formId = formAttrs['id'] ? `#${formAttrs['id']}` : `form-${formIdx}`;
    const formLine = findLineNumber(content, fm.index);
    const formBody = fm[2] ?? '';
    const fields: ScannedFormField[] = [];

    const inputRegex = /<(input|select|textarea)\b([^>]*)\/?>/gi;
    let im: RegExpExecArray | null;
    while ((im = inputRegex.exec(formBody)) !== null) {
      const tag = (im[1] ?? 'input').toLowerCase();
      const attrs = parseAttributes(im[2] ?? '');
      const inputType = tag === 'input' ? (attrs['type'] ?? 'text') : tag;
      if (inputType === 'submit' || inputType === 'hidden' || inputType === 'button') continue;
      const name = attrs['name'] ?? attrs['id'] ?? `unnamed_${fields.length + 1}`;
      const id = attrs['id'];
      const label = (id ? labelMap.get(id) : undefined) ?? attrs['aria-label'] ?? attrs['placeholder'] ?? null;
      const line = formLine + findLineNumber(formBody, im.index) - 1;

      fields.push({
        file,
        line,
        formId,
        name,
        type: inputType,
        required: 'required' in attrs,
        label,
        autocomplete: attrs['autocomplete'] ?? null,
        placeholder: attrs['placeholder'] ?? null,
      });
    }

    forms.push({ id: formId, line: formLine, fields });
  }

  return {
    file,
    title: (titleMatch?.[1] ?? titleMatch?.[2] ?? titleMatch?.[3])?.trim() ?? null,
    metaDescription:
      (metaDescMatch?.[1] ?? metaDescMatch?.[2] ?? metaDescMatch?.[3])?.trim() ?? null,
    hasOpenGraph: ogMatch,
    lang: langMatch?.[1] ?? null,
    h1Texts,
    ctas,
    forms,
    rawHtml: content,
  };
}

function scanCss(file: string, content: string) {
  const hasFocusVisible = /:focus-visible\b/.test(content);
  const hasTabularNums = /tabular-nums/.test(content);
  const magicPixels: Array<{ line: number; value: string }> = [];
  const colorPairs: ScannedCssColorPair[] = [];

  const lines = content.split(/\r?\n/);
  lines.forEach((lineStr, idx) => {
    const pxMatch = /(?:padding|margin|gap)[^:]*:\s*([^;]+)/i.exec(lineStr);
    if (pxMatch?.[1]) {
      const nums = pxMatch[1].match(/\b(\d+)px\b/g) ?? [];
      for (const n of nums) {
        const val = parseInt(n, 10);
        if (val > 0 && val % 4 !== 0) {
          magicPixels.push({ line: idx + 1, value: n });
        }
      }
    }
  });

  const blockRegex = /([^{}]+)\{([^{}]+)\}/g;
  let bm: RegExpExecArray | null;
  while ((bm = blockRegex.exec(content)) !== null) {
    const selector = (bm[1] ?? '').trim();
    const body = bm[2] ?? '';
    const fgMatch = /(?:^|;|\s)color\s*:\s*(#[0-9a-fA-F]{3,6}|rgba?\([^)]+\))/i.exec(body);
    const bgMatch = /background(?:-color)?\s*:\s*(#[0-9a-fA-F]{3,6}|rgba?\([^)]+\))/i.exec(body);
    if (fgMatch?.[1] && bgMatch?.[1]) {
      colorPairs.push({
        file,
        line: findLineNumber(content, bm.index),
        selector,
        foreground: fgMatch[1],
        background: bgMatch[1],
      });
    }
  }

  return { file, content, hasFocusVisible, hasTabularNums, magicPixels, colorPairs };
}

export async function scanRepository(repoPath: string): Promise<RepoScanResult> {
  const files: string[] = [];

  async function walk(dir: string): Promise<void> {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (IGNORE_DIRS.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(full);
      } else if (entry.isFile()) {
        files.push(path.relative(repoPath, full).replace(/\\/g, '/'));
      }
    }
  }

  await walk(repoPath);
  files.sort();

  let packageJson: Record<string, unknown> | null = null;
  let projectName = path.basename(path.resolve(repoPath));
  if (files.includes('package.json')) {
    try {
      const rawPkg = await readFileSafe(repoPath, 'package.json');
      packageJson = JSON.parse(rawPkg) as Record<string, unknown>;
      if (typeof packageJson['name'] === 'string' && packageJson['name']) {
        projectName = packageJson['name'];
      }
    } catch {
      // ignore invalid package.json
    }
  }

  let readmeSummary = '';
  const readmeFile = files.find((f) => /^readme\.md$/i.test(f));
  if (readmeFile) {
    readmeSummary = (await readFileSafe(repoPath, readmeFile)).slice(0, 2000);
  }

  const techStack: string[] = [];
  const deps = {
    ...(typeof packageJson?.['dependencies'] === 'object' ? (packageJson['dependencies'] as Record<string, unknown>) : {}),
    ...(typeof packageJson?.['devDependencies'] === 'object' ? (packageJson['devDependencies'] as Record<string, unknown>) : {}),
  };
  for (const key of Object.keys(deps)) {
    if (['react', 'next', 'vue', 'svelte', 'astro', 'tailwindcss', 'express', 'fastify', 'vite'].includes(key)) {
      techStack.push(key);
    }
  }
  if (files.some((f) => f.endsWith('.html'))) techStack.push('html5');
  if (files.some((f) => f.endsWith('.css'))) techStack.push('css3');

  const pages: ScannedHtmlPage[] = [];
  const cssFiles: RepoScanResult['cssFiles'] = [];

  for (const file of files) {
    if (/\.(test|spec)\.[a-z0-9]+$/i.test(file)) continue;
    if (/\.(html|htm|astro|tsx|jsx|vue|svelte)$/i.test(file)) {
      const content = await readFileSafe(repoPath, file);
      pages.push(scanHtmlOrJsx(file, content));
    } else if (/\.css$/i.test(file)) {
      const content = await readFile(path.join(repoPath, file), 'utf-8');
      cssFiles.push(scanCss(file, content));
    }
  }

  return {
    repoPath,
    projectName,
    readmeSummary,
    packageJson,
    techStack: Array.from(new Set(techStack)),
    files,
    pages,
    cssFiles,
  };
}
