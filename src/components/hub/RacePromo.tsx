import { useState } from 'react'
import { Link } from 'react-router-dom'
import { RACE_S3 } from '../../lib/raceS3'

const KEY = 'rt:promo-atr3-dismissed'

/** Homepage pop-up (once per device) and slim banner for Amazing Trash Race · Season 3 · Kampala. */
export function RacePromo() {
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem(KEY) !== '1'
    } catch {
      return true
    }
  })
  const dismiss = () => {
    setOpen(false)
    try {
      localStorage.setItem(KEY, '1')
    } catch {
      /* ignore */
    }
  }

  return (
    <>
      {/* Always-visible banner under the hero. */}
      <section className="mx-auto max-w-7xl px-5 pt-6 sm:px-8 lg:px-12">
        <Link
          to="/race"
          className="flex items-center gap-3 rounded-[1.5rem] bg-[#063b32] p-4 text-white shadow-[var(--shadow-card)] transition hover:-translate-y-0.5"
        >
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#fbbf24] text-xl" aria-hidden>
            🏁
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] font-extrabold uppercase tracking-[.14em] text-[#fbbf24]">Registration open</span>
            <span className="block font-extrabold">Amazing Trash Race · Kampala · Season 3</span>
            <span className="block text-xs text-white/70">Teams of up to {RACE_S3.teamMax} · {RACE_S3.capacity} places</span>
          </span>
          <span className="shrink-0 rounded-full bg-white px-4 py-2 text-sm font-extrabold text-[#063b32]">Register →</span>
        </Link>
      </section>

      {open ? (
        <div className="fixed inset-0 z-[1500] grid place-items-end bg-black/50 p-4 sm:place-items-center" role="dialog" aria-modal="true" aria-labelledby="race-promo-title">
          <div className="w-full max-w-md overflow-hidden rounded-[1.75rem] bg-white shadow-2xl">
            <div className="bg-[#063b32] p-6 text-white" style={{ backgroundImage: 'radial-gradient(circle at 80% 0%, rgba(251,191,36,.45), transparent 55%)' }}>
              <p className="text-4xl" aria-hidden>
                🏁
              </p>
              <p className="mt-3 text-[11px] font-extrabold uppercase tracking-[.16em] text-[#fbbf24]">Registration open · Kampala</p>
              <h2 id="race-promo-title" className="fn-display mt-1 text-2xl font-extrabold leading-tight">
                Register for the Amazing Trash Race Season 3
              </h2>
              <p className="mt-2 text-sm text-white/80">
                Form a team of up to {RACE_S3.teamMax}, race to clear Kampala's worst trash hotspots, and win. Only {RACE_S3.capacity} places.
              </p>
            </div>
            <div className="flex gap-2 p-4">
              <Link to="/race" onClick={dismiss} className="flex-1 rounded-full bg-[#fbbf24] py-3 text-center text-sm font-extrabold text-[#063b32]">
                Register now
              </Link>
              <button type="button" onClick={dismiss} className="rounded-full px-4 text-sm font-bold text-[#5d746e]">
                Maybe later
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
