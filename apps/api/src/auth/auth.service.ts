import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import { FirebaseService } from '../firebase/firebase.service';
import { User } from '../users/entities/user.entity';

export interface LoginResponseData {
  user: User;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(private readonly firebaseService: FirebaseService) {}

  async login(idToken: string): Promise<LoginResponseData> {
    let decodedToken: { uid: string; email?: string; name?: string };

    try {
      decodedToken = await this.firebaseService.verifyIdToken(idToken);
    } catch (error) {
      this.logger.error('Firebase token verification failed', error);
      throw new UnauthorizedException({
        error: 'Unauthorized',
        message: 'Token inválido',
        statusCode: 401,
      });
    }

    const user = await this.findOrCreateUser(decodedToken);

    return { user };
  }

  private async findOrCreateUser(firebaseUser: {
    uid: string;
    email?: string;
    name?: string;
  }): Promise<User> {
    const firestore = this.firebaseService.getFirestore();
    const usersRef = firestore.collection('users');
    const userDocRef = usersRef.doc(firebaseUser.uid);

    // Canonical keying: the profile doc ID is the Firebase Auth uid, so
    // lookups by uid (guard role fallback, /auth/me) hit the same document.
    const uidSnapshot = await userDocRef.get();
    if (uidSnapshot.exists) {
      await userDocRef.update({
        updated_at: new Date().toISOString(),
      });

      return {
        id: firebaseUser.uid,
        ...uidSnapshot.data(),
      } as User;
    }

    // Legacy profiles (auto-generated doc IDs linked by email) are migrated
    // to users/{uid} on first login so the canonical keying stays unique.
    const email = firebaseUser.email || '';
    const existingUserQuery = await usersRef
      .where('email', '==', email)
      .limit(1)
      .get();

    if (!existingUserQuery.empty) {
      const legacyDoc = existingUserQuery.docs[0];
      const legacyData = legacyDoc.data();

      await userDocRef.set(legacyData);
      await legacyDoc.ref.delete();

      return {
        id: firebaseUser.uid,
        ...legacyData,
      } as User;
    }

    const newUserData = {
      email,
      full_name: firebaseUser.name || '',
      role: 'editor',
      avatar_url: null,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    await userDocRef.set(newUserData);

    return {
      id: firebaseUser.uid,
      ...newUserData,
    } as User;
  }
}
