import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { SignInButton } from '../components/auth/SignInButton'
import { FixNairobiMark } from '../components/site/BrandMark'
import { CitySky } from '../components/site/CitySky'
import { useAuth } from '../hooks/useAuth'
import {
  createTeam,
  joinTeam,
  leaveTeam,
  myRegistration,
  placesTaken,
  RACE_S3,
  register,
  setMatchMe,
  teamByCode,
  teamFor,
  teamInviteUrl,
  type S3Registration,
  type TeamSize,
} from '../lib/raceS3'

const wrap = 'mx-auto max-w-3xl px-5 sm:px-8'
const card = 'rounded-[1.5rem] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6'
const btn = 'inline-flex min-h-12 items-center justify-center rounded-full px-6 text-sm font-extrabold disabled:opacity-50'

/** ramani-taka.co.ke/race — Season 3 (Kampala) registration, team, and ticket. */
export function RaceS3Page() {
  const { user, loading } = useAuth()
  const [params] = useSearchParams()
  const inviteCode = params.get('team')
  const [reg, setReg] = useState<S3Registration | null | undefined>(undefined)
  const [taken, setTaken] = useState<number | null>(null)
  const [invite, setInvite] = useState<TeamSize | null>(null)

  const reload = useCallback(async () => {
    setTaken(await placesTaken())
    if (user) setReg(await myRegistration(user.id))
  }, [user])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const [t, r, i] = await Promise.all([
        placesTaken(),
        user ? myRegistration(user.id) : Promise.resolve(null),
        inviteCode ? teamByCode(inviteCode) : Promise.resolve(null),
      ])
      if (cancelled) return
      setTaken(t)
      setReg(user ? r : null)
      setInvite(i)
    })()
    return () => {
      cancelled = true
    }
  }, [user, inviteCode])

  const full = taken !== null && taken >= RACE_S3.capacity
  const left = taken === null ? null : Math.max(0, RACE_S3.capacity - taken)

  return (
    <div className="fn-rebuild min-h-[100dvh] bg-[#f4f7f2] text-[#12332d]">
      <div className="fixed inset-x-0 top-0 z-50 border-b border-[#063b32]/10 bg-[#f4f7f2]/90 backdrop-blur">
        <div className={`${wrap} flex h-14 items-center justify-between`}>
          <Link to="/" className="flex min-h-11 items-center gap-2">
            <FixNairobiMark className="shrink-0" />
            <span className="fn-display text-base font-extrabold text-[#063b32]">Ramani-Taka</span>
          </Link>
          <Link to="/kampala/map" className="text-sm font-bold text-[#0b8c76]">
            Kampala map →
          </Link>
        </div>
      </div>

      <main className="pt-14">
        <CitySky cities={['kampala']} variant="band">
          <div className={`${wrap} pb-12 pt-10 sm:pt-14`}>
            <p className="sky-glass sky-ink inline-flex rounded-full px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[.14em]">
              🏁 Registration open
            </p>
            <h1 className="sky-ink fn-display mt-4 text-[clamp(2.1rem,8vw,3.8rem)] font-extrabold leading-[1.04] tracking-[-.035em]">
              The Amazing Trash Race comes to Kampala
            </h1>
            <p className="sky-ink-soft mt-3 max-w-xl text-[17px] leading-7">
              Season 3. Teams of up to {RACE_S3.teamMax} race to clear the city's worst trash hotspots. Every bag is weighed, every
              spot goes on the map, and the top teams win.
            </p>
            <ul className="mt-5 flex flex-wrap gap-2">
              {[`📍 ${RACE_S3.city}`, `📅 ${RACE_S3.date}`, `👥 Teams of 1–${RACE_S3.teamMax}`, `🎟️ Ages ${RACE_S3.minAge}+`].map((b) => (
                <li key={b} className="sky-glass sky-ink rounded-full px-3 py-1.5 text-xs font-bold">
                  {b}
                </li>
              ))}
            </ul>
            {left !== null ? (
              <p className="sky-ink mt-4 text-sm font-extrabold">
                {full ? 'All 200 places are taken.' : `${left} of ${RACE_S3.capacity} places left`}
              </p>
            ) : null}
          </div>
        </CitySky>

        <div className={`${wrap} space-y-5 py-8`}>
          {invite ? (
            <p className="rounded-2xl bg-[#effaf5] p-4 text-sm text-[#063b32]">
              👋 You've been invited to join <b>{invite.name}</b> ({invite.members}/{RACE_S3.teamMax}).{' '}
              {reg ? 'Join below.' : 'Register first and you\u2019ll join them automatically.'}
            </p>
          ) : null}

          {loading || (user && reg === undefined) ? (
            <p className="text-sm text-[#5d746e]">Loading…</p>
          ) : !user ? (
            <section className={card}>
              <h2 className="fn-display text-2xl font-extrabold text-[#063b32]">Register in under a minute</h2>
              <p className="mt-2 text-sm leading-6 text-[#5d746e]">
                Sign in with Google or your email, fill in a few details, then create or join a team. Racing solo? We'll match you with a
                team.
              </p>
              <SignInButton variant="dark" label="Sign in to register" className="mt-4 w-full" />
            </section>
          ) : reg ? (
            <>
              <Ticket reg={reg} />
              <TeamPanel reg={reg} invite={invite} onChange={reload} />
            </>
          ) : full ? (
            <section className={card}>
              <h2 className="text-xl font-extrabold">Season 3 is full</h2>
              <p className="mt-2 text-sm text-[#5d746e]">All {RACE_S3.capacity} places are taken. Follow @FixNairobi on TikTok for the next race.</p>
            </section>
          ) : (
            <RegisterForm email={user.email ?? ''} userId={user.id} invite={invite} onDone={reload} />
          )}

          <section className={card}>
            <h2 className="text-lg font-extrabold">How it works</h2>
            <ol className="mt-3 space-y-2 text-sm leading-6 text-[#36564e]">
              <li>1. Register and get your ticket code.</li>
              <li>2. Create a team and share the invite link, or join a friend's team (max {RACE_S3.teamMax}).</li>
              <li>3. Entry fee: {RACE_S3.fee}.</li>
              <li>4. On race day, show your ticket code to a marshal to check in.</li>
            </ol>
          </section>
        </div>
      </main>
    </div>
  )
}

function RegisterForm({ email, userId, invite, onDone }: { email: string; userId: string; invite: TeamSize | null; onDone: () => void }) {
  const thisYear = new Date().getFullYear()
  const [f, setF] = useState({ fullName: '', phone: '', country: 'Uganda', birthYear: '', guardianName: '', guardianPhone: '' })
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const age = f.birthYear ? thisYear - Number(f.birthYear) : null
  const minor = age !== null && age < 18
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setMsg(null)
    if (age !== null && age < RACE_S3.minAge) return setMsg(`The minimum age is ${RACE_S3.minAge}.`)
    setBusy(true)
    try {
      await register({
        userId,
        email,
        fullName: f.fullName,
        phone: f.phone,
        country: f.country,
        birthYear: Number(f.birthYear),
        guardianName: minor ? f.guardianName : undefined,
        guardianPhone: minor ? f.guardianPhone : undefined,
      })
      if (invite) await joinTeam(invite.invite_code).catch(() => undefined)
      onDone()
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Could not register. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className={`${card} space-y-3`}>
      <h2 className="fn-display text-2xl font-extrabold text-[#063b32]">Your details</h2>
      <input required minLength={2} value={f.fullName} onChange={set('fullName')} placeholder="Full name" className="fn-field" autoComplete="name" />
      <input required type="tel" minLength={7} value={f.phone} onChange={set('phone')} placeholder="WhatsApp number, e.g. +256 7XX XXX XXX" className="fn-field" autoComplete="tel" />
      <div className="grid grid-cols-2 gap-3">
        <input required value={f.country} onChange={set('country')} placeholder="Country" className="fn-field mt-0" autoComplete="country-name" />
        <input required type="number" inputMode="numeric" min={1920} max={thisYear - RACE_S3.minAge} value={f.birthYear} onChange={set('birthYear')} placeholder="Year of birth" className="fn-field mt-0" />
      </div>
      {minor ? (
        <div className="space-y-2 rounded-xl bg-[#fff8e8] p-3">
          <p className="text-xs font-bold text-[#8b6207]">Under 18: we need a parent or guardian's details.</p>
          <input required value={f.guardianName} onChange={set('guardianName')} placeholder="Parent / guardian name" className="fn-field mt-0" />
          <input required type="tel" value={f.guardianPhone} onChange={set('guardianPhone')} placeholder="Parent / guardian phone" className="fn-field mt-0" />
        </div>
      ) : null}
      <p className="text-xs text-[#5d746e]">Signed in as {email}</p>
      <label className="flex items-start gap-2 text-sm text-[#36564e]">
        <input type="checkbox" required checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1" />
        <span>
          I'll follow the marshals' safety instructions (gloves on, no sharp or hazardous waste by hand), and I agree that photos and
          video from the race may be shared by Ramani-Taka and Fix Nairobi.{minor ? ' My parent or guardian agrees too.' : ''}
        </span>
      </label>
      {msg ? <p className="text-sm font-bold text-[#a44738]">{msg}</p> : null}
      <button type="submit" disabled={busy || !consent} className={`${btn} w-full bg-[#fbbf24] text-[#063b32]`}>
        {busy ? 'Registering…' : 'Register'}
      </button>
    </form>
  )
}

function Ticket({ reg }: { reg: S3Registration }) {
  const pay =
    reg.payment_status === 'paid' ? '✅ Paid' : reg.payment_status === 'waived' ? '✅ Fee waived' : `⏳ Entry fee: ${RACE_S3.fee}`
  return (
    <section className="overflow-hidden rounded-[1.5rem] bg-[#063b32] text-white shadow-[var(--shadow-card)]">
      <div className="p-5 sm:p-6">
        <p className="text-[11px] font-extrabold uppercase tracking-[.16em] text-[#fbbf24]">You're in · {RACE_S3.title}</p>
        <p className="mt-3 font-mono text-4xl font-extrabold tracking-[.08em]">{reg.ticket_code}</p>
        <p className="mt-1 text-sm text-white/70">Your ticket code. Show it to a marshal on race day.</p>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-white/60">Name</dt>
            <dd className="font-bold">{reg.full_name}</dd>
          </div>
          <div>
            <dt className="text-white/60">Team</dt>
            <dd className="font-bold">{reg.team_name ?? (reg.match_me ? 'Matching you…' : 'No team yet')}</dd>
          </div>
          <div>
            <dt className="text-white/60">When</dt>
            <dd className="font-bold">{RACE_S3.date}</dd>
          </div>
          <div>
            <dt className="text-white/60">Where</dt>
            <dd className="font-bold">{RACE_S3.venue}</dd>
          </div>
        </dl>
        <p className="mt-4 rounded-xl bg-white/10 px-3 py-2 text-sm">{pay}</p>
        {reg.checked_in_at ? <p className="mt-2 text-sm font-bold text-[#6ee7b7]">✓ Checked in</p> : null}
      </div>
      {RACE_S3.whatsappGroupUrl ? (
        <a href={RACE_S3.whatsappGroupUrl} target="_blank" rel="noopener noreferrer" className="block bg-[#fbbf24] py-3 text-center text-sm font-extrabold text-[#063b32]">
          💬 Join the racers' WhatsApp group
        </a>
      ) : null}
    </section>
  )
}

function TeamPanel({ reg, invite, onChange }: { reg: S3Registration; invite: TeamSize | null; onChange: () => void }) {
  const [team, setTeam] = useState<TeamSize | null>(null)
  const [name, setName] = useState('')
  const [code, setCode] = useState(invite?.invite_code ?? '')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let cancelled = false
    void (reg.team_id ? teamFor(reg.team_id) : Promise.resolve(null)).then((t) => !cancelled && setTeam(t))
    return () => {
      cancelled = true
    }
  }, [reg.team_id])

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    setMsg(null)
    try {
      await fn()
      onChange()
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  if (reg.team_id && team) {
    const url = teamInviteUrl(team.invite_code)
    const share = `Join my team "${team.name}" for the Amazing Trash Race Kampala (Season 3)! Register here: ${url}`
    return (
      <section className={card}>
        <p className="text-xs font-extrabold uppercase tracking-[.14em] text-[#0b8c76]">Your team</p>
        <h2 className="fn-display mt-1 text-2xl font-extrabold">{team.name}</h2>
        <p className="text-sm text-[#5d746e]">
          {team.members} of {RACE_S3.teamMax} members{reg.team_role === 'captain' ? ' · you are captain' : ''}
        </p>
        {team.members < RACE_S3.teamMax ? (
          <div className="mt-4 space-y-2">
            <p className="text-sm font-bold">Invite your teammates</p>
            <p className="rounded-xl bg-[#f3f7f4] px-3 py-2 font-mono text-sm">Invite code: {team.invite_code}</p>
            <div className="flex flex-wrap gap-2">
              <a href={`https://wa.me/?text=${encodeURIComponent(share)}`} target="_blank" rel="noopener noreferrer" className={`${btn} bg-[#063b32] text-white`}>
                Share on WhatsApp
              </a>
              <button
                type="button"
                onClick={() => void navigator.clipboard?.writeText(url).then(() => setCopied(true))}
                className={`${btn} border border-[#d9e9e4] bg-white text-[#063b32]`}
              >
                {copied ? 'Link copied ✓' : 'Copy invite link'}
              </button>
            </div>
          </div>
        ) : (
          <p className="mt-3 text-sm font-bold text-[#087766]">Your team is full. See you on race day!</p>
        )}
        {msg ? <p className="mt-2 text-sm font-bold text-[#a44738]">{msg}</p> : null}
        <button type="button" disabled={busy} onClick={() => void run(leaveTeam)} className="mt-4 text-xs font-bold text-[#a44738] underline">
          Leave this team
        </button>
      </section>
    )
  }

  return (
    <section className={`${card} space-y-4`}>
      <div>
        <p className="text-xs font-extrabold uppercase tracking-[.14em] text-[#0b8c76]">Next: your team</p>
        <h2 className="fn-display mt-1 text-2xl font-extrabold">Create or join a team</h2>
      </div>
      <div className="space-y-2">
        <p className="text-sm font-bold">Start a team (you'll be captain)</p>
        <div className="flex gap-2">
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Team name" className="fn-field mt-0" />
          <button type="button" disabled={busy || name.trim().length < 2} onClick={() => void run(() => createTeam(name))} className={`${btn} shrink-0 bg-[#fbbf24] text-[#063b32]`}>
            Create
          </button>
        </div>
      </div>
      <div className="space-y-2">
        <p className="text-sm font-bold">Join with an invite code</p>
        <div className="flex gap-2">
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={6} placeholder="e.g. 7KQ2XD" className="fn-field mt-0 font-mono uppercase" />
          <button type="button" disabled={busy || code.trim().length < 4} onClick={() => void run(() => joinTeam(code))} className={`${btn} shrink-0 bg-[#063b32] text-white`}>
            Join
          </button>
        </div>
      </div>
      <label className="flex items-center gap-2 rounded-xl bg-[#f3f7f4] px-3 py-3 text-sm">
        <input type="checkbox" checked={reg.match_me} disabled={busy} onChange={(e) => void run(() => setMatchMe(e.target.checked))} />
        Coming solo? Match me with a team
      </label>
      {msg ? <p className="text-sm font-bold text-[#a44738]">{msg}</p> : null}
    </section>
  )
}
