import { describe, expect, it } from 'vitest'
import { parseWhatsAppMessages } from './parser'

describe('parseWhatsAppMessages', () => {
  it('parses Android 12-hour and 24-hour formats and filters system notices', () => {
    const raw = [
      '14/03/26, 9:10 pm - Messages and calls are end-to-end encrypted. No one outside of this chat can read or listen to them.',
      '14/03/26, 9:11 pm - Komal added Rohan',
      '14/03/26, 9:12 pm - Komal changed the subject to: Trip: Final Plan',
      '14/03/26, 9:15 pm - Komal: hello',
      '14/03/2026, 21:15 - Rohan: <Media omitted>',
      '14/03/2026, 21:16 - Rohan left',
    ].join('\n')

    const messages = parseWhatsAppMessages(raw)
    expect(messages).toHaveLength(2)

    expect(messages[0].sender).toBe('Komal')
    expect(messages[0].text).toBe('hello')
    expect(messages[0].isMedia).toBe(false)
    expect(messages[0].timestamp.getFullYear()).toBe(2026)
    expect(messages[0].timestamp.getMonth()).toBe(2) // March (0-indexed)
    expect(messages[0].timestamp.getDate()).toBe(14)
    expect(messages[0].timestamp.getHours()).toBe(21)
    expect(messages[0].timestamp.getMinutes()).toBe(15)

    expect(messages[1].sender).toBe('Rohan')
    expect(messages[1].text).toBe('<Media omitted>')
    expect(messages[1].isMedia).toBe(true)
    expect(messages[1].timestamp.getHours()).toBe(21)
    expect(messages[1].timestamp.getMinutes()).toBe(15)
  })

  it('parses iOS bracketed format with seconds, AM/PM, and image omitted', () => {
    const raw = [
      '\u200e[14/03/26, 9:15:02\u202fPM] Komal: hello',
      '\u200e[14/03/26, 9:16:40\u202fPM] Priya: \u200eimage omitted',
      '\u200e[15/03/26, 12:05:10\u202fAM] Komal: midnight check-in',
    ].join('\n')

    const messages = parseWhatsAppMessages(raw)
    expect(messages).toHaveLength(3)

    expect(messages[0]).toEqual({
      timestamp: new Date(2026, 2, 14, 21, 15, 2),
      sender: 'Komal',
      text: 'hello',
      isMedia: false,
    })

    expect(messages[1]).toEqual({
      timestamp: new Date(2026, 2, 14, 21, 16, 40),
      sender: 'Priya',
      text: 'image omitted',
      isMedia: true,
    })

    expect(messages[2].timestamp).toEqual(new Date(2026, 2, 15, 0, 5, 10))
    expect(messages[2].sender).toBe('Komal')
    expect(messages[2].text).toBe('midnight check-in')
  })

  it('appends multi-line continuation text to the previous message', () => {
    const raw = [
      '14/03/26, 9:15 pm - Komal: Here is the plan:',
      '1. Book flights tonight',
      '2. Split the cab fare',
      '14/03/26, 9:17 pm - Rohan: Sounds good!',
    ].join('\n')

    const messages = parseWhatsAppMessages(raw)
    expect(messages).toHaveLength(2)
    expect(messages[0].text).toBe(
      'Here is the plan:\n1. Book flights tonight\n2. Split the cab fare',
    )
    expect(messages[1].text).toBe('Sounds good!')
  })

  it('does not treat a normal message containing system words as a system notice', () => {
    const raw = [
      '14/03/26, 9:15 pm - Komal: I added the receipt and left the keys on the table',
    ].join('\n')

    const messages = parseWhatsAppMessages(raw)
    expect(messages).toHaveLength(1)
    expect(messages[0].sender).toBe('Komal')
    expect(messages[0].text).toBe('I added the receipt and left the keys on the table')
  })
})
