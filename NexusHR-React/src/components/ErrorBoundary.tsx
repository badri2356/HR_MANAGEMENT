import { Component, type ReactNode } from 'react'

// Catches a crash while a page is drawing, so the user sees a message instead of a white screen.
// This must be a class: React has no hook for catching render errors.
// It doesn't catch failed API calls. Those are handled by each page ("Try again").
export class ErrorBoundary extends Component<{ children: ReactNode }, { crashed: boolean }> {
  state = { crashed: false }

  static getDerivedStateFromError() {
    return { crashed: true }
  }

  render() {
    if (!this.state.crashed) return this.props.children
    return (
      <section className="glass flex flex-col items-start gap-3 p-8" role="alert">
        <h1 className="m-0 text-2xl font-normal">Something went wrong on this page</h1>
        <p className="m-0 text-muted">Reload to try again, or open another page from the menu.</p>
        <button type="button" className="pill pill-acc" onClick={() => window.location.reload()}>Reload</button>
      </section>
    )
  }
}
