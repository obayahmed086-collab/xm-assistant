import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowUp, Bell, ListChecks, MessageSquare, NotebookPen, Settings2, Sparkles } from 'lucide-react'
import { useStore } from '../store/AppStore'
import { Orb } from '../components/ui'
import { cx, formatDue, greeting, isToday, timeAgo } from '../lib/utils'
import type { ActivityType } from '../types'

const ICONS: Record<ActivityType, typeof Bell> = {
  chat: MessageSquare,
  note: NotebookPen,
  task: ListChecks,
  reminder: Bell,
  system: Sparkles,
}

export default function Dashboard() {
  const { settings, conversations, notes, tasks, activity } = useStore()
  const navigate = useNavigate()
  const [prompt, setPrompt] = useState('')

  const open = tasks.filter((t) => !t.done)
  const dueToday = open.filter((t) => t.dueAt && isToday(t.dueAt)).length
  const overdue = open.filter((t) => t.dueAt && t.dueAt < Date.now() && !isToday(t.dueAt)).length
  const upcoming = open
    .filter((t) => t.dueAt)
    .sort((a, b) => a.dueAt! - b.dueAt!)
    .slice(0, 4)

  const ask = (e: FormEvent) => {
    e.preventDefault()
    if (!prompt.trim()) return
    navigate('/chat', { state: { prompt: prompt.trim() } })
  }

  const stats = [
    { label: 'Open tasks', value: open.length, to: '/tasks', icon: ListChecks },
    { label: 'Due today', value: dueToday + overdue, to: '/tasks', icon: Bell },
    { label: 'Notes', value: notes.length, to: '/notes', icon: NotebookPen },
    { label: 'Chats', value: conversations.length, to: '/chat', icon: MessageSquare },
  ]

  return (
    <div className="scroll-area h-full">
      <div className="safe-top mx-auto max-w-4xl px-4 pb-8 pt-6 lg:px-8 lg:pt-10">
        <header className="flex animate-fade-up items-center gap-4">
          <Orb size={48} active />
          <div className="min-w-0 flex-1">
            <p className="eyebrow">{new Date().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}</p>
            <h1 className="truncate text-2xl font-semibold lg:text-3xl">
              {greeting()}
              {settings.userName ? `, ${settings.userName}` : ''}
            </h1>
          </div>
          <Link to="/settings" className="icon-btn lg:hidden" aria-label="Settings">
            <Settings2 className="size-5" />
          </Link>
        </header>

        <form onSubmit={ask} className="surface mt-6 flex animate-fade-up items-center gap-2 rounded-full p-1.5 pl-5 [animation-delay:60ms]">
          <input
            id="quick-ask"
            className="min-w-0 flex-1 bg-transparent text-[15px] text-fg outline-none placeholder:text-faint"
            placeholder="Ask XM anything…"
            aria-label="Ask XM"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
          <button className="grid size-10 place-items-center rounded-full bg-accent text-accent-fg transition-all active:scale-90 disabled:opacity-35" disabled={!prompt.trim()} aria-label="Ask">
            <ArrowUp className="size-5" strokeWidth={2.5} />
          </button>
        </form>

        <section className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Overview">
          {stats.map((s, i) => (
            <Link
              key={s.label}
              to={s.to}
              style={{ animationDelay: `${120 + i * 50}ms` }}
              className="surface animate-fade-up rounded-2xl p-4 transition-transform active:scale-[0.97]"
            >
              <s.icon className="size-5 text-accent" />
              <p className="mt-3 font-display text-3xl font-semibold">{s.value}</p>
              <p className="text-xs text-muted">{s.label}</p>
            </Link>
          ))}
        </section>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <section aria-labelledby="upcoming-h" className="animate-fade-up [animation-delay:300ms]">
            <h2 id="upcoming-h" className="eyebrow mb-3">Upcoming</h2>
            {upcoming.length === 0 ? (
              <p className="surface-soft rounded-2xl p-5 text-sm text-muted">
                Nothing scheduled. Try “remind me to stretch in 30 minutes” in <Link className="text-accent" to="/chat">Chat</Link>.
              </p>
            ) : (
              <ul className="space-y-2">
                {upcoming.map((t) => (
                  <li key={t.id}>
                    <Link to="/tasks" className="surface-soft flex items-center gap-3 rounded-2xl px-4 py-3 hover:bg-white/[0.06]">
                      <span className={cx('size-2 rounded-full', t.dueAt! < Date.now() ? 'bg-danger' : 'bg-accent')} />
                      <span className="min-w-0 flex-1 truncate text-sm">{t.title}</span>
                      <span className={cx('shrink-0 text-xs', t.dueAt! < Date.now() ? 'text-danger' : 'text-faint')}>{formatDue(t.dueAt!)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="activity-h" className="animate-fade-up [animation-delay:360ms]">
            <h2 id="activity-h" className="eyebrow mb-3">Recent activity</h2>
            {activity.length === 0 ? (
              <p className="surface-soft rounded-2xl p-5 text-sm text-muted">Your activity will show up here.</p>
            ) : (
              <ul className="surface divide-y divide-white/5 rounded-2xl">
                {activity.slice(0, 8).map((a) => {
                  const Icon = ICONS[a.type]
                  const body = (
                    <>
                      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/[0.05] text-accent">
                        <Icon className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm">{a.label}</span>
                        {a.detail && <span className="block truncate text-xs text-faint">{a.detail}</span>}
                      </span>
                      <span className="shrink-0 text-[11px] text-faint">{timeAgo(a.at)}</span>
                    </>
                  )
                  return (
                    <li key={a.id}>
                      {a.href ? (
                        <Link to={a.href} className="flex items-center gap-3 px-3.5 py-3 hover:bg-white/[0.03]">{body}</Link>
                      ) : (
                        <div className="flex items-center gap-3 px-3.5 py-3">{body}</div>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
