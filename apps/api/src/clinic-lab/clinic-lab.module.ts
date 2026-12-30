import { Module } from '@nestjs/common';
import { ClinicFinanceModule } from '../clinic-finance/clinic-finance.module.js';
import { TenantProvisioningModule } from '../tenant-provisioning/tenant-provisioning.module.js';
import { LabController } from './lab.controller.js';
import { LabService } from './lab.service.js';

@Module({
  imports: [TenantProvisioningModule, ClinicFinanceModule],
  controllers: [LabController],
  providers: [LabService],
  exports: [LabService],
})
export class ClinicLabModule {}
