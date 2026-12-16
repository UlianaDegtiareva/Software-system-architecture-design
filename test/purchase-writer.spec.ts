import { execSync } from 'node:child_process';
import { DataSource } from 'typeorm';
import { ENTITIES } from '../src/persistence/entities';
import { TypeOrmCourseRepository } from '../src/persistence/typeorm/typeorm-course.repository';
import { TypeOrmPurchaseRepository } from '../src/persistence/typeorm/typeorm-purchase.repository';
import { CourseEntity } from '../src/persistence/entities';
import { purchaseWriterContract } from './contracts/purchase-writer.contract';
import { seededStore } from './fixtures';

purchaseWriterContract('InMemoryStore', async () => seededStore());

const DATABASE_URL = process.env.DATABASE_URL;
const describePg = DATABASE_URL ? describe : describe.skip;

describePg('PostgreSQL', () => {
  let dataSource: DataSource;
  beforeAll(async () => {
    dataSource = await new DataSource({ type: 'postgres', url: DATABASE_URL, entities: ENTITIES }).initialize();
  });
  afterAll(() => dataSource.destroy());

  purchaseWriterContract('TypeOrmPurchaseRepository (PostgreSQL 16)', async () => {
    execSync(`psql "${DATABASE_URL}" -q -f db/schema.sql -f db/seed.sql`, { stdio: 'ignore' });
    const purchases = new TypeOrmPurchaseRepository(dataSource);
    const courses = new TypeOrmCourseRepository(dataSource.getRepository(CourseEntity));
    // один объект с методами обоих репозиториев — как Repo в контракте
    return {
      save: (p) => purchases.save(p),
      findActivePairs: (l, c) => purchases.findActivePairs(l, c),
      findByIds: (ids) => courses.findByIds(ids),
    };
  });
});
