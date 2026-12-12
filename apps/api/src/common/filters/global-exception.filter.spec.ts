import {
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { GlobalExceptionFilter } from './global-exception.filter';

describe('GlobalExceptionFilter', () => {
  let filter: GlobalExceptionFilter;

  const createMockHost = (): {
    host: ArgumentsHost;
    status: jest.Mock;
    json: jest.Mock;
  } => {
    const status = jest.fn();
    const json = jest.fn();
    const response = { status, json };
    // Express responses are chainable: res.status(code) returns res
    status.mockReturnValue(response);
    const host = {
      switchToHttp: () => ({
        getResponse: () => response,
      }),
    } as unknown as ArgumentsHost;

    return { host, status, json };
  };

  beforeEach(() => {
    filter = new GlobalExceptionFilter();
    // Silence logger output during tests and allow call assertions
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should be defined', () => {
    expect(filter).toBeDefined();
  });

  describe('HttpException with object response', () => {
    it('should map known status and body fields to the standard error shape', () => {
      const { host, status, json } = createMockHost();
      const exception = new HttpException(
        {
          error: 'Not Found',
          message: 'Usuario no encontrado',
          statusCode: HttpStatus.NOT_FOUND,
        },
        HttpStatus.NOT_FOUND,
      );

      filter.catch(exception, host);

      expect(status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
      expect(json).toHaveBeenCalledWith({
        error: 'Not Found',
        message: 'Usuario no encontrado',
        statusCode: HttpStatus.NOT_FOUND,
      });
    });

    it('should fall back to the mapped error name when body lacks error field', () => {
      const { host, json } = createMockHost();
      const exception = new HttpException(
        { message: 'Datos inválidos', statusCode: HttpStatus.BAD_REQUEST },
        HttpStatus.BAD_REQUEST,
      );

      filter.catch(exception, host);

      expect(json).toHaveBeenCalledWith({
        error: 'Bad Request',
        message: 'Datos inválidos',
        statusCode: HttpStatus.BAD_REQUEST,
      });
    });

    it('should fall back to the exception message when body lacks message field', () => {
      const { host, json } = createMockHost();
      const exception = new HttpException(
        { error: 'Bad Request', statusCode: HttpStatus.BAD_REQUEST },
        HttpStatus.BAD_REQUEST,
      );

      filter.catch(exception, host);

      expect(json).toHaveBeenCalledWith({
        error: 'Bad Request',
        message: exception.message,
        statusCode: HttpStatus.BAD_REQUEST,
      });
    });

    it('should map 422 to Unprocessable Entity', () => {
      const { host, status, json } = createMockHost();
      const exception = new HttpException(
        { error: 'Unprocessable Entity', message: 'Payload inválido' },
        HttpStatus.UNPROCESSABLE_ENTITY,
      );

      filter.catch(exception, host);

      expect(status).toHaveBeenCalledWith(HttpStatus.UNPROCESSABLE_ENTITY);
      expect(json).toHaveBeenCalledWith({
        error: 'Unprocessable Entity',
        message: 'Payload inválido',
        statusCode: HttpStatus.UNPROCESSABLE_ENTITY,
      });
    });
  });

  describe('HttpException with string response', () => {
    it('should use the mapped error name and the string as message', () => {
      const { host, status, json } = createMockHost();
      const exception = new HttpException(
        'Recurso no encontrado',
        HttpStatus.NOT_FOUND,
      );

      filter.catch(exception, host);

      expect(status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
      expect(json).toHaveBeenCalledWith({
        error: 'Not Found',
        message: 'Recurso no encontrado',
        statusCode: HttpStatus.NOT_FOUND,
      });
    });

    it('should use the generic Error name for unmapped statuses', () => {
      const { host, json } = createMockHost();
      const exception = new HttpException('Conflicto', HttpStatus.CONFLICT);

      filter.catch(exception, host);

      expect(json).toHaveBeenCalledWith({
        error: 'Error',
        message: 'Conflicto',
        statusCode: HttpStatus.CONFLICT,
      });
    });
  });

  describe('generic Error', () => {
    it('should respond 500 with the generic Spanish message', () => {
      const { host, status, json } = createMockHost();

      filter.catch(new Error('boom'), host);

      expect(status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
      expect(json).toHaveBeenCalledWith({
        error: 'Internal Server Error',
        message: 'Ocurrió un error inesperado',
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      });
    });

    it('should log the unhandled exception with its stack', () => {
      const { host } = createMockHost();
      const error = new Error('boom');

      filter.catch(error, host);

      expect(Logger.prototype.error).toHaveBeenCalledWith(
        'Unhandled exception: boom',
        error.stack,
      );
    });
  });

  describe('non-Error values', () => {
    it('should respond 500 with the default body for unknown thrown values', () => {
      const { host, status, json } = createMockHost();

      filter.catch('something unexpected', host);

      expect(status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
      expect(json).toHaveBeenCalledWith({
        error: 'Internal Server Error',
        message: 'Ocurrió un error inesperado',
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      });
    });
  });
});
