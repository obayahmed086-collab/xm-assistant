import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { ArrowUp, Mic, Square } from 'lucide-react'
import { useSpeechRecognition } from '../../hooks/useSpeech'
import { useToast } from '../Toast'
import { cx, vibrate } from '../../lib/utils'

interface Props {
  busy: boolean
  lang: string
  sendOnEnter: boolean
  autoSendVoice: boolean
  haptics: boolean
  placeholder?: string
  onSend: (text: string) => void
  onStop: () => void
}

export function Composer({ busy, lang, sendOnEnter, autoSendVoice, haptics, placeholder, onSend, onStop }: Props) {
  const [text, setText] = useState('')
  const taRef = useRef<HTMLTextAreaElement>(null)
  const { toast } = useToast()

  const speech = useSpeechRecognition({
    lang,
    onFinal: (spoken) => {
      if (haptics) vibrate(10)
      if (autoSendVoice && !busy) {
        onSend(spoken)
      } else {
        setText((t) => (t ? `${t} ${spoken}` : spoken))
        taRef.current?.focus()
      }
    },
  })

  useEffect(() => {
    if (speech.error) {
      toast({ kind: 'error', title: 'Voice input', description: speech.error })
      speech.clearError()
    }
  }, [speech, toast])

  // Auto-grow textarea
  useEffect(() => {
    const ta = taRef.current
    if (!ta) return
    ta.style.height = '0px'
    ta.style.height = `${Math.min(ta.scrollHeight, 168)}px`
  }, [text, speech.interim])

  const submit = () => {
    const value = text.trim()
    if (!value || busy) return
    onSend(value)
    setText('')
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // On touch devices Enter inserts a newline; the send button is used instead.
    const coarse = window.matchMedia('(pointer: coarse)').matches
    if (e.key === 'Enter' && !e.shiftKey && sendOnEnter && !coarse && !e.nativeEvent.isComposing) {
      e.preventDefault()
      submit()
    }
  }

  const toggleMic = () => {
    if (haptics) vibrate(12)
    if (speech.listening) speech.stop()
    else speech.start()
  }

  const showSend = text.trim().length > 0 || !speech.supported

  return (
    <div className="px-3 pb-3 pt-2 lg:px-8 lg:pb-6">
      <div className="mx-auto max-w-3xl">
        {speech.listening && (
          <p className="mb-2 flex animate-fade-in items-center justify-center gap-2 text-xs font-medium text-accent">
            <span className="size-1.5 animate-pulse rounded-full bg-accent" /> Listening… tap the mic to finish
          </p>
        )}
        <div className="surface flex items-end gap-1.5 rounded-[26px] p-1.5 pl-4 transition-shadow focus-within:shadow-[0_0_0_1px_color-mix(in_oklab,var(--accent)_35%,transparent)]">
          <label htmlFor="chat-input" className="sr-only">
            Message XM
          </label>
          <textarea
            id="chat-input"
            ref={taRef}
            rows={1}
            value={speech.listening ? speech.interim || text : text}
            readOnly={speech.listening}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={speech.listening ? 'Speak now…' : (placeholder ?? 'Message XM…')}
            enterKeyHint="send"
            className="max-h-[168px] min-h-11 flex-1 resize-none bg-transparent py-2.5 text-[15px] leading-6 text-fg outline-none placeholder:text-faint"
          />

          {speech.supported && (
            <button
              id="mic-button"
              type="button"
              onClick={toggleMic}
              aria-label={speech.listening ? 'Stop voice input' : 'Start voice input'}
              aria-pressed={speech.listening}
              className={cx(
                'relative grid size-11 shrink-0 place-items-center rounded-full transition-all duration-200 active:scale-90',
                speech.listening ? 'bg-accent text-accent-fg' : 'text-muted hover:bg-white/[0.06] hover:text-fg',
              )}
            >
              {speech.listening && (
                <>
                  <span className="absolute inset-0 animate-ring rounded-full bg-accent" />
                  <span className="absolute inset-0 animate-ring rounded-full bg-accent [animation-delay:0.5s]" />
                </>
              )}
              <Mic className="relative size-5" />
            </button>
          )}

          {busy ? (
            <button
              id="stop-button"
              type="button"
              onClick={onStop}
              aria-label="Stop generating"
              className="grid size-11 shrink-0 animate-pop place-items-center rounded-full bg-fg text-ink-950 transition-transform active:scale-90"
            >
              <Square className="size-4 fill-current" />
            </button>
          ) : (
            showSend && (
              <button
                id="send-button"
                type="button"
                onClick={submit}
                disabled={!text.trim()}
                aria-label="Send message"
                className="grid size-11 shrink-0 animate-pop place-items-center rounded-full bg-accent text-accent-fg transition-all hover:brightness-110 active:scale-90 disabled:opacity-35"
              >
                <ArrowUp className="size-5" strokeWidth={2.5} />
              </button>
            )
          )}
        </div>
        <p className="mt-2 hidden text-center text-[11px] text-faint sm:block">
          {sendOnEnter ? 'Enter to send · Shift + Enter for a new line' : 'Use the send button to send'} · XM can make mistakes.
        </p>
      </div>
    </div>
  )
}
