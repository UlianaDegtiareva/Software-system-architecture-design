import { DuplicateEnrollmentRule } from '../src/domain/rules/duplicate-enrollment.rule';
import { enrollmentKey, type EnrollmentContext } from '../src/domain/rules/enrollment-rule';
import { PrerequisiteRule } from '../src/domain/rules/prerequisite.rule';
import { SeatAvailabilityRule } from '../src/domain/rules/seat-availability.rule';
import { EN_B2, MARIA, PETR, PY101, PY201, seededStore } from './fixtures';

const store = seededStore();
const ctx = (requests: { listenerId: string; courseId: string }[], active: string[] = []): EnrollmentContext => ({
  requests,
  courses: store.courses,
  completedCourseIds: new Map([[MARIA, new Set([PY101])]]),
  activeEnrollments: new Set(active),
});

describe('Доменные правила записи', () => {
  it('PrerequisiteRule: пропускает того, кто прошёл предпосылку', () => {
    expect(new PrerequisiteRule().check(ctx([{ listenerId: MARIA, courseId: PY201 }]))).toEqual([]);
  });

  it('PrerequisiteRule: отклоняет того, кто не прошёл предпосылку', () => {
    const [v] = new PrerequisiteRule().check(ctx([{ listenerId: PETR, courseId: PY201 }]));
    expect(v).toMatchObject({ rule: 'PREREQUISITE_NOT_MET', listenerId: PETR, courseId: PY201 });
  });

  it('SeatAvailabilityRule: два места на курс, где свободно одно', () => {
    const violations = new SeatAvailabilityRule().check(ctx([
      { listenerId: MARIA, courseId: EN_B2 },
      { listenerId: PETR, courseId: EN_B2 },
    ]));
    expect(violations).toEqual([expect.objectContaining({ rule: 'NO_FREE_SEATS', courseId: EN_B2 })]);
  });

  it('DuplicateEnrollmentRule: повтор внутри покупки и уже существующая запись', () => {
    const violations = new DuplicateEnrollmentRule().check(ctx(
      [{ listenerId: MARIA, courseId: PY101 }, { listenerId: MARIA, courseId: PY101 }, { listenerId: PETR, courseId: PY201 }],
      [enrollmentKey(PETR, PY201)],
    ));
    expect(violations.map((v) => v.listenerId)).toEqual([MARIA, PETR]);
  });
});
