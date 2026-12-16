import { Inject, Injectable } from '@nestjs/common';
import type { Course } from '../domain/course';
import { unique } from '../domain/count-by';
import { EnrollmentRejectedError, ListenerNotFoundError } from '../domain/errors';
import { Purchase } from '../domain/purchase';
import { ENROLLMENT_RULES, type EnrollmentRequest, type EnrollmentRule } from '../domain/rules/enrollment-rule';
import {
  ENROLLMENT_READER, LISTENER_READER, PURCHASE_WRITER,
  type EnrollmentReader, type ListenerReader, type PurchaseWriter,
} from '../persistence/ports';
import { CourseService } from './course.service';

export interface CreatePurchaseCommand {
  items: { listenerId: string; courseIds: string[] }[];
}

export interface PurchaseView {
  id: string;
  status: string;
  totalKopecks: number;
  items: { listenerId: string; courseId: string; courseTitle: string; priceKopecks: number }[];
}

@Injectable()
export class PurchaseService {
  constructor(
    private readonly courseService: CourseService,
    @Inject(LISTENER_READER) private readonly listeners: ListenerReader,
    @Inject(ENROLLMENT_READER) private readonly enrollments: EnrollmentReader,
    @Inject(PURCHASE_WRITER) private readonly purchases: PurchaseWriter,
    @Inject(ENROLLMENT_RULES) private readonly rules: EnrollmentRule[],
  ) {}

  async createPurchase(buyerUserId: string, command: CreatePurchaseCommand): Promise<PurchaseView> {
    const requests: EnrollmentRequest[] = command.items.flatMap(({ listenerId, courseIds }) =>
      courseIds.map((courseId) => ({ listenerId, courseId })),
    );
    const listenerIds = unique(requests.map((r) => r.listenerId));
    const courseIds = unique(requests.map((r) => r.courseId));

    await this.assertListenersBelongTo(buyerUserId, listenerIds);

    const [courses, completedCourseIds, activeEnrollments] = await Promise.all([
      this.courseService.getOpenCourses(courseIds),
      this.courseService.getCompletedCourses(listenerIds),
      this.enrollments.findActivePairs(listenerIds, courseIds),
    ]);

    const context = { requests, courses, completedCourseIds, activeEnrollments };
    const violations = this.rules.flatMap((rule) => rule.check(context));
    if (violations.length > 0) throw new EnrollmentRejectedError(violations);

    const purchase = Purchase.create(buyerUserId, requests, courses);
    await this.purchases.save(purchase);

    return toView(purchase, courses);
  }

  private async assertListenersBelongTo(buyerUserId: string, listenerIds: string[]): Promise<void> {
    const owned = new Set((await this.listeners.findOwnedBy(buyerUserId, listenerIds)).map((l) => l.id));
    const foreign = listenerIds.filter((id) => !owned.has(id));
    if (foreign.length > 0) throw new ListenerNotFoundError(foreign);
  }
}

function toView(purchase: Purchase, courses: ReadonlyMap<string, Course>): PurchaseView {
  return {
    id: purchase.id,
    status: purchase.status,
    totalKopecks: purchase.totalKopecks,
    items: purchase.items.map((item) => ({ ...item, courseTitle: courses.get(item.courseId)!.title })),
  };
}
