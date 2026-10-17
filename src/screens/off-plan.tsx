import { StackActions, useNavigation, type StaticScreenProps } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { memo, useEffect, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMovements, useWeeks } from '@/api/query';
import { Diagram } from '@/components/diagrams';
import { hitSlopTo } from '@/components/ui/hit-slop';
import { PageHeader } from '@/components/ui/page-header';
import { getPattern } from '@/data';
import type { RootStackParamList } from '@/navigation/tabs';
import type { Plan, PlanDay } from '@/schema';
import { offPlanOf, type WeekDraft } from '@/store/log';
import { dayTint } from '@/store/logging';
import {
  entryFor,
  filterOptions,
  footnote,
  muscleChips,
  offPlanOptions,
  offPlanSub,
  offPlanTitle,
  type OffPlanOption,
  type OffPlanSource,
} from '@/store/off-plan';
import { useStore, useStoreActions } from '@/store/store';
import { newestPlanned } from '@/sync/server-sync';
import { sepLineStyle } from '@/theme/looks';
import { TintScope, useLook } from '@/theme/look';

/** `insteadOf` is the planned exercise being swapped out; without it, something is added. */
export type OffPlanParams = { day: number; insteadOf?: number };

/**
 * Off-plan: add an exercise the plan didn't ask for, or swap a planned one out ("did
 * this instead of …"). One screen, two ways in. Picking a movement opens Logging on
 * it. The rules for what it lists and says live in `src/store/off-plan.ts`.
 */
export default function OffPlanScreen({ route }: StaticScreenProps<OffPlanParams>) {
  const { day: dayNumber, insteadOf } = route.params;
  const { plan, draft } = useStore();
  const day = plan?.days.find((d) => d.dayNumber === dayNumber) ?? null;
  if (!plan || !draft || !day) return null;
  return (
    // Day colour draws this page in the day's colours.
    <TintScope tint={dayTint(day)}>
      <OffPlan plan={plan} draft={draft} day={day} insteadOf={insteadOf} />
    </TintScope>
  );
}

/**
 * The server's list when this week came from it, else the movement library. Null
 * while the server's is on its way.
 */
function useSource(plan: Plan, dayNumber: number): OffPlanSource | null {
  const fromServer = newestPlanned(useWeeks().data) === plan.week;
  const movements = useMovements(plan.week, dayNumber, fromServer);
  if (!fromServer || movements.isError) return { kind: 'library' };
  return movements.data ? { kind: 'server', movements: movements.data } : null;
}

function OffPlan({ plan, draft, day, insteadOf }: { plan: Plan; draft: WeekDraft; day: PlanDay; insteadOf?: number }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { tokens, color, font } = useLook();
  const { top, bottom } = useSafeAreaInsets();
  const { addOffPlan } = useStoreActions();
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState('All');

  // The diagrams wait for the page to finish sliding in: drawing them during the slide
  // dropped frames. The rows, and everything on them that can be tapped, don't wait.
  const [slid, setSlid] = useState(false);
  useEffect(() => navigation.addListener('transitionEnd', () => setSlid(true)), [navigation]);

  const tint = dayTint(day);
  const source = useSource(plan, day.dayNumber);
  const swapped = insteadOf != null ? day.exercises[insteadOf] : undefined;
  const swappedName = swapped ? (getPattern(swapped.patternId)?.name ?? swapped.patternId) : undefined;
  const options = source ? offPlanOptions(source, tint, plan, draft, swapped?.patternId) : [];
  const chips = muscleChips(options);
  const shown = filterOptions(options, query, chips.includes(muscle) ? muscle : 'All');

  const pick = (option: OffPlanOption) => {
    // It goes on the end of the day: the plan's exercises, then the off-plan ones.
    const exerciseIndex = day.exercises.length + offPlanOf(draft, day.dayNumber).length;
    addOffPlan(day.dayNumber, entryFor(option, insteadOf));
    const params = { day: day.dayNumber, exerciseIndex };
    // A swap goes back to the Logging it came from, now on the replacement, so back
    // from there is Week. An add takes this page's place.
    navigation.dispatch(swapped ? StackActions.popTo('Logging', params) : StackActions.replace('Logging', params));
  };

  const field = {
    borderRadius: tokens.rBtn,
    backgroundColor: color(tokens.fieldBg),
    boxShadow: tokens.chipBd ? `inset 0 0 0 1px ${color('rule')}` : undefined,
  };

  return (
    <View style={{ paddingTop: top }} className="flex-1 bg-ground">
      <PageHeader back="Back" label="Back" onBack={() => navigation.goBack()} />

      <View style={{ paddingHorizontal: 16, gap: 6 }}>
        <Text
          accessibilityRole="header"
          style={{ ...font('text', tokens.titleFw, tokens.headW), fontSize: 28, lineHeight: 31, color: color('ink') }}>
          {offPlanTitle(day.dayNumber, swappedName)}
        </Text>
        <Text style={{ ...font('text', 400), fontSize: 15, lineHeight: 22, color: color('inkMuted') }}>
          {offPlanSub(swappedName)}
        </Text>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search movements"
          placeholderTextColor={color('inkFaint')}
          accessibilityLabel="Search movements"
          autoCorrect={false}
          style={{ ...field, ...font('text', 400), marginTop: 8, height: 52, paddingHorizontal: 16, fontSize: 16, color: color('ink') }}
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingTop: 6, paddingBottom: 4, gap: 6 }}>
          {chips.map((c) => {
            const on = c === muscle || (c === 'All' && !chips.includes(muscle));
            return (
              <Pressable
                key={c}
                onPress={() => setMuscle(c)}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                hitSlop={{ top: hitSlopTo(40), bottom: hitSlopTo(40) }}
                style={{
                  height: 40,
                  paddingHorizontal: 14,
                  borderRadius: tokens.rBtn,
                  backgroundColor: color(on ? tokens.onBg : tokens.offBg),
                  boxShadow: !on && tokens.chipBd ? `inset 0 0 0 1px ${color('rule')}` : undefined,
                }}
                className="justify-center">
                <Text style={{ ...font('text', 600), fontSize: 14, color: color(on ? tokens.onFg : 'ink') }}>{c}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Virtualised, and drawing only what is on screen: a day offers 30-odd movements,
          and drawing them all held the page back for over a third of a second before it
          could slide in. */}
      <FlatList
        className="flex-1"
        data={source ? shown : []}
        keyExtractor={(o) => o.patternId}
        renderItem={({ item, index }) => (
          <OptionRow option={item} first={index === 0} last={index === shown.length - 1} drawn={slid} onPick={pick} />
        )}
        initialNumToRender={7}
        maxToRenderPerBatch={2}
        updateCellsBatchingPeriod={100}
        windowSize={2}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: 4, paddingHorizontal: 16, paddingBottom: 24 + bottom }}
        ListEmptyComponent={
          source == null ? (
            <Text style={{ ...font('text', 400), margin: 4, marginTop: 14, fontSize: 14, color: color('inkMuted') }}>
              Getting what the coach allows on this day…
            </Text>
          ) : (
            <View
              style={{
                borderRadius: tokens.rL,
                paddingVertical: tokens.listPad[0],
                paddingHorizontal: tokens.listPad[1],
                backgroundColor: color(tokens.listBg),
              }}>
              <Text style={{ ...font('text', 400), paddingVertical: 14, fontSize: 15, color: color('inkMuted') }}>
                {query.trim() ? `Nothing here matches “${query.trim()}”.` : 'Nothing to add on this day.'}
              </Text>
            </View>
          )
        }
        ListFooterComponent={
          source ? (
            <Text style={{ ...font('text', 400), marginTop: 14, marginHorizontal: 4, fontSize: 14, lineHeight: 20, color: color('inkMuted') }}>
              {footnote(source, tint)}
            </Text>
          ) : null
        }
      />
    </View>
  );
}

/**
 * One movement in the list. The list draws them on one surface: the first row
 * carries its top corners and padding, the last its bottom ones.
 */
const OptionRow = memo(function OptionRow({
  option: o,
  first,
  last,
  drawn,
  onPick,
}: {
  option: OffPlanOption;
  first: boolean;
  last: boolean;
  drawn: boolean;
  onPick: (option: OffPlanOption) => void;
}) {
  const { tokens, color, font } = useLook();
  const [padV, padH] = tokens.listPad;
  return (
    <View
      style={{
        backgroundColor: color(tokens.listBg),
        paddingHorizontal: padH,
        paddingTop: first ? padV : 0,
        paddingBottom: last ? padV : 0,
        borderTopLeftRadius: first ? tokens.rL : 0,
        borderTopRightRadius: first ? tokens.rL : 0,
        borderBottomLeftRadius: last ? tokens.rL : 0,
        borderBottomRightRadius: last ? tokens.rL : 0,
      }}>
      <Pressable
        onPress={() => onPick(o)}
        accessibilityRole="button"
        accessibilityLabel={[o.name, o.muscle, o.last, o.when].filter(Boolean).join(', ')}
        style={{ gap: 12, paddingVertical: 8, ...sepLineStyle(tokens, color('rule')) }}
        className="flex-row items-center">
        <View
          style={{ width: 52, height: 52, borderRadius: tokens.r, backgroundColor: color(tokens.diagBg) }}
          className="items-center justify-center">
          {drawn ? <Diagram patternId={o.patternId} stroke={color('ink')} accent={color('diagramGear')} size={44} /> : null}
        </View>
        <View style={{ gap: 2 }} className="min-w-0 flex-1">
          <Text style={{ ...font('text', 600, tokens.headW), fontSize: 17, color: color('ink') }}>{o.name}</Text>
          <Text style={{ ...font('text', 400), fontSize: 14, color: color('inkMuted') }}>{o.muscle}</Text>
        </View>
        {o.last || o.when ? (
          <View style={{ gap: 2 }} className="items-end">
            {o.last ? (
              <Text numberOfLines={1} style={{ ...font('num', 700), fontSize: 18, color: color('ink') }}>
                {o.last}
              </Text>
            ) : null}
            {o.when ? <Text style={{ ...font('text', 400), fontSize: 12, color: color('inkMuted') }}>{o.when}</Text> : null}
          </View>
        ) : null}
      </Pressable>
    </View>
  );
});

