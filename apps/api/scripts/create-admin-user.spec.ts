import { createAdminUser } from './create-admin-user';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { initializeApp, cert, getApps } from 'firebase-admin/app';

describe('createAdminUser', () => {
  const envBackup = { ...process.env };

  const createUser = jest.fn();
  const getUserByEmail = jest.fn();
  const updateUser = jest.fn();

  const uidDocGet = jest.fn();
  const uidDocSet = jest.fn();
  const uidDocUpdate = jest.fn();
  const uidDocDelete = jest.fn();
  const emailQueryGet = jest.fn();
  const legacyRefDelete = jest.fn();
  const collectionFn = jest.fn();

  // Captured when the profile doc ref is requested: the canonical keying
  // assertion is that the requested doc ID equals the Firebase Auth uid.
  let lastProfileDocId = '';

  const fakeFirestore = {
    collection: collectionFn,
  };

  const configureUsersCollection = (): void => {
    collectionFn.mockImplementation((name: string) => {
      expect(name).toBe('users');
      return {
        doc: (id: string) => {
          lastProfileDocId = id;
          return {
            get: uidDocGet,
            set: uidDocSet,
            update: uidDocUpdate,
            delete: uidDocDelete,
          };
        },
        where: jest.fn().mockReturnValue({
          limit: jest.fn().mockReturnValue({
            get: emailQueryGet,
          }),
        }),
      };
    });
  };

  beforeEach(() => {
    jest.resetAllMocks();
    lastProfileDocId = '';
    process.env.FIREBASE_PROJECT_ID = 'test-project';
    process.env.FIREBASE_CLIENT_EMAIL = 'test@test.iam.gserviceaccount.com';
    process.env.FIREBASE_PRIVATE_KEY =
      '-----BEGIN PRIVATE KEY-----\ntest-private-key\n-----END PRIVATE KEY-----\n';

    (initializeApp as jest.Mock).mockReturnValue({ delete: jest.fn() });
    (cert as jest.Mock).mockReturnValue({});
    (getApps as jest.Mock).mockReturnValue([]);

    (getAuth as jest.Mock).mockReturnValue({ createUser, getUserByEmail, updateUser });
    createUser.mockResolvedValue({
      uid: 'test-admin-uid',
      email: 'admin@example.com',
    });

    (getFirestore as jest.Mock).mockReturnValue(fakeFirestore);

    // Default: no uid-keyed profile and no legacy profile.
    uidDocGet.mockResolvedValue({ exists: false, data: () => undefined });
    uidDocSet.mockResolvedValue(undefined);
    uidDocUpdate.mockResolvedValue(undefined);
    uidDocDelete.mockResolvedValue(undefined);
    emailQueryGet.mockResolvedValue({ empty: true, docs: [] });
    legacyRefDelete.mockResolvedValue(undefined);
    configureUsersCollection();
  });

  afterEach(() => {
    process.env = { ...envBackup };
  });

  it('initializes Firebase Admin and calls createUser with email and password', async () => {
    await createAdminUser({ email: 'admin@example.com', password: 'SecurePass123' });

    expect(initializeApp).toHaveBeenCalledTimes(1);
    expect(cert).toHaveBeenCalledWith({
      projectId: 'test-project',
      clientEmail: 'test@test.iam.gserviceaccount.com',
      privateKey: '-----BEGIN PRIVATE KEY-----\ntest-private-key\n-----END PRIVATE KEY-----\n',
    });
    expect(getAuth).toHaveBeenCalledTimes(1);
    expect(createUser).toHaveBeenCalledWith({
      email: 'admin@example.com',
      password: 'SecurePass123',
    });
  });

  it('returns the created user UID', async () => {
    const uid = await createAdminUser({ email: 'admin@example.com', password: 'SecurePass123' });
    expect(uid).toBe('test-admin-uid');
  });

  it('throws when Firebase configuration is incomplete', async () => {
    delete process.env.FIREBASE_PROJECT_ID;
    delete process.env.FIREBASE_CLIENT_EMAIL;
    delete process.env.FIREBASE_PRIVATE_KEY;

    await expect(
      createAdminUser({ email: 'admin@example.com', password: 'SecurePass123' }),
    ).rejects.toThrow(/Firebase Admin configuration is incomplete/);
  });

  describe('ensureAdminProfile keying', () => {
    it('writes users/{uid} (doc ID = auth uid) with role admin when no profile exists', async () => {
      const created = await createAdminUser({ email: 'admin@example.com', password: 'SecurePass123' });

      expect(created).toBe('test-admin-uid');
      expect(lastProfileDocId).toBe('test-admin-uid');
      expect(uidDocSet).toHaveBeenCalledTimes(1);
      const written = uidDocSet.mock.calls[0][0] as Record<string, unknown>;
      expect(written.role).toBe('admin');
      expect(written.email).toBe('admin@example.com');
      expect(written.is_active).toBe(true);
      expect(uidDocUpdate).not.toHaveBeenCalled();
    });

    it('is idempotent: re-running updates the existing users/{uid} without duplicating', async () => {
      uidDocGet.mockResolvedValue({
        exists: true,
        id: 'test-admin-uid',
        data: () => ({
          email: 'admin@example.com',
          role: 'editor',
          created_at: '2024-01-01T00:00:00.000Z',
        }),
      });

      await createAdminUser({ email: 'admin@example.com', password: 'SecurePass123' });

      expect(lastProfileDocId).toBe('test-admin-uid');
      expect(uidDocSet).not.toHaveBeenCalled();
      expect(uidDocUpdate).toHaveBeenCalledTimes(1);
      const updated = uidDocUpdate.mock.calls[0][0] as Record<string, unknown>;
      expect(updated.role).toBe('admin');
      expect(updated.is_active).toBe(true);
    });

    it('normalizes a legacy auto-ID profile to users/{uid} and deletes the legacy doc', async () => {
      uidDocGet.mockResolvedValue({ exists: false, data: () => undefined });
      emailQueryGet.mockResolvedValue({
        empty: false,
        docs: [
          {
            id: 'legacy-auto-id',
            data: () => ({
              email: 'admin@example.com',
              full_name: 'Admin',
              role: 'editor',
              avatar_url: null,
              is_active: true,
              created_at: '2024-01-01T00:00:00.000Z',
              updated_at: '2024-02-01T00:00:00.000Z',
            }),
            ref: { delete: legacyRefDelete },
          },
        ],
      });

      await createAdminUser({ email: 'admin@example.com', password: 'SecurePass123' });

      expect(lastProfileDocId).toBe('test-admin-uid');
      expect(uidDocSet).toHaveBeenCalledTimes(1);
      const written = uidDocSet.mock.calls[0][0] as Record<string, unknown>;
      expect(written.role).toBe('admin');
      expect(written.is_active).toBe(true);
      expect(legacyRefDelete).toHaveBeenCalledTimes(1);
    });

    it('logs the canonical profile path users/{uid}', async () => {
      const logSpy = jest.spyOn(console, 'log').mockImplementation(() => undefined);

      await createAdminUser({ email: 'admin@example.com', password: 'SecurePass123' });

      const logged = logSpy.mock.calls.map((call) => String(call[0])).join('\n');
      expect(logged).toContain('users/test-admin-uid');
    });
  });
});
