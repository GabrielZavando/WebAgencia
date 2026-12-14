import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { FirebaseService } from '../firebase/firebase.service';
import {
  MediaRepository,
  PaginationResult,
  MediaFilters,
} from './media.repository';
import { Media } from './entities/media.entity';

// Content types accepted for the media library: blog images (covers and
// inline content) and PDF attachments. SVG is excluded (embedded XSS risk)
// and HEIC is not rendered by all browsers.
export const ALLOWED_MEDIA_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
] as const;

export type AllowedMediaType = (typeof ALLOWED_MEDIA_MIME_TYPES)[number];

// Images (5 MB) and PDFs (10 MB) cover blog covers, inline content images
// and PDF attachments while keeping Multer buffers memory-safe.
export const MEDIA_SIZE_LIMITS_BYTES = {
  image: 5 * 1024 * 1024,
  pdf: 10 * 1024 * 1024,
} as const;

// Magic byte signatures for the allowed types. Multer's mimetype comes from
// the client Content-Type header, which is spoofable, so upload validation
// checks the real bytes of the received buffer instead of trusting it.
interface MagicByteSignature {
  offset: number;
  bytes: Buffer;
}

export const MEDIA_MAGIC_BYTES: Record<AllowedMediaType, MagicByteSignature[]> =
  {
    'image/jpeg': [{ offset: 0, bytes: Buffer.from([0xff, 0xd8, 0xff]) }],
    'image/png': [{ offset: 0, bytes: Buffer.from([0x89, 0x50, 0x4e, 0x47]) }],
    'image/gif': [{ offset: 0, bytes: Buffer.from([0x47, 0x49, 0x46, 0x38]) }],
    // WEBP is a RIFF container with the literal "WEBP" at offset 8.
    'image/webp': [
      { offset: 0, bytes: Buffer.from([0x52, 0x49, 0x46, 0x46]) },
      { offset: 8, bytes: Buffer.from([0x57, 0x45, 0x42, 0x50]) },
    ],
    'application/pdf': [{ offset: 0, bytes: Buffer.from('%PDF-') }],
  };

interface MediaDocument {
  filename: string;
  url: string;
  mime_type: string;
  size: number;
  uploaded_by: string;
  created_at: string;
  updated_at: string;
}

@Injectable()
export class MediaService {
  private readonly bucketPathPrefix = 'media';

  constructor(
    private readonly firebaseService: FirebaseService,
    private readonly mediaRepository: MediaRepository,
  ) {}

  async upload(file: Express.Multer.File, uploadedBy: string): Promise<Media> {
    this.assertAllowedMimeType(file.mimetype);
    this.assertAllowedSize(file.mimetype, file.size);
    this.assertMagicBytesMatch(file);

    // `uploaded_by` always comes from the authenticated token (controller
    // responsibility); any client-provided equivalent is ignored by design.
    const filename = sanitizeFilename(file.originalname);
    const storage = this.firebaseService.getStorage();
    const bucket = storage.bucket();
    const storagePath = `${this.bucketPathPrefix}/${randomUUID()}-${filename}`;

    const storageObject = bucket.file(storagePath);
    await storageObject.save(file.buffer, {
      metadata: { contentType: file.mimetype },
    });
    await storageObject.makePublic();

    const url = `https://storage.googleapis.com/${bucket.name}/${storagePath}`;

    const now = new Date().toISOString();
    const mediaData: MediaDocument = {
      filename,
      url,
      mime_type: file.mimetype,
      size: file.size,
      uploaded_by: uploadedBy,
      created_at: now,
      updated_at: now,
    };

    const id = randomUUID();
    return this.mediaRepository.create(id, mediaData);
  }

  async findAll(
    filters: MediaFilters,
    page: number = 1,
    limit: number = 10,
  ): Promise<PaginationResult<Media>> {
    const sanitizedPage = Math.max(1, page);
    const sanitizedLimit = Math.min(Math.max(1, limit), 100);

    return this.mediaRepository.findAll(filters, sanitizedPage, sanitizedLimit);
  }

  async findById(id: string): Promise<Media> {
    const media = await this.mediaRepository.findById(id);

    if (!media) {
      throw new NotFoundException('Medio no encontrado');
    }

    return media;
  }

  async delete(id: string): Promise<void> {
    // Firestore-first: a 404 is driven by the document; a missing Storage
    // object (orphaned media) must not block document removal.
    const media = await this.mediaRepository.findById(id);

    if (!media) {
      throw new NotFoundException('Medio no encontrado');
    }

    await this.mediaRepository.delete(id);
    await this.deleteStorageObject(media.url);
  }

  private async deleteStorageObject(url: string): Promise<void> {
    const storage = this.firebaseService.getStorage();
    const bucket = storage.bucket();
    const prefix = `https://storage.googleapis.com/${bucket.name}/`;

    if (!url.startsWith(prefix)) {
      return;
    }

    const storagePath = url.slice(prefix.length);
    const storageObject = bucket.file(storagePath);
    const [exists] = await storageObject.exists();

    if (exists) {
      await storageObject.delete();
    }
  }

  private assertAllowedMimeType(mimeType: string): void {
    if (!(ALLOWED_MEDIA_MIME_TYPES as readonly string[]).includes(mimeType)) {
      throw new BadRequestException({
        error: 'Bad Request',
        message: 'El tipo de archivo no está permitido',
        statusCode: 400,
      });
    }
  }
  private assertAllowedSize(mimeType: string, size: number): void {
    const isPdf = mimeType === 'application/pdf';
    const limit = isPdf
      ? MEDIA_SIZE_LIMITS_BYTES.pdf
      : MEDIA_SIZE_LIMITS_BYTES.image;

    if (size > limit) {
      throw new BadRequestException({
        error: 'Bad Request',
        message: 'El archivo excede el tamaño máximo permitido',
        statusCode: 400,
      });
    }
  }

  private assertMagicBytesMatch(file: Express.Multer.File): void {
    const signatures = MEDIA_MAGIC_BYTES[file.mimetype as AllowedMediaType];

    const allMatch = signatures.every((signature) => {
      const declared = file.buffer.subarray(
        signature.offset,
        signature.offset + signature.bytes.length,
      );

      return declared.equals(signature.bytes);
    });

    if (!allMatch) {
      throw new BadRequestException({
        error: 'Bad Request',
        message: 'El tipo de archivo no está permitido',
        statusCode: 400,
      });
    }
  }
}

// Keeps a readable name for the Firestore document while removing any path
// segments and control characters that could enable traversal attacks.
// Rationale for the disable below: removing control characters is the
// deliberate purpose of this sanitization; a malicious upload may smuggle
// them in a filename, but they are never part of a valid one.
function sanitizeFilename(originalName: string): string {
  const basename = originalName.split(/[/\\]/).pop() ?? originalName;

  // eslint-disable-next-line no-control-regex
  return basename.replace(/[\x00-\x1F\x7F]/g, '').trim();
}
