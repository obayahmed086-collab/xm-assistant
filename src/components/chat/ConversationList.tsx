import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { MessageSquare, Pencil, Pin, PinOff, Plus, Search, Trash2 } from 'lucide-react'
import type { Conversation } from '../../types'
import { useStore } from '../../store/AppStore'
import { useToast } from '../Toast'
import { Sheet } from '../ui'
import { cx, isToday, startOfDay, timeAgo } from '../../lib/utils'

interface Props {
  activeId?: string
  onNavigate?: () => void
  onNew: () => void
}

export function ConversationList({ activeId, onNavigate, onNew }: Props) {
  const { conversations, deleteConversation, restoreConversation, renameConversation, togglePinConversation } = useStore()
  const { toast } = useToast()
  const [query, setQuery] = useState('')
  const [renaming, setRenaming] = useState<Conversation | null>(null)
  const [renameValue, setRenameValue] = useState('')

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = [...conversations]
      .filter((c) => !q || c.title.toLowerCase().includes(q) || c.messages.some((m) => m.content.toLowerCase().includes(q)))
      .sort((a, b) => b.updatedAt - a.updatedAt)
    const weekAgo = startOfDay() - 6 * 86_400_000
    const sections: { label: string; items: Conversation[] }[] = [
      { label: 'Pinned', items: list.filter((c) => c.pinned) },
      { label: 'Today', items: list.filter((c) => !c.pinned && isToday(c.updatedAt)) },
      { label: 'Previous 7 days', items: list.filter((c) => !c.pinned && !isToday(c.updatedAt) && c.updatedAt >= weekAgo) },
      { label: 'Older', items: list.filter((c) => !c.pinned && c.updatedAt < weekAgo) },
    ]
    return sections.filter((s) => s.items.length)
  }, [conversations, query])

  const remove = (c: Conversation) => {
    const removed = deleteConversation(c.id)
    if (!removed) return
    if (c.id === activeId) onNew()
    toast({ kind: 'info', title: 'Conversation deleted', action: { label: 'Undo', onClick: () => restoreConversation(removed) } })
  }

  return (
    <div className="flex h-full flex-col">
      <div className="space-y-3 p-3">
        <button id="new-chat-button" className="btn-primary w-full" onClick={onNew}>
          <Plus className="size-4" /> New chat
        </button>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search chats"
            aria-label="Search conversations"
            className="field h-10 pl-9 text-sm"
          />
        </div>
      </div>

      <div className="scroll-area flex-1 px-2 pb-4">
        {groups.length === 0 ? (
          <div className="px-4 py-10 text-center text-sm text-faint">
            <MessageSquare className="mx-auto mb-3 size-6" />
            {query ? 'No chats match your search.' : 'Your conversations will appear here.'}
          </div>
        ) : (
          groups.map((g) => (
            <section key={g.label} className="mb-3">
              <h3 className="eyebrow px-3 pb-1.5 pt-2">{g.label}</h3>
              <ul className="space-y-0.5">
                {g.items.map((c) => {
                  const last = c.messages[c.messages.length - 1]
                  return (
                    <li key={c.id} className="group relative">
                      <Link
                        to={`/chat/${c.id}`}
                        onClick={onNavigate}
                        className={cx(
                          'block rounded-xl px-3 py-2.5 pr-24 transition-colors',
                          c.id === activeId ? 'bg-white/[0.07]' : 'hover:bg-white/[0.04]',
                        )}
                      >
                        <p className="truncate text-sm font-medium text-fg">{c.title}</p>
                        <p className="mt-0.5 truncate text-xs text-faint">
                          {timeAgo(c.updatedAt)}
                          {last ? ` · ${last.content.replace(/[#*_`>]/g, '').slice(0, 60)}` : ''}
                        </p>
                      </Link>
                      <div className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center opacity-100 transition-opacity lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100">
                        <button className="icon-btn size-8" aria-label={c.pinned ? 'Unpin' : 'Pin'} onClick={() => togglePinConversation(c.id)}>
                          {c.pinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
                        </button>
                        <button
                          className="icon-btn size-8"
                          aria-label="Rename"
                          onClick={() => {
                            setRenaming(c)
                            setRenameValue(c.title)
                          }}
                        >
                          <Pencil className="size-3.5" />
                        </button>
                        <button className="icon-btn size-8 hover:text-danger" aria-label="Delete" onClick={() => remove(c)}>
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))
        )}
      </div>

      <Sheet
        open={!!renaming}
        onClose={() => setRenaming(null)}
        title="Rename conversation"
        size="sm"
        footer={
          <div className="flex gap-2">
            <button className="btn-soft flex-1" onClick={() => setRenaming(null)}>
              Cancel
            </button>
            <button
              className="btn-primary flex-1"
              disabled={!renameValue.trim()}
              onClick={() => {
                if (renaming) renameConversation(renaming.id, renameValue)
                setRenaming(null)
              }}
            >
              Save
            </button>
          </div>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (renaming && renameValue.trim()) renameConversation(renaming.id, renameValue)
            setRenaming(null)
          }}
        >
          <input className="field" value={renameValue} maxLength={80} onChange={(e) => setRenameValue(e.target.value)} aria-label="Conversation title" />
        </form>
      </Sheet>
    </div>
  )
}
