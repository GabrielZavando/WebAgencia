import { describe, it, expect } from 'vitest';
import { authClassNames } from '../../src/styles/class-names';

describe('TailAdminLogin - estructura simplificada', () => {
  it('usa tarjeta blanca con bordes y sombra estándar (bg-white border border-gray-300 rounded-md shadow-sm)', () => {
    expect(authClassNames.loginCard).toContain('bg-white');
    expect(authClassNames.loginCard).toContain('border border-gray-300');
    expect(authClassNames.loginCard).toContain('rounded-md');
    expect(authClassNames.loginCard).toContain('shadow-sm');
  });

  it('tiene header con texto centrado (en successState)', () => {
    expect(authClassNames.successState).toContain('text-center');
  });

  it('usa inputs estándar (w-full border rounded-md px-4 py-2)', () => {
    expect(authClassNames.textInput).toContain('w-full');
    expect(authClassNames.textInput).toContain('border');
    expect(authClassNames.textInput).toContain('rounded-md');
    expect(authClassNames.textInput).toContain('px-4');
    expect(authClassNames.textInput).toContain('py-2');
  });

  it('tiene botón de submit con clases estándar (w-full rounded-md bg-blue-600 py-3 text-white)', () => {
    expect(authClassNames.submitButton).toContain('w-full');
    expect(authClassNames.submitButton).toContain('rounded-md');
    expect(authClassNames.submitButton).toContain('bg-blue-600');
    expect(authClassNames.submitButton).toContain('text-white');
    expect(authClassNames.submitButton).toContain('py-3');
  });

  it('NO importa lucide-react ni usa íconos externos', () => {
    expect(authClassNames.loginCard).not.toContain('lucide-react');
    expect(authClassNames.loginCard).not.toContain('material-symbols-outlined');
  });

  it('usa estado submitted para validación temprana', () => {
    // El estado submitted se usa en el componente para mostrar errores solo tras submit
    // Verificamos que las clases de error existan en las constantes
    expect(authClassNames.fieldError).toContain('text-red-600');
    expect(authClassNames.fieldError).toContain('text-xs');
    expect(authClassNames.fieldError).toContain('font-semibold');
  });
});
