import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { FirebaseService } from '../firebase/firebase.service';
import { UnauthorizedException } from '@nestjs/common';

describe('AuthService', () => {
  let service: AuthService;
  let firebaseService: FirebaseService;

  const uidDocGet = jest.fn();
  const uidDocSet = jest.fn();
  const uidDocUpdate = jest.fn();
  const uidDocDelete = jest.fn();
  const emailQueryGet = jest.fn();

  const mockFirestore = {
    collection: jest.fn().mockReturnValue({
      doc: jest.fn().mockReturnValue({
        get: uidDocGet,
        set: uidDocSet,
        update: uidDocUpdate,
        delete: uidDocDelete,
      }),
      where: jest.fn().mockReturnValue({
        limit: jest.fn().mockReturnValue({
          get: emailQueryGet,
        }),
      }),
    }),
  };

  const configureUidProfile = (
    exists: boolean,
    data: Record<string, unknown> | undefined = undefined,
  ): void => {
    uidDocGet.mockResolvedValue({
      exists,
      id: 'firebase-uid-123',
      data: () => data,
    });
  };

  const legacyRefDelete = jest.fn();

  const configureLegacyProfile = (
    legacy: { id: string; data: Record<string, unknown> } | null,
  ): void => {
    legacyRefDelete.mockClear();
    legacyRefDelete.mockResolvedValue(undefined);
    emailQueryGet.mockResolvedValue({
      empty: legacy === null,
      docs:
        legacy === null
          ? []
          : [
              {
                id: legacy.id,
                data: () => legacy.data,
                ref: { delete: legacyRefDelete },
              },
            ],
    });
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: FirebaseService,
          useValue: {
            verifyIdToken: jest.fn(),
            getFirestore: jest.fn().mockReturnValue(mockFirestore),
          },
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    firebaseService = module.get<FirebaseService>(FirebaseService);

    // Default: an existing uid-keyed profile, so plain login flows work.
    configureUidProfile(true, {
      email: 'test@example.com',
      full_name: 'Test User',
      role: 'editor',
      avatar_url: null,
      is_active: true,
      created_at: '2024-01-01T00:00:00.000Z',
      updated_at: '2024-01-01T00:00:00.000Z',
    });
    configureLegacyProfile(null);
    uidDocSet.mockResolvedValue(undefined);
    uidDocUpdate.mockResolvedValue(undefined);
    uidDocDelete.mockResolvedValue(undefined);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('login', () => {
    it('should successfully login with valid Firebase token', async () => {
      jest.spyOn(firebaseService, 'verifyIdToken').mockResolvedValue({
        uid: 'firebase-uid-123',
        email: 'test@example.com',
        name: 'Test User',
      } as never);

      const result = await service.login('valid-id-token');

      expect(result).toHaveProperty('user');
      expect(result.user.email).toBe('test@example.com');
      expect(firebaseService.verifyIdToken).toHaveBeenCalledWith(
        'valid-id-token',
      );
    });

    it('should throw UnauthorizedException when Firebase token is invalid', async () => {
      jest
        .spyOn(firebaseService, 'verifyIdToken')
        .mockRejectedValue(new Error('Invalid token'));

      await expect(service.login('invalid-token')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should create users/{uid} with role editor when no uid profile and no legacy exist', async () => {
      jest.spyOn(firebaseService, 'verifyIdToken').mockResolvedValue({
        uid: 'firebase-uid-123',
        email: 'new@example.com',
        name: 'New User',
      } as never);
      configureUidProfile(false);
      configureLegacyProfile(null);

      const result = await service.login('valid-token');

      expect(result.user.id).toBe('firebase-uid-123');
      expect(result.user.email).toBe('new@example.com');
      expect(result.user.role).toBe('editor');
      expect(uidDocSet).toHaveBeenCalledTimes(1);
      const written = uidDocSet.mock.calls[0][0] as Record<string, unknown>;
      expect(written.role).toBe('editor');
      expect(written.email).toBe('new@example.com');
      expect(uidDocDelete).not.toHaveBeenCalled();
    });

    it('should migrate a legacy auto-ID profile to users/{uid} on login', async () => {
      jest.spyOn(firebaseService, 'verifyIdToken').mockResolvedValue({
        uid: 'firebase-uid-123',
        email: 'existing@example.com',
        name: 'Existing User',
      } as never);
      configureUidProfile(false);
      configureLegacyProfile({
        id: 'legacy-auto-id',
        data: {
          email: 'existing@example.com',
          full_name: 'Existing User',
          role: 'admin',
          avatar_url: null,
          is_active: true,
          created_at: '2024-01-01T00:00:00.000Z',
          updated_at: '2024-02-01T00:00:00.000Z',
        },
      });

      const result = await service.login('valid-token');

      expect(result.user.id).toBe('firebase-uid-123');
      expect(result.user.role).toBe('admin');
      const written = uidDocSet.mock.calls[0][0] as Record<string, unknown>;
      expect(written.role).toBe('admin');
      expect(written.created_at).toBe('2024-01-01T00:00:00.000Z');
      expect(written.updated_at).toBe('2024-02-01T00:00:00.000Z');
      expect(legacyRefDelete).toHaveBeenCalledTimes(1);
    });

    it('should return the existing users/{uid} profile without touching its role', async () => {
      jest.spyOn(firebaseService, 'verifyIdToken').mockResolvedValue({
        uid: 'firebase-uid-123',
        email: 'existing@example.com',
        name: 'Existing User',
      } as never);
      configureUidProfile(true, {
        email: 'existing@example.com',
        full_name: 'Existing User',
        role: 'editor',
        avatar_url: null,
        is_active: true,
        created_at: '2024-01-01T00:00:00.000Z',
        updated_at: '2024-01-01T00:00:00.000Z',
      });

      const result = await service.login('valid-token');

      expect(result.user.id).toBe('firebase-uid-123');
      expect(result.user.role).toBe('editor');
      expect(uidDocUpdate).toHaveBeenCalled();
      expect(uidDocSet).not.toHaveBeenCalled();
      expect(emailQueryGet).not.toHaveBeenCalled();
    });

    it('should return user without token', async () => {
      jest.spyOn(firebaseService, 'verifyIdToken').mockResolvedValue({
        uid: 'firebase-uid-123',
        email: 'test@example.com',
        name: 'Test User',
      } as never);

      const result = await service.login('valid-token');

      expect(result).toHaveProperty('user');
      expect(result).not.toHaveProperty('token');
    });
  });
});
