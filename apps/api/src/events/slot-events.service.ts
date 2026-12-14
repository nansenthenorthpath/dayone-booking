import { Injectable, MessageEvent } from '@nestjs/common';
import { filter, interval, map, merge, Observable, Subject } from 'rxjs';

export interface SlotsChangedEvent {
  resourceId: string;
}

const HEARTBEAT_MS = 25_000;

@Injectable()
export class SlotEventsService {
  private readonly changes = new Subject<SlotsChangedEvent>();

  publish(resourceId: string): void {
    this.changes.next({ resourceId });
  }

  stream(resourceId: string): Observable<MessageEvent> {
    const changed = this.changes.pipe(
      filter((event) => event.resourceId === resourceId),
      map((event): MessageEvent => ({ type: 'slots.changed', data: event })),
    );
    const heartbeat = interval(HEARTBEAT_MS).pipe(map((): MessageEvent => ({ type: 'ping', data: {} })));
    return merge(changed, heartbeat);
  }
}
