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
 * The dynamic API rather than the static config: the tab bar takes its colours from
 * the colourway, which lives in React context, and a static config is evaluated once
 * at module scope where no context exists. Route types come from the
 * `RootParamList` declaration below instead.
 */
type RootTabParamList = {
  ThisWeek: undefined;
  History: undefined;
  Import: undefined;
};

declare global {
  namespace ReactNavigation {
    // Empty on purpose: declaration merging, which makes `navigation.navigate('Import')`
    // check against the real route list without annotating `useNavigation`.
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    interface RootParamList extends RootTabParamList {}
  }
}

const Tab = createNativeBottomTabNavigator<RootTabParamList>();

/**
 * Tab icons, rasterised once at module scope. On Android `tabBarIcon` is resolved
 * through `Image.resolveAssetSource`, so the native bar needs an image source, not a
 * component or a name; `getImageSourceSync` rasterises a glyph from the bundled icon
 * font to exactly that. It is synchronous and blocking, so it runs once rather than
 * per navigation. 24 is the platform tab-icon size; the bar tints the icons itself.
 */
const ICON_SIZE = 24;
const ICONS = {
  ThisWeek: MaterialIcons.getImageSourceSync('fitness-center', ICON_SIZE),
  History: MaterialIcons.getImageSourceSync('history', ICON_SIZE),
  Import: MaterialIcons.getImageSourceSync('input', ICON_SIZE),
} as const;

/**
 * Screens wrapped in their slide, built once at module scope. Not inline in
 * `component={...}`: a function identity that changes every render is a new
 * component type, which would remount the screen (losing scroll position, the
 * selected day and any open sheet) on every tab change. Each index is the screen's
 * position in the navigator and decides which side it enters from.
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

  // The bar is a native view: it takes colour values, not class names.
  const colour = (slot: Parameters<typeof paletteColor>[2]) =>
    paletteColor(colourway, scheme, slot);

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
