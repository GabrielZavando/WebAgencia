'use client';

/**
 * MediaLibrary — dual-mode media library component for the admin panel.
 * - variant "selection" (default): modal overlay where the caller consumes
 *   the picked medium (cover image or PDF attachment).
 * - variant "manage": embedded full-page catalog (list, upload, delete)
 *   used by the /admin/media page; no selection, no modal chrome.
 * Lists media from GET /api/v1/media with a client-side type filter
 * (all / images / PDFs) and exposes the upload entry point.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChangeEvent, JSX } from 'react';
import { FileText, Pencil, Trash2, Upload, X } from 'lucide-react';
import type { Media } from '@webastro/shared-types';
import { apiClient, ApiError } from '@/lib/api-client';
import { getAuthHeaders } from '@/lib/auth-headers';
import { Button } from '@/components/ui/button';
import { mediaLibraryClassNames } from '@/styles/class-names';

const MEDIA_PAGE_SIZE = 10;
const IMAGE_MIME_PREFIX = 'image/';
const PDF_MIME_TYPE = 'application/pdf';
const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif';
const ALL_ACCEPT = `${IMAGE_ACCEPT},${PDF_MIME_TYPE}`;
const IMAGE_ONLY_UPLOAD_ERROR = 'Solo se permiten imágenes';
const SESSION_EXPIRED_MESSAGE = 'Tu sesión ha expirado. Redirigiendo al login...';
const DELETE_ERROR_MESSAGE = 'No se pudo eliminar el archivo';

type MediaFilterId = 'all' | 'image' | 'pdf';
type MediaLibraryVariant = 'selection' | 'manage';

interface MediaLibraryProps {
  open?: boolean;
  onClose?: () => void;
  mode?: 'cover' | 'pdf' | 'avatar';
  onSelect?: (media: Media) => void;
  variant?: MediaLibraryVariant;
  onDelete?: (media: Media) => Promise<void>;
  /** Restringe el listado, la selección y la subida a medios de tipo imagen. */
  imageOnly?: boolean;
}

interface MediaListResponse {
  data: Media[];
  meta: { pagination: { page: number; limit: number; total: number } };
}

interface FilterTab {
  id: MediaFilterId;
  label: string;
  matches: (media: Media) => boolean;
}

const FILTER_TABS: FilterTab[] = [
  { id: 'all', label: 'Todos', matches: () => true },
  {
    id: 'image',
    label: 'Imágenes',
    matches: (media) => media.mime_type.startsWith(IMAGE_MIME_PREFIX),
  },
  {
    id: 'pdf',
    label: 'PDFs',
    matches: (media) => media.mime_type === PDF_MIME_TYPE,
  },
];

const MODE_HINTS: Record<Exclude<MediaLibraryProps['mode'], undefined>, string> = {
  cover: 'Selecciona una imagen para usarla como portada del artículo.',
  pdf: 'Selecciona un PDF para insertarlo como enlace en el contenido.',
  avatar: 'Selecciona una imagen para usarla como avatar.',
};

const MANAGE_HINT = 'Gestiona el catálogo de imágenes y PDFs del sitio.';

function isImage(media: Media): boolean {
  return media.mime_type.startsWith(IMAGE_MIME_PREFIX);
}

function mediaTypeLabel(media: Media): string {
  return isImage(media) ? 'Imagen' : 'PDF';
}

function formatMediaDate(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return '—';
  }

  return parsed.toLocaleDateString('es', { dateStyle: 'medium' });
}

export function MediaLibrary({
  open = true,
  onClose,
  mode = 'cover',
  onSelect,
  variant = 'selection',
  onDelete,
  imageOnly = false,
}: MediaLibraryProps) {
  const isManage = variant === 'manage';
  const isModal = !isManage;
  const [media, setMedia] = useState<Media[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<MediaFilterId>('all');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const isMounted = useRef(true);

  const fetchMediaPage = useCallback(
    async (targetPage: number, append: boolean): Promise<void> => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setError(null);
      }
      try {
        const headers = await getAuthHeaders();
        const response = await apiClient.get<MediaListResponse>(
          `/api/v1/media?page=${targetPage}&limit=${MEDIA_PAGE_SIZE}`,
          { headers },
        );

        if (!isMounted.current) {
          return;
        }
        const items = response.data ?? [];
        setTotal(response.meta?.pagination?.total ?? 0);
        setPage(targetPage);
        if (append) {
          setMedia((previous) => [...previous, ...items]);
        } else {
          setMedia(items);
        }
      } catch (err) {
        if (!isMounted.current) {
          return;
        }
        if (err instanceof ApiError && err.status === 401) {
          setError(SESSION_EXPIRED_MESSAGE);
          window.location.href = '/login';
          return;
        }
        setError(
          err instanceof ApiError
            ? err.message
            : 'No se pudieron cargar los medios',
        );
      } finally {
        if (isMounted.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [],
  );

  const uploadFile = useCallback(
    async (file: File): Promise<void> => {
      setUploading(true);
      setUploadError(null);
      try {
        const headers = await getAuthHeaders();
        const formData = new FormData();
        formData.append('file', file);
        await apiClient.post('/api/v1/media', formData, { headers });

        if (!isMounted.current) {
          return;
        }
        await fetchMediaPage(1, false);
      } catch (err) {
        if (!isMounted.current) {
          return;
        }
        if (err instanceof ApiError && err.status === 401) {
          setError(SESSION_EXPIRED_MESSAGE);
          window.location.href = '/login';
          return;
        }
        setUploadError(
          err instanceof ApiError
            ? err.message
            : 'No se pudo subir el archivo',
        );
      } finally {
        if (isMounted.current) {
          setUploading(false);
        }
      }
    },
    [fetchMediaPage],
  );

  const handleDeleteConfirm = useCallback(
    async (target: Media): Promise<void> => {
      if (!onDelete || deletingId !== null) {
        return;
      }
      setDeletingId(target.id);
      setDeleteError(null);
      try {
        await onDelete(target);
        if (!isMounted.current) {
          return;
        }
        setPendingDeleteId(null);
        // El contenedor ejecuta el DELETE real; al confirmarse se refresca el listado
        await fetchMediaPage(1, false);
      } catch (err) {
        if (!isMounted.current) {
          return;
        }
        setDeleteError(
          err instanceof Error ? err.message : DELETE_ERROR_MESSAGE,
        );
      } finally {
        if (isMounted.current) {
          setDeletingId(null);
        }
      }
    },
    [onDelete, deletingId, fetchMediaPage],
  );

  const handleFileChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>): void => {
      const file = event.target.files?.[0];
      // Permite seleccionar el mismo archivo de nuevo en un próximo intento
      event.target.value = '';
      if (!file || uploading) {
        return;
      }
      if (imageOnly && !file.type.startsWith(IMAGE_MIME_PREFIX)) {
        setUploadError(IMAGE_ONLY_UPLOAD_ERROR);
        return;
      }
      void uploadFile(file);
    },
    [uploading, uploadFile, imageOnly],
  );

  useEffect(() => {
    isMounted.current = true;
    if (open) {
      void fetchMediaPage(1, false);
    }

    return () => {
      isMounted.current = false;
    };
  }, [open, fetchMediaPage]);

  useEffect(() => {
    if (!open || !isModal) {
      return;
    }

    // Focus management: el foco entra al modal al abrirse
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        onClose?.();
      }
    };
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, isModal, onClose]);

  if (!open) {
    return null;
  }

  // En modo restringido a imágenes el filtro queda fijo: no hay forma de
  // volver a un listado con medios que no son seleccionables.
  const activeFilter: MediaFilterId = imageOnly ? 'image' : filter;
  const activeTab =
    FILTER_TABS.find((tab) => tab.id === activeFilter) ?? FILTER_TABS[0];
  const visibleMedia = media.filter(activeTab.matches);
  const hasMore = media.length < total;

  const catalogContent = (
    <>
      <div className={mediaLibraryClassNames.panelHeader}>
        <div>
          <h2 className={mediaLibraryClassNames.panelTitle}>
            Biblioteca de medios
          </h2>
          <p className={mediaLibraryClassNames.panelSubtitle}>
            {isManage ? MANAGE_HINT : MODE_HINTS[mode]}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            size="sm"
          >
            <Upload aria-hidden="true" />
            Subir archivo
          </Button>
          {isModal && (
            <button
              ref={closeButtonRef}
              type="button"
              onClick={() => onClose?.()}
              aria-label="Cerrar biblioteca de medios"
              className={mediaLibraryClassNames.closeButton}
            >
              <X aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept={imageOnly ? IMAGE_ACCEPT : ALL_ACCEPT}
        className="hidden"
        onChange={handleFileChange}
      />

      {uploadError !== null && (
        <p role="alert" className={mediaLibraryClassNames.uploadError}>
          {uploadError}
        </p>
      )}

      {deleteError !== null && (
        <p role="alert" className={mediaLibraryClassNames.manageDeleteError}>
          {deleteError}
        </p>
      )}

      {!imageOnly && media.length > 0 && !loading && !error && (
        <div className={mediaLibraryClassNames.filterBar}>
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={
                tab.id === filter
                  ? mediaLibraryClassNames.filterButtonActive
                  : mediaLibraryClassNames.filterButton
              }
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {loading && <p className={mediaLibraryClassNames.stateText}>Cargando medios...</p>}

      {!loading && error !== null && (
        <div className={mediaLibraryClassNames.stateError}>
          <p role="alert" className={mediaLibraryClassNames.stateText}>
            {error}
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => void fetchMediaPage(1, false)}
          >
            Reintentar
          </Button>
        </div>
      )}

      {!loading && error === null && media.length === 0 && (
        <div className={mediaLibraryClassNames.state}>
          <p className={mediaLibraryClassNames.stateText}>
            Aún no hay archivos. Sube el primero.
          </p>
        </div>
      )}

      {!loading && error === null && media.length > 0 && (
        <>
          <div className={mediaLibraryClassNames.grid} data-testid="media-grid">
            {visibleMedia.map((item) =>
              isManage ? (
                <MediaManageCard
                  key={item.id}
                  media={item}
                  isPendingDelete={pendingDeleteId === item.id}
                  isDeleting={deletingId === item.id}
                  deleteDisabled={deletingId !== null}
                  onRequestDelete={() => setPendingDeleteId(item.id)}
                  onCancelDelete={() => setPendingDeleteId(null)}
                  onConfirmDelete={() => void handleDeleteConfirm(item)}
                />
              ) : (
                <button
                  key={item.id}
                  type="button"
                  className={mediaLibraryClassNames.card}
                  onClick={() => onSelect?.(item)}
                  aria-label={`Seleccionar ${item.filename}`}
                >
                  <MediaCardVisual media={item} />
                </button>
              ),
            )}
          </div>
          {hasMore && (
            <div className="mt-3 flex justify-center">
              <Button
                type="button"
                variant="outline"
                onClick={() => void fetchMediaPage(page + 1, true)}
                disabled={loadingMore}
              >
                Cargar más
              </Button>
            </div>
          )}
        </>
      )}
    </>
  );

  if (isManage) {
    return (
      <section
        aria-label="Gestión de medios"
        className={mediaLibraryClassNames.manageContainer}
      >
        {catalogContent}
      </section>
    );
  }

  return (
    <div
      className={mediaLibraryClassNames.overlay}
      role="dialog"
      aria-modal="true"
      aria-label="Biblioteca de medios"
    >
      <div className={mediaLibraryClassNames.panel}>{catalogContent}</div>
    </div>
  );
}

interface MediaManageCardProps {
  media: Media;
  isPendingDelete: boolean;
  isDeleting: boolean;
  deleteDisabled: boolean;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
}

function MediaManageCard({
  media,
  isPendingDelete,
  isDeleting,
  deleteDisabled,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: MediaManageCardProps): JSX.Element {
  return (
    <div className={mediaLibraryClassNames.card}>
      <MediaCardVisual media={media} />
      {isPendingDelete ? (
        <div className={mediaLibraryClassNames.manageConfirmBar}>
          <span className={mediaLibraryClassNames.manageConfirmText}>
            ¿Eliminar este archivo? Esta acción no se puede deshacer.
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onConfirmDelete}
              disabled={isDeleting}
              className={mediaLibraryClassNames.manageDeleteButton}
            >
              {isDeleting ? 'Eliminando...' : 'Confirmar eliminación'}
            </button>
            <button
              type="button"
              onClick={onCancelDelete}
              disabled={isDeleting}
              className={mediaLibraryClassNames.manageActionButton}
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <div className={mediaLibraryClassNames.manageActions}>
          {/* Placeholder: la edición de medios es un follow-up fuera de alcance */}
          <button
            type="button"
            disabled
            aria-label={`Editar ${media.filename}`}
            className={mediaLibraryClassNames.manageActionButton}
          >
            <Pencil aria-hidden="true" className="size-3" />
            Editar
            <span className={mediaLibraryClassNames.manageSoonBadge}>Pronto</span>
          </button>
          <button
            type="button"
            onClick={onRequestDelete}
            disabled={deleteDisabled}
            aria-label={`Eliminar ${media.filename}`}
            className={mediaLibraryClassNames.manageDeleteButton}
          >
            <Trash2 aria-hidden="true" className="size-3" />
            Eliminar
          </button>
        </div>
      )}
    </div>
  );
}

function MediaCardVisual({ media }: { media: Media }): JSX.Element {
  return (
    <>
      <div className={mediaLibraryClassNames.thumbnail}>
        {isImage(media) ? (
          <img
            src={media.url}
            alt={media.filename}
            className={mediaLibraryClassNames.thumbnailImage}
            loading="lazy"
            decoding="async"
          />
        ) : (
          <FileText
            aria-hidden="true"
            className={mediaLibraryClassNames.thumbnailIcon}
          />
        )}
      </div>
      <div className={mediaLibraryClassNames.cardBody}>
        <span className={mediaLibraryClassNames.fileName}>
          {media.filename}
        </span>
        <span className={mediaLibraryClassNames.metaText}>
          {mediaTypeLabel(media)} · {formatMediaDate(media.created_at)}
        </span>
      </div>
    </>
  );
}
