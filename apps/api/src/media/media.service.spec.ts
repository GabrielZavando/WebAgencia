import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { getStorage } from 'firebase-admin/storage';
import { MediaService } from './media.service';
import { MediaRepository } from './media.repository';
import { FirebaseService } from '../firebase/firebase.service';
import { Media } from './entities/media.entity';

interface MockStorageFile {
  save: jest.Mock;
  makePublic: jest.Mock;
  exists: jest.Mock;
  delete: jest.Mock;
}

interface MockBucket {
  file: jest.Mock;
}

interface MockMediaCollection {
  doc: jest.Mock;
  where: jest.Mock;
  orderBy: jest.Mock;
  offset: jest.Mock;
  limit: jest.Mock;
  get: jest.Mock;
  count: jest.Mock;
  add: jest.Mock;
}

const mockMediaForDelete: Media = {
  id: 'media-1',
  filename: 'portada.jpg',
  url: 'https://storage.googleapis.com/test-bucket/media/media-1-portada.jpg',
  mime_type: 'image/jpeg',
  size: 1024,
  uploaded_by: 'uid_abc123',
  created_at: '2026-12-13T00:00:00.000Z',
  updated_at: '2026-12-13T00:00:00.000Z',
};

const UPLOAD_INPUT = {
  buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x10]),
  mimetype: 'image/jpeg',
  size: 12,
  originalname: 'portada-articulo.jpg',
} as Express.Multer.File;

// Real magic bytes per allowed type, for building valid fixtures.
const VALID_BUFFERS: Record<string, Buffer> = {
  'image/jpeg': Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x10]),
  'image/png': Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]),
  'image/gif': Buffer.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]),
  'image/webp': Buffer.concat([
    Buffer.from([0x52, 0x49, 0x46, 0x46]),
    Buffer.alloc(4),
    Buffer.from([0x57, 0x45, 0x42, 0x50]),
  ]),
  'application/pdf': Buffer.from('%PDF-1.7\n'),
};

function createMockBucketAndFile(): {
  bucket: MockBucket;
  file: MockStorageFile;
} {
  const file = {
    save: jest.fn().mockResolvedValue(undefined),
    makePublic: jest.fn().mockResolvedValue(undefined),
    exists: jest.fn().mockResolvedValue([true]),
    delete: jest.fn().mockResolvedValue(undefined),
  };
  const bucket = { file: jest.fn().mockReturnValue(file) };
  return { bucket, file };
}

function createMockMediaCollection(): MockMediaCollection {
  const collection = {
    doc: jest.fn().mockReturnValue({
      set: jest.fn().mockResolvedValue(undefined),
    }),
    where: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    offset: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    get: jest.fn().mockResolvedValue({ docs: [] }),
    count: jest.fn().mockReturnValue({
      get: jest.fn().mockResolvedValue({ data: () => ({ count: 0 }) }),
    }),
    add: jest.fn().mockResolvedValue({ id: 'mock-id' }),
  };
  return collection;
}

describe('MediaService', () => {
  let service: MediaService;
  let file: MockStorageFile;
  let bucket: MockBucket;
  let mediaCollection: MockMediaCollection;

  beforeEach(async () => {
    ({ bucket, file } = createMockBucketAndFile());
    mediaCollection = createMockMediaCollection();

    (getStorage as jest.Mock).mockReset();
    (getStorage as jest.Mock).mockImplementation(() => {
      return { bucket: jest.fn().mockReturnValue(bucket) };
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MediaService,
        MediaRepository,
        {
          provide: FirebaseService,
          useValue: {
            getStorage: jest.fn().mockReturnValue((getStorage as jest.Mock)()),
            getFirestore: jest.fn().mockReturnValue({
              collection: jest.fn().mockReturnValue(mediaCollection),
            }),
          },
        },
      ],
    }).compile();

    service = module.get<MediaService>(MediaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('delegates to the repository with sanitized pagination', async () => {
      const repoFindAll = jest.fn().mockResolvedValue({
        data: [],
        total: 0,
        page: 1,
        limit: 10,
      });
      const mediaRepository = service['mediaRepository' as keyof MediaService];
      (mediaRepository as unknown as { findAll: jest.Mock }).findAll =
        repoFindAll;

      await service.findAll({ mime_type: 'image/jpeg' }, -5, 500);

      expect(repoFindAll).toHaveBeenCalledWith(
        { mime_type: 'image/jpeg' },
        1,
        100,
      );
    });
  });

  describe('findById', () => {
    it('returns the media when found', async () => {
      (
        service['mediaRepository' as keyof MediaService] as unknown as {
          findById: jest.Mock;
        }
      ).findById = jest.fn().mockResolvedValue({ id: 'media-1' });

      await expect(service.findById('media-1')).resolves.toMatchObject({
        id: 'media-1',
      });
    });

    it('throws NotFoundException when the media does not exist', async () => {
      (
        service['mediaRepository' as keyof MediaService] as unknown as {
          findById: jest.Mock;
        }
      ).findById = jest.fn().mockResolvedValue(null);

      await expect(service.findById('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('delete', () => {
    const deleteFixture = (media: Media | null) => {
      const repository = {
        findById: jest.fn().mockResolvedValue(media),
        delete: jest.fn().mockResolvedValue(undefined),
      };
      (service['mediaRepository' as keyof MediaService] as unknown as object) =
        repository;

      const file = {
        exists: jest.fn().mockResolvedValue([true]),
        delete: jest.fn().mockResolvedValue(undefined),
      };
      (
        service['firebaseService' as keyof MediaService] as unknown as {
          getStorage: jest.Mock;
        }
      ).getStorage = jest.fn().mockReturnValue({
        bucket: jest.fn().mockReturnValue({
          name: 'test-bucket',
          file: jest.fn().mockReturnValue(file),
        }),
      });

      return { repository, file };
    };

    it('deletes the document and the storage object when it exists', async () => {
      const { repository, file } = deleteFixture({
        ...mockMediaForDelete,
        url: 'https://storage.googleapis.com/test-bucket/media/media-1-portada.jpg',
      });

      await service.delete('media-1');

      expect(repository.delete).toHaveBeenCalledWith('media-1');
      expect(file.delete).toHaveBeenCalled();
    });

    it('deletes the document even when the storage object is missing (orphaned media)', async () => {
      const { repository, file } = deleteFixture({
        ...mockMediaForDelete,
        url: 'https://storage.googleapis.com/test-bucket/media/media-1-portada.jpg',
      });
      file.exists.mockResolvedValue([false]);

      await service.delete('media-1');

      expect(repository.delete).toHaveBeenCalled();
      expect(file.delete).not.toHaveBeenCalled();
    });

    it('deletes the document when the url does not belong to the bucket', async () => {
      const { repository, file } = deleteFixture({
        ...mockMediaForDelete,
        url: 'https://example.com/other.jpg',
      });

      await service.delete('media-1');

      expect(repository.delete).toHaveBeenCalled();
      expect(file.exists).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when the media does not exist', async () => {
      deleteFixture(null);

      await expect(service.delete('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('upload', () => {
    it('saves the object to Storage, makes it public, builds a deterministic public URL and persists metadata in Firestore', async () => {
      const result = await service.upload(UPLOAD_INPUT, 'uid_abc123');

      expect(file.save).toHaveBeenCalledWith(UPLOAD_INPUT.buffer, {
        metadata: expect.objectContaining({
          contentType: 'image/jpeg',
        }),
      });
      expect(file.makePublic).toHaveBeenCalled();
      expect(mediaCollection.doc).toHaveBeenCalledWith(result.id);
      expect(result).toMatchObject({
        filename: 'portada-articulo.jpg',
        mime_type: 'image/jpeg',
        size: 12,
        uploaded_by: 'uid_abc123',
      });
      expect(result.url).toMatch(/^https:\/\/storage\.googleapis\.com\/.+/);
      expect(result.created_at).toEqual(result.updated_at);
    });

    it('propagates the Firebase app not initialized error from Storage', async () => {
      const moduleRef: TestingModule = await Test.createTestingModule({
        providers: [
          MediaService,
          MediaRepository,
          {
            provide: FirebaseService,
            useValue: {
              getStorage: jest.fn(() => {
                throw new Error('Firebase app not initialized');
              }),
              getFirestore: jest.fn(),
            },
          },
        ],
      }).compile();

      const brokenService = moduleRef.get<MediaService>(MediaService);

      await expect(
        brokenService.upload(UPLOAD_INPUT, 'uid_abc123'),
      ).rejects.toThrow('Firebase app not initialized');
    });

    it('rejects a mime type outside the allowed whitelist', async () => {
      const textFile = {
        ...UPLOAD_INPUT,
        mimetype: 'text/plain',
      };

      await expect(service.upload(textFile, 'uid_abc123')).rejects.toThrow(
        new BadRequestException({
          error: 'Bad Request',
          message: 'El tipo de archivo no está permitido',
          statusCode: 400,
        }),
      );
    });

    it('accepts every allowed mime type (jpeg, png, webp, gif, pdf)', async () => {
      for (const mimetype of [
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/gif',
        'application/pdf',
      ]) {
        const validFile = {
          ...UPLOAD_INPUT,
          mimetype,
          buffer: VALID_BUFFERS[mimetype],
        };

        const result = await service.upload(validFile, 'uid_abc123');

        expect(result.mime_type).toBe(mimetype);
      }
    });

    it('rejects an image exceeding the 5 MB limit', async () => {
      const hugeImage = {
        ...UPLOAD_INPUT,
        size: 5 * 1024 * 1024 + 1,
      };

      await expect(service.upload(hugeImage, 'uid_abc123')).rejects.toThrow(
        new BadRequestException({
          error: 'Bad Request',
          message: 'El archivo excede el tamaño máximo permitido',
          statusCode: 400,
        }),
      );
    });

    it('rejects a PDF exceeding the 10 MB limit', async () => {
      const hugePdf = {
        ...UPLOAD_INPUT,
        mimetype: 'application/pdf',
        size: 10 * 1024 * 1024 + 1,
      };

      await expect(service.upload(hugePdf, 'uid_abc123')).rejects.toThrow(
        new BadRequestException({
          error: 'Bad Request',
          message: 'El archivo excede el tamaño máximo permitido',
          statusCode: 400,
        }),
      );
    });

    it('accepts an image and a PDF within their size limits', async () => {
      const bigImage = {
        ...UPLOAD_INPUT,
        size: 5 * 1024 * 1024,
      };
      const bigPdf = {
        ...UPLOAD_INPUT,
        mimetype: 'application/pdf',
        buffer: VALID_BUFFERS['application/pdf'],
        size: 10 * 1024 * 1024,
      };

      await expect(
        service.upload(bigImage, 'uid_abc123'),
      ).resolves.toMatchObject({ size: 5 * 1024 * 1024 });
      await expect(service.upload(bigPdf, 'uid_abc123')).resolves.toMatchObject(
        { size: 10 * 1024 * 1024 },
      );
    });

    it('rejects content whose magic bytes do not match the declared mime type', async () => {
      // Payload declared as PNG but its content is plain text: no PNG magic bytes.
      const spoofedPng = {
        ...UPLOAD_INPUT,
        mimetype: 'image/png',
        buffer: Buffer.from('esto no es un png'),
      } as Express.Multer.File;

      await expect(service.upload(spoofedPng, 'uid_abc123')).rejects.toThrow(
        new BadRequestException({
          error: 'Bad Request',
          message: 'El tipo de archivo no está permitido',
          statusCode: 400,
        }),
      );
    });

    it('accepts real magic bytes for each allowed type', async () => {
      for (const [mimetype, buffer] of Object.entries(VALID_BUFFERS)) {
        const validFile = {
          ...UPLOAD_INPUT,
          mimetype,
          buffer,
        };

        await expect(
          service.upload(validFile, 'uid_abc123'),
        ).resolves.toMatchObject({ mime_type: mimetype });
      }
    });

    it('stores a sanitized filename without path traversal or control characters', async () => {
      const dangerousNames: Array<[string, string]> = [
        ['../../reporte final.jpg', 'reporte final.jpg'],
        ['..\\..\\img\\foto.png', 'foto.png'],
        ['nombre\x00con\x1Fcontrol.gif', 'nombreconcontrol.gif'],
        ['   espacios   raros.pdf ', 'espacios   raros.pdf'],
      ];

      for (const [dangerous, expected] of dangerousNames) {
        const file = {
          ...UPLOAD_INPUT,
          originalname: dangerous,
        };

        const result = await service.upload(file, 'uid_abc123');

        expect(result.filename).toBe(expected);

        // The assertion itself checks that control characters were removed
        // from the filename.
        // eslint-disable-next-line no-control-regex
        expect(result.filename).not.toMatch(/[/\\]|\x00|\x1F/);
      }
    });
  });
});
