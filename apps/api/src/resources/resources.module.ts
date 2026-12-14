import { Module } from '@nestjs/common';
import { BookingsModule } from '../bookings/bookings.module';
import { AvailabilityService } from './availability.service';
import { ResourcePolicy } from './resource.policy';
import { ResourcesController } from './resources.controller';
import { ResourcesService } from './resources.service';

@Module({
  imports: [BookingsModule],
  controllers: [ResourcesController],
  providers: [ResourcesService, AvailabilityService, ResourcePolicy],
  exports: [ResourcesService],
})
export class ResourcesModule {}
