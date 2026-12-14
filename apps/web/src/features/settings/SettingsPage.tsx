import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { SessionInfo } from '@task-manager/api-types';
import { Laptop, Loader2, ShieldCheck, SlidersHorizontal, Smartphone, UserRound } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { authApi } from '../../shared/api/auth.api';
import { toApiError } from '../../shared/api/errors';
import { t, setLanguage, type Language } from '../../shared/i18n';
import { applyServerErrors } from '../../shared/lib/apply-server-errors';
import { cn } from '../../shared/lib/cn';
import { describeDevice, relativeTime } from '../../shared/lib/device';
import { DEFAULTS, resetPreferences, setPreferences, usePreferences } from '../../shared/lib/preferences';
import { smoothly } from '../../shared/lib/smoothly';
import { browserTimezone, zoneName } from '../../shared/lib/time';
import { oneOf } from '../../shared/lib/url-params';
import { Badge } from '../../shared/ui/Badge';
import { Button } from '../../shared/ui/Button';
import { Field, inputClass } from '../../shared/ui/Field';
import { ConfirmDialog, Switch } from '../../shared/ui/overlay';
import { PasswordHints } from '../../shared/ui/PasswordHints';
import { Segmented } from '../../shared/ui/Segmented';
import { SkeletonRows } from '../../shared/ui/Skeleton';
import { Sliding } from '../../shared/ui/Sliding';
import { TimezoneSelect } from '../../shared/ui/TimezoneSelect';
import { useToast } from '../../shared/ui/Toast';
import { useAuth, useCurrentUser } from '../auth';

const SECTIONS = ['general', 'account', 'security'] as const;

function Card({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="glass flex flex-col rounded-2xl">
      <header className="border-b border-(--glass-line) px-5 py-4">
        <h2 className="text-md font-semibold">{title}</h2>
        {description && <p className="text-sm text-fg-muted">{description}</p>}
      </header>
      <div className="flex flex-col divide-y divide-(--glass-line)">{children}</div>
    </section>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="min-w-0">
        <p className="font-medium">{label}</p>
        {hint && <p className="text-sm text-fg-muted">{hint}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function TimeZoneRow() {
  const user = useCurrentUser();
  const { updateUser } = useAuth();
  const toast = useToast();
  const [value, setValue] = useState(zoneName(user.timezone));
  const detected = browserTimezone();
  const valid = value.length > 0;
  const mutation = useMutation({
    mutationFn: () => authApi.updateProfile({ timezone: value }),
    onSuccess: (updated) => {
      updateUser(updated);
      toast.show(t('Time zone updated'), 'success');
    },
    onError: (error) => toast.show(toApiError(error).message, 'error'),
  });

  return (
    <Row label={t('Time zone')} hint={t('Bookings and slots are shown in this zone.')}>
      <div className="flex flex-col gap-2 sm:items-end">
        <div className="flex gap-2">
          <TimezoneSelect
            className="h-9 w-64 rounded-full px-3"
            value={value}
            aria-label={t('Time zone')}
            onChange={(e) => setValue(e.target.value)}
          />
          <Button
            variant="primary"
            disabled={!valid || mutation.isPending || value === zoneName(user.timezone)}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending && <Loader2 className="animate-spin" aria-hidden />}
            {t('Save')}
          </Button>
        </div>
        {detected !== value && (
          <button type="button" className="text-xs text-accent hover:underline" onClick={() => setValue(detected)}>
            {t('Use browser time zone')}: {detected}
          </button>
        )}
      </div>
    </Row>
  );
}

function General() {
  const prefs = usePreferences();
  const { i18n } = useTranslation();
  const language: Language = i18n.language === 'ua' ? 'ua' : 'en';

  return (
    <>
      <Card title={t('Appearance')} description={t('Theme, language and motion.')}>
        <Row label={t('Theme')}>
          <Segmented
            label={t('Theme')}
            value={prefs.theme}
            options={[
              { value: 'light', label: t('Light') },
              { value: 'dark', label: t('Dark') },
              { value: 'system', label: t('System') },
            ]}
            onChange={(theme) => smoothly(() => setPreferences({ theme }))}
          />
        </Row>
        <Row label={t('Language')}>
          <Segmented
            label={t('Language')}
            value={language}
            options={[
              { value: 'en', label: 'English' },
              { value: 'ua', label: 'Українська' },
            ]}
            onChange={setLanguage}
          />
        </Row>
        <Row label={t('Reduce motion')} hint={t('Turns off transitions and animations.')}>
          <Switch
            aria-label={t('Reduce motion')}
            checked={prefs.reduceMotion}
            onCheckedChange={(reduceMotion) => setPreferences({ reduceMotion })}
          />
        </Row>
        <Row label={t('Solid surfaces')} hint={t('Replaces the translucent glass with plain panels.')}>
          <Switch
            aria-label={t('Solid surfaces')}
            checked={prefs.solidSurfaces}
            onCheckedChange={(solidSurfaces) => setPreferences({ solidSurfaces })}
          />
        </Row>
      </Card>

      <Card title={t('Region')} description={t('How times are shown to you.')}>
        <TimeZoneRow />
      </Card>

      <Card title={t('Booking')} description={t('Defaults when you look for and book a resource.')}>
        <Row label={t('Resource list')}>
          <Segmented
            label={t('Resource list')}
            value={prefs.view}
            options={[
              { value: 'tiles', label: t('Tiles') },
              { value: 'list', label: t('List') },
            ]}
            onChange={(view) => setPreferences({ view })}
          />
        </Row>
        <Row label={t('Sort resources by')}>
          <select
            className={`${inputClass} h-9 w-56 rounded-full px-3`}
            aria-label={t('Sort resources by')}
            value={prefs.sort}
            onChange={(e) =>
              setPreferences({ sort: oneOf(e.target.value, ['name', 'name-desc', 'capacity-desc', 'capacity', 'type'] as const) ?? 'name' })
            }
          >
            <option value="name">{t('Name A–Z')}</option>
            <option value="name-desc">{t('Name Z–A')}</option>
            <option value="capacity-desc">{t('Capacity: high to low')}</option>
            <option value="capacity">{t('Capacity: low to high')}</option>
            <option value="type">{t('Type')}</option>
          </select>
        </Row>
        <Row label={t('Choose time by')} hint={t('Automatic uses Quick pick on phones and Timeline on larger screens.')}>
          <Segmented
            label={t('Choose time by')}
            value={prefs.timeMode}
            options={[
              { value: 'auto', label: t('Automatic') },
              { value: 'quick', label: t('Quick pick') },
              { value: 'timeline', label: t('Timeline') },
            ]}
            onChange={(timeMode) => setPreferences({ timeMode })}
          />
        </Row>
      </Card>

      <div>
        <Button variant="ghost" onClick={resetPreferences} disabled={JSON.stringify(prefs) === JSON.stringify(DEFAULTS)}>
          {t('Reset to defaults')}
        </Button>
      </div>
    </>
  );
}

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: z.string().min(8, 'At least 8 characters').max(72),
    confirm: z.string(),
  })
  .refine((v) => v.newPassword === v.confirm, { path: ['confirm'], message: 'Passwords do not match' });
type PasswordValues = z.infer<typeof passwordSchema>;

function PasswordForm() {
  const { email } = useCurrentUser();
  const toast = useToast();
  const queryClient = useQueryClient();
  const form = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirm: '' },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async ({ currentPassword, newPassword }) => {
    try {
      await authApi.changePassword({ currentPassword, newPassword });
      form.reset();
      void queryClient.invalidateQueries({ queryKey: ['sessions'] });
      toast.show(t('Password changed. Other devices were signed out.'), 'success');
    } catch (error) {
      const apiError = toApiError(error);
      if (!applyServerErrors(apiError, form.setError)) toast.show(apiError.message, 'error');
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4 px-5 py-4 sm:max-w-sm">
      <Field label={t('Current password')} error={errors.currentPassword?.message && t(errors.currentPassword.message)}>
        <input className={inputClass} type="password" autoComplete="current-password" {...form.register('currentPassword')} />
      </Field>
      <Field label={t('New password')} error={errors.newPassword?.message && t(errors.newPassword.message)}>
        <input className={inputClass} type="password" autoComplete="new-password" {...form.register('newPassword')} />
      </Field>
      <PasswordHints password={form.watch('newPassword')} email={email} />
      <Field label={t('Repeat new password')} error={errors.confirm?.message && t(errors.confirm.message)}>
        <input className={inputClass} type="password" autoComplete="new-password" {...form.register('confirm')} />
      </Field>
      <div>
        <Button type="submit" variant="primary" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="animate-spin" aria-hidden />}
          {t('Change password')}
        </Button>
      </div>
    </form>
  );
}

function Account() {
  const user = useCurrentUser();
  return (
    <>
      <Card title={t('Profile')} description={t('Your account details.')}>
        <Row label={t('E-mail')}>
          <span className="text-fg-muted">{user.email}</span>
        </Row>
        <Row label={t('Role')}>
          <Badge tone={user.role === 'ADMIN' ? 'accent' : 'neutral'}>{user.role === 'ADMIN' ? t('Administrator') : t('Member')}</Badge>
        </Row>
      </Card>
      <Card title={t('Password')} description={t('Changing it signs out your other devices.')}>
        <PasswordForm />
      </Card>
    </>
  );
}

function SessionRow({ session, busy, onRevoke }: { session: SessionInfo; busy: boolean; onRevoke: () => void }) {
  const { i18n } = useTranslation();
  const device = describeDevice(session.userAgent);
  const Icon = device.mobile ? Smartphone : Laptop;
  const now = Date.now();
  return (
    <li className="flex items-center gap-3 px-5 py-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
        <Icon className="size-5" strokeWidth={1.75} aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 font-medium">
          {device.browser} · {device.os}
          {session.current && <Badge tone="success">{t('This device')}</Badge>}
        </p>
        <p className="text-sm text-fg-muted">
          {session.current
            ? t('Active now')
            : `${t('Last active')} ${relativeTime(session.lastUsedAt, now, i18n.language === 'ua' ? 'uk' : 'en')}`}
          {session.ip ? ` · ${session.ip}` : ''}
        </p>
        <p className="text-xs text-(--fg-subtle)">
          {t('Signed in')}{' '}
          {new Date(session.signedInAt).toLocaleString(i18n.language === 'ua' ? 'uk' : 'en', { dateStyle: 'medium', timeStyle: 'short' })}
        </p>
      </div>
      <Button variant="danger-quiet" size="sm" disabled={busy} onClick={onRevoke}>
        {session.current ? t('Log out') : t('Revoke')}
      </Button>
    </li>
  );
}

function Security() {
  const { signOut, signOutEverywhere } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [confirm, setConfirm] = useState<'others' | 'all' | null>(null);
  const sessions = useQuery({ queryKey: ['sessions'], queryFn: authApi.sessions });

  const revoke = useMutation({
    mutationFn: async (session: SessionInfo) => {
      if (session.current) await signOut();
      else await authApi.revokeSession(session.id);
    },
    onSuccess: (_, session) => {
      if (!session.current) toast.show(t('Device signed out'), 'success');
      void queryClient.invalidateQueries({ queryKey: ['sessions'] });
    },
    onError: (error) => toast.show(toApiError(error).message, 'error'),
  });

  const revokeOthers = useMutation({
    mutationFn: async () => {
      const others = (sessions.data ?? []).filter((s) => !s.current);
      await Promise.all(others.map((s) => authApi.revokeSession(s.id)));
    },
    onSuccess: () => {
      toast.show(t('Other devices signed out'), 'success');
      void queryClient.invalidateQueries({ queryKey: ['sessions'] });
    },
    onError: (error) => toast.show(toApiError(error).message, 'error'),
  });

  const others = (sessions.data ?? []).filter((s) => !s.current).length;

  return (
    <>
      <Card title={t('Signed-in devices')} description={t('Browsers and devices that currently have access to your account.')}>
        {sessions.isPending && (
          <div className="p-5">
            <SkeletonRows count={2} height={56} />
          </div>
        )}
        {sessions.isError && <p className="px-5 py-4 text-danger">{toApiError(sessions.error).message}</p>}
        {sessions.data && (
          <ul className="flex flex-col divide-y divide-(--glass-line)">
            {sessions.data.map((session) => (
              <SessionRow key={session.id} session={session} busy={revoke.isPending} onRevoke={() => revoke.mutate(session)} />
            ))}
          </ul>
        )}
      </Card>
      <Card title={t('Sign out')} description={t('End sessions you no longer use.')}>
        <Row label={t('Other devices')} hint={t('Keeps this device signed in.')}>
          <Button variant="danger-quiet" disabled={others === 0 || revokeOthers.isPending} onClick={() => setConfirm('others')}>
            {t('Log out other devices')}
          </Button>
        </Row>
        <Row label={t('Everywhere')} hint={t('Signs out every device, including this one.')}>
          <Button variant="danger" onClick={() => setConfirm('all')}>
            {t('Log out everywhere')}
          </Button>
        </Row>
      </Card>

      <ConfirmDialog
        open={confirm === 'others'}
        title={t('Log out other devices?')}
        confirmLabel={t('Log out other devices')}
        cancelLabel={t('Cancel')}
        busy={revokeOthers.isPending}
        onCancel={() => setConfirm(null)}
        onConfirm={() => revokeOthers.mutate(undefined, { onSettled: () => setConfirm(null) })}
      >
        {t('Every other device will need to sign in again.')}
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm === 'all'}
        title={t('Log out everywhere?')}
        confirmLabel={t('Log out everywhere')}
        cancelLabel={t('Cancel')}
        onCancel={() => setConfirm(null)}
        onConfirm={() => void signOutEverywhere()}
      >
        {t('You will be signed out on this device too.')}
      </ConfirmDialog>
    </>
  );
}

const SECTION_ICON = { general: SlidersHorizontal, account: UserRound, security: ShieldCheck } as const;

export function SettingsPage() {
  const [params, setParams] = useSearchParams();
  const section = oneOf(params.get('section'), SECTIONS) ?? 'general';
  const labels: Record<(typeof SECTIONS)[number], string> = { general: t('General'), account: t('Account'), security: t('Security') };

  return (
    <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10">
      <aside className="flex flex-col gap-3 lg:sticky lg:top-20 lg:self-start">
        <h1 className="text-xl font-semibold">{t('Settings')}</h1>
        <Sliding
          as="nav"
          aria-label={t('Settings')}
          className="-mx-1 flex gap-1 overflow-x-auto px-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0"
          indicatorClassName="rounded-xl"
        >
          {SECTIONS.map((value) => {
            const Icon = SECTION_ICON[value];
            return (
              <button
                key={value}
                type="button"
                aria-pressed={section === value}
                onClick={() => smoothly(() => setParams(value === 'general' ? {} : { section: value }, { replace: true }))}
                className={cn(
                  'relative z-10 inline-flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm whitespace-nowrap text-fg-muted hover:text-fg pointer-coarse:min-h-11',
                  section === value && 'font-medium text-fg',
                )}
              >
                <Icon className="size-4" strokeWidth={1.75} aria-hidden />
                {labels[value]}
              </button>
            );
          })}
        </Sliding>
      </aside>
      <div className="flex max-w-4xl min-w-0 flex-col gap-6">
        {section === 'general' && <General />}
        {section === 'account' && <Account />}
        {section === 'security' && <Security />}
      </div>
    </div>
  );
}
