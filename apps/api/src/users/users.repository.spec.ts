import { Test, TestingModule } from '@nestjs/testing';
import { UsersRepository } from './users.repository';
import { FirebaseService } from '../firebase/firebase.service';
import { User } from './entities/user.entity';

const existingUserData = {
  email: 'ana@ejemplo.com',
  full_name: 'Ana Pérez',
  role: 'editor' as const,
  avatar_url: null,
  is_active: true,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
};

const existingUser: User = { id: 'user-123', ...existingUserData };

const AVATAR_URL = 'https://storage.googleapis.com/bucket/media/abc.png';

describe('UsersRepository', () => {
  let repository: UsersRepository;
  let docRef: { update: jest.Mock; get: jest.Mock };

  beforeEach(async () => {
    docRef = {
      update: jest.fn().mockResolvedValue(undefined),
      get: jest.fn().mockResolvedValue({
        id: existingUser.id,
        data: () => ({ ...existingUserData }),
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersRepository,
        {
          provide: FirebaseService,
          useValue: {
            getFirestore: jest.fn().mockReturnValue({
              collection: jest.fn().mockReturnValue({
                doc: jest.fn().mockReturnValue(docRef),
              }),
            }),
          },
        },
      ],
    }).compile();

    repository = module.get<UsersRepository>(UsersRepository);
  });

  it('should be defined', () => {
    expect(repository).toBeDefined();
  });

  describe('updateProfile', () => {
    it('persists full_name and avatar_url', async () => {
      await repository.updateProfile('user-123', {
        full_name: 'Ana María Pérez',
        avatar_url: AVATAR_URL,
      });

      const updateData = docRef.update.mock.calls[0][0] as Partial<User>;
      expect(updateData.full_name).toBe('Ana María Pérez');
      expect(updateData.avatar_url).toBe(AVATAR_URL);
    });

    it('clears the avatar when avatar_url is null', async () => {
      await repository.updateProfile('user-123', { avatar_url: null });

      const updateData = docRef.update.mock.calls[0][0] as Partial<User>;
      expect(updateData).toHaveProperty('avatar_url');
      expect(updateData.avatar_url).toBeNull();
    });

    it('does not touch fields that are not provided', async () => {
      await repository.updateProfile('user-123', { full_name: 'Ana María' });

      const updateData = docRef.update.mock.calls[0][0] as Partial<User>;
      expect(updateData).not.toHaveProperty('avatar_url');
    });

    it('never writes privilege or identity fields', async () => {
      await repository.updateProfile('user-123', {
        full_name: 'Ana María',
        avatar_url: AVATAR_URL,
      });

      const updateData = docRef.update.mock.calls[0][0] as Partial<User>;
      expect(updateData).not.toHaveProperty('role');
      expect(updateData).not.toHaveProperty('is_active');
      expect(updateData).not.toHaveProperty('email');
    });

    it('refreshes updated_at', async () => {
      const before = Date.now();

      await repository.updateProfile('user-123', { full_name: 'Ana María' });

      const updateData = docRef.update.mock.calls[0][0] as Partial<User>;
      expect(typeof updateData.updated_at).toBe('string');
      expect(
        new Date(updateData.updated_at as string).getTime(),
      ).toBeGreaterThanOrEqual(before);
      expect(updateData.updated_at).not.toBe(existingUser.updated_at);
    });

    it('returns the updated document merged with its id', async () => {
      const result = await repository.updateProfile('user-123', {
        full_name: 'Ana María',
      });

      expect(result.id).toBe('user-123');
      expect(result.email).toBe(existingUser.email);
      expect(docRef.get).toHaveBeenCalled();
    });
  });
});
