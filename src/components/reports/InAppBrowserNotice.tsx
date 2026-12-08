import { inAppBrowserName, openInBrowserUrl } from '../../lib/inAppBrowser'

/**
 * Shown at the top of the report form inside TikTok, Instagram, Facebook etc., whose built-in
 * browsers usually can't share GPS. Opening the real browser first gives an exact pin.
 */
export function InAppBrowserNotice() {
  const app = inAppBrowserName()
  if (!app) return null
  const openUrl = openInBrowserUrl()
  return (
    <div className="mb-3 rounded-lg border border-[#f5d78e] bg-[#fff8e8] p-3 text-xs text-[#8b6207]">
      <p className="font-bold">You're in {app}'s browser</p>
      <p className="mt-1">It usually can't share your location, so your pin may not be exact. For the best report, open Ramani-Taka in your phone's browser.</p>
      {openUrl ? (
        <a href={openUrl} className="mt-2 inline-flex rounded-full bg-[#063b32] px-3 py-1.5 font-bold text-white">
          Open in browser
        </a>
      ) : (
        <p className="mt-2 font-bold">Tap ••• (top right), then "Open in browser".</p>
      )}
    </div>
  )
}
