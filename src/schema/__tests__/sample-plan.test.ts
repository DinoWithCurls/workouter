import samplePlan from '../../../sample-plan.json';
import { parsePlan } from '..';

/**
 * sample-plan.json is what you paste into Import to try the app without first
 * asking the skill for a plan. If it ever stops validating, the README's
 * "paste this in" instructions are lying.
 */
describe('sample-plan.json', () => {
  const raw = JSON.stringify(samplePlan);

  it('validates against the Plan schema', () => {
    const result = parsePlan(raw);

    if (!result.ok) {
      throw new Error(
        `sample-plan.json is invalid:\n${result.issues
          .map((i) => `  ${i.path}: ${i.message}`)
          .join('\n')}`,
      );
    }

    expect(result.value.week).toBe(1);
    expect(result.value.phase).toBe('ease');
    expect(result.value.days).toHaveLength(5);
  });
});
