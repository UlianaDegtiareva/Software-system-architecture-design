import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import type { Response } from 'express';
import {
  CourseUnavailableError, DomainError, EmptyPurchaseError, EnrollmentRejectedError, ListenerNotFoundError,
  SeatsExhaustedError,
} from '../domain/errors';

const HTTP_STATUS = new Map<Function, number>([
  [ListenerNotFoundError, 404],
  [CourseUnavailableError, 404],
  [SeatsExhaustedError, 409],
  [EnrollmentRejectedError, 422],
  [EmptyPurchaseError, 422],
]);

@Catch(DomainError)
export class DomainExceptionFilter implements ExceptionFilter {
  catch(error: DomainError, host: ArgumentsHost): void {
    const status = HTTP_STATUS.get(error.constructor) ?? 400;
    host.switchToHttp().getResponse<Response>().status(status).json({
      code: error.code,
      message: error.message,
      details: error.details,
    });
  }
}
