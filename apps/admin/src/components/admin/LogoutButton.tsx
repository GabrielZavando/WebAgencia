'use client';

import * as React from 'react';
import { signOut } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { navigate } from '@/lib/navigate';

const LOGOUT_ERROR_MESSAGE = 'No se pudo cerrar sesión. Intenta de nuevo.';

interface LogoutButtonProps {
  /** Clases del sidebar; el componente no define utilidades inline. */
  className?: string;
}

export function LogoutButton({ className }: LogoutButtonProps) {
  const [isPending, setIsPending] = React.useState(false);
  const [hasError, setHasError] = React.useState(false);

  const handleClick = async (): Promise<void> => {
    setHasError(false);

    // Without Firebase configured there is no session to close: the panel
    // must still send the user to the login page.
    if (!auth) {
      navigate('/login');
      return;
    }

    setIsPending(true);

    try {
      await signOut(auth);
      navigate('/login');
    } catch {
      // The session may still be alive: keep the user in the panel and let
      // them retry instead of redirecting to a page that would bounce back.
      setHasError(true);
      setIsPending(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        disabled={isPending}
        className={className}
      >
        Cerrar sesión
      </button>
      {hasError && <p role="alert">{LOGOUT_ERROR_MESSAGE}</p>}
    </>
  );
}
