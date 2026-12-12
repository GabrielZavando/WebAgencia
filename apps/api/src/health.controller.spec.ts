import { Test, TestingModule } from '@nestjs/testing';
import { HealthController } from './health.controller';
import { FirebaseService } from './firebase/firebase.service';

describe('HealthController', () => {
  let controller: HealthController;

  const mockFirebaseService = {
    getFirestore: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        {
          provide: FirebaseService,
          useValue: mockFirebaseService,
        },
      ],
    }).compile();

    controller = module.get<HealthController>(HealthController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('firebase connected', () => {
    it('should report ok status with firebase connected', async () => {
      mockFirebaseService.getFirestore.mockReturnValue({
        listCollections: jest.fn().mockResolvedValue([]),
      });

      const result = await controller.check();

      expect(result.status).toBe('ok');
      expect(result.firebase.status).toBe('connected');
      expect(result.firebase.error).toBeUndefined();
      expect(result.timestamp).toEqual(expect.any(String));
    });
  });

  describe('firebase disconnected', () => {
    it('should report ok status with firebase disconnected and the error', async () => {
      mockFirebaseService.getFirestore.mockReturnValue({
        listCollections: jest.fn().mockRejectedValue(new Error('offline')),
      });

      const result = await controller.check();

      expect(result.status).toBe('ok');
      expect(result.firebase.status).toBe('disconnected');
      expect(result.firebase.error).toBe('offline');
    });

    it('should report a fallback message for non-Error rejections', async () => {
      mockFirebaseService.getFirestore.mockReturnValue({
        listCollections: jest.fn().mockRejectedValue('boom'),
      });

      const result = await controller.check();

      expect(result.status).toBe('ok');
      expect(result.firebase.status).toBe('disconnected');
      expect(result.firebase.error).toBe('Unknown error');
    });
  });
});
