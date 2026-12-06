import type { DomainDigest, ModelAssignment, SubagentInputEnvelope } from '../contracts/common.schema.js';

export function sliceContextForSubagent<TContext>(
  runId: string,
  phase: string,
  domainDigest: DomainDigest | null,
  modelAssignment: ModelAssignment,
  context: TContext
): SubagentInputEnvelope<TContext> {
  return {
    runId,
    phase,
    domainDigest: domainDigest
      ? {
          projectName: domainDigest.projectName,
          vertical: domainDigest.vertical,
          businessModel: domainDigest.businessModel,
          targetIcp: domainDigest.targetIcp,
          coreJtbd: domainDigest.coreJtbd.slice(0, 5),
        }
      : null,
    modelAssignment,
    context,
  };
}
