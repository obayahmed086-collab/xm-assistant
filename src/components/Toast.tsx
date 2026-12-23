import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react'
import { cx, uid } from '../lib/utils'

type ToastKind = 'success' | 'error' | 'info' | 'warning'

interface ToastAction {
  label: string
  onClick: () => void
}

interface Toast {
  id: string
  kind: ToastKind
  title: string
  description?: string
  action?: ToastAction
  duration: number
}

type ToastInput = Omit<Toast, 'id' | 'duration' | 'kind'> & { kind?: ToastKind; duration?: number }

interface ToastApi {
  toast: (t: ToastInput) => string
  dismiss: (id: string) => void
}

const ToastContext = createContext<ToastApi | null>(null)

const ICONS = {
  success: CheckCircle2,
  error: XCircle,
  info: Info,
  warning: AlertTriangle,
}

const COLORS: Record<ToastKind, string> = {
  success: 'text-ok',
  error: 'text-danger',
  info: 'text-accent',
  warning: 'text-warn',
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const timers = useRef(new Map<string, number>())

  const dismiss = useCallback((id: string) => {
    setToasts((t) => t.filter((x) => x.id !== id))
    const timer = timers.current.get(id)
    if (timer) window.clearTimeout(timer)
    timers.current.delete(id)
  }, [])

  const toast = useCallback(
    (input: ToastInput) => {
      const id = uid()
      const t: Toast = { kind: 'info', duration: input.action ? 6000 : 3800, ...input, id }
      setToasts((prev) => [...prev.slice(-3), t])
      timers.current.set(id, window.setTimeout(() => dismiss(id), t.duration))
      return id
    },
    [dismiss],
  )

  useEffect(() => {
    const map = timers.current
    return () => map.forEach((t) => window.clearTimeout(t))
  }, [])

  const api = useMemo(() => ({ toast, dismiss }), [toast, dismiss])

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-0 z-[100] flex flex-col items-center gap-2 px-3 pt-[calc(env(safe-area-inset-top)+12px)] lg:items-end lg:pr-6"
      >
        {toasts.map((t) => {
          const Icon = ICONS[t.kind]
          return (
            <div
              key={t.id}
              role={t.kind === 'error' ? 'alert' : 'status'}
              className="glass surface pointer-events-auto flex w-full max-w-sm animate-sheet-up items-start gap-3 rounded-2xl p-3.5"
            >
              <Icon className={cx('mt-0.5 size-5 shrink-0', COLORS[t.kind])} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-fg">{t.title}</p>
                {t.description && <p className="mt-0.5 text-[13px] leading-snug text-muted">{t.description}</p>}
              </div>
              {t.action && (
                <button
                  className="rounded-lg px-2.5 py-1 text-sm font-semibold text-accent hover:bg-accent/10"
                  onClick={() => {
                    t.action?.onClick()
                    dismiss(t.id)
                  }}
                >
                  {t.action.label}
                </button>
              )}
              <button aria-label="Dismiss" className="-m-1 rounded-lg p-1 text-faint hover:text-fg" onClick={() => dismiss(t.id)}>
                <X className="size-4" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast(): ToastApi {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>')
  return ctx
}
