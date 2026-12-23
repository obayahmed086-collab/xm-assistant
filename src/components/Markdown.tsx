import { Fragment, useState, type ReactNode } from 'react'
import { Check, Copy } from 'lucide-react'

/**
 * Small, dependency-free and XSS-safe markdown renderer.
 * Supports headings, fenced code, inline code, bold/italic, links, lists, quotes.
 */

function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="my-3 overflow-hidden rounded-xl border border-white/5 bg-ink-950/80">
      <div className="flex items-center justify-between px-3 py-1.5 text-[11px] text-faint">
        <span className="font-mono uppercase tracking-wider">{lang || 'code'}</span>
        <button
          className="flex items-center gap-1 rounded-md px-1.5 py-0.5 hover:bg-white/5 hover:text-fg"
          onClick={() => {
            navigator.clipboard?.writeText(code).then(() => {
              setCopied(true)
              setTimeout(() => setCopied(false), 1500)
            })
          }}
        >
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="overflow-x-auto px-3.5 pb-3.5 text-[13px] leading-relaxed">
        <code className="font-mono">{code}</code>
      </pre>
    </div>
  )
}

function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = []
  const re = /(`[^`]+`)|(\*\*[^*]+\*\*)|(__[^_]+__)|(\*[^*\s][^*]*\*)|(_[^_\s][^_]*_)|(\[[^\]]+\]\((https?:\/\/[^)\s]+)\))/g
  let last = 0
  let m: RegExpExecArray | null
  let i = 0
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const tok = m[0]
    const key = `${keyBase}-${i++}`
    if (m[1]) out.push(<code key={key} className="rounded-md bg-white/[0.07] px-1.5 py-0.5 font-mono text-[0.88em] text-accent">{tok.slice(1, -1)}</code>)
    else if (m[2] || m[3]) out.push(<strong key={key} className="font-semibold text-fg">{inline(tok.slice(2, -2), key)}</strong>)
    else if (m[4] || m[5]) out.push(<em key={key}>{inline(tok.slice(1, -1), key)}</em>)
    else if (m[6]) {
      const label = tok.slice(1, tok.indexOf(']'))
      out.push(
        <a key={key} href={m[7]} target="_blank" rel="noopener noreferrer" className="text-accent underline decoration-accent/40 underline-offset-2 hover:decoration-accent">
          {label}
        </a>,
      )
    }
    last = m.index + tok.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

export function Markdown({ text }: { text: string }) {
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  const blocks: ReactNode[] = []
  let i = 0
  let k = 0

  while (i < lines.length) {
    const line = lines[i]

    const fence = line.match(/^\s*```(\w*)/)
    if (fence) {
      const buf: string[] = []
      i++
      while (i < lines.length && !/^\s*```/.test(lines[i])) buf.push(lines[i++])
      i++
      blocks.push(<CodeBlock key={k++} code={buf.join('\n')} lang={fence[1]} />)
      continue
    }

    const h = line.match(/^(#{1,4})\s+(.*)/)
    if (h) {
      const size = h[1].length <= 2 ? 'text-[1.05rem]' : 'text-[0.98rem]'
      blocks.push(
        <p key={k++} className={`mb-1.5 mt-3 font-display font-semibold text-fg first:mt-0 ${size}`}>
          {inline(h[2], `h${k}`)}
        </p>,
      )
      i++
      continue
    }

    if (/^\s*([-*+•]|\d+[.)])\s+/.test(line)) {
      const ordered = /^\s*\d+[.)]/.test(line)
      const items: string[] = []
      while (i < lines.length && /^\s*([-*+•]|\d+[.)])\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*([-*+•]|\d+[.)])\s+/, ''))
        i++
      }
      const Tag = ordered ? 'ol' : 'ul'
      blocks.push(
        <Tag key={k++} className={`my-2 space-y-1 pl-5 ${ordered ? 'list-decimal' : 'list-disc'} marker:text-faint`}>
          {items.map((it, j) => (
            <li key={j} className="pl-1">
              {inline(it, `li${k}-${j}`)}
            </li>
          ))}
        </Tag>,
      )
      continue
    }

    if (/^>\s?/.test(line)) {
      const buf: string[] = []
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''))
      blocks.push(
        <blockquote key={k++} className="my-2 border-l-2 border-white/15 pl-3 text-muted">
          {inline(buf.join(' '), `q${k}`)}
        </blockquote>,
      )
      continue
    }

    if (!line.trim()) {
      i++
      continue
    }

    const buf: string[] = [line]
    i++
    while (i < lines.length && lines[i].trim() && !/^(\s*```|#{1,4}\s|\s*([-*+•]|\d+[.)])\s+|>)/.test(lines[i])) buf.push(lines[i++])
    blocks.push(
      <p key={k++} className="my-2 first:mt-0 last:mb-0">
        {buf.map((b, j) => (
          <Fragment key={j}>
            {j > 0 && <br />}
            {inline(b, `p${k}-${j}`)}
          </Fragment>
        ))}
      </p>,
    )
  }

  return <div className="break-words">{blocks}</div>
}
