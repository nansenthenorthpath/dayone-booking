import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

export function Layout() {
  const { state, signOut } = useAuth();
  const user = state.status === 'authenticated' ? state.user : null;

  return (
    <>
      <header className="topbar">
        <nav>
          <NavLink to="/" end>
            Resources
          </NavLink>
          <NavLink to="/bookings">My bookings</NavLink>
          {user?.role === 'ADMIN' && (
            <>
              <NavLink to="/admin/resources">Manage resources</NavLink>
              <NavLink to="/admin/bookings">All bookings</NavLink>
              <NavLink to="/admin/report">Report</NavLink>
            </>
          )}
        </nav>
        <div>
          <span className="muted">
            {user?.email} · {user?.timezone}
          </span>{' '}
          <button onClick={() => void signOut()}>Sign out</button>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
    </>
  );
}
