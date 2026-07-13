import { DIAGRAM_PATTERN_IDS, hasDiagram } from '@/components/diagrams';
import { MOVEMENT_LIBRARY, PATTERN_IDS, getPattern, isKneeSensitive } from '../movement-library';

describe('movement library', () => {
  it('bundles every pattern the skill is allowed to reference', () => {
    expect(MOVEMENT_LIBRARY.length).toBe(27);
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

  it('gives every pattern at least three form cues', () => {
    // The YouTube links are search URLs, so they can surface the wrong variant of
    // a movement. The cues are the only thing that can say "not that one".
    for (const p of MOVEMENT_LIBRARY) {
      expect(Array.isArray(p.cues)).toBe(true);
      expect(p.cues.length).toBeGreaterThanOrEqual(3);
      for (const cue of p.cues) expect(cue.trim()).toBeTruthy();
    }
  });

  it('warns off the dangerous variant where the movement has one', () => {
    const cuesFor = (id: string) => getPattern(id)!.cues.join(' ').toLowerCase();

    expect(cuesFor('lat_pulldown')).toContain('never behind the neck');
    expect(cuesFor('rear_delt_fly')).toContain('into the pads');
    expect(cuesFor('pec_deck_fly')).toContain('face out');
    expect(cuesFor('straight_arm_pulldown')).toContain('straight');
  });

  it('carries a knee warning on each knee-sensitive movement', () => {
    for (const p of MOVEMENT_LIBRARY.filter((m) => m.kneeSensitive)) {
      expect(p.cues.join(' ').toLowerCase()).toContain('knee');
    }
  });

  it('flags the knee-sensitive movements the profile calls out', () => {
    expect(isKneeSensitive('leg_press')).toBe(true);
    expect(isKneeSensitive('leg_extension')).toBe(true);
    expect(isKneeSensitive('goblet_squat')).toBe(true);
    expect(isKneeSensitive('lateral_raise')).toBe(false);
  });

  it('looks patterns up by id', () => {
    expect(getPattern('lat_pulldown')?.name).toBe('Lat Pulldown');
    expect(getPattern('nope')).toBeUndefined();
  });
});
