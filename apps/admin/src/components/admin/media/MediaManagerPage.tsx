'use client';

/**
 * MediaManagerPage — container island for the standalone media management
 * view (/admin/media). Mounts MediaLibrary in "manage" variant and executes
 * the real DELETE /api/v1/media/{id} call with the Firebase Bearer token,
 * handling 401 like the rest of the admin panel (redirect to /login).
 *
 * Auth-ready gate (design.md D7): the library (and its first fetch) only
 * renders after onAuthStateChanged's first emission, so the transient
 * `currentUser === null` state during session restoration cannot trigger
 * a spurious 401 → /login redirect.
 */
import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import type { Media } from '@webastro/shared-types';
import { apiClient, ApiError } from '@/lib/api-client';
import { getAuthHeaders } from '@/lib/auth-headers';
import { auth } from '@/lib/firebase';
import { MediaLibrary } from './MediaLibrary';

const SESSION_EXPIRED_MESSAGE = 'Tu sesión ha expirado. Redirigiendo al login...';
const DELETE_ERROR_MESSAGE = 'No se pudo eliminar el archivo';

export function MediaManagerPage() {
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    if (!auth) {
      // Firebase no configurado: sin gate, para que el 401 de la API
      // active el comportamiento spec'd de la biblioteca (redirect a /login)
      setAuthReady(true);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, () => {
      setAuthReady(true);
    });

    return () => unsubscribe();
  }, []);

  const handleDelete = useCallback(async (media: Media): Promise<void> => {
    const headers = await getAuthHeaders();
    try {
      await apiClient.delete(`/api/v1/media/${media.id}`, { headers });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        window.alert(SESSION_EXPIRED_MESSAGE);
        window.location.href = '/login';
        return;
      }
      throw err instanceof Error ? err : new Error(DELETE_ERROR_MESSAGE);
    }
  }, []);

  if (!authReady) {
    return (
      <p className="text-sm text-text-muted">Cargando sesión...</p>
    );
  }

  return <MediaLibrary variant="manage" onDelete={handleDelete} />;
}
