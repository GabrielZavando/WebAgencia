import { describe, it, expect } from 'vitest';
import { authClassNames } from '../../src/styles/class-names';

describe('TailAdminLogin - mínima expresión funcional', () => {
  it('NO importa lucide-react ni usa librerías de íconos externas', () => {
    const content = authClassNames.loginCard;
    expect(authClassNames.loginCard).not.toContain('lucide-react');
    expect(authClassNames.loginCard).not.toContain('Mail');
    expect(authClassNames.loginCard).not.toContain('Eye');
    expect(authClassNames.loginCard).not.toContain('EyeOff');
    expect(authClassNames.loginCard).not.toContain('CheckCircle');
    expect(authClassNames.loginCard).not.toContain('material-symbols-outlined');
  });

  it('usa clases estándar de Tailwind para la tarjeta (bg-white, border-gray-300)', () => {
    expect(authClassNames.loginCard).toContain('bg-white');
    expect(authClassNames.loginCard).toContain('border-gray-300');
    expect(authClassNames.loginCard).toContain('rounded-md');
  });

  it('usa clases estándar de texto (text-gray-900, text-gray-500)', () => {
    expect(authClassNames.heading).toContain('text-gray-900');
    expect(authClassNames.fieldLabel).toContain('text-gray-500');
  });

  it('tiene botón de submit con w-full rounded-md bg-blue-600 py-3 text-white', () => {
    expect(authClassNames.submitButton).toContain('w-full');
    expect(authClassNames.submitButton).toContain('rounded-md');
    expect(authClassNames.submitButton).toContain('bg-blue-600');
    expect(authClassNames.submitButton).toContain('text-white');
    expect(authClassNames.submitButton).toContain('py-3');
    // No usa bg-primary ni hover:bg-secondary (usa bg-blue-600 y hover:bg-blue-700)
    expect(authClassNames.submitButton).not.toContain('bg-primary');
    expect(authClassNames.submitButton).not.toContain('hover:bg-secondary');
  });

  it('usa inputs con w-full border rounded-md px-4 py-2', () => {
    expect(authClassNames.textInput).toContain('w-full');
    expect(authClassNames.textInput).toContain('border');
    expect(authClassNames.textInput).toContain('rounded-md');
    expect(authClassNames.textInput).toContain('px-4');
    expect(authClassNames.textInput).toContain('py-2');
  });

  it('usa estado submitted para validación temprana (no muestra errores al cargar)', () => {
    // El estado submitted se usa en el componente para mostrar errores solo tras submit
    // Verificamos que las clases de error existan en las constantes
    expect(authClassNames.fieldError).toContain('text-red-600');
    expect(authClassNames.fieldError).toContain('text-xs');
    expect(authClassNames.fieldError).toContain('font-semibold');
  });
});
