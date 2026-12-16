import {
  Column, CreateDateColumn, Entity, JoinColumn, JoinTable, ManyToMany, ManyToOne, OneToMany, PrimaryColumn,
  PrimaryGeneratedColumn, RelationId,
} from 'typeorm';


@Entity('listeners')
export class ListenerEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'owner_user_id', type: 'uuid' }) ownerUserId: string;
  @Column({ name: 'full_name' }) fullName: string;
}

@Entity('courses')
export class CourseEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() code: string;
  @Column() title: string;
  @Column({ name: 'price_kopecks', type: 'integer' }) priceKopecks: number;
  @Column({ type: 'integer' }) capacity: number;
  @Column({ name: 'seats_taken', type: 'integer' }) seatsTaken: number;
  @Column() status: 'DRAFT' | 'OPEN' | 'CLOSED';

  @ManyToMany(() => CourseEntity)
  @JoinTable({
    name: 'course_prerequisites',
    joinColumn: { name: 'course_id' },
    inverseJoinColumn: { name: 'prerequisite_course_id' },
  })
  prerequisites: CourseEntity[];

  @RelationId((c: CourseEntity) => c.prerequisites) prerequisiteIds: string[];
}

@Entity('course_completions')
export class CourseCompletionEntity {
  @PrimaryColumn({ name: 'listener_id', type: 'uuid' }) listenerId: string;
  @PrimaryColumn({ name: 'course_id', type: 'uuid' }) courseId: string;
  @Column({ name: 'completed_on', type: 'date' }) completedOn: string;
}

@Entity('purchases')
export class PurchaseEntity {
  @PrimaryColumn('uuid') id: string;
  @Column({ name: 'buyer_user_id', type: 'uuid' }) buyerUserId: string;
  @Column() status: string;
  @Column({ name: 'total_kopecks', type: 'integer' }) totalKopecks: number;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
  @OneToMany(() => PurchaseItemEntity, (i) => i.purchase) items: PurchaseItemEntity[];
}

@Entity('purchase_items')
export class PurchaseItemEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @ManyToOne(() => PurchaseEntity, (p) => p.items) @JoinColumn({ name: 'purchase_id' }) purchase: PurchaseEntity;
  @Column({ name: 'purchase_id', type: 'uuid' }) purchaseId: string;
  @Column({ name: 'listener_id', type: 'uuid' }) listenerId: string;
  @Column({ name: 'course_id', type: 'uuid' }) courseId: string;
  @Column({ name: 'price_kopecks', type: 'integer' }) priceKopecks: number;
}

export const ENTITIES = [ListenerEntity, CourseEntity, CourseCompletionEntity, PurchaseEntity, PurchaseItemEntity];
