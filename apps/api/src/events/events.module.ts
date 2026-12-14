import { Global, Module } from '@nestjs/common';
import { SlotEventsService } from './slot-events.service';

@Global()
@Module({ providers: [SlotEventsService], exports: [SlotEventsService] })
export class EventsModule {}
