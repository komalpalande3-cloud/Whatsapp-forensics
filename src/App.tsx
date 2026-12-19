import { useState } from 'react'
import { FileDropzone } from './components/FileDropzone'
import { ForensicsPreview } from './components/ForensicsPreview'
import { PrivacyBanner } from './components/PrivacyBanner'
import { analyzeChat } from './lib/analytics'
import { parseWhatsAppChat } from './lib/parser'
import { SAMPLE_DRAMA_CHAT, SAMPLE_DRAMA_CHAT_NAME } from './lib/sampleData'
import type { AnalyticsReport, ParsedChat } from './lib/types'

interface DecodedSession {
  sourceLabel: string
  parsed: ParsedChat
  report: AnalyticsReport
}

export function App() {
  const [session, setSession] = useState<DecodedSession | null>(null)
  const [parseError, setParseError] = useState<string | null>(null)

  function handleChatLoaded(rawText: string, sourceLabel: string) {
    const parsed = parseWhatsAppChat(rawText)
    if (parsed.userMessages.length === 0) {
      setParseError(
        'No valid WhatsApp messages were detected. Make sure the file is an exported WhatsApp .txt transcript.',
      )
      return
    }

    const report = analyzeChat(parsed)
    setParseError(null)
    setSession({ sourceLabel, parsed, report })
  }

  function handleLoadSample() {
    handleChatLoaded(SAMPLE_DRAMA_CHAT, SAMPLE_DRAMA_CHAT_NAME)
  }

  function handleReset() {
    setSession(null)
    setParseError(null)
  }

  return (
    <div className="flex min-h-svh flex-col bg-[#0b0f19] text-[#f8fafc]">
      <PrivacyBanner />

      <header className="mx-auto w-full max-w-6xl px-4 pt-10 pb-8 text-center sm:px-6 sm:pt-16">
        <div className="inline-flex items-center gap-2 rounded-full border border-slate-800 bg-[#101624]/80 px-3.5 py-1 font-mono text-[11px] uppercase tracking-[0.2em] text-slate-400">
          <span className="h-1.5 w-1.5 rounded-full bg-[#10b981]" />
          Forensic Editorial Edition
        </div>

        <h1 className="mt-5 text-4xl font-semibold tracking-tight text-[#f8fafc] sm:text-5xl">
          Chat<span className="text-[#10b981]">Forensics</span>
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-sm tracking-wide text-slate-400 sm:text-base">
          WhatsApp Power-Dynamics &amp; Politics Decoder
        </p>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 pb-20 sm:px-6">
        {session ? (
          <ForensicsPreview
            sourceLabel={session.sourceLabel}
            parsed={session.parsed}
            report={session.report}
            onReset={handleReset}
          />
        ) : (
          <div className="flex flex-1 flex-col justify-center pb-10">
            <FileDropzone
              onChatLoaded={handleChatLoaded}
              onLoadSample={handleLoadSample}
              externalError={parseError}
            />
          </div>
        )}
      </main>

      <footer className="border-t border-slate-800/70 py-6 text-center font-mono text-[11px] text-slate-500">
        Zero uploads · Zero trackers · All parsing and analytics execute in your browser memory
      </footer>
    </div>
  )
}

export default App
