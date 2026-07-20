import samplePlan from '../../../sample-plan.json';
import { isKneeSensitive } from '@/data/movement-library';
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

  // Knee sensitivity is a property of the movement, held in the library — not a
  // per-exercise flag on the plan. The plan just names movements; whether one
  // loads the knee is looked up, so a plan can't disagree with the library.
  it('includes knee-sensitive movements, per the library', () => {
    const result = parsePlan(raw);
    if (!result.ok) throw new Error('sample plan did not parse');

    const sensitive = result.value.days
      .flatMap((d) => d.exercises)
      .map((e) => e.patternId)
      .filter(isKneeSensitive);

    expect(sensitive).toContain('leg_extension');
    expect(sensitive).toContain('leg_press');
  });
});
