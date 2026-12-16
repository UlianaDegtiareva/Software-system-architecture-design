import type { Course, Listener } from '../domain/course';
import type { Purchase } from '../domain/purchase';


export interface CourseReader {
  findByIds(ids: readonly string[]): Promise<Course[]>;
}

export interface ListenerReader {
  findOwnedBy(ownerUserId: string, ids: readonly string[]): Promise<Listener[]>;
}

export interface CompletionReader {
  findCompletedCourseIds(listenerIds: readonly string[]): Promise<Map<string, Set<string>>>;
}

export interface EnrollmentReader {
  findActivePairs(listenerIds: readonly string[], courseIds: readonly string[]): Promise<Set<string>>;
}

export interface PurchaseWriter {
  save(purchase: Purchase): Promise<void>;
}

export const COURSE_READER = Symbol('CourseReader');
export const LISTENER_READER = Symbol('ListenerReader');
export const COMPLETION_READER = Symbol('CompletionReader');
export const ENROLLMENT_READER = Symbol('EnrollmentReader');
export const PURCHASE_WRITER = Symbol('PurchaseWriter');
