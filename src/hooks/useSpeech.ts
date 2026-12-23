import { useCallback, useEffect, useRef, useState } from 'react'

/* Minimal Web Speech API typings (not yet in lib.dom). */
interface SpeechRecognitionAlternativeLike {
  transcript: string
}
interface SpeechRecognitionResultLike {
  isFinal: boolean
  0: SpeechRecognitionAlternativeLike
}
interface SpeechRecognitionEventLike {
  resultIndex: number
  results: ArrayLike<SpeechRecognitionResultLike>
}
interface SpeechRecognitionErrorEventLike {
  error: string
}
interface SpeechRecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  start: () => void
  stop: () => void
  abort: () => void
  onresult: ((e: SpeechRecognitionEventLike) => void) | null
  onerror: ((e: SpeechRecognitionErrorEventLike) => void) | null
  onend: (() => void) | null
  onstart: (() => void) | null
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

const ERROR_TEXT: Record<string, string> = {
  'not-allowed': 'Microphone permission was denied. Enable it in your browser or app settings.',
  'service-not-allowed': 'Speech recognition is not allowed on this device.',
  'no-speech': "I didn't hear anything. Try again.",
  'audio-capture': 'No microphone was found.',
  network: 'Speech recognition needs an internet connection.',
  'language-not-supported': 'This language is not supported for voice input.',
}

interface RecognitionOptions {
  lang: string
  /** Called with the final transcript when the user stops speaking. */
  onFinal: (text: string) => void
}

export function useSpeechRecognition({ lang, onFinal }: RecognitionOptions) {
  const [supported] = useState(() => getRecognitionCtor() !== null)
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState('')
  const [error, setError] = useState<string | null>(null)
  const recRef = useRef<SpeechRecognitionLike | null>(null)
  const finalRef = useRef('')
  const onFinalRef = useRef(onFinal)

  useEffect(() => {
    onFinalRef.current = onFinal
  }, [onFinal])

  const stop = useCallback(() => recRef.current?.stop(), [])

  const start = useCallback(() => {
    const Ctor = getRecognitionCtor()
    if (!Ctor) {
      setError('Voice input is not supported in this browser. Try Chrome on Android.')
      return
    }
    recRef.current?.abort()
    const rec = new Ctor()
    rec.lang = lang
    rec.continuous = false
    rec.interimResults = true
    finalRef.current = ''
    setInterim('')
    setError(null)

    rec.onstart = () => setListening(true)
    rec.onresult = (e) => {
      let interimText = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]
        if (r.isFinal) finalRef.current += r[0].transcript
        else interimText += r[0].transcript
      }
      setInterim((finalRef.current + interimText).trim())
    }
    rec.onerror = (e) => {
      if (e.error !== 'aborted') setError(ERROR_TEXT[e.error] ?? `Voice input error: ${e.error}`)
    }
    rec.onend = () => {
      setListening(false)
      const text = finalRef.current.trim()
      setInterim('')
      if (text) onFinalRef.current(text)
      recRef.current = null
    }
    recRef.current = rec
    try {
      rec.start()
    } catch (err) {
      setError((err as Error).message)
      setListening(false)
    }
  }, [lang])

  useEffect(() => () => recRef.current?.abort(), [])

  return { supported, listening, interim, error, start, stop, clearError: () => setError(null) }
}

interface SynthesisOptions {
  voiceURI: string
  rate: number
  pitch: number
  lang: string
}

export function useSpeechSynthesis({ voiceURI, rate, pitch, lang }: SynthesisOptions) {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [speakingId, setSpeakingId] = useState<string | null>(null)

  useEffect(() => {
    if (!supported) return
    const load = () => setVoices(window.speechSynthesis.getVoices())
    load()
    window.speechSynthesis.addEventListener('voiceschanged', load)
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', load)
      window.speechSynthesis.cancel()
    }
  }, [supported])

  const cancel = useCallback(() => {
    if (!supported) return
    window.speechSynthesis.cancel()
    setSpeakingId(null)
  }, [supported])

  const speak = useCallback(
    (text: string, id = 'default') => {
      if (!supported || !text.trim()) return
      window.speechSynthesis.cancel()
      const u = new SpeechSynthesisUtterance(text)
      const voice = voices.find((v) => v.voiceURI === voiceURI) ?? voices.find((v) => v.lang === lang) ?? voices.find((v) => v.lang.startsWith(lang.split('-')[0]))
      if (voice) u.voice = voice
      u.lang = voice?.lang ?? lang
      u.rate = rate
      u.pitch = pitch
      u.onstart = () => setSpeakingId(id)
      u.onend = () => setSpeakingId((cur) => (cur === id ? null : cur))
      u.onerror = () => setSpeakingId((cur) => (cur === id ? null : cur))
      // Chrome on Android occasionally needs a resume() kick after cancel()
      window.speechSynthesis.resume()
      window.speechSynthesis.speak(u)
    },
    [supported, voices, voiceURI, rate, pitch, lang],
  )

  return { supported, voices, speakingId, speak, cancel }
}
