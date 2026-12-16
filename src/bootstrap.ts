import { INestApplication, ValidationPipe } from '@nestjs/common';
import { DomainExceptionFilter } from './api/domain-exception.filter';

export function configureApp(app: INestApplication): INestApplication {
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new DomainExceptionFilter());
  return app;
}
