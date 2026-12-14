import { useQueries, useQuery } from '@tanstack/react-query';
import type { Resource } from '@task-manager/api-types';
import { RESOURCE_TYPES } from '@task-manager/shared';
import { ArrowUpDown, LayoutGrid, List, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { queryKeys } from '../../shared/api/query-keys';
import { resourcesApi } from '../../shared/api/resources.api';
import { t } from '../../shared/i18n';
import { cn } from '../../shared/lib/cn';
import { type Preferences, setPreferences, usePreferences } from '../../shared/lib/preferences';
import { todayIn } from '../../shared/lib/time';
import { oneOf } from '../../shared/lib/url-params';
import { useDebouncedValue } from '../../shared/lib/useDebouncedValue';
import { useNow } from '../../shared/lib/useNow';
import { Button } from '../../shared/ui/Button';
import { inputClass } from '../../shared/ui/Field';
import { EmptyState, QueryBoundary } from '../../shared/ui/QueryBoundary';
import { SkeletonCards } from '../../shared/ui/Skeleton';
import { Sliding } from '../../shared/ui/Sliding';
import { type DayStatus, dayStatus } from './dayStatus';
import { ResourceListItem, ResourceTile } from './ResourceViews';

const SEARCH_DEBOUNCE_MS = 300;

const PLURAL_LABEL = { ROOM: 'Rooms', DESK: 'Desks', EQUIPMENT: 'Equipment' } as const;

const SORTS = ['name', 'name-desc', 'capacity-desc', 'capacity', 'type'] as const;
type SortKey = (typeof SORTS)[number];
const SORT_LABEL: Record<SortKey, string> = {
  name: 'Name A–Z',
  'name-desc': 'Name Z–A',
  'capacity-desc': 'Capacity: high to low',
  capacity: 'Capacity: low to high',
  type: 'Type',
};
const VIEWS = ['tiles', 'list'] as const;

const TYPE_ORDER: Record<string, number> = { ROOM: 0, DESK: 1, EQUIPMENT: 2 };

function sortResources(items: readonly Resource[], key: SortKey): Resource[] {
  const byName = (a: Resource, b: Resource) => a.name.localeCompare(b.name, undefined, { numeric: true });
  const sorted = [...items];
  if (key === 'name') sorted.sort(byName);
  else if (key === 'name-desc') sorted.sort((a, b) => byName(b, a));
  else if (key === 'capacity-desc') sorted.sort((a, b) => b.capacity - a.capacity || byName(a, b));
  else if (key === 'capacity') sorted.sort((a, b) => a.capacity - b.capacity || byName(a, b));
  else sorted.sort((a, b) => (TYPE_ORDER[a.type] ?? 9) - (TYPE_ORDER[b.type] ?? 9) || byName(a, b));
  return sorted;
}

export function ResourcesPage() {
  const [params, setParams] = useSearchParams();
  const type = oneOf(params.get('type'), RESOURCE_TYPES);
  const urlSearch = params.get('q') ?? '';
  const prefs = usePreferences();
  const sort = oneOf(params.get('sort'), SORTS) ?? prefs.sort;
  const view = oneOf(params.get('view'), VIEWS) ?? prefs.view;
  const remember = (patch: Partial<Preferences>, param: string) => {
    setPreferences(patch);
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete(param);
        return next;
      },
      { replace: true },
    );
  };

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

  const now = useNow();
  const todayQueries = useQueries({
    queries: (query.data ?? []).map((resource) => {
      const date = todayIn(resource.timezone);
      return {
        queryKey: queryKeys.availability(resource.id, date),
        queryFn: () => resourcesApi.availability(resource.id, date),
        staleTime: 30_000,
        enabled: resource.isActive,
      };
    }),
  });
  const statusOf = (resource: Resource): DayStatus => {
    const index = (query.data ?? []).findIndex((item) => item.id === resource.id);
    return dayStatus(todayQueries[index]?.data?.slots, now, resource.timezone);
  };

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

  const ALL = [{ value: '', label: t('All') }, ...RESOURCE_TYPES.map((type) => ({ value: type, label: t(PLURAL_LABEL[type]) }))];

  return (
    <>
      <h1 className="sr-only">{t('Resources')}</h1>
      <div className="glass sticky top-16 z-10 flex flex-wrap items-center gap-2 rounded-2xl p-1.5" role="search">
        <Sliding
          role="group"
          aria-label="Type"
          className="inline-flex h-10 w-full items-center overflow-x-auto sm:w-auto rounded-full border border-(--glass-line) bg-(--bg)/50 p-1 pointer-coarse:h-12"
          indicatorClassName="bg-accent"
        >
          {ALL.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={(type ?? '') === option.value}
              onClick={() => onTypeChange(option.value)}
              className={cn(
                'relative z-10 inline-flex h-8 flex-1 items-center justify-center rounded-full px-3 text-sm whitespace-nowrap sm:flex-none text-fg-muted hover:text-fg pointer-coarse:h-10',
                (type ?? '') === option.value && 'font-medium text-(--accent-contrast) hover:text-(--accent-contrast)',
              )}
            >
              {option.label}
            </button>
          ))}
        </Sliding>
        <div className="relative order-first basis-full sm:order-none sm:basis-0 sm:min-w-40 sm:flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-(--fg-subtle)"
            strokeWidth={1.75}
            aria-hidden
          />
          <input
            type="search"
            placeholder={t('Search')}
            aria-label={t('Search by name')}
            className={cn(inputClass, 'h-10 rounded-full pl-9 pointer-coarse:h-12')}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>
        <label className="relative inline-flex flex-1 items-center sm:flex-none">
          <ArrowUpDown className="pointer-events-none absolute left-3 size-4 text-(--fg-subtle)" strokeWidth={1.75} aria-hidden />
          <span className="sr-only">{t('Sort by')}</span>
          <select
            className={cn(inputClass, 'h-10 w-full rounded-full pr-8 pl-9 sm:w-auto pointer-coarse:h-12')}
            value={sort}
            onChange={(e) => remember({ sort: e.target.value as SortKey }, 'sort')}
          >
            {SORTS.map((key) => (
              <option key={key} value={key}>
                {t(SORT_LABEL[key])}
              </option>
            ))}
          </select>
        </label>
        <Sliding
          role="group"
          aria-label={t('View')}
          className="inline-flex h-10 items-center rounded-full border border-(--glass-line) bg-(--bg)/50 p-1 pointer-coarse:h-12"
          indicatorClassName="bg-accent"
        >
          {VIEWS.map((value) => {
            const Icon = value === 'tiles' ? LayoutGrid : List;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={view === value}
                aria-label={t(value === 'tiles' ? 'Tiles' : 'List')}
                title={t(value === 'tiles' ? 'Tiles' : 'List')}
                onClick={() => remember({ view: value }, 'view')}
                className={cn(
                  'relative z-10 grid size-8 place-items-center rounded-full text-fg-muted pointer-coarse:size-10',
                  view === value && 'text-(--accent-contrast)',
                )}
              >
                <Icon className="size-4" strokeWidth={1.75} aria-hidden />
              </button>
            );
          })}
        </Sliding>
        {query.data && (
          <span className="ml-auto hidden px-2 text-xs sm:inline whitespace-nowrap text-(--fg-subtle)" aria-live="polite">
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
            title={t('No resources match')}
            message="Try another name or show all types."
            action={<Button onClick={clearFilters}>{t('Clear filters')}</Button>}
          />
        }
      >
        {(items) => (
          <ul className={view === 'tiles' ? 'grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-3' : 'flex flex-col gap-2'}>
            {sortResources(items, sort).map((resource) => (
              <li key={resource.id}>
                {view === 'tiles' ? (
                  <ResourceTile resource={resource} status={statusOf(resource)} term={urlSearch} />
                ) : (
                  <ResourceListItem resource={resource} status={statusOf(resource)} term={urlSearch} />
                )}
              </li>
            ))}
          </ul>
        )}
      </QueryBoundary>
    </>
  );
}
