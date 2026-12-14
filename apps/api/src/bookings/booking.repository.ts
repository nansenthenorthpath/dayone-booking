import { Injectable } from '@nestjs/common';
import { BOOKING_RULES, MINUTE_MS } from '@task-manager/shared';
import { PrismaService, Tx } from '../infrastructure/database/prisma.service';
import { lockBooking } from '../infrastructure/database/row-locks';
import { bookingInclude, BookingWithRelations } from './booking.presenter';

const MAX_BOOKING_MS = BOOKING_RULES.maxDurationMinutes * MINUTE_MS;

export interface NewBooking {
  resourceId: string;
  userId: string;
  startAt: Date;
  endAt: Date;
  title: string;
}

export interface BookingMove {
  resourceId: string;
  startAt: Date;
  endAt: Date;
  title?: string;
}

export interface Interval {
  startAt: Date;
  endAt: Date;
}

@Injectable()
export class BookingRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findResourceId(id: string): Promise<string | null> {
    const booking = await this.prisma.booking.findUnique({ where: { id }, select: { resourceId: true } });
    return booking?.resourceId ?? null;
  }

  async lockAndLoad(tx: Tx, id: string): Promise<BookingWithRelations | null> {
    await lockBooking(tx, id);
    return tx.booking.findUnique({ where: { id }, include: bookingInclude });
  }

  countActiveUpcoming(tx: Tx, userId: string, now: Date): Promise<number> {
    return tx.booking.count({ where: { userId, status: 'ACTIVE', startAt: { gt: now } } });
  }

  create(tx: Tx, booking: NewBooking): Promise<BookingWithRelations> {
    return tx.booking.create({ data: booking, include: bookingInclude });
  }

  move(tx: Tx, id: string, move: BookingMove): Promise<BookingWithRelations> {
    return tx.booking.update({ where: { id }, data: move, include: bookingInclude });
  }

  markCancelled(tx: Tx, id: string): Promise<BookingWithRelations> {
    return tx.booking.update({ where: { id }, data: { status: 'CANCELLED' }, include: bookingInclude });
  }

  async cancelUpcomingForResource(tx: Tx, resourceId: string, now: Date): Promise<string[]> {
    const upcoming = await tx.booking.findMany({ where: { resourceId, status: 'ACTIVE', startAt: { gt: now } }, select: { id: true } });
    const ids = upcoming.map((booking) => booking.id);
    if (ids.length > 0) await tx.booking.updateMany({ where: { id: { in: ids } }, data: { status: 'CANCELLED' } });
    return ids;
  }

  activeOverlapping(resourceId: string, window: Interval): Promise<Interval[]> {
    return this.prisma.booking.findMany({
      where: {
        resourceId,
        status: 'ACTIVE',
        // The lower bound on start_at changes nothing (no booking is longer than the maximum),
        // but lets PostgreSQL range-scan (resource_id, start_at) instead of reading the whole history.
        startAt: { gt: new Date(window.startAt.getTime() - MAX_BOOKING_MS), lt: window.endAt },
        endAt: { gt: window.startAt },
      },
      select: { startAt: true, endAt: true },
    });
  }
}
