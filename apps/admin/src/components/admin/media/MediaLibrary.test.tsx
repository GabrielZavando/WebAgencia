import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  getAuthHeaders: vi.fn(),
}));

vi.mock('@/lib/api-client', () => ({
  apiClient: {
    get: (...args: unknown[]) => mocks.get(...args),
    post: (...args: unknown[]) => mocks.post(...args),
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

import { MediaLibrary } from './MediaLibrary';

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

const secondImageMedia = {
  id: 'media-img-2',
  filename: 'detalle.png',
  url: 'https://storage.googleapis.com/bucket/media/media-img-2-detalle.png',
  mime_type: 'image/png',
  size: 4096,
  uploaded_by: 'uid_abc123',
  created_at: '2026-12-03T00:00:00.000Z',
  updated_at: '2026-12-03T00:00:00.000Z',
};

const GRID_SHELL_CLASSES = [
  'grid',
  'grid-cols-2',
  'gap-3',
  'sm:grid-cols-3',
];

const EMPTY_STATE_CLASSES = [
  'flex',
  'flex-col',
  'items-center',
  'justify-center',
  'gap-3',
  'py-10',
  'text-center',
];

const ERROR_STATE_CLASSES = [
  'flex',
  'flex-col',
  'items-center',
  'justify-center',
  'gap-3',
  'py-10',
  'text-center',
  'text-destructive',
];

const noop = (): void => undefined;

const renderLibrary = (mode: 'cover' | 'pdf' = 'cover') =>
  render(
    <MediaLibrary
      open={true}
      onClose={noop}
      mode={mode}
      onSelect={noop}
    />,
  );

const createUploadFile = (
  name = 'nueva-imagen.jpg',
  type = 'image/jpeg',
): File => new File(['file-content'], name, { type });

const getFileInput = (container: HTMLElement): HTMLInputElement => {
  const input = container.querySelector('input[type="file"]');
  expect(input).not.toBeNull();
  return input as HTMLInputElement;
};

describe('MediaLibrary (listado)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAuthHeaders.mockResolvedValue({
      Authorization: 'Bearer test-token',
    });
  });

  it('consulta GET /api/v1/media con Authorization Bearer', async () => {
    mocks.get.mockResolvedValue({
      data: [imageMedia],
      meta: { pagination: { page: 1, limit: 10, total: 1 } },
    });

    renderLibrary();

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

  it('renderiza la grilla con miniaturas de imagen y documentos PDF', async () => {
    mocks.get.mockResolvedValue({
      data: [imageMedia, pdfMedia],
      meta: { pagination: { page: 1, limit: 10, total: 2 } },
    });

    renderLibrary();

    await waitFor(() => {
      expect(screen.getByText('portada.jpg')).toBeInTheDocument();
    });

    expectClassGridShell();

    const imageThumbnail = screen.getByAltText('portada.jpg');
    expect(imageThumbnail).toHaveAttribute('src', imageMedia.url);

    // PDFs se representan como documento (sin miniatura de imagen)
    expect(screen.queryByAltText('guia-seo.pdf')).not.toBeInTheDocument();
    expect(screen.getByText('guia-seo.pdf')).toBeInTheDocument();
    expect(screen.getAllByText(/2026/)).toHaveLength(2);
  });

  it('muestra skeleton mientras carga el listado', () => {
    mocks.get.mockImplementation(() => new Promise(() => {}));

    renderLibrary();

    expect(screen.getByText('Cargando medios...')).toBeInTheDocument();
    expect(screen.queryByText('portada.jpg')).not.toBeInTheDocument();
  });

  it('muestra el estado vacío con botón para subir el primer archivo', async () => {
    mocks.get.mockResolvedValue({
      data: [],
      meta: { pagination: { page: 1, limit: 10, total: 0 } },
    });

    renderLibrary();

    await waitFor(() => {
      expect(screen.getByText('Aún no hay archivos. Sube el primero.')).toBeInTheDocument();
    });

    expect(
      screen.getByRole('button', { name: /subir archivo/i }),
    ).toBeInTheDocument();
    expectEmptyStateClasses();
  });

  it('muestra el mensaje de error con botón Reintentar', async () => {
    const { ApiError } = await import('@/lib/api-client');
    mocks.get.mockRejectedValue(new ApiError('server', 'Error del servidor', 500));

    renderLibrary();

    await waitFor(() => {
      expect(screen.getByText('Error del servidor')).toBeInTheDocument();
    });

    expect(
      screen.getByRole('button', { name: /reintentar/i }),
    ).toBeInTheDocument();
    expectErrorStateClasses();

    // Reintentar dispara un refetch exitoso que termina en el listado
    mocks.get.mockResolvedValue({
      data: [imageMedia],
      meta: { pagination: { page: 1, limit: 10, total: 1 } },
    });

    fireEvent.click(screen.getByRole('button', { name: /reintentar/i }));

    await waitFor(() => {
      expect(screen.getByText('portada.jpg')).toBeInTheDocument();
    });
  });

  it('filtra client-side por tipo: Imágenes y PDFs', async () => {
    mocks.get.mockResolvedValue({
      data: [imageMedia, pdfMedia],
      meta: { pagination: { page: 1, limit: 10, total: 2 } },
    });

    renderLibrary();

    await waitFor(() => {
      expect(screen.getByText('portada.jpg')).toBeInTheDocument();
    });
    expect(screen.getByText('guia-seo.pdf')).toBeInTheDocument();

    // Tab Imágenes: solo medios image/*
    fireEvent.click(screen.getByRole('button', { name: 'Imágenes' }));
    expect(screen.getByText('portada.jpg')).toBeInTheDocument();
    expect(screen.queryByText('guia-seo.pdf')).not.toBeInTheDocument();

    // Tab PDFs: solo medios application/pdf
    fireEvent.click(screen.getByRole('button', { name: 'PDFs' }));
    expect(screen.getByText('guia-seo.pdf')).toBeInTheDocument();
    expect(screen.queryByText('portada.jpg')).not.toBeInTheDocument();

    // Tab Todos: vuelve al listado completo
    fireEvent.click(screen.getByRole('button', { name: 'Todos' }));
    expect(screen.getByText('portada.jpg')).toBeInTheDocument();
    expect(screen.getByText('guia-seo.pdf')).toBeInTheDocument();
  });
});

describe('MediaLibrary (subida)', () => {
  let mockHref = '';
  const originalLocation = window.location;

  beforeEach(() => {
    vi.clearAllMocks();
    mockHref = '';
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

  it('envía POST /api/v1/media multipart con el archivo y refresca el listado tras 201', async () => {
    mocks.get
      .mockResolvedValueOnce({
        data: [],
        meta: { pagination: { page: 1, limit: 10, total: 0 } },
      })
      .mockResolvedValueOnce({
        data: [imageMedia],
        meta: { pagination: { page: 1, limit: 10, total: 1 } },
      });
    mocks.post.mockResolvedValueOnce({
      data: imageMedia,
      meta: { message: 'Archivo subido exitosamente' },
    });

    const { container } = renderLibrary();

    await waitFor(() => {
      expect(screen.getByText('Aún no hay archivos. Sube el primero.')).toBeInTheDocument();
    });

    const file = createUploadFile();
    fireEvent.click(screen.getByRole('button', { name: /subir archivo/i }));
    fireEvent.change(getFileInput(container), { target: { files: [file] } });

    await waitFor(() => {
      expect(mocks.post).toHaveBeenCalledTimes(1);
    });

    const [, body, options] = mocks.post.mock.calls[0];
    expect(body).toBeInstanceOf(FormData);
    expect((body as FormData).get('file')).toBe(file);
    expect(options).toEqual(
      expect.objectContaining({
        headers: { Authorization: 'Bearer test-token' },
      }),
    );

    // Tras la subida exitosa se refresca el listado
    await waitFor(() => {
      expect(screen.getByText('portada.jpg')).toBeInTheDocument();
    });
    expect(mocks.get).toHaveBeenCalledTimes(2);
    expect(screen.queryByText('Aún no hay archivos. Sube el primero.')).not.toBeInTheDocument();
  });

  it('bloquea subidas simultáneas mientras hay una en curso', async () => {
    mocks.get.mockResolvedValue({
      data: [],
      meta: { pagination: { page: 1, limit: 10, total: 0 } },
    });
    mocks.post.mockImplementation(() => new Promise(() => {}));

    const { container } = renderLibrary();

    await waitFor(() => {
      expect(screen.getByText('Aún no hay archivos. Sube el primero.')).toBeInTheDocument();
    });

    const input = getFileInput(container);
    fireEvent.click(screen.getByRole('button', { name: /subir archivo/i }));
    fireEvent.change(input, { target: { files: [createUploadFile()] } });

    await waitFor(() => {
      expect(mocks.post).toHaveBeenCalledTimes(1);
    });

    const uploadButton = screen.getByRole('button', { name: /subir archivo/i });
    expect(uploadButton).toBeDisabled();

    // Un segundo archivo mientras la subida está en curso no dispara otro POST
    fireEvent.change(input, { target: { files: [createUploadFile()] } });
    expect(mocks.post).toHaveBeenCalledTimes(1);
  });

  it('muestra el mensaje de la API en error 400 de tipo o tamaño', async () => {
    const { ApiError } = await import('@/lib/api-client');
    mocks.get.mockResolvedValue({
      data: [],
      meta: { pagination: { page: 1, limit: 10, total: 0 } },
    });
    mocks.post.mockRejectedValue(
      new ApiError('server', 'El tipo de archivo no está permitido', 400),
    );

    const { container } = renderLibrary();

    await waitFor(() => {
      expect(screen.getByText('Aún no hay archivos. Sube el primero.')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /subir archivo/i }));
    fireEvent.change(getFileInput(container), {
      target: { files: [createUploadFile()] },
    });

    await waitFor(() => {
      expect(
        screen.getByRole('alert'),
      ).toHaveTextContent('El tipo de archivo no está permitido');
    });
    expect(mockHref).toBe('');
  });

  it('redirige al login en error 401 durante la subida', async () => {
    const { ApiError } = await import('@/lib/api-client');
    mocks.get.mockResolvedValue({
      data: [],
      meta: { pagination: { page: 1, limit: 10, total: 0 } },
    });
    mocks.post.mockRejectedValue(
      new ApiError('server', 'Token de Firebase inválido o ausente', 401),
    );

    const { container } = renderLibrary();

    await waitFor(() => {
      expect(screen.getByText('Aún no hay archivos. Sube el primero.')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /subir archivo/i }));
    fireEvent.change(getFileInput(container), {
      target: { files: [createUploadFile()] },
    });

    await waitFor(() => {
      expect(mockHref).toBe('/login');
    });
    expect(screen.getByRole('alert')).toHaveTextContent(/sesión/i);
  });

  it('redirige al login en error 401 durante el listado', async () => {
    const { ApiError } = await import('@/lib/api-client');
    mocks.get.mockRejectedValue(
      new ApiError('server', 'Token de Firebase inválido o ausente', 401),
    );

    renderLibrary();

    await waitFor(() => {
      expect(mockHref).toBe('/login');
    });
    expect(screen.getByRole('alert')).toHaveTextContent(/sesión/i);
  });
});

describe('MediaLibrary (paginación)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAuthHeaders.mockResolvedValue({
      Authorization: 'Bearer test-token',
    });
  });

  it('muestra "Cargar más" cuando hay más páginas y agrega la siguiente al grid', async () => {
    mocks.get
      .mockResolvedValueOnce({
        data: [imageMedia, pdfMedia],
        meta: { pagination: { page: 1, limit: 2, total: 3 } },
      })
      .mockResolvedValueOnce({
        data: [secondImageMedia],
        meta: { pagination: { page: 2, limit: 2, total: 3 } },
      });

    renderLibrary();

    await waitFor(() => {
      expect(screen.getByText('portada.jpg')).toBeInTheDocument();
    });
    expect(screen.getByText('guia-seo.pdf')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /cargar más/i }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /cargar más/i }));

    await waitFor(() => {
      expect(screen.getByText('detalle.png')).toBeInTheDocument();
    });

    // Los medios de la primera página se conservan
    expect(screen.getByText('portada.jpg')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cargar más/i })).not.toBeInTheDocument();
    expect(mocks.get).toHaveBeenCalledWith(
      expect.stringContaining('page=2'),
      expect.objectContaining({
        headers: { Authorization: 'Bearer test-token' },
      }),
    );
  });

  it('no muestra "Cargar más" cuando ya se cargaron todos los medios', async () => {
    mocks.get.mockResolvedValue({
      data: [imageMedia, pdfMedia],
      meta: { pagination: { page: 1, limit: 10, total: 2 } },
    });

    renderLibrary();

    await waitFor(() => {
      expect(screen.getByText('portada.jpg')).toBeInTheDocument();
    });

    expect(
      screen.queryByRole('button', { name: /cargar más/i }),
    ).not.toBeInTheDocument();
  });
});

describe('MediaLibrary (contrato no-submit de botones de acción)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAuthHeaders.mockResolvedValue({
      Authorization: 'Bearer test-token',
    });
  });

  it('declara type="button" en "Subir archivo"', async () => {
    mocks.get.mockResolvedValue({
      data: [imageMedia],
      meta: { pagination: { page: 1, limit: 10, total: 2 } },
    });

    renderLibrary();

    await screen.findByText('portada.jpg');

    expect(
      screen.getByRole('button', { name: /subir archivo/i }),
    ).toHaveAttribute('type', 'button');
  });

  it('declara type="button" en "Reintentar"', async () => {
    const { ApiError } = await import('@/lib/api-client');
    mocks.get.mockRejectedValue(new ApiError('server', 'Error del servidor', 500));

    renderLibrary();

    await screen.findByText('Error del servidor');

    expect(
      screen.getByRole('button', { name: /reintentar/i }),
    ).toHaveAttribute('type', 'button');
  });

  it('declara type="button" en "Cargar más"', async () => {
    mocks.get.mockResolvedValue({
      data: [imageMedia],
      meta: { pagination: { page: 1, limit: 10, total: 2 } },
    });

    renderLibrary();

    await screen.findByText('portada.jpg');

    expect(
      screen.getByRole('button', { name: /cargar más/i }),
    ).toHaveAttribute('type', 'button');
  });
});

describe('MediaLibrary (accesibilidad del modal)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAuthHeaders.mockResolvedValue({
      Authorization: 'Bearer test-token',
    });
    mocks.get.mockResolvedValue({
      data: [],
      meta: { pagination: { page: 1, limit: 10, total: 0 } },
    });
  });

  it('no renderiza nada cuando open es false', () => {
    const onClose = vi.fn();
    render(
      <MediaLibrary open={false} onClose={onClose} mode="cover" onSelect={noop} />,
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('expone role dialog, aria-modal, aria-label y foco inicial dentro del modal', () => {
    renderLibrary();

    const dialog = screen.getByRole('dialog', {
      name: 'Biblioteca de medios',
    });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(
      screen.getByRole('button', { name: 'Cerrar biblioteca de medios' }),
    ).toHaveFocus();
  });

  it('cierra el modal con la tecla Escape', () => {
    const onClose = vi.fn();
    render(
      <MediaLibrary open={true} onClose={onClose} mode="cover" onSelect={noop} />,
    );

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('MediaLibrary (gestión — variant manage)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAuthHeaders.mockResolvedValue({
      Authorization: 'Bearer test-token',
    });
    mocks.get.mockResolvedValue({
      data: [imageMedia, pdfMedia],
      meta: { pagination: { page: 1, limit: 10, total: 2 } },
    });
  });

  const renderManage = () =>
    render(<MediaLibrary variant="manage" onDelete={vi.fn()} />);

  it('renderiza el catálogo embebido sin overlay de modal ni role dialog', async () => {
    renderManage();

    await waitFor(() => {
      expect(screen.getByText('portada.jpg')).toBeInTheDocument();
    });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Cerrar biblioteca de medios' }),
    ).not.toBeInTheDocument();
  });

  it('no cierra con Escape ni invoca onClose en modo manage', async () => {
    const onClose = vi.fn();
    render(<MediaLibrary variant="manage" onClose={onClose} onDelete={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('portada.jpg')).toBeInTheDocument();
    });

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(onClose).not.toHaveBeenCalled();
  });

  it('las tarjetas en manage no invocan onSelect', async () => {
    const onSelect = vi.fn();
    render(<MediaLibrary variant="manage" onSelect={onSelect} onDelete={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('portada.jpg')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('portada.jpg'));

    expect(onSelect).not.toHaveBeenCalled();
  });

  it('eliminar con confirmación invoca onDelete con el medio', async () => {
    const onDelete = vi.fn().mockResolvedValue(undefined);
    render(<MediaLibrary variant="manage" onDelete={onDelete} />);

    await waitFor(() => {
      expect(screen.getByText('portada.jpg')).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole('button', { name: /eliminar portada\.jpg/i }),
    );

    // Confirmación antes de eliminar
    expect(onDelete).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /confirmar/i }));

    await waitFor(() => {
      expect(onDelete).toHaveBeenCalledWith(imageMedia);
    });
  });

  it('muestra el placeholder de edición deshabilitado con badge Pronto', async () => {
    renderManage();

    await waitFor(() => {
      expect(screen.getByText('portada.jpg')).toBeInTheDocument();
    });

    const editButton = screen.getByRole('button', { name: /editar portada\.jpg/i });
    expect(editButton).toBeDisabled();
    expect(screen.getAllByText('Pronto').length).toBeGreaterThanOrEqual(1);
  });

  it('bloquea la eliminación mientras hay una en curso y muestra estado de carga', async () => {
    const onDelete = vi.fn(() => new Promise<void>(() => {}));
    render(<MediaLibrary variant="manage" onDelete={onDelete} />);

    await waitFor(() => {
      expect(screen.getByText('portada.jpg')).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole('button', { name: /eliminar portada\.jpg/i }),
    );
    fireEvent.click(screen.getByRole('button', { name: /confirmar eliminación/i }));

    await waitFor(() => {
      expect(screen.getByText('Eliminando...')).toBeInTheDocument();
    });

    // Otra eliminación no puede iniciarse mientras la primera está en curso
    fireEvent.click(
      screen.getByRole('button', { name: /eliminar guia-seo\.pdf/i }),
    );
    expect(screen.queryByText('¿Eliminar este archivo?')).not.toBeInTheDocument();
  });

  it('muestra el error devuelto por el contenedor cuando onDelete rechaza', async () => {
    const onDelete = vi.fn().mockRejectedValue(new Error('Error al eliminar el medio'));
    render(<MediaLibrary variant="manage" onDelete={onDelete} />);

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
    // El medio sigue en el listado tras el error
    expect(screen.getByText('portada.jpg')).toBeInTheDocument();
  });

  it('refresca el listado tras una eliminación confirmada (DELETE 200)', async () => {
    const onDelete = vi.fn().mockResolvedValue(undefined);
    render(<MediaLibrary variant="manage" onDelete={onDelete} />);

    await waitFor(() => {
      expect(screen.getByText('portada.jpg')).toBeInTheDocument();
    });

    const initialFetchCount = mocks.get.mock.calls.length;
    fireEvent.click(
      screen.getByRole('button', { name: /eliminar portada\.jpg/i }),
    );
    fireEvent.click(screen.getByRole('button', { name: /confirmar eliminación/i }));

    await waitFor(() => {
      expect(mocks.get.mock.calls.length).toBeGreaterThan(initialFetchCount);
    });
    expect(onDelete).toHaveBeenCalledWith(imageMedia);
  });
});

function expectClassGridShell(): void {
  const grid = screen.getByTestId('media-grid');
  const actual = (grid.getAttribute('class') ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .sort();
  expect(actual).toEqual([...new Set(GRID_SHELL_CLASSES)].sort());
}

function expectEmptyStateClasses(): void {
  const container = screen
    .getByText('Aún no hay archivos. Sube el primero.')
    .closest('div')!;
  const actual = (container.getAttribute('class') ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .sort();
  expect(actual).toEqual([...new Set(EMPTY_STATE_CLASSES)].sort());
}

function expectErrorStateClasses(): void {
  const container = screen
    .getByText('Error del servidor')
    .closest('div')!;
  const actual = (container.getAttribute('class') ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .sort();
  expect(actual).toEqual([...new Set(ERROR_STATE_CLASSES)].sort());
}

describe('MediaLibrary (selección restringida a imágenes — imageOnly)', () => {
  let mockHref = '';
  const originalLocation = window.location;

  const renderImageOnly = (onSelect: (media: unknown) => void = noop) =>
    render(
      <MediaLibrary
        open={true}
        onClose={noop}
        mode="cover"
        onSelect={onSelect as never}
        imageOnly
      />,
    );

  beforeEach(() => {
    vi.clearAllMocks();
    mockHref = '';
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
    mocks.get.mockResolvedValue({
      data: [imageMedia, pdfMedia],
      meta: { pagination: { page: 1, limit: 10, total: 2 } },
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

  it('aplica el filtro de imágenes al abrir, sin interacción del usuario', async () => {
    renderImageOnly();

    await waitFor(() => {
      expect(screen.getByText('portada.jpg')).toBeInTheDocument();
    });
    expect(screen.queryByText('guia-seo.pdf')).not.toBeInTheDocument();
  });

  it('no ofrece los filtros de tipo cuando está restringida a imágenes', async () => {
    renderImageOnly();

    await screen.findByText('portada.jpg');

    expect(
      screen.queryByRole('button', { name: 'Todos' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'PDFs' }),
    ).not.toBeInTheDocument();
  });

  it('no permite seleccionar medios que no son imágenes', async () => {
    const onSelect = vi.fn();
    renderImageOnly(onSelect);

    await screen.findByText('portada.jpg');

    expect(
      screen.queryByRole('button', { name: /seleccionar guia-seo\.pdf/i }),
    ).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /seleccionar portada\.jpg/i }),
    );
    expect(onSelect).toHaveBeenCalledWith(imageMedia);
  });

  it('restringe el accept del input de subida a imágenes', async () => {
    const { container } = renderImageOnly();

    await screen.findByText('portada.jpg');

    expect(getFileInput(container)).toHaveAttribute(
      'accept',
      'image/jpeg,image/png,image/webp,image/gif',
    );
  });

  it('rechaza la subida de un archivo que no es imagen sin llamar a la API', async () => {
    const { container } = renderImageOnly();

    await screen.findByText('portada.jpg');

    fireEvent.change(getFileInput(container), {
      target: { files: [createUploadFile('guia.pdf', 'application/pdf')] },
    });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        /solo se permiten imágenes/i,
      );
    });
    expect(mocks.post).not.toHaveBeenCalled();
  });

  it('sube una imagen con POST /api/v1/media y Authorization Bearer', async () => {
    mocks.get
      .mockResolvedValueOnce({
        data: [imageMedia, pdfMedia],
        meta: { pagination: { page: 1, limit: 10, total: 2 } },
      })
      .mockResolvedValueOnce({
        data: [secondImageMedia],
        meta: { pagination: { page: 1, limit: 10, total: 1 } },
      });
    mocks.post.mockResolvedValueOnce({
      data: secondImageMedia,
      meta: { message: 'Archivo subido exitosamente' },
    });

    const { container } = renderImageOnly();

    await screen.findByText('portada.jpg');

    fireEvent.change(getFileInput(container), {
      target: { files: [createUploadFile()] },
    });

    await waitFor(() => {
      expect(mocks.post).toHaveBeenCalledTimes(1);
    });

    const [, body, options] = mocks.post.mock.calls[0];
    expect(body).toBeInstanceOf(FormData);
    expect(options).toEqual(
      expect.objectContaining({
        headers: { Authorization: 'Bearer test-token' },
      }),
    );

    // Tras la subida, la imagen queda disponible para seleccionarse
    await waitFor(() => {
      expect(screen.getByText('detalle.png')).toBeInTheDocument();
    });
  });

  it('redirige al login cuando el listado responde 401', async () => {
    const { ApiError } = await import('@/lib/api-client');
    mocks.get.mockRejectedValue(
      new ApiError('server', 'Token de Firebase inválido o ausente', 401),
    );

    renderImageOnly();

    await waitFor(() => {
      expect(mockHref).toBe('/login');
    });
    expect(screen.getByRole('alert')).toHaveTextContent(/sesión/i);
  });

  it('no altera el modo modal existente cuando imageOnly no se usa', async () => {
    const onSelect = vi.fn();
    render(
      <MediaLibrary
        open={true}
        onClose={noop}
        mode="cover"
        onSelect={onSelect}
      />,
    );

    await screen.findByText('portada.jpg');

    expect(screen.getByRole('button', { name: 'Todos' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'PDFs' })).toBeInTheDocument();
    expect(screen.getByText('guia-seo.pdf')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /seleccionar guia-seo\.pdf/i }),
    );
    expect(onSelect).toHaveBeenCalledWith(pdfMedia);
  });
});
