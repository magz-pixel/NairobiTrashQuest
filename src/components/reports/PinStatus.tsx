import { inAppBrowserName, openInBrowserUrl } from '../../lib/inAppBrowser'
import type { PinSource } from './useReportPin'

/** Explains the pin state; when location failed, says why and how to fix it. */
export function PinStatus({ source, onRetry }: { source: PinSource; onRetry: () => void }) {
  if (source === 'gps') return <p className="mt-1 text-[10px] text-[var(--text-muted)]">📍 Using your phone's location. Drag the pin if it's off.</p>
  if (source === 'manual') return <p className="mt-1 text-[10px] font-semibold text-[#087766]">✓ Pin placed by you.</p>
  if (source === 'locating') return <p className="mt-1 text-[10px] text-[var(--text-muted)]">Finding your location…</p>
  const app = inAppBrowserName()
  const openUrl = openInBrowserUrl()
  return (
    <div className="mt-2 rounded-lg border border-[#f5d78e] bg-[#fff8e8] p-3 text-xs text-[#8b6207]" role="alert">
      <p className="font-bold">We couldn't get your location.</p>
      <p className="mt-1">
        {app
          ? `${app}'s built-in browser often blocks location. Open Ramani-Taka in your phone's browser, or drag the pin onto the exact spot.`
          : 'Allow location for this site, or drag the pin onto the exact spot. The pin is at the city centre until you move it.'}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {openUrl ? (
          <a href={openUrl} className="rounded-full bg-[#063b32] px-3 py-1.5 font-bold text-white">
            Open in browser
          </a>
        ) : app ? (
          <span className="rounded-full bg-white px-3 py-1.5 font-bold">Tap ••• then "Open in browser"</span>
        ) : null}
        <button type="button" onClick={onRetry} className="rounded-full border border-[#e9c46a] bg-white px-3 py-1.5 font-bold">
          Try location again
        </button>
      </div>
    </div>
  )
}
