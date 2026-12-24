import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { SignInButton } from '../components/auth/SignInButton'
import { useAuth } from '../hooks/useAuth'
import {
  ageFrom,
  allRegistrations,
  allTeams,
  assignTeam,
  checkIn,
  RACE_S3,
  setPayment,
  type S3Registration,
  type TeamSize,
} from '../lib/raceS3'

/**
 * /race/organiser — Season 3 desk.
 * Admins: live counts, payments, team matching, CSV. Marshals (profiles.is_marshal): check-in only.
 */
export function RaceOrganiserPage() {
  const { user, profile, loading } = useAuth()
  const isAdmin = Boolean(profile?.is_admin)
  const isMarshal = Boolean((profile as { is_marshal?: boolean } | null)?.is_marshal)

  return (
    <div className="min-h-[100dvh] bg-[#f4f7f2] px-4 py-6 text-[#12332d] sm:px-8">
      <div className="mx-auto max-w-5xl space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[.14em] text-[#0b8c76]">Organiser desk</p>
            <h1 className="fn-display text-3xl font-extrabold text-[#063b32]">{RACE_S3.title} · Kampala</h1>
          </div>
          <Link to="/race" className="text-sm font-bold text-[#0b8c76]">
            Public page →
          </Link>
        </div>
        {loading ? (
          <p>Loading…</p>
        ) : !user ? (
          <SignInButton variant="dark" label="Sign in (organisers and marshals)" />
        ) : !isAdmin && !isMarshal ? (
          <p className="rounded-xl bg-white p-4 text-sm">This page is for race organisers and marshals. Ask an admin to give your account the marshal role.</p>
        ) : (
          <>
            <CheckIn />
            {isAdmin ? <AdminDesk /> : null}
          </>
        )}
      </div>
    </div>
  )
}

function CheckIn() {
  const [code, setCode] = useState('')
  const [res, setRes] = useState<string | null>(null)
  const [ok, setOk] = useState(false)
  const go = async (e: React.FormEvent) => {
    e.preventDefault()
    setRes(null)
    try {
      const [r] = await checkIn(code)
      setOk(true)
      setRes(
        `${r.already ? 'Already checked in' : '✅ Checked in'}: ${r.full_name}${r.team_name ? ` · ${r.team_name}` : ''}${
          r.payment_status === 'unpaid' ? ' · ⚠️ entry fee not paid' : ''
        }`,
      )
      setCode('')
    } catch (err) {
      setOk(false)
      setRes(err instanceof Error ? err.message : 'Could not check in.')
    }
  }
  return (
    <form onSubmit={go} className="rounded-2xl bg-white p-4 shadow-[var(--shadow-card)]">
      <p className="font-extrabold">Race-day check-in</p>
      <div className="mt-2 flex gap-2">
        <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Ticket code, e.g. ATR3-7KQ2XD" className="fn-field mt-0 font-mono uppercase" />
        <button type="submit" disabled={code.trim().length < 6} className="shrink-0 rounded-xl bg-[#063b32] px-4 text-sm font-bold text-white disabled:opacity-50">
          Check in
        </button>
      </div>
      {res ? <p className={`mt-2 text-sm font-bold ${ok ? 'text-[#087766]' : 'text-[#a44738]'}`}>{res}</p> : null}
    </form>
  )
}

function AdminDesk() {
  const [regs, setRegs] = useState<S3Registration[]>([])
  const [teams, setTeams] = useState<TeamSize[]>([])
  const [filter, setFilter] = useState<'all' | 'unpaid' | 'solo' | 'minors' | 'checked'>('all')
  const [q, setQ] = useState('')
  const [msg, setMsg] = useState<string | null>(null)

  const load = useCallback(async () => {
    const [r, t] = await Promise.all([allRegistrations(), allTeams()])
    setRegs(r)
    setTeams(t)
  }, [])
  useEffect(() => {
    let cancelled = false
    void Promise.all([allRegistrations(), allTeams()]).then(([r, t]) => {
      if (cancelled) return
      setRegs(r)
      setTeams(t)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const stats = useMemo(() => {
    const minors = regs.filter((r) => (ageFrom(r.birth_year) ?? 99) < 18).length
    return {
      total: regs.length,
      teams: teams.filter((t) => t.members > 0).length,
      solo: regs.filter((r) => !r.team_id).length,
      paid: regs.filter((r) => r.payment_status !== 'unpaid').length,
      minors,
      checked: regs.filter((r) => r.checked_in_at).length,
      countries: new Set(regs.map((r) => (r.country ?? '').trim().toLowerCase()).filter(Boolean)).size,
    }
  }, [regs, teams])

  const rows = regs.filter((r) => {
    if (filter === 'unpaid' && r.payment_status !== 'unpaid') return false
    if (filter === 'solo' && r.team_id) return false
    if (filter === 'minors' && (ageFrom(r.birth_year) ?? 99) >= 18) return false
    if (filter === 'checked' && !r.checked_in_at) return false
    const s = q.trim().toLowerCase()
    return !s || [r.full_name, r.phone, r.email, r.team_name, r.ticket_code].some((v) => (v ?? '').toLowerCase().includes(s))
  })

  const act = async (fn: () => Promise<unknown>, done: string) => {
    setMsg(null)
    try {
      await fn()
      setMsg(done)
      void load()
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Could not save.')
    }
  }

  const csv = () => {
    const head = ['ticket', 'name', 'phone', 'email', 'country', 'age', 'guardian', 'guardian_phone', 'team', 'role', 'match_me', 'payment', 'checked_in', 'registered']
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const lines = regs.map((r) =>
      [r.ticket_code, r.full_name, r.phone, r.email, r.country, ageFrom(r.birth_year), r.guardian_name, r.guardian_phone, r.team_name, r.team_role, r.match_me, r.payment_status, r.checked_in_at, r.created_at]
        .map(esc)
        .join(','),
    )
    const blob = new Blob([[head.join(','), ...lines].join('\n')], { type: 'text/csv' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `atr-s3-kampala-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
  }

  const open = teams.filter((t) => t.members < RACE_S3.teamMax)

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {(
          [
            ['Registered', `${stats.total}/${RACE_S3.capacity}`],
            ['Teams', stats.teams],
            ['No team yet', stats.solo],
            ['Paid / waived', stats.paid],
            ['Under 18', stats.minors],
            ['Checked in', stats.checked],
            ['Countries', stats.countries],
          ] as const
        ).map(([l, v]) => (
          <div key={l} className="rounded-xl bg-white p-3 shadow-sm">
            <p className="text-[10px] font-extrabold uppercase tracking-[.12em] text-[#5d746e]">{l}</p>
            <p className="text-xl font-extrabold tabular-nums">{v}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(['all', 'unpaid', 'solo', 'minors', 'checked'] as const).map((f) => (
          <button key={f} type="button" onClick={() => setFilter(f)} className={`rounded-full px-3 py-1.5 text-xs font-bold ${filter === f ? 'bg-[#063b32] text-white' : 'bg-white'}`}>
            {f === 'all' ? 'Everyone' : f === 'unpaid' ? 'Not paid' : f === 'solo' ? 'Needs a team' : f === 'minors' ? 'Under 18' : 'Checked in'}
          </button>
        ))}
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, phone, team, ticket" className="fn-field mt-0 w-full py-2 text-sm sm:ml-auto sm:w-64" />
        <button type="button" onClick={csv} className="rounded-full bg-[#fbbf24] px-4 py-2 text-xs font-extrabold text-[#063b32]">
          Export CSV
        </button>
      </div>
      {msg ? <p className="text-sm font-bold text-[#087766]">{msg}</p> : null}

      <div className="overflow-x-auto rounded-2xl bg-white shadow-[var(--shadow-card)]">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-[#eef6f2] text-[11px] uppercase tracking-[.1em] text-[#5d746e]">
            <tr>
              <th className="p-3">Racer</th>
              <th className="p-3">Contact</th>
              <th className="p-3">Age</th>
              <th className="p-3">Team</th>
              <th className="p-3">Entry fee</th>
              <th className="p-3">Check-in</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const age = ageFrom(r.birth_year)
              return (
                <tr key={r.id} className="border-t border-[#e5efeb] align-top">
                  <td className="p-3">
                    <p className="font-bold">{r.full_name}</p>
                    <p className="font-mono text-xs text-[#5d746e]">{r.ticket_code}</p>
                  </td>
                  <td className="p-3 text-xs">
                    <p>{r.phone}</p>
                    <p className="text-[#5d746e]">{r.email}</p>
                    <p className="text-[#5d746e]">{r.country}</p>
                  </td>
                  <td className="p-3 text-xs">
                    {age ?? '—'}
                    {age !== null && age < 18 ? (
                      <p className="text-[#8b6207]">
                        Guardian: {r.guardian_name} · {r.guardian_phone}
                      </p>
                    ) : null}
                  </td>
                  <td className="p-3 text-xs">
                    {r.team_name ? (
                      <p className="font-bold">
                        {r.team_name}
                        {r.team_role === 'captain' ? ' (captain)' : ''}
                      </p>
                    ) : (
                      <select
                        defaultValue=""
                        onChange={(e) => e.target.value && void act(() => assignTeam(r.id, e.target.value), `${r.full_name} added to a team.`)}
                        className="rounded-lg border border-[#d9e9e4] px-2 py-1"
                      >
                        <option value="">{r.match_me ? 'Wants a match: assign…' : 'Assign to team…'}</option>
                        {open.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name} ({t.members}/{RACE_S3.teamMax})
                          </option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td className="p-3 text-xs">
                    <select
                      value={r.payment_status}
                      onChange={(e) => void act(() => setPayment(r.id, e.target.value as S3Registration['payment_status']), 'Payment updated.')}
                      className={`rounded-lg border px-2 py-1 ${r.payment_status === 'unpaid' ? 'border-[#f2c4bb] text-[#a44738]' : 'border-[#cfe9df] text-[#087766]'}`}
                    >
                      <option value="unpaid">Not paid</option>
                      <option value="paid">Paid</option>
                      <option value="waived">Waived</option>
                    </select>
                  </td>
                  <td className="p-3 text-xs">{r.checked_in_at ? `✓ ${new Date(r.checked_in_at).toLocaleTimeString()}` : '—'}</td>
                </tr>
              )
            })}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-[#5d746e]">
                  No racers here yet.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  )
}
