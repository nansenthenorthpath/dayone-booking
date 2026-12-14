import { useQuery } from '@tanstack/react-query';
import { DateTime } from 'luxon';
import { useState } from 'react';
import { bookingsApi } from '../../shared/api/bookings.api';
import { queryKeys } from '../../shared/api/query-keys';
import { QueryBoundary } from '../../shared/ui/QueryBoundary';

const monthStart = () => DateTime.now().startOf('month').toISODate() ?? '';
const nextMonthStart = () => DateTime.now().startOf('month').plus({ months: 1 }).toISODate() ?? '';

export function AdminReportPage() {
  const [from, setFrom] = useState(monthStart);
  const [to, setTo] = useState(nextMonthStart);
  const valid = Boolean(from && to && from < to);

  const query = useQuery({
    queryKey: queryKeys.utilization(from, to),
    queryFn: () => bookingsApi.utilization(new Date(from).toISOString(), new Date(to).toISOString()),
    enabled: valid,
  });

  return (
    <section>
      <h1>Utilization report</h1>
      <div className="filters">
        <label>
          From <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          To (exclusive) <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>
      {!valid && (
        <p role="alert" className="field-error">
          The end date must be after the start date.
        </p>
      )}
      {valid && (
        <QueryBoundary query={query} isEmpty={(rows) => rows.length === 0} emptyMessage="No resources.">
          {(rows) => (
            <table>
              <thead>
                <tr>
                  <th>Resource</th>
                  <th>Type</th>
                  <th>Bookings</th>
                  <th>Booked h</th>
                  <th>Available h</th>
                  <th>Utilization</th>
                  <th>Rank in type</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.resourceId}>
                    <td>{row.name}</td>
                    <td>{row.type}</td>
                    <td>{row.bookingCount}</td>
                    <td>{row.bookedHours}</td>
                    <td>{row.availableHours}</td>
                    <td>{row.utilizationPercent}%</td>
                    <td>#{row.rankInType}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </QueryBoundary>
      )}
    </section>
  );
}
