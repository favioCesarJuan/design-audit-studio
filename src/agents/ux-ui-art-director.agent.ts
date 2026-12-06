import type { Finding, SubagentInputEnvelope, SubagentOutputEnvelope } from '../contracts/common.schema.js';
import type { RepoScanResult } from '../discovery/repo-scanner.js';
import {
  auditMarkupAntiSlop,
  createEmptyAntiSlopSummary,
  type AntiSlopSummary,
} from '../engines/anti-slop-audit.engine.js';
import type { LlmGateway } from '../orchestrator/llm-gateway.js';
import type { SpecializedAgent } from './base-agent.js';

export interface UxUiArtContext {
  repoScan: RepoScanResult | null;
}

export interface UxUiArtResult {
  findings: Finding[];
  antiSlopSummary: AntiSlopSummary;
}

export class UxUiArtDirectorAgent implements SpecializedAgent<UxUiArtContext, UxUiArtResult> {
  readonly manifest = {
    id: 'ux-ui-art-director' as const,
    roleTitle: 'Director de UX/UI, Arquitectura de Información y Arte',
    preferredModel: 'argon' as const,
    allowedTools: ['repo-scanner', 'inspiration-theme.engine', 'wcag-contrast'],
    prohibitions: [
      'No altera archivos CSS del proyecto objetivo',
      'No sacrifica accesibilidad WCAG AA por estética experimental',
    ],
  };

  async execute(
    input: SubagentInputEnvelope<UxUiArtContext>,
    gateway: LlmGateway
  ): Promise<SubagentOutputEnvelope<UxUiArtResult>> {
    const findings: Finding[] = [];
    const scan = input.context.repoScan;
    let antiSlopSummary = createEmptyAntiSlopSummary();
    let idx = 1;

    if (scan) {
      for (const page of scan.pages) {
        const isDocumentRoot = /\.(html|htm)$/i.test(page.file);
        if (isDocumentRoot && !page.lang) {
          findings.push({
            id: `UX-A11Y-LANG-${String(idx++).padStart(3, '0')}`,
            agentId: this.manifest.id,
            category: 'accessibility',
            severity: 'medium',
            title: 'Etiqueta <html> sin atributo lang definido',
            description: `El documento ${page.file} omite el atributo lang, afectando lectores de pantalla y pronunciación.`,
            domainImpact: 'Degrada accesibilidad básica en tecnologías asistivas.',
            recommendation: 'Agregar lang="es" (o el idioma principal del producto) en la etiqueta <html>.',
            effort: 'xs',
            impactScore: 6,
            confidenceScore: 10,
            evidence: [
              {
                type: 'file-line',
                target: `${page.file}:1`,
                routeOrPath: page.file,
                snippetOrValue: '<html> sin atributo lang',
              },
            ],
            affectedTargets: [page.file],
          });
        }

        for (const form of page.forms) {
          if (form.fields.length > 5) {
            findings.push({
              id: `UX-FLOW-${String(idx++).padStart(3, '0')}`,
              agentId: this.manifest.id,
              category: 'ux-flow',
              severity: 'high',
              title: `Formulario ${form.id} excede el umbral recomendado de carga cognitiva (${form.fields.length} campos)`,
              description: `El formulario ${form.id} en ${page.file} solicita ${form.fields.length} campos simultáneos en el primer paso.`,
              domainImpact: 'Aumenta la tasa de abandono en onboarding/registro.',
              recommendation: 'Aplicar Progressive Profiling: solicitar solo email/credencial en paso 1 y diferir datos de perfilado.',
              effort: 's',
              impactScore: 9,
              confidenceScore: 9,
              evidence: [
                {
                  type: 'file-line',
                  target: `${page.file}:${form.line}`,
                  routeOrPath: page.file,
                  snippetOrValue: `form ${form.id} con ${form.fields.length} campos`,
                },
              ],
              affectedTargets: [form.id],
            });
          }
        }
      }

      const markupAudit = auditMarkupAntiSlop(scan.pages);
      findings.push(...markupAudit.findings);
      antiSlopSummary = markupAudit.summary;
    }

    return {
      agentId: this.manifest.id,
      phase: input.phase,
      generatedAt: new Date().toISOString(),
      executionMode: gateway.mode,
      modelAssignment: input.modelAssignment,
      payload: { findings, antiSlopSummary },
    };
  }
}
