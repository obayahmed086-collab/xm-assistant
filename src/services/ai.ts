import type { Note, Settings, Task } from '../types'
import { formatDue, isToday, stripMarkdown } from '../lib/utils'
import { offlineReply } from './offline'

export interface ChatTurn {
  role: 'user' | 'assistant'
  content: string
}

export interface AssistantContext {
  tasks: Task[]
  notes: Note[]
}

export interface StreamOptions {
  messages: ChatTurn[]
  settings: Settings
  context: AssistantContext
  signal: AbortSignal
  onToken: (token: string) => void
}

export class AIError extends Error {
  readonly hint?: 'settings' | 'network' | 'rate'
  constructor(message: string, hint?: 'settings' | 'network' | 'rate') {
    super(message)
    this.name = 'AIError'
    this.hint = hint
  }
}

const MAX_HISTORY = 24

export function providerLabel(s: Settings): string {
  if (s.provider === 'gemini') return `Gemini · ${s.geminiModel}`
  if (s.provider === 'openai') return s.openaiModel
  return 'Offline assistant'
}

export function providerReady(s: Settings): boolean {
  if (s.provider === 'gemini') return !!s.geminiKey.trim()
  if (s.provider === 'openai') return !!s.openaiKey.trim() || !/api\.openai\.com/.test(s.openaiBaseUrl)
  return true
}

function buildSystemPrompt(s: Settings, ctx: AssistantContext): string {
  const parts = [s.systemPrompt.trim()]
  const now = new Date()
  parts.push(`Current date and time: ${now.toLocaleString([], { dateStyle: 'full', timeStyle: 'short' })}.`)
  if (s.userName.trim()) parts.push(`The user's name is ${s.userName.trim()}.`)
  if (s.includeContext) {
    const open = ctx.tasks.filter((t) => !t.done).slice(0, 15)
    if (open.length) {
      parts.push(
        'The user\'s open tasks:\n' +
          open.map((t) => `- ${t.title}${t.dueAt ? ` (due ${formatDue(t.dueAt)})` : ''}${t.priority === 'high' ? ' [high priority]' : ''}`).join('\n'),
      )
    }
    const recent = ctx.notes.slice(0, 6)
    if (recent.length) {
      parts.push(
        'Recent notes (titles and excerpts):\n' +
          recent.map((n) => `- ${n.title || 'Untitled'}: ${stripMarkdown(n.content).slice(0, 140)}`).join('\n'),
      )
    }
    parts.push(
      'The app can create items itself when the user writes "remind me to …", "add task …" or "note: …"; suggest these phrases when relevant.',
    )
  }
  return parts.join('\n\n')
}

/** Read a Server-Sent-Events stream and yield each `data:` payload. */
async function* readSSE(res: Response, signal: AbortSignal): AsyncGenerator<string> {
  if (!res.body) throw new AIError('The server returned an empty response.')
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    while (true) {
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError')
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      let idx: number
      while ((idx = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, idx).trim()
        buffer = buffer.slice(idx + 1)
        if (line.startsWith('data:')) yield line.slice(5).trim()
      }
    }
    const tail = buffer.trim()
    if (tail.startsWith('data:')) yield tail.slice(5).trim()
  } finally {
    reader.releaseLock()
  }
}

async function toAIError(res: Response, provider: string): Promise<AIError> {
  let detail = ''
  try {
    const body = await res.json()
    detail = body?.error?.message ?? body?.message ?? ''
  } catch {
    /* non-JSON */
  }
  if (res.status === 401 || res.status === 403)
    return new AIError(`${provider} rejected the API key. Check it in Settings → AI.`, 'settings')
  if (res.status === 404) return new AIError(`Model not found. ${detail || 'Check the model name in Settings → AI.'}`, 'settings')
  if (res.status === 429) return new AIError(`Rate limit reached. ${detail || 'Wait a moment and try again.'}`, 'rate')
  if (res.status === 400) return new AIError(detail || 'The request was rejected by the provider.', 'settings')
  return new AIError(detail || `${provider} error (${res.status}). Please try again.`)
}

async function safeFetch(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init)
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw err
    throw new AIError(
      navigator.onLine ? 'Could not reach the AI service. Check the endpoint URL or CORS settings.' : 'You appear to be offline.',
      'network',
    )
  }
}

async function streamGemini({ messages, settings, context, signal, onToken }: StreamOptions): Promise<void> {
  const model = settings.geminiModel.trim() || 'gemini-2.5-flash'
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`
  const res = await safeFetch(url, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': settings.geminiKey.trim() },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: buildSystemPrompt(settings, context) }] },
      contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
      generationConfig: { temperature: settings.temperature },
    }),
  })
  if (!res.ok) throw await toAIError(res, 'Gemini')
  let got = false
  for await (const data of readSSE(res, signal)) {
    try {
      const json = JSON.parse(data)
      const cand = json.candidates?.[0]
      const text: string = (cand?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? '').join('')
      if (text) {
        got = true
        onToken(text)
      }
      if (cand?.finishReason === 'SAFETY') throw new AIError('The response was blocked by safety filters.')
      if (json.promptFeedback?.blockReason) throw new AIError(`Prompt blocked: ${json.promptFeedback.blockReason}`)
    } catch (err) {
      if (err instanceof AIError) throw err
    }
  }
  if (!got) throw new AIError('Gemini returned no content. Try rephrasing.')
}

async function streamOpenAI({ messages, settings, context, signal, onToken }: StreamOptions): Promise<void> {
  const base = (settings.openaiBaseUrl.trim() || 'https://api.openai.com/v1').replace(/\/+$/, '')
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (settings.openaiKey.trim()) headers.Authorization = `Bearer ${settings.openaiKey.trim()}`
  const res = await safeFetch(`${base}/chat/completions`, {
    method: 'POST',
    signal,
    headers,
    body: JSON.stringify({
      model: settings.openaiModel.trim() || 'gpt-4o-mini',
      stream: true,
      temperature: settings.temperature,
      messages: [{ role: 'system', content: buildSystemPrompt(settings, context) }, ...messages],
    }),
  })
  if (!res.ok) throw await toAIError(res, 'The API')
  let got = false
  for await (const data of readSSE(res, signal)) {
    if (data === '[DONE]') break
    try {
      const json = JSON.parse(data)
      if (json.error) throw new AIError(json.error.message ?? 'Provider error')
      const text: string | undefined = json.choices?.[0]?.delta?.content
      if (text) {
        got = true
        onToken(text)
      }
    } catch (err) {
      if (err instanceof AIError) throw err
    }
  }
  if (!got) throw new AIError('The model returned no content.')
}

async function streamOffline({ messages, context, settings, signal, onToken }: StreamOptions): Promise<void> {
  const last = messages[messages.length - 1]?.content ?? ''
  const reply = offlineReply(last, context, settings)
  // Simulate natural streaming
  const tokens = reply.match(/\S+\s*|\s+/g) ?? [reply]
  await new Promise((r) => setTimeout(r, 350))
  for (const t of tokens) {
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError')
    onToken(t)
    await new Promise((r) => setTimeout(r, 14 + Math.random() * 26))
  }
}

export async function streamChat(opts: StreamOptions): Promise<void> {
  const messages = opts.messages.filter((m) => m.content.trim()).slice(-MAX_HISTORY)
  const o = { ...opts, messages }
  const s = opts.settings
  if (s.provider !== 'offline' && !providerReady(s)) {
    throw new AIError(`Add your ${s.provider === 'gemini' ? 'Gemini' : 'API'} key in Settings → AI to use this provider.`, 'settings')
  }
  if (s.provider === 'gemini') return streamGemini(o)
  if (s.provider === 'openai') return streamOpenAI(o)
  return streamOffline(o)
}

/** Sends a tiny prompt to verify the provider configuration. */
export async function testConnection(settings: Settings): Promise<string> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 20_000)
  let out = ''
  try {
    await streamChat({
      messages: [{ role: 'user', content: 'Reply with exactly: Connection OK' }],
      settings: { ...settings, includeContext: false, temperature: 0 },
      context: { tasks: [], notes: [] },
      signal: ctrl.signal,
      onToken: (t) => (out += t),
    })
    return out.trim()
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw new AIError('The request timed out.', 'network')
    throw err
  } finally {
    clearTimeout(timer)
  }
}

export function countDueToday(tasks: Task[]): number {
  return tasks.filter((t) => !t.done && t.dueAt && isToday(t.dueAt)).length
}
