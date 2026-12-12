import { Test, TestingModule } from '@nestjs/testing';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';
import { SetRoles } from '../decorators/roles.decorator';
import { CurrentUserData } from '../decorators/current-user.decorator';

describe('RolesGuard', () => {
  let guard: RolesGuard;

  const adminUser: CurrentUserData = {
    userId: 'admin-123',
    email: 'admin@example.com',
    role: 'admin',
  };

  const editorUser: CurrentUserData = {
    userId: 'editor-123',
    email: 'editor@example.com',
    role: 'editor',
  };

  // Class-level roles simulate a controller decorated with @SetRoles('admin')
  @SetRoles('admin')
  class AdminOnlyClass {}

  class NoRolesClass {}

  // SetRoles is a SetMetadata decorator, so it can also be applied
  // programmatically to a plain handler function.
  function adminHandler(): void {}
  SetRoles('admin')(adminHandler);

  // Handler without roles metadata: the guard must fall back to class metadata
  function classRolesHandler(): void {}

  function openHandler(): void {}

  /**
   * Builds a fake HTTP execution context. The Reflector is real, so the
   * guard reads metadata from the actual SetRoles decorators.
   */
  const createMockContext = (
    handler: () => void,
    clazz: new () => unknown,
    user?: CurrentUserData,
  ): ExecutionContext => {
    const request: Record<string, unknown> = { user };

    return {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
      getHandler: () => handler,
      getClass: () => clazz,
    } as unknown as ExecutionContext;
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [RolesGuard, Reflector],
    }).compile();

    guard = module.get<RolesGuard>(RolesGuard);
  });

  it('should be defined', () => {
    expect(guard).toBeDefined();
  });

  describe('with matching role', () => {
    it('should grant access when the user has the required handler role', () => {
      const context = createMockContext(adminHandler, NoRolesClass, adminUser);

      expect(guard.canActivate(context)).toBe(true);
    });

    it('should grant access when the user matches class-level roles', () => {
      const context = createMockContext(
        classRolesHandler,
        AdminOnlyClass,
        adminUser,
      );

      expect(guard.canActivate(context)).toBe(true);
    });
  });

  describe('with insufficient role', () => {
    it('should throw ForbiddenException when the user role does not match', () => {
      const context = createMockContext(adminHandler, NoRolesClass, editorUser);

      expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    });

    it('should respond the standard forbidden error body', () => {
      const context = createMockContext(adminHandler, NoRolesClass, editorUser);

      try {
        guard.canActivate(context);
        fail('Should have thrown ForbiddenException');
      } catch (error) {
        expect(error).toBeInstanceOf(ForbiddenException);
        expect((error as ForbiddenException).getResponse()).toEqual({
          error: 'Forbidden',
          message: 'Acceso denegado',
          statusCode: 403,
        });
      }
    });

    it('should throw ForbiddenException when class roles do not match', () => {
      const context = createMockContext(
        classRolesHandler,
        AdminOnlyClass,
        editorUser,
      );

      expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    });
  });

  describe('without authenticated user', () => {
    it('should throw ForbiddenException when request has no user', () => {
      const context = createMockContext(adminHandler, NoRolesClass, undefined);

      expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    });

    it('should respond the standard forbidden error body without user', () => {
      const context = createMockContext(adminHandler, NoRolesClass, undefined);

      try {
        guard.canActivate(context);
        fail('Should have thrown ForbiddenException');
      } catch (error) {
        expect(error).toBeInstanceOf(ForbiddenException);
        expect((error as ForbiddenException).getResponse()).toEqual({
          error: 'Forbidden',
          message: 'Acceso denegado',
          statusCode: 403,
        });
      }
    });
  });

  describe('without required roles', () => {
    it('should grant access when no roles are required', () => {
      const context = createMockContext(openHandler, NoRolesClass, editorUser);

      expect(guard.canActivate(context)).toBe(true);
    });

    it('should grant access without a user when no roles are required', () => {
      const context = createMockContext(openHandler, NoRolesClass, undefined);

      expect(guard.canActivate(context)).toBe(true);
    });
  });
});
