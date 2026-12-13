import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  delete: vi.fn(),
  getAuthHeaders: vi.fn(),
  notifyPublicRebuild: vi.fn(),
}));

vi.mock('@/lib/api-client', () => ({
  apiClient: {
    get: (...args: unknown[]) => mocks.get(...args),
    delete: (...args: unknown[]) => mocks.delete(...args),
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

vi.mock('@/lib/rebuild', () => ({
  notifyPublicRebuild: mocks.notifyPublicRebuild,
}));

import { ArticlesTable } from './ArticlesTable';
import { expectClassTokens } from '../../test-utils/class-names';

const publishedArticle = {
  id: 'a1',
  title: 'Artículo publicado',
  slug: 'articulo-publicado',
  status: 'published',
  created_at: '2026-01-10T00:00:00.000Z',
};

const draftArticle = {
  id: 'a2',
  title: 'Borrador uno',
  slug: 'borrador-uno',
  status: 'draft',
  created_at: '2026-01-15T00:00:00.000Z',
};

const invalidDateArticle = {
  id: 'a3',
  title: 'Fecha inválida',
  slug: 'fecha-invalida',
  status: 'draft',
  created_at: 'not-a-date',
};

/** Default fetch behavior: published and draft responses by status query. */
const mockSuccessfulFetch = (): void => {
  mocks.get.mockImplementation((url: string) => {
    const isPublished = String(url).includes('status=published');
    return Promise.resolve({
      data: isPublished
        ? [publishedArticle, invalidDateArticle]
        : [draftArticle],
    });
  });
};

const openDeleteDialogFor = async (rowTitle: string): Promise<HTMLElement> => {
  const row = screen.getByText(rowTitle).closest('tr')!;
  fireEvent.click(within(row).getByRole('button', { name: /eliminar/i }));
  await waitFor(() => {
    expect(screen.getByText('Confirmar eliminación')).toBeInTheDocument();
  });
  return screen.getByText('Confirmar eliminación').closest('div')!;
};

const confirmDelete = (dialogCard: HTMLElement): void => {
  fireEvent.click(within(dialogCard).getByRole('button', { name: /eliminar/i }));
};

const LOADING_STATE_CLASSES = [
  'flex',
  'flex-col',
  'items-center',
  'justify-center',
  'py-12',
];
const MUTED_TEXT_CLASSES = ['text-text-muted'];
const EMPTY_STATE_CLASSES = [
  'flex',
  'flex-col',
  'items-center',
  'justify-center',
  'gap-4',
  'py-12',
];
const TABLE_SHELL_CLASSES = [
  'rounded-xl',
  'border',
  'bg-card',
  'text-card-foreground',
  'shadow',
];
const DESTRUCTIVE_ALERT_CLASSES = [
  'rounded-lg',
  'border',
  'border-destructive',
  'bg-destructive/10',
  'p-4',
  'text-destructive',
];
const DIALOG_OVERLAY_CLASSES = [
  'fixed',
  'inset-0',
  'z-50',
  'flex',
  'items-center',
  'justify-center',
  'bg-black/50',
  'backdrop-blur-sm',
];
const DIALOG_CARD_CLASSES = [
  'mx-4',
  'w-full',
  'max-w-md',
  'rounded-xl',
  'border',
  'border-border',
  'bg-card',
  'p-6',
  'shadow-xl',
];
const DIALOG_TITLE_CLASSES = ['mb-4', 'font-semibold', 'text-text'];
const DIALOG_TEXT_CLASSES = ['mb-6', 'text-sm', 'text-text-secondary'];

describe('ArticlesTable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAuthHeaders.mockResolvedValue({
      Authorization: 'Bearer test-token',
    });
    mocks.delete.mockResolvedValue(undefined);
    mocks.notifyPublicRebuild.mockResolvedValue(undefined);
  });

  describe('loading', () => {
    it('muestra el estado de carga mientras obtiene los artículos', () => {
      mocks.get.mockImplementation(() => new Promise(() => {}));

      render(<ArticlesTable />);

      const loadingText = screen.getByText('Cargando artículos...');
      expect(loadingText).toBeInTheDocument();
      expectClassTokens(loadingText.parentElement!, LOADING_STATE_CLASSES);
      expectClassTokens(loadingText, MUTED_TEXT_CLASSES);
    });

    it('no muestra carga inicial cuando recibe initialArticles', async () => {
      mockSuccessfulFetch();

      render(<ArticlesTable initialArticles={[publishedArticle]} />);

      // initialArticles pinta la tabla antes del fetch; tras resolver,
      // la tabla sigue visible sin pasar por el estado vacío.
      await waitFor(() => {
        expect(screen.getByText('Artículo publicado')).toBeInTheDocument();
      });
      expect(mocks.get).toHaveBeenCalledTimes(2);
    });
  });

  describe('data fetching', () => {
    it('consulta publicados y borradores con Authorization Bearer', async () => {
      mockSuccessfulFetch();

      render(<ArticlesTable />);

      await waitFor(() => {
        expect(screen.getByText('Artículo publicado')).toBeInTheDocument();
      });

      expect(mocks.get).toHaveBeenCalledTimes(2);
      expect(mocks.get).toHaveBeenCalledWith(
        expect.stringContaining('status=published'),
        expect.objectContaining({
          headers: { Authorization: 'Bearer test-token' },
        }),
      );
      expect(mocks.get).toHaveBeenCalledWith(
        expect.stringContaining('status=draft'),
        expect.objectContaining({
          headers: { Authorization: 'Bearer test-token' },
        }),
      );
    });

    it('renderiza filas con título, slug, badges y orden por fecha', async () => {
      mockSuccessfulFetch();

      render(<ArticlesTable />);

      await waitFor(() => {
        expect(screen.getByText('Borrador uno')).toBeInTheDocument();
      });

      const rows = screen.getAllByRole('row');
      expectClassTokens(screen.getByRole('table').parentElement!, TABLE_SHELL_CLASSES);
      // Header + 3 filas; orden desc por created_at (string):
      // 'not-a-date' > '2026-01-15' > '2026-01-10'
      expect(rows).toHaveLength(4);
      expect(within(rows[1]).getByText('Fecha inválida')).toBeInTheDocument();
      expect(within(rows[1]).getByText('—')).toBeInTheDocument();
      expect(within(rows[2]).getByText('Borrador uno')).toBeInTheDocument();
      expect(within(rows[2]).getByText('Borrador')).toBeInTheDocument();
      expect(within(rows[3]).getByText('Artículo publicado')).toBeInTheDocument();
      expect(within(rows[3]).getByText('Publicado')).toBeInTheDocument();
      expect(within(rows[3]).getByText(/2026/)).toBeInTheDocument();
      expect(
        screen.getAllByRole('link', { name: /editar/i }),
      ).toHaveLength(3);
    });
  });

  describe('error states', () => {
    it('muestra el mensaje del ApiError con botón Reintentar', async () => {
      const { ApiError } = await import('@/lib/api-client');
      mocks.get.mockRejectedValue(new ApiError('server', 'Error del servidor', 500));

      render(<ArticlesTable />);

      await waitFor(() => {
        expect(screen.getByText('Error del servidor')).toBeInTheDocument();
      });
      expect(
        screen.getByRole('button', { name: /reintentar/i }),
      ).toBeInTheDocument();

      // Reintentar triggers a successful refetch ending in the empty state
      mocks.get.mockResolvedValue({ data: [] });
      fireEvent.click(screen.getByRole('button', { name: /reintentar/i }));

      await waitFor(() => {
        expect(screen.getByText('No hay artículos aún.')).toBeInTheDocument();
      });
    });

    it('muestra mensaje genérico para errores que no son ApiError', async () => {
      mocks.get.mockRejectedValue(new Error('network down'));

      render(<ArticlesTable />);

      await waitFor(() => {
        expect(
          screen.getByText('Error al cargar los artículos'),
        ).toBeInTheDocument();
      });
    });

    it('muestra banner de error inline cuando falla la actualización con datos', async () => {
      mockSuccessfulFetch();

      render(<ArticlesTable />);

      await waitFor(() => {
        expect(screen.getByText('Artículo publicado')).toBeInTheDocument();
      });

      const { ApiError } = await import('@/lib/api-client');
      mocks.get.mockRejectedValue(new ApiError('server', 'Error al actualizar', 500));
      fireEvent.click(screen.getByRole('button', { name: /actualizar/i }));

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent(
          'Error al actualizar',
        );
      });
      // La tabla persiste junto al banner
      expect(screen.getByText('Artículo publicado')).toBeInTheDocument();
      expectClassTokens(screen.getByRole('alert'), DESTRUCTIVE_ALERT_CLASSES);
    });
  });

  describe('empty state', () => {
    it('muestra el estado vacío con acceso al formulario', async () => {
      mocks.get.mockResolvedValue({ data: [] });

      render(<ArticlesTable />);

      await waitFor(() => {
        expect(screen.getByText('No hay artículos aún.')).toBeInTheDocument();
      });
      const emptyText = screen.getByText('No hay artículos aún.');
      expectClassTokens(emptyText.parentElement!, EMPTY_STATE_CLASSES);
      expectClassTokens(emptyText, MUTED_TEXT_CLASSES);
      expect(
        screen.getByRole('link', { name: /crear primer artículo/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('link', { name: /nuevo artículo/i }),
      ).toBeInTheDocument();
    });
  });

  describe('delete confirmation', () => {
    it('cierra el diálogo al pulsar Cancelar', async () => {
      mockSuccessfulFetch();

      render(<ArticlesTable />);

      await waitFor(() => {
        expect(screen.getByText('Artículo publicado')).toBeInTheDocument();
      });

      const dialogCard = await openDeleteDialogFor('Artículo publicado');

      fireEvent.click(within(dialogCard).getByRole('button', { name: /cancelar/i }));

      await waitFor(() => {
        expect(
          screen.queryByText('Confirmar eliminación'),
        ).not.toBeInTheDocument();
      });
    });

    it('cierra el diálogo al hacer click en el backdrop', async () => {
      mockSuccessfulFetch();

      render(<ArticlesTable />);

      await waitFor(() => {
        expect(screen.getByText('Artículo publicado')).toBeInTheDocument();
      });

      const dialogCard = await openDeleteDialogFor('Artículo publicado');
      const overlay = dialogCard.parentElement!;
      const dialogTitle = screen.getByText('Confirmar eliminación');
      const dialogText = screen.getByText(
        '¿Estás seguro de que deseas eliminar este artículo? Esta acción no se puede deshacer.',
      );

      expectClassTokens(overlay, DIALOG_OVERLAY_CLASSES);
      expectClassTokens(dialogCard, DIALOG_CARD_CLASSES);
      expectClassTokens(dialogTitle, DIALOG_TITLE_CLASSES);
      expectClassTokens(dialogText, DIALOG_TEXT_CLASSES);
      fireEvent.click(overlay);

      await waitFor(() => {
        expect(
          screen.queryByText('Confirmar eliminación'),
        ).not.toBeInTheDocument();
      });
    });
  });

  describe('delete execution', () => {
    it('elimina con Authorization Bearer, remueve la fila y notifica rebuild', async () => {
      mockSuccessfulFetch();

      render(<ArticlesTable />);

      await waitFor(() => {
        expect(screen.getByText('Artículo publicado')).toBeInTheDocument();
      });

      const dialogCard = await openDeleteDialogFor('Artículo publicado');
      confirmDelete(dialogCard);

      await waitFor(() => {
        expect(mocks.delete).toHaveBeenCalledWith(
          '/api/v1/articles/a1',
          expect.objectContaining({
            headers: { Authorization: 'Bearer test-token' },
          }),
        );
      });

      await waitFor(() => {
        expect(
          screen.queryByText('Confirmar eliminación'),
        ).not.toBeInTheDocument();
      });
      await waitFor(() => {
        expect(
          screen.queryByText('Artículo publicado'),
        ).not.toBeInTheDocument();
      });
      expect(mocks.notifyPublicRebuild).toHaveBeenCalledTimes(1);
    });

    it('muestra Eliminando... con el botón deshabilitado durante el delete', async () => {
      mockSuccessfulFetch();

      render(<ArticlesTable />);

      await waitFor(() => {
        expect(screen.getByText('Artículo publicado')).toBeInTheDocument();
      });

      let resolveDelete!: () => void;
      mocks.delete.mockImplementation(
        () => new Promise<void>((resolve) => (resolveDelete = resolve)),
      );

      const dialogCard = await openDeleteDialogFor('Artículo publicado');
      confirmDelete(dialogCard);

      // El delete se ejecuta tras await getAuthHeaders: esperar a que el
      // executor del mock asigne el resolver antes de continuar.
      await waitFor(() => {
        expect(resolveDelete).toBeTruthy();
      });

      const deletingButton = within(dialogCard).getByRole('button', {
        name: /eliminando/i,
      });
      expect(deletingButton).toBeDisabled();

      resolveDelete();

      await waitFor(() => {
        expect(
          screen.queryByText('Confirmar eliminación'),
        ).not.toBeInTheDocument();
      });
    });

    it('muestra el mensaje del ApiError cuando falla el delete', async () => {
      mockSuccessfulFetch();

      render(<ArticlesTable />);

      await waitFor(() => {
        expect(screen.getByText('Artículo publicado')).toBeInTheDocument();
      });

      const { ApiError } = await import('@/lib/api-client');
      mocks.delete.mockRejectedValue(
        new ApiError('server', 'Error al eliminar del servidor', 500),
      );

      const dialogCard = await openDeleteDialogFor('Artículo publicado');
      confirmDelete(dialogCard);

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent(
          'Error al eliminar del servidor',
        );
      });
    });

    it('muestra mensaje genérico cuando el delete falla sin ApiError', async () => {
      mockSuccessfulFetch();

      render(<ArticlesTable />);

      await waitFor(() => {
        expect(screen.getByText('Artículo publicado')).toBeInTheDocument();
      });

      mocks.delete.mockRejectedValue(new Error('boom'));

      const dialogCard = await openDeleteDialogFor('Artículo publicado');
      confirmDelete(dialogCard);

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent(
          'Error al eliminar el artículo',
        );
      });
    });
  });
});
