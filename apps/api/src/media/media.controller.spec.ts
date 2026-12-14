import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { MediaController } from './media.controller';
import { MediaService } from './media.service';
import { Media } from './entities/media.entity';
import { QueryMediaDto } from './dto/query-media.dto';
import { FirebaseService } from '../firebase/firebase.service';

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

const mockUser = {
  userId: 'uid_abc123',
  email: 'admin@test.com',
  role: 'admin',
};

const mockFile = {
  buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe1]),
  mimetype: 'image/jpeg',
  size: 1024,
  originalname: 'portada.jpg',
} as Express.Multer.File;

describe('MediaController', () => {
  let controller: MediaController;
  let service: MediaService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MediaController],
      providers: [
        {
          provide: MediaService,
          useValue: {
            upload: jest.fn().mockResolvedValue(mockMedia),
            findAll: jest.fn().mockResolvedValue({
              data: [mockMedia],
              total: 1,
              page: 1,
              limit: 10,
            }),
            findById: jest.fn().mockResolvedValue(mockMedia),
            delete: jest.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: FirebaseService,
          useValue: {
            verifyIdToken: jest.fn(),
            getFirestore: jest.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<MediaController>(MediaController);
    service = module.get<MediaService>(MediaService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('upload', () => {
    it('delegates to the service with the authenticated user id and returns the created media', async () => {
      const result = await controller.upload(mockFile, mockUser);

      expect(service.upload).toHaveBeenCalledWith(mockFile, 'uid_abc123');
      expect(result).toEqual({
        data: mockMedia,
        meta: { message: 'Archivo subido exitosamente' },
      });
    });
  });

  describe('findAll', () => {
    it('returns the paginated list with filters', async () => {
      const query: QueryMediaDto = {
        page: 1,
        limit: 10,
        mime_type: 'image/jpeg',
      };

      const result = await controller.findAll(query);

      expect(service.findAll).toHaveBeenCalledWith(
        { mime_type: 'image/jpeg', uploaded_by: undefined },
        1,
        10,
      );
      expect(result.data).toEqual([mockMedia]);
      expect(result.meta).toEqual({
        pagination: { page: 1, limit: 10, total: 1 },
      });
    });
  });

  describe('findById', () => {
    it('returns the media detail', async () => {
      const result = await controller.findById('media-1');

      expect(service.findById).toHaveBeenCalledWith('media-1');
      expect(result.data).toEqual(mockMedia);
    });

    it('propagates NotFound from the service', async () => {
      (service.findById as jest.Mock).mockRejectedValue(
        new NotFoundException('Medio no encontrado'),
      );

      await expect(controller.findById('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('delete', () => {
    it('delegates deletion to the service', async () => {
      const result = await controller.delete('media-1');

      expect(service.delete).toHaveBeenCalledWith('media-1');
      expect(result.meta).toEqual({ message: 'Medio eliminado exitosamente' });
    });

    it('propagates NotFound from the service', async () => {
      (service.delete as jest.Mock).mockRejectedValue(
        new NotFoundException('Medio no encontrado'),
      );

      await expect(controller.delete('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
