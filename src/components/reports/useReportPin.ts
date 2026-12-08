import { useCallback, useEffect, useState } from 'react'

export type PinSource = 'locating' | 'gps' | 'manual' | 'fallback'
interface Pin {
  lat: number
  lng: number
}

/**
 * The report pin. Uses the phone's GPS; if that fails (permission denied, or an in-app browser
 * such as TikTok's blocking location) the source is `fallback`: the map opens on the city without
 * a pin, and the report can't be sent until the person taps where the trash is. Previously the
 * centre was used silently, which stacked unrelated reports on one CBD point.
 */
export function useReportPin(active: boolean, center: Pin) {
  const [pin, setPinState] = useState<Pin | null>(null)
  const [source, setSource] = useState<PinSource>('locating')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!active || source === 'gps' || source === 'manual') return
    let cancelled = false
    if (!navigator.geolocation) {
      void Promise.resolve().then(() => {
        if (cancelled) return
        setPinState((p) => p ?? center)
        setSource('fallback')
      })
      return () => {
        cancelled = true
      }
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (cancelled) return
        setPinState({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        setSource('gps')
      },
      () => {
        if (cancelled) return
        setPinState((p) => p ?? center)
        setSource('fallback')
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
    )
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- retry is driven by `attempt`
  }, [active, attempt])

  /** The person moved the pin: that's a real location now. */
  const setPin = useCallback((p: Pin) => {
    setPinState(p)
    setSource('manual')
  }, [])

  const retry = useCallback(() => {
    setSource('locating')
    setAttempt((n) => n + 1)
  }, [])

  const reset = useCallback(() => {
    setPinState(null)
    setSource('locating')
  }, [])

  return { pin, setPin, source, retry, reset, needsManualPin: source === 'fallback' }
}

