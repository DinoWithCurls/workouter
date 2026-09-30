import { PATTERN_IDS } from '../movement-library';
import {
  defaultImplementFor,
  getImplement,
  implementsFor,
  isLoaded,
  nextRung,
  prevRung,
  rungAtOrAbove,
  rungWindow,
  snapToRung,
} from '../gym-profile';

describe('gym profile — every movement can be loaded', () => {
  it('says how every movement in the library is loaded', () => {
    const missing = PATTERN_IDS.filter((id) => implementsFor(id).length === 0);
    expect(missing).toEqual([]);
  });

  it('knows the movements that can be loaded more than one way', () => {
    // Loading lives here, not on the Movement: the same movement is a different
    // number depending on what is picked up.
    expect(implementsFor('bicep_curl')).toEqual(['dumbbell', 'barbell', 'ez_bar', 'pin_stack']);
    expect(implementsFor('incline_chest_press')).toEqual(['dumbbell', 'barbell', 'pin_stack']);
    expect(defaultImplementFor('bicep_curl')).toBe('dumbbell');
  });

  it('offers the alternative implements a movement is actually done with', () => {
    // Each of these is done with something beyond the prescribed implement. The card
    // only renders the implement picker when there is more than one option, so a
    // single-implement mapping leaves no way to record the swap, and the sets end up
    // as prose in `notes`, invisible to progression.
    expect(implementsFor('overhead_triceps_extension')).toContain('dumbbell');
    expect(implementsFor('preacher_curl')).toContain('dumbbell');
    expect(implementsFor('calf_raise')).toContain('dumbbell');
    // Two chest press machines: one pin-stack, one plate-loaded.
    expect(implementsFor('seated_chest_press')).toContain('plate_loaded');
  });

  it('gives every loaded movement a basis label to display', () => {
    // The label ("KG / DUMBBELL", "KG (TOTAL PLATES)") is the only thing on screen
    // that says what the number means; without it a set can be logged against the
    // wrong basis. `cardio` is deliberately unlabelled: there is no weight to describe
    // and the card skips the row via `isLoaded`.
    const unlabelled = PATTERN_IDS.filter((id) =>
      implementsFor(id)
        .filter(isLoaded)
        .some((imp) => !getImplement(imp).label?.trim()),
    );
    expect(unlabelled).toEqual([]);
  });

  it('marks the assist stack as inverted, and nothing else', () => {
    const inverted = (['dumbbell', 'pin_stack', 'plate_loaded', 'barbell', 'assist_stack'] as const)
      .filter((id) => getImplement(id).inverted)
      .map(String);

    expect(inverted).toEqual(['assist_stack']);
  });
});

describe('dumbbell ladder — 2.5s to 20kg, then 5s, plus one odd 3', () => {
  // The ladder is not uniform, so a single step constant would be wrong somewhere.
  // The 3 is on no step from anything.
  it('climbs in 2.5 up to 20', () => {
    expect(nextRung('dumbbell', 5)).toBe(7.5);
    expect(nextRung('dumbbell', 10)).toBe(12.5);
    expect(nextRung('dumbbell', 17.5)).toBe(20);
  });

  it('treats the odd 3kg pair as a real rung, not a rounding error', () => {
    // This gym has one 3kg pair between the 2.5 and the 5; unmodelled, logging 3kg
    // would silently record 2.5.
    expect(snapToRung('dumbbell', 3)).toBe(3);
    expect(nextRung('dumbbell', 2.5)).toBe(3);
    expect(nextRung('dumbbell', 3)).toBe(5);
    expect(prevRung('dumbbell', 5)).toBe(3);
    expect(prevRung('dumbbell', 3)).toBe(2.5);
  });

  it('climbs in 5 above 20', () => {
    expect(nextRung('dumbbell', 20)).toBe(25);
    expect(nextRung('dumbbell', 25)).toBe(30);
    expect(nextRung('dumbbell', 40)).toBe(45);
  });

  it('comes back down through the same rungs', () => {
    expect(prevRung('dumbbell', 25)).toBe(20);
    expect(prevRung('dumbbell', 30)).toBe(25);
    expect(prevRung('dumbbell', 20)).toBe(17.5);
    expect(prevRung('dumbbell', 7.5)).toBe(5);
  });

  it('invents no ceiling — the rack is deeper than anyone has looked', () => {
    expect(nextRung('dumbbell', 50)).toBe(55);
    expect(nextRung('dumbbell', 95)).toBe(100);
  });

  it('never goes below the lightest dumbbell in the gym', () => {
    expect(prevRung('dumbbell', 2.5)).toBe(2.5);
    expect(snapToRung('dumbbell', 0)).toBe(2.5);
  });

  it('rejects weights the gym does not own', () => {
    // 5.5kg does not exist on a rack whose lightest pair is 2.5.
    expect(snapToRung('dumbbell', 5.5)).toBe(5);
    expect(snapToRung('dumbbell', 16)).toBe(15);
    expect(snapToRung('dumbbell', 22.5)).toBe(20);
  });
});

describe('pin stacks and plates — 5kg rungs everywhere', () => {
  it('moves the pin in 5s', () => {
    expect(nextRung('pin_stack', 25)).toBe(30);
    expect(prevRung('pin_stack', 30)).toBe(25);
  });

  it('cannot select 27.5 on a stack that only makes 25 or 30', () => {
    expect(snapToRung('pin_stack', 27.5)).toBe(25); // dead centre — see the tie rule
    expect(snapToRung('pin_stack', 26)).toBe(25);
    expect(snapToRung('pin_stack', 29)).toBe(30);
  });

  it('never selects less than the lightest pin setting', () => {
    expect(prevRung('pin_stack', 5)).toBe(5);
    expect(snapToRung('pin_stack', 1)).toBe(5);
  });

  it('moves plate-loaded totals in 5s, because the smallest plate is 2.5 a side', () => {
    // Basis is total plate weight, both sides; the smallest change is 2.5 on each end,
    // 5kg in total.
    expect(nextRung('plate_loaded', 40)).toBe(45);
    expect(snapToRung('plate_loaded', 44)).toBe(45);
  });

  it('treats a free barbell the same — plates only, bar ignored', () => {
    expect(nextRung('barbell', 20)).toBe(25);
    expect(snapToRung('barbell', 7.5)).toBe(5);
  });
});

describe('three bars, because one implement could not describe them', () => {
  // One `barbell` implement cannot describe every bar: plates-only is right for the
  // counterbalanced Smith and wrong for the ~10kg EZ bar.

  it('logs an empty Smith bar as 0 instead of inventing 5kg of plates', () => {
    // The empty bar is a real load (a squat on-ramp), not 5kg of plates that were
    // never on the machine.
    expect(snapToRung('smith_bar', 0)).toBe(0);
    expect(prevRung('smith_bar', 5)).toBe(0);
    expect(prevRung('smith_bar', 0)).toBe(0);
    expect(nextRung('smith_bar', 0)).toBe(5);
  });

  it('lets a free bar be empty too', () => {
    expect(snapToRung('barbell', 0)).toBe(0);
    expect(prevRung('barbell', 5)).toBe(0);
  });

  it('counts the EZ bar, because its weight is known rather than guessed', () => {
    // Count the bar when its weight is a fact, leave it out when counting would be a
    // guess, so the EZ ladder starts at the bar itself.
    expect(getImplement('ez_bar').rungs[0]).toBe(10);
    expect(snapToRung('ez_bar', 10)).toBe(10);
    expect(snapToRung('ez_bar', 0)).toBe(10);
    expect(nextRung('ez_bar', 10)).toBe(15);
  });

  it('says on each bar what its number means', () => {
    // The label is the only thing on screen carrying the basis, and these differ.
    expect(getImplement('ez_bar').label).toContain('BAR');
    expect(getImplement('smith_bar').label).toBe('KG (PLATES)');
    expect(getImplement('barbell').label).toBe('KG (PLATES)');
  });

  it('sends the Smith movements to the Smith bar', () => {
    expect(implementsFor('smith_machine_squat')).toEqual(['smith_bar']);
    expect(implementsFor('smith_machine_bench_press')).toEqual(['smith_bar']);
  });

  it('leads preacher curl with the EZ bar, and still offers the others', () => {
    expect(defaultImplementFor('preacher_curl')).toBe('ez_bar');
    expect(implementsFor('preacher_curl')).toContain('dumbbell');
  });

  it('offers both bars on the curls, rather than guessing which is picked up', () => {
    // Which bar is used for a curl is not known in advance, so offer both.
    for (const id of ['bicep_curl', 'reverse_curl', 'wrist_curl', 'upright_row']) {
      expect(implementsFor(id)).toContain('ez_bar');
      expect(implementsFor(id)).toContain('barbell');
    }
  });

  it('leaves the free-bar lifts on the free bar', () => {
    expect(implementsFor('deadlift')).toEqual(['barbell']);
    expect(implementsFor('barbell_back_squat')).toEqual(['barbell']);
  });
});

describe('assist stack — the one ladder that runs backwards', () => {
  it('is a normal 5kg ladder mechanically', () => {
    expect(nextRung('assist_stack', 30)).toBe(35);
    expect(prevRung('assist_stack', 30)).toBe(25);
  });

  it('is flagged inverted, so progress means going DOWN it', () => {
    // Getting stronger on an assisted pull-up means needing less help, so a
    // progression rule of "easy -> add load" would otherwise ratchet the wrong way.
    expect(getImplement('assist_stack').inverted).toBe(true);
  });
});

describe('snapToRung — only weights that exist', () => {
  it('rounds to the nearer rung, and DOWN when exactly between', () => {
    // The tie rule is a safety choice, not a rounding convention: lighter is never
    // dangerous, heavier can be.
    expect(snapToRung('pin_stack', 12.4)).toBe(10);
    expect(snapToRung('pin_stack', 12.5)).toBe(10);
    expect(snapToRung('pin_stack', 12.6)).toBe(15);
  });

  it('leaves a weight that already exists alone', () => {
    expect(snapToRung('dumbbell', 17.5)).toBe(17.5);
    expect(snapToRung('plate_loaded', 60)).toBe(60);
  });

  it('handles the seam where the dumbbell ladder changes gear', () => {
    expect(snapToRung('dumbbell', 21)).toBe(20);
    expect(snapToRung('dumbbell', 23)).toBe(25);
    expect(rungAtOrAbove('dumbbell', 21)).toBe(25);
  });
});

describe('rungWindow — the stretch of rack the ladder draws', () => {
  it('centres on the current rung and reports where it is', () => {
    const { rungs, currentIndex } = rungWindow('dumbbell', 10, 2, 2);

    expect(rungs).toEqual([5, 7.5, 10, 12.5, 15]);
    expect(currentIndex).toBe(2);
    expect(rungs[currentIndex]).toBe(10);
  });

  it('snaps a weight that does not exist before drawing anything', () => {
    // Otherwise the ladder would render a tick for 5.5kg, a weight that does not exist.
    const { rungs, currentIndex } = rungWindow('dumbbell', 5.5, 1, 1);

    expect(rungs).toEqual([3, 5, 7.5]);
    expect(rungs[currentIndex]).toBe(5);
  });

  it('crosses the seam where the dumbbell ladder changes gear', () => {
    expect(rungWindow('dumbbell', 17.5, 2, 3).rungs).toEqual([12.5, 15, 17.5, 20, 25, 30]);
  });

  it('comes back SHORT at the bottom of the rack instead of repeating it', () => {
    // prevRung clamps: walked naively it yields 2.5, 2.5, 2.5 and the ladder would
    // draw three ticks where the gym owns one pair.
    const { rungs, currentIndex } = rungWindow('dumbbell', 2.5, 3, 2);

    expect(rungs).toEqual([2.5, 3, 5]);
    expect(currentIndex).toBe(0);
  });

  it('comes back short at the bottom of a single-rung stack too', () => {
    const { rungs, currentIndex } = rungWindow('pin_stack', 5, 4, 2);

    expect(rungs).toEqual([5, 10, 15]);
    expect(currentIndex).toBe(0);
  });

  it('stops upward as well, on an implement with no ladder above', () => {
    // cardio is rungs [0] with beyondStep 0, so nextRung stands still; the upward walk
    // must guard the clamp like the downward one.
    expect(rungWindow('cardio', 0, 2, 3)).toEqual({ rungs: [0], currentIndex: 0 });
  });

  it('keeps climbing above the listed rungs, since the rack has no ceiling', () => {
    expect(rungWindow('plate_loaded', 60, 2, 2).rungs).toEqual([50, 55, 60, 65, 70]);
  });

  it('asked for nothing either side, returns just where you are', () => {
    expect(rungWindow('dumbbell', 12.5, 0, 0)).toEqual({ rungs: [12.5], currentIndex: 0 });
  });
});
