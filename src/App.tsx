import { Component, type ErrorInfo, type ReactNode } from 'react'
import { BrixyOS } from './app/BrixyOS'

class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Fogdeck render failure', error, info)
  }

  render() {
    if (this.state.failed) {
      return (
        <main className="recovery-screen">
          <p className="eyebrow">FOGDECK / RECOVERY</p>
          <h1>The desktop hit a bad state.</h1>
          <p>Your virtual files are still stored in this browser.</p>
          <button type="button" onClick={() => globalThis.location.reload()}>Reload desktop</button>
        </main>
      )
    }
    return this.props.children
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrixyOS />
    </ErrorBoundary>
  )
}
