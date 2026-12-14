import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { AvailabilityService } from './availability.service';
import { ResourcesController } from './resources.controller';
import { ResourcesService } from './resources.service';

@Module({
  imports: [AuditModule],
  controllers: [ResourcesController],
  providers: [ResourcesService, AvailabilityService],
  exports: [ResourcesService],
})
export class ResourcesModule {}
