import { randomUUID } from 'node:crypto';
import type { Course } from './course';
import { EmptyPurchaseError } from './errors';
import type { EnrollmentRequest } from './rules/enrollment-rule';

export type PurchaseStatus = 'PENDING_PAYMENT' | 'PAID' | 'CANCELLED';

export interface PurchaseItem {
  readonly listenerId: string;
  readonly courseId: string;
  readonly priceKopecks: number;
}

export class Purchase {
  private constructor(
    readonly id: string,
    readonly buyerUserId: string,
    readonly status: PurchaseStatus,
    readonly items: readonly PurchaseItem[],
    readonly createdAt: Date,
  ) {}

  static create(
    buyerUserId: string,
    requests: readonly EnrollmentRequest[],
    courses: ReadonlyMap<string, Course>,
    now: Date = new Date(),
  ): Purchase {
    if (requests.length === 0) throw new EmptyPurchaseError();

    const items = requests.map(({ listenerId, courseId }) => ({
      listenerId,
      courseId,
      priceKopecks: courses.get(courseId)!.priceKopecks,
    }));
    return new Purchase(randomUUID(), buyerUserId, 'PENDING_PAYMENT', items, now);
  }

  get totalKopecks(): number {
    return this.items.reduce((sum, item) => sum + item.priceKopecks, 0);
  }
}
