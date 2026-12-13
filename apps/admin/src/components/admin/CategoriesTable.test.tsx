import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  getAuthHeaders: vi.fn(),
  notifyPublicRebuild: vi.fn(),
  fetch: vi.fn(),
}));

vi.mock('@/lib/api-client', () => ({
  apiClient: {
    get: (...args: unknown[]) => mocks.get(...args),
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

vi.stubGlobal('fetch', mocks.fetch);

import { CategoriesTable } from './CategoriesTable';
import { expectClassTokens } from '../../test-utils/class-names';

const categories = [
  {
    id: 'cat1',
    name: 'Tecnología',
    slug: 'tecnologia',
    description: null,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat2',
    name: 'Diseño',
    slug: 'diseno',
    description: 'Creatividad y arte',
    created_at: '2026-01-02T00:00:00.000Z',
    updated_at: '2026-01-02T00:00:00.000Z',
  },
];

const LOADING_STATE_CLASSES = [
  'flex',
  'flex-col',
  'items-center',
  'justify-center',
  'py-12',
];
const MUTED_TEXT_CLASSES = ['text-text-muted'];
const TABLE_SHELL_CLASSES = [
  'rounded-xl',
  'border',
  'bg-card',
  'text-card-foreground',
  'shadow',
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
  'bg-card',
  'p-6',
  'rounded-xl',
  'shadow-xl',
  'border',
  'border-border',
  'max-w-md',
  'w-full',
  'mx-4',
];
const DIALOG_TITLE_CLASSES = ['font-semibold', 'text-text', 'mb-4'];
const DIALOG_TEXT_CLASSES = ['text-sm', 'text-text-secondary', 'mb-6'];

describe('CategoriesTable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAuthHeaders.mockResolvedValue({
      Authorization: 'Bearer test-token',
    });
    mocks.get.mockResolvedValue({ data: categories });
    mocks.notifyPublicRebuild.mockResolvedValue(undefined);
    mocks.fetch.mockResolvedValue(new Response(null, { status: 200 }));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('class contracts', () => {
    it('congela las clases del estado de carga', () => {
      mocks.get.mockImplementation(() => new Promise(() => {}));

      render(<CategoriesTable />);

      const loadingText = screen.getByText('Cargando categorías...');
      expectClassTokens(loadingText.parentElement!, LOADING_STATE_CLASSES);
      expectClassTokens(loadingText, MUTED_TEXT_CLASSES);
    });

    it('congela las clases del estado vacío', async () => {
      mocks.get.mockResolvedValue({ data: [] });

      render(<CategoriesTable />);

      const emptyText = await screen.findByText('No hay categorías aún.');
      expectClassTokens(emptyText.parentElement!, LOADING_STATE_CLASSES);
      expectClassTokens(emptyText, MUTED_TEXT_CLASSES);
    });
  });

  it('renderiza el listado con nombre, slug y acciones de editar/eliminar', async () => {
    render(<CategoriesTable initialCategories={categories} />);

    await waitFor(() => {
      expect(screen.getByText('Tecnología')).toBeInTheDocument();
      expect(screen.getByText('tecnologia')).toBeInTheDocument();
      expect(screen.getByText('Diseño')).toBeInTheDocument();
      expect(screen.getByText('diseno')).toBeInTheDocument();
    });

    expectClassTokens(screen.getByRole('table').parentElement!, TABLE_SHELL_CLASSES);
    expect(
      screen.getAllByRole('link', { name: /editar/i }),
    ).toHaveLength(2);
    expect(
      screen.getAllByRole('button', { name: /eliminar/i }),
    ).toHaveLength(2);
  });

  it('envía Authorization Bearer en DELETE al eliminar una categoría', async () => {
    render(<CategoriesTable initialCategories={categories} />);

    await waitFor(() => {
      expect(screen.getByText('Tecnología')).toBeInTheDocument();
    });

    // Abrir el diálogo de confirmación (botón "Eliminar" de la fila)
    fireEvent.click(screen.getAllByRole('button', { name: /eliminar/i })[0]);

    await waitFor(() => {
      expect(
        screen.getByText(
          '¿Estás seguro de que deseas eliminar esta categoría?',
        ),
      ).toBeInTheDocument();
    });

    // Confirmar la eliminación en el diálogo
    const dialogText = screen.getByText(
      '¿Estás seguro de que deseas eliminar esta categoría?',
    );
    const dialogCard = dialogText.closest('div')!;
    const dialogTitle = screen.getByText('Confirmar eliminación');
    const overlay = dialogCard.parentElement!;

    expectClassTokens(overlay, DIALOG_OVERLAY_CLASSES);
    expectClassTokens(dialogCard, DIALOG_CARD_CLASSES);
    expectClassTokens(dialogTitle, DIALOG_TITLE_CLASSES);
    expectClassTokens(dialogText, DIALOG_TEXT_CLASSES);
    fireEvent.click(
      within(dialogCard).getByRole('button', { name: /eliminar/i }),
    );

    await waitFor(() => {
      expect(mocks.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/v1/categories/cat1'),
        expect.objectContaining({
          method: 'DELETE',
          headers: expect.objectContaining({
            Authorization: 'Bearer test-token',
          }),
        }),
      );
    });

    expect(mocks.notifyPublicRebuild).toHaveBeenCalledTimes(1);
  });
});
