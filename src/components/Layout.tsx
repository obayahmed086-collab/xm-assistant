import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { Home, MessageSquare, NotebookPen, ListChecks, Settings2, Wifi, WifiOff } from 'lucide-react'
import { useStore } from '../store/AppStore'
import { providerLabel, providerReady } from '../services/ai'
import { cx, isToday } from '../lib/utils'
import { Orb } from './ui'

const NAV = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/chat', label: 'Chat', icon: MessageSquare },
  { to: '/notes', label: 'Notes', icon: NotebookPen },
  { to: '/tasks', label: 'Tasks', icon: ListChecks },
  { to: '/settings', label: 'Settings', icon: Settings2 },
]

/** Hide the bottom nav while the Android soft keyboard is open. */
function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const baseline = { h: window.innerHeight }
    const onResize = () => {
      if (!document.activeElement || !/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) {
        baseline.h = Math.max(baseline.h, vv.height)
        setOpen(false)
        return
      }
      setOpen(vv.height < baseline.h * 0.78)
    }
    vv.addEventListener('resize', onResize)
    document.addEventListener('focusout', onResize)
    return () => {
      vv.removeEventListener('resize', onResize)
      document.removeEventListener('focusout', onResize)
    }
  }, [])
  return open
}

function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine)
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  return online
}

export function Layout({ children }: { children: ReactNode }) {
  const { tasks, settings } = useStore()
  const location = useLocation()
  const keyboardOpen = useKeyboardOpen()
  const online = useOnline()
  const dueToday = tasks.filter((t) => !t.done && t.dueAt && (isToday(t.dueAt) || t.dueAt < Date.now())).length
  const ready = providerReady(settings)

  return (
    <div className="relative z-10 flex h-dvh overflow-hidden">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-white/5 bg-ink-900/60 p-4 lg:flex">
        <div className="mb-8 flex items-center gap-3 px-2 pt-2">
          <Orb size={34} />
          <div>
            <p className="font-display text-[15px] font-semibold tracking-tight">XM Assistant</p>
            <p className="text-xs text-faint">Personal AI</p>
          </div>
        </div>
        <nav className="flex flex-col gap-1" aria-label="Main">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cx(
                  'group flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-all duration-200',
                  isActive ? 'bg-white/[0.07] text-fg' : 'text-muted hover:bg-white/[0.04] hover:text-fg',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className={cx('size-[18px] transition-colors', isActive && 'text-accent')} />
                  <span className="flex-1">{label}</span>
                  {to === '/tasks' && dueToday > 0 && (
                    <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-semibold text-accent">{dueToday}</span>
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="surface-soft mt-auto flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs">
          {online ? <Wifi className="size-4 text-ok" /> : <WifiOff className="size-4 text-warn" />}
          <div className="min-w-0">
            <p className="truncate text-fg">{providerLabel(settings)}</p>
            <p className={cx('truncate', ready ? 'text-faint' : 'text-warn')}>{ready ? (online ? 'Connected' : 'Offline') : 'API key needed'}</p>
          </div>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {!online && (
          <div className="safe-top bg-warn/10 px-4 py-1.5 text-center text-xs font-medium text-warn lg:hidden">
            You're offline — notes, tasks and the offline assistant still work.
          </div>
        )}
        <main key={location.pathname.split('/')[1]} className="relative min-h-0 flex-1 animate-fade-in">
          {children}
        </main>

        {/* Mobile bottom navigation */}
        {!keyboardOpen && (
          <nav aria-label="Main" className="glass safe-bottom relative z-30 border-t border-white/5 lg:hidden">
            <ul className="mx-auto flex max-w-md items-stretch justify-around px-2">
              {NAV.map(({ to, label, icon: Icon, end }) => (
                <li key={to} className="flex-1">
                  <NavLink
                    to={to}
                    end={end}
                    className={({ isActive }) =>
                      cx(
                        'relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors',
                        isActive ? 'text-fg' : 'text-faint',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span
                          className={cx(
                            'grid h-8 w-14 place-items-center rounded-full transition-all duration-300 ease-out-soft',
                            isActive ? 'bg-accent/15 text-accent' : '',
                          )}
                        >
                          <Icon className="size-5" />
                        </span>
                        {label}
                        {to === '/tasks' && dueToday > 0 && (
                          <span className="absolute right-[calc(50%-22px)] top-2.5 grid size-4 place-items-center rounded-full bg-accent text-[9px] font-bold text-accent-fg">
                            {dueToday > 9 ? '9+' : dueToday}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    </div>
  )
}
