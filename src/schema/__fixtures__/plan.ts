import { Plan } from '@/schema';

/** A minimal but schema-valid plan: 5 days, real patternIds from the library. */
export const validPlanJson = {
  week: 3,
  phase: 'build',
  generatedAt: '2026-07-27',
  coachNotes: 'Knee felt fine last week, so leg press goes up 5kg.',
  days: [
    {
      dayNumber: 1,
      label: 'Shoulders & Traps',
      exercises: [
        {
          patternId: 'lateral_raise',
          targetSets: 3,
          targetReps: '12-15',
          targetWeightKg: 5,
          restSeconds: 60,
          kneeCaution: false,
          notes: '',
        },
        {
          patternId: 'shrug',
          targetSets: 3,
          targetReps: '10-12',
          targetWeightKg: 20,
          restSeconds: 90,
          kneeCaution: false,
          notes: '',
        },
      ],
    },
    {
      dayNumber: 2,
      label: 'Back & Biceps',
      exercises: [
        {
          patternId: 'lat_pulldown',
          targetSets: 3,
          targetReps: '10-12',
          targetWeightKg: 35,
          restSeconds: 90,
          kneeCaution: false,
          notes: '',
        },
      ],
    },
    {
      dayNumber: 3,
      label: 'Legs & Core',
      exercises: [
        {
          patternId: 'leg_press',
          targetSets: 3,
          targetReps: '10-12',
          targetWeightKg: 60,
          restSeconds: 120,
          kneeCaution: true,
          notes: 'Stop short of lockout.',
        },
        {
          patternId: 'plank',
          targetSets: 3,
          targetReps: '45s',
          targetWeightKg: null,
          restSeconds: 60,
          kneeCaution: false,
          notes: '',
        },
      ],
    },
    {
      dayNumber: 4,
      label: 'Chest & Triceps',
      exercises: [
        {
          patternId: 'chest_press_machine',
          targetSets: 3,
          targetReps: '10-12',
          targetWeightKg: 30,
          restSeconds: 90,
          kneeCaution: false,
          notes: '',
        },
      ],
    },
    {
      dayNumber: 5,
      label: 'Full Body + Conditioning',
      exercises: [
        {
          patternId: 'incline_walk_cycle',
          targetSets: 1,
          targetReps: '20min',
          targetWeightKg: null,
          restSeconds: 0,
          kneeCaution: false,
          notes: 'Brisk, conversational pace.',
        },
      ],
    },
  ],
};

export const validPlan = validPlanJson as unknown as Plan;

/** A minimal 6-day PPL-shaped plan, to prove day count isn't special-cased at 5. */
export const sixDayPlanJson = {
  week: 1,
  phase: 'build',
  generatedAt: '2026-07-27',
  coachNotes: '',
  days: [1, 2, 3, 4, 5, 6].map((dayNumber) => ({
    dayNumber,
    label: ['Push', 'Pull', 'Legs', 'Push', 'Pull', 'Legs'][dayNumber - 1],
    exercises: [
      {
        patternId: 'lateral_raise',
        targetSets: 3,
        targetReps: '12-15',
        targetWeightKg: 5,
        restSeconds: 60,
        kneeCaution: false,
        notes: '',
      },
    ],
  })),
};

export const sixDayPlan = sixDayPlanJson as unknown as Plan;
