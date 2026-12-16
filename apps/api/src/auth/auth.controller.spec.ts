import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { NotFoundException } from '@nestjs/common';
import request from 'supertest';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import { FirebaseService } from '../firebase/firebase.service';
import { AuthGuard } from '../common/guards/auth.guard';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { Response } from 'express';

describe('AuthController', () => {
  let controller: AuthController;

  const mockAuthService = {
    login: jest.fn(),
  };

  const mockUsersService = {
    findById: jest.fn(),
    updateProfile: jest.fn(),
  };

  const mockFirebaseService = {
    verifyIdToken: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: mockAuthService },
        { provide: UsersService, useValue: mockUsersService },
        { provide: FirebaseService, useValue: mockFirebaseService },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('logout', () => {
    it('should return success message with data null', () => {
      const mockSetHeader = jest.fn();
      const mockResponse = { setHeader: mockSetHeader } as unknown as Response;

      const result = controller.logout(mockResponse);

      expect(result).toEqual({
        data: null,
        meta: { message: 'Sesión cerrada exitosamente' },
      });
    });

    it('should set Set-Cookie header to clear session cookies', () => {
      const mockSetHeader = jest.fn();
      const mockResponse = { setHeader: mockSetHeader } as unknown as Response;

      controller.logout(mockResponse);

      expect(mockSetHeader).toHaveBeenCalledWith('Set-Cookie', [
        'session=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict',
        'token=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict',
      ]);
    });

    it('should clear both session and token cookies', () => {
      const mockSetHeader = jest.fn();
      const mockResponse = { setHeader: mockSetHeader } as unknown as Response;

      controller.logout(mockResponse);

      const cookieHeader = mockSetHeader.mock.calls[0][1];
      expect(cookieHeader).toHaveLength(2);
      expect(cookieHeader[0]).toContain('session=');
      expect(cookieHeader[1]).toContain('token=');
    });
  });

  // HTTP-level coverage for the self-service profile endpoint: the uid comes
  // from the token, the body is validated with the same ValidationPipe options
  // used globally, and the real AuthGuard rejects unauthenticated requests.
  describe('PATCH /api/v1/auth/me (self-service profile)', () => {
    const TOKEN = 'valid-token';
    const UID = 'uid-123';
    const AVATAR_URL = 'https://storage.googleapis.com/bucket/media/abc.png';

    const updatedUser = {
      id: UID,
      email: 'ana@ejemplo.com',
      full_name: 'Ana María Pérez',
      role: 'editor',
      avatar_url: AVATAR_URL,
      is_active: true,
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-02-01T00:00:00.000Z',
    };

    const privilegePayloads: Array<[string, Record<string, unknown>]> = [
      ['role', { role: 'admin' }],
      ['is_active', { is_active: false }],
      ['email', { email: 'otro@ejemplo.com' }],
    ];

    let app: INestApplication;

    const patchProfile = (
      payload: Record<string, unknown>,
      token: string | null = TOKEN,
    ) => {
      const req = request(app.getHttpServer()).patch('/api/v1/auth/me');
      if (token) {
        req.set('Authorization', `Bearer ${token}`);
      }
      return req.send(payload);
    };

    beforeEach(async () => {
      jest.clearAllMocks();
      mockFirebaseService.verifyIdToken.mockResolvedValue({
        uid: UID,
        email: 'ana@ejemplo.com',
        role: 'editor',
      });
      mockUsersService.updateProfile.mockResolvedValue(updatedUser);

      const module: TestingModule = await Test.createTestingModule({
        controllers: [AuthController],
        providers: [
          { provide: AuthService, useValue: mockAuthService },
          { provide: UsersService, useValue: mockUsersService },
          { provide: FirebaseService, useValue: mockFirebaseService },
          AuthGuard,
        ],
      }).compile();

      app = module.createNestApplication();
      app.setGlobalPrefix('api/v1');
      app.useGlobalPipes(
        new ValidationPipe({
          whitelist: true,
          forbidNonWhitelisted: true,
          transform: true,
        }),
      );
      await app.init();
    });

    afterEach(async () => {
      await app.close();
    });

    it('updates the profile and returns it inside the data envelope', async () => {
      const dto: UpdateProfileDto = {
        full_name: 'Ana María Pérez',
        avatar_url: AVATAR_URL,
      };

      const response = await patchProfile({ ...dto });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ data: updatedUser });
    });

    it('resolves the uid from the token, never from the body', async () => {
      await patchProfile({ full_name: 'Ana María Pérez' });

      expect(mockUsersService.updateProfile).toHaveBeenCalledWith(UID, {
        full_name: 'Ana María Pérez',
      });
    });

    it('rejects an id supplied in the body with 400', async () => {
      const response = await patchProfile({
        full_name: 'Ana María Pérez',
        id: 'other-uid',
      });

      expect(response.status).toBe(400);
      expect(mockUsersService.updateProfile).not.toHaveBeenCalled();
    });

    it.each(privilegePayloads)(
      'rejects the privilege field %s with 400',
      async (_field, payload) => {
        const response = await patchProfile(payload);

        expect(response.status).toBe(400);
        expect(mockUsersService.updateProfile).not.toHaveBeenCalled();
      },
    );

    it('rejects an empty body with 400', async () => {
      const response = await patchProfile({});

      expect(response.status).toBe(400);
      expect(mockUsersService.updateProfile).not.toHaveBeenCalled();
    });

    it('rejects a request without token with 401', async () => {
      const response = await patchProfile({ full_name: 'Ana' }, null);

      expect(response.status).toBe(401);
      expect(mockUsersService.updateProfile).not.toHaveBeenCalled();
    });

    it('rejects an invalid token with 401', async () => {
      mockFirebaseService.verifyIdToken.mockRejectedValue(
        new Error('invalid token'),
      );

      const response = await patchProfile({ full_name: 'Ana' }, 'bad-token');

      expect(response.status).toBe(401);
      expect(mockUsersService.updateProfile).not.toHaveBeenCalled();
    });

    it('returns 404 when the authenticated user has no profile', async () => {
      mockUsersService.updateProfile.mockRejectedValue(
        new NotFoundException({
          error: 'Not Found',
          message: 'Usuario no encontrado',
          statusCode: 404,
        }),
      );

      const response = await patchProfile({ full_name: 'Ana' });

      expect(response.status).toBe(404);
      expect(response.body.message).toBe('Usuario no encontrado');
    });
  });
});
