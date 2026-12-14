import { type LucideIcon, BarChart3, CalendarDays, Globe, List, LogOut, Moon, ScrollText, Settings, Settings2, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth, useCurrentUser } from '../features/auth';
import { setLanguage, t } from '../shared/i18n';
import { cn } from '../shared/lib/cn';
import { zoneName } from '../shared/lib/time';
import { useTheme } from '../shared/lib/useTheme';
import { Button } from '../shared/ui/Button';
import { Logo } from '../shared/ui/Logo';
import { Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger, Tooltip } from '../shared/ui/overlay';
import { Sliding } from '../shared/ui/Sliding';

const navClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'relative z-10 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm text-fg-muted hover:bg-muted hover:text-fg pointer-coarse:min-h-11',
    isActive && 'font-medium text-fg',
  );

function NavItem({ to, icon: Icon, end, children }: { to: string; icon: LucideIcon; end?: boolean; children: string }) {
  return (
    <NavLink to={to} end={end} className={navClass}>
      <Icon className="size-4" strokeWidth={1.75} aria-hidden />
      {children}
    </NavLink>
  );
}

function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <Tooltip label={t(next === 'dark' ? 'Switch to dark theme' : 'Switch to light theme')}>
      <Button variant="icon" aria-label={t(next === 'dark' ? 'Switch to dark theme' : 'Switch to light theme')} onClick={toggle}>
        {theme === 'dark' ? <Sun strokeWidth={1.75} aria-hidden /> : <Moon strokeWidth={1.75} aria-hidden />}
      </Button>
    </Tooltip>
  );
}

function LanguageToggle() {
  const { i18n } = useTranslation();
  const next = i18n.language === 'ua' ? 'en' : 'ua';
  return (
    <Tooltip label={t('Language')}>
      <Button variant="ghost" size="sm" aria-label={t('Language')} onClick={() => setLanguage(next)} className="font-mono uppercase">
        {i18n.language === 'ua' ? 'UA' : 'EN'}
      </Button>
    </Tooltip>
  );
}

function AccountMenu() {
  const user = useCurrentUser();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  return (
    <Menu>
      <MenuTrigger asChild>
        <Button variant="ghost" aria-label={t('Account menu')} className="gap-2 px-1.5">
          <span className="grid size-6 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent" aria-hidden="true">
            {user.email.slice(0, 1).toUpperCase()}
          </span>
        </Button>
      </MenuTrigger>
      <MenuContent>
        <MenuLabel>{user.email}</MenuLabel>
        <MenuSeparator />
        <MenuItem onSelect={() => navigate('/settings')}>
          <Settings aria-hidden /> {t('Settings')}
        </MenuItem>
        <MenuSeparator />
        <MenuItem onSelect={() => void signOut()}>
          <LogOut aria-hidden /> {t('Log out')}
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

export function Layout() {
  const user = useCurrentUser();
  const location = useLocation();
  const isAdmin = user.role === 'ADMIN';
  const inAdmin = location.pathname.startsWith('/admin');
  const width = inAdmin ? 'max-w-[1480px]' : 'max-w-[1200px]';

  const tabClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      'relative z-10 flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] text-fg-muted',
      isActive && 'font-medium text-accent',
    );
  const tabLinks = (
    <>
      <NavLink to="/" end className={tabClass}>
        <CalendarDays className="size-5" strokeWidth={1.75} aria-hidden />
        {t('Resources')}
      </NavLink>
      <NavLink to="/bookings" className={tabClass}>
        <List className="size-5" strokeWidth={1.75} aria-hidden />
        {t('My bookings')}
      </NavLink>
      {isAdmin && (
        <NavLink to="/admin/resources" className={tabClass}>
          <Settings2 className="size-5" strokeWidth={1.75} aria-hidden />
          {t('Admin')}
        </NavLink>
      )}
    </>
  );

  const mainLinks = (
    <>
      <NavItem to="/" end icon={CalendarDays}>
        {t('Resources')}
      </NavItem>
      <NavItem to="/bookings" icon={List}>
        {t('My bookings')}
      </NavItem>
      {isAdmin && (
        <NavItem to="/admin/resources" icon={Settings2}>
          {t('Admin')}
        </NavItem>
      )}
    </>
  );

  return (
    <>
      <div className="flex min-h-screen flex-col">
        <header className={cn('glass sticky top-2 z-30 mx-auto mt-2 w-[calc(100%-2rem)] rounded-xl', width)}>
          <div className="flex h-12 items-center gap-4 px-3">
            <Link to="/" className="font-semibold tracking-tight">
              <Logo />
            </Link>
            <Sliding as="nav" aria-label={t('Main')} className="hidden items-center gap-1 sm:flex">
              {mainLinks}
            </Sliding>
            <div className="ml-auto flex items-center gap-1">
              <span
                className="inline-flex items-center gap-1.5 rounded-full border border-line px-2 py-1 text-xs text-fg-muted"
                title={zoneName(user.timezone)}
              >
                <Globe className="size-3.5" strokeWidth={1.75} aria-hidden />
                <span className="md:hidden">{zoneName(user.timezone).split('/').pop()}</span>
                <span className="hidden md:inline">{zoneName(user.timezone)}</span>
              </span>
              <LanguageToggle />
              <ThemeToggle />
              <AccountMenu />
            </div>
          </div>
        </header>
        <div className={cn('mx-auto flex w-[calc(100%-2rem)] flex-1 gap-8 pt-6 pb-28 sm:pb-8', width)}>
          {inAdmin && (
            <Sliding
              as="nav"
              aria-label={t('Admin')}
              className="hidden w-44 shrink-0 flex-col gap-1 md:flex"
              indicatorClassName="rounded-full"
            >
              <NavItem to="/admin/resources" icon={Settings2}>
                {t('Resources')}
              </NavItem>
              <NavItem to="/admin/bookings" icon={List}>
                {t('Bookings')}
              </NavItem>
              <NavItem to="/admin/report" icon={BarChart3}>
                {t('Utilization')}
              </NavItem>
              <NavItem to="/admin/audit" icon={ScrollText}>
                {t('Audit')}
              </NavItem>
            </Sliding>
          )}
          <main className="flex min-w-0 flex-1 flex-col gap-5">
            <Outlet />
          </main>
        </div>
        <Sliding
          as="nav"
          aria-label={t('Main')}
          indicatorClassName="rounded-2xl"
          className="glass fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex justify-around rounded-2xl p-1 sm:hidden"
        >
          {tabLinks}
        </Sliding>
      </div>
    </>
  );
}
