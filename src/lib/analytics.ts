import type {
  AnalyticsReport,
  ChatMessage,
  FastReplyCell,
  GroupPoliticsReport,
  HourlyReplyPoint,
  ParsedChat,
  ParticipantArchetype,
  ParticipantMetrics,
  PowerBalanceInsights,
  ReplyEdge,
  SavageStat,
  SecretDuo,
  TimelineBucket,
} from './types'

const INITIATION_GAP_MS = 6 * 60 * 60 * 1000 // 6+ hours of silence starts a new conversation
const DOUBLE_TEXT_WINDOW_MS = 3 * 60 * 1000 // Burst counter: same sender within 3 minutes
const MAX_REPLY_WINDOW_MS = 6 * 60 * 60 * 1000 // Ignore gaps > 6 hours so sleep doesn't skew data
const FAST_REPLY_WINDOW_MS = 10 * 60 * 1000 // Reply-Affinity Matrix: replies within 10 minutes
const TOPIC_BURST_WINDOW_MS = 5 * 60 * 1000 // Topic Control: replies triggered within 5 minutes
const GHOSTING_SILENCE_MS = 3 * 60 * 60 * 1000 // Conversation Killer: 3+ hours of total silence

const TENSION_PHRASES: readonly RegExp[] = [
  /\b(?:whatever|fine|okay then|ok then|sure thing|interesting|anyway|actually|clearly|obviously)\b/i,
  /\b(?:always|never|literally|seriously|honestly|excuse me|not my fault|unbelievable|tired of)\b/i,
  /\b(?:you promised|last time|nobody|everyone else|drama|annoyed|rude|cancel|backing out|flake)\b/i,
  /\b(?:why didn'?t|did you even|forget it|never mind|leave it|drop it|wow just wow|k\.?)\b/i,
]

const DRY_FILLER_RE =
  /^(?:ok(?:ay)?|k+|hmm+|lol+|lmao+|haha+|hehe+|yup|yep|yeah|yea|sure|cool|nice|fine|done|paid|true|same|bet|nah|nope|idk|nvm|brb|thx|thanks|ty|gn|gm|\+1)[\s.!?👍👌😂🤣😅🙂🙃]*$/iu

function median(values: number[]): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2
  }
  return sorted[mid]
}

function mean(values: number[]): number | null {
  if (values.length === 0) return null
  return values.reduce((sum, val) => sum + val, 0) / values.length
}

function roundToOne(value: number): number {
  return Math.round(value * 10) / 10
}

function shortName(fullName: string): string {
  return fullName.split(' ')[0] || fullName
}

function formatHourDisplay(hour: number): string {
  if (hour === 0) return '12 AM'
  if (hour === 12) return '12 PM'
  return hour < 12 ? `${hour} AM` : `${hour - 12} PM`
}

function formatMinutesBrief(minutes: number | null): string {
  if (minutes === null) return '—'
  if (minutes < 1) return `${Math.round(minutes * 60)}s`
  if (minutes >= 60) return `${(minutes / 60).toFixed(1)}h`
  return `${roundToOne(minutes)}m`
}

function normalize(value: number, min: number, max: number): number {
  if (max <= min) return 0.5
  return Math.max(0, Math.min(1, (value - min) / (max - min)))
}

function isDryFillerMessage(msg: ChatMessage): boolean {
  if (msg.isMedia || msg.isDeleted) return false
  const trimmed = msg.content.trim()
  if (!trimmed) return false
  if (DRY_FILLER_RE.test(trimmed)) return true
  if (msg.wordCount === 1 && trimmed.length <= 5 && /^[a-z+]+[.!?]*$/i.test(trimmed)) {
    return DRY_FILLER_RE.test(trimmed)
  }
  return false
}

function countTensionSignals(msg: ChatMessage): number {
  if (msg.isMedia || msg.isDeleted || !msg.content) return 0

  let hits = 0
  for (const pattern of TENSION_PHRASES) {
    if (pattern.test(msg.content)) hits += 1
  }

  const capsWords = msg.content.match(/\b[A-Z]{4,}\b/g)
  if (capsWords && capsWords.length > 0) hits += 1

  if (/[!?]{2,}/.test(msg.content)) hits += 1

  return hits
}

function formatBucketKeyAndLabel(date: Date, useHourlyBuckets: boolean): { key: string; label: string } {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  if (useHourlyBuckets) {
    const hour = date.getHours()
    const bucketHour = Math.floor(hour / 6) * 6
    const hh = String(bucketHour).padStart(2, '0')
    const shortDate = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    const period =
      bucketHour === 0 ? '00h' : bucketHour === 6 ? '06h' : bucketHour === 12 ? '12h' : '18h'
    return {
      key: `${year}-${month}-${day}-${hh}`,
      label: `${shortDate} ${period}`,
    }
  }

  return {
    key: `${year}-${month}-${day}`,
    label: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
  }
}

type RawParticipantMetrics = Omit<
  ParticipantMetrics,
  'archetype' | 'archetypeTagline' | 'savageStats'
>

function buildArchetypeCopy(
  archetype: ParticipantArchetype,
  p: RawParticipantMetrics,
): { tagline: string; stats: SavageStat[] } {
  const replyStr = formatMinutesBrief(p.medianResponseMinutes)

  switch (archetype) {
    case 'The Midnight Overthinker':
      return {
        tagline:
          p.midnightShare > 0
            ? `Sleeps on nothing. Drops ${p.avgWordsPerMessage}-word essays after midnight.`
            : `Writes full memos while everyone else skims on mute.`,
        stats: [
          {
            label: '12AM–4AM Share',
            value: `${p.midnightShare}%`,
            context: `${p.midnightMessageCount} late-night texts`,
          },
          {
            label: 'Message Depth',
            value: `${p.avgWordsPerMessage}`,
            context: `${p.wordCount} total words typed`,
          },
          {
            label: 'Peak Reply Burst',
            value: `${p.maxReplyBurst5m}`,
            context: 'replies within 5 min',
          },
        ],
      }

    case 'The Chaser':
      return {
        tagline: `Starts ${p.initiatorShare}% of threads and still sends the follow-up before anyone answers.`,
        stats: [
          {
            label: 'Initiator Share',
            value: `${p.initiatorShare}%`,
            context: `${p.initiations} chats restarted`,
          },
          {
            label: 'Double-Text Ratio',
            value: `${p.doubleTextRatio}%`,
            context: `${p.consecutiveMessages} back-to-back texts`,
          },
          {
            label: 'Share of Voice',
            value: `${p.shareOfVoice}%`,
            context: `${p.messageCount} messages sent`,
          },
        ],
      }

    case 'The Breadcrumber':
      return {
        tagline: `Replies on their own business schedule (${replyStr}) — just enough to keep the thread alive.`,
        stats: [
          {
            label: 'Median Reply',
            value: replyStr,
            context: 'slowest pulse in the room',
          },
          {
            label: 'Message Depth',
            value: `${p.avgWordsPerMessage}`,
            context: 'words per message',
          },
          {
            label: 'Silence Kills',
            value: `${p.unansweredCount}`,
            context: `${p.ghostingRate}% turns left on read 3h+`,
          },
        ],
      }

    case 'The Dry Texter':
      return {
        tagline: `Allergic to paragraphs. Could turn a hostage negotiation into a 2-word reply.`,
        stats: [
          {
            label: 'Avg Words / Msg',
            value: `${p.avgWordsPerMessage}`,
            context: `${p.wordCount} words total`,
          },
          {
            label: 'Dry Filler Rate',
            value: `${p.dryFillerRatio}%`,
            context: `${p.dryFillerCount} "ok / sure / lol" texts`,
          },
          {
            label: 'Silence Kills',
            value: `${p.unansweredCount}`,
            context: '3h+ gaps after speaking',
          },
        ],
      }

    case 'The Silent Lurker':
      return {
        tagline: `Reads every single screenshot, reacts mentally, and clocks in only when necessary.`,
        stats: [
          {
            label: 'Share of Voice',
            value: `${p.shareOfVoice}%`,
            context: `only ${p.messageCount} messages`,
          },
          {
            label: 'Median Reply',
            value: replyStr,
            context: 'when they finally surface',
          },
          {
            label: 'Double-Text Ratio',
            value: `${p.doubleTextRatio}%`,
            context: 'zero chasing energy',
          },
        ],
      }
  }
}

function assignWrappedArchetypes(
  items: readonly RawParticipantMetrics[],
): ParticipantMetrics[] {
  if (items.length === 0) return []

  const isGroup = items.length >= 3

  const shares = items.map((p) => p.shareOfVoice)
  const depths = items.map((p) => p.avgWordsPerMessage)
  const words = items.map((p) => p.wordCount)
  const initShares = items.map((p) => p.initiatorShare)
  const doubleRatios = items.map((p) => p.doubleTextRatio)
  const midnightShares = items.map((p) => p.midnightShare)
  const dryRatios = items.map((p) => p.dryFillerRatio)
  const replies = items
    .map((p) => p.medianResponseMinutes)
    .filter((v): v is number => v !== null)

  const minShare = Math.min(...shares)
  const maxShare = Math.max(...shares)
  const minDepth = Math.min(...depths)
  const maxDepth = Math.max(...depths)
  const minWords = Math.min(...words)
  const maxWords = Math.max(...words)
  const minInit = Math.min(...initShares)
  const maxInit = Math.max(...initShares)
  const minDouble = Math.min(...doubleRatios)
  const maxDouble = Math.max(...doubleRatios)
  const minMidnight = Math.min(...midnightShares)
  const maxMidnight = Math.max(...midnightShares)
  const minDry = Math.min(...dryRatios)
  const maxDry = Math.max(...dryRatios)
  const minReply = replies.length > 0 ? Math.min(...replies) : 0
  const maxReply = replies.length > 0 ? Math.max(...replies) : 1

  const scoreFor = (p: RawParticipantMetrics, archetype: ParticipantArchetype): number => {
    const nShare = normalize(p.shareOfVoice, minShare, maxShare)
    const nDepth = normalize(p.avgWordsPerMessage, minDepth, maxDepth)
    const nWords = normalize(p.wordCount, minWords, maxWords)
    const nInit = normalize(p.initiatorShare, minInit, maxInit)
    const nDouble = normalize(p.doubleTextRatio, minDouble, maxDouble)
    const nMidnight = normalize(p.midnightShare, minMidnight, maxMidnight)
    const nDry = normalize(p.dryFillerRatio, minDry, maxDry)
    const nSlow = p.medianResponseMinutes !== null
      ? normalize(p.medianResponseMinutes, minReply, maxReply)
      : 0.4

    switch (archetype) {
      case 'The Chaser':
        return 0.52 * nInit + 0.38 * nDouble + 0.1 * nShare
      case 'The Midnight Overthinker': {
        // Favor genuine 12 AM - 4 AM presence when present; otherwise highest word-heavy thinker.
        const midnightBoost = maxMidnight > 0 ? nMidnight * 0.65 : nDepth * 0.5
        return midnightBoost + 0.25 * nWords + 0.1 * nDepth
      }
      case 'The Silent Lurker':
        return isGroup ? 1 - nShare : -1
      case 'The Dry Texter':
        return 0.55 * (1 - nDepth) + 0.45 * nDry
      case 'The Breadcrumber':
        return 0.55 * nSlow + 0.3 * (1 - nDepth) + 0.15 * (p.initiations > 0 ? 1 : nShare)
    }
  }

  const orderedRoles: ParticipantArchetype[] = isGroup
    ? [
        'The Chaser',
        'The Silent Lurker',
        'The Midnight Overthinker',
        'The Dry Texter',
        'The Breadcrumber',
      ]
    : [
        'The Chaser',
        'The Midnight Overthinker',
        'The Dry Texter',
        'The Breadcrumber',
      ]

  const assigned = new Map<string, ParticipantArchetype>()
  const usedParticipants = new Set<string>()

  // First pass: give each signature role to its strongest distinct match (for up to 5 people).
  for (const role of orderedRoles) {
    const candidates = items.filter((p) => !usedParticipants.has(p.name))
    if (candidates.length === 0) break

    let best = candidates[0]
    let bestScore = scoreFor(best, role)
    for (let i = 1; i < candidates.length; i += 1) {
      const candidate = candidates[i]
      const candidateScore = scoreFor(candidate, role)
      if (candidateScore > bestScore) {
        best = candidate
        bestScore = candidateScore
      }
    }

    if (bestScore >= 0) {
      assigned.set(best.name, role)
      usedParticipants.add(best.name)
    }
  }

  // Fallback for groups larger than 5: assign each remaining person their highest-scoring archetype.
  for (const p of items) {
    if (assigned.has(p.name)) continue
    let bestRole: ParticipantArchetype = orderedRoles[0]
    let bestScore = -Infinity
    for (const role of orderedRoles) {
      const sc = scoreFor(p, role)
      if (sc > bestScore) {
        bestScore = sc
        bestRole = role
      }
    }
    assigned.set(p.name, bestRole)
  }

  return items.map((p) => {
    const archetype = assigned.get(p.name) ?? 'The Breadcrumber'
    const { tagline, stats } = buildArchetypeCopy(archetype, p)
    return {
      ...p,
      archetype,
      archetypeTagline: tagline,
      savageStats: stats,
    }
  })
}

function buildInsights(
  participants: readonly ParticipantMetrics[],
  hourlyReplyDelay: readonly HourlyReplyPoint[],
  totalInitiations: number,
): PowerBalanceInsights {
  if (participants.length === 0) {
    return {
      initiator: 'Not enough data to measure conversation initiations.',
      doubleText: 'Not enough data to measure double-texting.',
      replyDelay: 'Not enough reply pairs within 6 hours.',
      messageDepth: 'Not enough text messages to compare depth.',
    }
  }

  const fairShare = 100 / participants.length

  const topInitiator = [...participants].sort(
    (a, b) => b.initiatorShare - a.initiatorShare || b.initiations - a.initiations,
  )[0]
  let initiator = 'No 6h+ silence gaps detected yet.'
  if (totalInitiations > 0 && topInitiator) {
    const pct = Math.round(topInitiator.initiatorShare)
    if (participants.length === 1) {
      initiator = `${shortName(topInitiator.name)} sent all ${totalInitiations} opening messages.`
    } else if (topInitiator.initiatorShare >= Math.max(55, fairShare * 1.5)) {
      initiator = `${shortName(topInitiator.name)} initiates ${pct}% of conversations — clear effort imbalance.`
    } else if (topInitiator.initiatorShare >= fairShare * 1.25) {
      initiator = `${shortName(topInitiator.name)} starts ${pct}% of threads — quietly carrying the momentum.`
    } else {
      initiator = `Conversation restarts are fairly even (${shortName(topInitiator.name)} leads at ${pct}%).`
    }
  }

  const byDoubleText = [...participants].sort((a, b) => b.doubleTextRatio - a.doubleTextRatio)
  const topChaser = byDoubleText[0]
  const coolest = byDoubleText[byDoubleText.length - 1]
  let doubleText = 'No consecutive double-texts detected.'
  if (topChaser && topChaser.doubleTextRatio > 0) {
    const topPct = Math.round(topChaser.doubleTextRatio)
    if (participants.length > 1 && coolest && coolest.name !== topChaser.name) {
      const lowPct = Math.round(coolest.doubleTextRatio)
      if (topPct - lowPct >= 15) {
        doubleText = `${shortName(topChaser.name)} double-texts ${topPct}% of the time while ${shortName(coolest.name)} sits back at ${lowPct}%.`
      } else {
        doubleText = `${shortName(topChaser.name)} leads double-texting (${topPct}%), close to ${shortName(coolest.name)} (${lowPct}%).`
      }
    } else {
      doubleText = `${shortName(topChaser.name)} sends ${topPct}% of messages back-to-back before a reply.`
    }
  }

  const responders = participants
    .filter((p): p is ParticipantMetrics & { medianResponseMinutes: number } => p.medianResponseMinutes !== null)
    .sort((a, b) => a.medianResponseMinutes - b.medianResponseMinutes)
  const activeHours = hourlyReplyDelay.filter(
    (h): h is HourlyReplyPoint & { avgReplyMinutes: number } => h.avgReplyMinutes !== null,
  )
  const slowestHour =
    activeHours.length > 0
      ? [...activeHours].sort((a, b) => b.avgReplyMinutes - a.avgReplyMinutes)[0]
      : null

  let replyDelay = 'Not enough cross-sender replies within 6 hours to plot delay.'
  if (responders.length >= 2) {
    const fastest = responders[0]
    const slowest = responders[responders.length - 1]
    const ratio = fastest.medianResponseMinutes > 0
      ? slowest.medianResponseMinutes / fastest.medianResponseMinutes
      : 0
    if (ratio >= 2) {
      replyDelay = `${shortName(fastest.name)} replies in ${formatMinutesBrief(fastest.medianResponseMinutes)} vs. ${shortName(slowest.name)} in ${formatMinutesBrief(slowest.medianResponseMinutes)} — sharp urgency gap.`
    } else if (slowestHour) {
      replyDelay = `Median replies span ${formatMinutesBrief(fastest.medianResponseMinutes)}–${formatMinutesBrief(slowest.medianResponseMinutes)}, slowest around ${slowestHour.displayHour}.`
    } else {
      replyDelay = `${shortName(fastest.name)} is fastest at ${formatMinutesBrief(fastest.medianResponseMinutes)} median reply.`
    }
  } else if (responders.length === 1) {
    replyDelay = `Median reply time is ${formatMinutesBrief(responders[0].medianResponseMinutes)}${slowestHour ? `, peaking around ${slowestHour.displayHour}` : ''}.`
  }

  const byDepth = [...participants].sort((a, b) => b.avgWordsPerMessage - a.avgWordsPerMessage)
  const deepest = byDepth[0]
  const driest = byDepth[byDepth.length - 1]
  let messageDepth = 'No text messages available to measure depth.'
  if (deepest && deepest.avgWordsPerMessage > 0) {
    if (participants.length > 1 && driest && driest.name !== deepest.name) {
      const gap = deepest.avgWordsPerMessage - driest.avgWordsPerMessage
      if (gap >= 4) {
        messageDepth = `${shortName(deepest.name)} writes ${deepest.avgWordsPerMessage} words/msg while ${shortName(driest.name)} drops ${driest.avgWordsPerMessage} — clear text-effort gap.`
      } else {
        messageDepth = `Message length stays tight: ${shortName(deepest.name)} (${deepest.avgWordsPerMessage}) vs. ${shortName(driest.name)} (${driest.avgWordsPerMessage} words/msg).`
      }
    } else {
      messageDepth = `${shortName(deepest.name)} averages ${deepest.avgWordsPerMessage} words per text message.`
    }
  }

  return { initiator, doubleText, replyDelay, messageDepth }
}

/**
 * Computes power-dynamics, effort asymmetry, group politics, wrapped archetypes,
 * and tension metrics from a parsed WhatsApp chat.
 */
export function analyzeChat(parsed: ParsedChat): AnalyticsReport {
  const { userMessages, systemMessages, participants, dateRange } = parsed

  const emptyHours: HourlyReplyPoint[] = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    label: String(hour).padStart(2, '0'),
    displayHour: formatHourDisplay(hour),
    avgReplyMinutes: null,
    medianReplyMinutes: null,
    replyCount: 0,
  }))

  const emptyPolitics: GroupPoliticsReport = {
    isGroup: participants.length >= 3,
    matrix: [],
    secretDuo: null,
    conversationKiller: null,
    topicController: null,
  }

  if (userMessages.length === 0 || participants.length === 0) {
    return {
      summary: {
        totalMessages: 0,
        systemMessageCount: systemMessages.length,
        participantCount: 0,
        totalWords: 0,
        totalInitiations: 0,
        spanDays: 0,
        dateRange,
        avgMessagesPerDay: 0,
        totalTensionEvents: 0,
        lateNightRatio: 0,
      },
      participants: [],
      hourlyReplyDelay: emptyHours,
      replyMatrix: [],
      groupPolitics: emptyPolitics,
      timeline: [],
      insights: buildInsights([], emptyHours, 0),
      powerLead: null,
      fastestResponder: null,
      dramaPeak: null,
    }
  }

  const spanMs = dateRange ? Math.max(dateRange.end.getTime() - dateRange.start.getTime(), 0) : 0
  const spanDays = Math.max(1, Math.ceil(spanMs / (24 * 60 * 60 * 1000)))
  const useHourlyBuckets = spanDays <= 5

  interface Acc {
    messageCount: number
    textMessageCount: number
    turnCount: number
    wordCount: number
    initiations: number
    consecutiveMessages: number
    doubleTextBursts: number
    questionsAsked: number
    responseMinutes: number[]
    unansweredCount: number
    maxReplyBurst5m: number
    totalRepliesTriggered5m: number
    midnightMessageCount: number
    dryFillerCount: number
    tensionRaw: number
    tensionEvents: number
  }

  const statsMap = new Map<string, Acc>()
  for (const name of participants) {
    statsMap.set(name, {
      messageCount: 0,
      textMessageCount: 0,
      turnCount: 0,
      wordCount: 0,
      initiations: 0,
      consecutiveMessages: 0,
      doubleTextBursts: 0,
      questionsAsked: 0,
      responseMinutes: [],
      unansweredCount: 0,
      maxReplyBurst5m: 0,
      totalRepliesTriggered5m: 0,
      midnightMessageCount: 0,
      dryFillerCount: 0,
      tensionRaw: 0,
      tensionEvents: 0,
    })
  }

  const hourlyBuckets: number[][] = Array.from({ length: 24 }, () => [])
  const replyMap = new Map<
    string,
    { from: string; to: string; count: number; totalMinutes: number; fastCount: number; fastTotalMinutes: number }
  >()
  const bucketMap = new Map<
    string,
    { label: string; bucketKey: string; totalMessages: number; tensionEvents: number; senderCounts: Map<string, number> }
  >()

  let totalWords = 0
  let totalInitiations = 0
  let totalTensionEvents = 0
  let lateNightCount = 0

  for (let i = 0; i < userMessages.length; i += 1) {
    const msg = userMessages[i]
    const sender = msg.sender as string
    const acc = statsMap.get(sender)
    if (!acc) continue

    const prev = i > 0 ? userMessages[i - 1] : null
    const next = i < userMessages.length - 1 ? userMessages[i + 1] : null
    const gapFromPrev = prev ? msg.timestamp.getTime() - prev.timestamp.getTime() : Infinity
    const gapToNext = next ? next.timestamp.getTime() - msg.timestamp.getTime() : Infinity

    acc.messageCount += 1
    if (!msg.isMedia && !msg.isDeleted) {
      acc.textMessageCount += 1
      if (isDryFillerMessage(msg)) {
        acc.dryFillerCount += 1
      }
    }
    acc.wordCount += msg.wordCount
    totalWords += msg.wordCount

    if (msg.isQuestion) acc.questionsAsked += 1

    const hour = msg.timestamp.getHours()
    if (hour >= 23 || hour < 5) lateNightCount += 1
    if (hour >= 0 && hour < 4) acc.midnightMessageCount += 1

    // Conversation initiation: first message or after >= 6h silence gap
    if (!prev || gapFromPrev >= INITIATION_GAP_MS) {
      acc.initiations += 1
      totalInitiations += 1
    }

    // Double-texting: consecutive message by the same person before someone else replies
    if (prev && prev.sender === sender) {
      acc.consecutiveMessages += 1

      if (gapFromPrev <= DOUBLE_TEXT_WINDOW_MS) {
        const prevPrev = i > 1 ? userMessages[i - 2] : null
        const wasAlreadyBursting =
          prevPrev !== null &&
          prevPrev.sender === sender &&
          prev.timestamp.getTime() - prevPrev.timestamp.getTime() <= DOUBLE_TEXT_WINDOW_MS
        if (!wasAlreadyBursting) {
          acc.doubleTextBursts += 1
        }
      }
    }

    // Reply delay (cross-sender, ignoring gaps > 6h) & Reply-Affinity Matrix (<= 10m)
    if (prev && prev.sender && prev.sender !== sender && gapFromPrev >= 0 && gapFromPrev <= MAX_REPLY_WINDOW_MS) {
      const replyMinutes = gapFromPrev / 60000
      const isFastReply = gapFromPrev <= FAST_REPLY_WINDOW_MS
      acc.responseMinutes.push(replyMinutes)
      hourlyBuckets[hour].push(replyMinutes)

      const edgeKey = `${sender}\u0000${prev.sender}`
      const existing = replyMap.get(edgeKey)
      if (existing) {
        existing.count += 1
        existing.totalMinutes += replyMinutes
        if (isFastReply) {
          existing.fastCount += 1
          existing.fastTotalMinutes += replyMinutes
        }
      } else {
        replyMap.set(edgeKey, {
          from: sender,
          to: prev.sender,
          count: 1,
          totalMinutes: replyMinutes,
          fastCount: isFastReply ? 1 : 0,
          fastTotalMinutes: isFastReply ? replyMinutes : 0,
        })
      }
    }

    // Turn-end metrics: Ghosting / Conversation Killer (3h+ silence) & Topic Control (5m reply burst)
    const isLastInTurn = !next || next.sender !== sender
    if (isLastInTurn) {
      acc.turnCount += 1

      if (next !== null && gapToNext >= GHOSTING_SILENCE_MS) {
        acc.unansweredCount += 1
      }

      // Count replies from OTHER participants within 5 minutes of speaking
      let burst5m = 0
      const turnEndTs = msg.timestamp.getTime()
      for (let j = i + 1; j < userMessages.length; j += 1) {
        const follower = userMessages[j]
        if (follower.timestamp.getTime() - turnEndTs > TOPIC_BURST_WINDOW_MS) break
        if (follower.sender && follower.sender !== sender) {
          burst5m += 1
        }
      }
      acc.totalRepliesTriggered5m += burst5m
      if (burst5m > acc.maxReplyBurst5m) {
        acc.maxReplyBurst5m = burst5m
      }
    }

    // Tension / conflict event scoring
    const signalCount = countTensionSignals(msg)
    const isRapidEscalation =
      prev !== null && prev.sender !== sender && gapFromPrev <= 60 * 1000 && signalCount > 0
    const isTensionEvent = signalCount >= 1
    if (isTensionEvent) {
      acc.tensionEvents += 1
      acc.tensionRaw += signalCount + (isRapidEscalation ? 1 : 0)
      totalTensionEvents += 1
    }

    // Timeline bucketing
    const { key, label } = formatBucketKeyAndLabel(msg.timestamp, useHourlyBuckets)
    let bucket = bucketMap.get(key)
    if (!bucket) {
      bucket = {
        label,
        bucketKey: key,
        totalMessages: 0,
        tensionEvents: 0,
        senderCounts: new Map<string, number>(),
      }
      bucketMap.set(key, bucket)
    }
    bucket.totalMessages += 1
    if (isTensionEvent) bucket.tensionEvents += 1
    bucket.senderCounts.set(sender, (bucket.senderCounts.get(sender) ?? 0) + 1)
  }

  const maxRawTension = Math.max(
    ...Array.from(statsMap.values()).map((acc) => acc.tensionRaw / Math.max(acc.messageCount, 1)),
    0.001,
  )

  const interimParticipants: RawParticipantMetrics[] = participants.map((name) => {
    const acc = statsMap.get(name)!
    const medianReply = median(acc.responseMinutes)
    const avgReply = mean(acc.responseMinutes)
    const tensionDensity = acc.tensionRaw / Math.max(acc.messageCount, 1)
    const depthDenominator = acc.textMessageCount > 0 ? acc.textMessageCount : acc.messageCount

    return {
      name,
      messageCount: acc.messageCount,
      textMessageCount: acc.textMessageCount,
      turnCount: acc.turnCount,
      shareOfVoice: roundToOne((acc.messageCount / userMessages.length) * 100),
      wordCount: acc.wordCount,
      avgWordsPerMessage: depthDenominator > 0 ? roundToOne(acc.wordCount / depthDenominator) : 0,
      initiations: acc.initiations,
      initiatorShare: totalInitiations > 0 ? roundToOne((acc.initiations / totalInitiations) * 100) : 0,
      consecutiveMessages: acc.consecutiveMessages,
      doubleTextRatio: acc.messageCount > 0 ? roundToOne((acc.consecutiveMessages / acc.messageCount) * 100) : 0,
      doubleTextBursts: acc.doubleTextBursts,
      questionsAsked: acc.questionsAsked,
      medianResponseMinutes: medianReply !== null ? roundToOne(medianReply) : null,
      avgResponseMinutes: avgReply !== null ? roundToOne(avgReply) : null,
      unansweredCount: acc.unansweredCount,
      ghostingRate: acc.turnCount > 0 ? roundToOne((acc.unansweredCount / acc.turnCount) * 100) : 0,
      maxReplyBurst5m: acc.maxReplyBurst5m,
      avgReplyBurst5m: acc.turnCount > 0 ? roundToOne(acc.totalRepliesTriggered5m / acc.turnCount) : 0,
      totalRepliesTriggered5m: acc.totalRepliesTriggered5m,
      midnightMessageCount: acc.midnightMessageCount,
      midnightShare: acc.messageCount > 0 ? roundToOne((acc.midnightMessageCount / acc.messageCount) * 100) : 0,
      dryFillerCount: acc.dryFillerCount,
      dryFillerRatio: acc.textMessageCount > 0 ? roundToOne((acc.dryFillerCount / acc.textMessageCount) * 100) : 0,
      tensionScore: acc.tensionEvents > 0 ? Math.round((tensionDensity / maxRawTension) * 100) : 0,
      tensionEvents: acc.tensionEvents,
    }
  })

  const participantMetrics: ParticipantMetrics[] = assignWrappedArchetypes(interimParticipants).sort(
    (a, b) => b.messageCount - a.messageCount || a.name.localeCompare(b.name),
  )

  const hourlyReplyDelay: HourlyReplyPoint[] = hourlyBuckets.map((values, hour) => {
    const avgVal = mean(values)
    const medVal = median(values)
    return {
      hour,
      label: String(hour).padStart(2, '0'),
      displayHour: formatHourDisplay(hour),
      avgReplyMinutes: avgVal !== null ? roundToOne(avgVal) : null,
      medianReplyMinutes: medVal !== null ? roundToOne(medVal) : null,
      replyCount: values.length,
    }
  })

  const replyMatrix: ReplyEdge[] = Array.from(replyMap.values())
    .map((edge) => ({
      from: edge.from,
      to: edge.to,
      count: edge.count,
      avgReplyMinutes: roundToOne(edge.totalMinutes / edge.count),
    }))
    .sort((a, b) => b.count - a.count)

  // Group Politics Matrix (replies within 10 minutes) + Secret Duo
  const fastMatrix: FastReplyCell[] = []
  const duoAccMap = new Map<
    string,
    { personA: string; personB: string; aToB: number; bToA: number; fastTotalMin: number; fastTotalCount: number }
  >()

  for (const from of participants) {
    for (const to of participants) {
      if (from === to) continue
      const edge = replyMap.get(`${from}\u0000${to}`)
      const fastCount = edge?.fastCount ?? 0
      const totalCount = edge?.count ?? 0
      const avgFastReplyMinutes =
        edge && edge.fastCount > 0 ? roundToOne(edge.fastTotalMinutes / edge.fastCount) : null

      fastMatrix.push({ from, to, fastCount, totalCount, avgFastReplyMinutes })

      if (fastCount > 0) {
        const [personA, personB] = [from, to].sort((a, b) => a.localeCompare(b))
        const pairKey = `${personA}\u0000${personB}`
        let duo = duoAccMap.get(pairKey)
        if (!duo) {
          duo = { personA, personB, aToB: 0, bToA: 0, fastTotalMin: 0, fastTotalCount: 0 }
          duoAccMap.set(pairKey, duo)
        }
        if (from === personA) duo.aToB += fastCount
        else duo.bToA += fastCount
        duo.fastTotalMin += edge!.fastTotalMinutes
        duo.fastTotalCount += fastCount
      }
    }
  }

  let secretDuo: SecretDuo | null = null
  const duoCandidates = Array.from(duoAccMap.values()).sort((a, b) => {
    const mutualDiff = b.fastTotalCount - a.fastTotalCount
    if (mutualDiff !== 0) return mutualDiff
    const avgA = a.fastTotalMin / Math.max(a.fastTotalCount, 1)
    const avgB = b.fastTotalMin / Math.max(b.fastTotalCount, 1)
    return avgA - avgB
  })
  if (duoCandidates.length > 0) {
    const top = duoCandidates[0]
    secretDuo = {
      personA: top.personA,
      personB: top.personB,
      mutualFastReplies: top.fastTotalCount,
      aToB: top.aToB,
      bToA: top.bToA,
      avgReplyMinutes: top.fastTotalCount > 0 ? roundToOne(top.fastTotalMin / top.fastTotalCount) : null,
    }
  }

  const conversationKiller =
    participantMetrics
      .filter((p) => p.unansweredCount > 0)
      .sort((a, b) => b.unansweredCount - a.unansweredCount || b.ghostingRate - a.ghostingRate)[0] ??
    null

  const topicController =
    participantMetrics
      .filter((p) => p.maxReplyBurst5m > 0)
      .sort(
        (a, b) =>
          b.maxReplyBurst5m - a.maxReplyBurst5m ||
          b.avgReplyBurst5m - a.avgReplyBurst5m ||
          b.totalRepliesTriggered5m - a.totalRepliesTriggered5m,
      )[0] ?? null

  const groupPolitics: GroupPoliticsReport = {
    isGroup: participants.length >= 3,
    matrix: fastMatrix,
    secretDuo,
    conversationKiller,
    topicController,
  }

  const timeline: TimelineBucket[] = Array.from(bucketMap.values())
    .sort((a, b) => a.bucketKey.localeCompare(b.bucketKey))
    .map((bucket) => {
      let topSender: string | null = null
      let topCount = -1
      for (const [sender, count] of bucket.senderCounts.entries()) {
        if (count > topCount) {
          topCount = count
          topSender = sender
        }
      }
      return {
        label: bucket.label,
        bucketKey: bucket.bucketKey,
        totalMessages: bucket.totalMessages,
        tensionEvents: bucket.tensionEvents,
        topSender,
      }
    })

  const insights = buildInsights(participantMetrics, hourlyReplyDelay, totalInitiations)
  const powerLead = participantMetrics[0] ?? null
  const fastestResponder =
    participantMetrics
      .filter((p) => p.medianResponseMinutes !== null)
      .sort((a, b) => (a.medianResponseMinutes ?? Infinity) - (b.medianResponseMinutes ?? Infinity))[0] ??
    null
  const dramaPeak =
    timeline.length > 0
      ? [...timeline].sort(
          (a, b) => b.tensionEvents - a.tensionEvents || b.totalMessages - a.totalMessages,
        )[0]
      : null

  return {
    summary: {
      totalMessages: userMessages.length,
      systemMessageCount: systemMessages.length,
      participantCount: participants.length,
      totalWords,
      totalInitiations,
      spanDays,
      dateRange,
      avgMessagesPerDay: roundToOne(userMessages.length / spanDays),
      totalTensionEvents,
      lateNightRatio: roundToOne((lateNightCount / userMessages.length) * 100),
    },
    participants: participantMetrics,
    hourlyReplyDelay,
    replyMatrix,
    groupPolitics,
    timeline,
    insights,
    powerLead,
    fastestResponder,
    dramaPeak,
  }
}
