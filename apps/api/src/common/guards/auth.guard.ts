import {
  Injectable,
  CanActivate,
  ExecutionContext,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';
import { FirebaseService } from '../../firebase/firebase.service';
import { CurrentUserData } from '../decorators/current-user.decorator';

interface AuthRequest extends Request {
  user: CurrentUserData;
}

@Injectable()
export class AuthGuard implements CanActivate {
  private readonly logger = new Logger(AuthGuard.name);

  constructor(private readonly firebaseService: FirebaseService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthRequest>();
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException({
        error: 'Unauthorized',
        message: 'Token de acceso requerido',
        statusCode: 401,
      });
    }

    const token = authHeader.substring(7);

    if (!token) {
      throw new UnauthorizedException({
        error: 'Unauthorized',
        message: 'Token de acceso requerido',
        statusCode: 401,
      });
    }

    try {
      const decoded = await this.firebaseService.verifyIdToken(token);

      // Role resolution order: token custom claim first (when a non-empty
      // string); when absent, resolve from the Firestore profile users/{uid}.
      // If neither source is available, default to 'user' (deny-by-default).
      const claimRole =
        typeof decoded.role === 'string' && decoded.role.length > 0
          ? decoded.role
          : undefined;
      const role =
        claimRole ??
        (await this.resolveRoleFromFirestore(decoded.uid)) ??
        'user';

      request.user = {
        userId: decoded.uid,
        email: decoded.email ?? '',
        role,
      };

      return true;
    } catch {
      throw new UnauthorizedException({
        error: 'Unauthorized',
        message: 'Token inválido',
        statusCode: 401,
      });
    }
  }

  private async resolveRoleFromFirestore(
    uid: string,
  ): Promise<string | undefined> {
    try {
      const snapshot = await this.firebaseService
        .getFirestore()
        .collection('users')
        .doc(uid)
        .get();

      if (!snapshot.exists) {
        // No profile yet (provisioning happens on login): deny-by-default.
        return undefined;
      }

      const data: Record<string, unknown> | undefined = snapshot.data();
      const role = data?.['role'];
      return typeof role === 'string' && role.length > 0 ? role : undefined;
    } catch (error) {
      // Firestore unavailability must never elevate the role: deny-by-default.
      // The warning is logged (not swallowed) because a silent fallback hid
      // the profile-keying bug this guard depends on.
      this.logger.warn(
        `Role fallback failed for uid ${uid}: ${this.describeError(error)}`,
      );
      return undefined;
    }
  }

  private describeError(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }
    return String(error);
  }
}
