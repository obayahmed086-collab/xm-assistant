import { parseWhen } from '../lib/parseWhen'
import { formatDue } from '../lib/utils'
import type { NewNote, NewTask } from '../store/AppStore'
import type { Priority } from '../types'

export type Command =
  | { kind: 'task'; task: NewTask; reply: string }
  | { kind: 'note'; note: NewNote; reply: string }

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

function detectPriority(text: string): { priority: Priority; text: string } {
  const m = text.match(/\s*[(,-]?\s*(high|urgent|important|low)\s*priority\)?|\s*!(high|low)\b|\b(urgent(?:ly)?|asap)\b/i)
  if (!m) return { priority: 'medium', text }
  const word = (m[1] ?? m[2] ?? m[3]).toLowerCase()
  return { priority: word === 'low' ? 'low' : 'high', text: text.replace(m[0], '').trim() }
}

/**
 * Detect explicit "assistant actions" in a chat message.
 * These run locally regardless of the AI provider so they always work offline.
 */
export function parseCommand(input: string): Command | null {
  const text = input.trim()

  const remind = text.match(/^(?:please\s+)?(?:remind me(?:\s+to)?|set (?:a )?reminder(?:\s+to)?|reminder:)\s+(.+)$/i)
  if (remind) {
    const { date, text: rest } = parseWhen(remind[1])
    const { priority, text: title } = detectPriority(rest.replace(/^to\s+/i, ''))
    if (!title) return null
    const dueAt = date?.getTime()
    return {
      kind: 'task',
      task: { title: cap(title), dueAt, remind: !!dueAt, priority },
      reply: dueAt
        ? `⏰ Reminder set: **${cap(title)}** — ${formatDue(dueAt)}.\n\nI'll notify you when it's time.`
        : `✅ Added **${cap(title)}** to your tasks.\n\nI didn't catch a time — add one in *Tasks* and I'll remind you.`,
    }
  }

  const task = text.match(/^(?:please\s+)?(?:add|create|new)\s+(?:a\s+)?(?:task|to-?do)(?:\s+to)?[:\s]\s*(.+)$/i) ?? text.match(/^(?:task|todo):\s*(.+)$/i)
  if (task) {
    const { date, text: rest } = parseWhen(task[1])
    const { priority, text: title } = detectPriority(rest)
    if (!title) return null
    const dueAt = date?.getTime()
    return {
      kind: 'task',
      task: { title: cap(title), dueAt, remind: !!dueAt, priority },
      reply: `✅ Task added: **${cap(title)}**${dueAt ? ` — due ${formatDue(dueAt)}` : ''}${priority === 'high' ? ' (high priority)' : ''}.`,
    }
  }

  const note =
    text.match(/^(?:please\s+)?(?:take|make|save|create|add)\s+(?:a\s+)?note(?:\s+that)?[:\s]\s*([\s\S]+)$/i) ??
    text.match(/^(?:note|remember(?: that)?|jot down)[:\s]\s*([\s\S]+)$/i)
  if (note) {
    const body = note[1].trim()
    if (!body) return null
    const firstLine = body.split('\n')[0]
    const title = firstLine.length <= 60 ? cap(firstLine.replace(/[.!]+$/, '')) : cap(firstLine.slice(0, 57).trim()) + '…'
    return {
      kind: 'note',
      note: { title, content: body.includes('\n') || firstLine.length > 60 ? body : '', tags: ['from-chat'] },
      reply: `📝 Saved to notes: **${title}**`,
    }
  }

  return null
}
