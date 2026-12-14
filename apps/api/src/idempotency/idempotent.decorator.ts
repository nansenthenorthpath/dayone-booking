import { applyDecorators, CallHandler, ExecutionContext, Injectable, NestInterceptor, UseInterceptors } from '@nestjs/common';
import { ApiHeader } from '@nestjs/swagger';
import { Response } from 'express';
import { map, Observable } from 'rxjs';

export interface IdempotentResult<T> {
  body: T;
  replayed: boolean;
}

export const REPLAYED_HEADER = 'Idempotent-Replayed';

@Injectable()
export class IdempotencyInterceptor<T> implements NestInterceptor<IdempotentResult<T>, T> {
  intercept(context: ExecutionContext, next: CallHandler<IdempotentResult<T>>): Observable<T> {
    const response = context.switchToHttp().getResponse<Response>();
    return next.handle().pipe(
      map(({ body, replayed }) => {
        if (replayed) response.setHeader(REPLAYED_HEADER, 'true');
        return body;
      }),
    );
  }
}

export const Idempotent = () =>
  applyDecorators(
    UseInterceptors(IdempotencyInterceptor),
    ApiHeader({
      name: 'Idempotency-Key',
      required: false,
      description: 'Repeating a request with the same key within 24h returns the original response',
    }),
  );
