import type { Finding, SubagentInputEnvelope, SubagentOutputEnvelope } from '../contracts/common.schema.js';
import type { Phase4Payload } from '../contracts/phase4-marketing.schema.js';
import type { RepoScanResult } from '../discovery/repo-scanner.js';
import { auditCopyAntiSlop } from '../engines/anti-slop-audit.engine.js';
import type { LlmGateway } from '../orchestrator/llm-gateway.js';
import type { SpecializedAgent } from './base-agent.js';

export interface MarketingStrategistContext {
  repoScan: RepoScanResult | null;
}

const GENERIC_HEADLINE_REGEX = /^(welcome|home|app|our platform|the best solution)/i;
const WEAK_CTA_REGEX = /^(submit|send|enviar|continuar|click here|learn more)$/i;

export class MarketingStrategistAgent implements SpecializedAgent<MarketingStrategistContext, Phase4Payload> {
  readonly manifest = {
    id: 'marketing-strategist' as const,
    roleTitle: 'Estratega de Marketing, Conversión, Copy y SEO',
    preferredModel: 'argon' as const,
    allowedTools: ['repo-scanner', 'dom-snapshots-readonly'],
    prohibitions: [
      'No impone captura agresiva de datos sin arbitraje de fricción y privacidad en Phase 5',
    ],
  };

  async execute(
    input: SubagentInputEnvelope<MarketingStrategistContext>,
    gateway: LlmGateway
  ): Promise<SubagentOutputEnvelope<Phase4Payload>> {
    const scan = input.context.repoScan;
    const findings: Finding[] = [];
    const detectedCtas: string[] = [];
    let hasTitle = false;
    let hasMetaDescription = false;
    let hasOpenGraph = false;
    let h1Count = 0;
    let hasCanonicalOrLang = false;
    let marketingPenalty = 0;
    let idx = 1;

    if (scan) {
      for (const page of scan.pages) {
        if (page.title && page.title.length > 5) hasTitle = true;
        if (page.metaDescription && page.metaDescription.length > 20) hasMetaDescription = true;
        if (page.hasOpenGraph) hasOpenGraph = true;
        if (page.lang) hasCanonicalOrLang = true;
        h1Count += page.h1Texts.length;

        const isExcludedNativeOrComponent = /(?:^|\/)(?:apps\/mobile|components)\//i.test(page.file);
        const isPageOrLayout =
          !isExcludedNativeOrComponent &&
          (/\.(html|htm)$/i.test(page.file) || /(?:^|\/)(layout|index)\.(tsx|jsx|astro)$/i.test(page.file));
        if (isPageOrLayout && !page.metaDescription) {
          marketingPenalty += 15;
          findings.push({
            id: `MKT-SEO-${String(idx++).padStart(3, '0')}`,
            agentId: this.manifest.id,
            category: 'seo',
            severity: 'high',
            title: 'Ausencia de <meta name="description"> y etiquetas OpenGraph',
            description: `La página ${page.file} carece de meta description y etiquetas sociales OG, reduciendo el CTR en buscadores y redes.`,
            domainImpact: 'Disminuye la adquisición orgánica y la confianza al compartir enlaces.',
            recommendation: 'Agregar <title> descriptivo orientado al beneficio, <meta name="description"> (140-160 caracteres) y og:title/og:description.',
            effort: 'xs',
            impactScore: 7,
            confidenceScore: 10,
            evidence: [
              {
                type: 'file-line',
                target: `${page.file}:1`,
                routeOrPath: page.file,
                snippetOrValue: `title="${page.title ?? 'missing'}", metaDescription=missing`,
              },
            ],
            affectedTargets: [page.file],
          });
        }

        for (const h1 of page.h1Texts) {
          if (GENERIC_HEADLINE_REGEX.test(h1.text)) {
            marketingPenalty += 20;
            findings.push({
              id: `MKT-COPY-${String(idx++).padStart(3, '0')}`,
              agentId: this.manifest.id,
              category: 'marketing-copy',
              severity: 'critical',
              title: `Propuesta de valor genérica en H1 ("${h1.text}")`,
              description: `El titular principal en ${page.file}:${h1.line} no comunica qué hace el producto, para quién es ni qué resultado concreto ofrece.`,
              domainImpact: 'El visitante abandona en los primeros 5 segundos por falta de claridad de propuesta de valor.',
              recommendation: 'Reemplazar el H1 por una fórmula Resultado + Audiencia + Diferenciador (ej. "Automatizá tu facturación y proyectá tu flujo de caja en minutos").',
              effort: 'xs',
              impactScore: 10,
              confidenceScore: 9,
              evidence: [
                {
                  type: 'file-line',
                  target: `${page.file}:${h1.line}`,
                  routeOrPath: page.file,
                  snippetOrValue: h1.text,
                },
              ],
              affectedTargets: [page.file, 'h1'],
            });
          }
        }

        for (const cta of page.ctas) {
          detectedCtas.push(cta.text);
          if (WEAK_CTA_REGEX.test(cta.text)) {
            marketingPenalty += 12;
            findings.push({
              id: `MKT-CTA-${String(idx++).padStart(3, '0')}`,
              agentId: this.manifest.id,
              category: 'marketing-copy',
              severity: 'high',
              title: `Microcopy de CTA genérico y sin orientación a valor ("${cta.text}")`,
              description: `El botón "${cta.text}" en ${page.file}:${cta.line} no comunica el beneficio de la acción siguiente.`,
              domainImpact: 'Reduce la tasa de clic en el embudo principal de conversión.',
              recommendation: 'Usar microcopy orientado a acción y valor (ej. "Crear mi primera factura gratis").',
              effort: 'xs',
              impactScore: 8,
              confidenceScore: 9,
              evidence: [
                {
                  type: 'file-line',
                  target: `${page.file}:${cta.line}`,
                  routeOrPath: page.file,
                  snippetOrValue: `<${cta.tag}>${cta.text}</${cta.tag}>`,
                },
              ],
              affectedTargets: [page.file, `cta:${cta.text}`],
            });
          }
        }

        for (const form of page.forms) {
          findings.push({
            id: `MKT-LEAD-${String(idx++).padStart(3, '0')}`,
            agentId: this.manifest.id,
            category: 'marketing-copy',
            severity: 'low',
            title: `Calificación comercial temprana en formulario ${form.id}`,
            description: `Evaluar mantener captura de contexto de empresa/origen en ${form.id} para segmentar leads B2B.`,
            domainImpact: 'Permite priorizar cuentas de mayor valor para ventas, aunque puede competir con la fricción de alta.',
            recommendation: 'Solicitar empresa y origen de atribución en el formulario de registro o inmediatamente tras confirmar email.',
            effort: 'xs',
            impactScore: 5,
            confidenceScore: 7,
            evidence: [
              {
                type: 'file-line',
                target: `${page.file}:${form.line}`,
                routeOrPath: page.file,
                snippetOrValue: `form ${form.id}`,
              },
            ],
            affectedTargets: [form.id],
          });
        }
      }

      const projectName = input.domainDigest?.projectName ?? scan.projectName;
      const copySlopFindings = auditCopyAntiSlop(scan.pages, projectName);
      findings.push(...copySlopFindings);
      marketingPenalty += copySlopFindings.length * 10;
    }

    const marketingScore = Math.max(20, Math.min(100, 95 - marketingPenalty));
    const valuePropClarityScore = Math.max(20, marketingScore - (findings.some((f) => f.category === 'marketing-copy') ? 10 : 0));
    const ctaEffectivenessScore = Math.max(25, 90 - detectedCtas.filter((c) => WEAK_CTA_REGEX.test(c)).length * 20);

    return {
      agentId: this.manifest.id,
      phase: input.phase,
      generatedAt: new Date().toISOString(),
      executionMode: gateway.mode,
      modelAssignment: input.modelAssignment,
      payload: {
        marketingScore,
        valuePropClarityScore,
        ctaEffectivenessScore,
        seoSummary: {
          hasTitle,
          hasMetaDescription,
          hasOpenGraph,
          h1Count,
          hasCanonicalOrLang,
        },
        detectedCtas,
        findings,
      },
    };
  }
}
