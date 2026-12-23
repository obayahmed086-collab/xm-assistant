export type Role = 'user' | 'assistant'

export interface Message {
  id: string
  role: Role
  content: string
  createdAt: number
  /** True while the assistant is still generating. */
  pending?: boolean
  /** Human readable error, when generation failed. */
  error?: string
  /** True when the user stopped generation early. */
  stopped?: boolean
  /** Set when the reply came from a local command (note / task creation). */
  action?: 'note' | 'task'
}

export interface Conversation {
  id: string
  title: string
  messages: Message[]
  createdAt: number
  updatedAt: number
  pinned?: boolean
}

export type NoteColor = 'slate' | 'cyan' | 'emerald' | 'amber' | 'rose' | 'sky'

export interface Note {
  id: string
  title: string
  content: string
  tags: string[]
  color: NoteColor
  pinned: boolean
  createdAt: number
  updatedAt: number
}

export type Priority = 'low' | 'medium' | 'high'

export interface Task {
  id: string
  title: string
  notes: string
  done: boolean
  priority: Priority
  dueAt?: number
  remind: boolean
  /** Reminder already fired for the current dueAt. */
  reminded?: boolean
  createdAt: number
  completedAt?: number
}

export type ActivityType = 'chat' | 'note' | 'task' | 'reminder' | 'system'

export interface Activity {
  id: string
  type: ActivityType
  label: string
  detail?: string
  at: number
  /** Route to open when the item is tapped. */
  href?: string
}

export type Provider = 'offline' | 'gemini' | 'openai'

export type AccentKey = 'cyan' | 'emerald' | 'amber' | 'rose' | 'sky' | 'lime'

export interface Settings {
  userName: string
  accent: AccentKey
  reduceMotion: boolean

  provider: Provider
  geminiKey: string
  geminiModel: string
  openaiKey: string
  openaiBaseUrl: string
  openaiModel: string
  temperature: number
  systemPrompt: string
  includeContext: boolean

  speechLang: string
  voiceURI: string
  speechRate: number
  speechPitch: number
  autoSpeak: boolean
  autoSendVoice: boolean

  sendOnEnter: boolean
  notifications: boolean
  haptics: boolean
}

export interface AppData {
  version: 1
  conversations: Conversation[]
  notes: Note[]
  tasks: Task[]
  activity: Activity[]
  settings: Settings
}
