import { Test, TestingModule } from '@nestjs/testing';
import {
  ExecutionContext,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthGuard } from './auth.guard';
import { FirebaseService } from '../../firebase/firebase.service';

describe('AuthGuard', () => {
  let guard: AuthGuard;

  const usersDocGet = jest.fn();
  const usersWhereFn = jest.fn().mockReturnThis();
  const usersDocFn = jest.fn().mockReturnValue({ get: usersDocGet });
  const firestoreMock = {
    collection: jest.fn().mockReturnValue({
      doc: usersDocFn,
      where: usersWhereFn,
      limit: jest.fn().mockReturnThis(),
      get: jest.fn().mockResolvedValue({ empty: true, docs: [] }),
    }),
  };

  const mockFirebaseService = {
    verifyIdToken: jest.fn(),
    getFirestore: jest.fn().mockReturnValue(firestoreMock),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthGuard,
        {
          provide: FirebaseService,
          useValue: mockFirebaseService,
        },
      ],
    }).compile();

    guard = module.get<AuthGuard>(AuthGuard);
  });

  afterEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  const createMockContext = (authHeader?: string): ExecutionContext => {
    const request: Record<string, unknown> = {
      headers: authHeader ? { authorization: authHeader } : {},
      user: undefined,
    };
    return {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    } as unknown as ExecutionContext;
  };

  describe('without token', () => {
    it('should throw UnauthorizedException when no authorization header', async () => {
      const context = createMockContext();

      await expect(guard.canActivate(context)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should throw UnauthorizedException with correct message when no header', async () => {
      const context = createMockContext();

      try {
        await guard.canActivate(context);
        fail('Should have thrown UnauthorizedException');
      } catch (error) {
        expect(error).toBeInstanceOf(UnauthorizedException);
        expect((error as UnauthorizedException).getResponse()).toEqual({
          error: 'Unauthorized',
          message: 'Token de acceso requerido',
          statusCode: 401,
        });
      }
    });

    it('should throw UnauthorizedException for non-Bearer authorization', async () => {
      const context = createMockContext('Basic abc123');

      await expect(guard.canActivate(context)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should throw UnauthorizedException for empty Bearer token', async () => {
      const context = createMockContext('Bearer ');

      await expect(guard.canActivate(context)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('with invalid token', () => {
    it('should throw UnauthorizedException for invalid token', async () => {
      const context = createMockContext('Bearer invalid-token');
      mockFirebaseService.verifyIdToken.mockRejectedValue(
        new Error('Invalid token'),
      );

      await expect(guard.canActivate(context)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should throw UnauthorizedException with correct message', async () => {
      const context = createMockContext('Bearer invalid-token');
      mockFirebaseService.verifyIdToken.mockRejectedValue(
        new Error('Invalid token'),
      );

      try {
        await guard.canActivate(context);
        fail('Should have thrown UnauthorizedException');
      } catch (error) {
        expect(error).toBeInstanceOf(UnauthorizedException);
        expect((error as UnauthorizedException).getResponse()).toEqual({
          error: 'Unauthorized',
          message: 'Token inválido',
          statusCode: 401,
        });
      }
    });

    it('should throw UnauthorizedException for expired token', async () => {
      const context = createMockContext('Bearer expired-token');
      mockFirebaseService.verifyIdToken.mockRejectedValue(
        new Error('Token expired'),
      );

      await expect(guard.canActivate(context)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('with valid token', () => {
    it('should allow request with valid token', async () => {
      const context = createMockContext('Bearer valid-token');
      mockFirebaseService.verifyIdToken.mockResolvedValue({
        uid: 'user-123',
        email: 'test@example.com',
        role: 'editor',
      });

      const result = await guard.canActivate(context);

      expect(result).toBe(true);
    });

    it('should attach user to request with valid token', async () => {
      const context = createMockContext('Bearer valid-token');
      const request = context
        .switchToHttp()
        .getRequest<Record<string, unknown>>();
      mockFirebaseService.verifyIdToken.mockResolvedValue({
        uid: 'user-123',
        email: 'test@example.com',
        role: 'editor',
      });

      await guard.canActivate(context);

      expect(request.user).toEqual({
        userId: 'user-123',
        email: 'test@example.com',
        role: 'editor',
      });
    });

    it('should call verifyIdToken with the token', async () => {
      const context = createMockContext('Bearer valid-token');
      mockFirebaseService.verifyIdToken.mockResolvedValue({
        uid: 'user-123',
        email: 'test@example.com',
        role: 'editor',
      });

      await guard.canActivate(context);

      expect(mockFirebaseService.verifyIdToken).toHaveBeenCalledWith(
        'valid-token',
      );
    });

    it('should handle token with admin role', async () => {
      const context = createMockContext('Bearer admin-token');
      const request = context
        .switchToHttp()
        .getRequest<Record<string, unknown>>();
      mockFirebaseService.verifyIdToken.mockResolvedValue({
        uid: 'admin-123',
        email: 'admin@example.com',
        role: 'admin',
      });

      await guard.canActivate(context);

      expect(request.user).toEqual({
        userId: 'admin-123',
        email: 'admin@example.com',
        role: 'admin',
      });
    });
  });

  describe('role resolution', () => {
    it('should read role from Firestore users/{uid} when claim is absent', async () => {
      const context = createMockContext('Bearer valid-token');
      const request = context
        .switchToHttp()
        .getRequest<Record<string, unknown>>();
      mockFirebaseService.verifyIdToken.mockResolvedValue({
        uid: 'uid-123',
        email: 'admin@example.com',
      });
      usersDocGet.mockResolvedValue({
        exists: true,
        id: 'uid-123',
        data: () => ({ email: 'admin@example.com', role: 'admin' }),
      });

      await guard.canActivate(context);

      expect(request.user).toMatchObject({ role: 'admin' });
    });

    it('should query the profile by doc ID uid, never by email query', async () => {
      const context = createMockContext('Bearer valid-token');
      mockFirebaseService.verifyIdToken.mockResolvedValue({
        uid: 'uid-123',
        email: 'admin@example.com',
      });
      usersDocGet.mockResolvedValue({
        exists: true,
        id: 'uid-123',
        data: () => ({ role: 'admin' }),
      });

      await guard.canActivate(context);

      expect(mockFirebaseService.getFirestore).toHaveBeenCalledTimes(1);
      expect(firestoreMock.collection).toHaveBeenCalledWith('users');
      expect(usersDocFn).toHaveBeenCalledWith('uid-123');
      expect(usersWhereFn).not.toHaveBeenCalled();
    });

    it('should treat an empty-string claim as absent and fall back to Firestore', async () => {
      const context = createMockContext('Bearer valid-token');
      const request = context
        .switchToHttp()
        .getRequest<Record<string, unknown>>();
      mockFirebaseService.verifyIdToken.mockResolvedValue({
        uid: 'uid-123',
        email: 'admin@example.com',
        role: '',
      });
      usersDocGet.mockResolvedValue({
        exists: true,
        id: 'uid-123',
        data: () => ({ role: 'admin' }),
      });

      await guard.canActivate(context);

      expect(request.user).toMatchObject({ role: 'admin' });
    });

    it('should treat a non-string claim as absent and fall back to Firestore', async () => {
      const context = createMockContext('Bearer valid-token');
      const request = context
        .switchToHttp()
        .getRequest<Record<string, unknown>>();
      mockFirebaseService.verifyIdToken.mockResolvedValue({
        uid: 'uid-123',
        email: 'admin@example.com',
        role: 42,
      });
      usersDocGet.mockResolvedValue({
        exists: true,
        id: 'uid-123',
        data: () => ({ role: 'editor' }),
      });

      await guard.canActivate(context);

      expect(request.user).toMatchObject({ role: 'editor' });
    });

    it('should not read Firestore when the claim is present', async () => {
      const context = createMockContext('Bearer valid-token');
      mockFirebaseService.verifyIdToken.mockResolvedValue({
        uid: 'uid-123',
        email: 'admin@example.com',
        role: 'admin',
      });
      usersDocGet.mockResolvedValue({
        exists: true,
        id: 'uid-123',
        data: () => ({ role: 'editor' }),
      });

      await guard.canActivate(context);

      expect(mockFirebaseService.getFirestore).not.toHaveBeenCalled();
    });

    it('should default to "user" when the Firestore profile does not exist', async () => {
      const context = createMockContext('Bearer valid-token');
      const request = context
        .switchToHttp()
        .getRequest<Record<string, unknown>>();
      mockFirebaseService.verifyIdToken.mockResolvedValue({
        uid: 'uid-123',
        email: 'nobody@example.com',
      });
      usersDocGet.mockResolvedValue({
        exists: false,
        id: 'uid-123',
        data: () => undefined,
      });

      await guard.canActivate(context);

      expect(request.user).toMatchObject({ role: 'user' });
    });

    it('should log a warning with the uid and deny-by-default when Firestore read fails', async () => {
      const warnSpy = jest
        .spyOn(Logger.prototype, 'warn')
        .mockImplementation(() => undefined);
      const context = createMockContext('Bearer valid-token');
      const request = context
        .switchToHttp()
        .getRequest<Record<string, unknown>>();
      mockFirebaseService.verifyIdToken.mockResolvedValue({
        uid: 'uid-123',
        email: 'admin@example.com',
      });
      usersDocGet.mockRejectedValue(new Error('Firestore unavailable'));

      await guard.canActivate(context);

      expect(request.user).toMatchObject({ role: 'user' });
      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(String(warnSpy.mock.calls[0][0])).toContain('uid-123');
    });
  });
});
