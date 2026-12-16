import { execSync } from 'node:child_process';
import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../src/bootstrap';
import { PersistenceModule } from '../src/persistence/persistence.module';
import { JWT_SECRET, PurchasesModule } from '../src/purchases.module';
import { BUYER, EN_B2, MARIA, PETR, PH100, PY101, PY201, seededStore } from './fixtures';

const token = (role = 'STUDENT') => `Bearer ${new JwtService({ secret: JWT_SECRET }).sign({ sub: BUYER, role })}`;

/** Один набор сценариев ВИ-01 для обеих конфигураций хранилища. */
function scenarios(name: string, persistence: () => ReturnType<typeof PersistenceModule.inMemory>, reset: () => void) {
  describe(`POST /api/purchases — ${name}`, () => {
    let app: INestApplication;
    beforeEach(async () => {
      reset();
      const moduleRef = await Test.createTestingModule({ imports: [persistence(), PurchasesModule] }).compile();
      app = await configureApp(moduleRef.createNestApplication()).init();
    });
    afterEach(() => app.close());

    const post = (body: object, auth = token()) =>
      request(app.getHttpServer()).post('/api/purchases').set('Authorization', auth).send(body);

    it('201: два слушателя, три курса, одна покупка', async () => {
      const res = await post({ items: [
        { listenerId: MARIA, courseIds: [PY101, PY201] },
        { listenerId: PETR, courseIds: [PY101] },
      ] });
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ status: 'PENDING_PAYMENT', totalKopecks: 5_500_000 });
      expect(res.body.items).toHaveLength(3);
    });

    it('422 (alt): Пётр не прошёл PY-101 — запись на PY-201 запрещена', async () => {
      const res = await post({ items: [{ listenerId: PETR, courseIds: [PY201] }] });
      expect(res.status).toBe(422);
      expect(res.body.details.violations[0]).toMatchObject({ rule: 'PREREQUISITE_NOT_MET', listenerId: PETR });
    });

    it('422 (alt): на EN-B2 одно свободное место, запрошено два', async () => {
      const res = await post({ items: [
        { listenerId: MARIA, courseIds: [EN_B2] },
        { listenerId: PETR, courseIds: [EN_B2] },
      ] });
      expect(res.status).toBe(422);
      expect(res.body.details.violations[0].rule).toBe('NO_FREE_SEATS');
    });

    it('422 (alt): повторная покупка того же курса тем же слушателем', async () => {
      await post({ items: [{ listenerId: MARIA, courseIds: [PY101] }] }).expect(201);
      const res = await post({ items: [{ listenerId: MARIA, courseIds: [PY101] }] });
      expect(res.status).toBe(422);
      expect(res.body.details.violations[0].rule).toBe('ALREADY_ENROLLED');
    });

    it('404: набор на курс закрыт', async () => {
      const res = await post({ items: [{ listenerId: MARIA, courseIds: [PH100] }] });
      expect(res).toMatchObject({ status: 404, body: { code: 'COURSE_UNAVAILABLE' } });
    });

    it('400: некорректное тело запроса', async () => {
      expect((await post({ items: [] })).status).toBe(400);
    });

    it('401 / 403: без токена и с чужой ролью', async () => {
      expect((await post({ items: [] }, '')).status).toBe(401);
      expect((await post({ items: [{ listenerId: MARIA, courseIds: [PY101] }] }, token('ADMIN'))).status).toBe(403);
    });
  });
}

let store = seededStore();
scenarios('in-memory', () => PersistenceModule.inMemory(store), () => { store = seededStore(); });

const DATABASE_URL = process.env.DATABASE_URL;
(DATABASE_URL ? describe : describe.skip)('PostgreSQL', () => {
  scenarios(
    'TypeORM + PostgreSQL 16',
    () => PersistenceModule.typeOrm(DATABASE_URL!),
    () => execSync(`psql "${DATABASE_URL}" -q -f db/schema.sql -f db/seed.sql`, { stdio: 'ignore' }),
  );
});
