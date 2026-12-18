import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import {
  ArticlesRepository,
  PaginationResult,
  ArticleFilters,
} from './articles.repository';
import { MediaRepository } from '../media/media.repository';
import { Article } from './entities/article.entity';
import { CreateArticleDto, ArticleStatus } from './dto/create-article.dto';
import { UpdateArticleDto } from './dto/update-article.dto';

@Injectable()
export class ArticlesService {
  // Legacy articles stored a raw http(s) URL in cover_media_id before the
  // media library existed; those values pass through as the cover (D4).
  private static readonly HTTP_URL_PATTERN = /^https?:\/\//i;

  constructor(
    private readonly articlesRepository: ArticlesRepository,
    private readonly mediaRepository: MediaRepository,
  ) {}

  /**
   * Composes the derived `cover_url` (response-only, design D5) onto each
   * article: media id -> media document URL (one deduplicated batch lookup
   * for the whole set), legacy http(s) value passes through, anything else
   * (null or deleted media) resolves to null.
   */
  private async withCoverUrls(articles: Article[]): Promise<Article[]> {
    const mediaIds = new Set<string>();
    for (const article of articles) {
      const cover = article.cover_media_id;
      if (cover && !ArticlesService.HTTP_URL_PATTERN.test(cover)) {
        mediaIds.add(cover);
      }
    }

    let urlById = new Map<string, string>();
    if (mediaIds.size > 0) {
      const mediaDocs = await this.mediaRepository.findByIds([...mediaIds]);
      urlById = new Map(mediaDocs.map((media) => [media.id, media.url]));
    }

    return articles.map((article) => ({
      ...article,
      cover_url: this.resolveCoverUrl(article.cover_media_id, urlById),
    }));
  }

  private async withCoverUrl(article: Article): Promise<Article> {
    const [enriched] = await this.withCoverUrls([article]);
    return enriched;
  }

  private resolveCoverUrl(
    coverMediaId: string | null,
    urlById: Map<string, string>,
  ): string | null {
    if (!coverMediaId) {
      return null;
    }
    if (ArticlesService.HTTP_URL_PATTERN.test(coverMediaId)) {
      return coverMediaId;
    }
    return urlById.get(coverMediaId) ?? null;
  }

  async findAll(
    filters: ArticleFilters,
    page: number = 1,
    limit: number = 10,
  ): Promise<PaginationResult<Article>> {
    const sanitizedPage = Math.max(1, page);
    const sanitizedLimit = Math.min(Math.max(1, limit), 100);

    const result = await this.articlesRepository.findAll(
      filters,
      sanitizedPage,
      sanitizedLimit,
    );

    return { ...result, data: await this.withCoverUrls(result.data) };
  }

  async findByIdOrSlug(
    idOrSlug: string,
    options?: { includeUnpublished?: boolean },
  ): Promise<Article> {
    let article = await this.articlesRepository.findById(idOrSlug);

    if (!article) {
      article = await this.articlesRepository.findBySlug(idOrSlug);
    }

    // Published-only unless the caller is explicitly privileged (the
    // controller translates admin/editor into that flag, design D2).
    // A 404 (not 403) keeps drafts indistinguishable from missing articles.
    if (
      !article ||
      (!options?.includeUnpublished && article.status !== 'published')
    ) {
      throw new NotFoundException({
        error: 'Not Found',
        message: 'Artículo no encontrado',
        statusCode: 404,
      });
    }

    return this.withCoverUrl(article);
  }

  async findPublishedBySlug(slug: string): Promise<Article> {
    const article = await this.articlesRepository.findBySlug(
      slug.trim().toLowerCase(),
    );

    if (!article || article.status !== 'published') {
      throw new NotFoundException({
        error: 'Not Found',
        message: 'Artículo no encontrado',
        statusCode: 404,
      });
    }

    return this.withCoverUrl(article);
  }

  async create(
    createArticleDto: CreateArticleDto,
    authorId: string,
  ): Promise<Article> {
    const slugExists = await this.articlesRepository.existsBySlug(
      createArticleDto.slug,
    );

    if (slugExists) {
      throw new ConflictException({
        error: 'Conflict',
        message: 'El slug ya está en uso',
        statusCode: 409,
      });
    }

    const created = await this.articlesRepository.create(
      createArticleDto,
      authorId,
      {
        // Creating directly as published is a publish event (design D3).
        setPublishedAt: createArticleDto.status === ArticleStatus.PUBLISHED,
      },
    );

    return this.withCoverUrl(created);
  }

  async update(
    id: string,
    updateArticleDto: UpdateArticleDto,
  ): Promise<Article> {
    const article = await this.articlesRepository.findById(id);

    if (!article) {
      throw new NotFoundException({
        error: 'Not Found',
        message: 'Artículo no encontrado',
        statusCode: 404,
      });
    }

    if (updateArticleDto.slug && updateArticleDto.slug !== article.slug) {
      const slugExists = await this.articlesRepository.existsBySlug(
        updateArticleDto.slug,
      );

      if (slugExists) {
        throw new ConflictException({
          error: 'Conflict',
          message: 'El slug ya está en uso',
          statusCode: 409,
        });
      }
    }

    // The entity stores status as a plain string union while the DTO uses
    // the ArticleStatus enum; normalize once so the comparison stays
    // rule-compliant (no-unsafe-enum-comparison).
    const previousStatus = article.status as ArticleStatus;

    const updated = await this.articlesRepository.update(id, updateArticleDto, {
      // Stamping happens only on the draft->published transition; an
      // already-published article keeps its original published_at, and
      // unpublishing preserves it (design D3).
      setPublishedAt:
        updateArticleDto.status === ArticleStatus.PUBLISHED &&
        previousStatus === ArticleStatus.DRAFT,
    });

    return this.withCoverUrl(updated);
  }

  async delete(id: string): Promise<void> {
    const article = await this.articlesRepository.findById(id);

    if (!article) {
      throw new NotFoundException({
        error: 'Not Found',
        message: 'Artículo no encontrado',
        statusCode: 404,
      });
    }

    await this.articlesRepository.delete(id);
  }
}
