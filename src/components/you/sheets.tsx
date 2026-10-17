import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import type { ProfileEdit } from '@/api/query';
import type { Profile } from '@/api/schema';
import { Sheet } from '@/components/ui/sheet';
import { Stepper } from '@/components/ui/stepper';
import { Switch } from '@/components/ui/switch';
import { movementLibrary } from '@/data';
import {
  addDays,
  addHold,
  addIssue,
  allowMovement,
  clearAway,
  clearIssue,
  daysBetween,
  editHold,
  editIssue,
  exercisesFor,
  type HoldLevel,
  ISSUE_AREAS,
  ISSUE_KINDS,
  DAYS,
  LIMITS,
  LONG_DAY_EXTRA,
  localDate,
  setAway,
  setGoals,
  setHeight,
  setSchedule,
  splitFor,
  setTrainingAge,
  setWeight,
} from '@/store/profile-edit';
import { awayNow, dayMonth, nameOf, saveFailure, titleFromId, type Names } from '@/store/you';
import { useLook } from '@/theme/look';
import type { LookTokens } from '@/theme/looks';

/** What the You screen is editing, which names the sheet to show. */
export type Edit =
  | { kind: 'issue' | 'cleared' | 'hold'; id: string }
  | { kind: 'allow'; patternId: string }
  | { kind: 'away' | 'clearAway' | 'newIssue' | 'newHold' | 'schedule' }
  | { kind: 'row'; row: 'weight' | 'height' | 'trainingAge' | 'goals' };

/** The server's longest string. */
const MAX_TEXT = 2000;

type Save = {
  /** The stored profile as this phone last read it: what the sheets start from. */
  profile: Profile;
  names: Names;
  /** The plan week it is now: the newest the server has planned, or 1. */
  week: number;
  saving: boolean;
  error: unknown;
  onSave: (edit: ProfileEdit) => void;
  onClose: () => void;
};

/**
 * The sheet for one edit. Every sheet starts from the stored document (not the
 * names-for-ids view the page shows), and saves by handing an edit up to be applied to
 * the document as the server has it then.
 */
export function YouSheet({ edit, ...save }: { edit: Edit } & Save) {
  switch (edit.kind) {
    case 'issue':
      return <IssueSheet id={edit.id} {...save} />;
    case 'cleared':
      return <ClearedSheet id={edit.id} {...save} />;
    case 'hold':
      return <HoldSheet id={edit.id} {...save} />;
    case 'allow':
      return <AllowSheet patternId={edit.patternId} {...save} />;
    case 'away':
      return <AwaySheet {...save} />;
    case 'clearAway':
      return <ClearAwaySheet {...save} />;
    case 'newIssue':
      return <NewIssueSheet {...save} />;
    case 'newHold':
      return <NewHoldSheet {...save} />;
    case 'schedule':
      return <ScheduleSheet {...save} />;
    case 'row':
      return <RowSheet row={edit.row} {...save} />;
  }
}

/* -------------------------------------------------------------------- frame */

/**
 * A sheet that saves: its fields, then what went wrong if the last try failed, then
 * the button. It cannot be closed while saving, and stays open on a failure with
 * what was typed.
 */
function SaveSheet({
  title,
  saveLabel = 'Save',
  cancelLabel,
  canSave = true,
  saving,
  error,
  onSave,
  onClose,
  children,
}: {
  title: string;
  saveLabel?: string;
  /** Shows a Cancel beside the button: for a question rather than a form. */
  cancelLabel?: string;
  canSave?: boolean;
  saving: boolean;
  error: unknown;
  onSave: () => void;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const { tokens, color, font } = useLook();
  const enabled = canSave && !saving;
  return (
    <Sheet visible title={title} onClose={() => (saving ? undefined : onClose())}>
      {children}
      {error ? (
        <View
          accessibilityRole="alert"
          style={{ gap: 2, padding: 12, borderRadius: tokens.r, boxShadow: `inset 0 0 0 1.5px ${color('changed')}` }}>
          <Text style={{ ...font('text', 700), fontSize: 15, color: color('changed') }}>Couldn’t save</Text>
          <Text style={{ ...font('text', 400), fontSize: 15, lineHeight: 22, color: color('ink') }}>{saveFailure(error)}</Text>
        </View>
      ) : null}
      <View style={{ gap: 8 }} className="flex-row">
        {cancelLabel ? (
          <Pressable
            onPress={onClose}
            disabled={saving}
            accessibilityRole="button"
            style={{ height: 56, paddingHorizontal: 18, borderRadius: tokens.rBtn, boxShadow: `inset 0 0 0 1.5px ${color('rule')}` }}
            className="items-center justify-center">
            <Text style={{ ...font('text', 600), fontSize: 16, color: color('ink') }}>{cancelLabel}</Text>
          </Pressable>
        ) : null}
        <Pressable
          key={saving ? 'saving' : 'idle'}
          onPress={onSave}
          disabled={!enabled}
          accessibilityRole="button"
          // Busy is only said while saving: left in the state as `false`, Android kept
          // announcing the button as busy after a failed save.
          accessibilityState={saving ? { disabled: true, busy: true } : { disabled: !enabled }}
          style={{
            height: 56,
            borderRadius: tokens.rBtn,
            backgroundColor: color(enabled ? 'action' : 'surfaceStrong'),
          }}
          className="flex-1 items-center justify-center">
          <Text style={{ ...font('text', 700), fontSize: 17, color: color(enabled ? 'actionInk' : 'inkMuted') }}>
            {saving ? 'Saving…' : saveLabel}
          </Text>
        </Pressable>
      </View>
    </Sheet>
  );
}

/** A labelled text box. */
export function Field({
  label,
  value,
  onChange,
  multiline = false,
  hint,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  multiline?: boolean;
  hint?: string;
}) {
  const { tokens, color, font } = useLook();
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ ...font('text', 600), fontSize: 14, color: color('inkMuted') }}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        accessibilityLabel={label}
        multiline={multiline}
        maxLength={MAX_TEXT}
        placeholderTextColor={color('inkMuted')}
        style={{
          ...font('text', 400),
          minHeight: multiline ? 96 : 52,
          paddingHorizontal: 14,
          paddingVertical: 12,
          fontSize: 16,
          lineHeight: 22,
          textAlignVertical: multiline ? 'top' : 'center',
          borderRadius: tokens.r,
          color: color('ink'),
          // The look gives a field the sheet's own colour, so the box is drawn the same
          // way in every look: a fill that differs from the sheet's, and a border (an
          // inset shadow is not drawn on an Android text input).
          backgroundColor: color(tokens.fieldBg === tokens.sheetBg ? 'ground' : tokens.fieldBg),
          borderWidth: 1.5,
          borderColor: color('rule'),
        }}
      />
      {hint ? <Text style={{ ...font('text', 400), fontSize: 14, color: color('inkMuted') }}>{hint}</Text> : null}
    </View>
  );
}

function Note({ children }: { children: React.ReactNode }) {
  const { color, font } = useLook();
  return <Text style={{ ...font('text', 400), fontSize: 15, lineHeight: 22, color: color('ink') }}>{children}</Text>;
}

/**
 * An unpicked choice's fill. A look that fills choices with the sheet's own colour
 * (Floor) would draw them invisible on a sheet, so they take the page's colour there.
 */
const offFill = (tokens: Pick<LookTokens, 'offBg' | 'sheetBg'>) => (tokens.offBg === tokens.sheetBg ? 'ground' : tokens.offBg);

/** The small grey heading over a group of choices. */
export function Label({ children }: { children: React.ReactNode }) {
  const { color, font } = useLook();
  return <Text style={{ ...font('text', 600), fontSize: 14, color: color('inkMuted') }}>{children}</Text>;
}

/** One choice among chips: 44 tall, filled when picked. */
function Chip({
  label,
  selected,
  role,
  onPage,
  onPress,
}: {
  label: string;
  selected: boolean;
  role: 'radio' | 'checkbox';
  onPage: boolean;
  onPress: () => void;
}) {
  const { tokens, color, font } = useLook();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
      style={{
        height: 44,
        paddingHorizontal: 14,
        borderRadius: tokens.rBtn,
        backgroundColor: color(selected ? tokens.onBg : onPage ? tokens.offBg : offFill(tokens)),
        boxShadow: !selected && tokens.chipBd ? `inset 0 0 0 1px ${color('rule')}` : undefined,
      }}
      className="items-center justify-center">
      <Text style={{ ...font('text', 600), fontSize: 15, color: color(selected ? tokens.onFg : 'ink') }}>{label}</Text>
    </Pressable>
  );
}

/**
 * A row of chips that wraps; `multi` lets several be picked, otherwise exactly one.
 * `onPage` is for chips on a screen rather than a sheet, which take the look's own fill.
 */
export function Chips({
  label,
  options,
  picked,
  multi = false,
  onPage = false,
  onPick,
}: {
  label: string;
  options: readonly { value: string; label: string }[];
  picked: readonly string[];
  multi?: boolean;
  onPage?: boolean;
  onPick: (value: string) => void;
}) {
  return (
    <View accessibilityRole={multi ? 'none' : 'radiogroup'} accessibilityLabel={label} className="flex-row flex-wrap" style={{ gap: 6 }}>
      {options.map((o) => (
        <Chip
          key={o.value}
          label={o.label}
          role={multi ? 'checkbox' : 'radio'}
          selected={picked.includes(o.value)}
          onPage={onPage}
          onPress={() => onPick(o.value)}
        />
      ))}
    </View>
  );
}

const plain = (values: readonly string[]) => values.map((v) => ({ value: v, label: v }));

/* -------------------------------------------------------------- constraints */

function NewIssueSheet({ week, saving, error, onSave, onClose }: Save) {
  const { color, font } = useLook();
  const [area, setArea] = useState<string | null>(null);
  const [kind, setKind] = useState<string | null>(null);
  const [note, setNote] = useState('');
  return (
    <SaveSheet
      title="Something hurts"
      saveLabel="Tell the coach"
      canSave={!!area && !!kind}
      {...{ saving, error, onClose }}
      onSave={() => area && kind && onSave((doc) => addIssue(doc, { area, kind, note }, localDate(new Date()), week))}>
      <Label>Where</Label>
      <Chips label="Where" options={plain(ISSUE_AREAS)} picked={area ? [area] : []} onPick={setArea} />
      <Label>What</Label>
      <Chips label="What" options={plain(ISSUE_KINDS)} picked={kind ? [kind] : []} onPick={setKind} />
      <Field label="Note (optional)" value={note} onChange={setNote} multiline />
      <Text style={{ ...font('text', 400), fontSize: 14, lineHeight: 20, color: color('inkMuted') }}>
        The coach works out which movements it affects, how to handle it, and when it counts as cleared. You’ll see all of that here.
      </Text>
    </SaveSheet>
  );
}

/** What each strictness does, in the words of the card it makes. */
const STRICTNESS: { value: HoldLevel; label: string }[] = [
  { value: 'hold', label: 'Keep loads where they are' },
  { value: 'light', label: 'One rung lighter' },
  { value: 'block', label: 'Don’t plan them' },
];

/** The library's muscles in the order it lists them, each with its movements. */
const byMuscle = () =>
  movementLibrary().reduce<{ muscle: string; movements: { id: string; name: string }[] }[]>((groups, m) => {
    const group = groups.find((g) => g.muscle === m.muscle);
    if (group) group.movements.push({ id: m.id, name: m.name });
    else groups.push({ muscle: m.muscle, movements: [{ id: m.id, name: m.name }] });
    return groups;
  }, []);

function NewHoldSheet({ week, saving, error, onSave, onClose }: Save) {
  const [everything, setEverything] = useState(true);
  const [picked, setPicked] = useState<string[]>([]);
  const [level, setLevel] = useState<HoldLevel>('hold');
  const [text, setText] = useState('');
  const [endsWhen, setEndsWhen] = useState('');
  // The library's own order, so the same ticks always make the same hold.
  const movements = movementLibrary().map((m) => m.id).filter((id) => picked.includes(id));
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  return (
    <SaveSheet
      title="Add a hold"
      saveLabel="Add the hold"
      canSave={!!text.trim() && (everything || movements.length > 0)}
      {...{ saving, error, onClose }}
      onSave={() =>
        onSave((doc) =>
          addHold(doc, { movements: everything ? 'everything' : movements, level, text, endsWhen }, localDate(new Date()), week),
        )
      }>
      <Label>What it covers</Label>
      <Chips
        label="What it covers"
        options={[
          { value: 'everything', label: 'Everything' },
          { value: 'some', label: 'Some movements' },
        ]}
        picked={[everything ? 'everything' : 'some']}
        onPick={(v) => {
          setEverything(v === 'everything');
          // Not planning anything at all is not a hold.
          if (v === 'everything' && level === 'block') setLevel('hold');
        }}
      />
      {everything
        ? null
        : byMuscle().map((g) => (
            <View key={g.muscle} style={{ gap: 6 }}>
              <Label>{g.muscle.charAt(0).toUpperCase() + g.muscle.slice(1)}</Label>
              <Chips
                label={g.muscle}
                multi
                options={g.movements.map((m) => ({ value: m.id, label: m.name }))}
                picked={picked}
                onPick={toggle}
              />
            </View>
          ))}
      <Label>How strict</Label>
      <Chips
        label="How strict"
        options={STRICTNESS.filter((s) => !everything || s.value !== 'block')}
        picked={[level]}
        onPick={(v) => setLevel(v as HoldLevel)}
      />
      <Field label="In your words" value={text} onChange={setText} multiline />
      <Field label="Ends when (optional)" value={endsWhen} onChange={setEndsWhen} multiline />
    </SaveSheet>
  );
}

function IssueSheet({ id, profile, saving, error, onSave, onClose }: { id: string } & Save) {
  const issue = profile.openIssues?.find((i) => i.id === id);
  const [text, setText] = useState(issue?.text ?? '');
  const [clearsWhen, setClearsWhen] = useState(issue?.clearsWhen ?? '');
  if (!issue) return null;
  const dirty = text.trim() !== issue.text || clearsWhen.trim() !== (issue.clearsWhen ?? '');
  return (
    <SaveSheet
      title="Edit issue"
      canSave={!!text.trim() && dirty}
      {...{ saving, error, onClose }}
      onSave={() => onSave((doc) => editIssue(doc, id, { text, clearsWhen }))}>
      <Field label="What" value={text} onChange={setText} multiline />
      <Field label="Clears when" value={clearsWhen} onChange={setClearsWhen} multiline />
    </SaveSheet>
  );
}

function ClearedSheet({ id, profile, saving, error, onSave, onClose }: { id: string } & Save) {
  const [why, setWhy] = useState('');
  if (!profile.openIssues?.some((i) => i.id === id)) return null;
  return (
    <SaveSheet
      title="It’s cleared"
      saveLabel="Move to Cleared"
      {...{ saving, error, onClose }}
      onSave={() => onSave((doc) => clearIssue(doc, id, localDate(new Date()), why))}>
      <Note>{titleFromId(id)} moves to Cleared, and the coach stops planning around it.</Note>
      <Field label="Why (optional)" value={why} onChange={setWhy} multiline />
    </SaveSheet>
  );
}

function HoldSheet({ id, profile, saving, error, onSave, onClose }: { id: string } & Save) {
  const hold = profile.holds?.find((h) => h.id === id);
  const [text, setText] = useState(hold?.text ?? '');
  const [endsWhen, setEndsWhen] = useState(hold?.endsWhen ?? '');
  if (!hold) return null;
  const dirty = text.trim() !== hold.text || endsWhen.trim() !== (hold.endsWhen ?? '');
  return (
    <SaveSheet
      title="Edit hold"
      canSave={!!text.trim() && dirty}
      {...{ saving, error, onClose }}
      onSave={() => onSave((doc) => editHold(doc, id, { text, endsWhen }))}>
      <Field label="What" value={text} onChange={setText} multiline />
      <Field label="Ends when" value={endsWhen} onChange={setEndsWhen} multiline />
    </SaveSheet>
  );
}

function AllowSheet({ patternId, names, saving, error, onSave, onClose }: { patternId: string } & Save) {
  return (
    <SaveSheet
      title="Allow it again?"
      saveLabel="Allow it"
      cancelLabel="Cancel"
      {...{ saving, error, onClose }}
      onSave={() => onSave((doc) => allowMovement(doc, patternId))}>
      <Note>The coach may plan {nameOf(patternId, names)} again, from the next plan on.</Note>
    </SaveSheet>
  );
}

/* ---------------------------------------------------------------- time away */

function AwaySheet({ profile, saving, error, onSave, onClose }: Save) {
  const { color, font } = useLook();
  const today = localDate(new Date());
  const away = awayNow(profile, today);
  const { min, max } = LIMITS.awayDays;
  const was = away ? Math.min(max, Math.max(min, daysBetween(today, away.until))) : 7;
  const [days, setDays] = useState(was);
  const [note, setNote] = useState(away?.note ?? '');
  const until = addDays(today, days);
  const dirty = !away || days !== was || note.trim() !== away.note;
  return (
    <SaveSheet
      title="Time away"
      canSave={dirty}
      {...{ saving, error, onClose }}
      onSave={() => onSave((doc) => setAway(doc, until, note))}>
      <Stepper label="Days away" value={days} onChange={setDays} unit={days === 1 ? 'day' : 'days'} {...LIMITS.awayDays} />
      <Text style={{ ...font('text', 600), fontSize: 16, color: color('ink') }}>Away until {dayMonth(until)}</Text>
      <Field label="Note (optional)" value={note} onChange={setNote} />
    </SaveSheet>
  );
}

function ClearAwaySheet({ saving, error, onSave, onClose }: Save) {
  return (
    <SaveSheet
      title="Clear time away?"
      saveLabel="Clear time away"
      cancelLabel="Cancel"
      {...{ saving, error, onClose }}
      onSave={() => onSave(clearAway)}>
      <Note>The coach plans as usual again.</Note>
    </SaveSheet>
  );
}

/* ----------------------------------------------------------------- schedule */

/**
 * Days a week, the split they give and the time a day, in one sheet: any one alone
 * would drop or invent a day. The split is not chosen, only shown, since the planner
 * knows push, pull and legs.
 */
function ScheduleSheet({ profile, saving, error, onSave, onClose }: Save) {
  const { tokens, color, font } = useLook();
  const s = profile.schedule;
  const was = s?.daysPerWeek ?? (s?.split?.length ? s.split.filter((d) => d !== 'rest').length : 4);
  const weekday = s?.sessionBudget?.weekday?.minutes;
  const last = s?.sessionBudget?.saturday?.minutes;
  const { min, max, step } = LIMITS.minutes;
  const [days, setDays] = useState(Math.min(DAYS[DAYS.length - 1], Math.max(DAYS[0], was)));
  const [minutes, setMinutes] = useState(Math.min(max, Math.max(min, Math.round((weekday ?? 60) / step) * step)));
  const [longDay, setLongDay] = useState(weekday != null && last != null && last > weekday);
  // The stored last day when it is the longer one, so changing only the days cannot cut it.
  const [lastMin, setLastMin] = useState(last != null && last > minutes ? last : minutes + LONG_DAY_EXTRA);
  const changeMinutes = (next: number) => {
    setMinutes(next);
    if (next >= lastMin) setLastMin(next + step);
  };
  const to = { days, minutes, lastMinutes: longDay ? lastMin : minutes };
  // Nothing to save while the document would come out as it went in.
  const dirty = JSON.stringify(setSchedule(profile, to).schedule) !== JSON.stringify(s);
  return (
    <SaveSheet
      title="Schedule"
      canSave={dirty}
      {...{ saving, error, onClose }}
      onSave={() => onSave((doc) => setSchedule(doc, to))}>
      <Label>Days per week</Label>
      <View accessibilityRole="radiogroup" accessibilityLabel="Days per week" className="flex-row" style={{ gap: 6 }}>
        {DAYS.map((d) => {
          const selected = d === days;
          return (
            <Pressable
              key={d}
              onPress={() => setDays(d)}
              accessibilityRole="radio"
              accessibilityLabel={`${d} days`}
              accessibilityState={{ checked: selected }}
              style={{
                height: 56,
                borderRadius: tokens.rBtn,
                backgroundColor: color(selected ? tokens.onBg : offFill(tokens)),
                boxShadow: !selected && tokens.chipBd ? `inset 0 0 0 1px ${color('rule')}` : undefined,
              }}
              className="flex-1 items-center justify-center">
              <Text style={{ ...font('num', 800, tokens.numW), fontSize: 22, color: color(selected ? tokens.onFg : 'ink') }}>{d}</Text>
            </Pressable>
          );
        })}
      </View>
      <Label>Split</Label>
      <Note>{splitFor(days).map((d) => d.charAt(0).toUpperCase() + d.slice(1)).join(', ')}</Note>
      <Stepper label="Time per day" value={minutes} onChange={changeMinutes} unit="min" {...LIMITS.minutes} />
      <Note>
        {exercisesFor(minutes)} exercises a day{longDay ? `, ${exercisesFor(lastMin)} on the last day` : ''}
      </Note>
      <Pressable
        onPress={() => setLongDay(!longDay)}
        accessibilityRole="none"
        style={{ minHeight: 60, gap: 12 }}
        className="flex-row items-center justify-between">
        <View style={{ gap: 2 }} className="flex-shrink">
          <Text style={{ ...font('text', 600), fontSize: 16, color: color('ink') }}>One longer day?</Text>
          <Text style={{ ...font('text', 400), fontSize: 14, color: color('inkMuted') }}>
            {longDay ? `Last day ${lastMin} min` : 'Same every day'}
          </Text>
        </View>
        <Switch value={longDay} onChange={setLongDay} accessibilityLabel="One longer day" />
      </Pressable>
      {longDay ? (
        <Stepper label="Last day" value={lastMin} onChange={setLastMin} unit="min" {...LIMITS.lastMinutes} min={minutes + step} />
      ) : null}
    </SaveSheet>
  );
}

/* ------------------------------------------------------------------ profile */

function RowSheet({ row, ...save }: { row: Extract<Edit, { kind: 'row' }>['row'] } & Save) {
  switch (row) {
    case 'weight':
      return (
        <NumberSheet
          title="Bodyweight"
          unit="kg"
          now={save.profile.body?.weightKg}
          start={70}
          limits={LIMITS.weightKg}
          apply={setWeight}
          {...save}
        />
      );
    case 'height':
      return (
        <NumberSheet
          title="Height"
          unit="cm"
          now={save.profile.body?.heightCm}
          start={170}
          limits={LIMITS.heightCm}
          apply={setHeight}
          {...save}
        />
      );
    case 'trainingAge':
      return <TextSheet title="Training age" field="trainingAge" {...save} />;
    case 'goals':
      return <TextSheet title="Goals" field="goals" {...save} />;
  }
}

function NumberSheet({
  title,
  unit,
  now,
  start,
  limits,
  apply,
  saving,
  error,
  onSave,
  onClose,
}: {
  title: string;
  unit?: string;
  now: number | undefined;
  /** What the stepper starts at when the profile has no number yet. */
  start: number;
  limits: { min: number; max: number; step: number };
  apply: (doc: Profile, value: number) => Profile;
} & Save) {
  const [value, setValue] = useState(now ?? start);
  return (
    <SaveSheet
      title={title}
      canSave={value !== now}
      {...{ saving, error, onClose }}
      onSave={() => onSave((doc) => apply(doc, value))}>
      <Stepper label={title} value={value} onChange={setValue} unit={unit} {...limits} />
    </SaveSheet>
  );
}

function TextSheet({ title, field, profile, saving, error, onSave, onClose }: { title: string; field: 'trainingAge' | 'goals' } & Save) {
  const was = field === 'goals' ? (profile.goals ?? []).join('\n') : (profile.body?.trainingAge ?? '');
  const [text, setText] = useState(was);
  return (
    <SaveSheet
      title={title}
      canSave={text.trim() !== was}
      {...{ saving, error, onClose }}
      onSave={() => onSave((doc) => (field === 'goals' ? setGoals(doc, text) : setTrainingAge(doc, text)))}>
      <Field
        label={title}
        value={text}
        onChange={setText}
        multiline={field === 'goals'}
        hint={field === 'goals' ? 'One goal per line.' : undefined}
      />
    </SaveSheet>
  );
}
