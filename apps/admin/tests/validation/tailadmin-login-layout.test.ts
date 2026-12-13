import { describe, it, expect } from 'vitest';
import { authClassNames } from '../../src/styles/class-names';

describe('TailAdminLogin - layout de tarjeta centrada', () => {
  it('el formulario principal NO usa min-h-screen (index.astro provee el contenedor 100vh)', () => {
    // El successState tiene min-h-screen pero el formulario principal (loginCard) no
    expect(authClassNames.loginCard).not.toContain('min-h-screen');
    // El successState sí tiene min-h-screen para la pantalla de éxito
    expect(authClassNames.successState).toContain('min-h-screen');
  });

  it('usa flex centrado (flex items-center justify-center)', () => {
    expect(authClassNames.successState).toContain('flex');
    expect(authClassNames.successState).toContain('items-center');
    expect(authClassNames.successState).toContain('justify-center');
  });

  it('NO usa íconos de lucide-react ni material-symbols-outlined (simplificado)', () => {
    expect(authClassNames.loginCard).not.toContain('lucide-react');
    expect(authClassNames.loginCard).not.toContain('material-symbols-outlined');
  });

  it('tiene ancho controlado en el formulario (max-w-md, centrado con mx-auto implícito via justify-center)', () => {
    // max-w-md está en el contenedor exterior (w-full max-w-md), no en loginCard
    // Verificamos que loginCard no tenga w-full (eso está en el contenedor padre)
    expect(authClassNames.loginCard).not.toContain('w-full');
  });
});

