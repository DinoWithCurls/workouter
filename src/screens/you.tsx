import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useProfile, useProfileView, useSaveProfile, useWeeks, type ProfileEdit } from '@/api/query';
import { isRefused, REFUSED_LINE } from '@/api/refused';
import { Button } from '@/components/ui/button';
import { ThemedText } from '@/components/ui/themed-text';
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
  type ProfileCard,
} from '@/store/you';
import { dividerStyle } from '@/theme/looks';
import { useLook } from '@/theme/look';

/**
 * You: what is shaping the training, and the profile the coach plans from. Every
 * card says what the coach does with it, so a rule that holds the loads can be seen
 * here rather than in a file, and can be changed here. The words live in
 * `src/store/you.ts`; the changes in `src/store/profile-edit.ts`.
 *
 * What is drawn comes from the server's view of the profile, where a movement id
 * inside a sentence is already its name. What is edited comes from the stored
 * profile: a sheet that started from the view would save names where ids belong.
 */
export default function YouScreen() {
  const navigation = useNavigation();
  const { tokens, color } = useLook();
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
  const muted = { size: 14, tone: 'inkMuted', style: { lineHeight: 20 } } as const;
  const section = (text: string, marginTop: number) => (
    <ThemedText accessibilityRole="header" weight={tokens.titleWeight} size={20} tone="ink" style={{ marginTop }}>
      {text}
    </ThemedText>
  );
  const sub = (text: string) => <ThemedText {...muted} style={{ ...muted.style, marginTop: 4 }}>{text}</ThemedText>;
  const row = { minHeight: 52, gap: 12, ...dividerStyle(tokens, color('rule')) };

  return (
    <SafeAreaView className="flex-1 bg-ground" edges={['top']}>
      <ScrollView contentContainerStyle={{ paddingTop: 8, paddingHorizontal: 16, paddingBottom: 24 }}>
        <View
          style={{ minHeight: 52, borderBottomWidth: tokens.titleRule, borderBottomColor: color('ink') }}
          className="flex-row items-center justify-between">
          <ThemedText
            accessibilityRole="header"
            weight={tokens.titleWeight}
            size={tokens.titleSize}
            tone="ink"
            style={{ lineHeight: tokens.titleSize }}>
            You
          </ThemedText>
          <Button
            label="Settings"
            tone="inkMuted"
            onPress={() => navigation.navigate('Tabs', { screen: 'You', params: { screen: 'Settings' } })}
          />
        </View>

        {!p && stored.isError ? (
          <View style={{ marginTop: 16, gap: 8 }}>
            <ThemedText {...muted}>
              {isRefused(stored.error) ? REFUSED_LINE : 'Can’t reach the server, and this phone hasn’t read your profile yet.'}
            </ThemedText>
            <Button label="Try again" onPress={() => void Promise.all([stored.refetch(), view.refetch()])} className="self-start" />
          </View>
        ) : null}

        {p ? (
          <>
            {section('Right now', 18)}
            {sub('The coach reads everything here before every plan.')}

            <View style={{ marginTop: 12, gap: 10 }}>
              {rightNowCards(p, names).map((c) => (
                <ConstraintCard key={c.key} card={c} actions={canEdit ? cardActions(c, open) : []} />
              ))}
            </View>

            <View style={{ ...row, paddingVertical: 8 }} className="mt-2 flex-row items-center justify-between">
              <View className="flex-1">
                <ThemedText weight={600} size={16} tone="ink">{awayText(p, today)}</ThemedText>
                {away?.note ? <ThemedText {...muted}>{away.note}</ThemedText> : null}
              </View>
              {canEdit ? (
                <View className="flex-row" style={{ gap: 8 }}>
                  <Button variant="outline" kind="inCard" label={away ? 'Change' : 'Add time away'} onPress={() => open({ kind: 'away' })} />
                  {away ? <Button variant="outline" kind="inCard" label="Clear" onPress={() => open({ kind: 'clearAway' })} /> : null}
                </View>
              ) : null}
            </View>

            {canEdit ? (
              <View className="flex-row" style={{ gap: 8, marginTop: 8 }}>
                <Button variant="field" label="Something hurts" onPress={() => open({ kind: 'newIssue' })} className="flex-1" />
                <Button variant="field" label="Add a hold" onPress={() => open({ kind: 'newHold' })} className="flex-1" />
              </View>
            ) : null}

            {alwaysCards(p, names).length > 0 ? (
              <>
                {section('Always', 28)}
                {sub('Stays this way until you change it.')}
                <View style={{ marginTop: 12, gap: 10 }}>
                  {alwaysCards(p, names).map((c) => (
                    <ConstraintCard key={c.key} card={c} actions={canEdit ? cardActions(c, open) : []} />
                  ))}
                </View>
              </>
            ) : null}

            {cleared.length > 0 ? (
              <>
                <Button
                  onPress={() => setShowCleared((v) => !v)}
                  accessibilityLabel={`Cleared (${cleared.length})`}
                  accessibilityState={{ expanded: showCleared }}
                  style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <ThemedText weight={600} size={15} tone="inkMuted">Cleared ({cleared.length})</ThemedText>
                  <ThemedText weight={700} size={15} tone="ink">{showCleared ? 'Hide' : 'Show'}</ThemedText>
                </Button>
                {showCleared ? (
                  <View style={{ gap: 10 }}>
                    {cleared.map((c) => (
                      <ConstraintCard key={c.key} card={c} />
                    ))}
                  </View>
                ) : null}
              </>
            ) : null}

            {section('Profile', 28)}
            {sub('Every change is kept, so the coach knows what was true in any week.')}

            {rows.map((r, i) => {
              // A short value sits on the label's line; a long one under it, left-aligned.
              const stacked = r.value.length > SHORT_VALUE || r.value.includes('\n');
              const editable = r.editable && canEdit;
              const body = (
                <>
                  <View
                    style={{ gap: stacked ? 4 : 12 }}
                    className={stacked ? 'flex-1 justify-center' : 'flex-1 flex-row items-center justify-between'}>
                    <ThemedText size={15} tone="inkMuted">{r.label}</ThemedText>
                    <ThemedText weight={600} size={16} tone={r.value ? 'ink' : 'inkMuted'} style={{ lineHeight: 22 }}>
                      {r.value || 'Not set'}
                    </ThemedText>
                  </View>
                  {editable ? (
                    <ThemedText importantForAccessibility="no" size={22} tone="inkFaint">
                      ›
                    </ThemedText>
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
function cardActions(card: ProfileCard, open: (e: Edit) => void): CardAction[] {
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

function ConstraintCard({ card, actions = [] }: { card: ProfileCard; actions?: CardAction[] }) {
  const { tokens, color } = useLook();
  const [open, setOpen] = useState(false);
  const long = card.lines.some((l) => l.text.length > LONG);

  return (
    <View
      style={{
        paddingVertical: 14,
        paddingHorizontal: 16,
        gap: 6,
        borderRadius: tokens.radiusLarge,
        backgroundColor: color(tokens.planBg),
        boxShadow: tokens.chipOutline ? `inset 0 0 0 1px ${color('rule')}` : undefined,
      }}>
      <View className="flex-row justify-between" style={{ gap: 12 }}>
        <ThemedText weight={700} size={13} tone="inkMuted">{card.kind}</ThemedText>
        {card.date ? <ThemedText size={13} tone="inkMuted">{card.date}</ThemedText> : null}
      </View>
      <ThemedText accessibilityRole="header" weight={700} size={18} tone="ink" style={{ lineHeight: 24 }}>
        {card.title}
      </ThemedText>
      {card.lines.map((l) => (
        <ThemedText key={l.label} numberOfLines={open ? undefined : 3} size={15} tone="ink" style={{ lineHeight: 22 }}>
          <ThemedText tone="inkMuted">{l.label} </ThemedText>
          {l.text}
        </ThemedText>
      ))}
      {long ? (
        <Button
          label={open ? 'Less' : 'More'}
          onPress={() => setOpen((v) => !v)}
          accessibilityLabel={`${open ? 'Less' : 'More'} about ${card.title}`}
          className="self-start"
        />
      ) : null}
      {actions.length > 0 ? (
        <View className="flex-row flex-wrap" style={{ gap: 8, marginTop: 4 }}>
          {actions.map((a) => (
            <Button
              key={a.label}
              variant="outline"
              kind="inCard"
              label={a.label}
              accessibilityLabel={`${a.label}: ${card.title}`}
              onPress={a.onPress}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}
