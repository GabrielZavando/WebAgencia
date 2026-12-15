import {
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiCreatedResponse,
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { AuthGuard } from '../common/guards/auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { SetRoles } from '../common/decorators/roles.decorator';
import {
  CurrentUser,
  CurrentUserData,
} from '../common/decorators/current-user.decorator';
import { MediaService } from './media.service';
import { Media } from './entities/media.entity';
import { MediaFilters } from './media.repository';
import { QueryMediaDto } from './dto/query-media.dto';
import { MEDIA_SIZE_LIMITS_BYTES } from './media.service';

interface UploadMediaResponse {
  data: Media;
  meta: { message: string };
}

interface FindMediaResponse {
  data: Media;
}

interface FindAllMediaResponse {
  data: Media[];
  meta: {
    pagination: { page: number; limit: number; total: number };
  };
}

interface DeleteMediaResponse {
  meta: { message: string };
}

// Route declares only the resource: the global prefix (main.ts) composes
// /api/v1/media. Declaring the prefix here too produced /api/v1/api/v1/media.
@Controller('media')
@UseGuards(AuthGuard, RolesGuard)
@SetRoles('admin', 'editor')
@ApiBearerAuth()
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  @Post()
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MEDIA_SIZE_LIMITS_BYTES.pdf },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Subir archivo (Admin/Editor)' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description:
            'Archivo image/jpeg, image/png, image/webp, image/gif o application/pdf',
        },
      },
      required: ['file'],
    },
  })
  @ApiCreatedResponse({
    description: 'Archivo subido',
    schema: {
      example: {
        data: {
          id: 'media-1',
          filename: 'portada.jpg',
          url: 'https://storage.googleapis.com/bucket/media/media-1-portada.jpg',
          mime_type: 'image/jpeg',
          size: 1024,
          uploaded_by: 'uid_abc123',
          created_at: '2026-12-13T00:00:00.000Z',
          updated_at: '2026-12-13T00:00:00.000Z',
        },
        meta: { message: 'Archivo subido exitosamente' },
      },
    },
  })
  @ApiUnauthorizedResponse({
    description: 'Token de Firebase inválido o ausente',
  })
  @ApiForbiddenResponse({ description: 'Rol sin permisos' })
  @ApiBadRequestResponse({
    description: 'Tipo o tamaño de archivo no permitido',
    schema: {
      example: {
        error: 'Bad Request',
        message: 'El tipo de archivo no está permitido',
        statusCode: 400,
      },
    },
  })
  async upload(
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: CurrentUserData,
  ): Promise<UploadMediaResponse> {
    const media = await this.mediaService.upload(file, user.userId);

    return {
      data: media,
      meta: { message: 'Archivo subido exitosamente' },
    };
  }

  @Get()
  @ApiOperation({ summary: 'Listar medios (Admin/Editor)' })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 10 })
  @ApiQuery({ name: 'mime_type', required: false, example: 'image/jpeg' })
  @ApiQuery({ name: 'uploaded_by', required: false, example: 'uid_abc123' })
  @ApiOkResponse({
    description: 'Listado paginado de medios',
    schema: {
      example: {
        data: [mockMediaResponseExample()],
        meta: {
          pagination: { page: 1, limit: 10, total: 1 },
        },
      },
    },
  })
  @ApiUnauthorizedResponse({
    description: 'Token de Firebase inválido o ausente',
  })
  @ApiForbiddenResponse({ description: 'Rol sin permisos' })
  async findAll(@Query() query: QueryMediaDto): Promise<FindAllMediaResponse> {
    const filters: MediaFilters = {
      mime_type: query.mime_type,
      uploaded_by: query.uploaded_by,
    };
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    const result = await this.mediaService.findAll(filters, page, limit);

    return {
      data: result.data,
      meta: {
        pagination: {
          page: result.page,
          limit: result.limit,
          total: result.total,
        },
      },
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalle de un medio (Admin/Editor)' })
  @ApiParam({ name: 'id', description: 'ID del medio' })
  @ApiOkResponse({
    description: 'Medio encontrado',
    schema: { example: { data: mockMediaResponseExample() } },
  })
  @ApiNotFoundResponse({ description: 'Medio no encontrado' })
  @ApiUnauthorizedResponse({
    description: 'Token de Firebase inválido o ausente',
  })
  @ApiForbiddenResponse({ description: 'Rol sin permisos' })
  async findById(@Param('id') id: string): Promise<FindMediaResponse> {
    const media = await this.mediaService.findById(id);

    return { data: media };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Eliminar medio (Admin/Editor)' })
  @ApiParam({ name: 'id', description: 'ID del medio' })
  @ApiOkResponse({
    description: 'Medio eliminado',
    schema: {
      example: { meta: { message: 'Medio eliminado exitosamente' } },
    },
  })
  @ApiNotFoundResponse({ description: 'Medio no encontrado' })
  @ApiUnauthorizedResponse({
    description: 'Token de Firebase inválido o ausente',
  })
  @ApiForbiddenResponse({ description: 'Rol sin permisos' })
  async delete(@Param('id') id: string): Promise<DeleteMediaResponse> {
    await this.mediaService.delete(id);

    return { meta: { message: 'Medio eliminado exitosamente' } };
  }
}

function mockMediaResponseExample(): Media {
  return {
    id: 'media-1',
    filename: 'portada.jpg',
    url: 'https://storage.googleapis.com/bucket/media/media-1-portada.jpg',
    mime_type: 'image/jpeg',
    size: 1024,
    uploaded_by: 'uid_abc123',
    created_at: '2026-12-13T00:00:00.000Z',
    updated_at: '2026-12-13T00:00:00.000Z',
  };
}
