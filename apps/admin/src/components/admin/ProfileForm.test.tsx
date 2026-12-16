import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  patch: vi.fn(),
  getAuthHeaders: vi.fn(),
  onAuthStateChanged: vi.fn(),
  unsubscribe: vi.fn(),
  auth: { currentUser: null } as { currentUser: { uid: string } | null } | null,
}));

vi.mock('@/lib/api-client', () => ({
  apiClient: {
    get: (...args: unknown[]) => mocks.get(...args),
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

vi.mock('@/lib/firebase', () => ({
  get auth() {
    return mocks.auth;
  },
}));

vi.mock('firebase/auth', () => ({
  onAuthStateChanged: (...args: unknown[]) => mocks.onAuthStateChanged(...args),
}));

import { ProfileForm } from './ProfileForm';

type AuthStateChangedCallback = (user: { uid: string } | null) => void;

let authCallback: AuthStateChangedCallback | null = null;

/** Emite la primera restauración de sesión de Firebase (usuario válido). */
const emitUser = (): void => {
  act(() => {
    authCallback?.({ uid: 'uid_abc123' });
  });
};

const profile = {
  id: 'uid_abc123',
  email: 'ana@ejemplo.com',
  full_name: 'Ana Pérez',
  role: 'editor',
  avatar_url: null,
  is_active: true,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
};

const updatedProfile = {
  ...profile,
  full_name: 'Ana María Pérez',
  updated_at: '2026-02-01T00:00:00.000Z',
};

const AUTH_HEADERS = { Authorization: 'Bearer test-token' };

const avatarMedia = {
  id: 'media-img-1',
  filename: 'avatar.png',
  url: 'https://storage.googleapis.com/bucket/media/media-img-1-avatar.png',
  mime_type: 'image/png',
  size: 2048,
  uploaded_by: 'uid_abc123',
  created_at: '2026-12-01T00:00:00.000Z',
  updated_at: '2026-12-01T00:00:00.000Z',
};

describe('ProfileForm', () => {
  let mockHref = '';
  const originalLocation = window.location;

  const renderReadyForm = async (): Promise<void> => {
    render(<ProfileForm />);
    emitUser();
    await waitFor(() => {
      expect(screen.getByLabelText(/nombre completo/i)).toBeInTheDocument();
    });
  };

  const submit = (): void => {
    fireEvent.click(screen.getByRole('button', { name: /guardar/i }));
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockHref = '';
    authCallback = null;
    mocks.auth = { currentUser: null };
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
    mocks.getAuthHeaders.mockResolvedValue(AUTH_HEADERS);
    mocks.get.mockResolvedValue({ data: profile });
    mocks.patch.mockResolvedValue({ data: updatedProfile });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(window, 'location', {
      writable: true,
      configurable: true,
      value: originalLocation,
    });
  });

  it('no consulta la API ni renderiza el formulario antes de la primera emisión', () => {
    render(<ProfileForm />);

    expect(mocks.get).not.toHaveBeenCalled();
    expect(
      screen.queryByLabelText(/nombre completo/i),
    ).not.toBeInTheDocument();
    expect(mockHref).toBe('');
  });

  it('carga el perfil desde GET /api/v1/auth/me con Authorization Bearer', async () => {
    await renderReadyForm();

    expect(mocks.get).toHaveBeenCalledWith('/api/v1/auth/me', {
      headers: AUTH_HEADERS,
    });
    expect(screen.getByLabelText(/nombre completo/i)).toHaveValue(
      profile.full_name,
    );
  });

  it('muestra email y role en solo lectura', async () => {
    await renderReadyForm();

    const emailInput = screen.getByLabelText(/email/i);
    const roleInput = screen.getByLabelText(/rol/i);

    expect(emailInput).toHaveValue(profile.email);
    expect(emailInput).toHaveAttribute('readonly');
    expect(roleInput).toHaveValue(profile.role);
    expect(roleInput).toHaveAttribute('readonly');
  });

  it('no envía la petición cuando full_name está vacío', async () => {
    await renderReadyForm();

    fireEvent.change(screen.getByLabelText(/nombre completo/i), {
      target: { value: '   ' },
    });
    submit();

    await waitFor(() => {
      expect(
        screen.getByText(/el nombre completo no puede estar vacío/i),
      ).toBeInTheDocument();
    });
    expect(mocks.patch).not.toHaveBeenCalled();
  });

  it('envía PATCH /api/v1/auth/me con Authorization Bearer y confirma el guardado', async () => {
    await renderReadyForm();

    fireEvent.change(screen.getByLabelText(/nombre completo/i), {
      target: { value: 'Ana María Pérez' },
    });
    submit();

    await waitFor(() => {
      expect(mocks.patch).toHaveBeenCalledWith(
        '/api/v1/auth/me',
        { full_name: 'Ana María Pérez', avatar_url: profile.avatar_url },
        { headers: AUTH_HEADERS },
      );
    });
    expect(await screen.findByRole('status')).toHaveTextContent(
      /perfil actualizado/i,
    );
    expect(screen.getByLabelText(/nombre completo/i)).toHaveValue(
      updatedProfile.full_name,
    );
  });

  it('muestra el error de la API y conserva los valores ingresados', async () => {
    const { ApiError } = await import('@/lib/api-client');
    mocks.patch.mockRejectedValue(
      new ApiError('HTTP_ERROR', 'No se pudo actualizar el perfil', 500),
    );
    await renderReadyForm();

    fireEvent.change(screen.getByLabelText(/nombre completo/i), {
      target: { value: 'Ana María Pérez' },
    });
    submit();

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'No se pudo actualizar el perfil',
      );
    });
    expect(screen.getByLabelText(/nombre completo/i)).toHaveValue(
      'Ana María Pérez',
    );
  });

  it('redirige al login cuando el guardado responde 401', async () => {
    const { ApiError } = await import('@/lib/api-client');
    mocks.patch.mockRejectedValue(
      new ApiError('HTTP_ERROR', 'Token de Firebase inválido o ausente', 401),
    );
    await renderReadyForm();

    submit();

    await waitFor(() => {
      expect(mockHref).toBe('/login');
    });
  });

  it('redirige al login cuando la carga responde 401', async () => {
    const { ApiError } = await import('@/lib/api-client');
    mocks.get.mockRejectedValue(
      new ApiError('HTTP_ERROR', 'Token de Firebase inválido o ausente', 401),
    );

    render(<ProfileForm />);
    emitUser();

    await waitFor(() => {
      expect(mockHref).toBe('/login');
    });
    expect(
      screen.queryByLabelText(/nombre completo/i),
    ).not.toBeInTheDocument();
  });

  it('muestra el error de carga sin renderizar datos parciales', async () => {
    const { ApiError } = await import('@/lib/api-client');
    mocks.get.mockRejectedValue(
      new ApiError('HTTP_ERROR', 'Error del servidor', 500),
    );

    render(<ProfileForm />);
    emitUser();

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Error del servidor');
    });
    expect(
      screen.queryByLabelText(/nombre completo/i),
    ).not.toBeInTheDocument();
  });

  describe('avatar', () => {
    const mockMediaList = (): void => {
      mocks.get.mockImplementation((endpoint: string) =>
        Promise.resolve(
          endpoint.startsWith('/api/v1/media')
            ? {
                data: [avatarMedia],
                meta: { pagination: { page: 1, limit: 10, total: 1 } },
              }
            : { data: profile },
        ),
      );
    };

    it('muestra un placeholder cuando el usuario no tiene avatar', async () => {
      await renderReadyForm();

      expect(screen.getByText(/sin avatar/i)).toBeInTheDocument();
      expect(
        screen.queryByRole('img', { name: /avatar actual/i }),
      ).not.toBeInTheDocument();
    });

    it('abre la biblioteca restringida a imágenes con el hint de avatar', async () => {
      mockMediaList();
      await renderReadyForm();

      fireEvent.click(screen.getByRole('button', { name: /cambiar avatar/i }));

      expect(
        await screen.findByRole('dialog', { name: 'Biblioteca de medios' }),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/selecciona una imagen para usarla como avatar/i),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: 'PDFs' }),
      ).not.toBeInTheDocument();
    });

    it('selecciona una imagen, muestra la vista previa y la envía en el PATCH', async () => {
      mockMediaList();
      await renderReadyForm();

      fireEvent.click(screen.getByRole('button', { name: /cambiar avatar/i }));
      fireEvent.click(
        await screen.findByRole('button', { name: /seleccionar avatar\.png/i }),
      );

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.getByRole('img', { name: /avatar actual/i })).toHaveAttribute(
        'src',
        avatarMedia.url,
      );

      submit();

      await waitFor(() => {
        expect(mocks.patch).toHaveBeenCalledWith(
          '/api/v1/auth/me',
          { full_name: profile.full_name, avatar_url: avatarMedia.url },
          { headers: AUTH_HEADERS },
        );
      });
    });

    it('muestra la vista previa del avatar guardado en el perfil', async () => {
      mocks.get.mockResolvedValue({
        data: { ...profile, avatar_url: avatarMedia.url },
      });

      render(<ProfileForm />);
      emitUser();

      expect(
        await screen.findByRole('img', { name: /avatar actual/i }),
      ).toHaveAttribute('src', avatarMedia.url);
      expect(screen.queryByText(/sin avatar/i)).not.toBeInTheDocument();
    });
  });
});
