import { useRef, useState } from 'react'
import type { ChangeEvent, DragEvent } from 'react'
import { AlertCircle, ArrowUpRight, FileText, Sparkles, Upload } from 'lucide-react'

interface FileDropzoneProps {
  onChatLoaded: (rawText: string, sourceLabel: string) => void
  onLoadSample: () => void
  externalError?: string | null
}

const MAX_FILE_BYTES = 25 * 1024 * 1024 // 25 MB safety guardrail for browser memory

export function FileDropzone({ onChatLoaded, onLoadSample, externalError }: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isReading, setIsReading] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)

  const displayError = localError ?? externalError ?? null

  function handleFile(file: File | undefined) {
    if (!file) return
    setLocalError(null)

    const isTxt =
      file.name.toLowerCase().endsWith('.txt') ||
      file.type === 'text/plain' ||
      file.type === ''

    if (!isTxt) {
      setLocalError('Please drop a plain-text WhatsApp export (.txt file).')
      return
    }

    if (file.size === 0) {
      setLocalError('This file is empty. Export a chat with messages and try again.')
      return
    }

    if (file.size > MAX_FILE_BYTES) {
      setLocalError('File exceeds 25 MB. Export the chat "Without Media" for faster local parsing.')
      return
    }

    setIsReading(true)
    const reader = new FileReader()

    reader.onload = () => {
      setIsReading(false)
      const content = typeof reader.result === 'string' ? reader.result : ''
      if (!content.trim()) {
        setLocalError('No readable text found in this file.')
        return
      }
      onChatLoaded(content, file.name)
    }

    reader.onerror = () => {
      setIsReading(false)
      setLocalError('Could not read the file in your browser. Please try again.')
    }

    reader.readAsText(file, 'UTF-8')
  }

  function handleDragEnter(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    event.stopPropagation()
    setIsDragging(true)
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    event.stopPropagation()
    if (!isDragging) setIsDragging(true)
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    event.stopPropagation()
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsDragging(false)
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    event.stopPropagation()
    setIsDragging(false)
    handleFile(event.dataTransfer.files?.[0])
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    handleFile(event.target.files?.[0])
    event.target.value = ''
  }

  function openFilePicker() {
    setLocalError(null)
    inputRef.current?.click()
  }

  return (
    <div className="mx-auto w-full max-w-2xl">
      <div
        role="button"
        tabIndex={0}
        aria-label="Drop a WhatsApp .txt export file or press Enter to browse"
        onClick={openFilePicker}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            openFilePicker()
          }
        }}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={[
          'group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-8 py-14 text-center transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#10b981]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0f19]',
          isDragging
            ? 'border-[#10b981] bg-[#10b981]/[0.08] shadow-[0_0_0_1px_rgba(16,185,129,0.25),0_20px_50px_-20px_rgba(16,185,129,0.3)]'
            : 'border-slate-700/80 bg-[#101624]/80 hover:border-slate-500 hover:bg-[#131b2c]',
        ].join(' ')}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".txt,text/plain"
          onChange={handleInputChange}
          className="sr-only"
          aria-hidden="true"
          tabIndex={-1}
        />

        <div
          className={[
            'mb-6 flex h-14 w-14 items-center justify-center rounded-2xl border transition-all duration-200',
            isDragging
              ? 'border-[#10b981]/50 bg-[#10b981]/15 text-[#10b981] scale-105'
              : 'border-slate-700/70 bg-[#0b0f19] text-slate-300 group-hover:border-[#10b981]/40 group-hover:text-[#10b981]',
          ].join(' ')}
        >
          {isReading ? (
            <FileText className="h-6 w-6 animate-pulse" aria-hidden="true" />
          ) : (
            <Upload className="h-6 w-6" aria-hidden="true" />
          )}
        </div>

        <h2 className="text-xl font-medium tracking-tight text-[#f8fafc] sm:text-2xl">
          {isDragging
            ? 'Release to decode locally'
            : isReading
              ? 'Reading transcript in browser…'
              : 'Drop your WhatsApp .txt export'}
        </h2>

        <p className="mt-2.5 max-w-md text-sm leading-relaxed text-slate-400">
          Parsed in-memory with the browser <span className="font-mono text-xs text-slate-300">FileReader</span> API.
          Supports iOS &amp; Android exports (without media).
        </p>

        <div className="mt-6 flex items-center gap-2 rounded-full border border-slate-700/70 bg-[#0b0f19]/90 px-4 py-1.5 font-mono text-[11px] uppercase tracking-widest text-slate-400">
          <span className="h-1.5 w-1.5 rounded-full bg-[#10b981]" />
          Click to browse or drag &amp; drop · .txt
        </div>
      </div>

      {displayError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#f59e0b]/30 bg-[#f59e0b]/[0.08] px-4 py-3 text-left text-sm text-amber-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#f59e0b]" aria-hidden="true" />
          <span>{displayError}</span>
        </div>
      )}

      <div className="my-7 flex items-center gap-4">
        <div className="h-px flex-1 bg-slate-800" />
        <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-slate-500">
          or try instantly
        </span>
        <div className="h-px flex-1 bg-slate-800" />
      </div>

      <div className="flex flex-col items-center gap-3">
        <button
          type="button"
          onClick={() => {
            setLocalError(null)
            onLoadSample()
          }}
          className="group inline-flex cursor-pointer items-center gap-2.5 rounded-xl border border-[#f59e0b]/40 bg-[#f59e0b]/10 px-6 py-3.5 text-sm font-medium text-amber-100 transition-all duration-200 hover:border-[#f59e0b]/70 hover:bg-[#f59e0b]/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0f19]"
        >
          <Sparkles className="h-4 w-4 text-[#f59e0b]" aria-hidden="true" />
          <span>Load Sample Drama Chat</span>
          <ArrowUpRight
            className="h-4 w-4 text-[#f59e0b]/80 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            aria-hidden="true"
          />
        </button>
        <p className="font-mono text-xs text-slate-500">
          60-message mock group chat · &ldquo;Goa Trip Committee&rdquo;
        </p>
      </div>
    </div>
  )
}
