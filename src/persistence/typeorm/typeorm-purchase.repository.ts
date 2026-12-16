import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { countBy } from '../../domain/count-by';
import { SeatsExhaustedError } from '../../domain/errors';
import type { Purchase } from '../../domain/purchase';
import { enrollmentKey } from '../../domain/rules/enrollment-rule';
import { CourseEntity, PurchaseEntity, PurchaseItemEntity } from '../entities';
import type { EnrollmentReader, PurchaseWriter } from '../ports';

@Injectable()
export class TypeOrmPurchaseRepository implements PurchaseWriter, EnrollmentReader {
  constructor(private readonly dataSource: DataSource) {}

  async save(purchase: Purchase): Promise<void> {
    await this.dataSource.transaction(async (em) => {
      for (const [courseId, seats] of countBy(purchase.items, (i) => i.courseId)) {
        const { affected } = await em
          .createQueryBuilder()
          .update(CourseEntity)
          .set({ seatsTaken: () => 'seats_taken + :seats' })
          .where('id = :courseId AND seats_taken + :seats <= capacity', { courseId, seats })
          .execute();
        if (affected !== 1) throw new SeatsExhaustedError(courseId);
      }

      await em.insert(PurchaseEntity, {
        id: purchase.id,
        buyerUserId: purchase.buyerUserId,
        status: purchase.status,
        totalKopecks: purchase.totalKopecks,
        createdAt: purchase.createdAt,
      });
      await em.insert(
        PurchaseItemEntity,
        purchase.items.map((item) => ({ ...item, purchaseId: purchase.id })),
      );
    });
  }

  async findActivePairs(listenerIds: readonly string[], courseIds: readonly string[]): Promise<Set<string>> {
    const rows: { listener_id: string; course_id: string }[] = await this.dataSource.query(
      `SELECT listener_id, course_id FROM registrations
        WHERE status = 'CONFIRMED' AND listener_id = ANY($1::uuid[]) AND course_id = ANY($2::uuid[])
       UNION
       SELECT pi.listener_id, pi.course_id FROM purchase_items pi
         JOIN purchases p ON p.id = pi.purchase_id
        WHERE p.status = 'PENDING_PAYMENT' AND pi.listener_id = ANY($1::uuid[]) AND pi.course_id = ANY($2::uuid[])`,
      [listenerIds, courseIds],
    );
    return new Set(rows.map((r) => enrollmentKey(r.listener_id, r.course_id)));
  }
}
