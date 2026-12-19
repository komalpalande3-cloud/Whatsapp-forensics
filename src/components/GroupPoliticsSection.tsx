import { Ghost, HeartHandshake, Zap } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { AnalyticsReport } from '../lib/types'

interface GroupPoliticsSectionProps {
  report: AnalyticsReport
}

function firstName(name: string): string {
  return name.split(' ')[0] || name
}

function formatMinutes(minutes: number | null): string {
  if (minutes === null) return '—'
  if (minutes < 1) return `${Math.round(minutes * 60)}s`
  return `${minutes.toFixed(1)}m`
}

export function GroupPoliticsSection({ report }: GroupPoliticsSectionProps) {
  const { participants, groupPolitics } = report
  const { isGroup, matrix, secretDuo, conversationKiller, topicController } = groupPolitics

  const cellLookup = new Map(matrix.map((cell) => [`${cell.from}\u0000${cell.to}`, cell]))
  const maxFast = Math.max(...matrix.map((c) => c.fastCount), 1)

  const byGhosting = [...participants].sort(
    (a, b) => b.unansweredCount - a.unansweredCount || b.ghostingRate - a.ghostingRate,
  )

  const topicData = [...participants]
    .sort((a, b) => b.maxReplyBurst5m - a.maxReplyBurst5m || b.avgReplyBurst5m - a.avgReplyBurst5m)
    .map((p) => ({
      name: firstName(p.name),
      fullName: p.name,
      peakBurst: p.maxReplyBurst5m,
      avgBurst: p.avgReplyBurst5m,
    }))

  const isSecretDuoPair = (a: string, b: string): boolean => {
    if (!secretDuo) return false
    return (
      (a === secretDuo.personA && b === secretDuo.personB) ||
      (a === secretDuo.personB && b === secretDuo.personA)
    )
  }

  return (
    <section aria-labelledby="group-politics-heading" className="space-y-5">
      <div className="flex flex-col gap-1 border-l-2 border-[#f59e0b] pl-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#f59e0b]">
            Section 02 · {isGroup ? 'Coalitions & Control' : '1-on-1 Dynamics'}
          </p>
          <h3
            id="group-politics-heading"
            className="mt-1 text-xl font-semibold tracking-tight text-[#f8fafc] sm:text-2xl"
          >
            {isGroup ? 'Group Politics Map' : 'Interaction Matrix'}
          </h3>
        </div>
        <p className="font-mono text-[11px] text-slate-500">
          ≤10m affinity · 3h+ silence · 5m reply burst
        </p>
      </div>

      {/* Reply-Affinity Matrix + Secret Duo */}
      <article className="min-w-0 overflow-hidden rounded-2xl border border-slate-800 bg-[#101624]">
        <div className="flex flex-col gap-4 border-b border-slate-800/80 p-4 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h4 className="text-sm font-semibold tracking-wide text-[#f8fafc]">
              Reply-Affinity Matrix
            </h4>
            <p className="mt-1 text-xs text-slate-400">
              Fast replies sent within <span className="font-mono text-slate-200">10 min</span>{' '}
              (row replies to column · avg reply speed shown underneath)
            </p>
          </div>

          {secretDuo && (
            <div className="inline-flex max-w-full flex-wrap items-center gap-3 rounded-xl border border-[#f59e0b]/40 bg-[#f59e0b]/[0.08] px-3.5 py-2.5 sm:px-4">
              <HeartHandshake className="h-4 w-4 shrink-0 text-[#f59e0b]" aria-hidden="true" />
              <div className="min-w-0 text-xs">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#f59e0b]">
                  {isGroup ? 'Secret Duo' : 'Fastest Loop'}
                </span>
                <p className="font-medium text-amber-50">
                  {firstName(secretDuo.personA)} ↔ {firstName(secretDuo.personB)}{' '}
                  <span className="font-mono text-[11px] text-amber-200/80">
                    ({secretDuo.mutualFastReplies} fast · {formatMinutes(secretDuo.avgReplyMinutes)} avg)
                  </span>
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="overflow-x-auto p-4 sm:p-6">
          <table className="w-full min-w-[460px] border-separate border-spacing-1.5 text-center">
            <thead>
              <tr>
                <th className="p-2 text-left font-mono text-[10px] uppercase tracking-wider text-slate-500">
                  Responder ↓ / To →
                </th>
                {participants.map((col) => (
                  <th
                    key={col.name}
                    className="p-2 font-mono text-[11px] font-medium text-slate-300"
                  >
                    {firstName(col.name)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {participants.map((row) => (
                <tr key={row.name}>
                  <th className="p-2 text-left text-xs font-medium text-slate-200">
                    {firstName(row.name)}
                  </th>
                  {participants.map((col) => {
                    if (row.name === col.name) {
                      return (
                        <td
                          key={col.name}
                          className="rounded-lg bg-slate-900/50 p-3 font-mono text-[11px] text-slate-600"
                        >
                          —
                        </td>
                      )
                    }

                    const cell = cellLookup.get(`${row.name}\u0000${col.name}`)
                    const count = cell?.fastCount ?? 0
                    const intensity = count / maxFast
                    const inDuo = isSecretDuoPair(row.name, col.name)

                    const bgColor =
                      count === 0
                        ? 'rgba(15, 23, 42, 0.55)'
                        : `rgba(16, 185, 129, ${(0.12 + intensity * 0.52).toFixed(2)})`

                    return (
                      <td
                        key={col.name}
                        title={`${row.name} replied to ${col.name}: ${count} times within 10m`}
                        style={{ backgroundColor: bgColor }}
                        className={[
                          'rounded-lg p-2.5 transition-colors',
                          inDuo
                            ? 'ring-2 ring-[#f59e0b]/80 ring-offset-1 ring-offset-[#101624]'
                            : 'ring-1 ring-slate-800/70',
                        ].join(' ')}
                      >
                        <div
                          className={[
                            'font-mono text-sm font-semibold tabular-nums',
                            count > 0 ? 'text-[#f8fafc]' : 'text-slate-600',
                          ].join(' ')}
                        >
                          {count}
                        </div>
                        <div
                          className={[
                            'mt-0.5 font-mono text-[10px] tabular-nums',
                            count > 0 ? 'text-emerald-100/80' : 'text-slate-700',
                          ].join(' ')}
                        >
                          {count > 0 ? formatMinutes(cell?.avgFastReplyMinutes ?? null) : '0m'}
                        </div>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="border-t border-[#10b981]/20 bg-[#10b981]/[0.05] px-5 py-3 text-xs text-emerald-100/95">
          <span className="mr-2 font-mono text-[10px] font-semibold uppercase tracking-widest text-[#10b981]">
            Verdict
          </span>
          {secretDuo
            ? `${firstName(secretDuo.personA)} and ${firstName(secretDuo.personB)} exchange ${secretDuo.mutualFastReplies} fast replies within 10 minutes (${secretDuo.aToB} ↔ ${secretDuo.bToA}) — strongest reflex loop in the chat.`
            : 'No sub-10-minute reply pairs detected yet.'}
        </div>
      </article>

      {/* Bottom row: Ghosting / Conversation Killer + Topic Control */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Ghosting / Ignored Rate */}
        <article className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-800 bg-[#101624]">
          <div className="p-4 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h4 className="flex items-center gap-2 text-sm font-semibold tracking-wide text-[#f8fafc]">
                  <Ghost className="h-4 w-4 text-[#f59e0b]" aria-hidden="true" />
                  Ghosting / Ignored Rate
                </h4>
                <p className="mt-1 text-xs text-slate-400">
                  Turns followed by <span className="font-mono text-slate-200">3+ hours</span> of
                  total {isGroup ? 'group' : 'chat'} silence (&ldquo;Conversation Killer&rdquo;)
                </p>
              </div>
              {conversationKiller && (
                <span className="shrink-0 rounded-full border border-[#f59e0b]/40 bg-[#f59e0b]/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-amber-200">
                  {firstName(conversationKiller.name)}
                </span>
              )}
            </div>

            <div className="mt-5 space-y-3.5">
              {byGhosting.map((p, idx) => {
                const isKiller = idx === 0 && p.unansweredCount > 0
                return (
                  <div key={p.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 font-medium text-slate-200">
                        {p.name}
                        {isKiller && (
                          <span className="rounded bg-[#f59e0b]/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-[#f59e0b]">
                            Killer
                          </span>
                        )}
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-slate-300">
                        <span className={isKiller ? 'font-semibold text-[#f59e0b]' : ''}>
                          {p.unansweredCount}
                        </span>{' '}
                        <span className="text-slate-500">({p.ghostingRate}% of turns)</span>
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900 ring-1 ring-slate-800/80">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(p.ghostingRate, 100)}%`,
                          backgroundColor: isKiller ? '#f59e0b' : '#475569',
                        }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="mt-auto border-t border-[#f59e0b]/20 bg-[#f59e0b]/[0.05] px-5 py-3 text-xs text-amber-100/95">
            <span className="mr-2 font-mono text-[10px] font-semibold uppercase tracking-widest text-[#f59e0b]">
              Verdict
            </span>
            {conversationKiller
              ? `${firstName(conversationKiller.name)} ends the room ${conversationKiller.unansweredCount} time${conversationKiller.unansweredCount === 1 ? '' : 's'} (${conversationKiller.ghostingRate}% of turns left on read for 3h+).`
              : 'Nobody left the chat hanging for 3+ hours.'}
          </div>
        </article>

        {/* Topic Control (5-min reply burst) */}
        <article className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-800 bg-[#101624]">
          <div className="p-4 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h4 className="flex items-center gap-2 text-sm font-semibold tracking-wide text-[#f8fafc]">
                  <Zap className="h-4 w-4 text-[#10b981]" aria-hidden="true" />
                  Topic Control
                </h4>
                <p className="mt-1 text-xs text-slate-400">
                  Replies triggered within <span className="font-mono text-slate-200">5 min</span>{' '}
                  of speaking (peak burst vs. turn avg)
                </p>
              </div>
              <div className="flex items-center gap-2.5 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-xs bg-[#10b981]" />
                  Peak
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-xs bg-[#f59e0b]" />
                  Avg
                </span>
              </div>
            </div>

            <div className="mt-5 h-52 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={topicData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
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
                    tick={{ fill: '#64748b', fontSize: 10 }}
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
                  <Bar
                    dataKey="peakBurst"
                    name="Peak 5m Burst"
                    fill="#10b981"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={30}
                  />
                  <Bar
                    dataKey="avgBurst"
                    name="Avg 5m Replies"
                    fill="#f59e0b"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={30}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="mt-auto border-t border-[#10b981]/20 bg-[#10b981]/[0.05] px-5 py-3 text-xs text-emerald-100/95">
            <span className="mr-2 font-mono text-[10px] font-semibold uppercase tracking-widest text-[#10b981]">
              Verdict
            </span>
            {topicController
              ? `${firstName(topicController.name)} commands the room — triggering up to ${topicController.maxReplyBurst5m} replies in 5 minutes (avg ${topicController.avgReplyBurst5m}/turn).`
              : 'No rapid 5-minute reply bursts detected.'}
          </div>
        </article>
      </div>
    </section>
  )
}
