import { HttpException, HttpStatus } from '@nestjs/common';
import { ErrorCode } from '@task-manager/shared';

export class AppException extends HttpException {
  constructor(
    readonly code: ErrorCode,
    message: string,
    status: HttpStatus,
    readonly details?: unknown,
  ) {
    super({ code, message, details }, status);
  }

  static badRequest(code: ErrorCode, message: string, details?: unknown) {
    return new AppException(code, message, HttpStatus.BAD_REQUEST, details);
  }

  static unauthorized(code: ErrorCode, message: string) {
    return new AppException(code, message, HttpStatus.UNAUTHORIZED);
  }

  static forbidden(message: string, code: ErrorCode = 'FORBIDDEN') {
    return new AppException(code, message, HttpStatus.FORBIDDEN);
  }

  static notFound(message: string) {
    return new AppException('NOT_FOUND', message, HttpStatus.NOT_FOUND);
  }

  static conflict(code: ErrorCode, message: string, details?: unknown) {
    return new AppException(code, message, HttpStatus.CONFLICT, details);
  }

  static unprocessable(code: ErrorCode, message: string, details?: unknown) {
    return new AppException(code, message, HttpStatus.UNPROCESSABLE_ENTITY, details);
  }
}
