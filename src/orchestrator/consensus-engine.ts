import type { Finding } from '../contracts/common.schema.js';
import type { ConflictResolution, Phase5Payload } from '../contracts/phase5-consensus.schema.js';

export function runCrossAgentConsensus(allFindings: Finding[]): Phase5Payload {
  const byTarget = new Map<string, Finding[]>();

  for (const finding of allFindings) {
    for (const target of finding.affectedTargets) {
      const list = byTarget.get(target) ?? [];
      list.push(finding);
      byTarget.set(target, list);
    }
  }

  const resolutions: ConflictResolution[] = [];
  const supersededIds = new Set<string>();
  let conflictCounter = 1;

  for (const [target, group] of byTarget.entries()) {
    const distinctAgents = new Set(group.map((f) => f.agentId));
    if (distinctAgents.size < 2) continue;

    const mktLeadFindings = group.filter(
      (f) => f.agentId === 'marketing-strategist' && (f.id.startsWith('MKT-LEAD-') || target.startsWith('#') || target.startsWith('form'))
    );
    const qaUxFormFindings = group.filter(
      (f) =>
        (f.agentId === 'functional-data-qa' || f.agentId === 'ux-ui-art-director') &&
        (f.category === 'requested-data' || f.category === 'ux-flow')
    );

    if (mktLeadFindings.length > 0 && qaUxFormFindings.length > 0) {
      for (const mf of mktLeadFindings) {
        supersededIds.add(mf.id);
      }

      resolutions.push({
        conflictId: `CONS-${String(conflictCounter++).padStart(3, '0')}`,
        topic: `Fricción y privacidad de captura vs. calificación comercial en "${target}"`,
        affectedTarget: target,
        parties: [
          ...qaUxFormFindings.slice(0, 2).map((f) => ({
            agentId: f.agentId,
            findingId: f.id,
            position: f.recommendation,
          })),
          ...mktLeadFindings.slice(0, 1).map((f) => ({
            agentId: f.agentId,
            findingId: f.id,
            position: f.recommendation,
          })),
        ],
        arbitrationRuleApplied: 'Regla 1: Privacidad Mínima Necesaria y Reducción de Fricción > Captura Temprana de Marketing',
        consensusDecision:
          'Aplicar Progressive Profiling: reducir el formulario inicial a campos esenciales (email/credencial) y diferir calificación comercial (empresa/origen/tax_id) a pasos post-activación.',
        winningApproach: 'UX/QA Progressive Profiling',
        supersededFindingIds: mktLeadFindings.map((f) => f.id),
      });
    }
  }

  const unifiedFindings = allFindings.filter((f) => !supersededIds.has(f.id));

  return {
    totalFindingsReviewed: allFindings.length,
    conflictsDetected: resolutions.length,
    resolutions,
    unifiedFindings,
  };
}
