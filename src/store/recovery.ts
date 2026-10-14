/**
 * What the Recovery screen says, as pure functions: what broke, what is safe, and the
 * details that go into a bug report. The screen draws these and decides nothing.
 */

type NavState = { index?: number; routes: { name: string; state?: NavState }[] };

/** The part of a route the screen needs; `state` is what a navigator inside it was last in. */
export type RecoveryRoute = { name: string; params?: object; state?: NavState };

/** "Day 2" for a route whose params name a day. */
export function dayOf(route: RecoveryRoute): number | undefined {
  const day = (route.params as { day?: unknown } | undefined)?.day;
  return typeof day === 'number' ? day : undefined;
}

/** The tab on show, or Settings when You is on it: Tabs is one route, but he knows it by what it shows. */
function shownInTabs(route: RecoveryRoute): string {
  const tabs = route.state;
  const tab = tabs?.routes[tabs.index ?? 0];
  const screen = (route.params as { screen?: unknown } | undefined)?.screen;
  const name = tab?.name ?? (typeof screen === 'string' ? screen : 'Week');
  const inner = tab?.state?.routes[tab.state.index ?? 0];
  return inner?.name === 'Settings' ? 'Settings' : name;
}

/** What is on the screen that broke, as he would name it. */
export function brokenScreen(route: RecoveryRoute): string {
  const day = dayOf(route);
  switch (route.name) {
    case 'Tabs':
      return shownInTabs(route);
    case 'HistoryWeek':
      return `Week ${(route.params as { week?: number } | undefined)?.week ?? ''}`.trim();
    case 'PasteAPlan':
      return 'Paste a plan';
    case 'FirstRun':
      return 'First-time setup';
    default:
      return day != null ? `Day ${day}` : 'this screen';
  }
}

export const recoveryTitle = (route: RecoveryRoute) => `Something broke showing ${brokenScreen(route)}`;

/**
 * The first sentence: what is safe. `sets` is how many are logged in `scope` (a day's,
 * or the week's), or null when that could not be found out, which says no number: an
 * unknown is never reported as zero.
 */
export function savedSentence(sets: number | null, scope: { day?: number; week?: number }): string {
  if (sets == null) return "Your log is kept on this phone, so this shouldn't have touched it.";
  const whose = scope.day != null ? `Day ${scope.day}` : scope.week != null ? `Week ${scope.week}` : 'This week';
  if (sets === 0) {
    return `Nothing is logged ${scope.day != null ? `on ${whose}` : scope.week != null ? `in ${whose}` : 'this week'} yet, so nothing is at risk.`;
  }
  return `Nothing you logged is lost. ${whose}'s ${sets} ${sets === 1 ? 'set is' : 'sets are'} saved on this phone and will still sync.`;
}

/** Everything a bug report needs, as plain text for the clipboard. */
export function crashDetails(d: {
  error: Error;
  componentStack: string | null;
  route: RecoveryRoute;
  version: string;
}): string {
  const { error, componentStack, route, version } = d;
  let params = '';
  try {
    params = route.params ? ` ${JSON.stringify(route.params)}` : '';
  } catch {
    params = ' (params unreadable)';
  }
  return [
    `workouter ${version}`,
    `Screen: ${route.name}${params}`,
    `Error: ${error.message}`,
    error.stack ?? '(no stack)',
    `Component stack:${componentStack ?? ' (none)'}`,
  ].join('\n\n');
}
