import { Module } from '@nestjs/common';
import { PersistenceModule } from './persistence/persistence.module';
import { PurchasesModule } from './purchases.module';

const DATABASE_URL = process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/courses';

@Module({
  imports: [PersistenceModule.typeOrm(DATABASE_URL), PurchasesModule],
})
export class AppModule {}
