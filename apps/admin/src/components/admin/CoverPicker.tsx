'use client';

/**
 * CoverPicker — Cover section of the article form.
 * Owns the media library modal (cover mode), resolves the preloaded
 * `cover_media_id` into a media document (with a neutral placeholder for
 * legacy URL values or deleted media) and reports the selected id to the form.
 */
import { useCallback, useEffect, useState } from 'react';
import type { Media } from '@webastro/shared-types';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { apiClient } from '@/lib/api-client';
import { articleFormClassNames } from '@/styles/class-names';
import { MediaLibrary } from './media/MediaLibrary';

interface CoverPickerProps {
  coverMediaId: string;
  saving: boolean;
  onChange: (coverMediaId: string) => void;
}

export function CoverPicker({
  coverMediaId,
  saving,
  onChange,
}: CoverPickerProps) {
  const [coverMedia, setCoverMedia] = useState<Media | null>(null);
  const [coverLoading, setCoverLoading] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);

  const resolveCover = useCallback(async (mediaId: string): Promise<void> => {
    setCoverLoading(true);
    try {
      const response = await apiClient.get<{ data: Media }>(
        `/api/v1/media/${mediaId}`,
      );
      setCoverMedia(response.data);
    } catch {
      // Valor legado (URL temporal) o medio eliminado: placeholder neutral
      setCoverMedia(null);
    } finally {
      setCoverLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!coverMediaId) {
      setCoverMedia(null);
      return;
    }
    if (coverMedia?.id === coverMediaId) {
      return;
    }
    void resolveCover(coverMediaId);
  }, [coverMediaId, coverMedia, resolveCover]);

  const handleSelect = useCallback(
    (media: Media): void => {
      setCoverMedia(media);
      onChange(media.id);
      setLibraryOpen(false);
    },
    [onChange],
  );

  const handleRemove = useCallback((): void => {
    setCoverMedia(null);
    onChange('');
  }, [onChange]);

  return (
    <div className={articleFormClassNames.fieldGroup}>
      <Label>Portada</Label>
      <div className={articleFormClassNames.coverRow}>
        {coverMedia !== null ? (
          <img
            src={coverMedia.url}
            alt="Portada del artículo"
            className={articleFormClassNames.coverPreview}
            loading="lazy"
            decoding="async"
          />
        ) : (
          coverMediaId !== '' &&
          !coverLoading && (
            <div className={articleFormClassNames.coverPlaceholder}>
              Vista previa no disponible
            </div>
          )
        )}
        <div className={articleFormClassNames.coverActions}>
          <Button
            type="button"
            variant="outline"
            onClick={() => setLibraryOpen(true)}
            disabled={saving}
          >
            Seleccionar portada
          </Button>
          {coverMediaId !== '' && (
            <Button
              type="button"
              variant="ghost"
              onClick={handleRemove}
              disabled={saving}
            >
              Remover portada
            </Button>
          )}
        </div>
      </div>
      <p className={articleFormClassNames.mutedText}>
        Imagen de portada seleccionada desde la biblioteca de medios.
      </p>

      <MediaLibrary
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        mode="cover"
        onSelect={handleSelect}
      />
    </div>
  );
}
