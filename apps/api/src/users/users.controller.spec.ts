import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { User } from './entities/user.entity';
import { UserRole } from './dto/create-user.dto';
import { AuthGuard } from '../common/guards/auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';

describe('UsersController', () => {
  let controller: UsersController;
  let service: UsersService;

  const mockUser: User = {
    id: 'user-123',
    email: 'usuario@ejemplo.com',
    full_name: 'Juan Pérez',
    role: 'editor',
    avatar_url: null,
    is_active: true,
    created_at: '2026-07-02T00:00:00.000Z',
    updated_at: '2026-07-02T00:00:00.000Z',
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        {
          provide: UsersService,
          useValue: {
            findAll: jest.fn(),
            findById: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
      ],
    })
      // Guards are unit tested in their own specs; the controller spec
      // focuses on delegation and response envelopes.
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<UsersController>(UsersController);
    service = module.get<UsersService>(UsersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('findAll', () => {
    it('should return paginated users with meta', async () => {
      const paginated = { data: [mockUser], total: 1, page: 1, limit: 10 };
      jest.spyOn(service, 'findAll').mockResolvedValue(paginated);

      const result = await controller.findAll(1, 10);

      expect(result).toEqual({
        data: [mockUser],
        meta: { total: 1, page: 1, limit: 10 },
      });
      expect(service.findAll).toHaveBeenCalledWith(1, 10);
    });
  });

  describe('create', () => {
    it('should return the created user with success message', async () => {
      const createUserDto = {
        email: 'nuevo@ejemplo.com',
        full_name: 'María García',
        role: UserRole.EDITOR,
      };
      jest.spyOn(service, 'create').mockResolvedValue(mockUser);

      const result = await controller.create(createUserDto);

      expect(result).toEqual({
        data: mockUser,
        meta: { message: 'Usuario creado exitosamente' },
      });
      expect(service.create).toHaveBeenCalledWith(createUserDto);
    });

    it('should propagate BadRequestException from the service', async () => {
      jest.spyOn(service, 'create').mockRejectedValue(
        new BadRequestException({
          error: 'Bad Request',
          message: 'El correo ya está registrado',
          statusCode: 400,
        }),
      );

      await expect(controller.create({} as never)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('findOne', () => {
    it('should return the user wrapped in data', async () => {
      jest.spyOn(service, 'findById').mockResolvedValue(mockUser);

      const result = await controller.findOne('user-123');

      expect(result).toEqual({ data: mockUser });
      expect(service.findById).toHaveBeenCalledWith('user-123');
    });

    it('should propagate NotFoundException when user is missing', async () => {
      jest.spyOn(service, 'findById').mockRejectedValue(
        new NotFoundException({
          error: 'Not Found',
          message: 'Usuario no encontrado',
          statusCode: 404,
        }),
      );

      await expect(controller.findOne('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('should return the updated user with success message', async () => {
      const updateDto = { full_name: 'Juan Actualizado' };
      const updatedUser = { ...mockUser, full_name: 'Juan Actualizado' };
      jest.spyOn(service, 'update').mockResolvedValue(updatedUser);

      const result = await controller.update('user-123', updateDto);

      expect(result).toEqual({
        data: updatedUser,
        meta: { message: 'Usuario actualizado exitosamente' },
      });
      expect(service.update).toHaveBeenCalledWith('user-123', updateDto);
    });

    it('should propagate NotFoundException when user is missing', async () => {
      jest.spyOn(service, 'update').mockRejectedValue(
        new NotFoundException({
          error: 'Not Found',
          message: 'Usuario no encontrado',
          statusCode: 404,
        }),
      );

      await expect(
        controller.update('missing', { full_name: 'x' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('should delete the user and respond only with meta message', async () => {
      jest.spyOn(service, 'delete').mockResolvedValue(undefined);

      const result = await controller.remove('user-123');

      expect(result).toEqual({
        meta: { message: 'Usuario eliminado exitosamente' },
      });
      expect(result).not.toHaveProperty('data');
      expect(service.delete).toHaveBeenCalledWith('user-123');
    });

    it('should propagate NotFoundException when user is missing', async () => {
      jest.spyOn(service, 'delete').mockRejectedValue(
        new NotFoundException({
          error: 'Not Found',
          message: 'Usuario no encontrado',
          statusCode: 404,
        }),
      );

      await expect(controller.remove('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
