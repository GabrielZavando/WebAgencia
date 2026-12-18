import { Test, TestingModule } from '@nestjs/testing';
import { MediaRepository } from './media.repository';
import { FirebaseService } from '../firebase/firebase.service';
import { Media } from './entities/media.entity';

const mockMedia: Media = {
  id: 'media-1',
  filename: 'portada.jpg',
  url: 'https://storage.googleapis.com/bucket/media/media-1-portada.jpg',
  mime_type: 'image/jpeg',
  size: 1024,
  uploaded_by: 'uid_abc123',
  created_at: '2026-12-13T00:00:00.000Z',
  updated_at: '2026-12-13T00:00:00.000Z',
};

interface MockQuery {
  where: jest.Mock;
  orderBy: jest.Mock;
  offset: jest.Mock;
  limit: jest.Mock;
  get: jest.Mock;
  count: jest.Mock;
}

function createMockQuery(): MockQuery {
  const query = {
    where: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    offset: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    get: jest.fn().mockResolvedValue({
      docs: [{ id: mockMedia.id, data: () => mockMediaData() }],
    }),
    count: jest.fn().mockReturnValue({
      get: jest.fn().mockResolvedValue({ data: () => ({ count: 1 }) }),
    }),
  };
  return query;
}

const mockMediaData = (): Omit<Media, 'id'> => {
  const rest = { ...mockMedia } as Record<string, unknown>;
  delete rest.id;
  return rest as Omit<Media, 'id'>;
};

describe('MediaRepository', () => {
  let repository: MediaRepository;
  let query: MockQuery;
  let docRef: { get: jest.Mock; set: jest.Mock; delete: jest.Mock };
  let firestoreMock: { collection: jest.Mock; getAll: jest.Mock };

  beforeEach(async () => {
    query = createMockQuery();
    docRef = {
      get: jest.fn(),
      set: jest.fn().mockResolvedValue(undefined),
      delete: jest.fn().mockResolvedValue(undefined),
    };
    firestoreMock = {
      collection: jest.fn().mockReturnValue({
        ...query,
        doc: jest.fn().mockReturnValue(docRef),
      }),
      getAll: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MediaRepository,
        {
          provide: FirebaseService,
          useValue: {
            getFirestore: jest.fn().mockReturnValue(firestoreMock),
          },
        },
      ],
    }).compile();

    repository = module.get<MediaRepository>(MediaRepository);
  });

  it('should be defined', () => {
    expect(repository).toBeDefined();
  });

  describe('findAll', () => {
    it('applies mime_type and uploaded_by filters with pagination', async () => {
      const result = await repository.findAll(
        { mime_type: 'image/jpeg', uploaded_by: 'uid_abc123' },
        2,
        10,
      );

      expect(query.where).toHaveBeenCalledWith('mime_type', '==', 'image/jpeg');
      expect(query.where).toHaveBeenCalledWith(
        'uploaded_by',
        '==',
        'uid_abc123',
      );
      expect(query.orderBy).toHaveBeenCalledWith('created_at', 'desc');
      expect(query.offset).toHaveBeenCalledWith(10);
      expect(query.limit).toHaveBeenCalledWith(10);
      expect(result).toEqual({
        data: [mockMedia],
        total: 1,
        page: 2,
        limit: 10,
      });
    });

    it('does not apply filters when not provided', async () => {
      await repository.findAll({}, 1, 10);

      expect(query.where).not.toHaveBeenCalled();
      expect(query.offset).toHaveBeenCalledWith(0);
    });
  });

  describe('findById', () => {
    it('returns the media when the document exists', async () => {
      docRef.get.mockResolvedValue({
        exists: true,
        id: mockMedia.id,
        data: () => mockMediaData(),
      });

      const result = await repository.findById('media-1');

      expect(result).toEqual(mockMedia);
    });

    it('returns null when the document does not exist', async () => {
      docRef.get.mockResolvedValue({ exists: false });

      const result = await repository.findById('missing');

      expect(result).toBeNull();
    });
  });

  // Change fix-public-article-read-model (task 6.1): batched lookups for
  // article cover resolution (design D4).
  describe('findByIds', () => {
    it('returns existing media and skips missing documents', async () => {
      firestoreMock.getAll.mockResolvedValue([
        { exists: true, id: mockMedia.id, data: () => mockMediaData() },
        { exists: false, id: 'media-missing' },
      ]);

      const result = await repository.findByIds(['media-1', 'media-missing']);

      expect(firestoreMock.getAll).toHaveBeenCalledTimes(1);
      expect(result).toEqual([mockMedia]);
    });

    it('chunks lookups over the Firestore getAll limit of 10 refs per call', async () => {
      firestoreMock.getAll.mockResolvedValue([]);

      const ids = Array.from({ length: 23 }, (_, i) => `media-${i}`);

      await repository.findByIds(ids);

      expect(firestoreMock.getAll).toHaveBeenCalledTimes(3);
      expect(firestoreMock.getAll.mock.calls[0]).toHaveLength(10);
      expect(firestoreMock.getAll.mock.calls[1]).toHaveLength(10);
      expect(firestoreMock.getAll.mock.calls[2]).toHaveLength(3);
    });

    it('returns an empty array without any lookup when ids are empty', async () => {
      const result = await repository.findByIds([]);

      expect(result).toEqual([]);
      expect(firestoreMock.getAll).not.toHaveBeenCalled();
    });
  });

  describe('delete', () => {
    it('deletes the Firestore document', async () => {
      await repository.delete('media-1');

      expect(docRef.delete).toHaveBeenCalled();
    });
  });
});
