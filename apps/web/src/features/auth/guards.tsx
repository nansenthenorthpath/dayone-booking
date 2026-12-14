import type { Role } from '@task-manager/shared';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Skeleton } from '../../shared/ui/Skeleton';
import { ForbiddenPage } from '../../shared/ui/StatusPage';
import { useAuth } from './AuthContext';

export function RequireAuth() {
  const { state } = useAuth();
  const location = useLocation();

  if (state.status === 'loading') {
    return (
      <div className="page" aria-busy="true" aria-label="Restoring your session">
        <Skeleton width={220} height={28} />
        <Skeleton height={120} />
      </div>
    );
  }
  if (state.status === 'anonymous') {
    const redirect = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${redirect}`} replace />;
  }
  return <Outlet />;
}

export function RequireRole({ role }: { role: Role }) {
  const { state } = useAuth();
  if (state.status !== 'authenticated') return null;
  if (state.user.role !== role) return <ForbiddenPage />;
  return <Outlet />;
}
