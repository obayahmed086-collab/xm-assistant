export const uid = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

export const cx = (...parts: Array<string | false | null | undefined>): string => parts.filter(Boolean).join(' ')

const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR

export function startOfDay(d = new Date()): number {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x.getTime()
}

export function isToday(ts: number): boolean {
  const s = startOfDay()
  return ts >= s && ts < s + DAY
}

export function isTomorrow(ts: number): boolean {
  const s = startOfDay() + DAY
  return ts >= s && ts < s + DAY
}

export function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

export function formatDue(ts: number): string {
  if (isToday(ts)) return `Today, ${formatTime(ts)}`
  if (isTomorrow(ts)) return `Tomorrow, ${formatTime(ts)}`
  const d = new Date(ts)
  const sameYear = d.getFullYear() === new Date().getFullYear()
  return d.toLocaleString([], {
    weekday: Math.abs(ts - Date.now()) < 6 * DAY ? 'short' : undefined,
    month: 'short',
    day: 'numeric',
    year: sameYear ? undefined : 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function timeAgo(ts: number): string {
  const diff = Date.now() - ts
  if (diff < 45_000) return 'just now'
  if (diff < HOUR) return `${Math.round(diff / MIN)}m ago`
  if (diff < DAY) return `${Math.round(diff / HOUR)}h ago`
  if (diff < 7 * DAY) return `${Math.round(diff / DAY)}d ago`
  return new Date(ts).toLocaleDateString([], { month: 'short', day: 'numeric' })
}

/** Value for <input type="datetime-local"> in local time. */
export function toLocalInput(ts?: number): string {
  if (!ts) return ''
  const d = new Date(ts)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function fromLocalInput(v: string): number | undefined {
  if (!v) return undefined
  const t = new Date(v).getTime()
  return Number.isNaN(t) ? undefined : t
}

export function greeting(d = new Date()): string {
  const h = d.getHours()
  if (h < 5) return 'Working late'
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message
  if (typeof err === 'string') return err
  return 'Something went wrong'
}

export function vibrate(pattern: number | number[] = 12): void {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* unsupported */
  }
}

/** Strip common markdown so text-to-speech sounds natural. */
export function stripMarkdown(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, ' code block omitted. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(\*|_)(.*?)\1/g, '$2')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/\n{2,}/g, '. ')
    .trim()
}
