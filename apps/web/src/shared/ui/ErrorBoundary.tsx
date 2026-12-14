import { Component, type ReactNode } from 'react';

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
      <main className="auth-layout">
        <section role="alert" className="status-page">
          <h1>The page stopped working</h1>
          <p className="muted">Reload to try again. Your bookings are safe on the server.</p>
          <div className="form-actions">
            <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
              Reload
            </button>
            <a className="btn btn-secondary" href="/">
              Back to resources
            </a>
          </div>
        </section>
      </main>
    );
  }
}
