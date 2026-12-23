import { memo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, Check, Copy, RotateCcw, Square, Volume2, NotebookPen, ListChecks } from 'lucide-react'
import type { Message } from '../../types'
import { Markdown } from '../Markdown'
import { Orb } from '../ui'
import { cx, formatTime } from '../../lib/utils'

interface Props {
  message: Message
  speaking: boolean
  canSpeak: boolean
  canRetry: boolean
  onSpeak: (m: Message) => void
  onStopSpeak: () => void
  onRetry: (id: string) => void
}

function MessageBubbleImpl({ message: m, speaking, canSpeak, canRetry, onSpeak, onStopSpeak, onRetry }: Props) {
  const [copied, setCopied] = useState(false)

  const copy = () => {
    navigator.clipboard
      ?.writeText(m.content)
      .then(() => {
        setCopied(true)
        setTimeout(() => setCopied(false), 1400)
      })
      .catch(() => undefined)
  }

  if (m.role === 'user') {
    return (
      <div className="flex animate-fade-up justify-end">
        <div className="max-w-[85%] sm:max-w-[75%]">
          <div className="whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-accent/[0.13] px-4 py-2.5 text-[15px] leading-relaxed text-fg">
            {m.content}
          </div>
          <p className="mt-1 pr-1 text-right text-[11px] text-faint">{formatTime(m.createdAt)}</p>
        </div>
      </div>
    )
  }

  const thinking = m.pending && !m.content
  const settingsError = m.error && /settings/i.test(m.error)

  return (
    <div className="group flex animate-fade-up gap-3">
      <Orb size={28} active={m.pending} className="mt-0.5" />
      <div className="min-w-0 max-w-[calc(100%-2.5rem)] flex-1 sm:max-w-[85%]">
        {m.action && (
          <Link
            to={m.action === 'note' ? '/notes' : '/tasks'}
            className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-muted hover:text-fg"
          >
            {m.action === 'note' ? <NotebookPen className="size-3.5" /> : <ListChecks className="size-3.5" />}
            {m.action === 'note' ? 'Open notes' : 'Open tasks'}
          </Link>
        )}

        {thinking ? (
          <div className="typing flex h-7 items-center gap-1" aria-label="XM is thinking">
            <span />
            <span />
            <span />
          </div>
        ) : (
          m.content && (
            <div className={cx('text-[15px] leading-relaxed text-fg/90', m.pending && 'caret')}>
              <Markdown text={m.content} />
            </div>
          )
        )}

        {m.error && (
          <div role="alert" className="mt-2 flex items-start gap-2.5 rounded-xl bg-danger/10 px-3 py-2.5 text-[13px] text-danger">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="leading-snug">{m.error}</p>
              <div className="mt-2 flex gap-2">
                {canRetry && (
                  <button className="font-semibold underline-offset-2 hover:underline" onClick={() => onRetry(m.id)}>
                    Try again
                  </button>
                )}
                {settingsError && (
                  <Link to="/settings" className="font-semibold underline-offset-2 hover:underline">
                    Open settings
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}

        {m.stopped && <p className="mt-1.5 text-[12px] italic text-faint">Generation stopped</p>}

        {!m.pending && m.content && (
          <div className="mt-1.5 flex items-center gap-0.5 text-faint opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
            <span className="mr-1.5 text-[11px]">{formatTime(m.createdAt)}</span>
            <button className="icon-btn size-8" aria-label={copied ? 'Copied' : 'Copy message'} onClick={copy}>
              {copied ? <Check className="size-4 text-ok" /> : <Copy className="size-4" />}
            </button>
            {canSpeak && (
              <button
                className={cx('icon-btn size-8', speaking && 'text-accent')}
                aria-label={speaking ? 'Stop reading' : 'Read aloud'}
                onClick={() => (speaking ? onStopSpeak() : onSpeak(m))}
              >
                {speaking ? <Square className="size-3.5 fill-current" /> : <Volume2 className="size-4" />}
              </button>
            )}
            {canRetry && !m.error && !m.action && (
              <button className="icon-btn size-8" aria-label="Regenerate" onClick={() => onRetry(m.id)}>
                <RotateCcw className="size-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export const MessageBubble = memo(MessageBubbleImpl)
