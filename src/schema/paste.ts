import { type Plan, parsePlan, type ValidationIssue } from './index';

/**
 * What a paste turned out to be, which decides whose fix it is:
 *
 * - `valid`: a plan, ready to be checked by the server.
 * - `cut-short`: the text ends in the middle of the JSON. The lifter's fix: copy the
 *   whole message again. `lastDay` is the last day the text reaches, when it reaches one.
 * - `wrong`: everything else, from text that isn't JSON to a plan with bad fields. The
 *   coach's fix, so the issues are what the user sends back.
 */
export type Paste =
  | { kind: 'valid'; plan: Plan }
  | { kind: 'cut-short'; lastDay?: number }
  | { kind: 'wrong'; issues: ValidationIssue[] };

/**
 * More `{` and `[` opened than closed, from the first `{` to the end. Braces inside
 * a string are text, and a backslash hides the character after it. Engines word a
 * truncated parse differently, so the shape of the text is what is read, not their message.
 */
function endsOpen(text: string): boolean {
  const start = text.indexOf('{');
  if (start < 0) return false;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (const ch of text.slice(start)) {
    if (escaped) escaped = false;
    else if (inString) {
      if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
    } else if (ch === '"') inString = true;
    else if (ch === '{' || ch === '[') depth++;
    else if (ch === '}' || ch === ']') depth--;
  }
  return depth > 0;
}

/** The last `"dayNumber": N` the text reaches. */
function lastDayIn(text: string): number | undefined {
  const days = [...text.matchAll(/"dayNumber"\s*:\s*(\d+)/g)];
  return days.length > 0 ? Number(days[days.length - 1][1]) : undefined;
}

export function classifyPaste(text: string): Paste {
  const parsed = parsePlan(text);
  if (parsed.ok) return { kind: 'valid', plan: parsed.value };
  if (parsed.reason === 'schema') return { kind: 'wrong', issues: parsed.issues };
  if (endsOpen(text)) {
    const lastDay = lastDayIn(text);
    return { kind: 'cut-short', ...(lastDay != null ? { lastDay } : {}) };
  }
  return {
    kind: 'wrong',
    issues: parsed.issues.map((i) => ({ path: i.path, message: `Not valid JSON: ${i.message}` })),
  };
}
