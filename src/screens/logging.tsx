import { useNavigation, type StaticScreenProps } from '@react-navigation/native';
import { useState, type RefObject } from 'react';
import { KeyboardAvoidingView, ScrollView, Text, TextInput, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Diagram } from '@/components/diagrams';
import { Beads } from '@/components/logging/beads';
import { useNoteDraft, useRestClock, useSetEntry, useTyping } from '@/components/logging/hooks';
import { EquipmentSheet, HowToSheet } from '@/components/logging/sheets';
import { BigButton, Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { Segmented } from '@/components/ui/segmented';
import { CoachNote, ThemedText } from '@/components/ui/themed-text';
import { Wheel } from '@/components/ui/wheel';
import { getPattern } from '@/data';
import { FEELINGS, type Feeling, OUTCOMES, type Outcome, type PlanDay, type PlanExercise } from '@/schema';
import {
  canRemove,
  canSwap,
  dayItems,
  itemDraft,
  realItems,
  type DayItem,
  type ExerciseDraft,
} from '@/store/log';
import {
  askFeel,
  beads,
  canLog,
  changedLine,
  dayTint,
  dayTitle,
  equipmentLine,
  feelQuestion,
  loadText,
  logButton,
  logValue,
  offPlanLabel,
  repsDown,
  repsUp,
  resolveEquipment,
  restSecondsOf,
  targetText,
  weightChanged,
  weightDown,
  weightUp,
  type Equipment,
  type Rest,
} from '@/store/logging';
import { usePrefs } from '@/store/prefs';
import { useStore, useStoreActions } from '@/store/store';
import { edgeShadow, dividerStyle } from '@/theme/looks';
import { TintScope, useLook } from '@/theme/look';

export type LoggingParams = { day: number; exerciseIndex: number };

/**
 * Logging: one exercise, full screen. A set that went to plan is one tap.
 *
 * The top is for reading (what, how, the target, the sets so far, how it felt);
 * the bottom panel is for the thumb (rest, the wheels, Log set). The rules for
 * what each part says live in `src/store/logging.ts`.
 */
export default function LoggingScreen({ route }: StaticScreenProps<LoggingParams>) {
  const { day: dayNumber, exerciseIndex } = route.params;
  const navigation = useNavigation();
  const { plan, draft } = useStore();

  const day = plan?.days.find((d) => d.dayNumber === dayNumber) ?? null;
  const items = day && draft ? dayItems(day, draft) : [];
  const item = items[exerciseIndex];

  if (!day || !item || !draft) return null;

  return (
    // The page is drawn in the day's ink.
    <TintScope tint={dayTint(day)}>
      <ExerciseLog
        // Each exercise starts with its own wheels: paging resets them.
        key={`${dayNumber}:${item.ref}`}
        day={day}
        item={item}
        items={items}
        draft={itemDraft(dayNumber, item, draft)}
        onBack={() => navigation.goBack()}
        onPage={(next) => navigation.setParams({ exerciseIndex: next })}
        onSwap={() => navigation.navigate('OffPlan', { day: dayNumber, insteadOf: item.index })}
      />
    </TintScope>
  );
}

function ExerciseLog({
  day,
  item,
  items,
  draft,
  onBack,
  onPage,
  onSwap,
}: {
  day: PlanDay;
  item: DayItem;
  items: DayItem[];
  draft: ExerciseDraft;
  onBack: () => void;
  onPage: (exerciseIndex: number) => void;
  onSwap: () => void;
}) {
  const { tokens, size } = useLook();
  const { updateExercise, removeOffPlan } = useStoreActions();
  const { exercise, ref } = item;
  const offPlan = item.offPlan != null;
  const insteadOf = item.offPlan?.insteadOf != null ? items[item.offPlan.insteadOf] : undefined;
  const reduceMotion = useReducedMotion();
  const { top } = useSafeAreaInsets();

  const dayNumber = day.dayNumber;
  const pattern = getPattern(exercise.patternId);
  const equipment = resolveEquipment(exercise, draft, offPlan);
  const { implementOptions, romOptions, plannedRom, romVariant, asPlanned } = equipment;
  const sets = draft.sets;
  const planned = exercise.targetSets;

  const patch = (p: Partial<ExerciseDraft>) => updateExercise(dayNumber, ref, p);

  const [sheet, setSheet] = useState<'how' | 'equipment' | null>(null);
  const entry = useSetEntry({ dayNumber, ref, exercise, sets, equipment, patch });
  const { note, setNote } = useNoteDraft(draft.notes, (text) => patch({ notes: text }));
  const { typing, noteField } = useTyping();

  const editing = entry.editIndex != null;
  const asking = askFeel(planned, sets.length, draft.difficulty != null, editing);
  // Rest follows a set: with none logged (the last one removed) there is nothing to rest from.
  const { restTimer } = usePrefs();
  const showRest =
    restTimer && draft.restStartedAt != null && sets.length > 0 && !editing && !(size.compact && asking);
  const rest = useRestClock(draft.restStartedAt, exercise);

  // The pager steps over exercises swapped out: what replaced them is in the list.
  const real = realItems(items);
  const pos = real.findIndex((it) => it.index === item.index);
  const count = real.length;
  const onTakeOff = () => {
    if (!item.offPlan) return;
    removeOffPlan(dayNumber, item.offPlan.id);
    onBack();
  };

  return (
    // The top inset comes from context, not a native SafeAreaView: paging remounts
    // this view, and a SafeAreaView draws its first frame without the inset, so the
    // whole page jumped up under the status bar and back.
    <View style={{ paddingTop: top }} className="flex-1 bg-ground">
      <PageHeader
        back={dayTitle(day)}
        backPaint={tokens.dayColor}
        onBack={onBack}
        right={
          <View className="flex-row items-center">
            <PageButton label="Previous exercise" glyph="‹" disabled={pos <= 0} onPress={() => onPage(real[pos - 1].index)} />
            <ThemedText num size={15} tone="inkMuted">{pos + 1} / {count}</ThemedText>
            <PageButton label="Next exercise" glyph="›" disabled={pos >= count - 1} onPress={() => onPage(real[pos + 1].index)} />
          </View>
        }
      />

      <KeyboardAvoidingView behavior="padding" className="flex-1">
        <ScrollView
          className="flex-1"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 28 }}>
          <ExerciseHead
            exercise={exercise}
            offPlan={offPlan}
            insteadOf={insteadOf}
            equipment={equipment}
            onChangeEquipment={() => setSheet('equipment')}
          />

          <Beads
            beads={beads(planned, sets, entry.working, entry.editIndex, equipment.measure)}
            onPick={entry.onPick}
            reduceMotion={reduceMotion}
          />
          <Button label="+ Add a set" onPress={() => entry.backToNext()} style={{ marginTop: 4 }} className="self-start" />

          <ExerciseFields
            draft={draft}
            patch={patch}
            note={note}
            onNote={setNote}
            noteField={noteField}
            hasPattern={pattern != null}
            swap={canSwap(item, draft)}
            removable={canRemove(item, draft)}
            onHowTo={() => setSheet('how')}
            onSwap={onSwap}
            onTakeOff={onTakeOff}
          />
        </ScrollView>

        {typing ? null : (
          <LogPanel
            exercise={exercise}
            equipment={equipment}
            entry={entry}
            setCount={sets.length}
            rest={showRest ? rest : null}
            asking={asking}
            onFeel={(difficulty) => patch({ difficulty })}
          />
        )}
      </KeyboardAvoidingView>

      {pattern ? (
        <HowToSheet
          visible={sheet === 'how'}
          onClose={() => setSheet(null)}
          pattern={pattern}
          romCues={romVariant ? (romOptions[romVariant]?.cues ?? []) : []}
        />
      ) : null}
      <EquipmentSheet
        visible={sheet === 'equipment'}
        onClose={() => setSheet(null)}
        implements={implementOptions}
        implement={equipment.implement}
        planned={asPlanned}
        measure={equipment.measure}
        onPickImplement={(id) => {
          setSheet(null);
          entry.onPickImplement(id);
        }}
        romVariants={Object.entries(romOptions).map(([id, v]) => ({ id, label: v.label }))}
        romVariant={romVariant}
        plannedRom={plannedRom}
        onPickRom={(id) => {
          setSheet(null);
          patch({ romVariant: id === plannedRom ? undefined : id });
        }}
      />
    </View>
  );
}

/** The pager's ‹ and ›, faded at either end. */
function PageButton({ label, glyph, disabled, onPress }: { label: string; glyph: string; disabled: boolean; onPress: () => void }) {
  const { color } = useLook();
  return (
    <Button onPress={onPress} disabled={disabled} accessibilityLabel={label} height={48} style={{ width: 48, alignItems: 'center' }}>
      <Text style={{ fontSize: 22, color: color('ink') }}>{glyph}</Text>
    </Button>
  );
}

/** What the exercise is, what it is done on, and what the plan asks of it. */
function ExerciseHead({
  exercise,
  offPlan,
  insteadOf,
  equipment: { implement, asPlanned, measure, planMeasure, planUnit, implementOptions, romOptions },
  onChangeEquipment,
}: {
  exercise: PlanExercise;
  offPlan: boolean;
  insteadOf: DayItem | undefined;
  equipment: Equipment;
  onChangeEquipment: () => void;
}) {
  const { tokens, color } = useLook();
  const pattern = getPattern(exercise.patternId);
  const eq = equipmentLine(implement, asPlanned, measure);
  const canChange = implementOptions.length > 1 || Object.keys(romOptions).length > 1;
  // The target is a band: ruled above as well as below.
  const rule = dividerStyle(tokens, color('rule'));
  const band = { ...rule, borderTopWidth: rule.borderBottomWidth, borderTopColor: rule.borderBottomColor };

  return (
    <>
      <View style={{ gap: 14 }} className="flex-row items-center">
        <View
          style={{ width: 84, height: 84, borderRadius: tokens.radiusLarge, backgroundColor: color(tokens.diagramBg) }}
          className="items-center justify-center">
          <Diagram patternId={exercise.patternId} stroke={color('ink')} accent={color('diagramGear')} size={72} />
        </View>
        <View style={{ gap: 4 }} className="flex-1">
          {offPlan ? (
            <ThemedText weight={700} size={13} tone="changed">
              {offPlanLabel(insteadOf ? (getPattern(insteadOf.exercise.patternId)?.name ?? insteadOf.exercise.patternId) : undefined)}
            </ThemedText>
          ) : null}
          <ThemedText
            accessibilityRole="header"
            weight={tokens.exerciseNameWeight}
            size={27}
            tone="ink"
            style={{ lineHeight: 29, letterSpacing: -0.27 }}>
            {pattern?.name ?? exercise.patternId}
          </ThemedText>
          {pattern?.muscle ? (
            <ThemedText size={15} tone="inkMuted">{pattern.muscle[0].toUpperCase() + pattern.muscle.slice(1)}</ThemedText>
          ) : null}
        </View>
      </View>

      <Button
        onPress={canChange ? onChangeEquipment : undefined}
        accessibilityRole={canChange ? 'button' : 'text'}
        accessibilityHint={canChange ? 'Change the equipment' : undefined}
        style={{ marginTop: 12, minHeight: 44, gap: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <ThemedText weight={eq.changed ? 600 : 400} size={15} tone={eq.changed ? 'changed' : 'inkMuted'} className="flex-shrink">
          {eq.text}
        </ThemedText>
        {canChange ? <ThemedText weight={600} size={15} tone="ink">Change</ThemedText> : null}
      </Button>

      <View style={{ marginTop: 4, paddingVertical: 10, gap: 12, ...band }} className="flex-row items-baseline justify-between">
        <ThemedText size={17} tone="inkMuted" numberOfLines={1} className="flex-shrink">
          Target{' '}
          <ThemedText num weight={600} tone="ink">{offPlan ? 'none' : targetText(exercise)}</ThemedText>
          {offPlan ? '' : ` · rest ${restSecondsOf(exercise)} s`}
        </ThemedText>
        {planMeasure.weighted && !offPlan ? (
          <ThemedText num weight={800} size={30} tone="ink" numberOfLines={1}>
            {loadText(exercise.targetWeightKg)}
            <ThemedText weight={500} size={15} tone="inkMuted"> {planUnit}</ThemedText>
          </ThemedText>
        ) : null}
      </View>

      {exercise.notes ? <CoachNote text={exercise.notes} style={{ marginTop: 12 }} /> : null}
    </>
  );
}

const FEEL_OPTIONS: { value: Feeling; label: string }[] = FEELINGS.map((f) => ({
  value: f,
  label: f[0].toUpperCase() + f.slice(1),
}));
const OUTCOME_LABELS: Record<Outcome, string> = {
  completed: 'Completed',
  incomplete: 'Couldn’t finish',
  skipped: 'Skipped',
};
const OUTCOME_OPTIONS = OUTCOMES.map((o) => ({ value: o, label: OUTCOME_LABELS[o] }));

const label = (text: string) => <ThemedText weight={600} size={14} tone="inkMuted">{text}</ThemedText>;

/** What the lifter says about the exercise: how it felt, whether it got done, a note, and the ways out of it. */
function ExerciseFields({
  draft,
  patch,
  note,
  onNote,
  noteField,
  hasPattern,
  swap,
  removable,
  onHowTo,
  onSwap,
  onTakeOff,
}: {
  draft: ExerciseDraft;
  patch: (p: Partial<ExerciseDraft>) => void;
  note: string;
  onNote: (text: string) => void;
  noteField: RefObject<TextInput | null>;
  hasPattern: boolean;
  swap: boolean;
  removable: boolean;
  onHowTo: () => void;
  onSwap: () => void;
  onTakeOff: () => void;
}) {
  const { tokens, color, font } = useLook();
  const field = {
    borderRadius: tokens.radius,
    backgroundColor: color(tokens.fieldBg),
    boxShadow: tokens.chipOutline ? `inset 0 0 0 1px ${color('rule')}` : undefined,
  };

  return (
    <View style={{ marginTop: 14, gap: 16 }}>
      <View style={{ gap: 8 }}>
        {label('How it felt')}
        <Segmented
          accessibilityLabel="How it felt"
          options={FEEL_OPTIONS}
          value={draft.difficulty ?? null}
          clearable
          onChange={(next) => patch({ difficulty: next ?? undefined })}
        />
      </View>
      <View style={{ gap: 8 }}>
        {label('Outcome')}
        <Segmented
          accessibilityLabel="Outcome"
          options={OUTCOME_OPTIONS}
          value={draft.outcome ?? null}
          clearable
          fontSize={14}
          onChange={(next) => patch({ outcome: next ?? undefined })}
        />
      </View>
      <TextInput
        ref={noteField}
        value={note}
        onChangeText={onNote}
        placeholder="Note (saves as you type)"
        placeholderTextColor={color('inkFaint')}
        accessibilityLabel="Note"
        multiline
        numberOfLines={2}
        textAlignVertical="top"
        style={{ ...field, ...font('text', 400), fontSize: 16, padding: 14, minHeight: 76, color: color('ink') }}
      />
      {hasPattern ? (
        <View style={{ gap: 8 }} className="flex-row">
          <Button variant="field" label="Spot it · cues · video" onPress={onHowTo} className="flex-1" />
          {swap ? (
            <Button variant="field" label="Machine busy? Swap" onPress={onSwap} className="flex-1" />
          ) : removable ? (
            <Button variant="field" label="Remove from today" tone="changed" onPress={onTakeOff} className="flex-1" />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

type SetEntry = ReturnType<typeof useSetEntry>;

/** The bottom panel, for the thumb: rest, How it felt, the wheels, and Log set. */
function LogPanel({
  exercise,
  equipment,
  entry,
  setCount,
  rest,
  asking,
  onFeel,
}: {
  exercise: PlanExercise;
  equipment: Equipment;
  entry: SetEntry;
  setCount: number;
  rest: Rest | null;
  asking: boolean;
  onFeel: (feeling: Feeling) => void;
}) {
  const { tokens, color } = useLook();
  const { bottom } = useSafeAreaInsets();
  const { implement, asPlanned, measure } = equipment;
  const { working, editIndex, backToNext } = entry;
  const planned = exercise.targetSets;
  const button = logButton(planned, setCount, editIndex);
  const changed = changedLine(exercise, working, implement, asPlanned, measure);

  return (
    <View
      style={{
        paddingTop: 12,
        paddingHorizontal: 16,
        paddingBottom: 14 + bottom,
        gap: 10,
        backgroundColor: color(tokens.panelBg),
        boxShadow: edgeShadow(tokens.panelShadow, color),
        borderTopLeftRadius: tokens.panelRadius,
        borderTopRightRadius: tokens.panelRadius,
      }}>
      {rest ? (
        <View
          accessible
          accessibilityLabel={`Rest ${rest.text}`}
          style={{ gap: 10 }}
          className="flex-row items-center">
          <ThemedText num size={14} tone="inkMuted">Rest</ThemedText>
          <View style={{ height: 3, borderRadius: 2, backgroundColor: color('rule') }} className="flex-1">
            <View
              style={{
                height: 3,
                borderRadius: 2,
                width: `${rest.fraction * 100}%`,
                backgroundColor: color('inkMuted'),
              }}
            />
          </View>
          <ThemedText num size={14} tone="ink" numberOfLines={1}>{rest.text}</ThemedText>
        </View>
      ) : null}

      {asking ? (
        <View style={{ gap: 8 }}>
          <ThemedText weight={600} size={15} tone="ink" style={{ textAlign: 'center' }}>{feelQuestion(planned)}</ThemedText>
          <View style={{ gap: 6 }} className="flex-row">
            {FEEL_OPTIONS.map((o) => (
              <Button
                key={o.value}
                variant="strong"
                label={o.label}
                weight={700}
                size={16}
                height={52}
                onPress={() => onFeel(o.value)}
                accessibilityLabel={`It felt ${o.label}`}
                className="flex-1"
              />
            ))}
          </View>
        </View>
      ) : null}

      <Wheels exercise={exercise} equipment={equipment} entry={entry} />

      {/* Its line is kept even when empty, so the wheels above never move under
          the thumb when it appears; one line always, shrunk to fit if it must. */}
      {measure.weighted ? (
        <ThemedText
          weight={600}
          size={14}
          tone="changed"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          accessibilityElementsHidden={!changed}
          importantForAccessibility={changed ? 'auto' : 'no-hide-descendants'}
          style={{ marginTop: -2, textAlign: 'center' }}>
          {changed ?? '\u00a0'}
        </ThemedText>
      ) : null}

      <BigButton
        variant={button.quiet ? 'strong' : 'primary'}
        label={button.label}
        value={logValue(working, measure)}
        disabled={!canLog(working, measure)}
        onPress={entry.onLog}
        accessibilityLabel={`${button.label}, ${logValue(working, measure)}`}
      />

      {editIndex != null ? (
        <View style={{ marginTop: -4 }} className="flex-row justify-between">
          <Button label={`Remove set ${editIndex + 1}`} tone="changed" onPress={entry.onRemove} />
          <Button label="Cancel" onPress={() => backToNext()} />
        </View>
      ) : null}
    </View>
  );
}

function Wheels({
  exercise,
  equipment: { implement, copy, measure },
  entry: { working, setWorking, direction, setDirection },
}: {
  exercise: PlanExercise;
  equipment: Equipment;
  entry: SetEntry;
}) {
  const reduceMotion = useReducedMotion();
  const below = measure.weighted && implement ? weightDown(implement, working.weightKg) : null;
  const repsBelow = repsDown(working.reps, measure.repStep);

  return (
    <View style={{ gap: 8 }} className="flex-row">
      {measure.weighted && implement ? (
        <Wheel
          label="Weight"
          value={loadText(working.weightKg)}
          unit={copy.unit}
          above={loadText(weightUp(implement, working.weightKg))}
          below={below == null ? null : loadText(below)}
          onUp={() => {
            setDirection((x) => ({ ...x, w: 'up' }));
            setWorking((w) => ({ ...w, weightKg: weightUp(implement, w.weightKg) }));
          }}
          onDown={() => {
            setDirection((x) => ({ ...x, w: 'down' }));
            setWorking((w) => ({ ...w, weightKg: weightDown(implement, w.weightKg) ?? w.weightKg }));
          }}
          changed={weightChanged(exercise, working, measure)}
          direction={direction.w}
          reduceMotion={reduceMotion}
        />
      ) : null}
      <Wheel
        label={measure.repUnit === 'reps' ? 'Reps' : 'Time'}
        value={String(working.reps)}
        unit={measure.repUnit}
        above={String(repsUp(working.reps, measure.repStep))}
        below={repsBelow == null ? null : String(repsBelow)}
        onUp={() => {
          setDirection((x) => ({ ...x, r: 'up' }));
          setWorking((w) => ({ ...w, reps: repsUp(w.reps, measure.repStep) }));
        }}
        onDown={() => {
          setDirection((x) => ({ ...x, r: 'down' }));
          setWorking((w) => ({ ...w, reps: repsDown(w.reps, measure.repStep) ?? w.reps }));
        }}
        direction={direction.r}
        reduceMotion={reduceMotion}
      />
    </View>
  );
}
