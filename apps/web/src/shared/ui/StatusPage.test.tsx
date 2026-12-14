import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ForbiddenPage, NotFoundPage } from './StatusPage';

describe('status pages', () => {
  it('explain a missing page, show the path and offer a way back', () => {
    render(
      <MemoryRouter initialEntries={['/nope']}>
        <NotFoundPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
    expect(screen.getByText('/nope')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to resources' })).toHaveAttribute('href', '/');
    expect(document.title).toBe('Page not found · Resource Booking');
  });

  it('tell a non-admin that the page is for admins', () => {
    render(
      <MemoryRouter>
        <ForbiddenPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Admins only' })).toBeInTheDocument();
  });
});
