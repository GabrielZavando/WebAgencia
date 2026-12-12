import { CallHandler, ExecutionContext } from '@nestjs/common';
import { of } from 'rxjs';
import { take } from 'rxjs/operators';
import { ResponseInterceptor } from './response.interceptor';

describe('ResponseInterceptor', () => {
  let interceptor: ResponseInterceptor<unknown>;

  const createMockContext = (): ExecutionContext =>
    ({}) as unknown as ExecutionContext;

  const createMockHandler = <T>(data: T): CallHandler => ({
    handle: () => of(data),
  });

  beforeEach(() => {
    interceptor = new ResponseInterceptor<unknown>();
  });

  it('should be defined', () => {
    expect(interceptor).toBeDefined();
  });

  describe('plain payloads', () => {
    it('should wrap a plain object payload in { data }', (done) => {
      const payload = { id: 'article-1', title: 'Hola' };

      interceptor
        .intercept(createMockContext(), createMockHandler(payload))
        .pipe(take(1))
        .subscribe((result) => {
          expect(result).toEqual({ data: payload });
          done();
        });
    });

    it('should wrap an array payload in { data }', (done) => {
      const payload = [{ id: '1' }, { id: '2' }];

      interceptor
        .intercept(createMockContext(), createMockHandler(payload))
        .pipe(take(1))
        .subscribe((result) => {
          expect(result).toEqual({ data: payload });
          done();
        });
    });

    it('should wrap a primitive payload in { data }', (done) => {
      interceptor
        .intercept(createMockContext(), createMockHandler('ok'))
        .pipe(take(1))
        .subscribe((result) => {
          expect(result).toEqual({ data: 'ok' });
          done();
        });
    });
  });

  describe('already enveloped payloads', () => {
    it('should pass through a { data } response without double wrapping', (done) => {
      const enveloped = { data: { id: 'user-1' } };

      interceptor
        .intercept(createMockContext(), createMockHandler(enveloped))
        .pipe(take(1))
        .subscribe((result) => {
          expect(result).toEqual({ data: { id: 'user-1' } });
          expect(result).toBe(enveloped);
          done();
        });
    });

    it('should preserve meta in a { data, meta } response', (done) => {
      const enveloped = {
        data: [{ id: '1' }],
        meta: { total: 1, page: 1, limit: 10 },
      };

      interceptor
        .intercept(createMockContext(), createMockHandler(enveloped))
        .pipe(take(1))
        .subscribe((result) => {
          expect(result).toEqual({
            data: [{ id: '1' }],
            meta: { total: 1, page: 1, limit: 10 },
          });
          done();
        });
    });
  });
});
