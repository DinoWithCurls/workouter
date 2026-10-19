import { useNavigation, type StaticScreenProps } from '@react-navigation/native';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { AppState, Keyboard, KeyboardAvoidingView, ScrollView, Text, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Diagram } from '@/components/diagrams';
import { Beads } from '@/components/logging/beads';
import { EquipmentSheet, HowToSheet } from '@/components/logging/sheets';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { Txt } from '@/components/ui/txt';
import { Wheel, type WheelDirection } from '@/components/ui/wheel';
import {
  defaultImplementFor,
  defaultRomVariantFor,
  getPattern,
  implementsFor,
  romVariantsFor,
  type ImplementId,
} from '@/data';
import { FEELINGS, type Feeling, OUTCOMES, type Outcome, type PlanDay } from '@/schema';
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
  equipmentCopy,
  equipmentLine,
  feelQuestion,
  fw,
  logButton,
  logValue,
  measureOf,
  offPlanLabel,
  onNewEquipment,
  repsDown,
  repsUp,
  restSecondsOf,
  restState,
  startingValues,
  targetText,
  toSet,
  weightChanged,
  weightDown,
  weightUp,
  type Working,
} from '@/store/logging';
import { usePrefs } from '@/store/prefs';
import { useStore, useStoreActions } from '@/store/store';
import { edgeShadow, sepLineStyle } from '@/theme/looks';
import { TintScope, useLook } from '@/theme/look';

export type LoggingParams = { day: number; exerciseIndex: number };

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

/** How long the note waits after the last keystroke before it is saved. */
const NOTE_SAVE_MS = 400;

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
    // Day colour draws this page in the day's colours.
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
  const { tokens, size, color, font } = useLook();
  const { logSet, updateSet, removeSet, updateExercise, removeOffPlan } = useStoreActions();
  const { exercise, ref } = item;
  const offPlan = item.offPlan != null;
  const insteadOf = item.offPlan?.insteadOf != null ? items[item.offPlan.insteadOf] : undefined;
  const reduceMotion = useReducedMotion();
  const { top, bottom } = useSafeAreaInsets();

  const dayNumber = day.dayNumber;
  const pattern = getPattern(exercise.patternId);
  const plannedImplement = exercise.implement ?? defaultImplementFor(exercise.patternId);
  // Off-plan work had no plan, so a different equipment isn't a change from it.
  const asPlanned = offPlan ? undefined : plannedImplement;
  const implement: ImplementId | undefined = draft.implement ?? plannedImplement;
  const implementOptions = implementsFor(exercise.patternId);
  const romOptions = romVariantsFor(exercise.patternId) ?? {};
  const plannedRom = exercise.romVariant ?? defaultRomVariantFor(exercise.patternId);
  const romVariant = draft.romVariant ?? plannedRom;
  const measure = measureOf(exercise, implement);
  const copy = equipmentCopy(implement, measure);
  // The target is the plan's number, so it reads in the plan's unit: 30 kg of help stays
  // help after a switch to bodyweight, where the same number would mean weight added.
  const planMeasure = measureOf(exercise, plannedImplement);
  const planUnit = equipmentCopy(plannedImplement, planMeasure).unit;
  const sets = draft.sets;
  const planned = exercise.targetSets;

  const patch = (p: Partial<ExerciseDraft>) => updateExercise(dayNumber, ref, p);

  const [working, setWorking] = useState<Working>(() => startingValues(exercise, sets, implement, measure));
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [direction, setDirection] = useState<{ w: WheelDirection; r: WheelDirection }>({ w: null, r: null });
  const [sheet, setSheet] = useState<'how' | 'equipment' | null>(null);

  /** Back to the next set: the wheels follow the last set logged. */
  const backToNext = (after: typeof sets) => {
    setEditIndex(null);
    setDirection({ w: null, r: null });
    setWorking(startingValues(exercise, after, implement, measure));
  };

  const onLog = () => {
    if (!canLog(working, measure)) return;
    const set = toSet(working);
    if (editIndex != null) {
      updateSet(dayNumber, ref, editIndex, set);
      backToNext(sets.map((s, i) => (i === editIndex ? set : s)));
    } else {
      logSet(dayNumber, ref, set);
    }
  };

  const onPick = (i: number) => {
    if (editIndex === i) return backToNext(sets);
    setEditIndex(i);
    setDirection({ w: null, r: null });
    setWorking({ weightKg: measure.weighted ? sets[i].weightKg : null, reps: sets[i].reps });
  };

  const onRemove = () => {
    if (editIndex == null) return;
    removeSet(dayNumber, ref, editIndex);
    backToNext(sets.filter((_, i) => i !== editIndex));
  };

  const onPickImplement = (id: ImplementId) => {
    setSheet(null);
    if (id === implement) return;
    patch({ implement: id === plannedImplement ? undefined : id });
    setWorking((w) => ({
      ...w,
      weightKg: onNewEquipment(id, measureOf(exercise, id), w.weightKg, implement, {
        implement: plannedImplement,
        weightKg: exercise.targetWeightKg,
      }),
    }));
  };

  /* -------------------------------------------------------------- the note */

  const [note, setNote] = useState(draft.notes);
  const saveNote = useEffectEvent((text: string) => {
    if (text !== draft.notes) updateExercise(dayNumber, ref, { notes: text });
  });
  useEffect(() => {
    const t = setTimeout(() => saveNote(note), NOTE_SAVE_MS);
    return () => clearTimeout(t);
  }, [note]);
  // Whatever was typed is saved on the way out, however the screen is left.
  const latest = useRef(note);
  useEffect(() => {
    latest.current = note;
  }, [note]);
  useEffect(() => () => saveNote(latest.current), []);
  // Leaving the app stops timers, so the note is saved as the app goes, not 400 ms later:
  // a phone locked mid-note and killed in the background keeps every word.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') saveNote(latest.current);
    });
    return () => sub.remove();
  }, []);

  /* ---------------------------------------------------------- rest and keys */

  const editing = editIndex != null;
  const asking = askFeel(planned, sets.length, draft.difficulty != null, editing);
  // Rest follows a set: with none logged (the last one removed) there is nothing to rest from.
  const { restTimer } = usePrefs();
  const showRest =
    restTimer && draft.restStartedAt != null && sets.length > 0 && !editing && !(size.compact && asking);
  const [now, setNow] = useState(() => Date.now());
  // Until the first tick `now` may be before the set; the rest then reads 0:00.
  useEffect(() => {
    if (draft.restStartedAt == null) return;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [draft.restStartedAt]);
  const rest = draft.restStartedAt != null ? restState(draft.restStartedAt, now, restSecondsOf(exercise)) : null;

  // The panel steps aside while the note is typed, so the field stays in view. When
  // the keyboard goes, the field lets go too: kept focused, Android brings the
  // keyboard back over whatever is open the next time the app comes forward.
  const [typing, setTyping] = useState(false);
  const noteField = useRef<TextInput>(null);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setTyping(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      setTyping(false);
      noteField.current?.blur();
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  /* -------------------------------------------------------------- drawing */

  const button = logButton(planned, sets.length, editIndex);
  const changed = changedLine(exercise, working, implement, asPlanned, measure);
  const eq = equipmentLine(implement, asPlanned, measure);
  const canChange = implementOptions.length > 1 || Object.keys(romOptions).length > 1;
  // The pager steps over exercises swapped out: what replaced them is in the list.
  const real = realItems(items);
  const pos = real.findIndex((it) => it.index === item.index);
  const count = real.length;
  const swap = canSwap(item, draft);
  const removable = canRemove(item, draft);
  const onTakeOff = () => {
    if (!item.offPlan) return;
    removeOffPlan(dayNumber, item.offPlan.id);
    onBack();
  };
  const below = measure.weighted && implement ? weightDown(implement, working.weightKg) : null;
  const repsBelow = repsDown(working.reps, measure.repStep);
  // The target is a band: ruled above as well as below.
  const rule = sepLineStyle(tokens, color('rule'));
  const band = { ...rule, borderTopWidth: rule.borderBottomWidth, borderTopColor: rule.borderBottomColor };
  const field = {
    borderRadius: tokens.r,
    backgroundColor: color(tokens.fieldBg),
    boxShadow: tokens.chipBd ? `inset 0 0 0 1px ${color('rule')}` : undefined,
  };
  const label = (text: string) => <Txt weight={600} size={14} tone="inkMuted">{text}</Txt>;

  return (
    // The top inset comes from context, not a native SafeAreaView: paging remounts
    // this view, and a SafeAreaView draws its first frame without the inset, so the
    // whole page jumped up under the status bar and back.
    <View style={{ paddingTop: top }} className="flex-1 bg-ground">
      <View style={{ height: 56, paddingHorizontal: 4 }} className="flex-row items-center justify-between">
        <Button
          onPress={onBack}
          accessibilityLabel={`Back to ${dayTitle(day)}`}
          height={48}
          style={{ paddingHorizontal: 12 }}
          className="flex-shrink">
          <Txt weight={600} size={16} tone={tokens.dayCol} numberOfLines={1}>← {dayTitle(day)}</Txt>
        </Button>
        <View className="flex-row items-center">
          <PageButton label="Previous exercise" glyph="‹" disabled={pos <= 0} onPress={() => onPage(real[pos - 1].index)} />
          <Txt num size={15} tone="inkMuted">{pos + 1} / {count}</Txt>
          <PageButton label="Next exercise" glyph="›" disabled={pos >= count - 1} onPress={() => onPage(real[pos + 1].index)} />
        </View>
      </View>

      <KeyboardAvoidingView behavior="padding" className="flex-1">
        <ScrollView
          className="flex-1"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 28 }}>
          <View style={{ gap: 14 }} className="flex-row items-center">
            <View
              style={{ width: 84, height: 84, borderRadius: tokens.rL, backgroundColor: color(tokens.diagBg) }}
              className="items-center justify-center">
              <Diagram patternId={exercise.patternId} stroke={color('ink')} accent={color('diagramGear')} size={72} />
            </View>
            <View style={{ gap: 4 }} className="flex-1">
              {offPlan ? (
                <Txt weight={700} size={13} tone="changed">
                  {offPlanLabel(insteadOf ? (getPattern(insteadOf.exercise.patternId)?.name ?? insteadOf.exercise.patternId) : undefined)}
                </Txt>
              ) : null}
              <Txt
                accessibilityRole="header"
                weight={tokens.headFw}
                width={tokens.headW}
                size={27}
                tone="ink"
                style={{ lineHeight: 29, letterSpacing: -0.27 }}>
                {pattern?.name ?? exercise.patternId}
              </Txt>
              {pattern?.muscle ? (
                <Txt size={15} tone="inkMuted">{pattern.muscle[0].toUpperCase() + pattern.muscle.slice(1)}</Txt>
              ) : null}
            </View>
          </View>

          <Button
            onPress={canChange ? () => setSheet('equipment') : undefined}
            disabled={!canChange}
            accessibilityRole={canChange ? 'button' : 'text'}
            accessibilityHint={canChange ? 'Change the equipment' : undefined}
            style={{ marginTop: 12, minHeight: 44, gap: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Txt weight={eq.changed ? 600 : 400} size={15} tone={eq.changed ? 'changed' : 'inkMuted'} className="flex-shrink">
              {eq.text}
            </Txt>
            {canChange ? <Txt weight={600} size={15} tone="ink">Change</Txt> : null}
          </Button>

          <View style={{ marginTop: 4, paddingVertical: 10, gap: 12, ...band }} className="flex-row items-baseline justify-between">
            <Txt size={17} tone="inkMuted" numberOfLines={1} className="flex-shrink">
              Target{' '}
              <Txt num weight={600} tone="ink">{offPlan ? 'none' : targetText(exercise)}</Txt>
              {offPlan ? '' : ` · rest ${restSecondsOf(exercise)} s`}
            </Txt>
            {planMeasure.weighted && !offPlan ? (
              <Txt num weight={800} width={tokens.loadW} size={30} tone="ink" numberOfLines={1}>
                {fw(exercise.targetWeightKg)}
                <Txt weight={500} size={15} tone="inkMuted"> {planUnit}</Txt>
              </Txt>
            ) : null}
          </View>

          {exercise.notes ? (
            <Txt size={16} tone="note" style={{ marginTop: 12, lineHeight: 23 }}>
              <Txt weight={700}>Coach: </Txt>
              {exercise.notes}
            </Txt>
          ) : null}

          <Beads beads={beads(planned, sets, working, editIndex, measure)} onPick={onPick} reduceMotion={reduceMotion} />
          <Button label="+ Add a set" onPress={() => backToNext(sets)} height={44} style={{ marginTop: 4 }} className="self-start" />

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
              onChangeText={setNote}
              placeholder="Note (saves as you type)"
              placeholderTextColor={color('inkFaint')}
              accessibilityLabel="Note"
              multiline
              numberOfLines={2}
              textAlignVertical="top"
              style={{ ...field, ...font('text', 400), fontSize: 16, padding: 14, minHeight: 76, color: color('ink') }}
            />
            {pattern ? (
              <View style={{ gap: 8 }} className="flex-row">
                <FieldButton label="Spot it · cues · video" onPress={() => setSheet('how')} />
                {swap ? (
                  <FieldButton label="Machine busy? Swap" onPress={onSwap} />
                ) : removable ? (
                  <FieldButton label="Remove from today" tone="changed" onPress={onTakeOff} />
                ) : null}
              </View>
            ) : null}
          </View>
        </ScrollView>

        {typing ? null : (
          <View
            style={{
              paddingTop: 12,
              paddingHorizontal: 16,
              paddingBottom: 14 + bottom,
              gap: 10,
              backgroundColor: color(tokens.panelBg),
              boxShadow: edgeShadow(tokens.panelShadow, color),
              borderTopLeftRadius: tokens.panelR,
              borderTopRightRadius: tokens.panelR,
            }}>
            {showRest && rest ? (
              <View
                accessible
                accessibilityLabel={`Rest ${rest.text}`}
                style={{ gap: 10 }}
                className="flex-row items-center">
                <Txt num size={14} tone="inkMuted">Rest</Txt>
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
                <Txt num size={14} tone="ink" numberOfLines={1}>{rest.text}</Txt>
              </View>
            ) : null}

            {asking ? (
              <View style={{ gap: 8 }}>
                <Txt weight={600} size={15} tone="ink" style={{ textAlign: 'center' }}>{feelQuestion(planned)}</Txt>
                <View style={{ gap: 6 }} className="flex-row">
                  {FEEL_OPTIONS.map((o) => (
                    <Button
                      key={o.value}
                      variant="strong"
                      label={o.label}
                      weight={700}
                      size={16}
                      height={52}
                      onPress={() => patch({ difficulty: o.value })}
                      accessibilityLabel={`It felt ${o.label}`}
                      className="flex-1"
                    />
                  ))}
                </View>
              </View>
            ) : null}

            <View style={{ gap: 8 }} className="flex-row">
              {measure.weighted && implement ? (
                <Wheel
                  label="Weight"
                  value={fw(working.weightKg)}
                  unit={copy.unit}
                  above={fw(weightUp(implement, working.weightKg))}
                  below={below == null ? null : fw(below)}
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

            {/* Its line is kept even when empty, so the wheels above never move under
                the thumb when it appears; one line always, shrunk to fit if it must. */}
            {measure.weighted ? (
              <Txt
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
              </Txt>
            ) : null}

            <LogSetButton
              label={button.label}
              value={logValue(working, measure)}
              quiet={button.quiet}
              disabled={!canLog(working, measure)}
              onPress={onLog}
              reduceMotion={reduceMotion}
            />

            {editing ? (
              <View style={{ marginTop: -4 }} className="flex-row justify-between">
                <Button
                  label={`Remove set ${editIndex + 1}`}
                  tone="changed"
                  onPress={onRemove}
                  height={44}
                  style={{ paddingHorizontal: 6 }}
                />
                <Button label="Cancel" onPress={() => backToNext(sets)} height={44} style={{ paddingHorizontal: 6 }} />
              </View>
            ) : null}
          </View>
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
        implement={implement}
        planned={asPlanned}
        measure={measure}
        onPickImplement={onPickImplement}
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

/** Label on the left, what it will save on the right. Presses in to 0.98. */
function LogSetButton({
  label,
  value,
  quiet,
  disabled,
  onPress,
  reduceMotion,
}: {
  label: string;
  value: string;
  quiet: boolean;
  disabled: boolean;
  onPress: () => void;
  reduceMotion: boolean;
}) {
  const { tokens, size } = useLook();
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const press = (to: number) => {
    if (!reduceMotion) scale.set(withTiming(to, { duration: 90 }));
  };
  const text = { weight: tokens.logFw, width: tokens.logW, size: tokens.logFs, tone: quiet ? 'ink' : 'actionInk', numberOfLines: 1 } as const;

  return (
    <Animated.View style={style}>
      <Button
        variant={quiet ? 'strong' : 'primary'}
        onPress={onPress}
        onPressIn={() => press(0.98)}
        onPressOut={() => press(1)}
        disabled={disabled}
        accessibilityLabel={`${label}, ${value}`}
        height={size.logH}
        style={{ paddingHorizontal: 22, opacity: disabled ? 0.5 : 1, flexDirection: 'row', justifyContent: 'space-between' }}>
        <Txt {...text}>{label}</Txt>
        <Txt {...text} num style={{ fontVariant: ['tabular-nums'] }}>{value}</Txt>
      </Button>
    </Animated.View>
  );
}

/** The pager's ‹ and ›, faded at either end. */
function PageButton({ label, glyph, disabled, onPress }: { label: string; glyph: string; disabled: boolean; onPress: () => void }) {
  const { color } = useLook();
  return (
    <Button
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={label}
      height={48}
      style={{ width: 48, alignItems: 'center', opacity: disabled ? 0.3 : 1 }}>
      <Text style={{ fontSize: 22, color: color('ink') }}>{glyph}</Text>
    </Button>
  );
}

/** Spot it, Swap and Remove: on the field colour, at the field's corner. */
function FieldButton({ label, tone, onPress }: { label: string; tone?: 'changed'; onPress: () => void }) {
  const { tokens } = useLook();
  return (
    <Button
      variant="field"
      label={label}
      tone={tone}
      onPress={onPress}
      height={52}
      style={{ borderRadius: tokens.r }}
      className="flex-1"
    />
  );
}
