'use client';

/**
 * ProfileForm — isla React del perfil propio (/admin/profile).
 * Carga el perfil con GET /api/v1/auth/me y guarda full_name y avatar_url con
 * PATCH /api/v1/auth/me, ambos con el Firebase ID token vigente.
 *
 * El gate de sesión (useAuthReady) evita que el estado transitorio sin sesión
 * dispare un 401 espurio con redirección al login.
 */
import { useCallback, useEffect, useState } from 'react';
import type { Media, User } from '@webastro/shared-types';
import { apiClient, ApiError } from '@/lib/api-client';
import { getAuthHeaders } from '@/lib/auth-headers';
import { useAuthReady } from '@/lib/use-auth-ready';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MediaLibrary } from '@/components/admin/media/MediaLibrary';
import { profileFormClassNames } from '@/styles/class-names';

const SESSION_EXPIRED_MESSAGE =
  'Tu sesión ha expirado. Redirigiendo al login...';
const LOAD_ERROR_MESSAGE = 'No se pudo cargar el perfil';
const SAVE_ERROR_MESSAGE = 'No se pudo actualizar el perfil';
const FULL_NAME_ERROR = 'El nombre completo no puede estar vacío';
const SUCCESS_MESSAGE = 'Perfil actualizado correctamente';

interface ProfileResponse {
  data: User;
}

export function ProfileForm() {
  const authReady = useAuthReady();
  const [profile, setProfile] = useState<User | null>(null);
  const [fullName, setFullName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);

  const redirectToLogin = useCallback((): void => {
    window.location.href = '/login';
  }, []);

  const loadProfile = useCallback(async (): Promise<void> => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const headers = await getAuthHeaders();
      const response = await apiClient.get<ProfileResponse>('/api/v1/auth/me', {
        headers,
      });
      setProfile(response.data);
      setFullName(response.data.full_name);
      setAvatarUrl(response.data.avatar_url);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        redirectToLogin();
        return;
      }
      setLoadError(err instanceof Error ? err.message : LOAD_ERROR_MESSAGE);
    } finally {
      setIsLoading(false);
    }
  }, [redirectToLogin]);

  useEffect(() => {
    if (!authReady) return;
    void loadProfile();
  }, [authReady, loadProfile]);

  const handleSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    event.preventDefault();
    setNameError(null);
    setSaveError(null);
    setIsSaved(false);

    const trimmedFullName = fullName.trim();
    if (trimmedFullName.length === 0) {
      setNameError(FULL_NAME_ERROR);
      return;
    }

    setIsSaving(true);
    try {
      const headers = await getAuthHeaders();
      const response = await apiClient.patch<ProfileResponse>(
        '/api/v1/auth/me',
        { full_name: trimmedFullName, avatar_url: avatarUrl },
        { headers },
      );
      setProfile(response.data);
      setFullName(response.data.full_name);
      setAvatarUrl(response.data.avatar_url);
      setIsSaved(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        redirectToLogin();
        return;
      }
      setSaveError(err instanceof Error ? err.message : SAVE_ERROR_MESSAGE);
    } finally {
      setIsSaving(false);
    }
  };

  const handleAvatarSelect = useCallback((media: Media): void => {
    setAvatarUrl(media.url);
    setIsLibraryOpen(false);
    setIsSaved(false);
  }, []);

  if (!authReady) {
    return <p className={profileFormClassNames.mutedText}>Cargando sesión...</p>;
  }

  if (loadError) {
    return (
      <div className={profileFormClassNames.state}>
        <p role="alert" className={profileFormClassNames.destructiveAlert}>
          {loadError}
        </p>
        <Button variant="outline" onClick={() => void loadProfile()}>
          Reintentar
        </Button>
      </div>
    );
  }

  if (!profile) {
    return (
      <p className={profileFormClassNames.mutedText}>
        {isLoading ? 'Cargando perfil...' : LOAD_ERROR_MESSAGE}
      </p>
    );
  }

  return (
    <div className={profileFormClassNames.container}>
      <h1 className={profileFormClassNames.heading}>Mi perfil</h1>

      <form onSubmit={handleSubmit} className={profileFormClassNames.fieldGroup}>
        <div className={profileFormClassNames.fieldGroup}>
          <Label htmlFor="profile-email">Email</Label>
          <Input
            id="profile-email"
            value={profile.email}
            readOnly
            className={profileFormClassNames.readOnlyInput}
          />
          <p className={profileFormClassNames.mutedText}>
            El email no se puede cambiar desde el perfil.
          </p>
        </div>

        <div className={profileFormClassNames.fieldGroup}>
          <Label htmlFor="profile-role">Rol</Label>
          <Input
            id="profile-role"
            value={profile.role}
            readOnly
            className={profileFormClassNames.readOnlyInput}
          />
        </div>

        <div className={profileFormClassNames.fieldGroup}>
          <Label htmlFor="profile-full-name">Nombre completo</Label>
          <Input
            id="profile-full-name"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            disabled={isSaving}
          />
          {nameError && (
            <p role="alert" className={profileFormClassNames.fieldError}>
              {nameError}
            </p>
          )}
        </div>

        <div className={profileFormClassNames.fieldGroup}>
          <Label htmlFor="profile-avatar">Avatar</Label>
          <div className={profileFormClassNames.avatarRow}>
            {avatarUrl ? (
              <img
                id="profile-avatar"
                src={avatarUrl}
                alt="Avatar actual"
                className={profileFormClassNames.avatarPreview}
              />
            ) : (
              <span
                id="profile-avatar"
                className={profileFormClassNames.avatarPlaceholder}
              >
                Sin avatar
              </span>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsLibraryOpen(true)}
              disabled={isSaving}
            >
              Cambiar avatar
            </Button>
          </div>
        </div>

        {saveError && (
          <p role="alert" className={profileFormClassNames.destructiveAlert}>
            {saveError}
          </p>
        )}

        {isSaved && (
          <p role="status" className={profileFormClassNames.successAlert}>
            {SUCCESS_MESSAGE}
          </p>
        )}

        <div className={profileFormClassNames.actions}>
          <Button type="submit" disabled={isSaving}>
            {isSaving ? 'Guardando...' : 'Guardar cambios'}
          </Button>
        </div>
      </form>

      <MediaLibrary
        open={isLibraryOpen}
        onClose={() => setIsLibraryOpen(false)}
        mode="avatar"
        onSelect={handleAvatarSelect}
        imageOnly
      />
    </div>
  );
}
