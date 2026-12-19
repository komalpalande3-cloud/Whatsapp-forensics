import type { ChatMessage, DateOrder, ExportFormat, ParsedChat } from './types'

export interface Message {
  timestamp: Date
  sender: string
  text: string
  isMedia: boolean
}

/**
 * Strips invisible Unicode directional/BOM markers commonly injected by
 * WhatsApp exports on iOS and Android (especially around AM/PM and timestamps).
 */
function sanitizeLine(raw: string): string {
  return raw
    .replace(/\uFEFF/g, '')
    .replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, '')
    .replace(/[\u00A0\u202F]/g, ' ')
    .replace(/\r$/, '')
}

// iOS format: [14/03/2026, 09:12:04 AM] Sender: Message
const IOS_LINE_RE =
  /^\[(\d{1,2})[./-](\d{1,2})[./-](\d{2,4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*([AaPp][Mm]))?\]\s+([\s\S]*)$/

// Android format: 14/03/2026, 09:12 - Sender: Message
const ANDROID_LINE_RE =
  /^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*([AaPp][Mm]))?\s+[-–—]\s+([\s\S]*)$/

const MEDIA_PATTERNS: readonly RegExp[] = [
  /^<media omitted>$/i,
  /^image omitted$/i,
  /^video omitted$/i,
  /^audio omitted$/i,
  /^sticker omitted$/i,
  /^gif omitted$/i,
  /^document omitted$/i,
  /^contact card omitted$/i,
  /^media omitted$/i,
  /^\u200e?(?:image|video|audio|sticker|gif|document) omitted$/i,
]

const DELETED_PATTERNS: readonly RegExp[] = [
  /^this message was deleted\.?$/i,
  /^you deleted this message\.?$/i,
]

const SYSTEM_CONTENT_PATTERNS: readonly RegExp[] = [
  /messages and calls are end-to-end encrypted/i,
  /created (?:group|this group)/i,
  /added .+$/i,
  /removed .+$/i,
  /left$/i,
  /joined using this group's invite link/i,
  /changed (?:the subject|this group's icon|the group description|their phone number)/i,
  /pinned a message/i,
  /turned (?:on|off) disappearing messages/i,
  /you(?:'re| are) now an admin/i,
  /is now an admin/i,
  /was added$/i,
  /security code changed/i,
  /only admins can send messages/i,
  /changed the settings so/i,
]

interface RawHeaderMatch {
  format: Exclude<ExportFormat, 'unknown'>
  p1: number
  p2: number
  year: number
  hour: number
  minute: number
  second: number
  meridiem: string | undefined
  rawTimestamp: string
  body: string
  lineNumber: number
}

function matchHeader(line: string, lineNumber: number): RawHeaderMatch | null {
  const iosMatch = IOS_LINE_RE.exec(line)
  if (iosMatch) {
    const [, d1, d2, yr, hr, min, sec, mer, body] = iosMatch
    const rawYear = Number(yr)
    return {
      format: 'ios',
      p1: Number(d1),
      p2: Number(d2),
      year: rawYear < 100 ? 2000 + rawYear : rawYear,
      hour: Number(hr),
      minute: Number(min),
      second: sec ? Number(sec) : 0,
      meridiem: mer?.toUpperCase(),
      rawTimestamp: `${d1}/${d2}/${yr}, ${hr}:${min}${sec ? `:${sec}` : ''}${mer ? ` ${mer.toUpperCase()}` : ''}`,
      body,
      lineNumber,
    }
  }

  const androidMatch = ANDROID_LINE_RE.exec(line)
  if (androidMatch) {
    const [, d1, d2, yr, hr, min, sec, mer, body] = androidMatch
    const rawYear = Number(yr)
    return {
      format: 'android',
      p1: Number(d1),
      p2: Number(d2),
      year: rawYear < 100 ? 2000 + rawYear : rawYear,
      hour: Number(hr),
      minute: Number(min),
      second: sec ? Number(sec) : 0,
      meridiem: mer?.toUpperCase(),
      rawTimestamp: `${d1}/${d2}/${yr}, ${hr}:${min}${sec ? `:${sec}` : ''}${mer ? ` ${mer.toUpperCase()}` : ''}`,
      body,
      lineNumber,
    }
  }

  return null
}

function inferDateOrder(headers: readonly RawHeaderMatch[]): DateOrder {
  let dmyEvidence = 0
  let mdyEvidence = 0

  for (const h of headers) {
    if (h.p1 > 12 && h.p2 <= 12) dmyEvidence += 1
    else if (h.p2 > 12 && h.p1 <= 12) mdyEvidence += 1
  }

  return mdyEvidence > dmyEvidence ? 'MDY' : 'DMY'
}

function buildTimestamp(h: RawHeaderMatch, dateOrder: DateOrder): Date {
  const day = dateOrder === 'DMY' ? h.p1 : h.p2
  const month = (dateOrder === 'DMY' ? h.p2 : h.p1) - 1

  let hour24 = h.hour
  if (h.meridiem === 'AM') {
    if (hour24 === 12) hour24 = 0
  } else if (h.meridiem === 'PM') {
    if (hour24 !== 12) hour24 += 12
  }

  return new Date(h.year, month, day, hour24, h.minute, h.second)
}

const SYSTEM_SENDER_VERB_RE =
  /\b(?:created (?:group|this group)|added|removed|left|joined using|changed (?:the subject|this group's icon|the group description|their phone number)|pinned a message|turned (?:on|off) disappearing messages|messages and calls are end-to-end encrypted|security code changed|only admins can send messages)\b/i

function splitSenderAndContent(body: string): { sender: string | null; content: string; isSystem: boolean } {
  const trimmedBody = body.trim()
  const colonIdx = body.indexOf(': ')
  if (colonIdx === -1) {
    return { sender: null, content: trimmedBody, isSystem: true }
  }

  const candidateSender = body.slice(0, colonIdx).trim()
  const candidateContent = body.slice(colonIdx + 2)

  // Guard against system notices with no real author or containing ": " (e.g., "changed the subject to: ...").
  if (!candidateSender || candidateSender.length > 64) {
    return { sender: null, content: trimmedBody, isSystem: true }
  }

  if (
    SYSTEM_SENDER_VERB_RE.test(candidateSender) ||
    /messages and calls are end-to-end encrypted/i.test(trimmedBody)
  ) {
    return { sender: null, content: trimmedBody, isSystem: true }
  }

  const looksLikeSystem =
    SYSTEM_CONTENT_PATTERNS.some((re) => re.test(trimmedBody)) &&
    !/^(?:[a-zA-Z0-9+()\-.\s\u00C0-\u024F]{1,40})$/.test(candidateSender)

  if (looksLikeSystem) {
    return { sender: null, content: trimmedBody, isSystem: true }
  }

  return {
    sender: candidateSender,
    content: candidateContent,
    isSystem: false,
  }
}

function isMediaContent(content: string): boolean {
  const trimmed = content.trim()
  return MEDIA_PATTERNS.some((re) => re.test(trimmed))
}

function isDeletedContent(content: string): boolean {
  const trimmed = content.trim()
  return DELETED_PATTERNS.some((re) => re.test(trimmed))
}

function countWords(content: string, isMedia: boolean, isDeleted: boolean): number {
  if (isMedia || isDeleted) return 0
  const cleaned = content.replace(/https?:\/\/\S+/gi, 'link').trim()
  if (!cleaned) return 0
  return cleaned.split(/\s+/).filter(Boolean).length
}

function finalizeMessage(
  id: number,
  header: RawHeaderMatch,
  contentLines: string[],
  dateOrder: DateOrder,
): ChatMessage {
  const combinedBody = [header.body, ...contentLines].join('\n').trimEnd()
  const { sender, content, isSystem } = splitSenderAndContent(combinedBody)
  const normalizedContent = content.trim()
  const isMedia = !isSystem && isMediaContent(normalizedContent)
  const isDeleted = !isSystem && isDeletedContent(normalizedContent)
  const wordCount = isSystem ? 0 : countWords(normalizedContent, isMedia, isDeleted)
  const isQuestion = !isSystem && !isMedia && !isDeleted && normalizedContent.includes('?')

  return {
    id,
    timestamp: buildTimestamp(header, dateOrder),
    rawTimestamp: header.rawTimestamp,
    sender,
    content: normalizedContent,
    isSystem,
    isMedia,
    isDeleted,
    wordCount,
    isQuestion,
    lineNumber: header.lineNumber,
  }
}

/**
 * Parses a raw WhatsApp `.txt` chat export entirely in memory.
 */
export function parseWhatsAppChat(rawText: string): ParsedChat {
  if (!rawText || !rawText.trim()) {
    return {
      messages: [],
      userMessages: [],
      systemMessages: [],
      participants: [],
      dateRange: null,
      detectedFormat: 'unknown',
      detectedDateOrder: 'DMY',
      skippedLines: 0,
    }
  }

  const lines = rawText.split('\n')
  const entries: Array<{ header: RawHeaderMatch; continuations: string[] }> = []
  let skippedLines = 0
  let iosCount = 0
  let androidCount = 0

  for (let i = 0; i < lines.length; i += 1) {
    const clean = sanitizeLine(lines[i])
    const matched = matchHeader(clean, i + 1)

    if (matched) {
      if (matched.format === 'ios') iosCount += 1
      else androidCount += 1
      entries.push({ header: matched, continuations: [] })
    } else if (entries.length > 0) {
      // Preserve intentional blank lines inside multi-line messages only if non-terminal
      entries[entries.length - 1].continuations.push(clean)
    } else if (clean.trim().length > 0) {
      skippedLines += 1
    }
  }

  if (entries.length === 0) {
    return {
      messages: [],
      userMessages: [],
      systemMessages: [],
      participants: [],
      dateRange: null,
      detectedFormat: 'unknown',
      detectedDateOrder: 'DMY',
      skippedLines,
    }
  }

  const detectedDateOrder = inferDateOrder(entries.map((entry) => entry.header))
  const detectedFormat: ExportFormat =
    iosCount === 0 && androidCount === 0 ? 'unknown' : iosCount >= androidCount ? 'ios' : 'android'

  const messages: ChatMessage[] = entries.map((entry, idx) =>
    finalizeMessage(idx + 1, entry.header, entry.continuations, detectedDateOrder),
  )

  // Keep chronological order stable for analytics while honoring export order on ties.
  messages.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime() || a.id - b.id)

  const userMessages = messages.filter((msg) => !msg.isSystem && msg.sender !== null)
  const systemMessages = messages.filter((msg) => msg.isSystem || msg.sender === null)

  const participantSet = new Set<string>()
  for (const msg of userMessages) {
    if (msg.sender) participantSet.add(msg.sender)
  }

  const participants = Array.from(participantSet).sort((a, b) => a.localeCompare(b))
  const dateRange =
    messages.length > 0
      ? {
          start: messages[0].timestamp,
          end: messages[messages.length - 1].timestamp,
        }
      : null

  return {
    messages,
    userMessages,
    systemMessages,
    participants,
    dateRange,
    detectedFormat,
    detectedDateOrder,
    skippedLines,
  }
}

/**
 * Convenience parser returning only user messages in the clean
 * `{ timestamp, sender, text, isMedia }` shape, filtering out system notices.
 */
export function parseWhatsAppMessages(rawText: string): Message[] {
  return parseWhatsAppChat(rawText).userMessages.map((msg) => ({
    timestamp: msg.timestamp,
    sender: msg.sender as string,
    text: msg.content,
    isMedia: msg.isMedia,
  }))
}
