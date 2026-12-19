import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { AnalyticsReport } from '../lib/types'

interface EffortAsymmetrySectionProps {
  report: AnalyticsReport
}

const SEGMENT_COLORS = ['#10b981', '#f59e0b', '#38bdf8', '#a78bfa', '#64748b']

function formatMinutes(minutes: number | null): string {
  if (minutes === null) return '—'
  if (minutes < 1) return `${Math.round(minutes * 60)}s`
  if (minutes >= 60) return `${(minutes / 60).toFixed(1)}h`
  return `${minutes.toFixed(1)}m`
}

function firstName(name: string): string {
  return name.split(' ')[0] || name
}

interface BluntVerdictProps {
  text: string
  tone?: 'emerald' | 'amber'
}

function BluntVerdict({ text, tone = 'amber' }: BluntVerdictProps) {
  return (
    <div
      className={[
        'mt-auto border-t px-5 py-3 text-xs leading-relaxed',
        tone === 'amber'
          ? 'border-[#f59e0b]/20 bg-[#f59e0b]/[0.05] text-amber-100/95'
          : 'border-[#10b981]/20 bg-[#10b981]/[0.05] text-emerald-100/95',
      ].join(' ')}
    >
      <span
        className={[
          'mr-2 font-mono text-[10px] font-semibold uppercase tracking-widest',
          tone === 'amber' ? 'text-[#f59e0b]' : 'text-[#10b981]',
        ].join(' ')}
      >
        Verdict
      </span>
      {text}
    </div>
  )
}

export function EffortAsymmetrySection({ report }: EffortAsymmetrySectionProps) {
  const { participants, hourlyReplyDelay, summary, insights } = report

  const byInitiator = [...participants].sort(
    (a, b) => b.initiatorShare - a.initiatorShare || b.initiations - a.initiations,
  )

  const byDoubleText = [...participants].sort(
    (a, b) => b.doubleTextRatio - a.doubleTextRatio || b.consecutiveMessages - a.consecutiveMessages,
  )

  const byReplySpeed = participants
    .filter((p) => p.medianResponseMinutes !== null)
    .sort((a, b) => (a.medianResponseMinutes ?? Infinity) - (b.medianResponseMinutes ?? Infinity))

  const byDepth = [...participants].sort((a, b) => b.avgWordsPerMessage - a.avgWordsPerMessage)

  const depthChartData = byDepth.map((p) => ({
    name: firstName(p.name),
    fullName: p.name,
    avgWords: p.avgWordsPerMessage,
    totalWords: p.wordCount,
  }))

  const hasHourlyReplies = hourlyReplyDelay.some((h) => h.replyCount > 0)

  return (
    <section aria-labelledby="effort-asymmetry-heading" className="space-y-5">
      <div className="flex flex-col gap-1 border-l-2 border-[#10b981] pl-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#10b981]">
            Section 01 · Behavioral Forensics
          </p>
          <h3
            id="effort-asymmetry-heading"
            className="mt-1 text-xl font-semibold tracking-tight text-[#f8fafc] sm:text-2xl"
          >
            Effort Asymmetry &amp; Power Balance
          </h3>
        </div>
        <p className="font-mono text-[11px] text-slate-500">
          6h silence threshold · sleep gaps excluded
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* 1. Conversation Initiator Score */}
        <article className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-800 bg-[#101624]">
          <div className="p-4 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h4 className="text-sm font-semibold tracking-wide text-[#f8fafc]">
                  Conversation Initiator Score
                </h4>
                <p className="mt-1 text-xs text-slate-400">
                  First message sent after a silence gap of 6+ hours
                </p>
              </div>
              <span className="shrink-0 rounded-md border border-slate-700/80 bg-[#0b0f19] px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-slate-400 tabular-nums">
                {summary.totalInitiations} starts
              </span>
            </div>

            {/* Combined segmented comparison bar */}
            <div
              className="mt-5 flex h-3.5 w-full overflow-hidden rounded-full bg-slate-900 ring-1 ring-slate-800"
              role="img"
              aria-label="Conversation initiator percentage comparison bar"
            >
              {byInitiator.map((p, idx) =>
                p.initiatorShare > 0 ? (
                  <div
                    key={p.name}
                    style={{
                      width: `${p.initiatorShare}%`,
                      backgroundColor: SEGMENT_COLORS[idx % SEGMENT_COLORS.length],
                    }}
                    title={`${p.name}: ${p.initiatorShare}% (${p.initiations} starts)`}
                    className="h-full border-r border-[#0b0f19] last:border-r-0 transition-all duration-300"
                  />
                ) : null,
              )}
            </div>

            {/* Individual participant bars */}
            <div className="mt-5 space-y-3">
              {byInitiator.map((p, idx) => {
                const color = SEGMENT_COLORS[idx % SEGMENT_COLORS.length]
                return (
                  <div key={p.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 font-medium text-slate-200">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: color }}
                        />
                        {p.name}
                      </span>
                      <span className="font-mono text-[11px] text-slate-300 tabular-nums">
                        {p.initiatorShare}%{' '}
                        <span className="text-slate-500">({p.initiations})</span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800/80">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${p.initiatorShare}%`, backgroundColor: color }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <BluntVerdict text={insights.initiator} tone="emerald" />
        </article>

        {/* 2. Double-Text Ratio */}
        <article className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-800 bg-[#101624]">
          <div className="p-4 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h4 className="text-sm font-semibold tracking-wide text-[#f8fafc]">
                  Double-Text Ratio
                </h4>
                <p className="mt-1 text-xs text-slate-400">
                  % of messages sent consecutively before another person replies
                </p>
              </div>
              <span className="shrink-0 rounded-md border border-slate-700/80 bg-[#0b0f19] px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                chasing vs. detached
              </span>
            </div>

            <div className="mt-6 space-y-4">
              {byDoubleText.map((p, idx) => {
                const isTop = idx === 0 && p.doubleTextRatio > 0
                return (
                  <div key={p.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-200">{p.name}</span>
                      <span
                        className={[
                          'font-mono text-xs font-semibold tabular-nums',
                          isTop ? 'text-[#f59e0b]' : 'text-slate-300',
                        ].join(' ')}
                      >
                        {p.doubleTextRatio}%{' '}
                        <span className="font-normal text-slate-500">
                          ({p.consecutiveMessages}/{p.messageCount})
                        </span>
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-900 ring-1 ring-slate-800/80">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(p.doubleTextRatio, 100)}%`,
                          backgroundColor: isTop ? '#f59e0b' : '#334155',
                        }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <BluntVerdict text={insights.doubleText} tone="amber" />
        </article>

        {/* 3. Median Reply-Delay Curve (0–23 hours) */}
        <article className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-800 bg-[#101624]">
          <div className="p-4 sm:p-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h4 className="text-sm font-semibold tracking-wide text-[#f8fafc]">
                  Median Reply-Delay Curve
                </h4>
                <p className="mt-1 text-xs text-slate-400">
                  Average &amp; median reply speed (min) by hour of day (0–23)
                </p>
              </div>
              <div className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-xs bg-[#10b981]" />
                  Avg
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-0.5 w-3 bg-[#f59e0b]" />
                  Median
                </span>
              </div>
            </div>

            {/* Per-participant median reply badges */}
            {byReplySpeed.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {byReplySpeed.map((p, idx) => (
                  <span
                    key={p.name}
                    className={[
                      'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-[11px] tabular-nums',
                      idx === 0
                        ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                        : idx === byReplySpeed.length - 1
                          ? 'border-amber-500/35 bg-amber-500/10 text-amber-300'
                          : 'border-slate-700/70 bg-[#0b0f19] text-slate-300',
                    ].join(' ')}
                  >
                    <span className="font-sans text-[11px] text-slate-400">{firstName(p.name)}</span>
                    <span className="font-semibold">{formatMinutes(p.medianResponseMinutes)}</span>
                  </span>
                ))}
              </div>
            )}

            <div className="mt-5 h-56 w-full min-w-0">
              {hasHourlyReplies ? (
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <ComposedChart
                    data={hourlyReplyDelay}
                    margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: '#64748b', fontSize: 10 }}
                      axisLine={{ stroke: '#1e293b' }}
                      tickLine={false}
                      interval="preserveStartEnd"
                      minTickGap={22}
                    />
                    <YAxis
                      tick={{ fill: '#64748b', fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      unit="m"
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
                      labelFormatter={(label) => `Hour ${label}:00`}
                      formatter={(value, name) => {
                        if (typeof value !== 'number') return ['No replies', String(name)]
                        return [`${value.toFixed(1)} min`, String(name)]
                      }}
                    />
                    <Bar
                      dataKey="avgReplyMinutes"
                      name="Avg Reply"
                      fill="#10b981"
                      fillOpacity={0.75}
                      radius={[3, 3, 0, 0]}
                      maxBarSize={14}
                    />
                    <Line
                      type="monotone"
                      dataKey="medianReplyMinutes"
                      name="Median Reply"
                      stroke="#f59e0b"
                      strokeWidth={2}
                      dot={{ r: 2.5, fill: '#f59e0b', strokeWidth: 0 }}
                      connectNulls
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-slate-800 text-xs text-slate-500">
                  No cross-sender replies within 6 hours detected.
                </div>
              )}
            </div>
          </div>

          <BluntVerdict text={insights.replyDelay} tone="emerald" />
        </article>

        {/* 4. Message Depth */}
        <article className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-800 bg-[#101624]">
          <div className="p-4 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h4 className="text-sm font-semibold tracking-wide text-[#f8fafc]">
                  Message Depth
                </h4>
                <p className="mt-1 text-xs text-slate-400">
                  Average words per text message (dry texters vs. paragraph writers)
                </p>
              </div>
              <span className="shrink-0 rounded-md border border-slate-700/80 bg-[#0b0f19] px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                words / msg
              </span>
            </div>

            <div className="mt-5 h-56 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart
                  data={depthChartData}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 6, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
                  <XAxis
                    type="number"
                    tick={{ fill: '#64748b', fontSize: 10 }}
                    axisLine={{ stroke: '#1e293b' }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={72}
                    tick={{ fill: '#cbd5e1', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(value: string) => (value.length > 9 ? `${value.slice(0, 8)}…` : value)}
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
                    formatter={(value, _name, item) => {
                      const total = item?.payload?.totalWords as number | undefined
                      return [
                        `${value} words/msg${total !== undefined ? ` (${total} total)` : ''}`,
                        'Depth',
                      ]
                    }}
                  />
                  <Bar dataKey="avgWords" radius={[0, 5, 5, 0]} maxBarSize={26}>
                    {depthChartData.map((entry, idx) => (
                      <Cell
                        key={entry.fullName}
                        fill={
                          idx === 0
                            ? '#10b981'
                            : idx === depthChartData.length - 1 && depthChartData.length > 1
                              ? '#f59e0b'
                              : '#475569'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <BluntVerdict text={insights.messageDepth} tone="amber" />
        </article>
      </div>
    </section>
  )
}
