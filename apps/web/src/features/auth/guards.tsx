import type { Role } from '@task-manager/shared';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loading } from '../../shared/ui/QueryBoundary';
import { useAuth } from './AuthContext';

export function RequireAuth() {
  const { state } = useAuth();
  const location = useLocation();

  if (state.status === 'loading') return <Loading />;
  if (state.status === 'anonymous') {
    const redirect = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${redirect}`} replace />;
  }
  return <Outlet />;
}

export function RequireRole({ role }: { role: Role }) {
  const { state } = useAuth();
  if (state.status !== 'authenticated') return null;
  if (state.user.role !== role) return <Navigate to="/" replace />;
  return <Outlet />;
}
