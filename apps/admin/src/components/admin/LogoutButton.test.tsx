import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';

const mocks = vi.hoisted(() => ({
  signOut: vi.fn(),
  navigate: vi.fn(),
  auth: { currentUser: { uid: 'uid_abc123' } } as
    | { currentUser: { uid: string } | null }
    | null,
}));

vi.mock('firebase/auth', () => ({
  signOut: (...args: unknown[]) => mocks.signOut(...args),
}));

vi.mock('@/lib/firebase', () => ({
  get auth() {
    return mocks.auth;
  },
}));

vi.mock('@/lib/navigate', () => ({
  navigate: (...args: unknown[]) => mocks.navigate(...args),
}));

import { LogoutButton } from './LogoutButton';

const logoutControl = (): HTMLElement =>
  screen.getByRole('button', { name: /cerrar sesión/i });

describe('LogoutButton', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth = { currentUser: { uid: 'uid_abc123' } };
    mocks.signOut.mockResolvedValue(undefined);
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('renders the "Cerrar sesión" control', () => {
    render(<LogoutButton />);

    expect(logoutControl()).toBeInTheDocument();
  });

  it('signs out and redirects to /login', async () => {
    render(<LogoutButton />);

    fireEvent.click(logoutControl());

    await waitFor(() => {
      expect(mocks.navigate).toHaveBeenCalledWith('/login');
    });
    expect(mocks.signOut).toHaveBeenCalledWith(mocks.auth);
  });

  it('redirects to /login without signing out when auth is not configured', async () => {
    mocks.auth = null;

    render(<LogoutButton />);

    fireEvent.click(logoutControl());

    await waitFor(() => {
      expect(mocks.navigate).toHaveBeenCalledWith('/login');
    });
    expect(mocks.signOut).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('does not redirect and shows an error when signOut fails', async () => {
    mocks.signOut.mockRejectedValue(new Error('network error'));

    render(<LogoutButton />);

    fireEvent.click(logoutControl());

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        /no se pudo cerrar sesión/i,
      );
    });
    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(logoutControl()).not.toBeDisabled();
  });

  it('does not call the API', async () => {
    render(<LogoutButton />);

    fireEvent.click(logoutControl());

    await waitFor(() => {
      expect(mocks.navigate).toHaveBeenCalledWith('/login');
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
