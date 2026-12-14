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
      <div role="alert" className="error-box">
        <h2>Something went wrong</h2>
        <p>{this.state.error.message}</p>
        <button onClick={() => window.location.reload()}>Reload the page</button>
      </div>
    );
  }
}
