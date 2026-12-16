import {
  IsOptional,
  IsString,
  IsUrl,
  MinLength,
  Validate,
  ValidationArguments,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiHideProperty, ApiPropertyOptional } from '@nestjs/swagger';

const PROFILE_FIELDS = ['full_name', 'avatar_url'] as const;

/**
 * The self-service profile endpoint must reject a body that carries no
 * editable field, so an empty PATCH can never be a silent no-op.
 */
@ValidatorConstraint({ name: 'atLeastOneProfileField', async: false })
export class AtLeastOneProfileFieldConstraint implements ValidatorConstraintInterface {
  validate(_value: unknown, args: ValidationArguments): boolean {
    const payload = args.object as Record<string, unknown>;
    return PROFILE_FIELDS.some((field) => payload[field] !== undefined);
  }

  defaultMessage(): string {
    return 'Debes enviar al menos full_name o avatar_url';
  }
}

export class UpdateProfileDto {
  @ApiPropertyOptional({
    description: 'Nombre completo del usuario',
    example: 'Ana Pérez',
    minLength: 1,
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }): unknown =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'El nombre completo debe ser texto' })
  @MinLength(1, { message: 'El nombre completo no puede estar vacío' })
  full_name?: string;

  @ApiPropertyOptional({
    description:
      'URL pública del medio usado como avatar; null para remover el avatar actual',
    example: 'https://storage.googleapis.com/bucket/media/abc.png',
    nullable: true,
  })
  @IsOptional()
  @IsString({ message: 'El avatar debe ser texto' })
  @IsUrl(
    { require_protocol: true },
    { message: 'El avatar debe ser una URL válida' },
  )
  avatar_url?: string | null;

  @ApiHideProperty()
  @Validate(AtLeastOneProfileFieldConstraint)
  readonly atLeastOneProfileField?: undefined;
}
