import { Module } from '@nestjs/common';
import { TenantProvisioningModule } from '../tenant-provisioning/tenant-provisioning.module.js';
import { FinanceLedgerService } from './finance-ledger.service.js';
import { FinanceController } from './finance.controller.js';
import { FinanceService } from './finance.service.js';

@Module({
  imports: [TenantProvisioningModule],
  controllers: [FinanceController],
  providers: [FinanceLedgerService, FinanceService],
  exports: [FinanceLedgerService, FinanceService],
})
export class ClinicFinanceModule {}
