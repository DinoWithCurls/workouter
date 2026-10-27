import { createNativeBottomTabNavigator } from '@bottom-tabs/react-navigation';
import type { NavigatorScreenParams } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { ScreenBoundary } from '@/components/screen-boundary';
import FirstRunScreen from '@/screens/first-run';
import HistoryScreen from '@/screens/history';
import HistoryWeekScreen, { type HistoryWeekParams } from '@/screens/history-week';
import ImportScreen from '@/screens/import';
import LoggingScreen, { type LoggingParams } from '@/screens/logging';
import OffPlanScreen, { type OffPlanParams } from '@/screens/off-plan';
import PlanningScreen, { type PlanningParams } from '@/screens/planning';
import ReviewScreen, { type ReviewParams } from '@/screens/review';
import SettingsScreen from '@/screens/settings';
import WeekScreen from '@/screens/week';
import YouScreen from '@/screens/you';
import { Relaid, useLook } from '@/theme/look';
import { SlideScene } from './slide-scene';

/**
 * The app's navigation: a stack over the three tabs. Screens without the tab bar
 * (Paste a plan, First run, Logging, Off-plan, Planning, Review, a past week) sit on the
 * root stack; Settings sits inside the You tab, so the bar stays under it.
 *
 * The tabs not shown are frozen (`freezeOnBlur`): a change of light/dark, look or data
 * renders the shown tab only, and a hidden one catches up when it is shown again, so
 * light/dark from Settings no longer redraws Week. The stacks are not frozen: on the
 * New Architecture a native stack never freezes the screen just below the top one.
 *
 * The dynamic API rather than the static config: the tab bar takes its colours from
 * the look, which lives in React context, and a static config is evaluated once at
 * module scope where no context exists. Route types come from the `RootParamList`
 * declaration below instead.
 */
type YouStackParamList = {
  YouHome: undefined;
  Settings: undefined;
};

type TabParamList = {
  Week: undefined;
  History: undefined;
  You: NavigatorScreenParams<YouStackParamList>;
};

export type RootStackParamList = {
  Tabs: NavigatorScreenParams<TabParamList>;
  PasteAPlan: undefined;
  FirstRun: undefined;
  Logging: LoggingParams;
  OffPlan: OffPlanParams;
  Planning: PlanningParams;
  Review: ReviewParams;
  HistoryWeek: HistoryWeekParams;
};

declare global {
  namespace ReactNavigation {
    // Empty on purpose: declaration merging, which makes `navigation.navigate('PasteAPlan')`
    // check against the real route list without annotating `useNavigation`.
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    interface RootParamList extends RootStackParamList {}
  }
}

const Root = createNativeStackNavigator<RootStackParamList>();
const Tab = createNativeBottomTabNavigator<TabParamList>();
const YouStack = createNativeStackNavigator<YouStackParamList>();

/**
 * Tab icons: white on transparent, tinted by the native bar, which on Android needs
 * an image source rather than a component. The active icon is the same drawing with
 * one part filled.
 */
const ICONS = {
  Week: { idle: require('@/assets/tabs/week.png'), active: require('@/assets/tabs/week-active.png') },
  History: {
    idle: require('@/assets/tabs/history.png'),
    active: require('@/assets/tabs/history-active.png'),
  },
  You: { idle: require('@/assets/tabs/you.png'), active: require('@/assets/tabs/you-active.png') },
} as const;

const icon =
  (name: keyof typeof ICONS) =>
  ({ focused }: { focused: boolean }) =>
    focused ? ICONS[name].active : ICONS[name].idle;

function YouTab() {
  const { color } = useLook();
  return (
    <YouStack.Navigator
      screenLayout={({ children }) => <Relaid>{children}</Relaid>}
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color('ground') } }}>
      <YouStack.Screen name="YouHome" component={YouScreen} />
      <YouStack.Screen name="Settings" component={SettingsScreen} />
    </YouStack.Navigator>
  );
}

/**
 * Screens wrapped in their slide, built once at module scope. Not inline in
 * `component={...}`: a function identity that changes every render is a new
 * component type, which would remount the screen (losing scroll position, the
 * selected day and any open sheet) on every tab change. Each index is the screen's
 * position in the navigator and decides which side it enters from.
 */
const Scenes = {
  Week: () => (
    <SlideScene index={0}>
      <Relaid>
        <WeekScreen />
      </Relaid>
    </SlideScene>
  ),
  History: () => (
    <SlideScene index={1}>
      <Relaid>
        <HistoryScreen />
      </Relaid>
    </SlideScene>
  ),
  You: () => (
    <SlideScene index={2}>
      <YouTab />
    </SlideScene>
  ),
} as const;

function Tabs() {
  const { look, color, font } = useLook();

  return (
    <Tab.Navigator
      // No cross-fade between tabs. Android's native transition (`MaterialFadeThrough`)
      // fades the outgoing scene to alpha 0 while the incoming fades up, so mid-fade
      // both are translucent and the window background flashes through. Android honours
      // this prop despite its doc comment saying iOS only. The slide that replaces the
      // fade is rebuilt in JS (`slide-scene.tsx`).
      disablePageAnimations
      // Fills the gap the incoming screen opens as it slides; without it the gap shows
      // the window background.
      screenOptions={{ freezeOnBlur: true, sceneStyle: { backgroundColor: color('ground') } }}
      tabBarStyle={{ backgroundColor: color(look === 'day' ? 'surface' : 'ground') }}
      // Day colour puts a tonal pill behind the active icon. Floor and Ledger draw a bar
      // above it, which the native bar can't, so they show only the filled icon.
      activeIndicatorColor={look === 'day' ? color('surfaceStrong') : 'transparent'}
      tabBarActiveTintColor={color('ink')}
      tabBarInactiveTintColor={color('inkMuted')}
      // 500 here; the active tab's label is 700, set in the native bar
      // (patches/react-native-bottom-tabs+1.4.0.patch).
      tabLabelStyle={{ ...font('text', 500), fontSize: 13 }}>
      <Tab.Screen
        name="Week"
        component={Scenes.Week}
        options={{ tabBarLabel: 'Week', tabBarIcon: icon('Week') }}
      />
      <Tab.Screen
        name="History"
        component={Scenes.History}
        options={{ tabBarLabel: 'History', tabBarIcon: icon('History') }}
      />
      <Tab.Screen
        name="You"
        component={Scenes.You}
        options={{ tabBarLabel: 'You', tabBarIcon: icon('You') }}
      />
    </Tab.Navigator>
  );
}

export function Navigation() {
  const { color } = useLook();
  return (
    <Root.Navigator
      // A screen that throws is replaced by Recovery, Tabs and its bar included. Every
      // screen but Tabs, which holds navigators, is laid out again on a look change;
      // Tabs' screens are wrapped where built.
      screenLayout={({ route, children }) => (
        <ScreenBoundary route={route}>{route.name === 'Tabs' ? children : <Relaid>{children}</Relaid>}</ScreenBoundary>
      )}
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color('ground') } }}>
      <Root.Screen name="Tabs" component={Tabs} />
      <Root.Screen name="PasteAPlan" component={ImportScreen} />
      <Root.Screen name="FirstRun" component={FirstRunScreen} />
      <Root.Screen name="Logging" component={LoggingScreen} />
      <Root.Screen name="OffPlan" component={OffPlanScreen} />
      <Root.Screen name="Planning" component={PlanningScreen} />
      <Root.Screen name="Review" component={ReviewScreen} />
      <Root.Screen name="HistoryWeek" component={HistoryWeekScreen} />
    </Root.Navigator>
  );
}
