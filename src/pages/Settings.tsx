import { useRef, useState, type ReactNode } from 'react'
import { Check, Download, Trash2, Upload, Volume2 } from 'lucide-react'
import { useStore } from '../store/AppStore'
import { useToast } from '../components/Toast'
import { useSpeechSynthesis } from '../hooks/useSpeech'
import { ConfirmDialog, PageHeader, Segmented, Spinner, Toggle } from '../components/ui'
import { testConnection } from '../services/ai'
import { ACCENTS, DEFAULT_SYSTEM_PROMPT, SPEECH_LANGS } from '../lib/constants'
import { cx, errorMessage } from '../lib/utils'
import type { AccentKey, Provider } from '../types'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="animate-fade-up">
      <h2 className="eyebrow mb-3 px-1">{title}</h2>
      <div className="surface space-y-5 rounded-2xl p-4">{children}</div>
    </section>
  )
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="text-sm">{label}</p>
        {hint && <p className="text-xs text-faint">{hint}</p>}
      </div>
      {children}
    </div>
  )
}

export default function Settings() {
  const { settings, updateSettings, exportData, importData, resetAll, clearConversations } = useStore()
  const { toast } = useToast()
  const [testing, setTesting] = useState(false)
  const [confirm, setConfirm] = useState<'reset' | 'chats' | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const tts = useSpeechSynthesis({ voiceURI: settings.voiceURI, rate: settings.speechRate, pitch: settings.speechPitch, lang: settings.speechLang })

  const test = async () => {
    setTesting(true)
    try {
      await testConnection(settings)
      toast({ kind: 'success', title: 'Connection works', description: 'The AI provider responded successfully.' })
    } catch (err) {
      toast({ kind: 'error', title: 'Connection failed', description: errorMessage(err) })
    } finally {
      setTesting(false)
    }
  }

  const doExport = () => {
    const blob = new Blob([JSON.stringify(exportData(), null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `xm-assistant-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    toast({ kind: 'success', title: 'Backup downloaded', description: 'API keys are never included.' })
  }

  const doImport = async (file: File) => {
    try {
      importData(JSON.parse(await file.text()))
      toast({ kind: 'success', title: 'Backup imported' })
    } catch (err) {
      toast({ kind: 'error', title: 'Import failed', description: err instanceof SyntaxError ? 'The file is not valid JSON.' : errorMessage(err) })
    }
  }

  const requestNotifications = async () => {
    if (!('Notification' in window)) return toast({ kind: 'warning', title: 'Notifications are not supported here' })
    const result = await Notification.requestPermission()
    toast({ kind: result === 'granted' ? 'success' : 'warning', title: result === 'granted' ? 'Notifications enabled' : 'Permission not granted' })
  }

  const langVoices = tts.voices.filter((v) => v.lang.startsWith(settings.speechLang.split('-')[0]))

  return (
    <div className="flex h-full flex-col">
      <PageHeader title="Settings" subtitle="Customize XM Assistant" />
      <div className="scroll-area flex-1 px-4 pb-10 pt-4 lg:px-8">
        <div className="mx-auto max-w-2xl space-y-7">
          <Section title="Profile">
            <div>
              <label className="label" htmlFor="user-name">Your name</label>
              <input id="user-name" className="field" placeholder="How should XM address you?" value={settings.userName} maxLength={40} onChange={(e) => updateSettings({ userName: e.target.value })} />
            </div>
          </Section>

          <Section title="Appearance">
            <div>
              <span className="label">Accent color</span>
              <div className="flex flex-wrap gap-3">
                {(Object.keys(ACCENTS) as AccentKey[]).map((k) => (
                  <button
                    key={k}
                    aria-label={ACCENTS[k].label}
                    aria-pressed={settings.accent === k}
                    onClick={() => updateSettings({ accent: k })}
                    className="grid size-10 place-items-center rounded-full transition-transform active:scale-90"
                    style={{ background: ACCENTS[k].color, color: ACCENTS[k].fg }}
                  >
                    {settings.accent === k && <Check className="size-5 animate-pop" strokeWidth={3} />}
                  </button>
                ))}
              </div>
            </div>
            <Row label="Reduce motion" hint="Turn off animations">
              <Toggle label="Reduce motion" checked={settings.reduceMotion} onChange={(v) => updateSettings({ reduceMotion: v })} />
            </Row>
          </Section>

          <Section title="AI">
            <Segmented<Provider>
              label="AI provider"
              value={settings.provider}
              onChange={(provider) => updateSettings({ provider })}
              options={[
                { value: 'offline', label: 'Offline' },
                { value: 'gemini', label: 'Gemini' },
                { value: 'openai', label: 'OpenAI-compatible' },
              ]}
            />
            {settings.provider === 'offline' && (
              <p className="text-xs leading-relaxed text-muted">The built-in assistant handles reminders, tasks, notes, quick math and summaries without internet. Connect a model for open-ended chat.</p>
            )}
            {settings.provider === 'gemini' && (
              <>
                <div>
                  <label className="label" htmlFor="gemini-key">Gemini API key</label>
                  <input id="gemini-key" type="password" autoComplete="off" className="field" placeholder="AIza…" value={settings.geminiKey} onChange={(e) => updateSettings({ geminiKey: e.target.value })} />
                </div>
                <div>
                  <label className="label" htmlFor="gemini-model">Model</label>
                  <input id="gemini-model" className="field" value={settings.geminiModel} onChange={(e) => updateSettings({ geminiModel: e.target.value })} />
                </div>
              </>
            )}
            {settings.provider === 'openai' && (
              <>
                <div>
                  <label className="label" htmlFor="oa-url">Base URL</label>
                  <input id="oa-url" className="field" inputMode="url" value={settings.openaiBaseUrl} onChange={(e) => updateSettings({ openaiBaseUrl: e.target.value })} />
                </div>
                <div>
                  <label className="label" htmlFor="oa-key">API key</label>
                  <input id="oa-key" type="password" autoComplete="off" className="field" placeholder="sk-…" value={settings.openaiKey} onChange={(e) => updateSettings({ openaiKey: e.target.value })} />
                </div>
                <div>
                  <label className="label" htmlFor="oa-model">Model</label>
                  <input id="oa-model" className="field" value={settings.openaiModel} onChange={(e) => updateSettings({ openaiModel: e.target.value })} />
                </div>
              </>
            )}
            {settings.provider !== 'offline' && (
              <>
                <div>
                  <label className="label" htmlFor="temp">Creativity: {settings.temperature.toFixed(1)}</label>
                  <input id="temp" type="range" min={0} max={1.5} step={0.1} value={settings.temperature} onChange={(e) => updateSettings({ temperature: Number(e.target.value) })} className="w-full accent-[var(--accent)]" />
                </div>
                <button className="btn-soft w-full" onClick={test} disabled={testing}>
                  {testing && <Spinner />} Test connection
                </button>
                <p className="text-xs text-faint">Keys are stored only on this device and sent only to the provider you choose.</p>
              </>
            )}
            <div>
              <label className="label" htmlFor="sys">Personality (system prompt)</label>
              <textarea id="sys" className="field min-h-28 text-sm" value={settings.systemPrompt} onChange={(e) => updateSettings({ systemPrompt: e.target.value })} />
              <button className="mt-1.5 text-xs text-accent" onClick={() => updateSettings({ systemPrompt: DEFAULT_SYSTEM_PROMPT })}>Reset to default</button>
            </div>
            <Row label="Share tasks & notes with AI" hint="Lets answers use your context">
              <Toggle label="Share context" checked={settings.includeContext} onChange={(v) => updateSettings({ includeContext: v })} />
            </Row>
          </Section>

          <Section title="Voice">
            <div>
              <label className="label" htmlFor="lang">Language</label>
              <select id="lang" className="field" value={settings.speechLang} onChange={(e) => updateSettings({ speechLang: e.target.value, voiceURI: '' })}>
                {SPEECH_LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
              </select>
            </div>
            {tts.supported && (
              <>
                <div>
                  <label className="label" htmlFor="voice">Voice</label>
                  <select id="voice" className="field" value={settings.voiceURI} onChange={(e) => updateSettings({ voiceURI: e.target.value })}>
                    <option value="">Automatic</option>
                    {langVoices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="rate">Speed: {settings.speechRate.toFixed(1)}×</label>
                  <input id="rate" type="range" min={0.5} max={2} step={0.1} value={settings.speechRate} onChange={(e) => updateSettings({ speechRate: Number(e.target.value) })} className="w-full accent-[var(--accent)]" />
                </div>
                <div>
                  <label className="label" htmlFor="pitch">Pitch: {settings.speechPitch.toFixed(1)}</label>
                  <input id="pitch" type="range" min={0.5} max={1.5} step={0.1} value={settings.speechPitch} onChange={(e) => updateSettings({ speechPitch: Number(e.target.value) })} className="w-full accent-[var(--accent)]" />
                </div>
                <button className="btn-soft w-full" onClick={() => tts.speak('Hello, I am XM, your personal assistant.', 'preview')}>
                  <Volume2 className="size-4" /> Preview voice
                </button>
              </>
            )}
            <Row label="Read replies aloud" hint="Automatically speak assistant answers">
              <Toggle label="Auto speak" checked={settings.autoSpeak} onChange={(v) => updateSettings({ autoSpeak: v })} />
            </Row>
            <Row label="Send voice instantly" hint="Skip review after dictation">
              <Toggle label="Auto send voice" checked={settings.autoSendVoice} onChange={(v) => updateSettings({ autoSendVoice: v })} />
            </Row>
          </Section>

          <Section title="Behavior">
            <Row label="Enter sends message" hint="Desktop keyboards only">
              <Toggle label="Enter sends" checked={settings.sendOnEnter} onChange={(v) => updateSettings({ sendOnEnter: v })} />
            </Row>
            <Row label="Haptic feedback">
              <Toggle label="Haptics" checked={settings.haptics} onChange={(v) => updateSettings({ haptics: v })} />
            </Row>
            <Row label="Reminder notifications" hint={'Notification' in window ? `Permission: ${Notification.permission}` : 'Unsupported'}>
              <Toggle
                label="Notifications"
                checked={settings.notifications}
                onChange={(v) => {
                  updateSettings({ notifications: v })
                  if (v) requestNotifications()
                }}
              />
            </Row>
          </Section>

          <Section title="Data">
            <div className="grid grid-cols-2 gap-2">
              <button className="btn-soft" onClick={doExport}><Download className="size-4" /> Export</button>
              <button className="btn-soft" onClick={() => fileRef.current?.click()}><Upload className="size-4" /> Import</button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) doImport(f)
                  e.target.value = ''
                }}
              />
            </div>
            <button className={cx('btn-danger w-full')} onClick={() => setConfirm('chats')}><Trash2 className="size-4" /> Clear chat history</button>
            <button className="btn-danger w-full" onClick={() => setConfirm('reset')}><Trash2 className="size-4" /> Reset everything</button>
          </Section>

          <p className="pb-4 text-center text-xs text-faint">XM Assistant · data stays on this device</p>
        </div>
      </div>

      <ConfirmDialog
        open={confirm === 'chats'}
        title="Clear chat history?"
        message="All conversations will be permanently deleted."
        confirmLabel="Clear"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          clearConversations()
          setConfirm(null)
          toast({ title: 'Chat history cleared' })
        }}
      />
      <ConfirmDialog
        open={confirm === 'reset'}
        title="Reset everything?"
        message="This deletes all conversations, notes, tasks and settings, including API keys."
        confirmLabel="Reset"
        onCancel={() => setConfirm(null)}
        onConfirm={async () => {
          await resetAll()
          setConfirm(null)
          toast({ kind: 'success', title: 'App reset' })
        }}
      />
    </div>
  )
}
