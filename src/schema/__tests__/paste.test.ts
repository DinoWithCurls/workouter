import { validPlanJson } from '@/schema/__fixtures__/plan';
import { classifyPaste } from '../paste';

const whole = JSON.stringify(validPlanJson, null, 2);

/** The text up to, and not including, the `n`th occurrence of `marker`. */
const before = (marker: string, n = 1) => {
  let at = -1;
  for (let i = 0; i < n; i++) at = whole.indexOf(marker, at + 1);
  return whole.slice(0, at);
};

describe('classifyPaste', () => {
  it('takes a whole plan as valid', () => {
    const found = classifyPaste(whole);
    expect(found.kind).toBe('valid');
    if (found.kind === 'valid') expect(found.plan.week).toBe(3);
  });

  it('takes a plan with a message around it as valid', () => {
    const found = classifyPaste(`Here's your plan for the week:\n\n\`\`\`json\n${whole}\n\`\`\`\n\nLet me know how it goes.`);
    expect(found.kind).toBe('valid');
    expect(classifyPaste(`Sure. ${whole} Hope that's useful.`).kind).toBe('valid');
  });

  it('says a paste that ends in the middle of Day 2 stopped there', () => {
    // The third `targetWeightKg` is Day 2's only exercise; cut inside the key.
    expect(classifyPaste(before('"targetWeightKg"', 3) + '"targetWei')).toEqual({ kind: 'cut-short', lastDay: 2 });
  });

  it('says a paste cut inside a string stopped there, whatever the string says', () => {
    expect(classifyPaste(before('"restSeconds"', 2) + '"notes": "Keep the')).toEqual({ kind: 'cut-short', lastDay: 1 });
  });

  it('says a paste cut before any day has no last day', () => {
    expect(classifyPaste(before('"days"') + '"days": [\n    {')).toEqual({ kind: 'cut-short' });
    expect(classifyPaste('{\n  "week": 3,\n  "phase": "bu')).toEqual({ kind: 'cut-short' });
  });

  it('says a paste cut after its fence opened stopped there', () => {
    const cut = '```json\n' + before('"dayNumber": 3');
    expect(classifyPaste(cut)).toEqual({ kind: 'cut-short', lastDay: 2 });
  });

  it('is not fooled by braces and brackets inside strings', () => {
    // Closers in a string would drag a count below zero, and this is cut short.
    expect(classifyPaste('{"coachNotes": "}}}} ]]]]", "days": [')).toEqual({ kind: 'cut-short' });

    // Openers in a string would leave a count above zero, and this is whole but broken
    // (a comma is missing): the plan is wrong, not cut short.
    const found = classifyPaste('{"week": 3, "coachNotes": "{{{{ [[[[" "days": []}');
    expect(found.kind).toBe('wrong');

    // A whole plan whose strings are full of both is still a plan.
    const plan = JSON.parse(whole);
    plan.coachNotes = 'Use {curly} and [square, but never "{" or "[" alone, nor a lone } or ]';
    expect(classifyPaste(JSON.stringify(plan)).kind).toBe('valid');
  });

  it('reads an escaped quote as part of the string, not its end', () => {
    // If \" ended the string, the closers after it would count and this would not look open.
    expect(classifyPaste('{"coachNotes": "x\\"}}}", "days": [')).toEqual({ kind: 'cut-short' });
  });

  it('says text that is broken in the middle but complete is wrong, with one problem', () => {
    const broken = whole.replace('"phase": "build",', '"phase": "build" "extra":');
    const found = classifyPaste(broken);
    expect(found.kind).toBe('wrong');
    if (found.kind === 'wrong') {
      expect(found.issues).toHaveLength(1);
      expect(found.issues[0].message).toMatch(/^Not valid JSON/);
    }
  });

  it('says prose with no JSON in it is wrong', () => {
    expect(classifyPaste('I could not make a plan this week, sorry.').kind).toBe('wrong');
  });

  it('lists a plan that parses but is wrong by path', () => {
    const plan = JSON.parse(whole);
    plan.days[1].exercises[0].patternId = 'incline_dumbell_press';
    plan.days[2].exercises[0].targetSets = 0;
    const found = classifyPaste(JSON.stringify(plan));
    expect(found.kind).toBe('wrong');
    if (found.kind === 'wrong') {
      expect(found.issues.map((i) => i.path)).toEqual(['days.1.exercises.0.patternId', 'days.2.exercises.0.targetSets']);
    }
  });
});
