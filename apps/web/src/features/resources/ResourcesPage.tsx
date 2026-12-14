import { useQuery } from '@tanstack/react-query';
import type { Resource } from '@task-manager/api-types';
import { RESOURCE_TYPES } from '@task-manager/shared';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { queryKeys } from '../../shared/api/query-keys';
import { resourcesApi } from '../../shared/api/resources.api';
import { RESOURCE_TYPE_LABEL } from '../../shared/lib/labels';
import { oneOf } from '../../shared/lib/url-params';
import { useDebouncedValue } from '../../shared/lib/useDebouncedValue';
import { Badge } from '../../shared/ui/Badge';
import { Button } from '../../shared/ui/Button';
import { ClockIcon, PeopleIcon, ResourceTypeIcon } from '../../shared/ui/icons';
import { EmptyState, QueryBoundary } from '../../shared/ui/QueryBoundary';
import { SkeletonCards } from '../../shared/ui/Skeleton';

const SEARCH_DEBOUNCE_MS = 300;

function Highlight({ text, term }: { text: string; term: string }) {
  const at = term ? text.toLowerCase().indexOf(term.toLowerCase()) : -1;
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark>{text.slice(at, at + term.length)}</mark>
      {text.slice(at + term.length)}
    </>
  );
}

function ResourceCard({ resource, term }: { resource: Resource; term: string }) {
  return (
    <Link to={`/resources/${resource.id}`} className="resource-card">
      <div className="resource-card-head">
        <ResourceTypeIcon type={resource.type} />
        <div>
          <h3>
            <Highlight text={resource.name} term={term} />
          </h3>
          <span className="subtle">{RESOURCE_TYPE_LABEL[resource.type]}</span>
        </div>
      </div>
      <div className="resource-meta">
        <span>
          <PeopleIcon /> {resource.capacity === 1 ? '1 person' : `Up to ${resource.capacity}`}
        </span>
        <span>
          <ClockIcon />
          <span className="mono">
            {resource.workingHours.start}–{resource.workingHours.end}
          </span>
        </span>
      </div>
      <div className="spread">
        <span className="subtle">Office time · {resource.timezone}</span>
        {!resource.isActive && <Badge tone="danger">Inactive</Badge>}
      </div>
    </Link>
  );
}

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

  const clearFilters = () => {
    setSearchInput('');
    setParams({}, { replace: true });
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Resources</h1>
          <p className="muted">Rooms, desks and equipment you can book for up to four hours.</p>
        </div>
      </div>
      <div className="toolbar" role="search">
        <input
          className="search"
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
              {RESOURCE_TYPE_LABEL[t]}
            </option>
          ))}
        </select>
        {query.data && (
          <span className="subtle" aria-live="polite">
            {query.data.length === 1 ? '1 resource' : `${query.data.length} resources`}
          </span>
        )}
      </div>
      <QueryBoundary
        query={query}
        loading={<SkeletonCards />}
        isEmpty={(items) => items.length === 0}
        empty={
          <EmptyState
            title="No resources match"
            message="Try another name or show all types."
            action={
              <Button variant="secondary" onClick={clearFilters}>
                Clear filters
              </Button>
            }
          />
        }
      >
        {(items) => (
          <ul className="resource-grid">
            {items.map((resource) => (
              <li key={resource.id}>
                <ResourceCard resource={resource} term={urlSearch} />
              </li>
            ))}
          </ul>
        )}
      </QueryBoundary>
    </>
  );
}
