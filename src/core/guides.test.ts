import { describe, expect, it } from 'vitest'
import { GUIDE_TARGETS_BY_ID, localGuidePlan } from './guides'

describe('guide boundary', () => {
  it('keeps fallback steps inside each safe lesson registry', () => {
    for (const guideId of ['downloads-cleanup', 'notes-basics', 'workspace-setup'] as const) {
      const allowed = new Set(GUIDE_TARGETS_BY_ID[guideId])
      const plan = localGuidePlan(guideId)
      expect(plan.steps.length).toBeGreaterThan(0)
      expect(plan.steps.length).toBeLessThanOrEqual(4)
      expect(plan.steps.every((step) => allowed.has(step.targetId))).toBe(true)
    }
  })
})
