import type { Course } from '../src/domain/course';
import { InMemoryStore } from '../src/persistence/in-memory/in-memory.store';

/** Те же идентификаторы, что и в db/seed.sql. */
export const BUYER = '11111111-1111-4111-8111-111111111111';
export const MARIA = 'aaaaaaaa-0000-4000-8000-000000000001'; // прошла PY-101
export const PETR = 'aaaaaaaa-0000-4000-8000-000000000002';
export const PY101 = 'cccccccc-0000-4000-8000-000000000001';
export const PY201 = 'cccccccc-0000-4000-8000-000000000002'; // требует PY-101
export const EN_B2 = 'cccccccc-0000-4000-8000-000000000003'; // свободно 1 место
export const PH100 = 'cccccccc-0000-4000-8000-000000000004'; // CLOSED

const course = (id: string, code: string, price: number, capacity: number, taken: number,
  status: Course['status'] = 'OPEN', prerequisiteIds: string[] = []): Course =>
  ({ id, code, title: code, priceKopecks: price, capacity, seatsTaken: taken, status, prerequisiteIds });

export function seededStore(): InMemoryStore {
  const store = new InMemoryStore();
  [
    course(PY101, 'PY-101', 1_500_000, 20, 5),
    course(PY201, 'PY-201', 2_500_000, 15, 3, 'OPEN', [PY101]),
    course(EN_B2, 'EN-B2', 1_800_000, 10, 9),
    course(PH100, 'PH-100', 900_000, 12, 0, 'CLOSED'),
  ].forEach((c) => store.courses.set(c.id, c));
  store.listeners.set(MARIA, { id: MARIA, ownerUserId: BUYER, fullName: 'Иванова Мария Сергеевна' });
  store.listeners.set(PETR, { id: PETR, ownerUserId: BUYER, fullName: 'Иванов Пётр Сергеевич' });
  store.completions.push({ listenerId: MARIA, courseId: PY101 });
  return store;
}
