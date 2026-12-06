import type { SubagentInputEnvelope, SubagentOutputEnvelope } from '../contracts/common.schema.js';
import type { Phase0Payload } from '../contracts/phase0-domain.schema.js';
import type { RepoScanResult } from '../discovery/repo-scanner.js';
import type { LlmGateway } from '../orchestrator/llm-gateway.js';
import type { SpecializedAgent } from './base-agent.js';

export interface DomainSpecialistContext {
  repoScan: RepoScanResult | null;
  targetUrl: string | null;
}

/** Infer canonical product vertical from repository corpus. */
export function inferVertical(text: string): string {
  const lower = text.toLowerCase();
  if (/invoice|factur|payment|cashflow|fintech|billing|stripe/.test(lower)) return 'fintech-payments';
  if (/health|clinic|patient|medic|telemed|hospital|ehr|medihub|doctor/.test(lower)) return 'healthcare-clinical';
  if (/wellness|cycle|mindful|sleep|habit|fitness|meditat|journal|sorora|personal/.test(lower)) {
    return 'consumer-mobile-wellness';
  }
  if (/editorial|magazine|article|spacecraft|astronomy|cosmo|news|journalis|publish|blog/.test(lower)) {
    return 'editorial-content-media';
  }
  if (/shop|store|cart|checkout|catalog|marketplace|commerce|retail|order/.test(lower)) {
    return 'ecommerce-marketplace';
  }
  if (/course|learn|student|lesson|academy|quiz|curriculum|cohort|community/.test(lower)) {
    return 'education-community';
  }
  if (/cli|sdk|api|developer|devops|cloud/.test(lower)) return 'developer-tools';
  if (/analytics|dashboard|saas|crm|b2b/.test(lower)) return 'b2b-saas-analytics';
  return 'b2b-saas-analytics';
}

const BUSINESS_MODEL_BY_VERTICAL: Record<string, string> = {
  'fintech-payments': 'B2B SaaS / Facturación y Pagos',
  'healthcare-clinical': 'HealthTech / Sistemas Clínicos',
  'consumer-mobile-wellness': 'Consumer App / Bienestar Personal',
  'editorial-content-media': 'Media Digital / Publicación Editorial',
  'ecommerce-marketplace': 'E-Commerce / Marketplace',
  'education-community': 'EdTech / Comunidad y Aprendizaje',
  'developer-tools': 'Developer Tools / Infraestructura',
  'b2b-saas-analytics': 'Software Web / B2B SaaS',
};

export class DomainSpecialistAgent implements SpecializedAgent<DomainSpecialistContext, Phase0Payload> {
  readonly manifest = {
    id: 'domain-specialist' as const,
    roleTitle: 'Especialista de Dominio y Negocio',
    preferredModel: 'argon' as const,
    allowedTools: ['repo-scanner', 'dom-snapshots-readonly'],
    prohibitions: [
      'No evalúa estética visual ni contraste CSS',
      'No ejecuta comandos shell ni modifica archivos del repositorio',
    ],
  };

  async execute(
    input: SubagentInputEnvelope<DomainSpecialistContext>,
    gateway: LlmGateway
  ): Promise<SubagentOutputEnvelope<Phase0Payload>> {
    const scan = input.context.repoScan;
    const corpus = [
      scan?.projectName ?? '',
      scan?.readmeSummary ?? '',
      JSON.stringify(scan?.packageJson ?? {}),
      ...(scan?.pages.map((p) => `${p.title ?? ''} ${p.h1Texts.map((h) => h.text).join(' ')}`) ?? []),
    ].join(' ');

    const vertical = inferVertical(corpus);
    const projectName = scan?.projectName ?? (input.context.targetUrl ? new URL(input.context.targetUrl).hostname : 'target-app');

    const surfaces: Phase0Payload['surfaces'] = [];
    if (scan) {
      for (const page of scan.pages) {
        surfaces.push({
          routeOrFile: page.file,
          kind: page.forms.length > 0 ? 'form-flow' : 'landing',
          detectedEntities: page.forms.flatMap((f) => f.fields.map((fld) => fld.name)),
        });
      }
    }
    if (surfaces.length === 0) {
      surfaces.push({
        routeOrFile: input.context.targetUrl ?? '/',
        kind: 'landing',
        detectedEntities: ['primary-page'],
      });
    }

    const payload: Phase0Payload = {
      domainDigest: {
        projectName,
        vertical,
        businessModel: BUSINESS_MODEL_BY_VERTICAL[vertical] ?? 'Software Web / SaaS',
        targetIcp: 'Equipos operativos, freelancers y pymes digitales',
        coreJtbd: [
          'Completar registro / onboarding con mínima fricción',
          'Visualizar métricas clave de negocio con claridad inmediata',
          'Ejecutar flujos principales sin errores ni ambigüedad',
        ],
      },
      valuePropositionDetected:
        scan?.readmeSummary.split('\n').find((l) => l.trim().length > 10 && !l.startsWith('#'))?.trim() ??
        'Propuesta de valor inferida desde la superficie principal de la aplicación.',
      detectedTechStack: scan?.techStack ?? ['web-http'],
      surfaces,
      findings: [],
    };

    return {
      agentId: this.manifest.id,
      phase: input.phase,
      generatedAt: new Date().toISOString(),
      executionMode: gateway.mode,
      modelAssignment: input.modelAssignment,
      payload,
    };
  }
}
