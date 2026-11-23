import { DIAGRAM_PATTERN_IDS, hasDiagram } from '@/components/diagrams';
import { implementsFor } from '../gym-profile';
import { getPattern, movementLibrary, patternIds } from '../movement-library';

describe('movement library', () => {
  // Per-muscle floors rather than a bare `length === N`, which passes just as happily
  // for a library missing a whole muscle group. The floors encode what a plan needs
  // to be able to build, so a gap fails here. A category with no floor can never
  // fail, so every muscle group is listed.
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
      const found = movementLibrary().filter((m) => m.muscle === muscle);
      expect(found.length).toBeGreaterThanOrEqual(min as number);
    },
  );

  it('can load every movement with an implement the gym actually has', () => {
    // A movement the gym profile can't load cannot carry a real weight.
    const unloadable = patternIds().filter((id) => implementsFor(id).length === 0);
    expect(unloadable).toEqual([]);
  });

  it('has a diagram for every single pattern', () => {
    // A pattern without a diagram renders an empty card.
    const missing = patternIds().filter((id) => !hasDiagram(id));
    expect(missing).toEqual([]);
  });

  it('has no diagrams for patterns that do not exist', () => {
    const orphans = DIAGRAM_PATTERN_IDS.filter((id) => !patternIds().includes(id));
    expect(orphans).toEqual([]);
  });

  it('gives every pattern a name, muscle, spot-it description and youtube link', () => {
    for (const p of movementLibrary()) {
      expect(p.name).toBeTruthy();
      expect(p.muscle).toBeTruthy();
      expect(p.spotIt).toBeTruthy();
      expect(p.youtube).toMatch(/^https:\/\/www\.youtube\.com\//);
    }
  });

  it('gives every pattern at least three form cues once its default ROM variant is counted', () => {
    // The YouTube links are search URLs and can surface the wrong variant, so the
    // cues are what identify the right one. The default ROM variant's cues count
    // toward the total shown for a movement as it renders by default.
    for (const p of movementLibrary()) {
      expect(Array.isArray(p.cues)).toBe(true);
      const defaultVariantCues = p.defaultRomVariant
        ? p.romVariants?.[p.defaultRomVariant]?.cues ?? []
        : [];
      expect(p.cues.length + defaultVariantCues.length).toBeGreaterThanOrEqual(3);
      for (const cue of [...p.cues, ...defaultVariantCues]) expect(cue.trim()).toBeTruthy();
    }
  });

  it('models romVariants only for movements that genuinely have more than one', () => {
    // Only movements with a genuine second axis that is not the implement: a dip is
    // a different exercise upright (triceps) than leaning (chest), and the bike is
    // upright or recumbent on two frames. Cardio is logged in time, not load, so a
    // second pattern would buy no separate progression.
    const withVariants = movementLibrary().filter((p) => p.romVariants);
    expect(withVariants.map((p) => p.id)).toEqual(['dip', 'stationary_cycle']);

    // A default that is not in the variant map would render a chip pointing at nothing.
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
   * A knee warning on a deep-knee-flexion movement is a fact about the movement,
   * true for whoever is at the machine. The list below is chosen by what the
   * movement does to the joint.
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
   * The library describes movements, not the person doing them, and does not know an
   * app is rendering it. A constraint belongs to the person, so cues must not be
   * written for one person's joint or for a particular UI.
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
    for (const pattern of movementLibrary()) {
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
