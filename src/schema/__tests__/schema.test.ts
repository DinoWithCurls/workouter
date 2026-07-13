import { validPlanJson } from '@/schema/__fixtures__/plan';
import { LogSchema, parsePlan } from '..';

const clone = () => JSON.parse(JSON.stringify(validPlanJson));

describe('parsePlan — accepting a good plan', () => {
  it('accepts the plan shape the skill emits', () => {
    const result = parsePlan(JSON.stringify(validPlanJson));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.week).toBe(3);
      expect(result.value.days).toHaveLength(5);
    }
  });

  it('accepts a null targetWeightKg for bodyweight and cardio work', () => {
    const result = parsePlan(JSON.stringify(validPlanJson));
    expect(result.ok).toBe(true);
    if (result.ok) {
      const plank = result.value.days[2].exercises[1];
      expect(plank.patternId).toBe('plank');
      expect(plank.targetWeightKg).toBeNull();
    }
  });
});

describe('parsePlan — rejecting a bad plan without crashing', () => {
  it('reports which field is wrong rather than throwing', () => {
    const bad = clone();
    bad.days[0].exercises[0].targetSets = 'three';

    const result = parsePlan(JSON.stringify(bad));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues[0].path).toBe('days.0.exercises.0.targetSets');
      expect(result.issues[0].message).toMatch(/number/i);
    }
  });

  it('rejects a patternId that has no diagram in the bundled library', () => {
    const bad = clone();
    bad.days[0].exercises[0].patternId = 'barbell_snatch';

    const result = parsePlan(JSON.stringify(bad));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues[0].path).toBe('days.0.exercises.0.patternId');
      expect(result.issues[0].message).toMatch(/unknown patternId/);
    }
  });

  it('rejects a plan that is not five days', () => {
    const bad = clone();
    bad.days.pop();

    const result = parsePlan(JSON.stringify(bad));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues.some((i) => /exactly 5 days/.test(i.message))).toBe(true);
    }
  });

  it('rejects five days that are misnumbered', () => {
    const bad = clone();
    bad.days[4].dayNumber = 4;

    const result = parsePlan(JSON.stringify(bad));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues.some((i) => /numbered 1 through 5/.test(i.message))).toBe(true);
    }
  });

  it('treats malformed JSON as an expected input, not an exception', () => {
    const result = parsePlan('{ "week": 3, oops }');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues[0].path).toBe('(whole file)');
      expect(result.issues[0].message).toMatch(/not valid JSON/);
    }
  });

  it('does not throw on garbage input', () => {
    expect(() => parsePlan('')).not.toThrow();
    expect(() => parsePlan('null')).not.toThrow();
    expect(() => parsePlan('[]')).not.toThrow();
    expect(parsePlan('null').ok).toBe(false);
  });
});

describe('LogSchema', () => {
  it('accepts a partial log — missing days mean skipped sessions', () => {
    const result = LogSchema.safeParse({
      week: 3,
      loggedAt: '2026-08-02',
      days: [
        {
          dayNumber: 1,
          exercises: [
            { patternId: 'lateral_raise', setsLogged: [{ weightKg: 5, reps: 13 }] },
          ],
        },
      ],
    });
    expect(result.success).toBe(true);
  });

  it("accepts the couldn't-complete difficulty exactly as the skill spells it", () => {
    const result = LogSchema.safeParse({
      week: 1,
      loggedAt: '2026-07-13',
      days: [
        {
          dayNumber: 1,
          exercises: [
            {
              patternId: 'lateral_raise',
              setsLogged: [],
              difficulty: "couldn't complete",
            },
          ],
        },
      ],
    });
    expect(result.success).toBe(true);
  });

  it('rejects a difficulty outside the enum', () => {
    const result = LogSchema.safeParse({
      week: 1,
      loggedAt: '2026-07-13',
      days: [
        {
          dayNumber: 1,
          exercises: [{ patternId: 'lateral_raise', setsLogged: [], difficulty: 'brutal' }],
        },
      ],
    });
    expect(result.success).toBe(false);
  });
});
