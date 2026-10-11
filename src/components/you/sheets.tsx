import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import type { ProfileEdit } from '@/api/query';
import type { Profile } from '@/api/schema';
import { Sheet } from '@/components/ui/sheet';
import { Stepper } from '@/components/ui/stepper';
import {
  addDays,
  allowMovement,
  clearAway,
  clearIssue,
  daysBetween,
  editHold,
  editIssue,
  LIMITS,
  localDate,
  setAway,
  setGoals,
  setHeight,
  setTrainingAge,
  setWeight,
} from '@/store/profile-edit';
import { awayNow, dayMonth, nameOf, saveFailure, titleFromId, type Names } from '@/store/you';
import { useLook } from '@/theme/look';

/** What the You screen is editing, which names the sheet to show. */
export type Edit =
  | { kind: 'issue' | 'cleared' | 'hold'; id: string }
  | { kind: 'allow'; patternId: string }
  | { kind: 'away' | 'clearAway' }
  | { kind: 'row'; row: 'weight' | 'height' | 'trainingAge' | 'goals' };

/** The server's longest string. */
const MAX_TEXT = 2000;

type Save = {
  /** The stored profile as this phone last read it: what the sheets start from. */
  profile: Profile;
  names: Names;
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
function Field({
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

/* -------------------------------------------------------------- constraints */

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
