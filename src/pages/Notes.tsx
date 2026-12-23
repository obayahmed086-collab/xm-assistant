import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { NotebookPen, Pin, Plus, Search, Trash2 } from 'lucide-react'
import { useStore } from '../store/AppStore'
import { useToast } from '../components/Toast'
import { EmptyState, PageHeader, Sheet } from '../components/ui'
import { NOTE_COLORS } from '../lib/constants'
import { cx, timeAgo } from '../lib/utils'
import type { Note, NoteColor } from '../types'

interface Draft {
  id?: string
  title: string
  content: string
  tags: string
  color: NoteColor
  pinned: boolean
}

const blank: Draft = { title: '', content: '', tags: '', color: 'slate', pinned: false }

export default function Notes() {
  const { notes, addNote, updateNote, deleteNote, restoreNote } = useStore()
  const { toast } = useToast()
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)

  const openNote = (n: Note) =>
    setDraft({ id: n.id, title: n.title, content: n.content, tags: n.tags.join(', '), color: n.color, pinned: n.pinned })

  useEffect(() => {
    const open = params.get('open')
    if (!open) return
    const n = notes.find((x) => x.id === open)
    if (n) openNote(n)
    setParams({}, { replace: true })
  }, [params, notes, setParams])

  const allTags = useMemo(() => [...new Set(notes.flatMap((n) => n.tags))].sort(), [notes])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return notes
      .filter((n) => (!tag || n.tags.includes(tag)) && (!q || `${n.title} ${n.content} ${n.tags.join(' ')}`.toLowerCase().includes(q)))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt)
  }, [notes, query, tag])

  const save = () => {
    if (!draft) return
    if (!draft.title.trim() && !draft.content.trim()) {
      setDraft(null)
      return
    }
    const tags = [...new Set(draft.tags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean))]
    const data = { title: draft.title.trim(), content: draft.content, tags, color: draft.color, pinned: draft.pinned }
    if (draft.id) updateNote(draft.id, data)
    else addNote(data)
    toast({ kind: 'success', title: draft.id ? 'Note updated' : 'Note created' })
    setDraft(null)
  }

  const remove = (id: string) => {
    const removed = deleteNote(id)
    setDraft(null)
    if (removed) toast({ title: 'Note deleted', action: { label: 'Undo', onClick: () => restoreNote(removed) } })
  }

  return (
    <div className="flex h-full flex-col">
      <PageHeader
        title="Notes"
        subtitle={`${notes.length} note${notes.length === 1 ? '' : 's'}`}
        actions={
          <button id="new-note-button" className="btn-primary h-10" onClick={() => setDraft(blank)}>
            <Plus className="size-4" /> New
          </button>
        }
      />
      <div className="scroll-area flex-1 px-4 pb-6 pt-3 lg:px-8">
        <div className="mx-auto max-w-5xl">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" />
            <input
              type="search"
              className="field pl-10"
              placeholder="Search notes"
              aria-label="Search notes"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          {allTags.length > 0 && (
            <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
              <button className={tag === null ? 'chip-on' : 'chip-off'} onClick={() => setTag(null)}>
                All
              </button>
              {allTags.map((t) => (
                <button key={t} className={tag === t ? 'chip-on' : 'chip-off'} onClick={() => setTag(tag === t ? null : t)}>
                  #{t}
                </button>
              ))}
            </div>
          )}

          {visible.length === 0 ? (
            <EmptyState
              icon={<NotebookPen className="size-7" />}
              title={query || tag ? 'No matching notes' : 'No notes yet'}
              description={query || tag ? 'Try a different search or tag.' : 'Capture ideas, lists and reminders. You can also say “note: …” in chat.'}
              action={!query && !tag && <button className="btn-primary" onClick={() => setDraft(blank)}>Create a note</button>}
            />
          ) : (
            <ul className="mt-4 columns-1 gap-3 sm:columns-2 lg:columns-3 [&>li]:mb-3">
              {visible.map((n, i) => (
                <li key={n.id} className="break-inside-avoid animate-fade-up" style={{ animationDelay: `${Math.min(i, 8) * 30}ms` }}>
                  <button
                    onClick={() => openNote(n)}
                    className="surface w-full rounded-2xl p-4 text-left transition-transform hover:-translate-y-0.5 active:scale-[0.99]"
                    style={{ backgroundImage: `linear-gradient(${NOTE_COLORS[n.color].tint}, ${NOTE_COLORS[n.color].tint})` }}
                  >
                    <div className="flex items-start gap-2">
                      <h3 className="flex-1 break-words text-[15px] font-semibold">{n.title || 'Untitled'}</h3>
                      {n.pinned && <Pin className="mt-1 size-3.5 shrink-0 text-accent" />}
                    </div>
                    {n.content && <p className="mt-1.5 line-clamp-6 whitespace-pre-wrap break-words text-sm leading-relaxed text-muted">{n.content}</p>}
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-faint">
                      <span className="size-2 rounded-full" style={{ background: NOTE_COLORS[n.color].dot }} />
                      {n.tags.map((t) => (
                        <span key={t}>#{t}</span>
                      ))}
                      <span className="ml-auto">{timeAgo(n.updatedAt)}</span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <Sheet
        open={!!draft}
        onClose={save}
        title={draft?.id ? 'Edit note' : 'New note'}
        size="lg"
        footer={
          draft && (
            <div className="flex gap-2">
              {draft.id && (
                <button className="btn-danger" aria-label="Delete note" onClick={() => remove(draft.id!)}>
                  <Trash2 className="size-4" />
                </button>
              )}
              <button className="btn-soft" onClick={() => setDraft({ ...draft, pinned: !draft.pinned })}>
                <Pin className={cx('size-4', draft.pinned && 'fill-current text-accent')} /> {draft.pinned ? 'Pinned' : 'Pin'}
              </button>
              <button className="btn-primary flex-1" onClick={save}>
                Save
              </button>
            </div>
          )
        }
      >
        {draft && (
          <div className="space-y-4 pt-1">
            <input
              className="field h-12 text-base font-semibold"
              placeholder="Title"
              aria-label="Note title"
              value={draft.title}
              maxLength={120}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            />
            <textarea
              className="field min-h-48"
              placeholder="Write something…"
              aria-label="Note content"
              value={draft.content}
              onChange={(e) => setDraft({ ...draft, content: e.target.value })}
            />
            <div>
              <label className="label" htmlFor="note-tags">Tags (comma separated)</label>
              <input id="note-tags" className="field" placeholder="work, ideas" value={draft.tags} onChange={(e) => setDraft({ ...draft, tags: e.target.value })} />
            </div>
            <div>
              <span className="label">Color</span>
              <div className="flex gap-3">
                {(Object.keys(NOTE_COLORS) as NoteColor[]).map((c) => (
                  <button
                    key={c}
                    aria-label={NOTE_COLORS[c].label}
                    aria-pressed={draft.color === c}
                    onClick={() => setDraft({ ...draft, color: c })}
                    className={cx('size-8 rounded-full transition-transform active:scale-90', draft.color === c && 'ring-2 ring-white/70 ring-offset-2 ring-offset-ink-850')}
                    style={{ background: NOTE_COLORS[c].dot }}
                  />
                ))}
              </div>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  )
}
