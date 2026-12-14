import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth, useCurrentUser } from '../features/auth';
import { cx } from '../shared/lib/cx';
import { Button } from '../shared/ui/Button';
import { MenuIcon } from '../shared/ui/icons';

const navClass = ({ isActive }: { isActive: boolean }) => cx('nav-link', isActive && 'active');

function NavLinks({ isAdmin }: { isAdmin: boolean }) {
  return (
    <>
      <NavLink to="/" end className={navClass}>
        Resources
      </NavLink>
      <NavLink to="/bookings" className={navClass}>
        My bookings
      </NavLink>
      {isAdmin && (
        <>
          <span className="nav-divider" aria-hidden="true" />
          <span className="nav-label">Admin</span>
          <NavLink to="/admin/resources" className={navClass}>
            Manage resources
          </NavLink>
          <NavLink to="/admin/bookings" className={navClass}>
            All bookings
          </NavLink>
          <NavLink to="/admin/report" className={navClass}>
            Report
          </NavLink>
        </>
      )}
    </>
  );
}

function AccountMenu() {
  const user = useCurrentUser();
  const { signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (event.target instanceof Node && !container.current?.contains(event.target)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="account" ref={container}>
      <Button variant="ghost" aria-expanded={open} aria-controls="account-menu" onClick={() => setOpen(!open)}>
        <span className="avatar" aria-hidden="true">
          {user.email.slice(0, 1).toUpperCase()}
        </span>
        <span className="account-email">{user.email}</span>
      </Button>
      {open && (
        <div id="account-menu" className="account-menu">
          <div>
            <p>{user.email}</p>
            <p className="subtle">
              {user.role === 'ADMIN' ? 'Administrator' : 'Member'} · times shown in {user.timezone}
            </p>
          </div>
          <Button variant="secondary" onClick={() => void signOut()}>
            Sign out
          </Button>
        </div>
      )}
    </div>
  );
}

export function Layout() {
  const user = useCurrentUser();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const isAdmin = user.role === 'ADMIN';

  useEffect(() => setMenuOpen(false), [location.pathname]);

  return (
    <div className="shell">
      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/" className="wordmark">
            <span className="wordmark-mark" aria-hidden="true">
              RB
            </span>
            Resource Booking
          </Link>
          <nav className="nav" aria-label="Main">
            <NavLinks isAdmin={isAdmin} />
          </nav>
          <Button
            variant="ghost"
            className="menu-toggle"
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <MenuIcon />
            <span className="visually-hidden">Menu</span>
          </Button>
          <AccountMenu />
        </div>
      </header>
      {menuOpen && (
        <nav id="mobile-nav" className="mobile-nav" aria-label="Main">
          <NavLinks isAdmin={isAdmin} />
        </nav>
      )}
      <main className="page">
        <Outlet />
      </main>
    </div>
  );
}
