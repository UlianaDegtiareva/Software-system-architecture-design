import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { PurchaseService, type PurchaseView } from '../application/purchase.service';
import { CurrentUser, JwtAuthGuard, Roles, RolesGuard, type AuthUser } from '../auth/auth';
import { CreatePurchaseDto } from './dto/create-purchase.dto';

@Controller('purchases')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PurchasesController {
  constructor(private readonly purchaseService: PurchaseService) {}

  @Post()
  @HttpCode(201)
  @Roles('STUDENT')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreatePurchaseDto): Promise<PurchaseView> {
    return this.purchaseService.createPurchase(user.id, dto);
  }
}
