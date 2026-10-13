import { useNavigation, type StaticScreenProps } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { Easing, useReducedMotion, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PageHeader } from '@/components/ui/page-header';
import { PulseDot } from '@/components/ui/pulse-dot';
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
 * them. He can leave at any time; the job runs on and Week says when it is ready.
 * What each part says lives in `src/store/planning.ts`.
 */
export default function PlanningScreen({ route }: StaticScreenProps<PlanningParams>) {
  const { week, day } = route.params;
  const { status } = useJobOutcome(week, day);
  const { tint } = useDayInfo(week, day, status);
  return (
    // Day colour draws this page in the day's colours.
    <TintScope tint={tint}>
      <Planning week={week} day={day} />
    </TintScope>
  );
}

function Planning({ week, day }: { week: number; day: number }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { tokens, color, font } = useLook();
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

  const primary = {
    height: 60,
    borderRadius: tokens.rBtn,
    backgroundColor: color('action'),
  };
  const primaryText = { ...font('text', 700), fontSize: 18, color: color('actionInk') };

  return (
    <View style={{ paddingTop: top }} className="flex-1 bg-ground">
      <PageHeader back={`Week ${plan?.week ?? week}`} onBack={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}>
        <Text
          accessibilityRole="header"
          style={{ ...font('text', tokens.titleFw, tokens.headW), fontSize: 28, lineHeight: 31, color: color(tokens.dayCol) }}>
          {`Planning ${info.title}`}
        </Text>
        <Text style={{ ...font('text', 400), marginTop: 6, fontSize: 16, lineHeight: 23, color: color('inkMuted') }}>{sub}</Text>

        <View style={{ marginTop: 22 }}>
          {items.map((item, i) => (
            <Step key={item.n} item={item} last={i === items.length - 1} animate={!reduceMotion} />
          ))}
        </View>
      </ScrollView>

      <View style={{ paddingTop: 10, paddingHorizontal: 16, paddingBottom: 14 + bottom, gap: 6 }}>
        {!entry ? (
          <Pressable onPress={() => starter.run(week, day)} accessibilityRole="button" style={primary} className="items-center justify-center">
            <Text style={primaryText}>Plan this day</Text>
          </Pressable>
        ) : outcome.kind === 'running' ? (
          <>
            <Text style={{ ...font('text', 400), fontSize: 14, color: color('inkMuted'), paddingBottom: 4 }} className="text-center">
              You can leave. Week shows when it&apos;s ready.
            </Text>
            <Pressable
              onPress={() => navigation.goBack()}
              accessibilityRole="button"
              style={{ height: 60, borderRadius: tokens.rBtn, boxShadow: `inset 0 0 0 1.5px ${color('rule')}` }}
              className="items-center justify-center">
              <Text style={{ ...font('text', 700), fontSize: 18, color: color('ink') }}>Leave it running</Text>
            </Pressable>
          </>
        ) : outcome.kind === 'ready' ? (
          <Pressable
            onPress={() => navigation.replace('Review', { week, day })}
            accessibilityRole="button"
            style={primary}
            className="items-center justify-center">
            <Text style={primaryText}>{`Look over Day ${day}`}</Text>
          </Pressable>
        ) : (
          <>
            {/* The reason, unless the timeline's last step already says it. */}
            {outcome.steps.some((s) => s.text.includes(outcome.text)) ? null : (
              <Text style={{ ...font('text', 400), fontSize: 14, color: color('inkMuted'), paddingBottom: 4 }} className="text-center">
                {outcome.text}
              </Text>
            )}
            <Pressable onPress={() => starter.run(week, day)} accessibilityRole="button" style={primary} className="items-center justify-center">
              <Text style={primaryText}>Try again</Text>
            </Pressable>
          </>
        )}
      </View>
      {starter.dialog}
    </View>
  );
}

/** One step of the timeline: its dot and the line down to the next, the time, the words. */
function Step({ item, last, animate }: { item: TimelineItem; last: boolean; animate: boolean }) {
  const { tokens, color, font } = useLook();
  const dot = item.kind === 'done' ? color('inkMuted') : color(tokens.sigText);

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
        {item.time ? <Text style={{ ...font('num', 600), fontSize: 13, color: color('inkMuted') }}>{item.time}</Text> : null}
        <Text
          style={{
            ...font('text', item.kind === 'final' ? 700 : item.kind === 'failure' ? 600 : 400),
            fontSize: item.kind === 'final' ? 18 : 16,
            lineHeight: item.kind === 'final' ? 26 : 23,
            color: color(item.kind === 'final' ? tokens.sigText : item.kind === 'failure' ? 'changed' : 'ink'),
          }}>
          {item.text}
        </Text>
      </View>
    </Animated.View>
  );
}
