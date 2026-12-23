import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Activity, ActivityType, AppData, Conversation, Message, Note, Settings, Task } from '../types'
import { kvClear, kvGet, kvSet } from '../lib/db'
import { DEFAULT_SETTINGS } from '../lib/constants'
import { errorMessage, uid } from '../lib/utils'
import { useToast } from '../components/Toast'

type Collections = Pick<AppData, 'conversations' | 'notes' | 'tasks' | 'activity'>
type Key = keyof Collections | 'settings'

const KEYS: Key[] = ['conversations', 'notes', 'tasks', 'activity', 'settings']
const MAX_ACTIVITY = 80

export type NewNote = Partial<Omit<Note, 'id' | 'createdAt' | 'updatedAt'>>
export type NewTask = Partial<Omit<Task, 'id' | 'createdAt'>> & { title: string }

interface StoreValue {
  ready: boolean
  loadError: string | null
  conversations: Conversation[]
  notes: Note[]
  tasks: Task[]
  activity: Activity[]
  settings: Settings

  // conversations
  createConversation: (firstMessage?: Message) => string
  deleteConversation: (id: string) => Conversation | undefined
  restoreConversation: (c: Conversation) => void
  renameConversation: (id: string, title: string) => void
  togglePinConversation: (id: string) => void
  appendMessage: (convId: string, msg: Message) => void
  updateMessage: (convId: string, msgId: string, patch: Partial<Message>) => void
  removeMessage: (convId: string, msgId: string) => void
  clearConversations: () => void

  // notes
  addNote: (n: NewNote) => Note
  updateNote: (id: string, patch: Partial<Note>) => void
  deleteNote: (id: string) => Note | undefined
  restoreNote: (n: Note) => void

  // tasks
  addTask: (t: NewTask) => Task
  updateTask: (id: string, patch: Partial<Task>) => void
  toggleTask: (id: string) => void
  deleteTask: (id: string) => Task | undefined
  restoreTask: (t: Task) => void
  clearCompleted: () => void

  // misc
  logActivity: (type: ActivityType, label: string, detail?: string, href?: string) => void
  updateSettings: (patch: Partial<Settings>) => void
  exportData: () => AppData
  importData: (data: unknown) => void
  resetAll: () => Promise<void>
}

const StoreContext = createContext<StoreValue | null>(null)

function seedData(): Collections {
  const now = Date.now()
  const welcome: Note = {
    id: uid(),
    title: 'Welcome to XM',
    content:
      'A few things you can try:\n\n• Ask XM anything in Chat — tap the mic to speak.\n• Say "remind me to call mom at 6pm" to create a reminder.\n• Say "note: buy oat milk" to save a quick note.\n• Connect Gemini or any OpenAI-compatible model in Settings → AI.\n\nEverything is stored privately on this device.',
    tags: ['tips'],
    color: 'cyan',
    pinned: true,
    createdAt: now,
    updatedAt: now,
  }
  const inAnHour = new Date(now + 60 * 60_000)
  inAnHour.setSeconds(0, 0)
  const tasks: Task[] = [
    {
      id: uid(),
      title: 'Explore XM Assistant',
      notes: 'Open each tab and try voice input.',
      done: false,
      priority: 'medium',
      dueAt: inAnHour.getTime(),
      remind: true,
      createdAt: now,
    },
  ]
  return {
    conversations: [],
    notes: [welcome],
    tasks,
    activity: [{ id: uid(), type: 'system', label: 'XM Assistant is ready', detail: 'Your workspace was created', at: now }],
  }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast()
  const [ready, setReady] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [notes, setNotes] = useState<Note[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [activity, setActivity] = useState<Activity[]>([])
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)

  // ── Hydrate ───────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const [c, n, t, a, s] = await Promise.all([
          kvGet<Conversation[]>('conversations'),
          kvGet<Note[]>('notes'),
          kvGet<Task[]>('tasks'),
          kvGet<Activity[]>('activity'),
          kvGet<Partial<Settings>>('settings'),
        ])
        if (cancelled) return
        const firstRun = c === undefined && n === undefined && t === undefined
        const seed = firstRun ? seedData() : null
        // Any message left "pending" from a previous session was interrupted.
        setConversations(
          (c ?? []).map((conv) => ({
            ...conv,
            messages: conv.messages.map((m) =>
              m.pending ? { ...m, pending: false, stopped: !m.error && !!m.content, error: m.content ? m.error : 'Interrupted' } : m,
            ),
          })),
        )
        setNotes(n ?? seed?.notes ?? [])
        setTasks(t ?? seed?.tasks ?? [])
        setActivity(a ?? seed?.activity ?? [])
        setSettings({ ...DEFAULT_SETTINGS, ...(s ?? {}) })
      } catch (err) {
        if (!cancelled) setLoadError(errorMessage(err))
      } finally {
        if (!cancelled) setReady(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  // ── Persist (debounced per collection) ─────────────────────
  const timers = useRef<Partial<Record<Key, number>>>({})
  const saveErrorShown = useRef(false)
  const persist = useCallback(
    (key: Key, value: unknown) => {
      window.clearTimeout(timers.current[key])
      timers.current[key] = window.setTimeout(() => {
        kvSet(key, value).catch((err) => {
          if (saveErrorShown.current) return
          saveErrorShown.current = true
          toast({ kind: 'error', title: 'Could not save your data', description: errorMessage(err) })
          window.setTimeout(() => (saveErrorShown.current = false), 15_000)
        })
      }, 350)
    },
    [toast],
  )

  useEffect(() => void (ready && persist('conversations', conversations)), [ready, conversations, persist])
  useEffect(() => void (ready && persist('notes', notes)), [ready, notes, persist])
  useEffect(() => void (ready && persist('tasks', tasks)), [ready, tasks, persist])
  useEffect(() => void (ready && persist('activity', activity)), [ready, activity, persist])
  useEffect(() => void (ready && persist('settings', settings)), [ready, settings, persist])

  // ── Activity ───────────────────────────────────────────────
  const logActivity = useCallback((type: ActivityType, label: string, detail?: string, href?: string) => {
    setActivity((a) => [{ id: uid(), type, label, detail, href, at: Date.now() }, ...a].slice(0, MAX_ACTIVITY))
  }, [])

  // ── Conversations ──────────────────────────────────────────
  const createConversation = useCallback(
    (firstMessage?: Message) => {
      const now = Date.now()
      const title = firstMessage ? firstMessage.content.replace(/\s+/g, ' ').slice(0, 48) : 'New conversation'
      const conv: Conversation = { id: uid(), title, messages: firstMessage ? [firstMessage] : [], createdAt: now, updatedAt: now }
      setConversations((c) => [conv, ...c])
      logActivity('chat', 'Started a conversation', title, `/chat/${conv.id}`)
      return conv.id
    },
    [logActivity],
  )

  const mapConv = useCallback((id: string, fn: (c: Conversation) => Conversation) => {
    setConversations((list) => list.map((c) => (c.id === id ? fn(c) : c)))
  }, [])

  const appendMessage = useCallback(
    (convId: string, msg: Message) =>
      mapConv(convId, (c) => ({
        ...c,
        // Auto-title an untitled conversation from its first user message
        title: c.messages.length === 0 && msg.role === 'user' ? msg.content.replace(/\s+/g, ' ').slice(0, 48) : c.title,
        messages: [...c.messages, msg],
        updatedAt: Date.now(),
      })),
    [mapConv],
  )

  const updateMessage = useCallback(
    (convId: string, msgId: string, patch: Partial<Message>) =>
      mapConv(convId, (c) => ({ ...c, messages: c.messages.map((m) => (m.id === msgId ? { ...m, ...patch } : m)), updatedAt: Date.now() })),
    [mapConv],
  )

  const removeMessage = useCallback(
    (convId: string, msgId: string) => mapConv(convId, (c) => ({ ...c, messages: c.messages.filter((m) => m.id !== msgId) })),
    [mapConv],
  )

  const deleteConversation = useCallback(
    (id: string) => {
      const found = conversations.find((c) => c.id === id)
      setConversations((list) => list.filter((c) => c.id !== id))
      return found
    },
    [conversations],
  )

  const restoreConversation = useCallback((conv: Conversation) => {
    setConversations((list) => (list.some((c) => c.id === conv.id) ? list : [conv, ...list]))
  }, [])

  const renameConversation = useCallback(
    (id: string, title: string) => mapConv(id, (c) => ({ ...c, title: title.trim() || c.title })),
    [mapConv],
  )

  const togglePinConversation = useCallback((id: string) => mapConv(id, (c) => ({ ...c, pinned: !c.pinned })), [mapConv])

  const clearConversations = useCallback(() => {
    setConversations([])
    logActivity('system', 'Cleared chat history')
  }, [logActivity])

  // ── Notes ──────────────────────────────────────────────────
  const addNote = useCallback(
    (n: NewNote) => {
      const now = Date.now()
      const note: Note = {
        id: uid(),
        title: n.title?.trim() ?? '',
        content: n.content ?? '',
        tags: n.tags ?? [],
        color: n.color ?? 'slate',
        pinned: n.pinned ?? false,
        createdAt: now,
        updatedAt: now,
      }
      setNotes((list) => [note, ...list])
      logActivity('note', 'Created a note', note.title || note.content.slice(0, 60) || 'Untitled', `/notes?open=${note.id}`)
      return note
    },
    [logActivity],
  )

  const updateNote = useCallback(
    (id: string, patch: Partial<Note>) => {
      setNotes((list) => list.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: Date.now() } : n)))
    },
    [],
  )

  const deleteNote = useCallback(
    (id: string) => {
      const found = notes.find((n) => n.id === id)
      setNotes((list) => list.filter((n) => n.id !== id))
      if (found) logActivity('note', 'Deleted a note', found.title || 'Untitled')
      return found
    },
    [notes, logActivity],
  )

  const restoreNote = useCallback((note: Note) => {
    setNotes((list) => (list.some((n) => n.id === note.id) ? list : [note, ...list]))
  }, [])

  // ── Tasks ──────────────────────────────────────────────────
  const addTask = useCallback(
    (t: NewTask) => {
      const task: Task = {
        id: uid(),
        title: t.title.trim(),
        notes: t.notes ?? '',
        done: false,
        priority: t.priority ?? 'medium',
        dueAt: t.dueAt,
        remind: t.remind ?? !!t.dueAt,
        createdAt: Date.now(),
      }
      setTasks((list) => [task, ...list])
      logActivity(task.remind ? 'reminder' : 'task', task.remind ? 'Set a reminder' : 'Added a task', task.title, '/tasks')
      return task
    },
    [logActivity],
  )

  const updateTask = useCallback((id: string, patch: Partial<Task>) => {
    setTasks((list) =>
      list.map((t) => {
        if (t.id !== id) return t
        const next = { ...t, ...patch }
        // Re-arm the reminder when the due date changes
        if (patch.dueAt !== undefined && patch.dueAt !== t.dueAt) next.reminded = false
        return next
      }),
    )
  }, [])

  const toggleTask = useCallback(
    (id: string) => {
      const t = tasks.find((x) => x.id === id)
      if (!t) return
      const done = !t.done
      setTasks((list) => list.map((x) => (x.id === id ? { ...x, done, completedAt: done ? Date.now() : undefined } : x)))
      if (done) logActivity('task', 'Completed a task', t.title, '/tasks')
    },
    [tasks, logActivity],
  )

  const deleteTask = useCallback(
    (id: string) => {
      const found = tasks.find((t) => t.id === id)
      setTasks((list) => list.filter((t) => t.id !== id))
      return found
    },
    [tasks],
  )

  const restoreTask = useCallback((task: Task) => {
    setTasks((list) => (list.some((t) => t.id === task.id) ? list : [task, ...list]))
  }, [])

  const clearCompleted = useCallback(() => setTasks((list) => list.filter((t) => !t.done)), [])

  // ── Settings & data ────────────────────────────────────────
  const updateSettings = useCallback((patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch })), [])

  const exportData = useCallback(
    (): AppData => ({ version: 1, conversations, notes, tasks, activity, settings: { ...settings, geminiKey: '', openaiKey: '' } }),
    [conversations, notes, tasks, activity, settings],
  )

  const importData = useCallback(
    (data: unknown) => {
      if (!isRecord(data) || data.version !== 1) throw new Error('This file is not an XM Assistant backup.')
      const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : [])
      setConversations(arr<Conversation>(data.conversations))
      setNotes(arr<Note>(data.notes))
      setTasks(arr<Task>(data.tasks))
      setActivity(arr<Activity>(data.activity))
      if (isRecord(data.settings)) {
        // Keep existing API keys; backups never contain them.
        setSettings((s) => ({ ...DEFAULT_SETTINGS, ...(data.settings as Partial<Settings>), geminiKey: s.geminiKey, openaiKey: s.openaiKey }))
      }
      logActivity('system', 'Imported a backup')
    },
    [logActivity],
  )

  const resetAll = useCallback(async () => {
    Object.values(timers.current).forEach((t) => window.clearTimeout(t))
    await kvClear()
    const seed = seedData()
    setConversations(seed.conversations)
    setNotes(seed.notes)
    setTasks(seed.tasks)
    setActivity(seed.activity)
    setSettings(DEFAULT_SETTINGS)
  }, [])

  const value = useMemo<StoreValue>(
    () => ({
      ready,
      loadError,
      conversations,
      notes,
      tasks,
      activity,
      settings,
      createConversation,
      deleteConversation,
      restoreConversation,
      renameConversation,
      togglePinConversation,
      appendMessage,
      updateMessage,
      removeMessage,
      clearConversations,
      addNote,
      updateNote,
      deleteNote,
      restoreNote,
      addTask,
      updateTask,
      toggleTask,
      deleteTask,
      restoreTask,
      clearCompleted,
      logActivity,
      updateSettings,
      exportData,
      importData,
      resetAll,
    }),
    [
      ready, loadError, conversations, notes, tasks, activity, settings,
      createConversation, deleteConversation, restoreConversation, renameConversation, togglePinConversation,
      appendMessage, updateMessage, removeMessage, clearConversations,
      addNote, updateNote, deleteNote, restoreNote,
      addTask, updateTask, toggleTask, deleteTask, restoreTask, clearCompleted,
      logActivity, updateSettings, exportData, importData, resetAll,
    ],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useStore(): StoreValue {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside <StoreProvider>')
  return ctx
}

// Re-exported for convenience in keys listing (used by settings/debug)
export const STORAGE_KEYS = KEYS
