import type { RuleViolation } from './rules/enrollment-rule';

export abstract class DomainError extends Error {
  protected constructor(
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class CourseUnavailableError extends DomainError {
  constructor(courseIds: string[]) {
    super('COURSE_UNAVAILABLE', 'Курс не найден или набор на него закрыт', { courseIds });
  }
}

export class ListenerNotFoundError extends DomainError {
  constructor(listenerIds: string[]) {
    super('LISTENER_NOT_FOUND', 'Слушатель не найден у текущего пользователя', { listenerIds });
  }
}

export class EnrollmentRejectedError extends DomainError {
  constructor(readonly violations: RuleViolation[]) {
    super('ENROLLMENT_REJECTED', 'Запись невозможна', { violations });
  }
}

export class SeatsExhaustedError extends DomainError {
  constructor(courseId: string) {
    super('SEATS_EXHAUSTED', 'Свободные места на курсе закончились', { courseId });
  }
}

export class EmptyPurchaseError extends DomainError {
  constructor() {
    super('EMPTY_PURCHASE', 'Покупка должна содержать хотя бы одну позицию');
  }
}
