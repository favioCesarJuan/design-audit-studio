import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Effort, Finding, ModelAssignment, RoutingMode } from '../contracts/common.schema.js';
import { ActionPlanJsonSchema, type ActionPlanJson, type ActionTask } from '../contracts/deliverables.schema.js';
import type { Phase0Artifact } from '../contracts/phase0-domain.schema.js';
import type { Phase1Artifact } from '../contracts/phase1-capabilities.schema.js';
import type { Phase2Artifact } from '../contracts/phase2-qa-data.schema.js';
import type { Phase3Artifact } from '../contracts/phase3-ux-theme.schema.js';
import type { Phase4Artifact } from '../contracts/phase4-marketing.schema.js';
import type { Phase5Artifact } from '../contracts/phase5-consensus.schema.js';

const EFFORT_WEIGHT: Record<Effort, number> = {
  xs: 1,
  s: 2,
  m: 4,
  l: 8,
};

function horizonForFinding(f: Finding): ActionTask['horizon'] {
  if (f.category === 'art-polish' || (f.category === 'accessibility' && f.affectedTargets.some((t) => t.endsWith('.css')))) {
    return 'H3-design-system';
  }
  if (f.severity === 'critical' || (f.severity === 'high' && f.effort === 'xs')) {
    return 'H1-immediate';
  }
  return 'H2-optimization';
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export interface RenderDeliverablesInput {
  runId: string;
  runDir: string;
  routingMode: RoutingMode;
  mode: 'static' | 'live' | 'hybrid';
  repoPath: string | null;
  targetUrl: string | null;
  phaseModels: Array<{ phase: string; agentId: string; assignment: ModelAssignment }>;
  phase0: Phase0Artifact;
  phase1: Phase1Artifact;
  phase2: Phase2Artifact;
  phase3: Phase3Artifact;
  phase4: Phase4Artifact;
  phase5: Phase5Artifact;
}

export interface RenderedDeliverablesPaths {
  auditReportMd: string;
  auditReportHtml: string;
  actionPlanMd: string;
  actionPlanJson: string;
  overallScore: number;
}

export async function renderDeliverables(input: RenderDeliverablesInput): Promise<RenderedDeliverablesPaths> {
  const deliverablesDir = path.join(input.runDir, 'deliverables');
  await mkdir(deliverablesDir, { recursive: true });

  const scorecard = {
    functionalQa: input.phase2.payload.functionalScore,
    displayedData: input.phase2.payload.displayedDataScore,
    requestedData: input.phase2.payload.requestedDataScore,
    uxArt: input.phase3.payload.uxArtScore,
    polishTheme: input.phase3.payload.polishThemeScore,
    marketingSeo: input.phase4.payload.marketingScore,
  };

  const overallScore = Math.round(
    scorecard.functionalQa * 0.20 +
      scorecard.displayedData * 0.18 +
      scorecard.requestedData * 0.17 +
      scorecard.uxArt * 0.18 +
      scorecard.polishTheme * 0.12 +
      scorecard.marketingSeo * 0.15
  );

  const projectName = input.phase0.payload.domainDigest.projectName;
  const generatedAt = new Date().toISOString();

  const tasks: ActionTask[] = input.phase5.payload.unifiedFindings
    .map((f, idx) => {
      const priorityScore = Number(((f.impactScore * f.confidenceScore) / EFFORT_WEIGHT[f.effort]).toFixed(2));
      return {
        actionId: `ACT-${String(idx + 1).padStart(3, '0')}`,
        horizon: horizonForFinding(f),
        title: f.title,
        priorityScore,
        severity: f.severity,
        effort: f.effort,
        ownerDiscipline: f.agentId,
        relatedFindingIds: [f.id],
        targetFilesOrSelectors: f.affectedTargets,
        concreteChange: f.recommendation,
        definitionOfDone: `Verificar que el criterio "${f.title}" pase sin regresiones en ${f.affectedTargets.join(', ')}.`,
        evidence: f.evidence,
      };
    })
    .sort((a, b) => b.priorityScore - a.priorityScore);

  const actionPlanJsonObj: ActionPlanJson = {
    version: '1.0.0',
    runId: input.runId,
    projectName,
    generatedAt,
    overallScore,
    scorecard,
    tasks,
  };
  ActionPlanJsonSchema.parse(actionPlanJsonObj);

  const countCritHigh = (findings: Finding[]) =>
    findings.filter((f) => f.severity === 'critical' || f.severity === 'high').length;

  const statusBadge = (score: number) => (score >= 80 ? 'Saludable' : score >= 60 ? 'Atención' : 'Crítico');

  const requestedFieldsRows = input.phase2.payload.requestedDataFields
    .map(
      (f) =>
        `| \`${f.fieldName}\` | \`${f.inputType}\` | ${f.isRequired ? 'Sí' : 'No'} | ${f.domainJustification} | ${f.hasSmartDefaultOrAutocomplete ? 'Sí' : 'No'} | ${f.recommendation} |`
    )
    .join('\n');

  const consensusRows =
    input.phase5.payload.resolutions.length > 0
      ? input.phase5.payload.resolutions
          .map(
            (r) =>
              `- **${r.conflictId} (${r.affectedTarget}):** ${r.topic}\n  - *Regla aplicada:* ${r.arbitrationRuleApplied}\n  - *Decisión:* ${r.consensusDecision} (Enfoque ganador: **${r.winningApproach}**)`
          )
          .join('\n')
      : '- No se detectaron colisiones interdisciplinarias en esta corrida.';

  const findingsCatalog = input.phase5.payload.unifiedFindings
    .map(
      (f) =>
        `### [${f.id}] (${f.severity.toUpperCase()}) ${f.title}\n- **Agente:** \`${f.agentId}\` | **Categoría:** \`${f.category}\` | **Esfuerzo:** \`${f.effort}\`\n- **Descripción:** ${f.description}\n- **Impacto en el Dominio:** ${f.domainImpact}\n- **Recomendación:** ${f.recommendation}\n- **Evidencia Verificada:** ${f.evidence.map((e) => `\`${e.target}\` (${e.snippetOrValue})`).join('; ')}\n`
    )
    .join('\n');

  const modelRoutingRows = input.phaseModels
    .map(
      (m) =>
        `| \`${m.phase}\` | \`${m.agentId}\` | **${m.assignment.modelTier.toUpperCase()}** (\`${m.assignment.modelId}\`) | ${m.assignment.effortLevel} | ${m.assignment.technicalHelperTier ? `Helper: ${m.assignment.technicalHelperTier}` : '—'} |`
    )
    .join('\n');

  const auditReportMd = `# Informe de Auditoría Integral: ${projectName}
- **Fecha de Corrida:** ${generatedAt} | **ID de Corrida:** \`${input.runId}\`
- **Enrutamiento Antigravity:** \`--mode=${input.routingMode}\` | **Inspección:** \`${input.mode}\` | **Repositorio:** \`${input.repoPath ?? 'N/A'}\` | **URL:** \`${input.targetUrl ?? 'N/A'}\`
- **Score Global de Salud del Producto:** **${overallScore}/100**

## 1. Resumen Ejecutivo y Perfil del Dominio (\`domain-specialist\`)
- **Dominio y Modelo de Negocio Detectado:** ${input.phase0.payload.domainDigest.vertical} — ${input.phase0.payload.domainDigest.businessModel}
- **Usuario Objetivo (ICP):** ${input.phase0.payload.domainDigest.targetIcp}
- **Jobs-to-be-Done Críticos:**
${input.phase0.payload.domainDigest.coreJtbd.map((j) => `  - ${j}`).join('\n')}

| Disciplina | Score | Estado | Hallazgos Críticos / Altos |
| :--- | :---: | :---: | :---: |
| Funcionamiento y QA Real | ${scorecard.functionalQa}/100 | ${statusBadge(scorecard.functionalQa)} | ${countCritHigh(input.phase2.payload.findings.filter((f) => f.category === 'functional'))} |
| Calidad de Datos Mostrados (Output) | ${scorecard.displayedData}/100 | ${statusBadge(scorecard.displayedData)} | ${countCritHigh(input.phase2.payload.findings.filter((f) => f.category === 'displayed-data'))} |
| Fricción y Privacidad de Datos Solicitados (Input) | ${scorecard.requestedData}/100 | ${statusBadge(scorecard.requestedData)} | ${countCritHigh(input.phase2.payload.findings.filter((f) => f.category === 'requested-data'))} |
| UX/UI, Accesibilidad y Dirección de Arte | ${scorecard.uxArt}/100 | ${statusBadge(scorecard.uxArt)} | ${countCritHigh(input.phase3.payload.findings.filter((f) => f.category === 'accessibility' || f.category === 'ux-flow'))} |
| Polish Visual y Consistencia de Sistema de Diseño | ${scorecard.polishTheme}/100 | ${statusBadge(scorecard.polishTheme)} | ${countCritHigh(input.phase3.payload.findings.filter((f) => f.category === 'art-polish'))} |
| Marketing, Claridad de Copy, Conversión y SEO | ${scorecard.marketingSeo}/100 | ${statusBadge(scorecard.marketingSeo)} | ${countCritHigh(input.phase4.payload.findings)} |

## 2. Enrutamiento Antigravity (Argon vs. Hydrogen) y Capacidades (\`capability-scout\`)
### 2.1 Matriz de Modelos Asignados por Fase (\`--mode=${input.routingMode}\`)
| Fase | Subagente / Motor | Modelo Asignado | Esfuerzo | Helper Técnico |
| :--- | :--- | :--- | :---: | :--- |
${modelRoutingRows}

### 2.2 Skills, Hooks y MCPs Auditados por \`skill-security-gate\`
- **Total descubiertos:** ${input.phase1.payload.totalDiscovered} | **Aprobados:** ${input.phase1.payload.approvedCount} | **Bloqueados por Seguridad:** ${input.phase1.payload.blockedCount}

## 3. Auditoría Funcional y de Datos (\`functional-data-qa\`)
### 3.1 Matriz de Pruebas Funcionales Ejecutadas
${input.phase2.payload.functionalChecks.map((c) => `- **${c.checkName}** (\`${c.route}\` @ \`${c.viewport}\`): **${c.status.toUpperCase()}** — ${c.details}`).join('\n')}

### 3.2 Evaluación de Datos Mostrados al Usuario
${input.phase2.payload.displayedDataAudits.map((d) => `- \`${d.routeOrComponent}\`: Score **${d.score}/100** | Formatos claros: ${d.hasClearUnitsAndFormatting ? 'Sí' : 'No'} | IDs internos expuestos: ${d.exposesRawInternalIds ? 'Sí' : 'No'} | Estados (L/E/Err): ${d.hasLoadingState}/${d.hasEmptyState}/${d.hasErrorState}`).join('\n') || '- Sin vistas de datos estáticas detectadas.'}

### 3.3 Evaluación Campo por Campo de Datos Solicitados al Usuario
| Campo | Tipo | Req. | Justificación de Dominio | Autocomplete | Acción Recomendada |
| :--- | :--- | :---: | :--- | :---: | :--- |
${requestedFieldsRows || '| — | — | — | Sin formularios detectados | — | — |'}

## 4. Auditoría de UX/UI, Arte, Polish, Inspiración y Tema
- **Arquetipo Visual Emparejado:** \`${input.phase3.payload.matchedArchetype}\`
- **Referencias de Inspiración:** ${input.phase3.payload.designReferences.join(', ')}
- **Dirección de Arte:** ${input.phase3.payload.artDirectionSummary}
- **Archivos de Tema Generados:** \`${input.phase3.payload.themeFilesGenerated.tokensJsonPath}\`, \`${input.phase3.payload.themeFilesGenerated.variablesCssPath}\`
${
  input.phase3.payload.detectedIssuesSummary.antiSlopGatesTriggered
    ? `- **Gates Anti-Slop (Hallmark Static):** Floor=${input.phase3.payload.detectedIssuesSummary.antiSlopFloorCount ?? 0} | Reflex=${input.phase3.payload.detectedIssuesSummary.antiSlopReflexCount ?? 0} | Finish=${input.phase3.payload.detectedIssuesSummary.antiSlopFinishCount ?? 0} | Activados: ${
        input.phase3.payload.detectedIssuesSummary.antiSlopGatesTriggered.length > 0
          ? input.phase3.payload.detectedIssuesSummary.antiSlopGatesTriggered.map((g) => `\`${g}\``).join(', ')
          : 'ninguno'
      }\n`
    : ''
}- **Validación Matemática WCAG 2.1 del Tema Propuesto:**
${input.phase3.payload.proposedThemeContrastChecks.map((c) => `  - \`${c.pairName}\` (${c.foreground} sobre ${c.background}): **${c.ratio}:1** (${c.passesNormalAA ? 'PASS AA' : 'FAIL'})`).join('\n')}

## 5. Auditoría de Marketing, Conversión, Copy y SEO (\`marketing-strategist\`)
- **Claridad de Propuesta de Valor:** ${input.phase4.payload.valuePropClarityScore}/100 | **Efectividad de CTAs:** ${input.phase4.payload.ctaEffectivenessScore}/100
- **SEO Técnico Básico:** Title=${input.phase4.payload.seoSummary.hasTitle}, MetaDesc=${input.phase4.payload.seoSummary.hasMetaDescription}, OpenGraph=${input.phase4.payload.seoSummary.hasOpenGraph}, H1=${input.phase4.payload.seoSummary.h1Count}

## 6. Síntesis Interdisciplinaria y Resolución de Conflictos (\`Cross-Agent Consensus\`)
${consensusRows}

## 7. Catálogo Completo de Hallazgos con Evidencia Verificada
${findingsCatalog || 'No se registraron hallazgos.'}
`;

  const renderHorizonSection = (horizon: ActionTask['horizon'], heading: string) => {
    const items = tasks.filter((t) => t.horizon === horizon);
    if (items.length === 0) return `## ${heading}\n- Sin tareas pendientes en este horizonte.\n`;
    return `## ${heading}\n${items
      .map(
        (t) =>
          `### ${t.actionId}: ${t.title} (Priority Score: ${t.priorityScore})\n- **Severidad:** \`${t.severity}\` | **Esfuerzo:** \`${t.effort}\` | **Responsable:** \`${t.ownerDiscipline}\`\n- **Objetivos:** ${t.targetFilesOrSelectors.map((s) => `\`${s}\``).join(', ')}\n- **Cambio Concreto:** ${t.concreteChange}\n- **Definition of Done:** ${t.definitionOfDone}\n- **Evidencia:** ${t.evidence.map((e) => `\`${e.target}\``).join(', ')}\n`
      )
      .join('\n')}`;
  };

  const actionPlanMd = `# Plan de Acción Priorizado: ${projectName}
- **ID de Corrida:** \`${input.runId}\` | **Score Global Actual:** **${overallScore}/100**

## 1. Matriz de Priorización
Ordenado determinísticamente por \`Priority Score = (Impacto * Confianza) / Esfuerzo\`.

${renderHorizonSection('H1-immediate', '2. Fase Inmediata — Quick Wins y Bloqueantes Críticos (Horizonte 1)')}
${renderHorizonSection('H2-optimization', '3. Fase de Optimización de Flujos, Datos y Conversión (Horizonte 2)')}
${renderHorizonSection('H3-design-system', '4. Fase de Sistema de Diseño, Arte y Aplicación de Tema (Horizonte 3)')}
`;

  const auditReportHtml = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Informe de Auditoría — ${escapeHtml(projectName)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; line-height: 1.6; max-width: 960px; margin: 2rem auto; padding: 0 1.5rem; color: #0f172a; background: #f8fafc; }
    pre { background: #ffffff; border: 1px solid #cbd5e1; border-radius: 8px; padding: 1.5rem; white-space: pre-wrap; font-family: ui-monospace, monospace; font-size: 0.9rem; }
    h1 { color: #1e293b; }
  </style>
</head>
<body>
  <h1>Product Audit Studio — ${escapeHtml(projectName)} (${overallScore}/100)</h1>
  <pre>${escapeHtml(auditReportMd)}</pre>
</body>
</html>`;

  const auditReportMdRel = 'deliverables/audit-report.md';
  const auditReportHtmlRel = 'deliverables/audit-report.html';
  const actionPlanMdRel = 'deliverables/action-plan.md';
  const actionPlanJsonRel = 'deliverables/action-plan.json';

  await writeFile(path.join(input.runDir, auditReportMdRel), auditReportMd, 'utf-8');
  await writeFile(path.join(input.runDir, auditReportHtmlRel), auditReportHtml, 'utf-8');
  await writeFile(path.join(input.runDir, actionPlanMdRel), actionPlanMd, 'utf-8');
  await writeFile(path.join(input.runDir, actionPlanJsonRel), JSON.stringify(actionPlanJsonObj, null, 2), 'utf-8');

  return {
    auditReportMd: auditReportMdRel,
    auditReportHtml: auditReportHtmlRel,
    actionPlanMd: actionPlanMdRel,
    actionPlanJson: actionPlanJsonRel,
    overallScore,
  };
}
