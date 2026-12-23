import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/AppStore'
import { useToast } from '../components/Toast'
import { AIError, streamChat, type ChatTurn } from '../services/ai'
import { parseCommand } from '../services/commands'
import { errorMessage, uid, vibrate } from '../lib/utils'
import type { Message } from '../types'

interface UseChatOptions {
  /** Called with the complete assistant reply (for auto text-to-speech). */
  onReply?: (text: string, messageId: string) => void
}

export function useChat(conversationId: string | undefined, { onReply }: UseChatOptions = {}) {
  const store = useStore()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const onReplyRef = useRef(onReply)
  useEffect(() => {
    onReplyRef.current = onReply
  }, [onReply])

  const conversation = store.conversations.find((c) => c.id === conversationId)

  const genConvRef = useRef<string | null>(null)

  // Abort in-flight generation when switching to another conversation…
  useEffect(() => {
    if (abortRef.current && genConvRef.current !== conversationId) abortRef.current.abort()
  }, [conversationId])
  // …or when leaving the chat screen.
  useEffect(() => () => abortRef.current?.abort(), [])

  const generate = useCallback(
    async (convId: string, history: ChatTurn[], assistantId: string) => {
      const ctrl = new AbortController()
      abortRef.current = ctrl
      genConvRef.current = convId
      setBusy(true)
      let acc = ''
      let frame = 0
      const flush = () => {
        frame = 0
        store.updateMessage(convId, assistantId, { content: acc })
      }
      try {
        await streamChat({
          messages: history,
          settings: store.settings,
          context: { tasks: store.tasks, notes: store.notes },
          signal: ctrl.signal,
          onToken: (t) => {
            acc += t
            if (!frame) frame = requestAnimationFrame(flush)
          },
        })
        cancelAnimationFrame(frame)
        store.updateMessage(convId, assistantId, { content: acc, pending: false })
        onReplyRef.current?.(acc, assistantId)
      } catch (err) {
        cancelAnimationFrame(frame)
        if ((err as Error)?.name === 'AbortError') {
          store.updateMessage(convId, assistantId, { content: acc, pending: false, stopped: true })
        } else {
          const msg = errorMessage(err)
          store.updateMessage(convId, assistantId, { content: acc, pending: false, error: msg })
          if (settingsHint(err)) {
            toast({ kind: 'error', title: 'AI provider needs attention', description: msg, action: { label: 'Settings', onClick: () => navigate('/settings') } })
          }
        }
      } finally {
        if (abortRef.current === ctrl) abortRef.current = null
        setBusy(false)
      }
    },
    [store, toast, navigate],
  )

  const send = useCallback(
    async (raw: string) => {
      const text = raw.trim()
      if (!text || busy) return
      if (store.settings.haptics) vibrate(8)

      const userMsg: Message = { id: uid(), role: 'user', content: text, createdAt: Date.now() }
      let convId = conversation?.id
      const prior = conversation?.messages ?? []
      if (!convId) {
        convId = store.createConversation(userMsg)
        navigate(`/chat/${convId}`, { replace: true })
      } else {
        store.appendMessage(convId, userMsg)
      }

      // Local assistant actions (reminders, tasks, notes) work with any provider
      const cmd = parseCommand(text)
      if (cmd) {
        let reply = cmd.reply
        try {
          if (cmd.kind === 'task') store.addTask(cmd.task)
          else store.addNote(cmd.note)
          if (cmd.kind === 'task' && cmd.task.remind && 'Notification' in window && Notification.permission === 'default' && store.settings.notifications) {
            Notification.requestPermission().catch(() => undefined)
          }
        } catch (err) {
          reply = `Sorry, I couldn't save that: ${errorMessage(err)}`
        }
        const id = uid()
        store.appendMessage(convId, { id, role: 'assistant', content: reply, createdAt: Date.now(), action: cmd.kind })
        onReplyRef.current?.(reply, id)
        return
      }

      const assistantId = uid()
      store.appendMessage(convId, { id: assistantId, role: 'assistant', content: '', createdAt: Date.now(), pending: true })
      const history: ChatTurn[] = [...prior, userMsg]
        .filter((m) => !m.error && !m.action && m.content.trim())
        .map((m) => ({ role: m.role, content: m.content }))
      await generate(convId, history, assistantId)
    },
    [busy, conversation, store, navigate, generate],
  )

  /** Re-generate an assistant message (after an error or on request). */
  const retry = useCallback(
    async (assistantId: string) => {
      if (!conversation || busy) return
      const idx = conversation.messages.findIndex((m) => m.id === assistantId)
      if (idx < 0) return
      const history: ChatTurn[] = conversation.messages
        .slice(0, idx)
        .filter((m) => !m.error && !m.action && m.content.trim())
        .map((m) => ({ role: m.role, content: m.content }))
      if (!history.length || history[history.length - 1].role !== 'user') return
      store.updateMessage(conversation.id, assistantId, { content: '', error: undefined, stopped: false, pending: true, createdAt: Date.now() })
      await generate(conversation.id, history, assistantId)
    },
    [conversation, busy, store, generate],
  )

  const stop = useCallback(() => abortRef.current?.abort(), [])

  return { conversation, busy, send, retry, stop }
}

function settingsHint(err: unknown): boolean {
  return err instanceof AIError && err.hint === 'settings'
}
