import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import readline from 'node:readline/promises';
import process from 'node:process';
import {
  type BrandPersonality,
  type BriefLocale,
  type DeliverableKind,
  type DesignBrief,
  DesignBriefSchema,
  type TargetFramework,
} from '../contracts/design-brief.schema.js';

export interface BriefWizardOptions {
  projectName?: string;
  vertical?: string;
  locale?: BriefLocale;
  enableScrollMotion?: boolean;
  yes?: boolean;
  fromFile?: string;
}

const PERSONALITY_OPTIONS: BrandPersonality[] = [
  'editorial-architectural',
  'technical-precision',
  'expressive-warm',
  'clinical-serene',
  'brutalist-minimal',
];

const FRAMEWORK_OPTIONS: TargetFramework[] = ['html-css-modules', 'astro', 'react-next'];

const ALL_DELIVERABLES: DeliverableKind[] = [
  'web-variants',
  'components',
  'design-tokens',
  'brand-logo',
  'icons',
  'campaign-kit',
  'reel-video',
];

export function buildDefaultBrief(overrides: Partial<DesignBrief> = {}): DesignBrief {
  return DesignBriefSchema.parse({
    version: '1.0.0',
    projectName: overrides.projectName ?? 'Studio Project',
    vertical: overrides.vertical ?? 'b2b-saas-analytics',
    locale: overrides.locale,
    enableScrollMotion: overrides.enableScrollMotion,
    summary: overrides.summary ?? 'Plataforma digital de alta claridad diseñada sin plantillas genéricas ni AI-slop.',
    targetAudience: overrides.targetAudience ?? 'Equipos técnicos, diseñadores y usuarios finales exigentes',
    brandPersonality: overrides.brandPersonality ?? 'editorial-architectural',
    designInvariants: overrides.designInvariants ?? ['Preservar identidad estructural y jerarquía clara desde el primer viewport'],
    nonGoals: overrides.nonGoals ?? ['Evitar estética genérica de plantilla SaaS, brillos neón y card-itis'],
    deliverables: overrides.deliverables ?? ['web-variants', 'components', 'design-tokens', 'brand-logo', 'icons'],
    targetFrameworks: overrides.targetFrameworks ?? ['html-css-modules', 'astro', 'react-next'],
    colorSeed: overrides.colorSeed,
    referencesLiked: overrides.referencesLiked ?? ['21st.dev', 'Linear', 'Stripe Press'],
    referencesRejected: overrides.referencesRejected ?? ['AI-slop gradients', 'Instrument Serif'],
    constraints: overrides.constraints ?? ['WCAG 2.1 AA/AAA', 'APCA Lc >= 60', 'Zero AI-Slop 20/20'],
    interviewCompleted: overrides.interviewCompleted ?? true,
    createdAt: new Date().toISOString(),
  });
}

async function askChoice(
  rl: readline.Interface,
  prompt: string,
  options: string[],
  defaultIndex = 0
): Promise<string> {
  const rendered = options.map((opt, idx) => `  ${idx + 1}. ${opt}`).join('\n');
  const raw = (await rl.question(`${prompt}\n${rendered}\n  ${options.length + 1}. [Otra / Personalizada]\nSelección [${defaultIndex + 1}]: `)).trim();
  if (!raw) return options[defaultIndex] ?? options[0]!;
  const num = Number(raw);
  if (Number.isInteger(num) && num >= 1 && num <= options.length) {
    return options[num - 1]!;
  }
  if (num === options.length + 1 || raw.toLowerCase().includes('otra')) {
    const custom = (await rl.question('Escribe tu opción personalizada: ')).trim();
    return custom || options[defaultIndex]!;
  }
  return raw;
}

export async function runDesignBriefWizard(options: BriefWizardOptions = {}): Promise<DesignBrief> {
  if (options.fromFile) {
    const raw = await readFile(path.resolve(options.fromFile), 'utf-8');
    return DesignBriefSchema.parse(JSON.parse(raw));
  }
  if (options.yes || !process.stdin.isTTY) {
    return buildDefaultBrief({
      projectName: options.projectName,
      vertical: options.vertical,
      locale: options.locale,
      enableScrollMotion: options.enableScrollMotion,
      interviewCompleted: Boolean(options.yes),
    });
  }

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    const projectName = (await rl.question(`1. Nombre del proyecto [${options.projectName ?? 'Mi Proyecto'}]: `)).trim() || options.projectName || 'Mi Proyecto';
    const vertical = await askChoice(rl, '2. Vertical o dominio del producto:', [
      'b2b-saas-analytics',
      'fintech-payments',
      'editorial-content-media',
      'developer-tools',
      'healthcare-clinical',
      'ecommerce-marketplace',
      'education-community',
    ]);
    const summary = (await rl.question('3. Propósito principal en 1-2 frases: ')).trim() || `Producto digital para ${vertical}`;
    const targetAudience = (await rl.question('4. Audiencia / ICP objetivo: ')).trim() || 'Usuarios profesionales y público general';
    const personalityRaw = await askChoice(rl, '5. Personalidad visual dominante:', PERSONALITY_OPTIONS);
    const brandPersonality = PERSONALITY_OPTIONS.includes(personalityRaw as BrandPersonality)
      ? (personalityRaw as BrandPersonality)
      : 'editorial-architectural';

    const invRaw = (await rl.question('6. Invariantes de diseño que NUNCA deben romperse (separadas por coma): ')).trim();
    const designInvariants = invRaw ? invRaw.split(',').map((s) => s.trim()).filter(Boolean) : ['Jerarquía clara y navegación directa'];

    const nonGoalsRaw = (await rl.question('7. Qué queda explícitamente fuera de alcance / rechazado (separado por coma): ')).trim();
    const nonGoals = nonGoalsRaw ? nonGoalsRaw.split(',').map((s) => s.trim()).filter(Boolean) : ['Estética genérica AI-slop'];

    const colorSeedRaw = (await rl.question('8. Color semilla HEX opcional (ej. #1E3A8A, Enter para automático): ')).trim();
    const colorSeed = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(colorSeedRaw) ? colorSeedRaw : undefined;

    const fwChoice = await askChoice(rl, '9. Stack de salida preferido:', [...FRAMEWORK_OPTIONS, 'todos']);
    const targetFrameworks: TargetFramework[] =
      fwChoice === 'todos'
        ? [...FRAMEWORK_OPTIONS]
        : FRAMEWORK_OPTIONS.includes(fwChoice as TargetFramework)
          ? [fwChoice as TargetFramework]
          : ['html-css-modules'];

    const delivChoice = await askChoice(rl, '10. Alcance de entregables:', [
      'Suite completa (web + componentes + tokens + logo + iconos + campaña + reel)',
      'Web y sistema de diseño (web + componentes + tokens + logo + iconos)',
      'Solo marca e identidad (tokens + logo + iconos)',
    ]);
    const deliverables: DeliverableKind[] = delivChoice.startsWith('Suite')
      ? [...ALL_DELIVERABLES]
      : delivChoice.startsWith('Solo marca')
        ? ['design-tokens', 'brand-logo', 'icons']
        : ['web-variants', 'components', 'design-tokens', 'brand-logo', 'icons'];

    return DesignBriefSchema.parse({
      version: '1.0.0',
      projectName,
      vertical,
      summary,
      targetAudience,
      brandPersonality,
      designInvariants,
      nonGoals,
      deliverables,
      targetFrameworks,
      colorSeed,
      referencesLiked: ['21st.dev', 'Stitch', 'Penpot'],
      referencesRejected: nonGoals,
      constraints: ['WCAG 2.1 AA', 'APCA Lc >= 60', 'Zero AI-Slop 20/20'],
      interviewCompleted: true,
      createdAt: new Date().toISOString(),
    });
  } finally {
    rl.close();
  }
}

export async function saveDesignBrief(outPath: string, brief: DesignBrief): Promise<string> {
  const resolved = path.resolve(outPath);
  await mkdir(path.dirname(resolved), { recursive: true });
  await writeFile(resolved, JSON.stringify(brief, null, 2), 'utf-8');
  return resolved;
}
