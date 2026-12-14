import { MessageEvent } from '@nestjs/common';
import { SlotEventsService } from './slot-events.service';

describe('SlotEventsService', () => {
  it('delivers a change only to listeners of that resource', () => {
    const events = new SlotEventsService();
    const received: MessageEvent[] = [];
    const subscription = events.stream('room-a').subscribe((event) => received.push(event));

    events.publish('room-b');
    events.publish('room-a');

    expect(received).toEqual([{ type: 'slots.changed', data: { resourceId: 'room-a' } }]);
    subscription.unsubscribe();
  });

  it('drops a channel when its last listener disconnects', () => {
    const events = new SlotEventsService();
    const first = events.stream('room-a').subscribe();
    const second = events.stream('room-a').subscribe();
    expect(events.listenerCount('room-a')).toBe(2);

    first.unsubscribe();
    second.unsubscribe();
    expect(events.listenerCount('room-a')).toBe(0);
  });
});
