import { Module } from '@nestjs/common';
import { ClinicFinanceModule } from '../clinic-finance/clinic-finance.module.js';
import { ClinicNotificationsModule } from '../clinic-notifications/clinic-notifications.module.js';
import { TenantProvisioningModule } from '../tenant-provisioning/tenant-provisioning.module.js';
import { BillingController } from './billing.controller.js';
import { BillingService } from './billing.service.js';

@Module({
  imports: [TenantProvisioningModule, ClinicNotificationsModule, ClinicFinanceModule],
  controllers: [BillingController],
  providers: [BillingService],
})
export class ClinicBillingModule {}
