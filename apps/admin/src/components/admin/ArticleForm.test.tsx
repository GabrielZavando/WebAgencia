import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  getAuthHeaders: vi.fn(),
  notifyPublicRebuild: vi.fn(),
}));

vi.mock('@/lib/api-client', () => ({
  apiClient: {
    get: (...args: unknown[]) => mocks.get(...args),
    post: (...args: unknown[]) => mocks.post(...args),
    patch: (...args: unknown[]) => mocks.patch(...args),
  },
  ApiError: class ApiError extends Error {
    type: string;
    status?: number;

    constructor(type: string, message: string, status?: number) {
      super(message);
      this.name = 'ApiError';
      this.type = type;
      this.status = status;
    }
  },
}));

vi.mock('@/lib/auth-headers', () => ({
  getAuthHeaders: () => mocks.getAuthHeaders(),
}));

vi.mock('../../lib/rebuild', () => ({
  notifyPublicRebuild: mocks.notifyPublicRebuild,
}));

import { ArticleForm } from './ArticleForm';
import { notifyPublicRebuild } from '../../lib/rebuild';
import { expectClassTokens } from '../../test-utils/class-names';

const article = {
  id: 'art1',
  title: 'Artículo existente',
  slug: 'articulo-existente',
  content: {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [{ type: 'text', text: 'Contenido existente' }],
      },
    ],
  },
  cover_media_id: null,
  category_id: 'cat1',
  tags: [],
  status: 'published',
  author_id: 'user1',
  created_at: '2026-07-01T00:00:00.000Z',
  updated_at: '2026-07-01T00:00:00.000Z',
};

const categories = [
  { id: 'cat1', name: 'Tecnología', slug: 'tecnologia' },
  { id: 'cat2', name: 'Diseño', slug: 'diseno' },
];

const coverMedia = {
  id: 'media-img-1',
  filename: 'portada.jpg',
  url: 'https://storage.googleapis.com/bucket/media/media-img-1-portada.jpg',
  mime_type: 'image/jpeg',
  size: 1024,
  uploaded_by: 'uid_abc123',
  created_at: '2026-12-01T00:00:00.000Z',
  updated_at: '2026-12-01T00:00:00.000Z',
};

const articleWithCover = {
  ...article,
  cover_media_id: 'media-img-1',
};

const pdfMedia = {
  id: 'media-pdf-1',
  filename: 'guia-seo.pdf',
  url: 'https://storage.googleapis.com/bucket/media/media-pdf-1-guia-seo.pdf',
  mime_type: 'application/pdf',
  size: 2048,
  uploaded_by: 'uid_abc123',
  created_at: '2026-12-02T00:00:00.000Z',
  updated_at: '2026-12-02T00:00:00.000Z',
};

interface JsonNode {
  type?: string;
  text?: string;
  marks?: Array<{ type?: string; attrs?: Record<string, unknown> }>;
  content?: JsonNode[];
}

function findLinkNode(
  node: JsonNode | undefined,
): { text?: string; href?: string } | null {
  if (!node) {
    return null;
  }
  const linkMark = node.marks?.find((mark) => mark.type === 'link');
  if (linkMark) {
    return {
      text: node.text,
      href: linkMark.attrs?.href as string | undefined,
    };
  }
  for (const child of node.content ?? []) {
    const found = findLinkNode(child);
    if (found) {
      return found;
    }
  }
  return null;
}

const LOADING_STATE_CLASSES = [
  'flex',
  'flex-col',
  'items-center',
  'justify-center',
  'py-12',
];
const LOADING_TEXT_CLASSES = ['text-text-muted'];
const LOAD_ERROR_STATE_CLASSES = ['mx-auto', 'max-w-lg', 'space-y-4'];
const DESTRUCTIVE_ALERT_CLASSES = [
  'rounded-lg',
  'border',
  'border-destructive',
  'bg-destructive/10',
  'p-4',
  'text-destructive',
];
const LOAD_ERROR_TEXT_CLASSES = ['font-medium'];
const EDITOR_CLASSES = [
  'ProseMirror',
  'tiptap',
  'tiptap-content',
  'min-h-[240px]',
  'w-full',
  'rounded-md',
  'border',
  'border-border',
  'bg-surface',
  'p-4',
  'text-text',
  'focus:outline-none',
];
const SELECT_CLASSES = [
  'h-9',
  'w-full',
  'rounded-md',
  'border',
  'border-input',
  'bg-transparent',
  'px-3',
  'py-1',
  'text-sm',
  'text-text',
  'shadow-xs',
  'outline-none',
  'focus-visible:border-ring',
  'focus-visible:ring-[3px]',
  'focus-visible:ring-ring/50',
];

describe('ArticleForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAuthHeaders.mockResolvedValue({
      Authorization: 'Bearer test-token',
    });
    mocks.post.mockResolvedValue({ data: article });
    mocks.patch.mockResolvedValue({ data: article });
    mocks.notifyPublicRebuild.mockResolvedValue(undefined);
    mocks.get.mockImplementation((url: unknown) => {
      if (url === '/api/v1/categories') {
        return Promise.resolve({ data: categories });
      }
      if (url === '/api/v1/articles/art1') {
        return Promise.resolve({ data: article });
      }
      return Promise.reject(new Error(`Unexpected GET ${String(url)}`));
    });
  });

  describe('class contracts', () => {
    it('congela las clases del estado de carga', () => {
      mocks.get.mockImplementation(() => new Promise(() => {}));

      render(<ArticleForm articleId="new" />);

      const loadingText = screen.getByText('Cargando artículo...');
      expectClassTokens(loadingText.parentElement!, LOADING_STATE_CLASSES);
      expectClassTokens(loadingText, LOADING_TEXT_CLASSES);
    });

    it('congela las clases del editor y los selects', async () => {
      render(<ArticleForm articleId="new" />);

      const categorySelect = await screen.findByLabelText(/categoría/i);
      const statusSelect = screen.getByLabelText(/estado/i);
      const editor = screen.getByLabelText('Contenido del artículo');

      expectClassTokens(editor, EDITOR_CLASSES);
      expectClassTokens(categorySelect, SELECT_CLASSES);
      expectClassTokens(statusSelect, SELECT_CLASSES);
    });

    it('congela las clases del estado de error de carga', async () => {
      mocks.get.mockRejectedValueOnce(new Error('network down'));

      render(<ArticleForm articleId="new" />);

      const errorText = await screen.findByText(
        'Error al cargar los datos del artículo',
      );
      const alert = errorText.parentElement!;
      const errorState = alert.parentElement!;

      expectClassTokens(errorState, LOAD_ERROR_STATE_CLASSES);
      expectClassTokens(alert, DESTRUCTIVE_ALERT_CLASSES);
      expectClassTokens(errorText, LOAD_ERROR_TEXT_CLASSES);
    });
  });

  it('creates an article in creation mode and sends the Bearer header', async () => {
    const onSuccess = vi.fn();
    render(<ArticleForm articleId="new" onSuccess={onSuccess} />);

    await waitFor(() => {
      expect(screen.getByLabelText(/título/i)).toBeInTheDocument();
      expect(
        screen.getByRole('option', { name: 'Tecnología' }),
      ).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/título/i), {
      target: { value: 'Mi primer artículo' },
    });
    fireEvent.change(screen.getByLabelText(/categoría/i), {
      target: { value: 'cat1' },
    });

    fireEvent.click(screen.getByRole('button', { name: /crear artículo/i }));

    await waitFor(() => {
      expect(mocks.post).toHaveBeenCalledTimes(1);
    });

    expect(mocks.post).toHaveBeenCalledWith(
      '/api/v1/articles',
      expect.objectContaining({
        title: 'Mi primer artículo',
        slug: 'mi-primer-articulo',
        category_id: 'cat1',
        status: 'draft',
        cover_media_id: null,
      }),
      {
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer test-token',
        },
      },
    );
    expect(onSuccess).toHaveBeenCalled();
    expect(notifyPublicRebuild).toHaveBeenCalledTimes(1);
  });

  it('loads and updates an existing article in edit mode', async () => {
    const onSuccess = vi.fn();
    render(<ArticleForm articleId="art1" onSuccess={onSuccess} />);

    await waitFor(() => {
      expect(screen.getByLabelText(/título/i)).toHaveValue(
        'Artículo existente',
      );
    });

    expect(screen.getByLabelText(/slug/i)).toHaveValue('articulo-existente');
    expect(mocks.get).toHaveBeenCalledWith('/api/v1/articles/art1');

    fireEvent.change(screen.getByLabelText(/título/i), {
      target: { value: 'Artículo actualizado' },
    });
    fireEvent.click(screen.getByRole('button', { name: /guardar cambios/i }));

    await waitFor(() => {
      expect(mocks.patch).toHaveBeenCalledTimes(1);
    });

    expect(mocks.patch).toHaveBeenCalledWith(
      '/api/v1/articles/art1',
      expect.objectContaining({
        title: 'Artículo actualizado',
        slug: 'articulo-actualizado',
      }),
      {
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer test-token',
        },
      },
    );
    expect(mocks.post).not.toHaveBeenCalled();
    expect(onSuccess).toHaveBeenCalled();
    expect(notifyPublicRebuild).toHaveBeenCalledTimes(1);
  });

  it('auto-generates the slug from the title until the user edits it', async () => {
    render(<ArticleForm articleId="new" />);

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Nuevo artículo' }),
      ).toBeInTheDocument();
    });

    const titleInput = screen.getByLabelText(/título/i);
    const slugInput = screen.getByLabelText(/slug/i);

    fireEvent.change(titleInput, { target: { value: 'Cómo hacer SEO' } });
    expect(slugInput).toHaveValue('como-hacer-seo');

    fireEvent.change(slugInput, { target: { value: 'slug-personalizado' } });
    fireEvent.change(titleInput, { target: { value: 'Otro título' } });

    expect(slugInput).toHaveValue('slug-personalizado');
  });

  it('keeps the excerpt read-only because it is derived from the content', async () => {
    render(<ArticleForm articleId="new" />);

    await waitFor(() => {
      expect(screen.getByLabelText(/extracto/i)).toBeInTheDocument();
    });

    expect(screen.getByLabelText(/extracto/i)).toHaveAttribute('readonly');
  });

  it('shows an error when the API rejects the save', async () => {
    mocks.post.mockRejectedValueOnce(new Error('El slug ya está en uso'));
    render(<ArticleForm articleId="new" />);

    await waitFor(() => {
      expect(screen.getByLabelText(/título/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/título/i), {
      target: { value: 'Artículo duplicado' },
    });
    fireEvent.click(screen.getByRole('button', { name: /crear artículo/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'El slug ya está en uso',
      );
    });
    expectClassTokens(screen.getByRole('alert'), DESTRUCTIVE_ALERT_CLASSES);
  });

  it('no bloquea el guardado si la notificación de revalidación falla', async () => {
    const onSuccess = vi.fn();
    mocks.notifyPublicRebuild.mockRejectedValueOnce(new Error('rebuild failed'));
    mocks.post.mockResolvedValue({ data: article });
    render(<ArticleForm articleId="new" onSuccess={onSuccess} />);

    await waitFor(() => {
      expect(screen.getByLabelText(/título/i)).toBeInTheDocument();
      expect(
        screen.getByRole('option', { name: 'Tecnología' }),
      ).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/título/i), {
      target: { value: 'Mi primer artículo' },
    });
    fireEvent.change(screen.getByLabelText(/categoría/i), {
      target: { value: 'cat1' },
    });

    fireEvent.click(screen.getByRole('button', { name: /crear artículo/i }));

    await waitFor(() => {
      expect(mocks.post).toHaveBeenCalledTimes(1);
    });

    expect(onSuccess).toHaveBeenCalled();
    expect(notifyPublicRebuild).toHaveBeenCalledTimes(1);
  });

  describe('portada desde la biblioteca de medios', () => {
    const mockMediaLibrary = (): void => {
      mocks.get.mockImplementation((url: unknown) => {
        if (url === '/api/v1/categories') {
          return Promise.resolve({ data: categories });
        }
        if (url === '/api/v1/articles/art1') {
          return Promise.resolve({ data: article });
        }
        if (String(url).startsWith('/api/v1/media?page=')) {
          return Promise.resolve({
            data: [coverMedia],
            meta: { pagination: { page: 1, limit: 10, total: 1 } },
          });
        }
        if (url === '/api/v1/media/media-img-1') {
          return Promise.resolve({ data: coverMedia });
        }
        return Promise.reject(new Error(`Unexpected GET ${String(url)}`));
      });
    };

    it('abre la biblioteca de medios en modo portada', async () => {
      mockMediaLibrary();
      render(<ArticleForm articleId="new" />);

      await waitFor(() => {
        expect(screen.getByLabelText(/título/i)).toBeInTheDocument();
      });

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

      fireEvent.click(
        screen.getByRole('button', { name: /seleccionar portada/i }),
      );

      const dialog = await screen.findByRole('dialog', {
        name: 'Biblioteca de medios',
      });
      expect(dialog).toHaveTextContent(
        'Selecciona una imagen para usarla como portada del artículo.',
      );
    });

    it('envía cover_media_id con el id real del medio seleccionado y muestra la vista previa', async () => {
      mockMediaLibrary();
      render(<ArticleForm articleId="new" />);

      await waitFor(() => {
        expect(screen.getByLabelText(/título/i)).toBeInTheDocument();
      });

      fireEvent.click(
        screen.getByRole('button', { name: /seleccionar portada/i }),
      );

      await waitFor(() => {
        expect(screen.getByAltText('portada.jpg')).toBeInTheDocument();
      });

      fireEvent.click(
        screen.getByRole('button', { name: 'Seleccionar portada.jpg' }),
      );

      // El modal se cierra y la vista previa usa media.url
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      });
      expect(screen.getByAltText('Portada del artículo')).toHaveAttribute(
        'src',
        coverMedia.url,
      );

      fireEvent.change(screen.getByLabelText(/título/i), {
        target: { value: 'Artículo con portada' },
      });
      fireEvent.change(screen.getByLabelText(/categoría/i), {
        target: { value: 'cat1' },
      });
      fireEvent.click(screen.getByRole('button', { name: /crear artículo/i }));

      await waitFor(() => {
        expect(mocks.post).toHaveBeenCalledTimes(1);
      });

      expect(mocks.post).toHaveBeenCalledWith(
        '/api/v1/articles',
        expect.objectContaining({
          cover_media_id: 'media-img-1',
        }),
        expect.anything(),
      );
    });

    it('resuelve la portada precargada en modo edición vía GET /api/v1/media/:id', async () => {
      mockMediaLibrary();
      mocks.get.mockImplementation((url: unknown) => {
        if (url === '/api/v1/categories') {
          return Promise.resolve({ data: categories });
        }
        if (url === '/api/v1/articles/art1') {
          return Promise.resolve({ data: articleWithCover });
        }
        if (url === '/api/v1/media/media-img-1') {
          return Promise.resolve({ data: coverMedia });
        }
        return Promise.reject(new Error(`Unexpected GET ${String(url)}`));
      });

      render(<ArticleForm articleId="art1" />);

      await waitFor(() => {
        expect(screen.getByLabelText(/título/i)).toHaveValue(
          'Artículo existente',
        );
      });

      await waitFor(() => {
        expect(screen.getByAltText('Portada del artículo')).toHaveAttribute(
          'src',
          coverMedia.url,
        );
      });
      expect(mocks.get).toHaveBeenCalledWith('/api/v1/media/media-img-1');
    });

    it('remueve la portada y envía cover_media_id null', async () => {
      mocks.get.mockImplementation((url: unknown) => {
        if (url === '/api/v1/categories') {
          return Promise.resolve({ data: categories });
        }
        if (url === '/api/v1/articles/art1') {
          return Promise.resolve({ data: articleWithCover });
        }
        if (url === '/api/v1/media/media-img-1') {
          return Promise.resolve({ data: coverMedia });
        }
        return Promise.reject(new Error(`Unexpected GET ${String(url)}`));
      });

      render(<ArticleForm articleId="art1" />);

      await waitFor(() => {
        expect(screen.getByAltText('Portada del artículo')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: /remover portada/i }));

      await waitFor(() => {
        expect(screen.queryByAltText('Portada del artículo')).not.toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: /guardar cambios/i }));

      await waitFor(() => {
        expect(mocks.patch).toHaveBeenCalledTimes(1);
      });

      expect(mocks.patch).toHaveBeenCalledWith(
        '/api/v1/articles/art1',
        expect.objectContaining({
          cover_media_id: null,
        }),
        expect.anything(),
      );
    });

    it('muestra un placeholder neutral si la resolución del medio falla y no bloquea el guardado', async () => {
      mocks.get.mockImplementation((url: unknown) => {
        if (url === '/api/v1/categories') {
          return Promise.resolve({ data: categories });
        }
        if (url === '/api/v1/articles/art1') {
          return Promise.resolve({ data: articleWithCover });
        }
        if (url === '/api/v1/media/media-img-1') {
          return Promise.reject(new Error('media not found'));
        }
        return Promise.reject(new Error(`Unexpected GET ${String(url)}`));
      });

      render(<ArticleForm articleId="art1" />);

      await waitFor(() => {
        expect(
          screen.getByText('Vista previa no disponible'),
        ).toBeInTheDocument();
      });
      expect(screen.queryByAltText('Portada del artículo')).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /guardar cambios/i }));

      await waitFor(() => {
        expect(mocks.patch).toHaveBeenCalledTimes(1);
      });

      // El valor existente se preserva aunque la vista previa falle
      expect(mocks.patch).toHaveBeenCalledWith(
        '/api/v1/articles/art1',
        expect.objectContaining({
          cover_media_id: 'media-img-1',
        }),
        expect.anything(),
      );
    });

    describe('controles del modal sin submit implícito del formulario', () => {
      const expectNoArticleSubmit = (
        onSuccess: ReturnType<typeof vi.fn>,
      ): void => {
        expect(mocks.post).not.toHaveBeenCalledWith(
          '/api/v1/articles',
          expect.anything(),
          expect.anything(),
        );
        expect(mocks.patch).not.toHaveBeenCalled();
        expect(onSuccess).not.toHaveBeenCalled();
      };

      const openMediaLibraryInForm = async (
        onSuccess: ReturnType<typeof vi.fn>,
      ): Promise<void> => {
        render(<ArticleForm articleId="new" onSuccess={onSuccess} />);

        await waitFor(() => {
          expect(screen.getByLabelText(/título/i)).toBeInTheDocument();
        });

        // Con título y categoría seteados, un submit implícito sí crearía el draft:
        // hace la aserción "no submit" significativa (no pasa por guardas de validación)
        fireEvent.change(screen.getByLabelText(/título/i), {
          target: { value: 'Artículo con medios' },
        });
        fireEvent.change(screen.getByLabelText(/categoría/i), {
          target: { value: 'cat1' },
        });

        fireEvent.click(
          screen.getByRole('button', { name: /seleccionar portada/i }),
        );

        await screen.findByRole('dialog', { name: 'Biblioteca de medios' });
      };

      it('click en "Subir archivo" abre el input de archivos y no somete el formulario del artículo', async () => {
        mockMediaLibrary();
        const onSuccess = vi.fn();
        const inputClickSpy = vi.spyOn(HTMLInputElement.prototype, 'click');

        try {
          await openMediaLibraryInForm(onSuccess);

          fireEvent.click(
            screen.getByRole('button', { name: /subir archivo/i }),
          );

          expect(inputClickSpy).toHaveBeenCalled();

          // Flush de microtasks: si hubiera submit implícito, el POST a
          // /api/v1/articles ya habría sido registrado por mocks.post
          await new Promise((resolve) => setTimeout(resolve, 0));

          expectNoArticleSubmit(onSuccess);
        } finally {
          inputClickSpy.mockRestore();
        }
      });

      it('click en "Reintentar" refresca el listado y no somete el formulario del artículo', async () => {
        const { ApiError } = await import('@/lib/api-client');
        mocks.get.mockImplementation((url: unknown) => {
          if (url === '/api/v1/categories') {
            return Promise.resolve({ data: categories });
          }
          if (String(url).startsWith('/api/v1/media?page=')) {
            return Promise.reject(
              new ApiError('server', 'Error del servidor', 500),
            );
          }
          return Promise.reject(new Error(`Unexpected GET ${String(url)}`));
        });

        const onSuccess = vi.fn();
        await openMediaLibraryInForm(onSuccess);

        await waitFor(() => {
          expect(screen.getByText('Error del servidor')).toBeInTheDocument();
        });

        mocks.get.mockImplementation((url: unknown) => {
          if (String(url).startsWith('/api/v1/media?page=')) {
            return Promise.resolve({
              data: [coverMedia],
              meta: { pagination: { page: 1, limit: 10, total: 1 } },
            });
          }
          return Promise.reject(new Error(`Unexpected GET ${String(url)}`));
        });

        fireEvent.click(screen.getByRole('button', { name: /reintentar/i }));

        await waitFor(() => {
          expect(screen.getByText('portada.jpg')).toBeInTheDocument();
        });
        expectNoArticleSubmit(onSuccess);
      });

      it('click en "Cargar más" pagina el listado y no somete el formulario del artículo', async () => {
        mocks.get.mockImplementation((url: unknown) => {
          if (url === '/api/v1/categories') {
            return Promise.resolve({ data: categories });
          }
          if (String(url).includes('page=2')) {
            return Promise.resolve({
              data: [pdfMedia],
              meta: { pagination: { page: 2, limit: 10, total: 2 } },
            });
          }
          if (String(url).startsWith('/api/v1/media?page=')) {
            return Promise.resolve({
              data: [coverMedia],
              meta: { pagination: { page: 1, limit: 10, total: 2 } },
            });
          }
          return Promise.reject(new Error(`Unexpected GET ${String(url)}`));
        });

        const onSuccess = vi.fn();
        await openMediaLibraryInForm(onSuccess);

        await waitFor(() => {
          expect(
            screen.getByRole('button', { name: /cargar más/i }),
          ).toBeInTheDocument();
        });

        fireEvent.click(screen.getByRole('button', { name: /cargar más/i }));

        await waitFor(() => {
          expect(screen.getByText('guia-seo.pdf')).toBeInTheDocument();
        });

        // Los medios de la primera página se conservan
        expect(screen.getByText('portada.jpg')).toBeInTheDocument();
        expectNoArticleSubmit(onSuccess);
      });
    });
  });

  describe('adjuntar PDFs como enlaces', () => {
    const mockPdfLibrary = (): void => {
      mocks.get.mockImplementation((url: unknown) => {
        if (url === '/api/v1/categories') {
          return Promise.resolve({ data: categories });
        }
        if (String(url).startsWith('/api/v1/media?page=')) {
          return Promise.resolve({
            data: [pdfMedia],
            meta: { pagination: { page: 1, limit: 10, total: 1 } },
          });
        }
        return Promise.reject(new Error(`Unexpected GET ${String(url)}`));
      });
    };

    it('abre la biblioteca en modo PDF e inserta el enlace en el contenido persistido en el payload', async () => {
      mockPdfLibrary();
      render(<ArticleForm articleId="new" />);

      await waitFor(() => {
        expect(screen.getByLabelText(/título/i)).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: /adjuntar pdf/i }));

      const dialog = await screen.findByRole('dialog', {
        name: 'Biblioteca de medios',
      });
      expect(dialog).toHaveTextContent(
        'Selecciona un PDF para insertarlo como enlace en el contenido.',
      );

      fireEvent.click(
        screen.getByRole('button', { name: 'Seleccionar guia-seo.pdf' }),
      );

      await waitFor(() => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      });

      fireEvent.change(screen.getByLabelText(/título/i), {
        target: { value: 'Artículo con PDF adjunto' },
      });
      fireEvent.change(screen.getByLabelText(/categoría/i), {
        target: { value: 'cat1' },
      });
      fireEvent.click(screen.getByRole('button', { name: /crear artículo/i }));

      await waitFor(() => {
        expect(mocks.post).toHaveBeenCalledTimes(1);
      });

      const payload = mocks.post.mock.calls[0][1] as {
        content: JsonNode;
        [key: string]: unknown;
      };
      const link = findLinkNode(payload.content);

      expect(link).not.toBeNull();
      expect(link?.text).toBe('guia-seo.pdf');
      expect(link?.href).toBe(pdfMedia.url);

      // El adjunto vive dentro del contenido Tiptap, no como campo aparte
      expect(payload).not.toHaveProperty('attachments');
    });
  });
});
