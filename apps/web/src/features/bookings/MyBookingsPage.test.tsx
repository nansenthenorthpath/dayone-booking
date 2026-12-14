import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Booking, User } from '@task-manager/api-types';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { MemoryRouter } from 'react-router-dom';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../../shared/ui/Toast';
import { MyBookingsPage } from './MyBookingsPage';

const user: User = { id: 'u1', email: 'u@example.com', role: 'USER', timezone: 'UTC' };

vi.mock('../auth', () => ({ useCurrentUser: () => user }));

const booking: Booking = {
  id: 'b1',
  resourceId: 'res-1',
  resourceName: 'Room A',
  userId: user.id,
  userEmail: user.email,
  startAt: '2099-01-11T09:00:00.000Z',
  endAt: '2099-01-11T10:00:00.000Z',
  status: 'ACTIVE',
  title: 'Planning',
  createdAt: '2030-01-01T00:00:00.000Z',
};

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter>
          <MyBookingsPage />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe('MyBookingsPage', () => {
  it('shows skeletons while the first page loads', async () => {
    server.use(http.get('*/bookings/me', () => HttpResponse.json({ items: [booking], nextCursor: null })));
    renderPage();
    expect(screen.getByLabelText('Loading')).toHaveAttribute('aria-busy', 'true');
    expect(await screen.findByText('Planning')).toBeInTheDocument();
    expect(screen.queryByLabelText('Loading')).not.toBeInTheDocument();
  });

  it('cancels only after the user confirms in the dialog', async () => {
    const cancelled = vi.fn();
    server.use(
      http.get('*/bookings/me', () => HttpResponse.json({ items: [booking], nextCursor: null })),
      http.post('*/bookings/b1/cancel', () => {
        cancelled();
        return HttpResponse.json({ ...booking, status: 'CANCELLED' });
      }),
    );
    const actor = userEvent.setup();
    renderPage();

    await actor.click(await screen.findByRole('button', { name: /Actions for/ }));
    await actor.click(await screen.findByRole('menuitem', { name: /Cancel booking/ }));
    expect(screen.getByRole('heading', { name: 'Cancel this booking?' })).toBeInTheDocument();
    await actor.click(screen.getByRole('button', { name: 'Keep booking' }));
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Cancel this booking?' })).not.toBeInTheDocument());
    expect(cancelled).not.toHaveBeenCalled();

    await actor.click(screen.getByRole('button', { name: /Actions for/ }));
    await actor.click(await screen.findByRole('menuitem', { name: /Cancel booking/ }));
    await actor.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel booking' }));
    await waitFor(() => expect(cancelled).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('Booking cancelled')).toBeInTheDocument();
  });

  it('disables Cancel and says why when the booking starts within the cutoff', async () => {
    const soon = {
      ...booking,
      startAt: new Date(Date.now() + 5 * 60_000).toISOString(),
      endAt: new Date(Date.now() + 65 * 60_000).toISOString(),
    };
    server.use(http.get('*/bookings/me', () => HttpResponse.json({ items: [soon], nextCursor: null })));
    renderPage();
    const actor = userEvent.setup();
    await actor.click(await screen.findByRole('button', { name: /Actions for/ }));
    expect(await screen.findByRole('menuitem', { name: /Cancel booking/ })).toHaveAttribute('aria-disabled', 'true');
  });

  it('offers a way out when there is nothing booked', async () => {
    server.use(http.get('*/bookings/me', () => HttpResponse.json({ items: [], nextCursor: null })));
    renderPage();
    expect(await screen.findByText('No upcoming bookings')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse resources' })).toHaveAttribute('href', '/');
  });
});
