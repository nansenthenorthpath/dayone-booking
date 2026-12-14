import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TOAST_MS, ToastProvider, useToast } from './Toast';

function Trigger({ message, kind }: { message: string; kind: 'error' | 'success' }) {
  const toast = useToast();
  return <button onClick={() => toast.show(message, kind)}>{`show ${kind}`}</button>;
}

const renderToasts = () =>
  render(
    <ToastProvider>
      <Trigger message="Слот щойно зайняли" kind="error" />
      <Trigger message="Booking created" kind="success" />
    </ToastProvider>,
  );

describe('Toast', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('announces each message once, errors assertively and notices politely', () => {
    renderToasts();
    fireEvent.click(screen.getByText('show error'));
    fireEvent.click(screen.getByText('show success'));

    expect(screen.getByRole('alert')).toHaveTextContent('Слот щойно зайняли');
    expect(screen.getByRole('status')).toHaveTextContent('Booking created');
    expect(screen.getAllByText('Слот щойно зайняли')).toHaveLength(1);
  });

  it('dismisses on demand and after the timeout, but not while hovered', () => {
    renderToasts();
    fireEvent.click(screen.getByText('show error'));
    fireEvent.click(screen.getByText('show success'));

    fireEvent.mouseEnter(screen.getByText('Booking created'));
    act(() => vi.advanceTimersByTime(TOAST_MS + 1));
    expect(screen.queryByText('Слот щойно зайняли')).not.toBeInTheDocument();
    expect(screen.getByText('Booking created')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }));
    expect(screen.queryByText('Booking created')).not.toBeInTheDocument();
  });
});
