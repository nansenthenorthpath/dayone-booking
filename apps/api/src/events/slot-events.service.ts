import { Injectable, MessageEvent } from '@nestjs/common';
import { defer, finalize, interval, map, merge, Observable, Subject } from 'rxjs';

export interface SlotsChangedEvent {
  resourceId: string;
}

interface Channel {
  subject: Subject<SlotsChangedEvent>;
  listeners: number;
}

const HEARTBEAT_MS = 25_000;

@Injectable()
export class SlotEventsService {
  private readonly channels = new Map<string, Channel>();

  publish(resourceId: string): void {
    this.channels.get(resourceId)?.subject.next({ resourceId });
  }

  stream(resourceId: string): Observable<MessageEvent> {
    const changed = defer(() => this.join(resourceId).subject).pipe(
      map((event): MessageEvent => ({ type: 'slots.changed', data: event })),
      finalize(() => this.leave(resourceId)),
    );
    const heartbeat = interval(HEARTBEAT_MS).pipe(map((): MessageEvent => ({ type: 'ping', data: {} })));
    return merge(changed, heartbeat);
  }

  listenerCount(resourceId: string): number {
    return this.channels.get(resourceId)?.listeners ?? 0;
  }

  private join(resourceId: string): Channel {
    const channel = this.channels.get(resourceId) ?? { subject: new Subject<SlotsChangedEvent>(), listeners: 0 };
    channel.listeners += 1;
    this.channels.set(resourceId, channel);
    return channel;
  }

  private leave(resourceId: string): void {
    const channel = this.channels.get(resourceId);
    if (!channel) return;
    channel.listeners -= 1;
    if (channel.listeners === 0) this.channels.delete(resourceId);
  }
}
