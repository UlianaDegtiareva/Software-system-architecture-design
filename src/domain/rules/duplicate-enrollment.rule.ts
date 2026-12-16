import { enrollmentKey, type EnrollmentContext, type EnrollmentRule, type RuleViolation } from './enrollment-rule';

export class DuplicateEnrollmentRule implements EnrollmentRule {
  check(ctx: EnrollmentContext): RuleViolation[] {
    const seen = new Set<string>();

    return ctx.requests.flatMap(({ listenerId, courseId }) => {
      const key = enrollmentKey(listenerId, courseId);
      const duplicate = seen.has(key) || ctx.activeEnrollments.has(key);
      seen.add(key);

      return duplicate
        ? [{ rule: 'ALREADY_ENROLLED', listenerId, courseId, message: 'Слушатель уже записан на этот курс' }]
        : [];
    });
  }
}
