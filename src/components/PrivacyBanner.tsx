import { ShieldCheck } from 'lucide-react'

export function PrivacyBanner() {
  return (
    <div
      role="status"
      aria-label="Privacy guarantee"
      className="w-full border-b border-emerald-500/20 bg-emerald-500/[0.06] backdrop-blur-sm"
    >
      <div className="mx-auto flex max-w-6xl items-center justify-center gap-2.5 px-6 py-2.5 text-center">
        <ShieldCheck className="h-4 w-4 shrink-0 text-[#10b981]" aria-hidden="true" />
        <p className="font-mono text-xs tracking-wide text-emerald-200/95 sm:text-[13px]">
          <span className="font-semibold text-[#10b981]">100% Local-First.</span> Your chat never
          leaves your browser.
        </p>
      </div>
    </div>
  )
}
