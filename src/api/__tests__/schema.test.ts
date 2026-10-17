import { API_EXAMPLES_DIR, EXAMPLES_DIR, example, exists, listExamples, readText } from '../__fixtures__/examples';
import {
  DayLogSchema,
  DayLogStoredSchema,
  DayPlanSchema,
  ErrorSchema,
  JobSchema,
  JobStatusSchema,
  LibrarySchema,
  MovementsSchema,
  PlanCheckSchema,
  WeekSchema,
  WeeksSchema,
} from '../schema';

/**
 * The API's examples are the contract. Each one must parse, and parse to itself:
 * a key the schema does not know would be stripped, and that is the drift this
 * catches (a field the server sends that the app would silently lose).
 */

const cases = {
  'weeks.json': WeeksSchema,
  'week.json': WeekSchema,
  'day-plan.json': DayPlanSchema,
  'day-log.json': DayLogSchema,
  'day-log-stored.json': DayLogStoredSchema,
  'job.json': JobSchema,
  'job-status.json': JobStatusSchema,
  'movements.json': MovementsSchema,
  'plan-checked.json': PlanCheckSchema,
  'plan-pasted.json': PlanCheckSchema,
  'error.json': ErrorSchema,
  'library.json': LibrarySchema,
} as const;

describe('the API examples', () => {
  it.each(Object.entries(cases))('%s parses to itself', (name, schema) => {
    const value = example(name);
    expect(schema.parse(value)).toEqual(value);
  });

  it('a job status from a server that sends no steps has none', () => {
    const { steps: _, ...old } = example('job-status.json') as Record<string, unknown>;
    expect(JobStatusSchema.parse(old).steps).toEqual([]);
  });

  it('every example has a schema', () => {
    expect(listExamples()).toEqual(Object.keys(cases).sort());
  });

  // The copy here must be the API's. Checked where the API repo sits beside this
  // one (his machine); CI has only this repo and checks the copy alone.
  (exists(API_EXAMPLES_DIR) ? it : it.skip)('match the API repo', () => {
    expect(listExamples()).toEqual(listExamples(API_EXAMPLES_DIR));
    for (const name of listExamples(API_EXAMPLES_DIR)) {
      expect(readText(`${EXAMPLES_DIR}/${name}`)).toBe(readText(`${API_EXAMPLES_DIR}/${name}`));
    }
  });
});
