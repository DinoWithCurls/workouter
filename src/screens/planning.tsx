import { useNavigation, type StaticScreenProps } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ScrollView, View } from 'react-native';
import Animated, { Easing, useReducedMotion, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { PulseDot } from '@/components/ui/pulse-dot';
import { ThemedText } from '@/components/ui/themed-text';
import type { RootStackParamList } from '@/navigation/tabs';
import { jobStart, timeline, type TimelineItem } from '@/store/planning';
import { useStore } from '@/store/store';
import { useDayInfo, useJobOutcome, useStartPlanning } from '@/sync/planning';
import { TintScope, useLook } from '@/theme/look';

export type PlanningParams = { week: number; day: number };

const EASE = Easing.out(Easing.ease);

/** A step rises into place as it arrives. */
const rise = () => {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ translateY: 8 }] },
    animations: {
      opacity: withTiming(1, { duration: 260, easing: EASE }),
      transform: [{ translateY: withTiming(0, { duration: 260, easing: EASE }) }],
    },
  };
};

/**
 * Planning: what the coach is doing for a day, step by step, as the server writes
 * them. The user can leave at any time; the job runs on and Week says when it is ready.
 * What each part says lives in `src/store/planning.ts`.
 */
export default function PlanningScreen({ route }: StaticScreenProps<PlanningParams>) {
  const { week, day } = route.params;
  const { status } = useJobOutcome(week, day);
  const { tint } = useDayInfo(week, day, status);
  return (
    // The page is drawn in the day's ink.
    <TintScope tint={tint}>
      <Planning week={week} day={day} />
    </TintScope>
  );
}

function Planning({ week, day }: { week: number; day: number }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { tokens } = useLook();
  const { top, bottom } = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const { plan } = useStore();
  const { entry, status, outcome } = useJobOutcome(week, day);
  const info = useDayInfo(week, day, status);
  const starter = useStartPlanning();

  const items = timeline(outcome, jobStart(status));
  const sub = !entry
    ? 'Not planned yet.'
    : outcome.kind === 'running'
      ? `Step ${Math.max(1, outcome.steps.length)}. Usually a few minutes.`
      : outcome.kind === 'ready'
        ? 'Planned. Look it over before you train.'
        : 'Planning stopped.';

  const aside = (text: string) => (
    <ThemedText size={14} tone="inkMuted" style={{ paddingBottom: 4 }} className="text-center">
      {text}
    </ThemedText>
  );

  return (
    <View style={{ paddingTop: top }} className="flex-1 bg-ground">
      <PageHeader back={`Week ${plan?.week ?? week}`} onBack={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}>
        <ThemedText
          accessibilityRole="header"
          weight={tokens.titleWeight}
          size={28}
          tone={tokens.dayColor}
          style={{ lineHeight: 31 }}>
          {`Planning ${info.title}`}
        </ThemedText>
        <ThemedText size={16} tone="inkMuted" style={{ marginTop: 6, lineHeight: 23 }}>{sub}</ThemedText>

        <View style={{ marginTop: 22 }}>
          {items.map((item, i) => (
            <Step key={item.n} item={item} last={i === items.length - 1} animate={!reduceMotion} />
          ))}
        </View>
      </ScrollView>

      <View style={{ paddingTop: 10, paddingHorizontal: 16, paddingBottom: 14 + bottom, gap: 6 }}>
        {!entry ? (
          <Button variant="primary" label="Plan this day" kind="main" onPress={() => starter.run(week, day)} />
        ) : outcome.kind === 'running' ? (
          <>
            {aside("You can leave. Week shows when it's ready.")}
            <Button variant="outline" kind="back" label="Leave it running" onPress={() => navigation.goBack()} />
          </>
        ) : outcome.kind === 'ready' ? (
          <Button variant="primary" label={`Look over Day ${day}`} kind="main" onPress={() => navigation.replace('Review', { week, day })} />
        ) : (
          <>
            {/* The reason, unless the timeline's last step already says it. */}
            {outcome.steps.some((s) => s.text.includes(outcome.text)) ? null : aside(outcome.text)}
            <Button variant="primary" label="Try again" kind="main" onPress={() => starter.run(week, day)} />
          </>
        )}
      </View>
      {starter.dialog}
    </View>
  );
}

/** One step of the timeline: its dot and the line down to the next, the time, the words. */
function Step({ item, last, animate }: { item: TimelineItem; last: boolean; animate: boolean }) {
  const { tokens, color } = useLook();
  const dot = item.kind === 'done' ? color('inkMuted') : color(tokens.linkText);

  return (
    <Animated.View entering={animate ? rise : undefined} style={{ gap: 12 }} className="flex-row">
      <View style={{ width: 24 }} className="items-center">
        <View style={{ marginTop: 6 }}>
          {item.kind === 'live' ? (
            <PulseDot color={dot} />
          ) : item.kind === 'failure' ? (
            <View style={{ width: 10, height: 10, borderRadius: 5, boxShadow: `inset 0 0 0 2px ${color('changed')}` }} />
          ) : (
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: dot }} />
          )}
        </View>
        {last ? null : <View style={{ width: 2, marginVertical: 4, backgroundColor: color('rule') }} className="flex-1" />}
      </View>
      <View style={{ paddingBottom: 18, gap: 6 }} className="min-w-0 flex-1">
        {item.time ? <ThemedText num weight={600} size={13} tone="inkMuted">{item.time}</ThemedText> : null}
        <ThemedText
          weight={item.kind === 'final' ? 700 : item.kind === 'failure' ? 600 : 400}
          size={item.kind === 'final' ? 18 : 16}
          tone={item.kind === 'final' ? tokens.linkText : item.kind === 'failure' ? 'changed' : 'ink'}
          style={{ lineHeight: item.kind === 'final' ? 26 : 23 }}>
          {item.text}
        </ThemedText>
      </View>
    </Animated.View>
  );
}
