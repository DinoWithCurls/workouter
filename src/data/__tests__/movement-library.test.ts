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

  // The `kneeSensitive` boolean is gone (2026-08-06) — it hardcoded one person's
  // joint into a shared library. The *cues* it used to pair with are not: a knee
  // warning on a deep-knee-flexion movement is a fact about the movement, true for
  // whoever is standing at the machine, so it stays and stays asserted.
  it('warns about the knees on the movements that load them deeply', () => {
    for (const id of ['leg_press', 'leg_extension', 'goblet_squat']) {
      expect(getPattern(id)!.cues.join(' ').toLowerCase()).toContain('knee');
    }
  });

  it('looks patterns up by id', () => {
    expect(getPattern('lat_pulldown')?.name).toBe('Lat Pulldown');
    expect(getPattern('nope')).toBeUndefined();
  });
});
