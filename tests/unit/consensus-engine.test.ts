import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Finding } from '../../src/contracts/common.schema.js';
import { runCrossAgentConsensus } from '../../src/orchestrator/consensus-engine.js';

describe('Cross-Agent Consensus Engine', () => {
  it('detects collision between marketing-strategist and functional-data-qa on same form and applies Progressive Profiling', () => {
    const qaFinding: Finding = {
      id: 'QA-REQ-001',
      agentId: 'functional-data-qa',
      category: 'requested-data',
      severity: 'critical',
      title: 'Exceso de fricción y privacidad en #signup-form',
      description: 'Se piden demasiados campos obligatorios.',
      domainImpact: 'Reduce conversión inicial.',
      recommendation: 'Reducir a email en paso 1.',
      effort: 'xs',
      impactScore: 9,
      confidenceScore: 9,
      evidence: [{ type: 'file-line', target: 'src/index.html:20', routeOrPath: 'src/index.html', snippetOrValue: 'tax_id' }],
      affectedTargets: ['#signup-form'],
    };

    const mktFinding: Finding = {
      id: 'MKT-LEAD-001',
      agentId: 'marketing-strategist',
      category: 'marketing-copy',
      severity: 'low',
      title: 'Calificación temprana en #signup-form',
      description: 'Capturar empresa y origen.',
      domainImpact: 'Segmentación B2B.',
      recommendation: 'Solicitar empresa en el formulario de registro.',
      effort: 'xs',
      impactScore: 5,
      confidenceScore: 7,
      evidence: [{ type: 'file-line', target: 'src/index.html:18', routeOrPath: 'src/index.html', snippetOrValue: 'form #signup-form' }],
      affectedTargets: ['#signup-form'],
    };

    const ledger = runCrossAgentConsensus([qaFinding, mktFinding]);
    assert.equal(ledger.conflictsDetected, 1);
    assert.equal(ledger.resolutions[0]?.winningApproach, 'UX/QA Progressive Profiling');
    assert.deepEqual(ledger.resolutions[0]?.supersededFindingIds, ['MKT-LEAD-001']);
    assert.equal(ledger.unifiedFindings.length, 1);
    assert.equal(ledger.unifiedFindings[0]?.id, 'QA-REQ-001');
  });
});
