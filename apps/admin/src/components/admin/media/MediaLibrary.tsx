'use client';

/**
 * MediaLibrary — Media library modal for the admin panel.
 * Lists media from GET /api/v1/media with a client-side type filter
 * (all / images / PDFs), exposes the upload entry point and lets the
 * caller consume the selected medium (cover image or PDF attachment).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { FileText, Upload, X } from 'lucide-react';
import type { Media } from '@webastro/shared-types';
import { apiClient, ApiError } from '@/lib/api-client';
import { getAuthHeaders } from '@/lib/auth-headers';
import { Button } from '@/components/ui/button';
import { mediaLibraryClassNames } from '@/styles/class-names';

const MEDIA_PAGE_SIZE = 10;
const IMAGE_MIME_PREFIX = 'image/';
const PDF_MIME_TYPE = 'application/pdf';
const SESSION_EXPIRED_MESSAGE = 'Tu sesión ha expirado. Redirigiendo al login...';

type MediaFilterId = 'all' | 'image' | 'pdf';

interface MediaLibraryProps {
  open: boolean;
  onClose: () => void;
  mode: 'cover' | 'pdf';
  onSelect: (media: Media) => void;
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

const MODE_HINTS: Record<MediaLibraryProps['mode'], string> = {
  cover: 'Selecciona una imagen para usarla como portada del artículo.',
  pdf: 'Selecciona un PDF para insertarlo como enlace en el contenido.',
};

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
  open,
  onClose,
  mode,
  onSelect,
}: MediaLibraryProps) {
  const [media, setMedia] = useState<Media[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<MediaFilterId>('all');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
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

  const handleFileChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>): void => {
      const file = event.target.files?.[0];
      // Permite seleccionar el mismo archivo de nuevo en un próximo intento
      event.target.value = '';
      if (!file || uploading) {
        return;
      }
      void uploadFile(file);
    },
    [uploading, uploadFile],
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
    if (!open) {
      return;
    }

    // Focus management: el foco entra al modal al abrirse
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  const activeTab = FILTER_TABS.find((tab) => tab.id === filter) ?? FILTER_TABS[0];
  const visibleMedia = media.filter(activeTab.matches);
  const hasMore = media.length < total;

  return (
    <div
      className={mediaLibraryClassNames.overlay}
      role="dialog"
      aria-modal="true"
      aria-label="Biblioteca de medios"
    >
      <div className={mediaLibraryClassNames.panel}>
        <div className={mediaLibraryClassNames.panelHeader}>
          <div>
            <h2 className={mediaLibraryClassNames.panelTitle}>
              Biblioteca de medios
            </h2>
            <p className={mediaLibraryClassNames.panelSubtitle}>
              {MODE_HINTS[mode]}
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
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Cerrar biblioteca de medios"
              className={mediaLibraryClassNames.closeButton}
            >
              <X aria-hidden="true" />
            </button>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,application/pdf"
          className="hidden"
          onChange={handleFileChange}
        />

        {uploadError !== null && (
          <p role="alert" className={mediaLibraryClassNames.uploadError}>
            {uploadError}
          </p>
        )}

        {media.length > 0 && !loading && !error && (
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
              {visibleMedia.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={mediaLibraryClassNames.card}
                  onClick={() => onSelect(item)}
                  aria-label={`Seleccionar ${item.filename}`}
                >
                  <div className={mediaLibraryClassNames.thumbnail}>
                    {isImage(item) ? (
                      <img
                        src={item.url}
                        alt={item.filename}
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
                      {item.filename}
                    </span>
                    <span className={mediaLibraryClassNames.metaText}>
                      {mediaTypeLabel(item)} · {formatMediaDate(item.created_at)}
                    </span>
                  </div>
                </button>
              ))}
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
      </div>
    </div>
  );
}
