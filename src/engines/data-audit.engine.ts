import type { Finding } from '../contracts/common.schema.js';
import type {
  AuditedFormField,
  DisplayedDataViewAudit,
  Phase2Payload,
} from '../contracts/phase2-qa-data.schema.js';
import type { LiveSnapshotResult } from '../discovery/live-inspector.js';
import type { RepoScanResult, ScannedFormField } from '../discovery/repo-scanner.js';

function classifyFieldJustification(
  field: ScannedFormField,
  totalFieldsInForm: number
): AuditedFormField['domainJustification'] {
  const lowerName = `${field.name} ${field.label ?? ''}`.toLowerCase();
  if (/trap|honeypot|bot_check/.test(lowerName)) {
    return 'justified-optional';
  }
  if (/confirm|repeat|retype/.test(lowerName)) {
    return 'redundant';
  }
  if (/(tax_id|dni|ssn|passport|birth|phone|telefono|teléfono)/.test(lowerName) && field.required) {
    return 'privacy-overreach';
  }
  if (/(referral|how_did_you|conociste|source)/.test(lowerName) || totalFieldsInForm > 5) {
    if (!/(email|password|name|nombre|terms|privacy|consent|terminos|acepto|card|cvv|expiry)/.test(lowerName)) {
      return 'excessive-friction';
    }
  }
  return field.required ? 'essential' : 'justified-optional';
}

function findLineForPattern(raw: string, pattern: RegExp): number {
  const match = pattern.exec(raw);
  if (!match) return 1;
  return raw.slice(0, match.index).split(/\r?\n/).length;
}

export function runDataAndFunctionalAudit(
  repoScan: RepoScanResult | null,
  liveSnapshot: LiveSnapshotResult
): Phase2Payload {
  const findings: Finding[] = [];
  const displayedDataAudits: DisplayedDataViewAudit[] = [];
  const requestedDataFields: AuditedFormField[] = [];
  const functionalChecks: Phase2Payload['functionalChecks'] = [];

  for (const respCheck of liveSnapshot.responsiveChecks) {
    functionalChecks.push({
      checkName: 'Responsive Viewport Integrity',
      route: respCheck.route,
      viewport: respCheck.viewport,
      status: respCheck.horizontalOverflow ? 'fail' : 'pass',
      details: respCheck.details,
    });
  }

  for (const netErr of liveSnapshot.networkAndConsoleErrors) {
    functionalChecks.push({
      checkName: 'Console & Network Health',
      route: netErr.route,
      viewport: 'desktop-1440x900',
      status: 'fail',
      details: `${netErr.type}: ${netErr.message}`,
    });
  }

  if (functionalChecks.length === 0) {
    functionalChecks.push({
      checkName: 'Static Surface Availability',
      route: '/',
      viewport: 'static-ast',
      status: 'pass',
      details: 'No network errors recorded in static mode.',
    });
  }

  let displayedPenalty = 0;
  let requestedPenalty = 0;
  let findingCounter = 1;

  if (repoScan) {
    for (const page of repoScan.pages) {
      const hasRawIso = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z/.test(page.rawHtml);
      const hasRawId = /\b(?:usr|inv|ord|acct)_[a-f0-9-]{6,}\b/i.test(page.rawHtml);
      const hasRawNumberMetric = /class=["'][^"']*metric-value[^"']*["'][^>]*>\s*\d{4,}\s*</i.test(page.rawHtml);
      const hasLoadingState = /loading|skeleton|spinner|aria-busy/i.test(page.rawHtml);
      const hasEmptyState = /empty-state|no\s+results|sin\s+datos|empty/i.test(page.rawHtml);
      const hasErrorState = /error-state|alert|role=["']alert["']/i.test(page.rawHtml);

      let viewScore = 100;
      if (hasRawIso) viewScore -= 15;
      if (hasRawId) viewScore -= 20;
      if (hasRawNumberMetric) viewScore -= 15;
      if (!hasLoadingState) viewScore -= 10;
      if (!hasEmptyState) viewScore -= 10;
      if (!hasErrorState) viewScore -= 10;
      viewScore = Math.max(0, viewScore);

      displayedDataAudits.push({
        routeOrComponent: page.file,
        itemsPerBlock: Math.max(1, page.forms.length + page.ctas.length),
        hasClearUnitsAndFormatting: !hasRawIso && !hasRawNumberMetric,
        hasLoadingState,
        hasEmptyState,
        hasErrorState,
        exposesRawInternalIds: hasRawId,
        score: viewScore,
      });

      if (hasRawIso || hasRawNumberMetric) {
        displayedPenalty += 15;
        const line = findLineForPattern(
          page.rawHtml,
          hasRawIso ? /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z/ : /metric-value/i
        );
        findings.push({
          id: `QA-DATA-${String(findingCounter++).padStart(3, '0')}`,
          agentId: 'functional-data-qa',
          category: 'displayed-data',
          severity: 'high',
          title: 'Datos mostrados sin formato humano (moneda o fecha ISO cruda)',
          description: `En ${page.file} se exponen valores numéricos o timestamps ISO sin localización ni unidades claras.`,
          domainImpact: 'Reduce la legibilidad financiera y genera ambigüedad en métricas de negocio.',
          recommendation: 'Formatear montos con Intl.NumberFormat (moneda y separadores) y fechas con formato relativo o legible.',
          effort: 'xs',
          impactScore: 8,
          confidenceScore: 9,
          evidence: [
            {
              type: 'file-line',
              target: `${page.file}:${line}`,
              routeOrPath: page.file,
              snippetOrValue: hasRawIso ? 'Timestamp ISO crudo detectado' : 'Métrica numérica sin unidad',
            },
          ],
          affectedTargets: [page.file],
        });
      }

      if (hasRawId) {
        displayedPenalty += 15;
        const line = findLineForPattern(page.rawHtml, /\b(?:usr|inv|ord|acct)_[a-f0-9-]{6,}\b/i);
        findings.push({
          id: `QA-DATA-${String(findingCounter++).padStart(3, '0')}`,
          agentId: 'functional-data-qa',
          category: 'displayed-data',
          severity: 'medium',
          title: 'Exposición de identificadores internos crudos al usuario final',
          description: `El componente en ${page.file} renderiza un ID técnico interno sin valor operativo para el cliente.`,
          domainImpact: 'Aumenta el ruido cognitivo y expone convenciones internas de base de datos.',
          recommendation: 'Ocultar IDs internos o reemplazarlos por un identificador legible de negocio (ej. Nº de Factura).',
          effort: 'xs',
          impactScore: 6,
          confidenceScore: 9,
          evidence: [
            {
              type: 'file-line',
              target: `${page.file}:${line}`,
              routeOrPath: page.file,
              snippetOrValue: 'ID interno expuesto en UI',
            },
          ],
          affectedTargets: [page.file],
        });
      }

      for (const form of page.forms) {
        const totalFields = form.fields.length;
        for (const field of form.fields) {
          const justification = classifyFieldJustification(field, totalFields);
          const isEmailWrongType = /email/i.test(field.name) && field.type === 'text';
          const hasAutocomplete = Boolean(field.autocomplete);
          let recommendation = 'Mantener campo con etiqueta clara.';

          if (justification === 'redundant') {
            requestedPenalty += 12;
            recommendation = `Eliminar campo redundante "${field.name}" para reducir fricción de registro.`;
          } else if (justification === 'privacy-overreach') {
            requestedPenalty += 15;
            recommendation = `Diferir "${field.name}" a perfilado progresivo post-activación (privacidad mínima necesaria).`;
          } else if (justification === 'excessive-friction') {
            requestedPenalty += 8;
            recommendation = `Convertir "${field.name}" en opcional diferido fuera del formulario inicial.`;
          } else if (isEmailWrongType || !hasAutocomplete) {
            requestedPenalty += 5;
            recommendation = `Usar type="${/email/i.test(field.name) ? 'email' : field.type}" y atributo autocomplete adecuado.`;
          }

          const fId =
            justification === 'redundant' || justification === 'privacy-overreach' || justification === 'excessive-friction'
              ? `QA-REQ-${String(findingCounter++).padStart(3, '0')}`
              : undefined;

          if (fId) {
            findings.push({
              id: fId,
              agentId: 'functional-data-qa',
              category: 'requested-data',
              severity: justification === 'privacy-overreach' ? 'critical' : 'high',
              title: `Dato solicitado con fricción o exceso de privacidad: "${field.name}"`,
              description: `El campo "${field.name}" en ${form.id} fue clasificado como "${justification}" (total campos en formulario: ${totalFields}).`,
              domainImpact: 'Cada campo innecesario o invasivo en el alta reduce drásticamente la tasa de completitud del flujo.',
              recommendation,
              effort: 'xs',
              impactScore: justification === 'privacy-overreach' ? 9 : 8,
              confidenceScore: 9,
              evidence: [
                {
                  type: 'file-line',
                  target: `${field.file}:${field.line}`,
                  routeOrPath: field.file,
                  snippetOrValue: `input name="${field.name}" type="${field.type}" required=${field.required}`,
                },
              ],
              affectedTargets: [form.id, `${form.id} input[name="${field.name}"]`],
            });
          }

          requestedDataFields.push({
            formIdOrSelector: form.id,
            route: field.file,
            fieldName: field.name,
            inputType: field.type,
            labelText: field.label,
            isRequired: field.required,
            domainJustification: justification,
            hasInlineValidation: field.type === 'email' || field.type === 'number',
            hasHelpfulErrorMessage: false,
            hasSmartDefaultOrAutocomplete: hasAutocomplete,
            findingRef: fId,
            recommendation,
          });
        }
      }
    }
  }

  const avgDisplayed =
    displayedDataAudits.length > 0
      ? Math.round(displayedDataAudits.reduce((acc, d) => acc + d.score, 0) / displayedDataAudits.length)
      : Math.max(40, 90 - displayedPenalty);

  const requestedDataScore = Math.max(15, Math.min(100, 100 - requestedPenalty));
  const failedChecks = functionalChecks.filter((c) => c.status === 'fail').length;
  const functionalScore = Math.max(20, Math.min(100, 95 - failedChecks * 15));

  return {
    functionalScore,
    displayedDataScore: avgDisplayed,
    requestedDataScore,
    functionalChecks,
    displayedDataAudits,
    requestedDataFields,
    findings,
  };
}
