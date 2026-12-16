import type { Course, Listener } from '../../domain/course';
import { countBy } from '../../domain/count-by';
import { SeatsExhaustedError } from '../../domain/errors';
import type { Purchase } from '../../domain/purchase';
import { enrollmentKey } from '../../domain/rules/enrollment-rule';
import type { CompletionReader, CourseReader, EnrollmentReader, ListenerReader, PurchaseWriter } from '../ports';

export class InMemoryStore
  implements CourseReader, ListenerReader, CompletionReader, EnrollmentReader, PurchaseWriter
{
  courses = new Map<string, Course>();
  listeners = new Map<string, Listener>();
  completions: { listenerId: string; courseId: string }[] = [];
  confirmedRegistrations: { listenerId: string; courseId: string }[] = [];
  purchases = new Map<string, Purchase>();

  async findByIds(ids: readonly string[]): Promise<Course[]> {
    return ids.flatMap((id) => this.courses.get(id) ?? []);
  }

  async findOwnedBy(ownerUserId: string, ids: readonly string[]): Promise<Listener[]> {
    return ids.flatMap((id) => this.listeners.get(id) ?? []).filter((l) => l.ownerUserId === ownerUserId);
  }

  async findCompletedCourseIds(listenerIds: readonly string[]): Promise<Map<string, Set<string>>> {
    const result = new Map<string, Set<string>>();
    for (const { listenerId, courseId } of this.completions.filter((c) => listenerIds.includes(c.listenerId))) {
      result.set(listenerId, (result.get(listenerId) ?? new Set()).add(courseId));
    }
    return result;
  }

  async findActivePairs(listenerIds: readonly string[], courseIds: readonly string[]): Promise<Set<string>> {
    const pending = [...this.purchases.values()]
      .filter((p) => p.status === 'PENDING_PAYMENT')
      .flatMap((p) => p.items);
    return new Set(
      [...this.confirmedRegistrations, ...pending]
        .filter((e) => listenerIds.includes(e.listenerId) && courseIds.includes(e.courseId))
        .map((e) => enrollmentKey(e.listenerId, e.courseId)),
    );
  }

  async save(purchase: Purchase): Promise<void> {
    const requested = countBy(purchase.items, (i) => i.courseId);
    // сначала проверяем всё, потом меняем — как транзакция: либо всё, либо ничего
    for (const [courseId, seats] of requested) {
      const course = this.courses.get(courseId);
      if (!course || course.seatsTaken + seats > course.capacity) throw new SeatsExhaustedError(courseId);
    }
    for (const [courseId, seats] of requested) {
      const course = this.courses.get(courseId)!;
      this.courses.set(courseId, { ...course, seatsTaken: course.seatsTaken + seats });
    }
    this.purchases.set(purchase.id, purchase);
  }
}
