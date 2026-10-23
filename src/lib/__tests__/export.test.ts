import * as Clipboard from 'expo-clipboard';
import * as Sharing from 'expo-sharing';

import { files, operations, resetFiles } from '@/lib/__fixtures__/file-system';
import { copyLogToClipboard, readTextFile, shareLog } from '@/lib/export';
import type { WorkoutLog } from '@/schema';

const log: WorkoutLog = {
  week: 7,
  loggedAt: '2026-08-02',
  bodyweightKg: 80.5,
  days: [
    {
      dayNumber: 1,
      exercises: [
        {
          patternId: 'lateral_raise',
          setsLogged: [{ weightKg: 5, reps: 15 }],
          targetSets: 3,
          targetReps: '12-15',
          targetWeightKg: 5,
          completed: false,
        },
      ],
    },
  ],
  generalNotes: 'Felt fine.',
};

const FILE = 'file:///cache/workout-log-week-7.json';
const shareAsync = jest.mocked(Sharing.shareAsync);
const isAvailable = jest.mocked(Sharing.isAvailableAsync);
let setString: jest.SpyInstance;

beforeEach(() => {
  resetFiles();
  shareAsync.mockClear();
  isAvailable.mockResolvedValue(true);
  setString = jest.spyOn(Clipboard, 'setStringAsync').mockResolvedValue(true);
});

afterEach(() => setString.mockRestore());

describe('copyLogToClipboard', () => {
  it('puts the log on the clipboard as JSON indented by two spaces', async () => {
    await copyLogToClipboard(log);

    expect(setString).toHaveBeenCalledTimes(1);
    expect(setString.mock.calls[0][0]).toBe(JSON.stringify(log, null, 2));
    expect(setString.mock.calls[0][0]).toContain('\n  "week": 7,\n');
  });

  it('puts a log on the clipboard that reads back as the same log', async () => {
    await copyLogToClipboard(log);

    expect(JSON.parse(setString.mock.calls[0][0])).toEqual(log);
  });

  it('lets a failed clipboard write reach the caller', async () => {
    setString.mockRejectedValue(new Error('no clipboard'));

    await expect(copyLogToClipboard(log)).rejects.toThrow('no clipboard');
  });
});

describe('shareLog with a share sheet', () => {
  it('writes the week\'s log to a named file in the cache and shares that file', async () => {
    let atShare: string | undefined;
    shareAsync.mockImplementation(async (uri) => {
      atShare = files.get(uri);
    });

    await shareLog(log);

    expect(shareAsync).toHaveBeenCalledTimes(1);
    expect(shareAsync).toHaveBeenCalledWith(FILE, {
      mimeType: 'application/json',
      dialogTitle: 'Week 7 log',
      UTI: 'public.json',
    });
    // The file was complete before the sheet opened.
    expect(atShare).toBe(JSON.stringify(log, null, 2));
  });

  it('names the file and the sheet after the log\'s week', async () => {
    await shareLog({ ...log, week: 12 });

    expect(shareAsync).toHaveBeenCalledWith('file:///cache/workout-log-week-12.json', expect.objectContaining({ dialogTitle: 'Week 12 log' }));
  });

  it('says it shared', async () => {
    expect(await shareLog(log)).toBe('shared');
  });

  it('replaces the file left by an earlier export instead of failing on it', async () => {
    files.set(FILE, 'last time\'s log');

    await shareLog(log);

    expect(operations).toEqual([`delete ${FILE}`, `create ${FILE}`, `write ${FILE}`]);
    expect(files.get(FILE)).toBe(JSON.stringify(log, null, 2));
  });

  it('does not delete anything when there is no earlier file', async () => {
    await shareLog(log);

    expect(operations).toEqual([`create ${FILE}`, `write ${FILE}`]);
  });

  it('does not touch the clipboard', async () => {
    await shareLog(log);

    expect(setString).not.toHaveBeenCalled();
  });

  it('lets a failed share reach the caller', async () => {
    shareAsync.mockRejectedValueOnce(new Error('sheet closed badly'));

    await expect(shareLog(log)).rejects.toThrow('sheet closed badly');
  });
});

describe('shareLog on a phone with no share sheet', () => {
  beforeEach(() => isAvailable.mockResolvedValue(false));

  it('copies the log to the clipboard instead, and says it copied', async () => {
    expect(await shareLog(log)).toBe('copied');

    expect(setString).toHaveBeenCalledTimes(1);
    expect(JSON.parse(setString.mock.calls[0][0])).toEqual(log);
  });

  it('writes no file and opens no sheet', async () => {
    await shareLog(log);

    expect(operations).toEqual([]);
    expect(files.size).toBe(0);
    expect(shareAsync).not.toHaveBeenCalled();
  });
});

describe('readTextFile', () => {
  it('returns the text of the file at the uri', async () => {
    files.set('file:///picked/log.json', '{"week": 3}');

    expect(await readTextFile('file:///picked/log.json')).toBe('{"week": 3}');
  });

  it('reads the file it was asked for, not another', async () => {
    files.set('file:///a.json', 'a');
    files.set('file:///b.json', 'b');

    expect(await readTextFile('file:///b.json')).toBe('b');
  });
});
