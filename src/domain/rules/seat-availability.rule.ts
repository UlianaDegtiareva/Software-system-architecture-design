import { freeSeats } from '../course';
import { countBy } from '../count-by';
import type { EnrollmentContext, EnrollmentRule, RuleViolation } from './enrollment-rule';

export class SeatAvailabilityRule implements EnrollmentRule {
  check(ctx: EnrollmentContext): RuleViolation[] {
    const requested = countBy(ctx.requests, (r) => r.courseId);

    return [...requested].flatMap(([courseId, seats]) => {
      const available = freeSeats(ctx.courses.get(courseId)!);
      return seats <= available
        ? []
        : [{
            rule: 'NO_FREE_SEATS',
            courseId,
            message: `Запрошено мест: ${seats}, свободно: ${available}`,
          }];
    });
  }
}
