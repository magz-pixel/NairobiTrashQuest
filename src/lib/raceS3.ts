/**
 * Amazing Trash Race · Season 3 · Kampala (migration 034).
 * Edit the settings block when details are confirmed; nothing else needs to change.
 */
import { supabase } from './supabase'

export const RACE_S3 = {
  slug: 'amazing-trash-race-s3-kla',
  title: 'Amazing Trash Race · Season 3',
  city: 'Kampala, Uganda',
  /** Shown on the page and ticket. Replace 'TBA' when confirmed. */
  date: 'Date TBA',
  venue: 'Venue TBA',
  capacity: 200,
  teamMax: 5,
  minAge: 15,
  /** Entry fee: paid after registration. Set the amount once agreed, e.g. 'UGX 20,000'. */
  fee: 'To be announced: you pay after your place is confirmed',
  /** WhatsApp group for registered racers (leave empty to hide the button). */
  whatsappGroupUrl: '',
}

export interface S3Registration {
  id: string
  full_name: string
  phone: string
  email: string
  ticket_code: string
  team_id: string | null
  team_name: string | null
  team_role: 'member' | 'captain'
  match_me: boolean
  country: string | null
  birth_year: number | null
  guardian_name: string | null
  guardian_phone: string | null
  payment_status: 'unpaid' | 'paid' | 'waived'
  payment_note: string | null
  checked_in_at: string | null
  created_at: string
  user_id: string | null
}

export interface TeamSize {
  id: string
  name: string
  invite_code: string
  members: number
}

const SLUG = RACE_S3.slug

export function newTicketCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let s = ''
  for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)]
  return `ATR3-${s}`
}

export async function placesTaken(): Promise<number | null> {
  const { data, error } = await supabase.from('race_capacity').select('registered').eq('event_slug', SLUG).maybeSingle()
  if (error) return null
  return (data?.registered as number | undefined) ?? 0
}

export async function myRegistration(userId: string) {
  const { data } = await supabase.from('race_registrations').select('*').eq('event_slug', SLUG).eq('user_id', userId).maybeSingle()
  return (data as S3Registration | null) ?? null
}

export async function register(input: {
  userId: string
  email: string
  fullName: string
  phone: string
  country: string
  birthYear: number
  guardianName?: string
  guardianPhone?: string
}) {
  const { error } = await supabase.from('race_registrations').insert({
    event_slug: SLUG,
    city: 'kampala',
    user_id: input.userId,
    email: input.email,
    full_name: input.fullName.trim(),
    phone: input.phone.trim(),
    country: input.country.trim(),
    birth_year: input.birthYear,
    guardian_name: input.guardianName?.trim() || null,
    guardian_phone: input.guardianPhone?.trim() || null,
    consent: true,
    ticket_code: newTicketCode(),
  })
  if (error) throw error
}

export async function teamFor(teamId: string) {
  const { data } = await supabase.from('race_team_sizes').select('id,name,invite_code,members').eq('id', teamId).maybeSingle()
  return (data as TeamSize | null) ?? null
}

export async function teamByCode(code: string) {
  const { data } = await supabase
    .from('race_team_sizes')
    .select('id,name,invite_code,members')
    .eq('event_slug', SLUG)
    .eq('invite_code', code.trim().toUpperCase())
    .maybeSingle()
  return (data as TeamSize | null) ?? null
}

const rpc = async (fn: string, args: Record<string, unknown>) => {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw error
  return data
}
export const createTeam = (name: string) => rpc('race_create_team', { p_event: SLUG, p_name: name }) as Promise<string>
export const joinTeam = (code: string) => rpc('race_join_team', { p_event: SLUG, p_code: code }) as Promise<string>
export const leaveTeam = () => rpc('race_leave_team', { p_event: SLUG })
export const setMatchMe = (on: boolean) => rpc('race_set_match_me', { p_event: SLUG, p_on: on })
export const checkIn = (ticket: string) =>
  rpc('race_check_in', { p_ticket: ticket }) as Promise<{ full_name: string; team_name: string | null; payment_status: string; already: boolean }[]>
export const setPayment = (regId: string, status: S3Registration['payment_status'], note?: string) =>
  rpc('race_set_payment', { p_reg: regId, p_status: status, p_note: note ?? null })
export const assignTeam = (regId: string, teamId: string) => rpc('race_assign_team', { p_reg: regId, p_team: teamId })

/** Organisers: everyone registered for Season 3 (admins only, by RLS). */
export async function allRegistrations() {
  const { data } = await supabase.from('race_registrations').select('*').eq('event_slug', SLUG).order('created_at', { ascending: false })
  return (data ?? []) as S3Registration[]
}
export async function allTeams() {
  const { data } = await supabase.from('race_team_sizes').select('id,name,invite_code,members').eq('event_slug', SLUG).order('name')
  return (data ?? []) as TeamSize[]
}

export function teamInviteUrl(code: string) {
  return `${window.location.origin}/race?team=${encodeURIComponent(code)}`
}

export function ageFrom(birthYear: number | null) {
  return birthYear ? new Date().getFullYear() - birthYear : null
}
