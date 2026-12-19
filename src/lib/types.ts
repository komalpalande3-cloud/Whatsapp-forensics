export type ExportFormat = 'ios' | 'android' | 'unknown'

export type DateOrder = 'DMY' | 'MDY'

export interface ChatMessage {
  id: number
  timestamp: Date
  rawTimestamp: string
  sender: string | null
  content: string
  isSystem: boolean
  isMedia: boolean
  isDeleted: boolean
  wordCount: number
  isQuestion: boolean
  lineNumber: number
}

export interface ParsedChat {
  messages: ChatMessage[]
  userMessages: ChatMessage[]
  systemMessages: ChatMessage[]
  participants: string[]
  dateRange: {
    start: Date
    end: Date
  } | null
  detectedFormat: ExportFormat
  detectedDateOrder: DateOrder
  skippedLines: number
}

export type ParticipantArchetype =
  | 'The Midnight Overthinker'
  | 'The Breadcrumber'
  | 'The Dry Texter'
  | 'The Silent Lurker'
  | 'The Chaser'

export interface SavageStat {
  label: string
  value: string
  context: string
}

export interface ParticipantMetrics {
  name: string
  messageCount: number
  textMessageCount: number
  turnCount: number
  shareOfVoice: number // 0 - 100
  wordCount: number
  avgWordsPerMessage: number
  initiations: number
  initiatorShare: number // 0 - 100 share of all conversation starts (6h+ gap)
  consecutiveMessages: number
  doubleTextRatio: number // 0 - 100 % of messages sent consecutively before another replies
  doubleTextBursts: number
  questionsAsked: number
  medianResponseMinutes: number | null
  avgResponseMinutes: number | null
  unansweredCount: number // 3h+ total group silence after their turn ("Conversation Killer")
  ghostingRate: number // 0 - 100 % of turns followed by 3h+ silence
  maxReplyBurst5m: number // Highest count of other-sender replies within 5 min
  avgReplyBurst5m: number // Average other-sender replies within 5 min per turn
  totalRepliesTriggered5m: number
  midnightMessageCount: number // Messages sent 12 AM - 4 AM (00:00 - 03:59)
  midnightShare: number // 0 - 100 % of their messages sent 12 AM - 4 AM
  dryFillerCount: number
  dryFillerRatio: number // 0 - 100 % of text messages that are short fillers ("ok", "hmm", "lol", etc.)
  tensionScore: number // 0 - 100 normalized
  tensionEvents: number
  archetype: ParticipantArchetype
  archetypeTagline: string
  savageStats: SavageStat[]
}

export interface FastReplyCell {
  from: string
  to: string
  fastCount: number // Replies within 10 minutes
  totalCount: number // All cross-sender replies within 6 hours
  avgFastReplyMinutes: number | null
}

export interface SecretDuo {
  personA: string
  personB: string
  mutualFastReplies: number
  aToB: number
  bToA: number
  avgReplyMinutes: number | null
}

export interface GroupPoliticsReport {
  isGroup: boolean // true if 3+ participants
  matrix: FastReplyCell[]
  secretDuo: SecretDuo | null
  conversationKiller: ParticipantMetrics | null
  topicController: ParticipantMetrics | null
}

export interface HourlyReplyPoint {
  hour: number // 0 - 23
  label: string // "00", "01", ... "23"
  displayHour: string // "12 AM", "1 AM", ...
  avgReplyMinutes: number | null
  medianReplyMinutes: number | null
  replyCount: number
}

export interface PowerBalanceInsights {
  initiator: string
  doubleText: string
  replyDelay: string
  messageDepth: string
}

export interface ReplyEdge {
  from: string
  to: string
  count: number
  avgReplyMinutes: number
}

export interface TimelineBucket {
  label: string
  bucketKey: string
  totalMessages: number
  tensionEvents: number
  topSender: string | null
}

export interface AnalyticsSummary {
  totalMessages: number
  systemMessageCount: number
  participantCount: number
  totalWords: number
  totalInitiations: number
  spanDays: number
  dateRange: {
    start: Date
    end: Date
  } | null
  avgMessagesPerDay: number
  totalTensionEvents: number
  lateNightRatio: number // 0 - 100 (% messages sent between 23:00 and 04:59)
}

export interface AnalyticsReport {
  summary: AnalyticsSummary
  participants: ParticipantMetrics[]
  hourlyReplyDelay: HourlyReplyPoint[]
  replyMatrix: ReplyEdge[]
  groupPolitics: GroupPoliticsReport
  timeline: TimelineBucket[]
  insights: PowerBalanceInsights
  powerLead: ParticipantMetrics | null
  fastestResponder: ParticipantMetrics | null
  dramaPeak: TimelineBucket | null
}
