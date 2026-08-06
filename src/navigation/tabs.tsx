import { createNativeBottomTabNavigator } from '@bottom-tabs/react-navigation';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

import HistoryScreen from '@/screens/history';
import ImportScreen from '@/screens/import';
import ThisWeekScreen from '@/screens/this-week';
import { useColourway } from '@/theme/colourway';
import { paletteColor } from '@/theme/palettes';
import { SlideScene } from './slide-scene';

/**
 * The three tabs, and the app's only navigation.
 *
 * **Why the dynamic API and not the static one.** React Navigation 7's static
 * config (`createNativeBottomTabNavigator({ screens: … })`) infers route types for
 * free, which is the nicer half of the trade. It cannot be used here: the tab bar
 * takes its colours from the colourway, that lives in React context, and a static
 * config is evaluated once at module scope where no context exists. Types are
 * recovered instead by declaring `RootParamList` below, which is the same safety
 * by a different route.
 */
export type RootTabParamList = {
  ThisWeek: undefined;
  History: undefined;
  Import: undefined;
};

declare global {
  namespace ReactNavigation {
    // Empty on purpose: this is declaration merging, not a type of its own. It is
    // what makes `navigation.navigate('Import')` check against the real route list
    // everywhere in the app, without each caller annotating `useNavigation`.
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    interface RootParamList extends RootTabParamList {}
  }
}

const Tab = createNativeBottomTabNavigator<RootTabParamList>();

/**
 * Tab icons, rasterised once at module scope.
 *
 * `expo-router`'s `NativeTabs` took Material symbol *names* and let the platform
 * draw them. `react-native-bottom-tabs` cannot: on Android `tabBarIcon` is resolved
 * through `Image.resolveAssetSource`, so the native bar needs an image source, not
 * a component and not a name. `getImageSourceSync` rasterises a glyph out of the
 * bundled icon font to exactly that.
 *
 * Module scope, not per render: the call is synchronous and blocking, and the
 * result is stable for the life of the app. Doing it in `options` would re-rasterise
 * on every navigation.
 *
 * 24 is the platform tab-icon size. The bar tints these itself, which is why they
 * are drawn once rather than once per colourway.
 */
const ICON_SIZE = 24;
const ICONS = {
  ThisWeek: MaterialIcons.getImageSourceSync('fitness-center', ICON_SIZE),
  History: MaterialIcons.getImageSourceSync('history', ICON_SIZE),
  Import: MaterialIcons.getImageSourceSync('input', ICON_SIZE),
} as const;

/**
 * Screens wrapped in their slide, built once at module scope.
 *
 * Not inline in `component={...}`: a function identity that changes every render is
 * a different component type to React, which would unmount and remount the whole
 * screen — losing scroll position, the selected day, and any open sheet — on every
 * tab change. The index each one is given is its position in the navigator below,
 * and that is what decides which side it enters from.
 */
const Scenes = {
  ThisWeek: () => (
    <SlideScene index={0}>
      <ThisWeekScreen />
    </SlideScene>
  ),
  History: () => (
    <SlideScene index={1}>
      <HistoryScreen />
    </SlideScene>
  ),
  Import: () => (
    <SlideScene index={2}>
      <ImportScreen />
    </SlideScene>
  ),
} as const;

export function Tabs() {
  const { colourway, scheme } = useColourway();

  // The bar is a native view: it takes colour *values*, not class names. Same
  // legitimate palette read `_layout.tsx` did before the swap.
  const colour = (slot: Parameters<typeof paletteColor>[2]) =>
    paletteColor(colourway, scheme, slot);

  return (
    <Tab.Navigator
      // No cross-fade between tabs, which is what the white flash was.
      //
      // Android's `setSelectedIndex` wraps the visibility swap in a
      // `MaterialFadeThrough` (`RCTTabView.kt`): the outgoing scene animates to
      // alpha 0 while the incoming comes up from alpha 0, so mid-fade *both* are
      // translucent and the window background shows through. No background on the
      // scene can fix that — the scene itself is the thing being faded.
      //
      // The prop's doc comment says iOS only. It is not: Android reads it in
      // `setSelectedIndex` and skips the transition entirely. The slide that
      // replaces it is rebuilt in JS — see `slide-scene.tsx`.
      disablePageAnimations
      // Load-bearing, and only for the slide: it fills the gap the incoming screen
      // opens as it travels. Without it that gap shows the window background and the
      // white flash is back. This could not have fixed the original fade — a
      // background cannot survive the view it is on being animated to alpha 0.
      screenOptions={{ sceneStyle: { backgroundColor: colour('ground') } }}
      tabBarStyle={{ backgroundColor: colour('surface') }}
      activeIndicatorColor={colour('state')}
      tabBarActiveTintColor={colour('ink')}
      tabBarInactiveTintColor={colour('mark')}>
      <Tab.Screen
        name="ThisWeek"
        component={Scenes.ThisWeek}
        options={{ tabBarLabel: 'This Week', tabBarIcon: () => ICONS.ThisWeek }}
      />
      <Tab.Screen
        name="History"
        component={Scenes.History}
        options={{ tabBarLabel: 'History', tabBarIcon: () => ICONS.History }}
      />
      <Tab.Screen
        name="Import"
        component={Scenes.Import}
        options={{ tabBarLabel: 'Import', tabBarIcon: () => ICONS.Import }}
      />
    </Tab.Navigator>
  );
}
