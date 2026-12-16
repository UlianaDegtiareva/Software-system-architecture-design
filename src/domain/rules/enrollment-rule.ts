import type { Course } from '../course';

/** Пара «слушатель — курс» из одной покупки. */
export interface EnrollmentRequest {
  readonly listenerId: string;
  readonly courseId: string;
}

export interface RuleViolation {
  readonly rule: string;
  readonly courseId: string;
  readonly listenerId?: string;
  readonly message: string;
}

export interface EnrollmentContext {
  readonly requests: readonly EnrollmentRequest[];
  readonly courses: ReadonlyMap<string, Course>;
  readonly completedCourseIds: ReadonlyMap<string, ReadonlySet<string>>;
  readonly activeEnrollments: ReadonlySet<string>;
}

export interface EnrollmentRule {
  check(ctx: EnrollmentContext): RuleViolation[];
}

export const ENROLLMENT_RULES = Symbol('ENROLLMENT_RULES');

export const enrollmentKey = (listenerId: string, courseId: string): string =>
  `${listenerId}:${courseId}`;
