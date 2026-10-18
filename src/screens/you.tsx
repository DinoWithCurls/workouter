import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useProfile, useProfileView, useSaveProfile, useWeeks, type ProfileEdit } from '@/api/query';
import { YouSheet, type Edit } from '@/components/you/sheets';
import { localDate } from '@/store/profile-edit';
import { newestPlanned } from '@/sync/server-sync';
import {
  alwaysCards,
  awayNow,
  awayText,
  clearedCards,
  profileRows,
  SCHEDULE_FIELDS,
  rightNowCards,
  type Card,
} from '@/store/you';
import { sepLineStyle } from '@/theme/looks';
import { useLook } from '@/theme/look';

/**
 * You: what is shaping his training, and the profile the coach plans from. Every
 * card says what the coach does with it, so a rule that holds his loads can be seen
 * here rather than in a file, and can be changed here. The words live in
 * `src/store/you.ts`; the changes in `src/store/profile-edit.ts`.
 *
 * What is drawn comes from the server's view of the profile, where a movement id
 * inside a sentence is already its name. What is edited comes from the stored
 * profile: a sheet that started from the view would save names where ids belong.
 */
export default function YouScreen() {
  const navigation = useNavigation();
  const { tokens, color, font } = useLook();
  const stored = useProfile();
  const view = useProfileView();
  const save = useSaveProfile();
  const weeks = useWeeks();
  const [showCleared, setShowCleared] = useState(false);
  const [edit, setEdit] = useState<Edit | null>(null);

  // The view is the better read; the stored profile stands in until it arrives, or
  // from a server that has no view.
  const p = view.data?.profile ?? stored.data;
  const names = view.data?.names;
  // Nothing is editable until this phone has the stored profile to start from.
  const canEdit = !!stored.data;
  const today = localDate(new Date());
  // What a new issue or hold is dated to: the newest planned week, or the first.
  const week = newestPlanned(weeks.data) ?? 1;
  const away = awayNow(p, today);
  const open = (e: Edit) => {
    save.reset();
    setEdit(e);
  };
  const run = (change: ProfileEdit) => save.mutate(change, { onSuccess: () => setEdit(null) });
  const cleared = clearedCards(p);
  const rows = profileRows(p);
  const muted = { ...font('text', 400), fontSize: 14, lineHeight: 20, color: color('inkMuted') };
  const section = { ...font('text', tokens.titleFw, tokens.headW), fontSize: 20, color: color('ink') };
  const row = { minHeight: 52, gap: 12, ...sepLineStyle(tokens, color('rule')) };

  return (
    <SafeAreaView className="flex-1 bg-ground" edges={['top']}>
      <ScrollView contentContainerStyle={{ paddingTop: 8, paddingHorizontal: 16, paddingBottom: 24 }}>
        <View
          style={{ minHeight: 52, borderBottomWidth: tokens.headRule, borderBottomColor: color('ink') }}
          className="flex-row items-center justify-between">
          <Text
            accessibilityRole="header"
            style={{
              ...font('text', tokens.titleFw, tokens.titleW),
              fontSize: tokens.titleFs,
              lineHeight: tokens.titleFs,
              color: color('ink'),
            }}>
            You
          </Text>
          <Pressable
            onPress={() => navigation.navigate('Tabs', { screen: 'You', params: { screen: 'Settings' } })}
            accessibilityRole="button"
            style={{ height: 48, paddingHorizontal: 4 }}
            className="justify-center">
            <Text style={{ ...font('text', 600), fontSize: 15, color: color('inkMuted') }}>Settings</Text>
          </Pressable>
        </View>

        {!p && stored.isError ? (
          <View style={{ marginTop: 16, gap: 8 }}>
            <Text style={muted}>Can’t reach the server, and this phone hasn’t read your profile yet.</Text>
            <Pressable onPress={() => void Promise.all([stored.refetch(), view.refetch()])} accessibilityRole="button" style={{ height: 48 }} className="justify-center self-start">
              <Text style={{ ...font('text', 700), fontSize: 15, color: color('ink') }}>Try again</Text>
            </Pressable>
          </View>
        ) : null}

        {p ? (
          <>
            <Text accessibilityRole="header" style={{ ...section, marginTop: 18 }}>
              Right now
            </Text>
            <Text style={{ ...muted, marginTop: 4 }}>The coach reads everything here before every plan.</Text>

            <View style={{ marginTop: 12, gap: 10 }}>
              {rightNowCards(p, names).map((c) => (
                <ConstraintCard key={c.key} card={c} actions={canEdit ? cardActions(c, open) : []} />
              ))}
            </View>

            <View style={{ ...row, paddingVertical: 8 }} className="mt-2 flex-row items-center justify-between">
              <View className="flex-1">
                <Text style={{ ...font('text', 600), fontSize: 16, color: color('ink') }}>
                  {awayText(p, today)}
                </Text>
                {away?.note ? <Text style={muted}>{away.note}</Text> : null}
              </View>
              {canEdit ? (
                <View className="flex-row" style={{ gap: 8 }}>
                  <CardButton label={away ? 'Change' : 'Add time away'} onPress={() => open({ kind: 'away' })} />
                  {away ? <CardButton label="Clear" onPress={() => open({ kind: 'clearAway' })} /> : null}
                </View>
              ) : null}
            </View>

            {canEdit ? (
              <View className="flex-row" style={{ gap: 8, marginTop: 8 }}>
                <WideButton label="Something hurts" onPress={() => open({ kind: 'newIssue' })} />
                <WideButton label="Add a hold" onPress={() => open({ kind: 'newHold' })} />
              </View>
            ) : null}

            {alwaysCards(p, names).length > 0 ? (
              <>
                <Text accessibilityRole="header" style={{ ...section, marginTop: 28 }}>
                  Always
                </Text>
                <Text style={{ ...muted, marginTop: 4 }}>Stays this way until you change it.</Text>
                <View style={{ marginTop: 12, gap: 10 }}>
                  {alwaysCards(p, names).map((c) => (
                    <ConstraintCard key={c.key} card={c} actions={canEdit ? cardActions(c, open) : []} />
                  ))}
                </View>
              </>
            ) : null}

            {cleared.length > 0 ? (
              <>
                <Pressable
                  onPress={() => setShowCleared((v) => !v)}
                  accessibilityRole="button"
                  accessibilityLabel={`Cleared (${cleared.length})`}
                  accessibilityState={{ expanded: showCleared }}
                  style={{ minHeight: 48 }}
                  className="flex-row items-center justify-between">
                  <Text style={{ ...font('text', 600), fontSize: 15, color: color('inkMuted') }}>Cleared ({cleared.length})</Text>
                  <Text style={{ ...font('text', 700), fontSize: 15, color: color('ink') }}>{showCleared ? 'Hide' : 'Show'}</Text>
                </Pressable>
                {showCleared ? (
                  <View style={{ gap: 10 }}>
                    {cleared.map((c) => (
                      <ConstraintCard key={c.key} card={c} />
                    ))}
                  </View>
                ) : null}
              </>
            ) : null}

            <Text accessibilityRole="header" style={{ ...section, marginTop: 28 }}>
              Profile
            </Text>
            <Text style={{ ...muted, marginTop: 4 }}>Every change is kept, so the coach knows what was true in any week.</Text>

            {rows.map((r, i) => {
              // A short value sits on the label's line; a long one under it, left-aligned.
              const stacked = r.value.length > SHORT_VALUE || r.value.includes('\n');
              const editable = r.editable && canEdit;
              const body = (
                <>
                  <View
                    style={{ gap: stacked ? 4 : 12 }}
                    className={stacked ? 'flex-1 justify-center' : 'flex-1 flex-row items-center justify-between'}>
                    <Text style={{ ...font('text', 400), fontSize: 15, color: color('inkMuted') }}>{r.label}</Text>
                    <Text
                      style={{
                        ...font('text', 600),
                        fontSize: 16,
                        lineHeight: 22,
                        color: color(r.value ? 'ink' : 'inkMuted'),
                      }}>
                      {r.value || 'Not set'}
                    </Text>
                  </View>
                  {editable ? (
                    <Text importantForAccessibility="no" style={{ ...font('text', 400), fontSize: 22, color: color('inkFaint') }}>
                      ›
                    </Text>
                  ) : null}
                </>
              );
              const style = { ...row, marginTop: i === 0 ? 8 : 0, paddingVertical: 12 };
              return editable ? (
                <Pressable
                  key={r.key}
                  onPress={() =>
                    open(
                      SCHEDULE_FIELDS.includes(r.key)
                        ? { kind: 'schedule' }
                        : { kind: 'row', row: r.key as Extract<Edit, { kind: 'row' }>['row'] },
                    )
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Edit ${r.label}`}
                  style={style}
                  className="flex-row items-center">
                  {body}
                </Pressable>
              ) : (
                <View key={r.key} style={style} className="flex-row items-center">
                  {body}
                </View>
              );
            })}
          </>
        ) : null}
      </ScrollView>

      {/* Keyed by the edit: a sheet's fields start from the entry once, so another entry needs a new sheet. */}
      {edit && stored.data ? (
        <YouSheet
          key={JSON.stringify(edit)}
          edit={edit}
          profile={stored.data}
          names={names}
          week={week}
          saving={save.isPending}
          error={save.error}
          onSave={run}
          onClose={() => setEdit(null)}
        />
      ) : null}
    </SafeAreaView>
  );
}

/** A profile value longer than this goes under its label. */
const SHORT_VALUE = 28;

/** A line longer than this is clamped until the card is opened. */
const LONG = 140;

type CardAction = { label: string; onPress: () => void };

/** The buttons a card carries: what can be done to the entry it stands for. */
function cardActions(card: Card, open: (e: Edit) => void): CardAction[] {
  const t = card.target;
  if (!t) return [];
  if (t.kind === 'issue')
    return [
      { label: 'Edit', onPress: () => open({ kind: 'issue', id: t.id }) },
      { label: 'It’s cleared', onPress: () => open({ kind: 'cleared', id: t.id }) },
    ];
  if (t.kind === 'hold') return [{ label: 'Edit', onPress: () => open({ kind: 'hold', id: t.id }) }];
  return [{ label: 'Allow it again', onPress: () => open({ kind: 'allow', patternId: t.id }) }];
}

/** A secondary button: 44 tall, ringed in `rule`. */
function CardButton({ label, accessibilityLabel, onPress }: { label: string; accessibilityLabel?: string; onPress: () => void }) {
  const { tokens, color, font } = useLook();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={{ height: 44, paddingHorizontal: 14, borderRadius: tokens.rBtn, boxShadow: `inset 0 0 0 1.5px ${color('rule')}` }}
      className="items-center justify-center">
      <Text style={{ ...font('text', 600), fontSize: 15, color: color('ink') }}>{label}</Text>
    </Pressable>
  );
}

/** A button across half the page: 52 tall, on the look's field colour. */
function WideButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { tokens, color, font } = useLook();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={{
        height: 52,
        borderRadius: tokens.rBtn,
        backgroundColor: color(tokens.fieldBg),
        boxShadow: tokens.chipBd ? `inset 0 0 0 1px ${color('rule')}` : undefined,
      }}
      className="flex-1 items-center justify-center">
      <Text style={{ ...font('text', 600), fontSize: 15, color: color('ink') }}>{label}</Text>
    </Pressable>
  );
}

function ConstraintCard({ card, actions = [] }: { card: Card; actions?: CardAction[] }) {
  const { tokens, color, font } = useLook();
  const [open, setOpen] = useState(false);
  const long = card.lines.some((l) => l.text.length > LONG);
  const body = { ...font('text', 400), fontSize: 15, lineHeight: 22, color: color('ink') };

  return (
    <View
      style={{
        paddingVertical: 14,
        paddingHorizontal: 16,
        gap: 6,
        borderRadius: tokens.rL,
        backgroundColor: color(tokens.planBg),
        boxShadow: tokens.chipBd ? `inset 0 0 0 1px ${color('rule')}` : undefined,
      }}>
      <View className="flex-row justify-between" style={{ gap: 12 }}>
        <Text style={{ ...font('text', 700), fontSize: 13, color: color('inkMuted') }}>{card.kind}</Text>
        {card.date ? <Text style={{ ...font('text', 400), fontSize: 13, color: color('inkMuted') }}>{card.date}</Text> : null}
      </View>
      <Text accessibilityRole="header" style={{ ...font('text', 700), fontSize: 18, lineHeight: 24, color: color('ink') }}>
        {card.title}
      </Text>
      {card.lines.map((l) => (
        <Text key={l.label} numberOfLines={open ? undefined : 3} style={body}>
          <Text style={{ color: color('inkMuted') }}>{l.label} </Text>
          {l.text}
        </Text>
      ))}
      {long ? (
        <Pressable
          onPress={() => setOpen((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={`${open ? 'Less' : 'More'} about ${card.title}`}
          style={{ height: 44 }}
          className="justify-center self-start">
          <Text style={{ ...font('text', 700), fontSize: 15, color: color('ink') }}>{open ? 'Less' : 'More'}</Text>
        </Pressable>
      ) : null}
      {actions.length > 0 ? (
        <View className="flex-row flex-wrap" style={{ gap: 8, marginTop: 4 }}>
          {actions.map((a) => (
            <CardButton key={a.label} label={a.label} accessibilityLabel={`${a.label}: ${card.title}`} onPress={a.onPress} />
          ))}
        </View>
      ) : null}
    </View>
  );
}
