import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import TailAdminLogin from './TailAdminLogin';
import { apiClient, ApiError } from '../../lib/api-client';
import { expectClassTokens } from '../../test-utils/class-names';

vi.mock('../../lib/api-client', () => ({
  apiClient: {
    post: vi.fn(),
  },
  ApiError: class ApiError extends Error {
    type: string;
    status?: number;
    constructor(type: string, message: string, status?: number) {
      super(message);
      this.name = 'ApiError';
      this.type = type;
      this.status = status;
    }
  },
}));

const mockGetIdToken = vi.fn().mockResolvedValue('mock-firebase-id-token');
const mockUser = { uid: 'test-uid', getIdToken: mockGetIdToken };
const mockSignInWithEmailAndPassword = vi.fn().mockResolvedValue({ user: mockUser });

vi.mock('firebase/auth', () => ({
  signInWithEmailAndPassword: (...args: any[]) => mockSignInWithEmailAndPassword(...args),
}));

vi.mock('../../lib/firebase', () => ({
  auth: { name: 'mock-auth' },
}));

const LOGIN_CARD_CLASSES = [
  'bg-white',
  'border',
  'border-gray-300',
  'rounded-md',
  'shadow-sm',
  'p-8',
  'sm:p-10',
  'space-y-6',
];

const TEXT_INPUT_CLASSES = [
  'w-full',
  'border',
  'border-gray-300',
  'rounded-md',
  'px-4',
  'py-2',
  'text-gray-900',
  'bg-transparent',
  'outline-none',
  'focus:border-blue-600',
  'focus:ring-2',
  'focus:ring-blue-200',
  'disabled:opacity-60',
  'disabled:cursor-not-allowed',
  'placeholder-gray-400',
];

const FIELD_ERROR_CLASSES = ['text-red-600', 'text-xs', 'font-semibold'];

const FORM_ERROR_CLASSES = [
  'form-error',
  'p-3',
  'rounded-md',
  'bg-red-50',
  'border',
  'border-red-200',
  'text-red-700',
  'text-sm',
  'font-semibold',
];

const SUBMIT_BUTTON_CLASSES = [
  'w-full',
  'rounded-md',
  'bg-blue-600',
  'py-3',
  'text-white',
  'font-semibold',
  'transition-all',
  'disabled:opacity-60',
  'disabled:cursor-not-allowed',
  'hover:bg-blue-700',
];

const SPINNER_CLASSES = [
  'mr-2',
  'inline-block',
  'w-4',
  'h-4',
  'border-2',
  'border-white',
  'border-t-transparent',
  'rounded-full',
  'animate-spin',
];

const SUCCESS_STATE_CLASSES = [
  'flex',
  'flex-col',
  'items-center',
  'justify-center',
  'min-h-screen',
  'p-4',
  'text-center',
];

const SUCCESS_ICON_CLASSES = [
  'w-12',
  'h-12',
  'bg-green-600',
  'rounded-full',
  'flex',
  'items-center',
  'justify-center',
  'mb-4',
];

const SUCCESS_SVG_CLASSES = ['w-6', 'h-6', 'text-white'];
const SUCCESS_TEXT_CLASSES = ['text-gray-900', 'text-base'];

describe('TailAdminLogin', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders without errors', () => {
    render(<TailAdminLogin />);
    const emailInput = screen.getByRole('textbox', { name: /correo electrónico/i });
    const passwordInput = screen.getByLabelText(/^contraseña$/i);
    const submitButton = screen.getByRole('button', { name: /iniciar sesión/i });

    expect(emailInput).toBeInTheDocument();
    expect(passwordInput).toBeInTheDocument();
    expect(submitButton).toBeInTheDocument();
    expectClassTokens(emailInput, TEXT_INPUT_CLASSES);
    expectClassTokens(passwordInput, TEXT_INPUT_CLASSES);
    expectClassTokens(submitButton, SUBMIT_BUTTON_CLASSES);
    expectClassTokens(submitButton.parentElement!, LOGIN_CARD_CLASSES);
  });

  it('shows email error when email is invalid on submit', async () => {
    render(<TailAdminLogin />);

    const emailInput = screen.getByRole('textbox', { name: /correo electrónico/i });
    await fireEvent.change(emailInput, { target: { value: 'no-es-email' } });
    await fireEvent.click(screen.getByRole('button', { name: /iniciar sesión/i }));

    await waitFor(() => {
      expect(screen.getByText(/email inválido/i)).toBeInTheDocument();
    });
    expectClassTokens(screen.getByText(/email inválido/i), FIELD_ERROR_CLASSES);
  });

  it('shows password error when password is less than 8 characters on submit', async () => {
    render(<TailAdminLogin />);

    const passwordInput = screen.getByLabelText(/^contraseña$/i);
    await fireEvent.change(passwordInput, { target: { value: 'short' } });
    await fireEvent.click(screen.getByRole('button', { name: /iniciar sesión/i }));

    await waitFor(() => {
      expect(screen.getByText(/al menos 8 caracteres/i)).toBeInTheDocument();
    });
    expectClassTokens(
      screen.getByText(/al menos 8 caracteres/i),
      FIELD_ERROR_CLASSES,
    );
  });

  it('does not submit if form is invalid', async () => {
    const mockPost = vi.mocked(apiClient.post);
    render(<TailAdminLogin />);

    const submitButton = screen.getByRole('button', { name: /iniciar sesión/i });
    await fireEvent.click(submitButton);

    await waitFor(() => {
      expect(mockPost).not.toHaveBeenCalled();
      expect(mockSignInWithEmailAndPassword).not.toHaveBeenCalled();
    });
  });

  it('handles Firebase invalid credentials error', async () => {
    const error = Object.assign(new Error('Invalid credential'), {
      code: 'auth/invalid-credential',
    });
    mockSignInWithEmailAndPassword.mockRejectedValueOnce(error);

    render(<TailAdminLogin />);

    await fireEvent.change(screen.getByRole('textbox', { name: /correo electrónico/i }), { target: { value: 'admin@example.com' } });
    await fireEvent.change(screen.getByLabelText(/^contraseña$/i), { target: { value: 'password123' } });
    await fireEvent.click(screen.getByRole('button', { name: /iniciar sesión/i }));

    await waitFor(() => {
      expect(screen.getByText(/credenciales inválidas/i)).toBeInTheDocument();
    });
  });

  it('handles Firebase too many requests error', async () => {
    const error = Object.assign(new Error('Too many requests'), {
      code: 'auth/too-many-requests',
    });
    mockSignInWithEmailAndPassword.mockRejectedValueOnce(error);

    render(<TailAdminLogin />);

    await fireEvent.change(screen.getByRole('textbox', { name: /correo electrónico/i }), { target: { value: 'admin@example.com' } });
    await fireEvent.change(screen.getByLabelText(/^contraseña$/i), { target: { value: 'password123' } });
    await fireEvent.click(screen.getByRole('button', { name: /iniciar sesión/i }));

    await waitFor(() => {
      expect(screen.getByText(/demasiados intentos/i)).toBeInTheDocument();
    });
  });

  it('handles API error after successful Firebase auth', async () => {
    const mockPost = vi.mocked(apiClient.post);
    mockPost.mockRejectedValueOnce(new ApiError('HTTP_ERROR', 'Credenciales inválidas', 401));

    render(<TailAdminLogin />);

    await fireEvent.change(screen.getByRole('textbox', { name: /correo electrónico/i }), { target: { value: 'admin@example.com' } });
    await fireEvent.change(screen.getByLabelText(/^contraseña$/i), { target: { value: 'password123' } });
    await fireEvent.click(screen.getByRole('button', { name: /iniciar sesión/i }));

    await waitFor(() => {
      expect(mockSignInWithEmailAndPassword).toHaveBeenCalled();
      expect(screen.getByText(/credenciales inválidas/i)).toBeInTheDocument();
    });
    expectClassTokens(screen.getByRole('alert'), FORM_ERROR_CLASSES);
  });

  it('shows the submit spinner while authentication is pending', async () => {
    const mockPost = vi.mocked(apiClient.post);
    mockPost.mockImplementation(() => new Promise(() => {}));

    render(<TailAdminLogin />);

    await fireEvent.change(screen.getByRole('textbox', { name: /correo electrónico/i }), { target: { value: 'admin@example.com' } });
    await fireEvent.change(screen.getByLabelText(/^contraseña$/i), { target: { value: 'password123' } });
    await fireEvent.click(screen.getByRole('button', { name: /iniciar sesión/i }));

    const pendingButton = await screen.findByRole('button', {
      name: /iniciando sesión/i,
    });
    const spinner = pendingButton.querySelector('span');

    expect(spinner).not.toBeNull();
    expectClassTokens(spinner!, SPINNER_CLASSES);
  });

  it('submits successfully and enters success state (redirect to /admin)', async () => {
    const mockPost = vi.mocked(apiClient.post);
    mockPost.mockResolvedValueOnce({
      data: {
        user: { id: '1', email: 'admin@example.com', role: 'admin' },
      },
      meta: { message: 'Login exitoso' },
    });

    render(<TailAdminLogin />);

    await fireEvent.change(screen.getByRole('textbox', { name: /correo electrónico/i }), { target: { value: 'admin@example.com' } });
    await fireEvent.change(screen.getByLabelText(/^contraseña$/i), { target: { value: 'password123' } });
    await fireEvent.click(screen.getByRole('button', { name: /iniciar sesión/i }));

    await waitFor(() => {
      expect(mockSignInWithEmailAndPassword).toHaveBeenCalledWith(
        { name: 'mock-auth' },
        'admin@example.com',
        'password123',
      );
      expect(mockGetIdToken).toHaveBeenCalled();
      expect(mockPost).toHaveBeenCalledWith('/auth/login', {
        id_token: 'mock-firebase-id-token',
      });
    });

    // Component should enter success state before redirect
    await waitFor(() => {
      expect(screen.getByText(/iniciando sesión/i)).toBeInTheDocument();
    });

    const successState = screen.getByRole('status', {
      name: 'Autenticación exitosa',
    });
    const successIcon = successState.firstElementChild;
    const successSvg = successState.querySelector('svg');
    const successText = screen.getByText(/iniciando sesión/i);

    expectClassTokens(successState, SUCCESS_STATE_CLASSES);
    expect(successIcon).not.toBeNull();
    expectClassTokens(successIcon!, SUCCESS_ICON_CLASSES);
    expect(successSvg).not.toBeNull();
    expectClassTokens(successSvg!, SUCCESS_SVG_CLASSES);
    expectClassTokens(successText, SUCCESS_TEXT_CLASSES);

    // Fast-forward timers to trigger the redirect setTimeout
    vi.useFakeTimers();
    vi.advanceTimersByTime(500);
    vi.useRealTimers();
  });
});
