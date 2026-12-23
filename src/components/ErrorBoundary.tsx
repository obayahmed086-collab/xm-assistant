import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle, RotateCcw } from 'lucide-react'

interface State {
  error: Error | null
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('XM Assistant crashed:', error, info.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="relative z-10 grid min-h-dvh place-items-center p-6">
        <div className="surface w-full max-w-sm rounded-3xl p-6 text-center">
          <div className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-danger/10 text-danger">
            <AlertTriangle className="size-7" />
          </div>
          <h1 className="text-lg font-semibold">Something went wrong</h1>
          <p className="mt-2 text-sm text-muted">Your data is safe on this device. Reload to continue.</p>
          <pre className="mt-4 max-h-28 overflow-auto rounded-xl bg-ink-950 p-3 text-left font-mono text-[11px] text-faint">
            {this.state.error.message}
          </pre>
          <button className="btn-primary mt-5 w-full" onClick={() => window.location.reload()}>
            <RotateCcw className="size-4" /> Reload
          </button>
        </div>
      </div>
    )
  }
}
