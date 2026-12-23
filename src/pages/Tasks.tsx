import { useMemo, useState, type FormEvent } from 'react'
import { Bell, BellRing, Check, ListChecks, Plus, Trash2 } from 'lucide-react'
import { useStore } from '../store/AppStore'
import { useToast } from '../components/Toast'
import { EmptyState, PageHeader, Segmented, Sheet, Toggle } from '../components/ui'
import { parseWhen } from '../lib/parseWhen'
import { cx, formatDue, fromLocalInput, toLocalInput } from '../lib/utils'
import type { Priority, Task } from '../types'

type Filter = 'open' | 'done' | 'all'

const PRIORITY_COLOR: Record<Priority, string> = { high: 'bg-danger', medium: 'bg-warn', low: 'bg-ok' }

interface Draft {
  id: string
  title: string
  notes: string
  priority: Priority
  due: string
  remind: boolean
}

export default function Tasks() {
  const { tasks, addTask, updateTask, toggleTask, deleteTask, restoreTask, clearCompleted, settings } = useStore()
  const { toast } = useToast()
  const [filter, setFilter] = useState<Filter>('open')
  const [text, setText] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)

  const parsed = useMemo(() => (text.trim() ? parseWhen(text) : null), [text])

  const visible = useMemo(() => {
    const list = tasks.filter((t) => (filter === 'all' ? true : filter === 'done' ? t.done : !t.done))
    return list.sort(
      (a, b) =>
        Number(a.done) - Number(b.done) ||
        (a.dueAt ?? Infinity) - (b.dueAt ?? Infinity) ||
        b.createdAt - a.createdAt,
    )
  }, [tasks, filter])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!parsed?.text) return
    addTask({ title: parsed.text, dueAt: parsed.date?.getTime(), remind: !!parsed.date })
    setText('')
    if (parsed.date && settings.notifications && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => undefined)
    }
  }

  const remove = (t: Task) => {
    const removed = deleteTask(t.id)
    setDraft(null)
    if (removed) toast({ title: 'Task deleted', action: { label: 'Undo', onClick: () => restoreTask(removed) } })
  }

  const openTask = (t: Task) =>
    setDraft({ id: t.id, title: t.title, notes: t.notes, priority: t.priority, due: toLocalInput(t.dueAt), remind: t.remind })

  const saveDraft = () => {
    if (!draft || !draft.title.trim()) return
    const dueAt = fromLocalInput(draft.due)
    updateTask(draft.id, { title: draft.title.trim(), notes: draft.notes, priority: draft.priority, dueAt, remind: draft.remind && !!dueAt })
    setDraft(null)
  }

  const doneCount = tasks.filter((t) => t.done).length

  return (
    <div className="flex h-full flex-col">
      <PageHeader
        title="Tasks"
        subtitle={`${tasks.filter((t) => !t.done).length} open · ${doneCount} done`}
        actions={
          doneCount > 0 && (
            <button className="btn-ghost h-9 text-[13px]" onClick={() => { clearCompleted(); toast({ title: 'Completed tasks cleared' }) }}>
              Clear done
            </button>
          )
        }
      />
      <div className="scroll-area flex-1 px-4 pb-6 pt-3 lg:px-8">
        <div className="mx-auto max-w-2xl">
          <form onSubmit={submit} className="surface rounded-2xl p-2">
            <div className="flex gap-2">
              <input
                id="task-input"
                className="field border-0 bg-transparent"
                placeholder="Add a task… e.g. “Call mom tomorrow at 6pm”"
                aria-label="New task"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <button className="btn-primary size-11 shrink-0 px-0" aria-label="Add task" disabled={!parsed?.text}>
                <Plus className="size-5" />
              </button>
            </div>
            {parsed?.date && parsed.text && (
              <p className="flex animate-fade-in items-center gap-1.5 px-3.5 pb-2 pt-1 text-xs text-accent">
                <BellRing className="size-3.5" /> Reminder: {formatDue(parsed.date.getTime())}
              </p>
            )}
          </form>

          <div className="mt-4">
            <Segmented
              label="Filter tasks"
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'open', label: 'Open' },
                { value: 'done', label: 'Done' },
                { value: 'all', label: 'All' },
              ]}
            />
          </div>

          {visible.length === 0 ? (
            <EmptyState
              icon={<ListChecks className="size-7" />}
              title={filter === 'done' ? 'Nothing completed yet' : 'All clear'}
              description="Add a task above, or tell XM in chat: “remind me to … at 5pm”."
            />
          ) : (
            <ul className="mt-4 space-y-2">
              {visible.map((t) => {
                const overdue = !t.done && !!t.dueAt && t.dueAt < Date.now()
                return (
                  <li key={t.id} className="surface-soft flex animate-fade-up items-center gap-1 rounded-2xl pr-1">
                    <button
                      role="checkbox"
                      aria-checked={t.done}
                      aria-label={`Mark "${t.title}" ${t.done ? 'not done' : 'done'}`}
                      onClick={() => toggleTask(t.id)}
                      className="grid size-12 shrink-0 place-items-center"
                    >
                      <span
                        className={cx(
                          'grid size-6 place-items-center rounded-full border-2 transition-all duration-200',
                          t.done ? 'border-accent bg-accent text-accent-fg' : 'border-ink-500',
                        )}
                      >
                        {t.done && <Check className="size-3.5 animate-pop" strokeWidth={3} />}
                      </span>
                    </button>
                    <button onClick={() => openTask(t)} className="min-w-0 flex-1 py-3 text-left">
                      <p className={cx('truncate text-[15px]', t.done && 'text-faint line-through')}>{t.title}</p>
                      <p className="mt-0.5 flex items-center gap-2 text-xs text-faint">
                        <span className={cx('size-1.5 rounded-full', PRIORITY_COLOR[t.priority])} />
                        {t.dueAt ? (
                          <span className={cx('flex items-center gap-1', overdue && 'text-danger')}>
                            {t.remind && <Bell className="size-3" />}
                            {overdue ? 'Overdue · ' : ''}
                            {formatDue(t.dueAt)}
                          </span>
                        ) : (
                          <span className="capitalize">{t.priority} priority</span>
                        )}
                      </p>
                    </button>
                    <button className="icon-btn hover:text-danger" aria-label={`Delete ${t.title}`} onClick={() => remove(t)}>
                      <Trash2 className="size-4" />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>

      <Sheet
        open={!!draft}
        onClose={() => setDraft(null)}
        title="Edit task"
        footer={
          <div className="flex gap-2">
            <button className="btn-soft flex-1" onClick={() => setDraft(null)}>Cancel</button>
            <button className="btn-primary flex-1" disabled={!draft?.title.trim()} onClick={saveDraft}>Save</button>
          </div>
        }
      >
        {draft && (
          <div className="space-y-4 pt-1">
            <input className="field" aria-label="Task title" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
            <textarea className="field min-h-24" placeholder="Notes" aria-label="Task notes" value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
            <div>
              <span className="label">Priority</span>
              <Segmented
                label="Priority"
                value={draft.priority}
                onChange={(priority) => setDraft({ ...draft, priority })}
                options={[
                  { value: 'low', label: 'Low' },
                  { value: 'medium', label: 'Medium' },
                  { value: 'high', label: 'High' },
                ]}
              />
            </div>
            <div>
              <label className="label" htmlFor="task-due">Due</label>
              <input id="task-due" type="datetime-local" className="field" value={draft.due} onChange={(e) => setDraft({ ...draft, due: e.target.value })} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm">Remind me</span>
              <Toggle label="Remind me" checked={draft.remind} onChange={(remind) => setDraft({ ...draft, remind })} disabled={!draft.due} />
            </div>
          </div>
        )}
      </Sheet>
    </div>
  )
}
