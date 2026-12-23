/**
 * Lightweight natural-language date parsing for phrases such as
 * "in 20 minutes", "at 5pm", "tomorrow at 9:30", "tonight", "today at 14:00".
 * Returns the detected date and the input with the time phrase removed.
 */
export interface ParsedWhen {
  date?: Date
  text: string
}

const UNIT_MS: Record<string, number> = {
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
}

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

export function parseWhen(input: string, now = new Date()): ParsedWhen {
  let text = ` ${input} `
  let date: Date | undefined

  const rel = text.match(/\s(?:in|after)\s+(\d+|an?|one)\s*(minutes?|mins?|m|hours?|hrs?|h|days?|d)\b/i)
  if (rel) {
    const n = /^\d+$/.test(rel[1]) ? Number(rel[1]) : 1
    const unit = rel[2].toLowerCase()[0]
    date = new Date(now.getTime() + n * UNIT_MS[unit])
    text = text.replace(rel[0], ' ')
  } else {
    const base = new Date(now)
    let dayGiven = false
    let defaultHour: number | undefined

    if (/\btomorrow\b/i.test(text)) {
      base.setDate(base.getDate() + 1)
      dayGiven = true
      defaultHour = 9
      text = text.replace(/\b(?:by\s+|on\s+)?tomorrow\b/i, ' ')
    } else if (/\btonight\b/i.test(text)) {
      dayGiven = true
      defaultHour = 20
      text = text.replace(/\btonight\b/i, ' ')
    } else if (/\btoday\b/i.test(text)) {
      dayGiven = true
      text = text.replace(/\b(?:by\s+)?today\b/i, ' ')
    } else {
      const wd = text.match(/\b(?:on\s+|next\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i)
      if (wd) {
        const target = WEEKDAYS.indexOf(wd[1].toLowerCase())
        let delta = (target - base.getDay() + 7) % 7
        if (delta === 0) delta = 7
        base.setDate(base.getDate() + delta)
        dayGiven = true
        defaultHour = 9
        text = text.replace(wd[0], ' ')
      }
    }

    const at =
      text.match(/\s(?:at\s+|by\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)(?=\W)/i) ??
      text.match(/\s(?:at|by)\s+(\d{1,2}):?(\d{2})?(?=\W)/i) ??
      text.match(/\s(?:at|by)\s+(noon|midnight)(?=\W)/i)

    if (at) {
      let h: number
      let m = 0
      if (/noon/i.test(at[1])) h = 12
      else if (/midnight/i.test(at[1])) h = 0
      else {
        h = Number(at[1])
        m = at[2] ? Number(at[2]) : 0
        const mer = at[3]?.toLowerCase()
        if (mer?.startsWith('p') && h < 12) h += 12
        if (mer?.startsWith('a') && h === 12) h = 0
      }
      if (h <= 23 && m <= 59) {
        base.setHours(h, m, 0, 0)
        if (!dayGiven && base.getTime() <= now.getTime()) base.setDate(base.getDate() + 1)
        date = base
        text = text.replace(at[0], ' ')
      }
    } else if (dayGiven && defaultHour !== undefined) {
      base.setHours(defaultHour, 0, 0, 0)
      date = base
    } else if (dayGiven) {
      base.setHours(Math.min(23, now.getHours() + 1), 0, 0, 0)
      date = base
    }
  }

  text = text
    .replace(/\s+/g, ' ')
    .replace(/\s(at|on|by|in)\s*$/i, '')
    .replace(/[\s,.;:!-]+$/, '')
    .trim()

  return { date, text }
}
