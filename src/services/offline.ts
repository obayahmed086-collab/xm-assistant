import type { Note, Settings, Task } from '../types'
import { formatDue, greeting, isToday, stripMarkdown } from '../lib/utils'

interface Ctx {
  tasks: Task[]
  notes: Note[]
}

/** Safely evaluate a basic arithmetic expression (no eval). */
function calc(expr: string): number | null {
  const tokens = expr.replace(/\s+/g, '').replace(/×|x/gi, '*').replace(/÷/g, '/').match(/\d*\.?\d+|[-+*/%^()]/g)
  if (!tokens || tokens.join('') !== expr.replace(/\s+/g, '').replace(/×|x/gi, '*').replace(/÷/g, '/')) return null
  let i = 0
  const peek = () => tokens[i]
  const next = () => tokens[i++]
  const primary = (): number => {
    const t = next()
    if (t === '(') {
      const v = add()
      if (next() !== ')') throw new Error('paren')
      return v
    }
    if (t === '-') return -primary()
    if (t === '+') return primary()
    const n = Number(t)
    if (Number.isNaN(n)) throw new Error('nan')
    return n
  }
  const pow = (): number => {
    const b = primary()
    if (peek() === '^') {
      next()
      return b ** pow()
    }
    return b
  }
  const mul = (): number => {
    let v = pow()
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const op = next()
      const r = pow()
      v = op === '*' ? v * r : op === '/' ? v / r : v % r
    }
    return v
  }
  const add = (): number => {
    let v = mul()
    while (peek() === '+' || peek() === '-') {
      const op = next()
      const r = mul()
      v = op === '+' ? v + r : v - r
    }
    return v
  }
  try {
    const v = add()
    return i === tokens.length && Number.isFinite(v) ? v : null
  } catch {
    return null
  }
}

const QUOTES = [
  '“The secret of getting ahead is getting started.” — Mark Twain',
  '“Simplicity is the ultimate sophistication.” — Leonardo da Vinci',
  '“Focus on being productive instead of busy.” — Tim Ferriss',
  '“Well begun is half done.” — Aristotle',
  '“Small deeds done are better than great deeds planned.” — Peter Marshall',
]

const JOKES = [
  'Why do programmers prefer dark mode? Because light attracts bugs. 🐛',
  'I told my computer I needed a break, and it said: “No problem — I’ll go to sleep.”',
  'There are 10 kinds of people: those who understand binary and those who don’t.',
]

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)]

export function offlineReply(input: string, ctx: Ctx, settings: Settings): string {
  const text = input.trim()
  const q = text.toLowerCase()
  const name = settings.userName.trim()

  if (/^(hi|hello|hey|yo|hola|good (morning|afternoon|evening))\b/.test(q)) {
    const open = ctx.tasks.filter((t) => !t.done).length
    return `${greeting()}${name ? `, ${name}` : ''}! 👋 I'm XM. ${
      open ? `You have **${open} open task${open === 1 ? '' : 's'}**.` : 'Your task list is clear.'
    } How can I help?`
  }

  if (/\b(help|what can you do|commands|features)\b/.test(q)) {
    return [
      "Here's what I can do right now:",
      '',
      '- **Reminders** — “remind me to stretch in 30 minutes”',
      '- **Tasks** — “add task finish report by friday at 5pm”',
      '- **Notes** — “note: gate code is 4512”',
      '- **Your day** — “what’s on today?” or “show my tasks”',
      '- **Search notes** — “find notes about travel”',
      '- **Quick math** — “what is 18% of 240” or “(12+8)*3”',
      '- **Date & time**, quotes and the odd joke',
      '',
      'For open-ended questions, connect **Gemini** or an **OpenAI-compatible** model in *Settings → AI*.',
    ].join('\n')
  }

  if (/\b(what('?s| is) the )?time\b/.test(q) && q.length < 40) {
    return `It's **${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}**.`
  }
  if (/\b(date|what day|today'?s date)\b/.test(q) && q.length < 40) {
    return `Today is **${new Date().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}**.`
  }

  const pct = q.match(/(\d+(?:\.\d+)?)\s*%\s*of\s*(\d+(?:\.\d+)?)/)
  if (pct) {
    const v = (Number(pct[1]) / 100) * Number(pct[2])
    return `${pct[1]}% of ${pct[2]} is **${+v.toFixed(4)}**.`
  }
  const mathExpr = q.replace(/^(what('?s| is)|calculate|compute|=)\s*/, '').replace(/[?=]+$/, '').trim()
  if (/^[\d\s.+\-*/x×÷%^()]+$/.test(mathExpr) && /\d/.test(mathExpr) && /[+\-*/x×÷%^]/.test(mathExpr)) {
    const v = calc(mathExpr)
    if (v !== null) return `${mathExpr} = **${+v.toFixed(8)}**`
  }

  if (/\b(today|my day|agenda|schedule|due)\b/.test(q)) {
    const today = ctx.tasks.filter((t) => !t.done && t.dueAt && isToday(t.dueAt)).sort((a, b) => a.dueAt! - b.dueAt!)
    const overdue = ctx.tasks.filter((t) => !t.done && t.dueAt && t.dueAt < Date.now() && !isToday(t.dueAt))
    if (!today.length && !overdue.length) return "Nothing is scheduled for today. Enjoy the free time — or tell me what you'd like to get done."
    const lines = []
    if (overdue.length) lines.push(`⚠️ **${overdue.length} overdue:**`, ...overdue.map((t) => `- ${t.title} — ${formatDue(t.dueAt!)}`), '')
    if (today.length) lines.push('**Today:**', ...today.map((t) => `- ${t.title} — ${formatDue(t.dueAt!)}`))
    return lines.join('\n')
  }

  if (/\b(tasks?|to-?dos?|reminders?)\b/.test(q) && /\b(show|list|what|my|open|pending)\b/.test(q)) {
    const open = ctx.tasks.filter((t) => !t.done)
    if (!open.length) return 'You have no open tasks. 🎉'
    return [
      `You have **${open.length} open task${open.length === 1 ? '' : 's'}**:`,
      ...open.slice(0, 10).map((t) => `- ${t.title}${t.dueAt ? ` — *${formatDue(t.dueAt)}*` : ''}${t.priority === 'high' ? ' 🔴' : ''}`),
      open.length > 10 ? `\n…and ${open.length - 10} more in Tasks.` : '',
    ].join('\n')
  }

  const find = q.match(/(?:find|search|look up|show)\s+(?:my\s+)?notes?\s+(?:about|for|on|with)?\s*(.+)/)
  if (find) {
    const term = find[1].replace(/[?.!]+$/, '').trim()
    const hits = ctx.notes.filter((n) => `${n.title} ${n.content} ${n.tags.join(' ')}`.toLowerCase().includes(term))
    if (!hits.length) return `I couldn't find any notes mentioning “${term}”.`
    return [
      `Found **${hits.length}** note${hits.length === 1 ? '' : 's'} about “${term}”:`,
      ...hits.slice(0, 6).map((n) => `- **${n.title || 'Untitled'}** — ${stripMarkdown(n.content).slice(0, 80)}`),
    ].join('\n')
  }

  if (/\b(quote|inspire|motivat)/.test(q)) return pick(QUOTES)
  if (/\bjoke\b/.test(q)) return pick(JOKES)
  if (/\b(thank|thanks|thx)\b/.test(q)) return `Anytime${name ? `, ${name}` : ''}! 🙌`
  if (/\b(who are you|your name)\b/.test(q)) return "I'm **XM**, your personal assistant. I keep your notes, tasks and reminders organised — and I get a lot smarter once you connect an AI model in Settings."

  return [
    "I'm running in **offline mode**, so I can only handle built-in commands right now.",
    '',
    'Try “remind me to…”, “note: …”, “what’s on today?” or type **help**.',
    '',
    'To ask me anything, open *Settings → AI* and connect **Gemini** or an **OpenAI-compatible** model.',
  ].join('\n')
}
