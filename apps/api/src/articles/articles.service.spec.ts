import { Test, TestingModule } from '@nestjs/testing';
import { ArticlesService } from './articles.service';
import { ArticlesRepository } from './articles.repository';
import { MediaRepository } from '../media/media.repository';
import { Media } from '../media/entities/media.entity';
import { NotFoundException, ConflictException } from '@nestjs/common';
import { CreateArticleDto, ArticleStatus } from './dto/create-article.dto';
import { TiptapJSON } from '../shared/types/tiptap';

describe('ArticlesService', () => {
  let service: ArticlesService;
  let repository: ArticlesRepository;
  let mediaRepository: MediaRepository;

  const mockTiptapContent: TiptapJSON = {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: 'Test content',
          },
        ],
      },
    ],
  };

  const mockArticle = {
    id: 'article-123',
    title: 'Test Article',
    slug: 'test-article',
    content: mockTiptapContent,
    cover_media_id: 'https://example.com/cover.jpg',
    category_id: 'cat-123',
    tags: ['test', 'article'],
    status: 'published' as const,
    author_id: 'author-123',
    created_at: '2024-01-01T00:00:00.000Z',
    updated_at: '2024-01-01T00:00:00.000Z',
    published_at: '2024-01-01T00:00:00.000Z',
  };

  // Read model after cover enrichment (design D4): the legacy http(s)
  // cover_media_id passes through as the derived cover_url.
  const mockArticleWithCover = {
    ...mockArticle,
    cover_url: mockArticle.cover_media_id,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ArticlesService,
        {
          provide: ArticlesRepository,
          useValue: {
            findAll: jest.fn(),
            findById: jest.fn(),
            findBySlug: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
            existsBySlug: jest.fn(),
          },
        },
        {
          provide: MediaRepository,
          useValue: {
            findByIds: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<ArticlesService>(ArticlesService);
    repository = module.get<ArticlesRepository>(ArticlesRepository);
    mediaRepository = module.get<MediaRepository>(MediaRepository);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should return paginated articles', async () => {
      const paginatedResult = {
        data: [mockArticle],
        total: 1,
        page: 1,
        limit: 10,
      };

      jest.spyOn(repository, 'findAll').mockResolvedValue(paginatedResult);

      const result = await service.findAll(
        { status: ArticleStatus.PUBLISHED },
        1,
        10,
      );

      expect(result).toEqual({
        ...paginatedResult,
        data: [mockArticleWithCover],
      });
      expect(repository.findAll).toHaveBeenCalledWith(
        { status: 'published' },
        1,
        10,
      );
    });

    it('should cap limit at 100', async () => {
      const paginatedResult = {
        data: [],
        total: 0,
        page: 1,
        limit: 100,
      };

      jest.spyOn(repository, 'findAll').mockResolvedValue(paginatedResult);

      await service.findAll({ status: ArticleStatus.PUBLISHED }, 1, 200);

      expect(repository.findAll).toHaveBeenCalledWith(
        { status: 'published' },
        1,
        100,
      );
    });
  });

  describe('findByIdOrSlug', () => {
    it('should return article when found by ID', async () => {
      jest.spyOn(repository, 'findById').mockResolvedValue(mockArticle);

      const result = await service.findByIdOrSlug('article-123');

      expect(result).toEqual(mockArticleWithCover);
    });

    it('should return article when found by slug', async () => {
      jest.spyOn(repository, 'findById').mockResolvedValue(null);
      jest.spyOn(repository, 'findBySlug').mockResolvedValue(mockArticle);

      const result = await service.findByIdOrSlug('test-article');

      expect(result).toEqual(mockArticleWithCover);
    });

    it('should throw NotFoundException when not found', async () => {
      jest.spyOn(repository, 'findById').mockResolvedValue(null);
      jest.spyOn(repository, 'findBySlug').mockResolvedValue(null);

      await expect(service.findByIdOrSlug('non-existent')).rejects.toThrow(
        NotFoundException,
      );
    });

    // Change fix-public-article-read-model (task 4.1, RED first): reads
    // default to published-only and only privileged callers (controller
    // translates the role, design D2) may include drafts. Task 4.2 adds
    // the options parameter to findByIdOrSlug; until then the options
    // call goes through this local bridge type.
    const findByIdOrSlugIncludingUnpublished = (
      idOrSlug: string,
    ): Promise<typeof mockArticle> =>
      (
        service.findByIdOrSlug as unknown as (
          idOrSlug: string,
          options: { includeUnpublished: boolean },
        ) => Promise<typeof mockArticle>
      )(idOrSlug, { includeUnpublished: true });

    it('throws for a draft when unpublished reads are not included', async () => {
      jest.spyOn(repository, 'findById').mockResolvedValue({
        ...mockArticle,
        status: 'draft' as const,
        published_at: null,
      });

      await expect(service.findByIdOrSlug('article-123')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('returns a draft when unpublished reads are included', async () => {
      const draftArticle = {
        ...mockArticle,
        status: 'draft' as const,
        published_at: null,
      };
      jest.spyOn(repository, 'findById').mockResolvedValue(draftArticle);

      await expect(
        findByIdOrSlugIncludingUnpublished('article-123'),
      ).resolves.toEqual({
        ...draftArticle,
        cover_url: draftArticle.cover_media_id,
      });
    });
  });

  describe('findPublishedBySlug', () => {
    it('returns a published article by slug', async () => {
      jest.spyOn(repository, 'findBySlug').mockResolvedValue(mockArticle);

      const result = await service.findPublishedBySlug('test-article');

      expect(repository.findBySlug).toHaveBeenCalledWith('test-article');
      expect(result).toEqual(mockArticleWithCover);
    });

    it('throws NotFoundException for a draft article', async () => {
      jest.spyOn(repository, 'findBySlug').mockResolvedValue({
        ...mockArticle,
        status: 'draft',
      });

      await expect(service.findPublishedBySlug('test-article')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('throws NotFoundException when the slug does not exist', async () => {
      jest.spyOn(repository, 'findBySlug').mockResolvedValue(null);

      await expect(service.findPublishedBySlug('non-existent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    const createDto: CreateArticleDto = {
      title: 'New Article',
      slug: 'new-article',
      content: {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'New content',
              },
            ],
          },
        ],
      },
      cover_media_id: 'https://example.com/new-cover.jpg',
      category_id: 'cat-123',
      tags: ['new'],
      status: ArticleStatus.PUBLISHED,
    };

    it('should create article successfully', async () => {
      jest.spyOn(repository, 'existsBySlug').mockResolvedValue(false);
      jest.spyOn(repository, 'create').mockResolvedValue({
        ...mockArticle,
        ...createDto,
      });

      const result = await service.create(createDto, 'author-123');

      expect(result.title).toBe(createDto.title);
      expect(repository.existsBySlug).toHaveBeenCalledWith(createDto.slug);
    });

    it('should throw ConflictException when slug already exists', async () => {
      jest.spyOn(repository, 'existsBySlug').mockResolvedValue(true);

      await expect(service.create(createDto, 'author-123')).rejects.toThrow(
        ConflictException,
      );
    });

    it('forwards the publish flag when creating a published article', async () => {
      jest.spyOn(repository, 'existsBySlug').mockResolvedValue(false);
      jest.spyOn(repository, 'create').mockResolvedValue({
        ...mockArticle,
        ...createDto,
      });

      await service.create(createDto, 'author-123');

      expect(repository.create).toHaveBeenCalledWith(createDto, 'author-123', {
        setPublishedAt: true,
      });
    });

    it('forwards a false publish flag when creating a draft', async () => {
      const draftDto: CreateArticleDto = {
        ...createDto,
        status: ArticleStatus.DRAFT,
      };
      jest.spyOn(repository, 'existsBySlug').mockResolvedValue(false);
      jest.spyOn(repository, 'create').mockResolvedValue({
        ...mockArticle,
        ...draftDto,
      });

      await service.create(draftDto, 'author-123');

      expect(repository.create).toHaveBeenCalledWith(draftDto, 'author-123', {
        setPublishedAt: false,
      });
    });
  });

  describe('update', () => {
    it('should update article successfully', async () => {
      jest.spyOn(repository, 'findById').mockResolvedValue(mockArticle);
      jest.spyOn(repository, 'existsBySlug').mockResolvedValue(false);
      jest.spyOn(repository, 'update').mockResolvedValue({
        ...mockArticle,
        title: 'Updated Title',
      });

      const result = await service.update('article-123', {
        title: 'Updated Title',
      });

      expect(result.title).toBe('Updated Title');
    });

    it('should throw NotFoundException when article not found', async () => {
      jest.spyOn(repository, 'findById').mockResolvedValue(null);

      await expect(
        service.update('non-existent', { title: 'Test' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException when new slug already exists', async () => {
      jest.spyOn(repository, 'findById').mockResolvedValue(mockArticle);
      jest.spyOn(repository, 'existsBySlug').mockResolvedValue(true);

      await expect(
        service.update('article-123', { slug: 'existing-slug' }),
      ).rejects.toThrow(ConflictException);
    });

    it('passes the publish flag on a draft to published transition', async () => {
      jest
        .spyOn(repository, 'findById')
        .mockResolvedValue({ ...mockArticle, status: 'draft' as const });
      jest.spyOn(repository, 'update').mockResolvedValue(mockArticle);

      await service.update('article-123', { status: ArticleStatus.PUBLISHED });

      expect(repository.update).toHaveBeenCalledWith(
        'article-123',
        { status: ArticleStatus.PUBLISHED },
        { setPublishedAt: true },
      );
    });

    it('does not set the publish flag when the article is already published', async () => {
      jest.spyOn(repository, 'findById').mockResolvedValue(mockArticle);
      jest.spyOn(repository, 'update').mockResolvedValue(mockArticle);

      await service.update('article-123', { status: ArticleStatus.PUBLISHED });

      expect(repository.update).toHaveBeenCalledWith(
        'article-123',
        { status: ArticleStatus.PUBLISHED },
        { setPublishedAt: false },
      );
    });

    it('does not set the publish flag when unpublishing', async () => {
      jest.spyOn(repository, 'findById').mockResolvedValue(mockArticle);
      jest.spyOn(repository, 'update').mockResolvedValue({
        ...mockArticle,
        status: 'draft' as const,
      });

      await service.update('article-123', { status: ArticleStatus.DRAFT });

      expect(repository.update).toHaveBeenCalledWith(
        'article-123',
        { status: ArticleStatus.DRAFT },
        { setPublishedAt: false },
      );
    });
  });

  describe('cover resolution (cover_url)', () => {
    // Change fix-public-article-read-model (task 6.2, RED first): every
    // read path composes the derived cover_url (design D4/D5).
    const mockMediaDoc: Media = {
      id: 'media-1',
      filename: 'portada.jpg',
      url: 'https://storage.googleapis.com/bucket/media/media-1-portada.jpg',
      mime_type: 'image/jpeg',
      size: 1024,
      uploaded_by: 'uid_abc123',
      created_at: '2026-12-13T00:00:00.000Z',
      updated_at: '2026-12-13T00:00:00.000Z',
    };

    const articleWithMediaCover = {
      ...mockArticle,
      cover_media_id: 'media-1',
    };

    it('resolves cover_url for a single article by id', async () => {
      jest
        .spyOn(repository, 'findById')
        .mockResolvedValue(articleWithMediaCover);
      jest
        .spyOn(mediaRepository, 'findByIds')
        .mockResolvedValue([mockMediaDoc]);

      const result = await service.findByIdOrSlug('article-123');

      expect(mediaRepository.findByIds).toHaveBeenCalledWith(['media-1']);
      expect(result.cover_url).toBe(mockMediaDoc.url);
    });

    it('resolves cover_url for the by-slug detail', async () => {
      jest
        .spyOn(repository, 'findBySlug')
        .mockResolvedValue(articleWithMediaCover);
      jest
        .spyOn(mediaRepository, 'findByIds')
        .mockResolvedValue([mockMediaDoc]);

      const result = await service.findPublishedBySlug('test-article');

      expect(mediaRepository.findByIds).toHaveBeenCalledWith(['media-1']);
      expect(result.cover_url).toBe(mockMediaDoc.url);
    });

    it('passes through legacy http covers without a media lookup', async () => {
      // mockArticle already carries a legacy http(s) cover value.
      jest.spyOn(repository, 'findById').mockResolvedValue(mockArticle);

      const result = await service.findByIdOrSlug('article-123');

      expect(mediaRepository.findByIds).not.toHaveBeenCalled();
      expect(result.cover_url).toBe(mockArticle.cover_media_id);
    });

    it('returns null cover_url when the media document is missing', async () => {
      jest
        .spyOn(repository, 'findById')
        .mockResolvedValue(articleWithMediaCover);
      jest.spyOn(mediaRepository, 'findByIds').mockResolvedValue([]);

      const result = await service.findByIdOrSlug('article-123');

      expect(result.cover_url).toBeNull();
    });

    it('returns null cover_url when the article has no cover', async () => {
      jest
        .spyOn(repository, 'findById')
        .mockResolvedValue({ ...mockArticle, cover_media_id: null });

      const result = await service.findByIdOrSlug('article-123');

      expect(mediaRepository.findByIds).not.toHaveBeenCalled();
      expect(result.cover_url).toBeNull();
    });

    it('deduplicates media lookups across the list into one findByIds call', async () => {
      jest.spyOn(repository, 'findAll').mockResolvedValue({
        data: [
          articleWithMediaCover,
          { ...articleWithMediaCover, id: 'article-124' },
          { ...mockArticle, cover_media_id: 'media-2' },
        ],
        total: 3,
        page: 1,
        limit: 10,
      });
      jest
        .spyOn(mediaRepository, 'findByIds')
        .mockResolvedValue([mockMediaDoc]);

      const result = await service.findAll(
        { status: ArticleStatus.PUBLISHED },
        1,
        10,
      );

      expect(mediaRepository.findByIds).toHaveBeenCalledTimes(1);
      expect(mediaRepository.findByIds).toHaveBeenCalledWith([
        'media-1',
        'media-2',
      ]);
      expect(result.data[0].cover_url).toBe(mockMediaDoc.url);
      expect(result.data[1].cover_url).toBe(mockMediaDoc.url);
      expect(result.data[2].cover_url).toBeNull();
    });

    it('resolves cover_url on create responses', async () => {
      const createDto: CreateArticleDto = {
        title: 'New Article',
        slug: 'new-article',
        content: mockTiptapContent,
        cover_media_id: 'media-1',
        category_id: 'cat-123',
        status: ArticleStatus.PUBLISHED,
      };
      jest.spyOn(repository, 'existsBySlug').mockResolvedValue(false);
      jest
        .spyOn(repository, 'create')
        .mockResolvedValue({ ...mockArticle, ...createDto });
      jest
        .spyOn(mediaRepository, 'findByIds')
        .mockResolvedValue([mockMediaDoc]);

      const result = await service.create(createDto, 'author-123');

      expect(result.cover_url).toBe(mockMediaDoc.url);
    });

    it('resolves cover_url on update responses', async () => {
      jest.spyOn(repository, 'findById').mockResolvedValue(mockArticle);
      jest.spyOn(repository, 'update').mockResolvedValue({
        ...mockArticle,
        title: 'Updated Title',
        cover_media_id: 'media-1',
      });
      jest
        .spyOn(mediaRepository, 'findByIds')
        .mockResolvedValue([mockMediaDoc]);

      const result = await service.update('article-123', {
        title: 'Updated Title',
        cover_media_id: 'media-1',
      });

      expect(result.cover_url).toBe(mockMediaDoc.url);
    });
  });

  describe('delete', () => {
    it('should delete article successfully', async () => {
      jest.spyOn(repository, 'findById').mockResolvedValue(mockArticle);
      jest.spyOn(repository, 'delete').mockResolvedValue(undefined);

      await service.delete('article-123');

      expect(repository.delete).toHaveBeenCalledWith('article-123');
    });

    it('should throw NotFoundException when article not found', async () => {
      jest.spyOn(repository, 'findById').mockResolvedValue(null);

      await expect(service.delete('non-existent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
