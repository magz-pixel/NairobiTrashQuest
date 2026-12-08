/**
 * In-app browsers (TikTok, Instagram, Facebook, WhatsApp…) often block or silently fail location
 * requests. Detect them so we can tell people why and offer to open the page in their real browser.
 */
export function inAppBrowserName(ua: string = typeof navigator === 'undefined' ? '' : navigator.userAgent): string | null {
  if (/musical_ly|BytedanceWebview|TikTok|trill_/i.test(ua)) return 'TikTok'
  if (/Instagram/i.test(ua)) return 'Instagram'
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) return 'Facebook'
  if (/Snapchat/i.test(ua)) return 'Snapchat'
  if (/Twitter|X-Client/i.test(ua)) return 'X'
  if (/LinkedInApp/i.test(ua)) return 'LinkedIn'
  return null
}

export const isAndroid = () => typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent)

/**
 * Android: an intent link that hands this page to the phone's default browser (Chrome etc.).
 * iOS has no equivalent; people use the in-app menu ("…" → Open in browser).
 */
export function openInBrowserUrl(href: string = typeof window === 'undefined' ? '' : window.location.href): string | null {
  if (!isAndroid()) return null
  try {
    const u = new URL(href)
    return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=https;S.browser_fallback_url=${encodeURIComponent(href)};end`
  } catch {
    return null
  }
}
