import type { AccentKey, NoteColor, Settings } from '../types'

export const APP_NAME = 'XM Assistant'

export const ACCENTS: Record<AccentKey, { label: string; color: string; fg: string }> = {
  cyan: { label: 'Cyan', color: '#22d3ee', fg: '#021418' },
  sky: { label: 'Sky', color: '#5aa9ff', fg: '#020c1a' },
  emerald: { label: 'Emerald', color: '#34d399', fg: '#02140c' },
  lime: { label: 'Lime', color: '#a3e635', fg: '#0d1402' },
  amber: { label: 'Amber', color: '#fbbf24', fg: '#1a1002' },
  rose: { label: 'Rose', color: '#fb7185', fg: '#1a0206' },
}

export const NOTE_COLORS: Record<NoteColor, { label: string; dot: string; tint: string }> = {
  slate: { label: 'Default', dot: '#8f99ae', tint: 'transparent' },
  cyan: { label: 'Cyan', dot: '#22d3ee', tint: 'rgb(34 211 238 / 0.07)' },
  sky: { label: 'Sky', dot: '#5aa9ff', tint: 'rgb(90 169 255 / 0.07)' },
  emerald: { label: 'Emerald', dot: '#34d399', tint: 'rgb(52 211 153 / 0.07)' },
  amber: { label: 'Amber', dot: '#fbbf24', tint: 'rgb(251 191 36 / 0.07)' },
  rose: { label: 'Rose', dot: '#fb7185', tint: 'rgb(251 113 133 / 0.07)' },
}

export const DEFAULT_SYSTEM_PROMPT =
  'You are XM, a concise, friendly and highly capable personal assistant. Answer clearly, use short paragraphs and markdown lists when helpful, and be proactive about practical next steps.'

export const DEFAULT_SETTINGS: Settings = {
  userName: '',
  accent: 'cyan',
  reduceMotion: false,

  provider: 'offline',
  geminiKey: '',
  geminiModel: 'gemini-2.5-flash',
  openaiKey: '',
  openaiBaseUrl: 'https://api.openai.com/v1',
  openaiModel: 'gpt-4o-mini',
  temperature: 0.7,
  systemPrompt: DEFAULT_SYSTEM_PROMPT,
  includeContext: true,

  speechLang: typeof navigator !== 'undefined' ? navigator.language || 'en-US' : 'en-US',
  voiceURI: '',
  speechRate: 1,
  speechPitch: 1,
  autoSpeak: false,
  autoSendVoice: true,

  sendOnEnter: true,
  notifications: true,
  haptics: true,
}

export const SPEECH_LANGS = [
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-GB', label: 'English (UK)' },
  { code: 'en-IN', label: 'English (India)' },
  { code: 'es-ES', label: 'Español' },
  { code: 'fr-FR', label: 'Français' },
  { code: 'de-DE', label: 'Deutsch' },
  { code: 'it-IT', label: 'Italiano' },
  { code: 'pt-BR', label: 'Português (BR)' },
  { code: 'hi-IN', label: 'हिन्दी' },
  { code: 'ar-SA', label: 'العربية' },
  { code: 'zh-CN', label: '中文 (普通话)' },
  { code: 'ja-JP', label: '日本語' },
  { code: 'ko-KR', label: '한국어' },
]
