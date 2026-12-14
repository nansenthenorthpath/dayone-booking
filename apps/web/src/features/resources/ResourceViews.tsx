import type { Resource } from '@task-manager/api-types';
import { ArrowRight, ChevronDown, Clock, Globe, Users } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { t } from '../../shared/i18n';
import { cn } from '../../shared/lib/cn';
import { RESOURCE_TYPE_LABEL } from '../../shared/lib/labels';
import { zoneName } from '../../shared/lib/time';
import { Badge } from '../../shared/ui/Badge';
import { ResourceTypeIcon } from '../../shared/ui/icons';
import { type DayStatus, formatMinutes } from './dayStatus';

export function Highlight({ text, term }: { text: string; term: string }) {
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

const DOT: Record<DayStatus['kind'], string> = {
  loading: 'bg-(--line-strong)',
  now: 'bg-success',
  later: 'bg-warning',
  full: 'bg-danger',
};

function statusText(status: DayStatus): string {
  if (status.kind === 'now') return `${t('Free now')} · ${t('until')} ${status.until}`;
  if (status.kind === 'later') return `${t('Next free')} ${status.from}`;
  if (status.kind === 'full') return t('Fully booked today');
  return t('Checking…');
}

export function StatusPill({ status, inactive }: { status: DayStatus; inactive: boolean }) {
  if (inactive) return <Badge tone="danger">{t('Inactive')}</Badge>;
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-medium whitespace-nowrap">
      <span className={cn('size-2 rounded-full', DOT[status.kind], status.kind === 'loading' && 'anim-pulse')} aria-hidden />
      {statusText(status)}
    </span>
  );
}

function Meta({ resource }: { resource: Resource }) {
  return (
    <dl className="flex flex-wrap gap-x-4 gap-y-1 text-fg-muted">
      <div className="inline-flex items-center gap-1.5">
        <dt className="sr-only">{t('Capacity')}</dt>
        <Users className="size-3.5" strokeWidth={1.75} aria-hidden />
        <dd>
          {resource.capacity} {t(resource.capacity === 1 ? 'person' : 'people')}
        </dd>
      </div>
      <div className="inline-flex items-center gap-1.5">
        <dt className="sr-only">{t('Open hours')}</dt>
        <Clock className="size-3.5" strokeWidth={1.75} aria-hidden />
        <dd className="font-mono text-xs">
          {resource.workingHours.start}–{resource.workingHours.end}
        </dd>
      </div>
      <div className="inline-flex items-center gap-1.5">
        <dt className="sr-only">{t('Time zone')}</dt>
        <Globe className="size-3.5" strokeWidth={1.75} aria-hidden />
        <dd>{zoneName(resource.timezone)}</dd>
      </div>
    </dl>
  );
}

export function ResourceTile({ resource, status, term }: { resource: Resource; status: DayStatus; term: string }) {
  return (
    <Link
      to={`/resources/${resource.id}`}
      className="group glass flex h-full flex-col gap-4 rounded-2xl p-4 transition-all hover:-translate-y-0.5 hover:bg-(--glass-hi) pointer-coarse:min-h-40"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
          <ResourceTypeIcon type={resource.type} className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-md font-semibold">
            <Highlight text={resource.name} term={term} />
          </h3>
          <p className="text-xs text-(--fg-subtle)">{t(RESOURCE_TYPE_LABEL[resource.type])}</p>
        </div>
        <ArrowRight
          className="mt-1 size-4 shrink-0 -translate-x-1 text-fg-muted opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100"
          strokeWidth={1.75}
          aria-hidden
        />
      </div>
      <div className="flex flex-col gap-0.5 rounded-xl bg-muted px-3 py-2">
        <StatusPill status={status} inactive={!resource.isActive} />
        {resource.isActive && (status.kind === 'now' || status.kind === 'later') && (
          <span className="text-xs text-(--fg-subtle)">
            {formatMinutes(status.freeMinutes)} {t('free today')}
          </span>
        )}
      </div>
      <div className="mt-auto">
        <Meta resource={resource} />
      </div>
    </Link>
  );
}

export function ResourceListItem({ resource, status, term }: { resource: Resource; status: DayStatus; term: string }) {
  const [open, setOpen] = useState(false);
  const panel = `details-${resource.id}`;
  return (
    <div className="glass rounded-xl">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left pointer-coarse:min-h-14"
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent">
          <ResourceTypeIcon type={resource.type} />
        </span>
        <span className="min-w-0 flex-1 truncate font-medium">
          <Highlight text={resource.name} term={term} />
        </span>
        <span className="hidden sm:block">
          <StatusPill status={status} inactive={!resource.isActive} />
        </span>
        <span className="sm:hidden">
          <span className={cn('block size-2.5 rounded-full', resource.isActive ? DOT[status.kind] : 'bg-danger')} aria-hidden />
          <span className="sr-only">{resource.isActive ? statusText(status) : t('Inactive')}</span>
        </span>
        <ChevronDown
          className={cn('size-4 shrink-0 text-fg-muted transition-transform duration-300', open && 'rotate-180')}
          strokeWidth={1.75}
          aria-hidden
        />
      </button>
      <div
        id={panel}
        role="region"
        aria-label={resource.name}
        className={cn('grid transition-[grid-template-rows] duration-300', open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}
      >
        <div className="overflow-hidden" aria-hidden={!open}>
          <div className="flex flex-col gap-3 border-t border-(--glass-line) px-3 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-2">
              <p className="text-xs text-(--fg-subtle)">{t(RESOURCE_TYPE_LABEL[resource.type])}</p>
              <Meta resource={resource} />
              <div className="sm:hidden">
                <StatusPill status={status} inactive={!resource.isActive} />
              </div>
            </div>
            <Link
              to={`/resources/${resource.id}`}
              tabIndex={open ? 0 : -1}
              className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full bg-accent px-4 text-sm font-medium text-(--accent-contrast) hover:bg-accent-hover pointer-coarse:min-h-11"
            >
              {t('Book')} <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
