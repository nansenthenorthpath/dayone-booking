import { useQuery } from '@tanstack/react-query';
import { RESOURCE_TYPES } from '@task-manager/shared';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { queryKeys } from '../../api/query-keys';
import { resourcesApi } from '../../api/resources.api';
import { QueryBoundary } from '../../components/QueryBoundary';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { oneOf } from '../../lib/url-params';

const SEARCH_DEBOUNCE_MS = 300;

/** Filters live in the URL so they survive a page refresh and can be shared. */
export function ResourcesPage() {
  const [params, setParams] = useSearchParams();
  const type = oneOf(params.get('type'), RESOURCE_TYPES);
  const urlSearch = params.get('q') ?? '';

  const [searchInput, setSearchInput] = useState(urlSearch);
  const debouncedSearch = useDebouncedValue(searchInput, SEARCH_DEBOUNCE_MS);

  useEffect(() => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (debouncedSearch) next.set('q', debouncedSearch);
        else next.delete('q');
        return next;
      },
      { replace: true },
    );
  }, [debouncedSearch, setParams]);

  const filters = { type, search: urlSearch || undefined };
  const query = useQuery({
    queryKey: queryKeys.resources(filters),
    queryFn: () => resourcesApi.list(filters),
    placeholderData: (previous) => previous,
  });

  const onTypeChange = (value: string) =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (value) next.set('type', value);
      else next.delete('type');
      return next;
    });

  return (
    <section>
      <h1>Resources</h1>
      <div className="filters">
        <input
          type="search"
          placeholder="Search by name"
          aria-label="Search by name"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />
        <select aria-label="Type" value={type ?? ''} onChange={(e) => onTypeChange(e.target.value)}>
          <option value="">All types</option>
          {RESOURCE_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>
      <QueryBoundary query={query} isEmpty={(items) => items.length === 0} emptyMessage="No resources match your filters.">
        {(items) => (
          <ul className="cards">
            {items.map((resource) => (
              <li key={resource.id} className="card">
                <h3>
                  <Link to={`/resources/${resource.id}`}>{resource.name}</Link>
                </h3>
                <p className="muted">
                  {resource.type} · capacity {resource.capacity}
                </p>
                <p className="muted">
                  {resource.workingHours.start}–{resource.workingHours.end} ({resource.timezone})
                </p>
              </li>
            ))}
          </ul>
        )}
      </QueryBoundary>
    </section>
  );
}
