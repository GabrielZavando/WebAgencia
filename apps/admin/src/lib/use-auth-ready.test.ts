import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  auth: { currentUser: null } as { currentUser: { uid: string } | null } | null,
  onAuthStateChanged: vi.fn(),
  unsubscribe: vi.fn(),
}));

vi.mock('firebase/auth', () => ({
  onAuthStateChanged: (...args: unknown[]) => mocks.onAuthStateChanged(...args),
}));

vi.mock('./firebase', () => ({
  get auth() {
    return mocks.auth;
  },
}));

import { useAuthReady } from './use-auth-ready';

type AuthCallback = (user: { uid: string } | null) => void;

let authCallback: AuthCallback | null = null;

/** Emite una restauración de sesión de Firebase. */
const emit = (user: { uid: string } | null): void => {
  act(() => {
    authCallback?.(user);
  });
};

describe('useAuthReady', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authCallback = null;
    mocks.auth = { currentUser: null };
    mocks.onAuthStateChanged.mockImplementation(
      (_auth: unknown, callback: AuthCallback) => {
        authCallback = callback;
        return mocks.unsubscribe;
      },
    );
  });

  it('returns false before the first emission', () => {
    const { result } = renderHook(() => useAuthReady());

    expect(result.current).toBe(false);
  });

  it('subscribes to the firebase auth instance', () => {
    renderHook(() => useAuthReady());

    expect(mocks.onAuthStateChanged).toHaveBeenCalledWith(
      mocks.auth,
      expect.any(Function),
    );
  });

  it('returns true after the first emission with a session', () => {
    const { result } = renderHook(() => useAuthReady());

    emit({ uid: 'uid_abc123' });

    expect(result.current).toBe(true);
  });

  it('returns true after the first emission without a session', () => {
    const { result } = renderHook(() => useAuthReady());

    emit(null);

    expect(result.current).toBe(true);
  });

  it('stays ready after later emissions', () => {
    const { result } = renderHook(() => useAuthReady());

    emit({ uid: 'uid_abc123' });
    emit(null);

    expect(result.current).toBe(true);
  });

  it('returns true immediately when firebase auth is not configured', () => {
    mocks.auth = null;

    const { result } = renderHook(() => useAuthReady());

    expect(result.current).toBe(true);
    expect(mocks.onAuthStateChanged).not.toHaveBeenCalled();
  });

  it('unsubscribes on unmount', () => {
    const { unmount } = renderHook(() => useAuthReady());

    unmount();

    expect(mocks.unsubscribe).toHaveBeenCalled();
  });
});
