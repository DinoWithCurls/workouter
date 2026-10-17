import type { Library } from '@/api/schema';
import { setLibrary } from '@/data';
import fixture from '@/data/__fixtures__/library.json';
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

  it('accepts an exercise with no implement or romVariant field at all', () => {
    // Backward compatibility: plans written before these fields existed must keep
    // parsing, with both left undefined.
    const result = parsePlan(JSON.stringify(validPlanJson));
    expect(result.ok).toBe(true);
    if (result.ok) {
      const exercise = result.value.days[0].exercises[0];
      expect(exercise.implement).toBeUndefined();
      expect(exercise.romVariant).toBeUndefined();
    }
  });

  it('accepts an exercise naming an implement and a romVariant', () => {
    const plan = clone();
    plan.days[0].exercises[0].implement = 'barbell';
    plan.days[0].exercises[0].romVariant = 'flat';

    const result = parsePlan(JSON.stringify(plan));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.days[0].exercises[0].implement).toBe('barbell');
      expect(result.value.days[0].exercises[0].romVariant).toBe('flat');
    }
  });

  it('rejects an implement that is not one this gym has', () => {
    const plan = clone();
    plan.days[0].exercises[0].implement = 'kettlebell';

    const result = parsePlan(JSON.stringify(plan));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('schema');
  });
});

describe('parsePlan — tolerating how the JSON actually arrives', () => {
  it('accepts a plan still wrapped in the ```json fence Claude replies with', () => {
    const fenced = '```json\n' + JSON.stringify(validPlanJson, null, 2) + '\n```';

    const result = parsePlan(fenced);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.week).toBe(3);
  });

  it('accepts a bare ``` fence with no language tag', () => {
    const fenced = '```\n' + JSON.stringify(validPlanJson) + '\n```';
    expect(parsePlan(fenced).ok).toBe(true);
  });

  it('accepts a paste that dragged some prose along with it', () => {
    const messy = `Here's your week 3 plan:\n\n${JSON.stringify(validPlanJson)}\n\nGood luck!`;
    expect(parsePlan(messy).ok).toBe(true);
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

  it('rejects a patternId that is not in the movement library', () => {
    const bad = clone();
    bad.days[0].exercises[0].patternId = 'barbell_snatch';

    const result = parsePlan(JSON.stringify(bad));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues[0].path).toBe('days.0.exercises.0.patternId');
      expect(result.issues[0].message).toMatch(/unknown patternId/);
    }
  });

  it('rejects a plan with no days at all', () => {
    const bad = clone();
    bad.days = [];

    const result = parsePlan(JSON.stringify(bad));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues.some((i) => /at least one day/.test(i.message))).toBe(true);
    }
  });

  it('accepts a plan with a different day count, not just five', () => {
    // Day count is the plan's call (a 6-day PPL split, say); the schema must not
    // special-case exactly five.
    const sixDays = clone();
    sixDays.days.push({ ...sixDays.days[4], dayNumber: 6, label: 'Legs' });

    const result = parsePlan(JSON.stringify(sixDays));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.days).toHaveLength(6);
  });

  it('rejects days that are misnumbered', () => {
    const bad = clone();
    bad.days[4].dayNumber = 4;

    const result = parsePlan(JSON.stringify(bad));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues.some((i) => /numbered 1 through N/.test(i.message))).toBe(true);
    }
  });

  it('treats malformed JSON as an expected input, not an exception', () => {
    const result = parsePlan('{ "week": 3, oops }');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe('malformed');
      expect(result.issues[0].path).toBe('(whole paste)');
    }
  });

  it('blames the paste for malformed text, and the plan for a bad field', () => {
    // These drive different UI: a truncated paste is the user's problem to fix,
    // a wrong field is the plan's.
    const truncated = parsePlan(JSON.stringify(validPlanJson).slice(0, 200));
    expect(truncated.ok).toBe(false);
    if (!truncated.ok) expect(truncated.reason).toBe('malformed');

    const bad = clone();
    bad.days[0].exercises[0].targetSets = 'three';
    const wrongField = parsePlan(JSON.stringify(bad));
    expect(wrongField.ok).toBe(false);
    if (!wrongField.ok) expect(wrongField.reason).toBe('schema');
  });

  it('does not throw on garbage input', () => {
    expect(() => parsePlan('')).not.toThrow();
    expect(() => parsePlan('null')).not.toThrow();
    expect(() => parsePlan('[]')).not.toThrow();
    expect(parsePlan('null').ok).toBe(false);
  });
});

describe('parsePlan — against the library the app holds now', () => {
  const library = fixture as Library;
  afterEach(() => setLibrary(library));

  it('rejects a patternId the current library lacks, and accepts it once the library has it', () => {
    const plan = clone();
    plan.days[0].exercises[0].patternId = 'barbell_snatch';
    expect(library.movements.some((m) => m.id === 'barbell_snatch')).toBe(false);

    const before = parsePlan(JSON.stringify(plan));
    expect(before.ok).toBe(false);
    if (!before.ok) expect(before.issues[0].path).toBe('days.0.exercises.0.patternId');

    setLibrary({ ...library, movements: [...library.movements, { ...library.movements[0], id: 'barbell_snatch' }] });
    expect(parsePlan(JSON.stringify(plan)).ok).toBe(true);

    setLibrary(library);
    expect(parsePlan(JSON.stringify(plan)).ok).toBe(false);
  });

  it('rejects an implement the current library lacks, and accepts it once the library has it', () => {
    const plan = clone();
    plan.days[0].exercises[0].implement = 'cable_stack';
    expect(parsePlan(JSON.stringify(plan)).ok).toBe(false);

    setLibrary({ ...library, implements: { ...library.implements, cable_stack: library.implements.pin_stack } });
    expect(parsePlan(JSON.stringify(plan)).ok).toBe(true);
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

  it('accepts a logged exercise naming the implement and romVariant actually used', () => {
    const result = LogSchema.safeParse({
      week: 3,
      loggedAt: '2026-08-02',
      days: [
        {
          dayNumber: 3,
          exercises: [
            {
              patternId: 'calf_raise',
              setsLogged: [{ weightKg: 20, reps: 15 }],
              implement: 'dumbbell',
              romVariant: 'flat',
            },
          ],
        },
      ],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      const exercise = result.data.days[0].exercises[0];
      expect(exercise.implement).toBe('dumbbell');
      expect(exercise.romVariant).toBe('flat');
    }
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
