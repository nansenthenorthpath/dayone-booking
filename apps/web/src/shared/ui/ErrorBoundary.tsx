import { Component, type ReactNode } from 'react';
import { Button, linkButton } from './Button';

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="grid min-h-screen place-items-center">
        <section role="alert" className="flex max-w-md flex-col items-start gap-3 px-4">
          <h1 className="text-xl font-semibold">The page stopped working</h1>
          <p className="text-fg-muted">Reload to try again. Your bookings are safe on the server.</p>
          <div className="flex gap-2">
            <Button variant="primary" onClick={() => window.location.reload()}>
              Reload
            </Button>
            <a className={linkButton()} href="/">
              Back to resources
            </a>
          </div>
        </section>
      </main>
    );
  }
}
