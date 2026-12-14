import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { RequireAuth, RequireRole, AuthProvider, LoginPage, RegisterPage } from '../features/auth';
import { MyBookingsPage } from '../features/bookings';
import { ResourcePage, ResourcesPage } from '../features/resources';
import { SettingsPage } from '../features/settings';
import { toApiError } from '../shared/api/errors';
import { ErrorBoundary } from '../shared/ui/ErrorBoundary';
import { SkeletonRows } from '../shared/ui/Skeleton';
import { NotFoundPage } from '../shared/ui/StatusPage';
import { ToastProvider } from '../shared/ui/Toast';
import { Layout } from './Layout';

const AdminResourcesPage = lazy(() => import('../features/admin').then((m) => ({ default: m.AdminResourcesPage })));
const AdminBookingsPage = lazy(() => import('../features/admin').then((m) => ({ default: m.AdminBookingsPage })));
const AdminReportPage = lazy(() => import('../features/admin').then((m) => ({ default: m.AdminReportPage })));

const AdminAuditPage = lazy(() => import('../features/admin').then((m) => ({ default: m.AdminAuditPage })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      refetchOnWindowFocus: false,
      retry: (count, error) => {
        const { status } = toApiError(error);
        return (status === null || status >= 500) && count < 2;
      },
    },
  },
});

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <BrowserRouter>
            <AuthProvider>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route element={<RequireAuth />}>
                  <Route element={<Layout />}>
                    <Route index element={<ResourcesPage />} />
                    <Route path="resources/:id" element={<ResourcePage />} />
                    <Route path="bookings" element={<MyBookingsPage />} />
                    <Route path="settings" element={<SettingsPage />} />
                    <Route path="admin" element={<RequireRole role="ADMIN" />}>
                      <Route index element={<Navigate to="resources" replace />} />
                      <Route
                        path="resources"
                        element={
                          <Suspense fallback={<SkeletonRows />}>
                            <AdminResourcesPage />
                          </Suspense>
                        }
                      />
                      <Route
                        path="bookings"
                        element={
                          <Suspense fallback={<SkeletonRows />}>
                            <AdminBookingsPage />
                          </Suspense>
                        }
                      />
                      <Route
                        path="audit"
                        element={
                          <Suspense fallback={<SkeletonRows />}>
                            <AdminAuditPage />
                          </Suspense>
                        }
                      />
                      <Route
                        path="report"
                        element={
                          <Suspense fallback={<SkeletonRows />}>
                            <AdminReportPage />
                          </Suspense>
                        }
                      />
                    </Route>
                    <Route path="*" element={<NotFoundPage />} />
                  </Route>
                </Route>
              </Routes>
            </AuthProvider>
          </BrowserRouter>
        </ToastProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
