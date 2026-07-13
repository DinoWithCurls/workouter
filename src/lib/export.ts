import * as Clipboard from 'expo-clipboard';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { WorkoutLog } from '@/schema';

export function serializeLog(log: WorkoutLog): string {
  return JSON.stringify(log, null, 2);
}

export async function copyLogToClipboard(log: WorkoutLog): Promise<void> {
  await Clipboard.setStringAsync(serializeLog(log));
}

/**
 * Writes the log to a real file and opens the share sheet, so it can go to
 * wherever you talk to Claude. Falls back to the clipboard on platforms with no
 * share sheet available.
 */
export async function shareLog(log: WorkoutLog): Promise<'shared' | 'copied'> {
  if (!(await Sharing.isAvailableAsync())) {
    await copyLogToClipboard(log);
    return 'copied';
  }

  const file = new File(Paths.cache, `workout-log-week-${log.week}.json`);
  if (file.exists) file.delete();
  file.create();
  file.write(serializeLog(log));

  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    dialogTitle: `Week ${log.week} log`,
    UTI: 'public.json',
  });

  return 'shared';
}

/**
 * Reads a picked file. Uses the current expo-file-system class API — the legacy
 * `readAsStringAsync` shown in the document-picker docs is deprecated.
 */
export async function readTextFile(uri: string): Promise<string> {
  return await new File(uri).text();
}
