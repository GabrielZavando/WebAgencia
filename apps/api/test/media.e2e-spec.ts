import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { MediaModule } from '../src/media/media.module';
import { FirebaseService } from '../src/firebase/firebase.service';

const VALID_JPEG = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46,
]);
const ADMIN_TOKEN = 'valid-admin-token';

const mockStorageFile = () => ({
  save: jest.fn().mockResolvedValue(undefined),
  makePublic: jest.fn().mockResolvedValue(undefined),
  exists: jest.fn().mockResolvedValue([true]),
  delete: jest.fn().mockResolvedValue(undefined),
});

// In-memory Firestore fake for the `media` collection, enough for the
// repository query chain (where/orderBy/offset/limit/get/count).
function createInMemoryFirestore() {
  const docs = new Map<string, Record<string, unknown>>();

  const mediaCollection = {
    doc(id: string) {
      return {
        get() {
          if (!docs.has(id)) {
            return Promise.resolve({
              exists: false,
              id,
              data: () => undefined,
            });
          }
          const stored = docs.get(id) as Record<string, unknown>;
          const rest = { ...stored };
          delete rest.id;
          return Promise.resolve({ exists: true, id, data: () => rest });
        },
        set(data: Record<string, unknown>) {
          docs.set(id, data);
          return Promise.resolve();
        },
        delete() {
          docs.delete(id);
          return Promise.resolve();
        },
      };
    },
    where(field: string, op: string, value: unknown) {
      if (op !== '==') {
        throw new Error(`Unsupported Firestore operator: ${op}`);
      }

      let filtered = [...docs.entries()].filter(
        ([, data]) => data[field] === value,
      );

      const applyFilter = (): typeof filtered =>
        filtered.filter(([, data]) => data[field] === value);

      const chain = {
        where(nextField: string, nextOp: string, nextValue: unknown) {
          if (nextOp !== '==') {
            throw new Error(`Unsupported Firestore operator: ${nextOp}`);
          }
          filtered = filtered.filter(
            ([, data]) => data[nextField] === nextValue,
          );
          return chain;
        },
        orderBy() {
          return chain;
        },
        offset(n: number) {
          filtered = filtered.slice(n);
          return chain;
        },
        limit(n: number) {
          filtered = filtered.slice(0, n);
          return chain;
        },
        get() {
          return Promise.resolve({
            docs: filtered.map(([id, data]) => ({ id, data: () => data })),
          });
        },
        count() {
          return {
            get: jest.fn().mockResolvedValue({
              data: () => ({ count: applyFilter().length }),
            }),
          };
        },
      };

      return chain;
    },
  };

  return {
    docs,
    collection: jest.fn((name: string) => {
      if (name !== 'media') {
        throw new Error(`Unexpected collection ${name}`);
      }
      return mediaCollection;
    }),
  };
}

describe('Media endpoints (e2e)', () => {
  let app: INestApplication<App>;
  let fileMock: ReturnType<typeof mockStorageFile>;
  let firestore: ReturnType<typeof createInMemoryFirestore>;

  beforeAll(async () => {
    fileMock = mockStorageFile();
    firestore = createInMemoryFirestore();

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [MediaModule],
    })
      .overrideProvider(FirebaseService)
      .useValue({
        verifyIdToken: jest.fn().mockImplementation((token: string) => {
          if (token === ADMIN_TOKEN) {
            return Promise.resolve({
              uid: 'uid_abc123',
              email: 'admin@test.com',
              role: 'admin',
            });
          }
          return Promise.reject(new Error('invalid token'));
        }),
        getStorage: jest.fn().mockReturnValue({
          bucket: jest.fn().mockReturnValue({
            name: 'test-bucket.appspot.com',
            file: jest.fn().mockReturnValue(fileMock),
          }),
        }),
        getFirestore: jest.fn().mockReturnValue(firestore),
      })
      .compile();

    app = moduleFixture.createNestApplication();
    // Bootstrap parity with production: apply the global prefix exactly like
    // main.ts so requests exercise the composed route (/api/v1/media), not
    // the literal decorator path. Mounting without the prefix is what let
    // the duplicated-route bug ship with green tests.
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  const auth = (requestBuilder: request.Test) =>
    requestBuilder.set('Authorization', `Bearer ${ADMIN_TOKEN}`);

  it('rejects the upload without a token', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/media')
      .attach('file', VALID_JPEG, {
        filename: 'portada.jpg',
        contentType: 'image/jpeg',
      })
      .expect(401);
  });

  it('rejects an upload with a disallowed mime type', async () => {
    await auth(
      request(app.getHttpServer())
        .post('/api/v1/media')
        .attach('file', Buffer.from('plain text'), {
          filename: 'notas.txt',
          contentType: 'text/plain',
        }),
    ).expect(400);
  });

  it('runs the full flow upload → list → detail → delete with 404 after delete', async () => {
    // Upload
    const uploadResponse = await auth(
      request(app.getHttpServer())
        .post('/api/v1/media')
        .attach('file', VALID_JPEG, {
          filename: 'portada.jpg',
          contentType: 'image/jpeg',
        }),
    ).expect(201);

    const media: { id: string; url: string } = uploadResponse.body.data;
    expect(media).toMatchObject({
      filename: 'portada.jpg',
      mime_type: 'image/jpeg',
      uploaded_by: 'uid_abc123',
    });
    expect(media.url).toContain(
      'https://storage.googleapis.com/test-bucket.appspot.com/media/',
    );
    expect(fileMock.save).toHaveBeenCalled();
    expect(fileMock.makePublic).toHaveBeenCalled();
    expect(firestore.docs.has(media.id)).toBe(true);

    // List
    const listResponse = await auth(
      request(app.getHttpServer())
        .get('/api/v1/media')
        .query({ mime_type: 'image/jpeg' }),
    ).expect(200);
    expect(listResponse.body.data).toHaveLength(1);
    expect(listResponse.body.meta.pagination).toEqual({
      page: 1,
      limit: 10,
      total: 1,
    });

    // Detail
    const detailResponse = await auth(
      request(app.getHttpServer()).get(`/api/v1/media/${media.id}`),
    ).expect(200);
    expect(detailResponse.body.data.id).toBe(media.id);

    // Delete
    await auth(
      request(app.getHttpServer()).delete(`/api/v1/media/${media.id}`),
    ).expect(200);
    expect(fileMock.delete).toHaveBeenCalled();
    expect(firestore.docs.has(media.id)).toBe(false);

    // Detail and delete now 404
    await auth(
      request(app.getHttpServer()).get(`/api/v1/media/${media.id}`),
    ).expect(404);
    await auth(
      request(app.getHttpServer()).delete(`/api/v1/media/${media.id}`),
    ).expect(404);
  });
});
