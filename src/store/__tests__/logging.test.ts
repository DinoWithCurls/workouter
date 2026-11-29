import type { Library } from '@/api/schema';
import { setLibrary } from '@/data';
import fixture from '@/data/__fixtures__/library.json';
import type { PlanExercise } from '@/schema';

import {
  askFeel,
  beads,
  canLog,
  changedLine,
  dayTint,
  equipmentLine,
  feelQuestion,
  logButton,
  logValue,
  measureOf,
  offPlanLabel,
  onNewEquipment,
  repsDown,
  repsUp,
  resolveEquipment,
  restState,
  startingValues,
  targetText,
  toSet,
  weightChanged,
  weightDown,
  weightUp,
  type WheelValues,
} from '../logging';

const exercise = (patch: Partial<PlanExercise> = {}): PlanExercise => ({
  patternId: 'lat_pulldown',
  targetSets: 3,
  targetReps: '10-12',
  targetWeightKg: 40,
  restSeconds: 90,
  notes: '',
  ...patch,
});

const lifted = measureOf(exercise(), 'pin_stack');
const plank = exercise({ patternId: 'plank', targetReps: '30s', targetWeightKg: null });
const held = measureOf(plank, 'bodyweight');

describe('what an exercise is measured in', () => {
  it('weighs a loaded lift and counts its reps one at a time', () => {
    expect(lifted).toEqual({ weighted: true, repUnit: 'reps', repStep: 1 });
  });

  it('times a hold in seconds, five at a time, with no weight wheel', () => {
    expect(held).toEqual({ weighted: false, repUnit: 's', repStep: 5 });
    expect(measureOf(exercise({ targetReps: '45 s' }), 'bodyweight').repUnit).toBe('s');
  });

  it('times cardio in minutes', () => {
    for (const target of ['20 min', '20min', '15 min']) {
      const m = measureOf(exercise({ patternId: 'elliptical', targetReps: target }), 'cardio');
      expect(m).toEqual({ weighted: false, repUnit: 'min', repStep: 1 });
    }
  });

  it('counts "10 each side" as reps', () => {
    expect(measureOf(exercise({ targetReps: '10 each side' }), 'dumbbell').repUnit).toBe('reps');
  });
});

describe('where the wheels start', () => {
  it('starts on the plan: its load, and the top of its rep range', () => {
    expect(startingValues(exercise(), [], 'pin_stack', lifted)).toEqual({ weightKg: 40, reps: 12 });
  });

  it('follows the last set logged, so the next set follows yours', () => {
    const sets = [
      { weightKg: 40, reps: 12 },
      { weightKg: 45, reps: 10 },
    ];
    expect(startingValues(exercise(), sets, 'pin_stack', lifted)).toEqual({ weightKg: 45, reps: 10 });
  });

  it("snaps a plan's load onto a weight the gym has", () => {
    const m = measureOf(exercise({ patternId: 'hammer_curl' }), 'dumbbell');
    expect(startingValues(exercise({ targetWeightKg: 5.5 }), [], 'dumbbell', m).weightKg).toBe(5);
  });

  it('starts empty on a weighted lift the plan gave no load', () => {
    expect(startingValues(exercise({ targetWeightKg: null }), [], 'pin_stack', lifted).weightKg).toBeNull();
  });

  it('starts bodyweight at 0, which is bodyweight alone', () => {
    const m = measureOf(exercise({ patternId: 'calf_raise' }), 'bodyweight');
    expect(startingValues(exercise({ targetWeightKg: null }), [], 'bodyweight', m).weightKg).toBe(0);
  });

  it('carries no weight on a timed hold', () => {
    expect(startingValues(plank, [], 'bodyweight', held)).toEqual({ weightKg: null, reps: 30 });
  });
});

describe('the wheels move along what exists', () => {
  it('steps the weight along the rungs, including the odd 3 kg dumbbell', () => {
    expect(weightUp('dumbbell', 2.5)).toBe(3);
    expect(weightUp('dumbbell', 3)).toBe(5);
    expect(weightDown('dumbbell', 5)).toBe(3);
  });

  it('has nothing below the lightest weight', () => {
    expect(weightDown('dumbbell', 2.5)).toBeNull();
    expect(weightDown('smith_bar', 0)).toBeNull();
  });

  it('starts an empty wheel at the lightest weight, and offers nothing below it', () => {
    expect(weightUp('pin_stack', null)).toBe(5);
    expect(weightDown('pin_stack', null)).toBeNull();
  });

  it('steps reps by the measure, and never down to zero', () => {
    expect(repsUp(30, 5)).toBe(35);
    expect(repsDown(10, 5)).toBe(5);
    expect(repsDown(5, 5)).toBeNull();
    expect(repsDown(2, 1)).toBe(1);
    expect(repsDown(1, 1)).toBeNull();
  });

  it('re-snaps the weight onto the new equipment after a switch', () => {
    const m = measureOf(exercise({ patternId: 'lateral_raise' }), 'dumbbell');
    expect(onNewEquipment('pin_stack', m, 3)).toBe(5);
    expect(onNewEquipment('dumbbell', m, 7.5)).toBe(7.5);
    expect(onNewEquipment('pin_stack', m, null)).toBeNull();
    expect(onNewEquipment('pin_stack', m, 12, 'dumbbell')).toBe(10);
  });

  it('does not carry the number between a stack that helps and one that loads', () => {
    const m = measureOf(exercise({ patternId: 'pull_up' }), 'assist_stack');
    const plan = { implement: 'assist_stack' as const, weightKg: 30 };
    // 30 kg of help is not 30 kg added.
    expect(onNewEquipment('bodyweight', m, 30, 'assist_stack', plan)).toBe(0);
    // Back on the planned stack: the plan's help, snapped, whatever the wheel held.
    expect(onNewEquipment('assist_stack', m, 5, 'bodyweight', plan)).toBe(30);
    expect(onNewEquipment('assist_stack', m, 5, 'bodyweight', { implement: 'assist_stack', weightKg: 28 })).toBe(30);
    // Planned on bodyweight: the help is left for the lifter to set.
    expect(onNewEquipment('assist_stack', m, 5, 'bodyweight', { implement: 'bodyweight', weightKg: 5 })).toBeNull();
    expect(onNewEquipment('assist_stack', m, 5, 'bodyweight', { implement: 'assist_stack' })).toBeNull();
  });
});

describe('the beads', () => {
  const working: WheelValues = { weightKg: 40, reps: 12 };

  it('shows every planned set, the next one as now', () => {
    expect(beads(3, [], working, null, lifted)).toEqual([
      { kind: 'now', label: 'Set 1', value: 'now' },
      { kind: 'upcoming', label: 'Set 2', value: '40×12' },
      { kind: 'upcoming', label: 'Set 3', value: '40×12' },
    ]);
  });

  it('shows logged sets as logged, with what was lifted', () => {
    const b = beads(3, [{ weightKg: 40, reps: 11 }], working, null, lifted);
    expect(b[0]).toEqual({ kind: 'logged', label: 'Set 1', value: '40×11' });
    expect(b[1].kind).toBe('now');
  });

  it('carries a changed weight to every set still to come', () => {
    const b = beads(3, [{ weightKg: 45, reps: 10 }], { weightKg: 45, reps: 10 }, null, lifted);
    expect(b[2]).toEqual({ kind: 'upcoming', label: 'Set 3', value: '45×10' });
  });

  it('offers one set past the plan, as an extra', () => {
    const sets = [1, 2, 3].map(() => ({ weightKg: 40, reps: 12 }));
    const b = beads(3, sets, working, null, lifted);
    expect(b).toHaveLength(4);
    expect(b[3]).toEqual({ kind: 'now', label: 'Extra 4', value: 'now' });
  });

  it('marks the set being corrected, and offers no next set meanwhile', () => {
    const sets = [{ weightKg: 40, reps: 12 }, { weightKg: 40, reps: 10 }];
    const b = beads(2, sets, working, 1, lifted);
    expect(b.map((x) => x.kind)).toEqual(['logged', 'editing']);
    expect(b[1].label).toBe('editing');
  });

  it('writes a timed set in seconds and an empty load as a dash', () => {
    expect(beads(1, [{ weightKg: 0, reps: 30 }], { weightKg: null, reps: 30 }, null, held)[0].value).toBe('30s');
    expect(beads(2, [], { weightKg: null, reps: 12 }, null, lifted)[1].value).toBe('—×12');
  });
});

describe('the Log set button', () => {
  it('names the set it will log', () => {
    expect(logButton(3, 0, null)).toEqual({ label: 'Log set 1', quiet: false });
    expect(logButton(3, 2, null)).toEqual({ label: 'Log set 3', quiet: false });
  });

  it('goes quiet past the plan: still there, no longer the next step', () => {
    expect(logButton(3, 3, null)).toEqual({ label: 'Log extra set', quiet: true });
  });

  it('updates the set being corrected', () => {
    expect(logButton(3, 3, 1)).toEqual({ label: 'Update set 2', quiet: false });
  });

  it('shows what it will save', () => {
    expect(logValue({ weightKg: 40, reps: 12 }, lifted)).toBe('40 × 12');
    expect(logValue({ weightKg: null, reps: 30 }, held)).toBe('30 s');
  });

  it("won't save a weighted set with no weight", () => {
    expect(canLog({ weightKg: null, reps: 12 }, lifted)).toBe(false);
    expect(canLog({ weightKg: 0, reps: 12 }, lifted)).toBe(true);
    expect(canLog({ weightKg: null, reps: 30 }, held)).toBe(true);
  });

  it('stores a weightless set at 0', () => {
    expect(toSet({ weightKg: null, reps: 30 })).toEqual({ weightKg: 0, reps: 30 });
  });
});

describe('How it felt, asked inline', () => {
  it('is asked once the planned sets are in and it is still empty', () => {
    expect(askFeel(3, 2, false, false)).toBe(false);
    expect(askFeel(3, 3, false, false)).toBe(true);
    expect(askFeel(3, 4, false, false)).toBe(true);
  });

  it('counts the sets in plain words, one set included', () => {
    expect(feelQuestion(3)).toBe('All 3 sets logged. How did it feel?');
    expect(feelQuestion(1)).toBe('Set logged. How did it feel?');
  });

  it('goes away once answered, and waits while a set is corrected', () => {
    expect(askFeel(3, 3, true, false)).toBe(false);
    expect(askFeel(3, 3, false, true)).toBe(false);
  });
});

describe('the changed line', () => {
  it('says what the plan said once the weight differs, and only then', () => {
    expect(changedLine(exercise(), { weightKg: 40, reps: 12 }, 'pin_stack', 'pin_stack', lifted)).toBeNull();
    expect(changedLine(exercise(), { weightKg: 45, reps: 12 }, 'pin_stack', 'pin_stack', lifted)).toBe(
      'Plan said 40 kg · the next sets follow yours',
    );
    expect(weightChanged(exercise(), { weightKg: 45, reps: 12 }, lifted)).toBe(true);
    expect(weightChanged(exercise(), { weightKg: 40, reps: 12 }, lifted)).toBe(false);
  });

  it('names the new equipment after a switch', () => {
    const e = exercise({ patternId: 'lateral_raise', targetWeightKg: 5 });
    const m = measureOf(e, 'pin_stack');
    expect(changedLine(e, { weightKg: 5, reps: 12 }, 'pin_stack', 'dumbbell', m)).toBe('On weight stack now · kg');
  });

  it('has nothing to say about off-plan work, which had no plan to differ from', () => {
    const off = exercise({ targetSets: 0, targetWeightKg: 40 });
    expect(changedLine(off, { weightKg: 45, reps: 12 }, 'pin_stack', undefined, lifted)).toBeNull();
    expect(changedLine(off, { weightKg: 45, reps: 12 }, 'pin_stack', 'dumbbell', lifted)).toBeNull();
    expect(weightChanged(off, { weightKg: 45, reps: 12 }, lifted)).toBe(false);
  });

  it('labels off-plan work, and what it replaced', () => {
    expect(offPlanLabel()).toBe('Off-plan');
    expect(offPlanLabel('Plank')).toBe('Off-plan · instead of Plank');
  });

  it('has nothing to say about a timed hold', () => {
    expect(changedLine(plank, { weightKg: null, reps: 45 }, 'bodyweight', 'bodyweight', held)).toBeNull();
  });
});

describe('the equipment an exercise is done on', () => {
  const pullUp = exercise({ patternId: 'pull_up', implement: 'assist_stack', targetWeightKg: 30 });

  it('is the plan’s: its own implement, or the first the gym offers for the movement', () => {
    const own = resolveEquipment(pullUp, {}, false);
    expect(own).toMatchObject({ plannedImplement: 'assist_stack', implement: 'assist_stack', asPlanned: 'assist_stack' });
    expect(own.implementOptions).toEqual(['bodyweight', 'assist_stack']);
    expect(resolveEquipment(exercise({ patternId: 'pull_up' }), {}, false).implement).toBe('bodyweight');
  });

  it('follows the lifter’s switch, and still knows what the plan had', () => {
    const switched = resolveEquipment(pullUp, { implement: 'bodyweight' }, false);
    expect(switched).toMatchObject({ plannedImplement: 'assist_stack', implement: 'bodyweight', asPlanned: 'assist_stack' });
    expect(switched.copy.unit).toBe('kg added');
  });

  it('keeps the plan’s unit for the target after a switch to bodyweight', () => {
    const switched = resolveEquipment(pullUp, { implement: 'bodyweight' }, false);
    expect(switched.planUnit).toBe('kg help');
    expect(switched.planMeasure.weighted).toBe(true);
  });

  it('has no plan to differ from for off-plan work', () => {
    const off = resolveEquipment(exercise({ patternId: 'pull_up', targetSets: 0 }), { implement: 'assist_stack' }, true);
    expect(off.asPlanned).toBeUndefined();
    expect(off.implement).toBe('assist_stack');
  });

  it('measures a timed hold in seconds on any implement, with no weight', () => {
    const r = resolveEquipment(plank, {}, false);
    expect(r.measure).toEqual(held);
    expect(r.copy.unit).toBe('s');
  });

  it('starts on the movement’s default variant, the plan’s over it, the lifter’s over both', () => {
    const dip = exercise({ patternId: 'dip' });
    expect(resolveEquipment(dip, {}, false)).toMatchObject({ plannedRom: 'upright', romVariant: 'upright' });
    expect(resolveEquipment({ ...dip, romVariant: 'leaning' }, {}, false)).toMatchObject({
      plannedRom: 'leaning',
      romVariant: 'leaning',
    });
    expect(resolveEquipment(dip, { romVariant: 'leaning' }, false)).toMatchObject({
      plannedRom: 'upright',
      romVariant: 'leaning',
    });
    expect(Object.keys(resolveEquipment(dip, {}, false).romOptions)).toEqual(['upright', 'leaning']);
  });

  it('offers no variants for a movement that has none', () => {
    const r = resolveEquipment(exercise(), {}, false);
    expect(r.romOptions).toEqual({});
    expect(r.romVariant).toBeUndefined();
  });
});

describe('the equipment line', () => {
  it('says what the number means', () => {
    expect(equipmentLine('pin_stack', 'pin_stack', lifted)).toEqual({
      text: 'Weight stack · the number is where the pin is',
      changed: false,
    });
    expect(equipmentLine('bodyweight', 'bodyweight', held).text).toBe('Timed · measured in seconds');
  });

  it("keeps the plan's equipment in view after a switch", () => {
    expect(equipmentLine('pin_stack', 'dumbbell', lifted)).toEqual({
      text: 'Weight stack (plan: dumbbell) · the number is where the pin is',
      changed: true,
    });
  });

  it("names an implement newer than this build by the server's label", () => {
    const lib = fixture as Library;
    setLibrary({ ...lib, implements: { ...lib.implements, kettlebell: { label: 'KG (BELL)', basis: '', rungs: [8, 12], beyondStep: 4, inverted: false } } });
    try {
      expect(equipmentLine('kettlebell', 'pin_stack', lifted).text).toBe('KG (BELL) (plan: weight stack) · ');
      expect(equipmentLine('pin_stack', 'kettlebell', lifted).text).toBe(
        'Weight stack (plan: kg (bell)) · the number is where the pin is',
      );
    } finally {
      setLibrary(lib);
    }
  });
});

describe('the rest timer', () => {
  const at = 1_000_000;

  it('counts from the set, against the plan’s rest', () => {
    expect(restState(at, at + 42_000, 90)).toEqual({ text: '0:42 of 1:30', fraction: 42 / 90, done: false });
  });

  it('says done when the rest is over, and keeps counting', () => {
    expect(restState(at, at + 112_000, 90)).toEqual({ text: 'done · 1:52', fraction: 1, done: true });
  });

  it('is right however long the app was away, since it reads the clock', () => {
    expect(restState(at, at + 61 * 60_000, 90).text).toBe('done · 61:00');
  });

  it('never runs backwards if the clock does', () => {
    expect(restState(at, at - 5_000, 90).text).toBe('0:00 of 1:30');
  });
});

describe('the target and the day', () => {
  it('writes a range with an en dash', () => {
    expect(targetText(exercise({ targetReps: '8-12' }))).toBe('3 × 8–12');
    expect(targetText(plank)).toBe('3 × 30s');
  });

  it("takes the day's type from the server, else from its label", () => {
    expect(dayTint({ label: 'Anything', type: 'legs' })).toBe('legs');
    expect(dayTint({ label: 'Push' })).toBe('push');
    expect(dayTint({ label: 'Back & Biceps' })).toBe('pull');
    expect(dayTint({ label: 'Legs, Core & Conditioning' })).toBe('legs');
    expect(dayTint({ label: 'Shoulders & Traps' })).toBe('neutral');
    expect(dayTint({ label: 'Rest', type: 'rest' })).toBe('neutral');
  });
});
