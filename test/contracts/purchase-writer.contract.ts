import { SeatsExhaustedError } from '../../src/domain/errors';
import { Purchase } from '../../src/domain/purchase';
import { enrollmentKey } from '../../src/domain/rules/enrollment-rule';
import type { CourseReader, EnrollmentReader, PurchaseWriter } from '../../src/persistence/ports';
import { BUYER, EN_B2, MARIA, PETR, PY101 } from '../fixtures';

type Repo = PurchaseWriter & EnrollmentReader & CourseReader;

/**
 * Контрактный тест LSP: любая реализация PurchaseWriter/EnrollmentReader
 * обязана вести себя одинаково. Запускается для in-memory и для PostgreSQL.
 */
export function purchaseWriterContract(name: string, makeRepo: () => Promise<Repo>): void {
  describe(`Контракт PurchaseWriter — ${name}`, () => {
    let repo: Repo;
    beforeEach(async () => { repo = await makeRepo(); });

    const purchaseOf = async (...pairs: [string, string][]) => {
      const courses = new Map((await repo.findByIds(pairs.map(([, c]) => c))).map((c) => [c.id, c]));
      return Purchase.create(BUYER, pairs.map(([listenerId, courseId]) => ({ listenerId, courseId })), courses);
    };

    it('сохраняет покупку, резервирует места, позиции становятся активными', async () => {
      await repo.save(await purchaseOf([MARIA, PY101], [PETR, PY101]));

      const [py101] = await repo.findByIds([PY101]);
      expect(py101.seatsTaken).toBe(7);
      expect(await repo.findActivePairs([MARIA, PETR], [PY101]))
        .toEqual(new Set([enrollmentKey(MARIA, PY101), enrollmentKey(PETR, PY101)]));
    });

    it('при нехватке мест бросает SeatsExhaustedError и ничего не сохраняет', async () => {
      const purchase = await purchaseOf([MARIA, PY101], [MARIA, EN_B2], [PETR, EN_B2]);

      await expect(repo.save(purchase)).rejects.toBeInstanceOf(SeatsExhaustedError);

      const [py101] = await repo.findByIds([PY101]);
      expect(py101.seatsTaken).toBe(5); // резерв по PY-101 откатился
      expect(await repo.findActivePairs([MARIA, PETR], [PY101, EN_B2])).toEqual(new Set());
    });
  });
}
