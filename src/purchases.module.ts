import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { DomainExceptionFilter } from './api/domain-exception.filter';
import { PurchasesController } from './api/purchases.controller';
import { CourseService } from './application/course.service';
import { PurchaseService } from './application/purchase.service';
import { JwtAuthGuard, RolesGuard } from './auth/auth';
import { DuplicateEnrollmentRule } from './domain/rules/duplicate-enrollment.rule';
import { ENROLLMENT_RULES } from './domain/rules/enrollment-rule';
import { PrerequisiteRule } from './domain/rules/prerequisite.rule';
import { SeatAvailabilityRule } from './domain/rules/seat-availability.rule';

export const JWT_SECRET = process.env.JWT_SECRET ?? 'dev-secret-change-me';

@Module({
  imports: [JwtModule.register({ secret: JWT_SECRET, signOptions: { expiresIn: '1h' } })],
  controllers: [PurchasesController],
  providers: [
    CourseService,
    PurchaseService,
    JwtAuthGuard,
    RolesGuard,
    DomainExceptionFilter,
    {
      provide: ENROLLMENT_RULES,
      useValue: [new PrerequisiteRule(), new SeatAvailabilityRule(), new DuplicateEnrollmentRule()],
    },
  ],
})
export class PurchasesModule {}
