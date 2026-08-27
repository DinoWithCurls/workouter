import { DIAGRAM_PATTERN_IDS, hasDiagram } from '@/components/diagrams';
import { implementsFor } from '../gym-profile';
import { MOVEMENT_LIBRARY, PATTERN_IDS, getPattern } from '../movement-library';

describe('movement library', () => {
  // A bare `length === N` assertion is a change-detector, not a coverage check:
  // it passes just as happily for a library that is missing an entire muscle
  // group as for a complete one, and the only thing it ever prompts is bumping
  // the number. The library grew reactively for months — eight ways to curl a
  // bicep, one cardio entry, no forearm movement at all — and that assertion
  // never once objected. These floors encode what a plan actually needs to be
  // able to build, so a gap fails here instead of quietly never being prescribed.
  //
  // `forearms` is the sharpest case: he owns the machine, and because there was
  // no forearms key here, a library with zero forearm movements was indistinguishable
  // from a complete one. A category with no floor can never fail. `cardio` rises
  // from 1 because one entry was only ever "enough" while that entry was secretly
  // a treadmill and a bike sharing a row; `shoulders` rises because `shrug` was
  // filed under "shoulders/traps" and counted toward nothing at all.
  const MIN_PER_MUSCLE: Record<string, number> = {
    arms: 4,
    back: 4,
    chest: 4,
    core: 4,
    legs: 6,
    shoulders: 4,
    cardio: 3,
    forearms: 2,
  };

  it.each(Object.entries(MIN_PER_MUSCLE))(
    'has enough %s movements to draw a varied week from (at least %i)',
    (muscle, min) => {
      const found = MOVEMENT_LIBRARY.filter((m) => m.muscle === muscle);
      expect(found.length).toBeGreaterThanOrEqual(min as number);
    },
  );

  it('can load every movement with an implement the gym actually has', () => {
    // A movement the gym profile can't load is one the coach can't put a real
    // weight on, so it may as well not be in the library.
    const unloadable = PATTERN_IDS.filter((id) => implementsFor(id).length === 0);
    expect(unloadable).toEqual([]);
  });

  it('has a diagram for every single pattern', () => {
    // A pattern without a diagram renders an empty card in the gym, which is
    // exactly when you can least afford to go looking for the movement.
    const missing = PATTERN_IDS.filter((id) => !hasDiagram(id));
    expect(missing).toEqual([]);
  });

  it('has no diagrams for patterns that do not exist', () => {
    const orphans = DIAGRAM_PATTERN_IDS.filter((id) => !PATTERN_IDS.includes(id));
    expect(orphans).toEqual([]);
  });

  it('gives every pattern a name, muscle, spot-it description and youtube link', () => {
    for (const p of MOVEMENT_LIBRARY) {
      expect(p.name).toBeTruthy();
      expect(p.muscle).toBeTruthy();
      expect(p.spotIt).toBeTruthy();
      expect(p.youtube).toMatch(/^https:\/\/www\.youtube\.com\//);
    }
  });

  it('gives every pattern at least three form cues once its default ROM variant is counted', () => {
    // The YouTube links are search URLs, so they can surface the wrong variant of
    // a movement. The cues are the only thing that can say "not that one". A
    // movement with romVariants (currently only calf_raise) splits some cues
    // into the variant that actually applies, so the default variant's cues
    // count toward the total shown for the movement as it renders by default.
    for (const p of MOVEMENT_LIBRARY) {
      expect(Array.isArray(p.cues)).toBe(true);
      const defaultVariantCues = p.defaultRomVariant
        ? p.romVariants?.[p.defaultRomVariant]?.cues ?? []
        : [];
      expect(p.cues.length + defaultVariantCues.length).toBeGreaterThanOrEqual(3);
      for (const cue of [...p.cues, ...defaultVariantCues]) expect(cue.trim()).toBeTruthy();
    }
  });

  it('models romVariants only for movements that genuinely have more than one', () => {
    // calf_raise used to carry a platform-vs-flat-footed split, but he confirmed
    // he never actually alternates — it's always platform, so the axis was a
    // constant that cancels. Modelling it would have been over-building.
    //
    // These two earn it. A dip is a different exercise upright (triceps) than
    // leaning (chest) on the same handles, and the bike is upright or recumbent
    // on two different frames — but cardio is logged in time, not load, so a
    // second pattern would buy no separate progression. Both are a genuine
    // second axis that is NOT the implement.
    const withVariants = MOVEMENT_LIBRARY.filter((p) => p.romVariants);
    expect(withVariants.map((p) => p.id)).toEqual(['dip', 'stationary_cycle']);

    // A variant map with a default that isn't in it renders a chip pointing at
    // nothing.
    for (const p of withVariants) {
      expect(Object.keys(p.romVariants!).length).toBeGreaterThanOrEqual(2);
      expect(p.defaultRomVariant).toBeTruthy();
      expect(p.romVariants![p.defaultRomVariant!]).toBeTruthy();
    }
  });

  it('warns off the dangerous variant where the movement has one', () => {
    const cuesFor = (id: string) => getPattern(id)!.cues.join(' ').toLowerCase();

    expect(cuesFor('lat_pulldown')).toContain('never behind the neck');
    expect(cuesFor('rear_delt_fly')).toContain('into the pads');
    expect(cuesFor('pec_deck_fly')).toContain('face out');
    expect(cuesFor('straight_arm_pulldown')).toContain('straight');
  });

  /**
   * The `kneeSensitive` boolean went on 2026-08-06 for hardcoding one person's
   * joint into a shared library. The *cues* stayed, correctly — a knee warning on a
   * deep-knee-flexion movement is a fact about the movement, true for whoever is at
   * the machine.
   *
   * **But the flag's selection survived, wearing this test.** It used to iterate
   * `['leg_press', 'leg_extension', 'goblet_squat']` — character for character the
   * `watch` list in his profile — under the name "movements that load them deeply",
   * while `hack_squat`, `barbell_back_squat`, `bulgarian_split_squat`,
   * `walking_lunge` and `step_up` load the knee at least as deeply and were not in
   * it. That list was not a fact about movements. It was one person's watch list,
   * enforced by CI.
   *
   * The list below is chosen by what the movement does to the joint.
   */
  it('warns about the knees on every movement that loads them deeply', () => {
    const deepKneeFlexion = [
      'leg_press',
      'leg_extension',
      'goblet_squat',
      'hack_squat',
      'smith_machine_squat',
      'barbell_back_squat',
      'bulgarian_split_squat',
      'walking_lunge',
      'step_up',
    ];

    for (const id of deepKneeFlexion) {
      expect(getPattern(id)!.cues.join(' ').toLowerCase()).toContain('knee');
    }
  });

  /**
   * The library describes movements. It does not describe the person doing them,
   * and it does not know that an app is rendering it.
   *
   * Seven cues had drifted the other way — "if the knee complains, stop the set and
   * flag it in the app", "only go as deep as the knee stays happy", and a recumbent
   * bike recommended as "a fine default on a leg day". Each was written for one
   * person's knee, and each read as authoritative to anything else opening the file:
   * the coach, a future in-app model, or the next person to add a movement.
   *
   * A constraint belongs to the person, dated and with a way to clear it. This is
   * the boundary, asserted, because a convention nobody enforces decays.
   */
  it('carries no cue written for a particular person or a particular app', () => {
    const forbidden = [
      /\bflag it\b/i, // reporting instructions — the library has no UI
      /\bthe app\b/i,
      /stays happy/i, // a joint's comfort is a fact about a person
      /feels good on the/i,
      /if the knee complains/i,
      /\bhe\b|\bhis\b|\bhim\b/i, // one person, in shared data
    ];

    const offenders: string[] = [];
    for (const pattern of MOVEMENT_LIBRARY) {
      const texts = [
        ...pattern.cues,
        ...Object.values(pattern.romVariants ?? {}).flatMap((v) => v.cues),
      ];
      for (const text of texts) {
        if (forbidden.some((re) => re.test(text))) offenders.push(`${pattern.id}: ${text}`);
      }
    }

    expect(offenders).toEqual([]);
  });

  it('looks patterns up by id', () => {
    expect(getPattern('lat_pulldown')?.name).toBe('Lat Pulldown');
    expect(getPattern('nope')).toBeUndefined();
  });
});
