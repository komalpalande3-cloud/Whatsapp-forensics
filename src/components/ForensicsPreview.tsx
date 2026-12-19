import { ArrowLeft, Crown, Flame, MessageSquare, Users } from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { AnalyticsReport, ParsedChat, ParticipantArchetype } from '../lib/types'
import { ArchetypeCardsSection } from './ArchetypeCardsSection'
import { EffortAsymmetrySection } from './EffortAsymmetrySection'
import { GroupPoliticsSection } from './GroupPoliticsSection'

interface ForensicsPreviewProps {
  sourceLabel: string
  parsed: ParsedChat
  report: AnalyticsReport
  onReset: () => void
}

function formatDateRange(start: Date, end: Date): string {
  const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }
  const s = start.toLocaleDateString('en-US', opts)
  const e = end.toLocaleDateString('en-US', opts)
  return s === e ? s : `${s} — ${e}`
}

function formatMinutes(minutes: number | null): string {
  if (minutes === null) return '—'
  if (minutes < 1) return `${Math.round(minutes * 60)}s`
  if (minutes < 60) return `${minutes.toFixed(1)}m`
  const hours = minutes / 60
  return `${hours.toFixed(1)}h`
}

function archetypeBadgeClass(archetype: ParticipantArchetype): string {
  switch (archetype) {
    case 'The Chaser':
      return 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
    case 'The Midnight Overthinker':
      return 'border-violet-400/35 bg-violet-500/10 text-violet-300'
    case 'The Breadcrumber':
      return 'border-amber-500/35 bg-amber-500/10 text-amber-300'
    case 'The Dry Texter':
      return 'border-sky-400/30 bg-sky-500/10 text-sky-300'
    case 'The Silent Lurker':
      return 'border-slate-600/60 bg-slate-800/70 text-slate-300'
  }
}

export function ForensicsPreview({
  sourceLabel,
  parsed,
  report,
  onReset,
}: ForensicsPreviewProps) {
  const { summary, participants, timeline, powerLead, dramaPeak } = report

  const shareData = participants.map((p) => ({
    name: p.name.split(' ')[0],
    fullName: p.name,
    share: p.shareOfVoice,
    messages: p.messageCount,
    initiations: p.initiations,
  }))

  return (
    <section className="mx-auto w-full max-w-6xl space-y-8">
      {/* Top dossier bar */}
      <div className="flex flex-col gap-4 border-b border-slate-800 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.18em] text-slate-400">
            <span className="inline-flex items-center gap-1.5 text-[#10b981]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#10b981]" />
              Decoded locally
            </span>
            <span className="text-slate-700">/</span>
            <span>{parsed.detectedFormat === 'unknown' ? 'text' : parsed.detectedFormat} export</span>
            {summary.dateRange && (
              <>
                <span className="text-slate-700">/</span>
                <span>{formatDateRange(summary.dateRange.start, summary.dateRange.end)}</span>
              </>
            )}
          </div>
          <h2 className="mt-2 text-2xl font-medium tracking-tight text-[#f8fafc] sm:text-3xl">
            {sourceLabel}
          </h2>
        </div>

        <button
          type="button"
          onClick={onReset}
          className="inline-flex cursor-pointer items-center gap-2 self-start rounded-lg border border-slate-700/80 bg-[#101624] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:bg-[#161f33] sm:self-auto"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Analyze another chat
        </button>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="min-w-0 rounded-xl border border-slate-800/90 bg-[#101624]/90 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 text-slate-400">
            <span className="font-mono text-[10px] uppercase tracking-wider sm:text-[11px]">Messages</span>
            <MessageSquare className="h-4 w-4 shrink-0 text-[#10b981]" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-2xl font-semibold tracking-tight text-[#f8fafc] tabular-nums sm:mt-3 sm:text-3xl">
            {summary.totalMessages.toLocaleString()}
          </p>
          <p className="mt-1 truncate font-mono text-[10px] text-slate-500 sm:text-[11px]">
            {summary.totalWords.toLocaleString()} words · {summary.systemMessageCount} system
          </p>
        </div>

        <div className="min-w-0 rounded-xl border border-slate-800/90 bg-[#101624]/90 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 text-slate-400">
            <span className="font-mono text-[10px] uppercase tracking-wider sm:text-[11px]">Active Voices</span>
            <Users className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-2xl font-semibold tracking-tight text-[#f8fafc] tabular-nums sm:mt-3 sm:text-3xl">
            {summary.participantCount}
          </p>
          <p className="mt-1 truncate font-mono text-[10px] text-slate-500 sm:text-[11px]">
            {summary.avgMessagesPerDay}/day across {summary.spanDays}d
          </p>
        </div>

        <div className="min-w-0 rounded-xl border border-slate-800/90 bg-[#101624]/90 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 text-slate-400">
            <span className="font-mono text-[10px] uppercase tracking-wider sm:text-[11px]">Power Lead</span>
            <Crown className="h-4 w-4 shrink-0 text-[#10b981]" aria-hidden="true" />
          </div>
          <p className="mt-2.5 truncate text-lg font-semibold tracking-tight text-[#f8fafc] sm:mt-3 sm:text-2xl">
            {powerLead ? powerLead.name : '—'}
          </p>
          <p className="mt-1.5 truncate font-mono text-[10px] text-[#10b981] sm:text-[11px]">
            {powerLead
              ? `${powerLead.shareOfVoice}% share · ${powerLead.initiations} starts`
              : 'Insufficient data'}
          </p>
        </div>

        <div className="min-w-0 rounded-xl border border-slate-800/90 bg-[#101624]/90 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 text-slate-400">
            <span className="font-mono text-[10px] uppercase tracking-wider sm:text-[11px]">Tension Spikes</span>
            <Flame className="h-4 w-4 shrink-0 text-[#f59e0b]" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-2xl font-semibold tracking-tight text-[#f8fafc] tabular-nums sm:mt-3 sm:text-3xl">
            {summary.totalTensionEvents}
          </p>
          <p className="mt-1 truncate font-mono text-[10px] text-[#f59e0b] sm:text-[11px]">
            {dramaPeak ? `Peak: ${dramaPeak.label}` : 'Low friction'}
          </p>
        </div>
      </div>

      {/* First Dashboard Section: Effort Asymmetry & Power Balance */}
      <EffortAsymmetrySection report={report} />

      {/* Flagship Feature 1: Group Politics Map / Interaction Matrix */}
      <GroupPoliticsSection report={report} />

      {/* Flagship Feature 2: Behavioral Archetype Wrapped Cards */}
      <ArchetypeCardsSection sourceLabel={sourceLabel} participants={participants} />

      {/* Charts grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="min-w-0 rounded-2xl border border-slate-800/90 bg-[#101624]/90 p-4 sm:p-6">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2 sm:gap-4">
            <div>
              <h3 className="text-base font-medium text-[#f8fafc]">Share of Voice</h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Message count vs. conversation initiations
              </p>
            </div>
            <div className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-wider text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-[#10b981]" />
                Messages
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-[#f59e0b]" />
                Starts
              </span>
            </div>
          </div>

          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={shareData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  axisLine={{ stroke: '#1e293b' }}
                  tickLine={false}
                  interval={0}
                  tickFormatter={(value: string) => (value.length > 8 ? `${value.slice(0, 7)}…` : value)}
                />
                <YAxis
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(148, 163, 184, 0.06)' }}
                  contentStyle={{
                    backgroundColor: '#0b0f19',
                    borderColor: '#334155',
                    borderRadius: '10px',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="messages" name="Messages" fill="#10b981" radius={[5, 5, 0, 0]} maxBarSize={36} />
                <Bar dataKey="initiations" name="Initiations" fill="#f59e0b" radius={[5, 5, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="min-w-0 rounded-2xl border border-slate-800/90 bg-[#101624]/90 p-4 sm:p-6">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2 sm:gap-4">
            <div>
              <h3 className="text-base font-medium text-[#f8fafc]">Activity &amp; Tension Timeline</h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Message volume paired with friction signals
              </p>
            </div>
            <div className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-wider text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-[#10b981]" />
                Volume
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-[#f59e0b]" />
                Tension
              </span>
            </div>
          </div>

          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <AreaChart data={timeline} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="volumeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="tensionGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  axisLine={{ stroke: '#1e293b' }}
                  tickLine={false}
                  interval="preserveStartEnd"
                  minTickGap={28}
                  padding={{ left: 6, right: 6 }}
                />
                <YAxis
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b0f19',
                    borderColor: '#334155',
                    borderRadius: '10px',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="totalMessages"
                  name="Messages"
                  stroke="#10b981"
                  strokeWidth={2}
                  fill="url(#volumeGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="tensionEvents"
                  name="Tension signals"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  fill="url(#tensionGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Editorial participant ledger */}
      <div className="overflow-hidden rounded-2xl border border-slate-800/90 bg-[#101624]/90">
        <div className="border-b border-slate-800 px-6 py-4">
          <h3 className="text-base font-medium text-[#f8fafc]">Participant Power Ledger</h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Ranked by share of voice · rule-based behavioral signals computed locally
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800/80 font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
                <th className="px-6 py-3 font-medium">Participant</th>
                <th className="px-4 py-3 font-medium">Archetype</th>
                <th className="px-4 py-3 text-right font-medium">Share</th>
                <th className="px-4 py-3 text-right font-medium">Avg Words</th>
                <th className="px-4 py-3 text-right font-medium">Starts</th>
                <th className="px-4 py-3 text-right font-medium">Double-Texts</th>
                <th className="px-6 py-3 text-right font-medium">Median Reply</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {participants.map((p) => (
                <tr key={p.name} className="transition-colors hover:bg-slate-800/30">
                  <td className="px-6 py-3.5 font-medium text-[#f8fafc]">{p.name}</td>
                  <td className="px-4 py-3.5">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[11px] ${archetypeBadgeClass(p.archetype)}`}
                    >
                      {p.archetype}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs text-emerald-300 tabular-nums">
                    {p.shareOfVoice}%
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-300 tabular-nums">
                    {p.avgWordsPerMessage}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-300 tabular-nums">
                    {p.initiations}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-300 tabular-nums">
                    {p.doubleTextBursts}
                  </td>
                  <td className="px-6 py-3.5 text-right font-mono text-xs text-amber-200/90 tabular-nums">
                    {formatMinutes(p.medianResponseMinutes)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
