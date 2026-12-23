import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowDown, History, SquarePen, Sparkles, Volume2, VolumeX } from 'lucide-react'
import { useStore } from '../store/AppStore'
import { useChat } from '../hooks/useChat'
import { useSpeechSynthesis } from '../hooks/useSpeech'
import { MessageBubble } from '../components/chat/MessageBubble'
import { Composer } from '../components/chat/Composer'
import { ConversationList } from '../components/chat/ConversationList'
import { Orb } from '../components/ui'
import { providerLabel } from '../services/ai'
import { cx, stripMarkdown } from '../lib/utils'
import type { Message } from '../types'

const SUGGESTIONS = [
  'What’s on today?',
  'Remind me to drink water in 30 minutes',
  'Note: ideas for the weekend trip',
  'Help me plan a productive morning',
]

export default function Chat() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { settings, updateSettings } = useStore()
  const [drawer, setDrawer] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const [atBottom, setAtBottom] = useState(true)

  const tts = useSpeechSynthesis({
    voiceURI: settings.voiceURI,
    rate: settings.speechRate,
    pitch: settings.speechPitch,
    lang: settings.speechLang,
  })

  const onReply = useCallback(
    (text: string, messageId: string) => {
      if (settings.autoSpeak) tts.speak(stripMarkdown(text), messageId)
    },
    [settings.autoSpeak, tts],
  )

  const { conversation, busy, send, retry, stop } = useChat(id, { onReply })

  // Unknown conversation id → go to a fresh chat
  useEffect(() => {
    if (id && !conversation) navigate('/chat', { replace: true })
  }, [id, conversation, navigate])

  // Prompt handed over from the dashboard quick-ask
  const handled = useRef<string | null>(null)
  useEffect(() => {
    const prompt = (location.state as { prompt?: string } | null)?.prompt
    if (prompt && handled.current !== location.key) {
      handled.current = location.key
      navigate(location.pathname, { replace: true, state: null })
      send(prompt)
    }
  }, [location, navigate, send])

  const messages = conversation?.messages ?? []
  const lastContent = messages[messages.length - 1]?.content

  // Auto-scroll while streaming if the user is at the bottom
  useLayoutEffect(() => {
    const el = scrollRef.current
    if (el && atBottom) el.scrollTop = el.scrollHeight
  }, [messages.length, lastContent, atBottom])

  // Always jump to bottom when switching conversations
  useLayoutEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
    setAtBottom(true)
  }, [id])

  const onScroll = () => {
    const el = scrollRef.current
    if (!el) return
    setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 80)
  }

  const newChat = useCallback(() => {
    stop()
    tts.cancel()
    setDrawer(false)
    navigate('/chat')
  }, [navigate, stop, tts])

  const speakMessage = useCallback((m: Message) => tts.speak(stripMarkdown(m.content), m.id), [tts])

  const lastAssistantId = [...messages].reverse().find((m) => m.role === 'assistant')?.id

  return (
    <div className="flex h-full">
      {/* Desktop history column */}
      <aside className="hidden w-72 shrink-0 border-r border-white/5 bg-ink-900/30 lg:block">
        <ConversationList activeId={id} onNew={newChat} />
      </aside>

      {/* Mobile history drawer */}
      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 animate-fade-in bg-black/60 backdrop-blur-sm" onClick={() => setDrawer(false)} />
          <div className="safe-top absolute inset-y-0 left-0 w-[86%] max-w-xs animate-slide-in-left border-r border-white/5 bg-ink-900 shadow-2xl">
            <ConversationList activeId={id} onNew={newChat} onNavigate={() => setDrawer(false)} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header */}
        <header className="safe-top glass z-20 border-b border-white/5">
          <div className="flex h-14 items-center gap-1 px-2 lg:h-16 lg:px-6">
            <button className="icon-btn lg:hidden" aria-label="Chat history" onClick={() => setDrawer(true)}>
              <History className="size-5" />
            </button>
            <div className="min-w-0 flex-1 px-1">
              <h1 className="truncate text-[15px] font-semibold lg:text-base">{conversation?.title ?? 'New chat'}</h1>
              <p className="flex items-center gap-1.5 truncate text-[11px] text-faint">
                <span className={cx('size-1.5 rounded-full', busy ? 'animate-pulse bg-accent' : 'bg-ok')} />
                {busy ? 'Thinking…' : providerLabel(settings)}
              </p>
            </div>
            {tts.supported && (
              <button
                className={cx('icon-btn', settings.autoSpeak && 'text-accent')}
                aria-label={settings.autoSpeak ? 'Turn off auto read-aloud' : 'Turn on auto read-aloud'}
                aria-pressed={settings.autoSpeak}
                onClick={() => {
                  if (settings.autoSpeak) tts.cancel()
                  updateSettings({ autoSpeak: !settings.autoSpeak })
                }}
              >
                {settings.autoSpeak ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />}
              </button>
            )}
            <button className="icon-btn lg:hidden" aria-label="New chat" onClick={newChat}>
              <SquarePen className="size-5" />
            </button>
          </div>
        </header>

        {/* Messages */}
        <div ref={scrollRef} onScroll={onScroll} className="scroll-area relative flex-1">
          {messages.length === 0 ? (
            <div className="mx-auto flex min-h-full max-w-xl flex-col items-center justify-center px-5 py-10 text-center">
              <Orb size={72} active className="mb-7" />
              <h2 className="text-2xl font-semibold tracking-tight">
                How can I help{settings.userName ? `, ${settings.userName}` : ''}?
              </h2>
              <p className="mt-2 text-sm text-muted">Ask anything, speak with the mic, or create notes and reminders in plain words.</p>
              {settings.provider === 'offline' && (
                <Link to="/settings" className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-accent/10 px-3 py-1.5 text-xs font-medium text-accent hover:bg-accent/15">
                  <Sparkles className="size-3.5" /> Connect an AI model for open-ended answers
                </Link>
              )}
              <div className="mt-8 grid w-full gap-2 sm:grid-cols-2">
                {SUGGESTIONS.map((s, i) => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    style={{ animationDelay: `${80 + i * 60}ms` }}
                    className="surface-soft animate-fade-up rounded-2xl px-4 py-3.5 text-left text-sm text-muted transition-all hover:bg-white/[0.06] hover:text-fg active:scale-[0.98]"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 lg:px-8">
              {messages.map((m) => (
                <MessageBubble
                  key={m.id}
                  message={m}
                  speaking={tts.speakingId === m.id}
                  canSpeak={tts.supported}
                  canRetry={!busy && m.id === lastAssistantId}
                  onSpeak={speakMessage}
                  onStopSpeak={tts.cancel}
                  onRetry={retry}
                />
              ))}
            </div>
          )}
        </div>

        {!atBottom && messages.length > 0 && (
          <div className="pointer-events-none relative z-10 -mt-14 flex justify-center pb-2">
            <button
              className="glass surface pointer-events-auto grid size-10 animate-pop place-items-center rounded-full text-fg"
              aria-label="Scroll to latest"
              onClick={() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })}
            >
              <ArrowDown className="size-4" />
            </button>
          </div>
        )}

        <Composer
          busy={busy}
          lang={settings.speechLang}
          sendOnEnter={settings.sendOnEnter}
          autoSendVoice={settings.autoSendVoice}
          haptics={settings.haptics}
          onSend={send}
          onStop={stop}
        />
      </div>
    </div>
  )
}
