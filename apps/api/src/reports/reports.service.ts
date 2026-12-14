import { Injectable } from '@nestjs/common';
import { ResourceType } from '@task-manager/shared';
import { AppException } from '../common/errors/app.exception';
import { PrismaService } from '../prisma/prisma.service';
import { UtilizationRowDto } from './dto/utilization.dto';

const MAX_RANGE_DAYS = 366;
const DAY_MS = 24 * 60 * 60 * 1000;

interface UtilizationRow {
  resource_id: string;
  name: string;
  type: ResourceType;
  booking_count: number;
  booked_hours: number;
  available_hours: number;
  utilization_percent: number;
  rank_in_type: number;
}

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Per resource: bookings overlapping [from, to), booked hours clipped to the period,
   * working hours available inside the period (per office-local day, DST-aware) and rank within the type.
   */
  async utilization(from: Date, to: Date): Promise<UtilizationRowDto[]> {
    if (to <= from) throw AppException.badRequest('VALIDATION_FAILED', '"to" must be after "from"');
    if (to.getTime() - from.getTime() > MAX_RANGE_DAYS * DAY_MS) {
      throw AppException.badRequest('VALIDATION_FAILED', `The period cannot exceed ${MAX_RANGE_DAYS} days`);
    }

    const rows = await this.prisma.$queryRaw<UtilizationRow[]>`
      WITH period AS (
        SELECT ${from}::timestamptz AS p_from, ${to}::timestamptz AS p_to
      ),
      working_windows AS (
        SELECT r.id AS resource_id,
               ((d::timestamp + make_interval(mins => r.work_start_minute)) AT TIME ZONE r.timezone) AS w_start,
               ((d::timestamp + make_interval(mins => r.work_end_minute))   AT TIME ZONE r.timezone) AS w_end
        FROM resources r
        CROSS JOIN period p
        CROSS JOIN LATERAL generate_series(
          (p.p_from AT TIME ZONE r.timezone)::date,
          (p.p_to   AT TIME ZONE r.timezone)::date,
          interval '1 day'
        ) AS d
      ),
      available AS (
        SELECT w.resource_id,
               SUM(GREATEST(EXTRACT(EPOCH FROM (LEAST(w.w_end, p.p_to) - GREATEST(w.w_start, p.p_from))), 0)) / 3600.0 AS hours
        FROM working_windows w
        CROSS JOIN period p
        GROUP BY w.resource_id
      ),
      booked AS (
        SELECT b.resource_id,
               COUNT(*) AS booking_count,
               SUM(EXTRACT(EPOCH FROM (LEAST(b.end_at, p.p_to) - GREATEST(b.start_at, p.p_from)))) / 3600.0 AS hours
        FROM bookings b
        CROSS JOIN period p
        WHERE b.status = 'ACTIVE' AND b.start_at < p.p_to AND b.end_at > p.p_from
        GROUP BY b.resource_id
      ),
      stats AS (
        SELECT r.id AS resource_id, r.name, r.type,
               COALESCE(bk.booking_count, 0) AS booking_count,
               COALESCE(bk.hours, 0) AS booked_hours,
               COALESCE(av.hours, 0) AS available_hours
        FROM resources r
        LEFT JOIN booked bk ON bk.resource_id = r.id
        LEFT JOIN available av ON av.resource_id = r.id
      )
      SELECT resource_id, name, type,
             booking_count::int AS booking_count,
             ROUND(booked_hours::numeric, 2)::float8 AS booked_hours,
             ROUND(available_hours::numeric, 2)::float8 AS available_hours,
             CASE WHEN available_hours > 0 THEN ROUND((booked_hours / available_hours * 100)::numeric, 2)::float8 ELSE 0 END AS utilization_percent,
             RANK() OVER (PARTITION BY type ORDER BY booked_hours DESC)::int AS rank_in_type
      FROM stats
      ORDER BY type, rank_in_type, name`;

    return rows.map((row) => ({
      resourceId: row.resource_id,
      name: row.name,
      type: row.type,
      bookingCount: row.booking_count,
      bookedHours: row.booked_hours,
      availableHours: row.available_hours,
      utilizationPercent: row.utilization_percent,
      rankInType: row.rank_in_type,
    }));
  }
}
