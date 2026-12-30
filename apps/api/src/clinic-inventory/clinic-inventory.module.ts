import { Module } from '@nestjs/common';
import { ClinicFinanceModule } from '../clinic-finance/clinic-finance.module.js';
import { TenantProvisioningModule } from '../tenant-provisioning/tenant-provisioning.module.js';
import { InventoryController } from './inventory.controller.js';
import { InventoryService } from './inventory.service.js';

@Module({
  imports: [TenantProvisioningModule, ClinicFinanceModule],
  controllers: [InventoryController],
  providers: [InventoryService],
  exports: [InventoryService],
})
export class ClinicInventoryModule {}
