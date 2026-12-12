import { describe, it, expect, vi, beforeEach } from 'vitest';

interface FirebaseUserLike {
  getIdToken: () => Promise<string>;
}

interface AuthLike {
  currentUser: FirebaseUserLike | null;
}

const mocks = vi.hoisted(() => ({
  // Mutable auth instance: each test case shapes the Firebase session.
  // The mock factory must read it through a getter so late mutations
  // are visible to the module under test.
  auth: null as AuthLike | null,
}));

vi.mock('@/lib/firebase', () => ({
  get auth() {
    return mocks.auth;
  },
}));

import { getAuthHeaders } from './auth-headers';

describe('auth-headers', () => {
  beforeEach(() => {
    mocks.auth = null;
  });

  describe('with an active session', () => {
    it('returns the Authorization Bearer header from the session token', async () => {
      const getIdToken = vi.fn().mockResolvedValue('token-abc-123');
      mocks.auth = { currentUser: { getIdToken } };

      const headers = await getAuthHeaders();

      expect(headers).toEqual({ Authorization: 'Bearer token-abc-123' });
      expect(getIdToken).toHaveBeenCalledTimes(1);
    });
  });

  describe('without a session', () => {
    it('returns an empty object when currentUser is null', async () => {
      mocks.auth = { currentUser: null };

      const headers = await getAuthHeaders();

      expect(headers).toEqual({});
    });

    it('does not request a token without a session', async () => {
      const getIdToken = vi.fn();
      mocks.auth = { currentUser: null };

      await getAuthHeaders();

      expect(getIdToken).not.toHaveBeenCalled();
    });

    it('returns an empty object when the firebase auth instance is null', async () => {
      mocks.auth = null;

      const headers = await getAuthHeaders();

      expect(headers).toEqual({});
    });
  });
});
