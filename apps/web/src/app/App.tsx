import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminBookingsPage, AdminReportPage, AdminResourcesPage } from '../features/admin';
import { RequireAuth, RequireRole, AuthProvider, LoginPage, RegisterPage } from '../features/auth';
import { MyBookingsPage } from '../features/bookings';
import { ResourcePage, ResourcesPage } from '../features/resources';
import { toApiError } from '../shared/api/errors';
import { ErrorBoundary } from '../shared/ui/ErrorBoundary';
import { ToastProvider } from '../shared/ui/Toast';
import { Layout } from './Layout';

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
                    <Route path="admin" element={<RequireRole role="ADMIN" />}>
                      <Route index element={<Navigate to="resources" replace />} />
                      <Route path="resources" element={<AdminResourcesPage />} />
                      <Route path="bookings" element={<AdminBookingsPage />} />
                      <Route path="report" element={<AdminReportPage />} />
                    </Route>
                  </Route>
                </Route>
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </AuthProvider>
          </BrowserRouter>
        </ToastProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
