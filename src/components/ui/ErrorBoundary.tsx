import { Component, type ReactNode } from 'react';

/** Last resort for a crash, or for a page chunk that disappeared after a new deploy. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    console.error(error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <div>
          <h1 className="text-2xl font-bold">Something broke on this page</h1>
          <p className="muted mt-1 text-sm">Reloading usually fixes it, especially right after an update.</p>
        </div>
        <button className="btn-primary" onClick={() => window.location.reload()}>Reload</button>
      </div>
    );
  }
}
