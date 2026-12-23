import { lazy, Suspense, useEffect } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ToastProvider } from './components/Toast'
import { StoreProvider, useStore } from './store/AppStore'
import { Layout } from './components/Layout'
import { ErrorBoundary } from './components/ErrorBoundary'
import { Orb, Spinner } from './components/ui'
import { useReminderEngine } from './hooks/useReminderEngine'
import { ACCENTS } from './lib/constants'

const Dashboard = lazy(() => import('./pages/Dashboard'))
const Chat = lazy(() => import('./pages/Chat'))
const Notes = lazy(() => import('./pages/Notes'))
const Tasks = lazy(() => import('./pages/Tasks'))
const SettingsPage = lazy(() => import('./pages/Settings'))

function Splash({ message = 'Loading your workspace…' }: { message?: string }) {
  return (
    <div className="relative z-10 grid h-dvh place-items-center">
      <div className="flex flex-col items-center gap-5 animate-fade-in">
        <Orb size={64} active />
        <p className="flex items-center gap-2 text-sm text-muted">
          <Spinner /> {message}
        </p>
      </div>
    </div>
  )
}

function PageFallback() {
  return (
    <div className="grid h-full place-items-center">
      <Spinner className="size-6 text-accent" />
    </div>
  )
}

function ThemeSync() {
  const { settings } = useStore()
  useEffect(() => {
    const a = ACCENTS[settings.accent] ?? ACCENTS.cyan
    const root = document.documentElement
    root.style.setProperty('--accent', a.color)
    root.style.setProperty('--accent-fg', a.fg)
    root.classList.toggle('reduce-motion', settings.reduceMotion)
  }, [settings.accent, settings.reduceMotion])
  return null
}

function Shell() {
  const { ready, loadError } = useStore()
  useReminderEngine()

  if (!ready) return <Splash />
  if (loadError) {
    return (
      <div className="relative z-10 grid h-dvh place-items-center p-6 text-center">
        <div className="surface max-w-sm rounded-3xl p-6">
          <h1 className="text-lg font-semibold">Storage unavailable</h1>
          <p className="mt-2 text-sm text-muted">{loadError}</p>
          <button className="btn-primary mt-5 w-full" onClick={() => window.location.reload()}>
            Try again
          </button>
        </div>
      </div>
    )
  }

  return (
    <>
      <ThemeSync />
      <Layout>
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/chat/:id?" element={<Chat />} />
            <Route path="/notes" element={<Notes />} />
            <Route path="/tasks" element={<Tasks />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </Layout>
    </>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <HashRouter>
        <ToastProvider>
          <StoreProvider>
            <Shell />
          </StoreProvider>
        </ToastProvider>
      </HashRouter>
    </ErrorBoundary>
  )
}
