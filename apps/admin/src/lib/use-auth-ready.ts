'use client';

import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from './firebase';

/**
 * Resuelve la primera emisión de `onAuthStateChanged` para que las islas
 * puedan diferir su primera petición autenticada hasta que la sesión de
 * Firebase esté restaurada, evitando un `401` espurio durante el estado
 * transitorio `currentUser === null`.
 */
export function useAuthReady(): boolean {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    if (!auth) {
      // Firebase sin configurar: sin gate, para que el 401 de la API active
      // el comportamiento de sesión expirada de cada isla.
      setIsReady(true);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, () => {
      setIsReady(true);
    });

    return () => unsubscribe();
  }, []);

  return isReady;
}
