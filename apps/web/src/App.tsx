import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { toApiError } from './api/errors';
import { AuthProvider } from './auth/AuthContext';
import { RequireAuth } from './auth/guards';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { ToastProvider } from './components/Toast';
import { LoginPage } from './features/auth/LoginPage';
import { MyBookingsPage } from './features/bookings/MyBookingsPage';
import { ResourcePage } from './features/resources/ResourcePage';
import { ResourcesPage } from './features/resources/ResourcesPage';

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
                <Route element={<RequireAuth />}>
                  <Route element={<Layout />}>
                    <Route index element={<ResourcesPage />} />
                    <Route path="resources/:id" element={<ResourcePage />} />
                    <Route path="bookings" element={<MyBookingsPage />} />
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
