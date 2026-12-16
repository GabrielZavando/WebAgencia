import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { UpdateProfileDto } from './update-profile.dto';

// Mirrors the global ValidationPipe options (whitelist + forbidNonWhitelisted)
// so the self-service profile contract is validated the way the API validates
// request bodies.
const PIPE_OPTIONS = { whitelist: true, forbidNonWhitelisted: true };

describe('UpdateProfileDto', () => {
  const validatePayload = (payload: Record<string, unknown>) =>
    validate(plainToInstance(UpdateProfileDto, payload), PIPE_OPTIONS);

  describe('accepted payloads', () => {
    it('should pass validation with full_name only', async () => {
      const errors = await validatePayload({ full_name: 'Ana Pérez' });
      expect(errors.length).toBe(0);
    });

    it('should pass validation with avatar_url only', async () => {
      const errors = await validatePayload({
        avatar_url: 'https://storage.googleapis.com/bucket/media/abc.png',
      });
      expect(errors.length).toBe(0);
    });

    it('should pass validation with avatar_url set to null', async () => {
      const errors = await validatePayload({ avatar_url: null });
      expect(errors.length).toBe(0);
    });

    it('should pass validation with full_name and avatar_url together', async () => {
      const errors = await validatePayload({
        full_name: 'Ana Pérez',
        avatar_url: 'https://storage.googleapis.com/bucket/media/abc.png',
      });
      expect(errors.length).toBe(0);
    });
  });

  describe('full_name', () => {
    it('should fail when full_name is an empty string', async () => {
      const errors = await validatePayload({ full_name: '' });
      const fullNameError = errors.find((e) => e.property === 'full_name');
      expect(fullNameError).toBeDefined();
    });

    it('should fail when full_name contains only whitespace', async () => {
      const errors = await validatePayload({ full_name: '   ' });
      const fullNameError = errors.find((e) => e.property === 'full_name');
      expect(fullNameError).toBeDefined();
    });

    it('should fail when full_name is not a string', async () => {
      const errors = await validatePayload({ full_name: 12345 });
      const fullNameError = errors.find((e) => e.property === 'full_name');
      expect(fullNameError).toBeDefined();
    });

    it('should trim surrounding whitespace', async () => {
      const dto = plainToInstance(UpdateProfileDto, {
        full_name: '  Ana Pérez  ',
      });
      const errors = await validate(dto, PIPE_OPTIONS);
      expect(errors.length).toBe(0);
      expect(dto.full_name).toBe('Ana Pérez');
    });
  });

  describe('avatar_url', () => {
    it('should fail when avatar_url is not a valid URL', async () => {
      const errors = await validatePayload({ avatar_url: 'not-a-url' });
      const avatarError = errors.find((e) => e.property === 'avatar_url');
      expect(avatarError).toBeDefined();
    });

    it('should fail when avatar_url is neither a string nor null', async () => {
      const errors = await validatePayload({ avatar_url: 12345 });
      const avatarError = errors.find((e) => e.property === 'avatar_url');
      expect(avatarError).toBeDefined();
    });
  });

  describe('privilege fields', () => {
    it('should reject role', async () => {
      const errors = await validatePayload({ role: 'admin' });
      const roleError = errors.find((e) => e.property === 'role');
      expect(roleError).toBeDefined();
    });

    it('should reject is_active', async () => {
      const errors = await validatePayload({ is_active: false });
      const isActiveError = errors.find((e) => e.property === 'is_active');
      expect(isActiveError).toBeDefined();
    });

    it('should reject email', async () => {
      const errors = await validatePayload({ email: 'otro@ejemplo.com' });
      const emailError = errors.find((e) => e.property === 'email');
      expect(emailError).toBeDefined();
    });

    it('should reject role even when combined with allowed fields', async () => {
      const errors = await validatePayload({
        full_name: 'Ana Pérez',
        role: 'admin',
      });
      const roleError = errors.find((e) => e.property === 'role');
      expect(roleError).toBeDefined();
    });
  });

  describe('empty body', () => {
    it('should fail when neither full_name nor avatar_url is provided', async () => {
      const errors = await validatePayload({});
      expect(errors.length).toBeGreaterThan(0);
    });
  });
});
