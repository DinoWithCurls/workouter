import type { Movements } from '@/api/schema';
import { validPlan } from '@/schema/__fixtures__/plan';

import { emptyWeekDraft, exerciseKey, type WeekDraft } from '../log';
import {
  entryFor,
  filterOptions,
  footnote,
  lastThisWeek,
  muscleChips,
  offPlanOptions,
  offPlanSub,
  offPlanTitle,
  type OffPlanSource,
} from '../off-plan';

/** Week 3's fixture: day 1 is Lateral Raise (dumbbell) and Shrug; day 2 Lat Pulldown. */

const server = (movements: Movements['movements'], leftOut: Movements['leftOut'] = []): OffPlanSource => ({
  kind: 'server',
  movements: { day: 2, type: 'pull', movements, leftOut },
});
const none = emptyWeekDraft(3);

describe('offPlanOptions from the server', () => {
  const source = server([
    { patternId: 'face_pull', implements: ['pin_stack'], last: { weightKg: 15, implement: 'pin_stack', week: 2 } },
    { patternId: 'bicep_curl', implements: ['dumbbell'], last: { weightKg: 10, week: 3 } },
    { patternId: 'rear_delt_fly', implements: ['pin_stack'] },
    { patternId: 'pull_up', implements: ['bodyweight', 'assist_stack'] },
    { patternId: 'elliptical', implements: ['cardio'] },
    // Newer than this build's library: left out rather than drawn blank.
    { patternId: 'moon_row', implements: ['pin_stack'] },
  ]);

  it('lists what the coach allows, by name, with the last load and when', () => {
    const got = offPlanOptions(source, 'pull', validPlan, none, 2);
    expect(got.map((o) => [o.name, o.last, o.when])).toEqual([
      ['Bicep Curl', '10 kg', 'last, this week'],
      ['Elliptical', '', ''],
      ['Face Pull', '15 kg', 'last, week 2'],
      // Bodyweight: the server leaves a last load of 0 out, so it can't say "never".
      ['Pull-up', '', ''],
      ['Rear Delt Fly', 'never done', 'starts blank'],
    ]);
  });

  it('starts a picked movement at its last load, on what it was last done on', () => {
    const face = offPlanOptions(source, 'pull', validPlan, none, 2).find((o) => o.patternId === 'face_pull')!;
    expect(entryFor(face)).toEqual({ patternId: 'face_pull', implement: 'pin_stack', startWeightKg: 15 });
    expect(entryFor(face, 1)).toEqual({ patternId: 'face_pull', implement: 'pin_stack', insteadOf: 1, startWeightKg: 15 });
  });

  it('leaves out the movement being swapped', () => {
    expect(offPlanOptions(source, 'pull', validPlan, none, 2, 'face_pull').map((o) => o.patternId)).not.toContain('face_pull');
  });

  describe('a day never holds the same exercise twice', () => {
    const withDay = server([
      { patternId: 'lat_pulldown', implements: ['pin_stack'] },
      { patternId: 'face_pull', implements: ['pin_stack'] },
      { patternId: 'bicep_curl', implements: ['dumbbell'] },
    ]);
    const ids = (got: ReturnType<typeof offPlanOptions>) => got.map((o) => o.patternId);

    it('leaves out what the plan has on the day, and offers it on another day', () => {
      expect(ids(offPlanOptions(withDay, 'pull', validPlan, none, 2))).toEqual(['bicep_curl', 'face_pull']);
      expect(ids(offPlanOptions(withDay, 'pull', validPlan, none, 5))).toContain('lat_pulldown');
    });

    it('leaves out what was already added off-plan to the day, and offers it on another day', () => {
      const added: WeekDraft = { ...none, offPlan: { '2': [{ id: 'x1', patternId: 'face_pull', implement: 'pin_stack' }] } };
      expect(ids(offPlanOptions(withDay, 'pull', validPlan, added, 2))).toEqual(['bicep_curl']);
      expect(ids(offPlanOptions(withDay, 'pull', validPlan, added, 1))).toContain('face_pull');
    });

    it('in a swap, leaves out the swapped one and everything else on the day', () => {
      const added: WeekDraft = { ...none, offPlan: { '1': [{ id: 'x1', patternId: 'bicep_curl', implement: 'dumbbell' }] } };
      // Day 1 plans Lateral Raise and Shrug; Bicep Curl was added to it.
      const day1 = server([
        { patternId: 'lateral_raise', implements: ['dumbbell'] },
        { patternId: 'shrug', implements: ['dumbbell'] },
        { patternId: 'bicep_curl', implements: ['dumbbell'] },
        { patternId: 'face_pull', implements: ['pin_stack'] },
      ]);
      expect(ids(offPlanOptions(day1, 'pull', validPlan, added, 1, 'shrug'))).toEqual(['face_pull']);
    });
  });

  it('prefers what was logged this week on this phone, reps included', () => {
    const d: WeekDraft = {
      ...none,
      exercises: { [exerciseKey(1, 'x1')]: { sets: [{ weightKg: 20, reps: 12 }], notes: '', restStartedAt: 5 } },
      offPlan: { '1': [{ id: 'x1', patternId: 'face_pull', implement: 'pin_stack' }] },
    };
    const face = offPlanOptions(source, 'pull', validPlan, d, 2).find((o) => o.patternId === 'face_pull')!;
    expect(face).toMatchObject({ last: '20 × 12', when: 'last, this week', startWeightKg: 20 });
  });
});

describe('offPlanOptions from the library', () => {
  it("lists the day type's muscles and cardio, and claims no history it can't know", () => {
    const got = offPlanOptions({ kind: 'library' }, 'pull', validPlan, none, 2);
    const muscles = new Set(got.map((o) => o.muscle));
    expect([...muscles].sort()).toEqual(['Arms', 'Back', 'Cardio', 'Forearms', 'Shoulders']);
    expect(got.every((o) => o.last === '' && o.when === '')).toBe(true);
  });

  it('lists everything for a day of no known type', () => {
    expect(offPlanOptions({ kind: 'library' }, 'neutral', validPlan, none, 2).some((o) => o.muscle === 'Legs')).toBe(true);
  });
});

describe('lastThisWeek', () => {
  it('is the newest set of the movement on any day, planned or off-plan', () => {
    const d: WeekDraft = {
      ...none,
      exercises: {
        [exerciseKey(1, 0)]: { sets: [{ weightKg: 5, reps: 15 }], notes: '', restStartedAt: 10 },
        [exerciseKey(2, 'x1')]: { sets: [{ weightKg: 7.5, reps: 12 }], notes: '', restStartedAt: 20 },
      },
      offPlan: { '2': [{ id: 'x1', patternId: 'lateral_raise' }] },
    };
    expect(lastThisWeek(validPlan, d, 'lateral_raise')).toMatchObject({ weightKg: 7.5, reps: 12, implement: 'dumbbell' });
    expect(lastThisWeek(validPlan, d, 'shrug')).toBeNull();
  });
});

describe('chips and search', () => {
  const options = offPlanOptions({ kind: 'library' }, 'pull', validPlan, none, 2);

  it('are All, then the muscles in the list, in a fixed order', () => {
    expect(muscleChips(options)).toEqual(['All', 'Back', 'Shoulders', 'Arms', 'Forearms', 'Cardio']);
  });

  it('filter by name, case aside, and by muscle', () => {
    expect(filterOptions(options, 'FACE', 'All').map((o) => o.name)).toEqual(['Face Pull']);
    expect(filterOptions(options, '', 'Cardio').every((o) => o.muscle === 'Cardio')).toBe(true);
    expect(filterOptions(options, 'face', 'Back')).toEqual([]);
  });
});

describe('the words', () => {
  it('title and sub, adding or swapping', () => {
    expect(offPlanTitle(2)).toBe('Add off-plan · Day 2');
    expect(offPlanTitle(2, 'Face Pull')).toBe('Swap Face Pull');
    expect(offPlanSub()).toBe(
      'Something extra, or a machine was busy. It’s marked off-plan everywhere, so it’s never mistaken for the coach’s plan.',
    );
    expect(offPlanSub('Face Pull')).toBe('Recorded as “did this instead of Face Pull”. It’s marked off-plan everywhere.');
  });

  it('the footnote says whose list it is and what it leaves out', () => {
    expect(footnote(server([]), 'pull')).toBe('Showing what the coach allows on a pull day.');
    expect(
      footnote(
        server(
          [],
          [
            { patternId: 'barbell_bent_over_row', excluded: true },
            { patternId: 'deadlift', excluded: true },
            { patternId: 'shrug', blockedBy: ['neck-2026-10'] },
          ],
        ),
        'pull',
      ),
    ).toBe(
      'Showing what the coach allows on a pull day. Bent-Over Row and Deadlift are never planned. Shrug is left out while an issue is open.',
    );
    expect(footnote({ kind: 'library' }, 'legs')).toBe(
      "Showing every movement for a legs day. Without the server, the coach's limits aren't checked here.",
    );
  });
});
