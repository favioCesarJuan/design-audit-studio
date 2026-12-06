import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ModelRouter } from '../../src/orchestrator/model-router.js';

describe('Antigravity Model Router (Argon vs Hydrogen)', () => {
  it('assigns hybrid Argon+Hydrogen in auto mode according to models.config.json', async () => {
    const router = await ModelRouter.loadFromConfig();

    assert.equal(router.resolveForPhase('phase-0', 'auto').modelTier, 'argon');
    assert.equal(router.resolveForPhase('phase-1', 'auto').modelTier, 'hydrogen');
    assert.equal(router.resolveForPhase('phase-2', 'auto').modelTier, 'hydrogen');
    assert.equal(router.resolveForPhase('phase-2', 'auto').effortLevel, 'high');
    assert.equal(router.resolveForPhase('phase-3', 'auto').modelTier, 'argon');
    assert.equal(router.resolveForPhase('phase-3', 'auto').technicalHelperTier, 'hydrogen');
    assert.equal(router.resolveForPhase('phase-4', 'auto').modelTier, 'argon');
    assert.equal(router.resolveForPhase('phase-5', 'auto').modelTier, 'argon');
    assert.equal(router.resolveForPhase('phase-6', 'auto').modelTier, 'argon');
    assert.equal(router.resolveForHooks('auto').modelTier, 'hydrogen');
  });

  it('forces all phases to hydrogen in hydrogen-only mode and argon in argon-only mode', async () => {
    const router = await ModelRouter.loadFromConfig();
    const phases = ['phase-0', 'phase-1', 'phase-2', 'phase-3', 'phase-4', 'phase-5', 'phase-6'];

    for (const p of phases) {
      assert.equal(router.resolveForPhase(p, 'hydrogen-only').modelTier, 'hydrogen');
      assert.equal(router.resolveForPhase(p, 'hydrogen-only').modelId, 'gemini-4-hydrogen');
      assert.equal(router.resolveForPhase(p, 'argon-only').modelTier, 'argon');
      assert.equal(router.resolveForPhase(p, 'argon-only').modelId, 'gemini-4-argon');
    }
  });
});
