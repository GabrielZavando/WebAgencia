import { Test, TestingModule } from '@nestjs/testing';
import {
  INestApplication,
  RequestMethod,
  ValidationPipe,
} from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { generateKeyPairSync } from 'node:crypto';
import { AppModule } from '../src/app.module';
import { GlobalExceptionFilter } from '../src/common/filters/global-exception.filter';
import { ResponseInterceptor } from '../src/common/interceptors/response.interceptor';

// Integration test against the Firebase Auth + Firestore emulators.
// Run with: pnpm --filter @webastro/api test:e2e:emulator
// (firebase emulators:exec exports FIREBASE_AUTH_EMULATOR_HOST and
// FIRESTORE_EMULATOR_HOST for the spawned process; the SDK reads them
// lazily, so setting fallbacks here is safe and keeps local runs simple.)
const PROJECT_ID = 'demo-webastro-auth';
const ADMIN_EMAIL = 'admin@e2e.test';
const ADMIN_PASSWORD = 'SecurePass123';

process.env.FIREBASE_PROJECT_ID = PROJECT_ID;
process.env.FIREBASE_CLIENT_EMAIL = `seed@${PROJECT_ID}.iam.gserviceaccount.com`;
// The emulators accept any credential: the private key only needs to be a
// valid PEM (it is never used to sign anything in this flow: the seed
// creates the user, the client REST API mints the ID token, and
// verifyIdToken only verifies against the emulator's public keys).
process.env.FIREBASE_PRIVATE_KEY = (() => {
  const { privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: { type: 'pkcs1', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  });
  return privateKey;
})();
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';

describe('Auth role resolution (emulator integration)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();

    // Bootstrap identical to production (main.ts): global pipes, filters,
    // interceptors and the api/v1 prefix. This is the composition the unit
    // mocks never exercise and that hid the media route bug.
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: {
          enableImplicitConversion: true,
        },
      }),
    );
    app.useGlobalFilters(new GlobalExceptionFilter());
    app.useGlobalInterceptors(new ResponseInterceptor());
    app.setGlobalPrefix('api/v1', {
      exclude: [{ path: 'health', method: RequestMethod.GET }],
    });

    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('admin seed, login and protected routes', () => {
    let uid = '';

    beforeAll(async () => {
      // Seed through the real script: writes users/{uid} (doc ID = uid).
      const { createAdminUser } = await import('../scripts/create-admin-user');
      uid = await createAdminUser({
        email: ADMIN_EMAIL,
        password: ADMIN_PASSWORD,
      });
    });

    it('seeds the admin profile keyed by uid with role admin', async () => {
      const { getFirestore } = await import('firebase-admin/firestore');
      const snapshot = await getFirestore().collection('users').doc(uid).get();

      expect(snapshot.exists).toBe(true);
      expect(snapshot.id).toBe(uid);
      expect(snapshot.data()).toMatchObject({
        email: ADMIN_EMAIL,
        role: 'admin',
      });
    });

    it('mints a claim-less ID token from the Auth emulator', async () => {
      const response = await fetch(
        `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake-api-key`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: ADMIN_EMAIL,
            password: ADMIN_PASSWORD,
            returnSecureToken: true,
          }),
        },
      );

      expect(response.status).toBe(200);
      const payload = (await response.json()) as { idToken?: string };
      expect(payload.idToken).toBeTruthy();
    });

    it('resolves the seeded role through login without custom claims', async () => {
      const idToken = await getEmulatorIdToken();

      const response = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ id_token: idToken });

      expect(response.status).toBe(200);
      expect(response.body.data.user.id).toBe(uid);
      expect(response.body.data.user.role).toBe('admin');
    });

    it('returns the own profile from GET /api/v1/auth/me', async () => {
      const idToken = await getEmulatorIdToken();

      const response = await request(app.getHttpServer())
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${idToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.id).toBe(uid);
      expect(response.body.data.role).toBe('admin');
    });

    it('allows GET /api/v1/media for the seeded admin (no 403, no 404)', async () => {
      const idToken = await getEmulatorIdToken();

      const response = await request(app.getHttpServer())
        .get('/api/v1/media')
        .set('Authorization', `Bearer ${idToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data).toBeDefined();
    });

    it('rejects protected routes without a token (401, not 404)', async () => {
      const response = await request(app.getHttpServer()).get('/api/v1/media');

      expect(response.status).toBe(401);
    });

    async function getEmulatorIdToken(): Promise<string> {
      const response = await fetch(
        `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake-api-key`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: ADMIN_EMAIL,
            password: ADMIN_PASSWORD,
            returnSecureToken: true,
          }),
        },
      );
      const payload = (await response.json()) as { idToken?: string };
      if (!payload.idToken) {
        throw new Error(`Failed to mint ID token: ${JSON.stringify(payload)}`);
      }
      return payload.idToken;
    }
  });
});
