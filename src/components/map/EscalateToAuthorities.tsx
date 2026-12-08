import { useEffect, useState } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { getCity } from '../../lib/cities'
import { isSupabaseConfigured, supabase } from '../../lib/supabase'
import { complaintMailto } from '../../lib/wards'

/**
 * "Report to the relevant authorities". Used to be a bare mailto: link, which does nothing in
 * TikTok/Instagram in-app browsers or on phones with no email app, and left no record.
 * Now the complaint is logged with Ramani-Taka (works everywhere, migration 032), the person gets a
 * clear confirmation, and they can also send it themselves by email or WhatsApp, or copy it.
 */
export function EscalateToAuthorities({ reportId, areaName, citySlug }: { reportId: string; areaName: string; citySlug: string }) {
  const { user } = useAuth()
  const city = getCity(citySlug)
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [error, setError] = useState<string | null>(null)
  const [count, setCount] = useState<number | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!isSupabaseConfigured) return
    let cancelled = false
    void supabase
      .from('report_escalation_counts')
      .select('escalations')
      .eq('report_id', reportId)
      .maybeSingle()
      .then(({ data }) => !cancelled && setCount((data?.escalations as number | undefined) ?? 0))
    return () => {
      cancelled = true
    }
  }, [reportId, state])

  const link = `${window.location.origin}/${citySlug}/report/${reportId}`
  const message = `I am reporting a persistent trash hotspot in ${areaName}, ${city.label}.\n\nSee the photo and exact location: ${link}\n\nPlease investigate and arrange a cleanup.${note.trim() ? `\n\n${note.trim()}` : ''}`

  const send = async () => {
    setState('sending')
    setError(null)
    const { error: e } = await supabase
      .from('report_escalations')
      .insert({ report_id: reportId, user_id: user?.id ?? null, note: note.trim() || null })
    if (e) {
      setState('idle')
      setError(
        /relation .* does not exist|schema cache/i.test(e.message)
          ? 'Reporting to the authorities is being switched on. Please use “Email them yourself” below for now.'
          : e.message,
      )
      return
    }
    setState('sent')
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="mt-3">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-[var(--brand-teal)]/30 bg-[var(--brand-teal)]/10 px-3 py-2 text-xs font-semibold text-[var(--brand-teal)]"
        >
          Report to the relevant authorities →
        </button>
      ) : (
        <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-white p-3 text-xs text-[var(--text-primary)]">
          {state === 'sent' ? (
            <div role="status" className="rounded-lg bg-[#effaf5] p-3 text-[#063b32]">
              <p className="text-sm font-extrabold">✅ Reported to the authorities</p>
              <p className="mt-1">
                Your complaint about {areaName} is logged. Ramani-Taka forwards logged complaints to {city.complaintEmail}
                {count ? ` (${count} so far for this spot)` : ''}. Want it to land faster? Send it yourself too:
              </p>
            </div>
          ) : (
            <>
              <p className="font-bold">Report this spot to {city.label}'s environment office</p>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={600}
                rows={2}
                placeholder="Anything to add? e.g. Blocking the drain for 3 weeks"
                className="w-full rounded-lg border border-[var(--border-subtle)] px-2 py-2"
              />
              {error ? (
                <p role="alert" className="font-bold text-[#a44738]">
                  {error}
                </p>
              ) : null}
              <button
                type="button"
                disabled={state === 'sending'}
                onClick={() => void send()}
                className="min-h-11 w-full rounded-full bg-[#063b32] px-4 text-sm font-extrabold text-white disabled:opacity-60"
              >
                {state === 'sending' ? 'Sending…' : 'Report'}
              </button>
              {count ? <p className="text-center text-[var(--text-muted)]">Reported {count} times so far</p> : null}
            </>
          )}
          <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 pt-1">
            <a href={complaintMailto(areaName, reportId, citySlug)} className="font-semibold text-[var(--brand-teal)] underline">
              Email them yourself
            </a>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(message)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[var(--brand-teal)] underline"
            >
              Share on WhatsApp
            </a>
            <button type="button" onClick={() => void copy()} className="font-semibold text-[var(--brand-teal)] underline">
              {copied ? 'Copied ✓' : 'Copy message'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
