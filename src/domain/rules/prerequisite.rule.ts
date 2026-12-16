import type { EnrollmentContext, EnrollmentRule, RuleViolation } from './enrollment-rule';

const NOTHING_COMPLETED: ReadonlySet<string> = new Set();

export class PrerequisiteRule implements EnrollmentRule {
  check(ctx: EnrollmentContext): RuleViolation[] {
    return ctx.requests.flatMap(({ listenerId, courseId }) => {
      const course = ctx.courses.get(courseId)!;
      const completed = ctx.completedCourseIds.get(listenerId) ?? NOTHING_COMPLETED;
      const missing = course.prerequisiteIds.filter((id) => !completed.has(id));

      return missing.length === 0
        ? []
        : [{
            rule: 'PREREQUISITE_NOT_MET',
            listenerId,
            courseId,
            message: `Не пройдены курсы-предпосылки: ${missing.join(', ')}`,
          }];
    });
  }
}
