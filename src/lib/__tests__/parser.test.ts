import { describe, expect, it } from 'vitest'
import { parseWhatsAppChat } from '../parser'
import { SAMPLE_DRAMA_CHAT } from '../sampleData'

describe('parseWhatsAppChat', () => {
  it('returns empty results for blank input', () => {
    const result = parseWhatsAppChat('   \n\n  ')
    expect(result.messages).toHaveLength(0)
    expect(result.userMessages).toHaveLength(0)
    expect(result.participants).toHaveLength(0)
    expect(result.detectedFormat).toBe('unknown')
    expect(result.dateRange).toBeNull()
  })

  it('parses Android 24h exports including system, media, deleted, and multiline messages', () => {
    const raw = [
      '14/03/2026, 09:00 - Messages and calls are end-to-end encrypted.',
      '14/03/2026, 09:05 - Alice: First line',
      'Second line continues here?',
      '14/03/2026, 09:06 - Bob: <Media omitted>',
      '14/03/2026, 09:07 - Alice: This message was deleted',
    ].join('\n')

    const parsed = parseWhatsAppChat(raw)
    expect(parsed.detectedFormat).toBe('android')
    expect(parsed.detectedDateOrder).toBe('DMY')
    expect(parsed.systemMessages).toHaveLength(1)
    expect(parsed.userMessages).toHaveLength(3)
    expect(parsed.participants).toEqual(['Alice', 'Bob'])

    const firstUser = parsed.userMessages[0]
    expect(firstUser.content).toBe('First line\nSecond line continues here?')
    expect(firstUser.isQuestion).toBe(true)
    expect(firstUser.wordCount).toBe(6)

    expect(parsed.userMessages[1].isMedia).toBe(true)
    expect(parsed.userMessages[1].wordCount).toBe(0)

    expect(parsed.userMessages[2].isDeleted).toBe(true)
    expect(parsed.userMessages[2].wordCount).toBe(0)
  })

  it('parses iOS bracketed 12h AM/PM exports with invisible Unicode markers', () => {
    const raw = [
      '\u200e[03/19/2026, 11:45:12\u202fPM] Maya: Are we still on for tomorrow?',
      '\u200e[03/20/2026, 12:05:00\u202fAM] Arun: Yep, leaving at 9 AM!',
    ].join('\n')

    const parsed = parseWhatsAppChat(raw)
    expect(parsed.detectedFormat).toBe('ios')
    expect(parsed.detectedDateOrder).toBe('MDY')
    expect(parsed.userMessages).toHaveLength(2)
    expect(parsed.userMessages[0].timestamp.getHours()).toBe(23)
    expect(parsed.userMessages[0].timestamp.getMinutes()).toBe(45)
    expect(parsed.userMessages[1].timestamp.getHours()).toBe(0)
    expect(parsed.userMessages[1].timestamp.getDate()).toBe(20)
  })

  it('parses the built-in sample drama chat into exactly 60 user messages', () => {
    const parsed = parseWhatsAppChat(SAMPLE_DRAMA_CHAT)
    expect(parsed.detectedFormat).toBe('android')
    expect(parsed.systemMessages).toHaveLength(2)
    expect(parsed.userMessages).toHaveLength(60)
    expect(parsed.participants).toHaveLength(5)
  })
})
