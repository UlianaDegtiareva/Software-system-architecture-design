export type CourseStatus = 'DRAFT' | 'OPEN' | 'CLOSED';

export interface Course {
  readonly id: string;
  readonly code: string;
  readonly title: string;
  readonly priceKopecks: number;
  readonly capacity: number;
  readonly seatsTaken: number;
  readonly status: CourseStatus;
  readonly prerequisiteIds: readonly string[];
}

export const freeSeats = (course: Course): number => course.capacity - course.seatsTaken;

export interface Listener {
  readonly id: string;
  readonly ownerUserId: string;
  readonly fullName: string;
}
