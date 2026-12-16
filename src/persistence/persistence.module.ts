import { DynamicModule, Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ENTITIES } from './entities';
import { InMemoryStore } from './in-memory/in-memory.store';
import { COMPLETION_READER, COURSE_READER, ENROLLMENT_READER, LISTENER_READER, PURCHASE_WRITER } from './ports';
import { TypeOrmCourseRepository } from './typeorm/typeorm-course.repository';
import { TypeOrmListenerRepository } from './typeorm/typeorm-listener.repository';
import { TypeOrmPurchaseRepository } from './typeorm/typeorm-purchase.repository';

const PORTS = [COURSE_READER, LISTENER_READER, COMPLETION_READER, ENROLLMENT_READER, PURCHASE_WRITER];

@Global()
@Module({})
export class PersistenceModule {
  static typeOrm(databaseUrl: string): DynamicModule {
    return {
      module: PersistenceModule,
      imports: [
        TypeOrmModule.forRoot({ type: 'postgres', url: databaseUrl, entities: ENTITIES, synchronize: false }),
        TypeOrmModule.forFeature(ENTITIES),
      ],
      providers: [
        TypeOrmCourseRepository,
        TypeOrmListenerRepository,
        TypeOrmPurchaseRepository,
        { provide: COURSE_READER, useExisting: TypeOrmCourseRepository },
        { provide: LISTENER_READER, useExisting: TypeOrmListenerRepository },
        { provide: COMPLETION_READER, useExisting: TypeOrmListenerRepository },
        { provide: ENROLLMENT_READER, useExisting: TypeOrmPurchaseRepository },
        { provide: PURCHASE_WRITER, useExisting: TypeOrmPurchaseRepository },
      ],
      exports: PORTS,
    };
  }

  static inMemory(store: InMemoryStore): DynamicModule {
    return {
      module: PersistenceModule,
      providers: PORTS.map((token) => ({ provide: token, useValue: store })),
      exports: PORTS,
    };
  }
}
