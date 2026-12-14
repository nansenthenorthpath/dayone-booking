import { useQuery } from '@tanstack/react-query';
import type { UtilizationRow } from '@task-manager/api-types';
import { DateTime } from 'luxon';
import { useEffect, useMemo, useState } from 'react';
import { bookingsApi } from '../../shared/api/bookings.api';
import { queryKeys } from '../../shared/api/query-keys';
import { t } from '../../shared/i18n';
import { RESOURCE_TYPE_LABEL } from '../../shared/lib/labels';
import { Badge } from '../../shared/ui/Badge';
import { inputClass } from '../../shared/ui/Field';
import { EmptyState, QueryBoundary } from '../../shared/ui/QueryBoundary';
import { SkeletonRows } from '../../shared/ui/Skeleton';
import { Table } from '../../shared/ui/Table';
import { useToast } from '../../shared/ui/Toast';

interface Period {
  from: string;
  to: string;
}

const isoDate = (value: DateTime) => value.toISODate() ?? '';

const PRESETS: { label: string; period: () => Period }[] = [
  {
    label: 'Last 7 days',
    period: () => ({ from: isoDate(DateTime.now().startOf('day').minus({ days: 7 })), to: isoDate(DateTime.now().startOf('day')) }),
  },
  {
    label: 'This month',
    period: () => ({ from: isoDate(DateTime.now().startOf('month')), to: isoDate(DateTime.now().startOf('month').plus({ months: 1 })) }),
  },
  {
    label: 'Last month',
    period: () => ({ from: isoDate(DateTime.now().startOf('month').minus({ months: 1 })), to: isoDate(DateTime.now().startOf('month')) }),
  },
  {
    label: 'Next 30 days',
    period: () => ({ from: isoDate(DateTime.now().startOf('day')), to: isoDate(DateTime.now().startOf('day').plus({ days: 30 })) }),
  },
];

type SortKey = 'name' | 'type' | 'bookingCount' | 'bookedHours' | 'availableHours' | 'utilizationPercent';

const COLUMNS: { key: SortKey; label: string; numeric: boolean }[] = [
  { key: 'name', label: 'Resource', numeric: false },
  { key: 'type', label: 'Type', numeric: false },
  { key: 'bookingCount', label: 'Bookings', numeric: true },
  { key: 'bookedHours', label: 'Booked h', numeric: true },
  { key: 'availableHours', label: 'Open h', numeric: true },
  { key: 'utilizationPercent', label: 'Utilization', numeric: true },
];

function compare(a: UtilizationRow, b: UtilizationRow, key: SortKey): number {
  const left = a[key];
  const right = b[key];
  return typeof left === 'number' && typeof right === 'number' ? left - right : String(left).localeCompare(String(right));
}

function SortableTable({ rows }: { rows: UtilizationRow[] }) {
  const [sort, setSort] = useState<{ key: SortKey; descending: boolean }>({ key: 'utilizationPercent', descending: true });
  const sorted = useMemo(() => {
    const copy = [...rows].sort((a, b) => compare(a, b, sort.key));
    return sort.descending ? copy.reverse() : copy;
  }, [rows, sort]);

  const toggle = (key: SortKey, numeric: boolean) =>
    setSort((current) => (current.key === key ? { key, descending: !current.descending } : { key, descending: numeric }));

  return (
    <Table label="Utilization by resource">
      <thead>
        <tr>
          {COLUMNS.map((column) => (
            <th
              key={column.key}
              className={column.numeric ? 'num' : undefined}
              aria-sort={sort.key === column.key ? (sort.descending ? 'descending' : 'ascending') : 'none'}
            >
              <button type="button" className="inline-flex items-center gap-1" onClick={() => toggle(column.key, column.numeric)}>
                {column.label}
                <span aria-hidden="true">{sort.key === column.key ? (sort.descending ? '↓' : '↑') : '↕'}</span>
              </button>
            </th>
          ))}
          <th className="num">Rank in type</th>
        </tr>
      </thead>
      <tbody>
        {sorted.map((row) => (
          <tr key={row.resourceId}>
            <td>{row.name}</td>
            <td>{RESOURCE_TYPE_LABEL[row.type]}</td>
            <td className="num">{row.bookingCount}</td>
            <td className="num">{row.bookedHours}</td>
            <td className="num">{row.availableHours}</td>
            <td>
              <div className="flex items-center justify-end gap-2">
                <span className="h-1.5 w-28 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                  <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.min(100, row.utilizationPercent)}%` }} />
                </span>
                <span className="min-w-[4.5ch] text-right font-mono text-xs tabular-nums">{row.utilizationPercent}%</span>
              </div>
            </td>
            <td className="num">
              <Badge tone="neutral">#{row.rankInType}</Badge>
            </td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

export function AdminReportPage() {
  const [period, setPeriod] = useState<Period>(() => PRESETS[1]?.period() ?? { from: '', to: '' });
  const { from, to } = period;
  const valid = Boolean(from && to && from < to);

  const toast = useToast();
  useEffect(() => {
    if (!valid) toast.show(t('The end date must be after the start date.'), 'error');
  }, [valid, toast]);
  const query = useQuery({
    queryKey: queryKeys.utilization(from, to),
    queryFn: () => bookingsApi.utilization(new Date(from).toISOString(), new Date(to).toISOString()),
    enabled: valid,
  });

  return (
    <>
      <div>
        <div>
          <h1 className="text-xl font-semibold">{t('Utilization')}</h1>
          <p className="text-fg-muted">Booked hours against opening hours. Rank compares a resource with others of the same type.</p>
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="inline-flex overflow-hidden rounded-sm border border-(--line-strong)" role="group" aria-label="Period presets">
          {PRESETS.map((preset) => {
            const candidate = preset.period();
            const active = candidate.from === from && candidate.to === to;
            return (
              <button
                key={preset.label}
                type="button"
                aria-pressed={active}
                onClick={() => setPeriod(candidate)}
                className="h-8 border-r border-(--line-strong) bg-surface px-3 text-sm text-fg-muted last:border-r-0 hover:bg-muted aria-pressed:bg-accent-soft aria-pressed:font-medium aria-pressed:text-accent pointer-coarse:h-11"
              >
                {preset.label}
              </button>
            );
          })}
        </div>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">From</span>
          <input className={inputClass} type="date" value={from} onChange={(e) => setPeriod({ from: e.target.value, to })} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">To (exclusive)</span>
          <input className={inputClass} type="date" value={to} onChange={(e) => setPeriod({ from, to: e.target.value })} />
        </label>
      </div>
      {valid && (
        <QueryBoundary
          query={query}
          loading={<SkeletonRows count={8} height={40} />}
          isEmpty={(rows) => rows.length === 0}
          empty={<EmptyState title="No resources to report on" />}
        >
          {(rows) => <SortableTable rows={rows} />}
        </QueryBoundary>
      )}
    </>
  );
}
