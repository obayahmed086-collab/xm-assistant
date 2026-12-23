import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/AppStore'
import { useToast } from '../components/Toast'
import { formatDue, vibrate } from '../lib/utils'

const CHECK_INTERVAL = 15_000

/** Fires due reminders as in-app toasts + system notifications + vibration. */
export function useReminderEngine(): void {
  const { tasks, settings, updateTask, logActivity, ready } = useStore()
  const { toast } = useToast()
  const navigate = useNavigate()
  const tasksRef = useRef(tasks)

  useEffect(() => {
    tasksRef.current = tasks
  }, [tasks])

  useEffect(() => {
    if (!ready) return
    const check = () => {
      const now = Date.now()
      const due = tasksRef.current.filter((t) => t.remind && !t.done && !t.reminded && t.dueAt && t.dueAt <= now)
      for (const t of due) {
        updateTask(t.id, { reminded: true })
        logActivity('reminder', 'Reminder', t.title, '/tasks')
        toast({
          kind: 'warning',
          title: `⏰ ${t.title}`,
          description: `Due ${formatDue(t.dueAt!)}`,
          duration: 10_000,
          action: { label: 'Open', onClick: () => navigate('/tasks') },
        })
        if (settings.haptics) vibrate([180, 80, 180])
        if (settings.notifications && 'Notification' in window && Notification.permission === 'granted') {
          try {
            const n = new Notification('XM Reminder', { body: t.title, icon: './favicon.svg', tag: t.id })
            n.onclick = () => {
              window.focus()
              navigate('/tasks')
            }
          } catch {
            // Android Chrome requires a service worker for notifications; the toast still shows.
            navigator.serviceWorker?.ready
              .then((reg) => reg.showNotification('XM Reminder', { body: t.title, icon: './favicon.svg', tag: t.id }))
              .catch(() => undefined)
          }
        }
      }
    }
    check()
    const id = window.setInterval(check, CHECK_INTERVAL)
    const onVisible = () => document.visibilityState === 'visible' && check()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [ready, settings.haptics, settings.notifications, updateTask, logActivity, toast, navigate])
}
