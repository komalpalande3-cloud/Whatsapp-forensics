import { describe, expect, it } from 'vitest'
import { analyzeChat } from '../analytics'
import { parseWhatsAppChat } from '../parser'
import { SAMPLE_DRAMA_CHAT } from '../sampleData'

describe('analyzeChat', () => {
  it('handles empty parsed chats gracefully', () => {
    const report = analyzeChat(parseWhatsAppChat(''))
    expect(report.summary.totalMessages).toBe(0)
    expect(report.summary.totalInitiations).toBe(0)
    expect(report.participants).toHaveLength(0)
    expect(report.hourlyReplyDelay).toHaveLength(24)
    expect(report.powerLead).toBeNull()
    expect(report.dramaPeak).toBeNull()
  })

  it('computes 6h initiations, double-text ratio, reply delay curve, and message depth accurately', () => {
    const raw = [
      '10/05/2026, 09:00 - Alice: Hey team',
      '10/05/2026, 09:01 - Alice: Checking in on the deck',
      '10/05/2026, 09:02 - Alice: Any updates?',
      '10/05/2026, 09:06 - Bob: Sending shortly!',
      '10/05/2026, 14:00 - Bob: Still uploading the final slides', // 4h54m gap -> NOT a 6h initiation, IS a reply within 6h
      '10/05/2026, 14:05 - Alice: <Media omitted>', // media ignored for message depth
      '10/05/2026, 21:00 - Alice: Looks great now', // 6h55m gap -> IS a 6h initiation, NOT counted in reply delay
      '10/05/2026, 21:10 - Bob: Thanks',
    ].join('\n')

    const report = analyzeChat(parseWhatsAppChat(raw))
    expect(report.summary.totalMessages).toBe(8)
    expect(report.summary.totalInitiations).toBe(2) // 09:00 (Alice) and 21:00 (Alice)

    const alice = report.participants.find((p) => p.name === 'Alice')!
    const bob = report.participants.find((p) => p.name === 'Bob')!

    // 1. Initiator score (6+ hour gap)
    expect(alice.initiations).toBe(2)
    expect(alice.initiatorShare).toBe(100)
    expect(bob.initiations).toBe(0)
    expect(bob.initiatorShare).toBe(0)

    // 2. Double-text ratio
    // Alice: 5 messages, consecutive at 09:01, 09:02, and 21:00 (still no reply from Bob) => 3/5 = 60%
    // Bob: 3 messages, consecutive at 14:00 => 1/3 = 33.3%
    expect(alice.consecutiveMessages).toBe(3)
    expect(alice.doubleTextRatio).toBe(60)
    expect(bob.consecutiveMessages).toBe(1)
    expect(bob.doubleTextRatio).toBe(33.3)

    // 3. Reply delay (ignoring > 6h gaps)
    // Alice replies: only 14:05 after 14:00 (5m). 21:00 after 14:05 is 6h55m so IGNORED.
    // Bob replies: 09:06 after 09:02 (4m), 21:10 after 21:00 (10m) => median 7m.
    expect(alice.medianResponseMinutes).toBe(5)
    expect(bob.medianResponseMinutes).toBe(7)
    expect(report.hourlyReplyDelay).toHaveLength(24)
    expect(report.hourlyReplyDelay[9].avgReplyMinutes).toBe(4)
    expect(report.hourlyReplyDelay[14].avgReplyMinutes).toBe(5)
    expect(report.hourlyReplyDelay[21].avgReplyMinutes).toBe(10)
    expect(report.hourlyReplyDelay[3].replyCount).toBe(0)

    // 4. Message depth (excludes <Media omitted>)
    // Alice text msgs: "Hey team"(2) + "Checking in on the deck"(5) + "Any updates?"(2) + "Looks great now"(3) = 12 / 4 = 3
    // Bob text msgs: "Sending shortly!"(2) + "Still uploading the final slides"(5) + "Thanks"(1) = 8 / 3 = 2.7
    expect(alice.textMessageCount).toBe(4)
    expect(alice.avgWordsPerMessage).toBe(3)
    expect(bob.avgWordsPerMessage).toBe(2.7)

    // 5. Blunt 1-line verdicts present
    expect(report.insights.initiator).toContain('Alice')
    expect(report.insights.initiator).toContain('100%')
    expect(report.insights.doubleText.length).toBeGreaterThan(10)
    expect(report.insights.replyDelay.length).toBeGreaterThan(10)
    expect(report.insights.messageDepth.length).toBeGreaterThan(10)
  })

  it('produces complete power-dynamics metrics for the sample drama chat', () => {
    const parsed = parseWhatsAppChat(SAMPLE_DRAMA_CHAT)
    const report = analyzeChat(parsed)

    expect(report.summary.totalMessages).toBe(60)
    expect(report.summary.participantCount).toBe(5)
    expect(report.summary.totalInitiations).toBeGreaterThanOrEqual(2)
    expect(report.summary.totalTensionEvents).toBeGreaterThan(5)
    expect(report.powerLead?.name).toBe('Riya Mehta')
    expect(report.dramaPeak).not.toBeNull()
    expect(report.hourlyReplyDelay).toHaveLength(24)
    expect(report.timeline.length).toBeGreaterThan(2)

    const totalShare = report.participants.reduce((sum, p) => sum + p.shareOfVoice, 0)
    expect(totalShare).toBeGreaterThan(99)
    expect(totalShare).toBeLessThan(101)

    const totalInitShare = report.participants.reduce((sum, p) => sum + p.initiatorShare, 0)
    expect(totalInitShare).toBeGreaterThan(99)
    expect(totalInitShare).toBeLessThan(101)

    // Group Politics Map (3+ people)
    expect(report.groupPolitics.isGroup).toBe(true)
    expect(report.groupPolitics.secretDuo).not.toBeNull()
    expect(report.groupPolitics.conversationKiller).not.toBeNull()
    expect(report.groupPolitics.topicController).not.toBeNull()

    // Wrapped Archetypes: all 5 signature archetypes assigned with 3 savage stats each
    const expectedArchetypes = new Set([
      'The Chaser',
      'The Midnight Overthinker',
      'The Breadcrumber',
      'The Dry Texter',
      'The Silent Lurker',
    ])
    const assignedArchetypes = new Set(report.participants.map((p) => p.archetype))
    expect(assignedArchetypes).toEqual(expectedArchetypes)
    for (const p of report.participants) {
      expect(p.savageStats).toHaveLength(3)
      expect(p.archetypeTagline.length).toBeGreaterThan(10)
    }
  })

  it('computes Secret Duo (<=10m), Conversation Killer (3h+ silence), Topic Control (5m burst), and 1-on-1 mode', () => {
    const groupRaw = [
      '10/05/2026, 01:10 - Maya: I literally cannot stop overthinking the entire presentation outline tonight because slide four feels weak',
      '10/05/2026, 01:12 - Arjun: Wait really? Let me pull up the deck right now!',
      '10/05/2026, 01:13 - Maya: Yes please, you always catch the formatting bugs fast.',
      '10/05/2026, 01:14 - Arjun: Checking slide 4 now, looks fine honestly.',
      '10/05/2026, 01:15 - Neil: ok',
      '10/05/2026, 05:00 - Maya: Anyone awake?', // 3h45m after Neil => Neil killed the conversation
      '10/05/2026, 05:01 - Arjun: Still here!',
      '10/05/2026, 05:02 - Neil: lol',
      '10/05/2026, 05:03 - Arjun: Pushing the updated version now.',
    ].join('\n')

    const groupReport = analyzeChat(parseWhatsAppChat(groupRaw))
    expect(groupReport.groupPolitics.isGroup).toBe(true)
    expect(groupReport.groupPolitics.secretDuo?.personA).toBe('Arjun')
    expect(groupReport.groupPolitics.secretDuo?.personB).toBe('Maya')
    expect(groupReport.groupPolitics.secretDuo?.mutualFastReplies).toBeGreaterThanOrEqual(3)

    // Neil caused the 3h+ silence gap from 01:15 -> 05:00
    expect(groupReport.groupPolitics.conversationKiller?.name).toBe('Neil')
    expect(groupReport.groupPolitics.conversationKiller?.unansweredCount).toBe(1)

    // Maya triggered replies at 05:01, 05:02, 05:03 (3 replies within 5m!)
    const maya = groupReport.participants.find((p) => p.name === 'Maya')!
    expect(maya.maxReplyBurst5m).toBe(3)
    expect(maya.midnightMessageCount).toBe(2)

    // Neil dry filler detection ("ok", "lol")
    const neil = groupReport.participants.find((p) => p.name === 'Neil')!
    expect(neil.dryFillerCount).toBe(2)
    expect(neil.dryFillerRatio).toBe(100)

    // 1-on-1 chat marks isGroup = false
    const dmReport = analyzeChat(
      parseWhatsAppChat(
        '10/05/2026, 10:00 - A: hey\n10/05/2026, 10:02 - B: hi there',
      ),
    )
    expect(dmReport.groupPolitics.isGroup).toBe(false)
  })
})
