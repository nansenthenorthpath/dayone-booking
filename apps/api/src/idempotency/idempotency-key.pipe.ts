import { createParamDecorator, ExecutionContext, Injectable, PipeTransform } from '@nestjs/common';
import { Request } from 'express';
import { AppException } from '../common/errors/app.exception';

const MAX_KEY_LENGTH = 255;

@Injectable()
export class IdempotencyKeyPipe implements PipeTransform<unknown, string | undefined> {
  transform(value: unknown): string | undefined {
    if (value === undefined) return undefined;
    if (typeof value !== 'string' || value.length === 0 || value.length > MAX_KEY_LENGTH) {
      throw AppException.badRequest('VALIDATION_FAILED', `Idempotency-Key must be between 1 and ${MAX_KEY_LENGTH} characters`);
    }
    return value;
  }
}

export const IdempotencyKeyHeader = createParamDecorator((_data: unknown, context: ExecutionContext): string | undefined =>
  context.switchToHttp().getRequest<Request>().header('idempotency-key'),
);
