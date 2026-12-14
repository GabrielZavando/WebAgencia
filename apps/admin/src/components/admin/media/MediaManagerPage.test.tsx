import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  delete: vi.fn(),
  getAuthHeaders: vi.fn(),
  onAuthStateChanged: vi.fn(),
  unsubscribe: vi.fn(),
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

vi.mock('@/lib/firebase', () => ({
  auth: { currentUser: null },
}));

vi.mock('firebase/auth', () => ({
  onAuthStateChanged: (...args: unknown[]) => mocks.onAuthStateChanged(...args),
}));

import { MediaManagerPage } from './MediaManagerPage';

type AuthStateChangedCallback = (user: { uid: string } | null) => void;

let authCallback: AuthStateChangedCallback | null = null;

mocks.onAuthStateChanged.mockImplementation(
  (_auth: unknown, callback: AuthStateChangedCallback) => {
    authCallback = callback;
    return mocks.unsubscribe;
  },
);

/** Emite la primera restauración de sesión de Firebase (usuario válido). */
const emitUser = (): void => {
  act(() => {
    authCallback?.({ uid: 'uid_abc123' });
  });
};

const imageMedia = {
  id: 'media-img-1',
  filename: 'portada.jpg',
  url: 'https://storage.googleapis.com/bucket/media/media-img-1-portada.jpg',
  mime_type: 'image/jpeg',
  size: 1024,
  uploaded_by: 'uid_abc123',
  created_at: '2026-12-01T00:00:00.000Z',
  updated_at: '2026-12-01T00:00:00.000Z',
};

describe('MediaManagerPage', () => {
  let mockHref = '';
  const originalLocation = window.location;

  beforeEach(() => {
    vi.clearAllMocks();
    mockHref = '';
    authCallback = null;
    mocks.onAuthStateChanged.mockImplementation(
      (_auth: unknown, callback: AuthStateChangedCallback) => {
        authCallback = callback;
        return mocks.unsubscribe;
      },
    );
    Object.defineProperty(window, 'location', {
      writable: true,
      configurable: true,
      value: {
        get href() {
          return mockHref;
        },
        set href(val: string) {
          mockHref = val;
        },
      },
    });
    mocks.getAuthHeaders.mockResolvedValue({
      Authorization: 'Bearer test-token',
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(window, 'location', {
      writable: true,
      configurable: true,
      value: originalLocation,
    });
  });

  it('carga y lista los medios vía MediaLibrary en modo manage', async () => {
    mocks.get.mockResolvedValue({
      data: [imageMedia],
      meta: { pagination: { page: 1, limit: 10, total: 1 } },
    });

    render(<MediaManagerPage />);
    emitUser();

    await waitFor(() => {
      expect(screen.getByText('portada.jpg')).toBeInTheDocument();
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('muestra el estado vacío cuando la API no devuelve medios', async () => {
    mocks.get.mockResolvedValue({
      data: [],
      meta: { pagination: { page: 1, limit: 10, total: 0 } },
    });

    render(<MediaManagerPage />);
    emitUser();

    await waitFor(() => {
      expect(
        screen.getByText('Aún no hay archivos. Sube el primero.'),
      ).toBeInTheDocument();
    });
  });

  it('muestra el error con Reintentar cuando la API falla', async () => {
    const { ApiError } = await import('@/lib/api-client');
    mocks.get.mockRejectedValue(new ApiError('server', 'Error del servidor', 500));

    render(<MediaManagerPage />);
    emitUser();

    await waitFor(() => {
      expect(screen.getByText('Error del servidor')).toBeInTheDocument();
    });
    expect(
      screen.getByRole('button', { name: /reintentar/i }),
    ).toBeInTheDocument();
  });

  it('elimina con DELETE /api/v1/media/{id} y Authorization Bearer', async () => {
    mocks.get
      .mockResolvedValueOnce({
        data: [imageMedia],
        meta: { pagination: { page: 1, limit: 10, total: 1 } },
      })
      .mockResolvedValue({
        data: [],
        meta: { pagination: { page: 1, limit: 10, total: 0 } },
      });
    mocks.delete.mockResolvedValue({
      meta: { message: 'Medio eliminado exitosamente' },
    });

    render(<MediaManagerPage />);
    emitUser();

    await waitFor(() => {
      expect(screen.getByText('portada.jpg')).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole('button', { name: /eliminar portada\.jpg/i }),
    );
    fireEvent.click(screen.getByRole('button', { name: /confirmar eliminación/i }));

    await waitFor(() => {
      expect(mocks.delete).toHaveBeenCalledWith('/api/v1/media/media-img-1', {
        headers: { Authorization: 'Bearer test-token' },
      });
    });
  });

  it('redirige al login cuando el DELETE responde 401', async () => {
    mocks.get.mockResolvedValue({
      data: [imageMedia],
      meta: { pagination: { page: 1, limit: 10, total: 1 } },
    });
    const { ApiError } = await import('@/lib/api-client');
    mocks.delete.mockRejectedValue(
      new ApiError('server', 'Token de Firebase inválido o ausente', 401),
    );

    render(<MediaManagerPage />);
    emitUser();

    await waitFor(() => {
      expect(screen.getByText('portada.jpg')).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole('button', { name: /eliminar portada\.jpg/i }),
    );
    fireEvent.click(screen.getByRole('button', { name: /confirmar eliminación/i }));

    await waitFor(() => {
      expect(mockHref).toBe('/login');
    });
  });

  it('propaga el error de eliminación para mostrarlo en la UI', async () => {
    mocks.get.mockResolvedValue({
      data: [imageMedia],
      meta: { pagination: { page: 1, limit: 10, total: 1 } },
    });
    const { ApiError } = await import('@/lib/api-client');
    mocks.delete.mockRejectedValue(
      new ApiError('server', 'Error al eliminar el medio', 500),
    );

    render(<MediaManagerPage />);
    emitUser();

    await waitFor(() => {
      expect(screen.getByText('portada.jpg')).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole('button', { name: /eliminar portada\.jpg/i }),
    );
    fireEvent.click(screen.getByRole('button', { name: /confirmar eliminación/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Error al eliminar el medio',
      );
    });
  });
});

describe('MediaManagerPage (gate de auth-ready)', () => {
  let mockHref = '';
  const originalLocation = window.location;

  beforeEach(() => {
    vi.clearAllMocks();
    mockHref = '';
    authCallback = null;
    mocks.onAuthStateChanged.mockImplementation(
      (_auth: unknown, callback: AuthStateChangedCallback) => {
        authCallback = callback;
        return mocks.unsubscribe;
      },
    );
    Object.defineProperty(window, 'location', {
      writable: true,
      configurable: true,
      value: {
        get href() {
          return mockHref;
        },
        set href(val: string) {
          mockHref = val;
        },
      },
    });
    mocks.getAuthHeaders.mockResolvedValue({
      Authorization: 'Bearer test-token',
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(window, 'location', {
      writable: true,
      configurable: true,
      value: originalLocation,
    });
  });

  it('no dispara fetch, no renderiza la biblioteca y no redirige antes de la primera emisión de onAuthStateChanged', () => {
    mocks.get.mockResolvedValue({
      data: [imageMedia],
      meta: { pagination: { page: 1, limit: 10, total: 1 } },
    });

    render(<MediaManagerPage />);

    expect(mocks.get).not.toHaveBeenCalled();
    expect(screen.queryByText('Biblioteca de medios')).not.toBeInTheDocument();
    expect(mockHref).toBe('');
    expect(screen.getByText('Cargando sesión...')).toBeInTheDocument();
  });

  it('renderiza la biblioteca y consulta con Authorization tras la emisión con usuario válido', async () => {
    mocks.get.mockResolvedValue({
      data: [imageMedia],
      meta: { pagination: { page: 1, limit: 10, total: 1 } },
    });

    render(<MediaManagerPage />);
    emitUser();

    await waitFor(() => {
      expect(screen.getByText('portada.jpg')).toBeInTheDocument();
    });
    expect(mocks.get).toHaveBeenCalledWith(
      expect.stringContaining('/api/v1/media'),
      expect.objectContaining({
        headers: { Authorization: 'Bearer test-token' },
      }),
    );
  });

  it('cancela la suscripción de onAuthStateChanged al desmontar', () => {
    const { unmount } = render(<MediaManagerPage />);

    unmount();

    expect(mocks.unsubscribe).toHaveBeenCalled();
  });
});
