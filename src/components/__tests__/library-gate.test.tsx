import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, renderHook, screen } from '@testing-library/react-native';
import React from 'react';

import { ApiError, type Client } from '@/api/client';
import { ClientProvider, queryKeys } from '@/api/query';
import type { Library } from '@/api/schema';
import { getPattern } from '@/data';
import fixture from '@/data/__fixtures__/library.json';
import { emptyServer, renderApp, teardownApp } from '@/test/app';

import { useLibraryGate } from '../library-gate';

/**
 * The gate in front of the app: nothing is drawn until the phone holds a movement
 * library, and a phone that has none and cannot get one says so.
 */

const library = fixture as Library;

const REFUSED = new ApiError(0, 'offline', 'connection refused');

/** `emptyServer`, with a library endpoint that answers as `answer` says. */
const serverWith = (answer: () => Promise<Library>) => ({ ...emptyServer, library: jest.fn(answer) }) as unknown as Client & {
  library: jest.Mock;
};

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  teardownApp();
  jest.useRealTimers();
});

/** The server stays down through every retry the query makes. */
const giveUpWaiting = () => act(async () => jest.advanceTimersByTimeAsync(10_000));

it('says the server is needed when no library is cached and it is down, and Retry opens the app once it answers', async () => {
  let up = false;
  const server = serverWith(async () => {
    if (!up) throw REFUSED;
    return library;
  });
  await renderApp(server, 'none');
  await giveUpWaiting();

  expect(screen.getByRole('header', { name: 'Can’t reach the server' })).toBeOnTheScreen();
  expect(screen.getByText(/needs the server once to load the movement list/)).toBeOnTheScreen();
  expect(screen.queryByText('No plan yet')).not.toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByRole('button', { name: 'Trying…' })).toBeDisabled();
  expect(screen.getByRole('header', { name: 'Can’t reach the server' })).toBeOnTheScreen();
  await giveUpWaiting();
  expect(screen.getByRole('button', { name: 'Try again' })).toBeEnabled();

  up = true;
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

  expect(await screen.findByText('No plan yet')).toBeOnTheScreen();
  expect(screen.queryByText('Can’t reach the server')).not.toBeOnTheScreen();
});

it("says the server doesn't know the phone when it answers 401, and Try again opens the app once it lets the phone in", async () => {
  let known = false;
  const server = serverWith(async () => {
    if (!known) throw new ApiError(401, 'unauthorized', 'missing or wrong bearer token');
    return library;
  });
  await renderApp(server, 'none');
  await giveUpWaiting();

  expect(screen.getByRole('header', { name: "This app is set up for another phone" })).toBeOnTheScreen();
  expect(screen.getByText('Anything you log here stays on this phone.')).toBeOnTheScreen();
  expect(screen.queryByText('Can’t reach the server')).not.toBeOnTheScreen();

  known = true;
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('No plan yet')).toBeOnTheScreen();
  expect(screen.queryByText("This app is set up for another phone")).not.toBeOnTheScreen();
});

it('says the server is needed at once when the phone is offline and has no library', async () => {
  onlineManager.setOnline(false);
  try {
    const server = serverWith(async () => library);
    await renderApp(server, 'none');

    expect(await screen.findByRole('header', { name: 'Can’t reach the server' })).toBeOnTheScreen();
    expect(server.library).not.toHaveBeenCalled();
  } finally {
    onlineManager.setOnline(true);
  }
});

it('shows nothing until the first read answers, then the app', async () => {
  let answer!: (lib: Library) => void;
  const server = serverWith(() => new Promise<Library>((resolve) => (answer = resolve)));
  await renderApp(server, 'none');

  expect(screen.queryByRole('header')).not.toBeOnTheScreen();
  expect(screen.queryByText('No plan yet')).not.toBeOnTheScreen();

  await act(async () => answer(library));
  expect(await screen.findByText('No plan yet')).toBeOnTheScreen();
});

it('opens the app from the cached library when the server is down', async () => {
  const server = serverWith(async () => {
    throw REFUSED;
  });
  await renderApp(server, 'stale');
  await giveUpWaiting();

  // The stale copy was asked about again, and the server did not answer.
  expect(server.library).toHaveBeenCalled();
  expect(await screen.findByText('No plan yet')).toBeOnTheScreen();
  expect(screen.queryByText('Can’t reach the server')).not.toBeOnTheScreen();
});

describe('a library that changes while the app is open', () => {
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={qc}>
      <ClientProvider value={emptyServer}>{children}</ClientProvider>
    </QueryClientProvider>
  );
  let qc: QueryClient;

  beforeEach(() => {
    qc = new QueryClient();
    qc.setQueryData(queryKeys.library, library);
  });
  afterEach(() => qc.clear());

  it('is held before anything below the gate is drawn, and again when it changes', async () => {
    const { result } = await renderHook(
      () => {
        const gate = useLibraryGate();
        // What a child drawn on this pass would see.
        return { gate, name: getPattern('lat_pulldown')?.name };
      },
      { wrapper },
    );
    expect(result.current.gate.status).toBe('ready');
    expect(result.current.name).toBe('Lat Pulldown');
    const first = result.current.gate.version;

    const renamed: Library = {
      ...library,
      movements: library.movements.map((m) => (m.id === 'lat_pulldown' ? { ...m, name: 'Wide-grip Pulldown' } : m)),
    };
    await act(async () => {
      qc.setQueryData(queryKeys.library, renamed);
      await jest.advanceTimersByTimeAsync(0);
    });

    expect(result.current.name).toBe('Wide-grip Pulldown');
    expect(result.current.gate.version).toBeGreaterThan(first);
  });
});
