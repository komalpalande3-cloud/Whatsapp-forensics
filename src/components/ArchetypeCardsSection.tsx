import { useRef, useState } from 'react'
import { toPng } from 'html-to-image'
import {
  Check,
  Download,
  Eye,
  Flame,
  Loader2,
  MessageSquareOff,
  Moon,
  Timer,
} from 'lucide-react'
import type { ParticipantArchetype, ParticipantMetrics } from '../lib/types'

interface ArchetypeCardsSectionProps {
  sourceLabel: string
  participants: ParticipantMetrics[]
}

interface ArchetypeTheme {
  accentHex: string
  badgeClass: string
  glowClass: string
  gradient: string
  icon: typeof Moon
  code: string
}

const ARCHETYPE_THEMES: Record<ParticipantArchetype, ArchetypeTheme> = {
  'The Chaser': {
    accentHex: '#10b981',
    badgeClass: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200',
    glowClass: 'border-emerald-500/35',
    gradient:
      'radial-gradient(circle at 85% 12%, rgba(16, 185, 129, 0.22), transparent 52%), radial-gradient(circle at 10% 90%, rgba(16, 185, 129, 0.08), transparent 45%)',
    icon: Flame,
    code: 'CF-01',
  },
  'The Midnight Overthinker': {
    accentHex: '#a78bfa',
    badgeClass: 'border-violet-400/40 bg-violet-500/15 text-violet-200',
    glowClass: 'border-violet-400/30',
    gradient:
      'radial-gradient(circle at 85% 12%, rgba(139, 92, 246, 0.24), transparent 52%), radial-gradient(circle at 12% 88%, rgba(245, 158, 11, 0.08), transparent 45%)',
    icon: Moon,
    code: 'CF-02',
  },
  'The Breadcrumber': {
    accentHex: '#f59e0b',
    badgeClass: 'border-amber-500/40 bg-amber-500/15 text-amber-200',
    glowClass: 'border-amber-500/35',
    gradient:
      'radial-gradient(circle at 85% 12%, rgba(245, 158, 11, 0.24), transparent 52%), radial-gradient(circle at 10% 90%, rgba(245, 158, 11, 0.08), transparent 45%)',
    icon: Timer,
    code: 'CF-03',
  },
  'The Dry Texter': {
    accentHex: '#38bdf8',
    badgeClass: 'border-sky-400/40 bg-sky-500/15 text-sky-200',
    glowClass: 'border-sky-400/30',
    gradient:
      'radial-gradient(circle at 85% 12%, rgba(56, 189, 248, 0.2), transparent 52%), radial-gradient(circle at 10% 90%, rgba(16, 185, 129, 0.07), transparent 45%)',
    icon: MessageSquareOff,
    code: 'CF-04',
  },
  'The Silent Lurker': {
    accentHex: '#94a3b8',
    badgeClass: 'border-slate-500/40 bg-slate-700/40 text-slate-200',
    glowClass: 'border-slate-600/50',
    gradient:
      'radial-gradient(circle at 85% 12%, rgba(148, 163, 184, 0.18), transparent 52%), radial-gradient(circle at 10% 90%, rgba(16, 185, 129, 0.06), transparent 45%)',
    icon: Eye,
    code: 'CF-05',
  },
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

interface StoryCardProps {
  participant: ParticipantMetrics
  sourceLabel: string
}

function ArchetypeStoryCard({ participant, sourceLabel }: StoryCardProps) {
  const cardRef = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState<'idle' | 'exporting' | 'done' | 'error'>('idle')

  const theme = ARCHETYPE_THEMES[participant.archetype]
  const Icon = theme.icon
  const cleanLabel = sourceLabel.replace(/\.txt$/i, '')

  async function handleDownload() {
    if (!cardRef.current || status === 'exporting') return
    setStatus('exporting')

    try {
      const dataUrl = await toPng(cardRef.current, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: '#0b0f19',
        style: {
          boxShadow: 'none',
        },
      })

      const link = document.createElement('a')
      link.download = `chatforensics-${slugify(participant.name)}-${slugify(participant.archetype)}.png`
      link.href = dataUrl
      link.click()

      setStatus('done')
      window.setTimeout(() => setStatus('idle'), 2000)
    } catch {
      setStatus('error')
      window.setTimeout(() => setStatus('idle'), 2500)
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {/* Exportable Instagram-Story-ready vertical card */}
      <div
        ref={cardRef}
        style={{ backgroundImage: theme.gradient }}
        className={[
          'relative flex min-h-[460px] flex-col justify-between overflow-hidden rounded-[22px] border bg-[#0b0f19] p-5 shadow-2xl sm:min-h-[480px] sm:p-6',
          theme.glowClass,
        ].join(' ')}
      >
        {/* Subtle editorial grid texture */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #f8fafc 1px, transparent 1px), linear-gradient(to bottom, #f8fafc 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />

        {/* Top header */}
        <div className="relative flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-slate-400">
            ChatForensics Wrapped
          </span>
          <span className="font-mono text-[10px] text-slate-500">{theme.code}</span>
        </div>

        {/* Identity + Archetype */}
        <div className="relative my-6">
          <div
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] ${theme.badgeClass}`}
          >
            <Icon className="h-3 w-3" aria-hidden="true" />
            {participant.archetype}
          </div>

          <h4 className="mt-4 text-3xl font-semibold leading-tight tracking-tight text-[#f8fafc]">
            {participant.name}
          </h4>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
            {participant.archetypeTagline}
          </p>
        </div>

        {/* Top 3 Savage Stats */}
        <div className="relative space-y-2.5">
          <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-slate-500">
            Top 3 Savage Stats
          </p>
          {participant.savageStats.map((stat) => (
            <div
              key={stat.label}
              className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#121826]/85 px-3.5 py-2.5"
            >
              <div className="min-w-0">
                <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  {stat.label}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-slate-500">{stat.context}</p>
              </div>
              <span
                className="shrink-0 font-mono text-xl font-bold tracking-tight tabular-nums"
                style={{ color: theme.accentHex }}
              >
                {stat.value}
              </span>
            </div>
          ))}
        </div>

        {/* Footer watermark */}
        <div className="relative mt-6 border-t border-white/[0.08] pt-3.5">
          <div className="flex items-center justify-between gap-3 font-mono text-[10px] text-slate-500">
            <span className="truncate">{cleanLabel}</span>
            <span className="shrink-0 text-emerald-400/90">100% Local-First</span>
          </div>
          <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-slate-800/90">
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.min(Math.max(participant.shareOfVoice, 4), 100)}%`,
                backgroundColor: theme.accentHex,
              }}
            />
          </div>
        </div>
      </div>

      {/* Download trigger kept outside exported ref */}
      <button
        type="button"
        onClick={handleDownload}
        disabled={status === 'exporting'}
        className={[
          'inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-medium transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#10b981]/60',
          status === 'done'
            ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
            : status === 'error'
              ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
              : 'border-slate-700/80 bg-[#101624] text-slate-200 hover:border-[#10b981]/50 hover:bg-[#141f31] hover:text-white',
        ].join(' ')}
      >
        {status === 'exporting' ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            Rendering PNG…
          </>
        ) : status === 'done' ? (
          <>
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            Card Downloaded
          </>
        ) : status === 'error' ? (
          <>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export failed — Retry
          </>
        ) : (
          <>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download Card as PNG
          </>
        )}
      </button>
    </div>
  )
}

export function ArchetypeCardsSection({
  sourceLabel,
  participants,
}: ArchetypeCardsSectionProps) {
  return (
    <section aria-labelledby="archetype-cards-heading" className="space-y-5">
      <div className="flex flex-col gap-1 border-l-2 border-[#10b981] pl-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#10b981]">
            Section 03 · Shareable Wrapped Cards
          </p>
          <h3
            id="archetype-cards-heading"
            className="mt-1 text-xl font-semibold tracking-tight text-[#f8fafc] sm:text-2xl"
          >
            Relationship &amp; Group Dynamics Wrapped
          </h3>
        </div>
        <p className="font-mono text-[11px] text-slate-500">
          Instagram-story-ready · exported client-side as PNG
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {participants.map((participant) => (
          <ArchetypeStoryCard
            key={participant.name}
            participant={participant}
            sourceLabel={sourceLabel}
          />
        ))}
      </div>
    </section>
  )
}
