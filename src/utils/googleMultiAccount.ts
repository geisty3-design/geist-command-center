import type {
  BootstrapData,
  Clinic,
  CouncilEvent,
  FamilyItem,
  MbSession,
  MeritBadge,
  Shift,
} from '../types'
import {
  computeIsAddedByUserForWebGoogleEvent,
  isCouncilEventInPurview,
  isGoogleCalendarEventInPurview,
} from './calendarPurview'
import { formatTime12h, toIsoDate } from './date'

export type AccountRoleLabel = 'Personal' | 'Scouting / Frontier' | 'Work / Clinic' | 'Family'
export type SyncCategory = 'scouting' | 'clinic' | 'family'

export interface ConnectedGoogleAccount {
  email: string
  name: string
  picture?: string
  roleLabel: AccountRoleLabel
  mode: 'oauth' | 'linked'
  accessToken: string
  expiresAt: number
  syncCalendar: boolean
  syncDrive: boolean
  syncTasks: boolean
  syncGmail: boolean
}

export interface WebGoogleCalendarEvent {
  id: string
  rawEventId: string
  calendarId: string
  calendarName: string
  accountEmail: string
  roleLabel: string
  title: string
  dateIso: string
  timeLabel: string
  endTimeLabel: string
  allDay: boolean
  location: string
  startMs: number
  endMs: number
  geistSyncKey: string
  addedByUser?: boolean
  htmlLink?: string
}

export interface WebGoogleTaskItem {
  id: string
  accountEmail: string
  title: string
  notes: string
  dueIso: string
}

export interface WebGmailThreadItem {
  id: string
  threadId: string
  accountEmail: string
  subject: string
  from: string
  snippet: string
}

const ACCOUNTS_KEY = 'geist_google_accounts_v1'
const CLIENT_ID_KEY = 'geist_google_web_client_id'
export const SYNC_FILENAME = 'geist-command-center-sync.json'

const OAUTH_SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/calendar.readonly',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/gmail.readonly',
].join(' ')

const GEIST_ID_REGEX = /\[GEIST_ID:([^\]]+)\]/

export function extractGeistSyncKey(description?: string | null): string {
  if (!description) return ''
  const match = GEIST_ID_REGEX.exec(description)
  return match?.[1] || ''
}

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (cfg: {
            client_id: string
            scope: string
            prompt?: string
            hint?: string
            callback: (resp: { access_token?: string; expires_in?: number; error?: string }) => void
          }) => { requestAccessToken: (override?: { prompt?: string; hint?: string }) => void }
        }
      }
    }
  }
}

export const DEFAULT_GOOGLE_ACCOUNT_EMAIL = 'Geisty3@gmail.com'
const DEFAULT_ACCOUNT_KEY = 'geist-default-google-account-v1'
const SEEDED_DEFAULT_KEY = 'geist-seeded-geisty3-v191'

export function getDefaultGoogleAccountEmail(): string {
  try {
    return localStorage.getItem(DEFAULT_ACCOUNT_KEY) || DEFAULT_GOOGLE_ACCOUNT_EMAIL
  } catch {
    return DEFAULT_GOOGLE_ACCOUNT_EMAIL
  }
}

export function saveDefaultGoogleAccountEmail(email: string): void {
  localStorage.setItem(DEFAULT_ACCOUNT_KEY, email.trim())
}

export function loadSavedGoogleAccounts(): ConnectedGoogleAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY)
    const list: ConnectedGoogleAccount[] = raw ? (JSON.parse(raw) as ConnectedGoogleAccount[]) : []
    if (!localStorage.getItem(SEEDED_DEFAULT_KEY)) {
      if (!list.some((a) => a.email.toLowerCase() === DEFAULT_GOOGLE_ACCOUNT_EMAIL.toLowerCase())) {
        list.unshift({
          email: DEFAULT_GOOGLE_ACCOUNT_EMAIL,
          name: 'Geisty3',
          roleLabel: 'Personal',
          mode: 'linked',
          accessToken: '',
          expiresAt: 0,
          syncCalendar: true,
          syncDrive: true,
          syncTasks: false,
          syncGmail: true,
        })
        localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(list))
      }
      localStorage.setItem(SEEDED_DEFAULT_KEY, 'true')
    }
    const defLower = getDefaultGoogleAccountEmail().toLowerCase()
    return [...list].sort(
      (a, b) => Number(b.email.toLowerCase() === defLower) - Number(a.email.toLowerCase() === defLower)
    )
  } catch {
    return []
  }
}

export function saveGoogleAccounts(accounts: ConnectedGoogleAccount[]): void {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts))
}

export function getSavedWebClientId(): string {
  return localStorage.getItem(CLIENT_ID_KEY) || ''
}

export function saveWebClientId(clientId: string): void {
  localStorage.setItem(CLIENT_ID_KEY, clientId.trim())
}

export function inferRoleFromEmail(email: string): AccountRoleLabel {
  const lower = email.toLowerCase()
  if (lower.includes('scout') || lower.includes('troop') || lower.includes('frontier') || lower.includes('pack')) {
    return 'Scouting / Frontier'
  }
  if (lower.includes('derm') || lower.includes('clinic') || lower.includes('work') || lower.includes('med')) {
    return 'Work / Clinic'
  }
  if (lower.includes('family')) return 'Family'
  return 'Personal'
}

let gisScriptPromise: Promise<void> | null = null
function ensureGisScriptLoaded(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve()
  if (gisScriptPromise) return gisScriptPromise

  gisScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.defer = true
    script.onload = () => resolve()
    script.onerror = () => {
      gisScriptPromise = null
      reject(new Error('Unable to load Google Identity Services (check internet connection).'))
    }
    document.head.appendChild(script)
  })
  return gisScriptPromise
}

export async function connectGoogleAccountViaPopup(
  clientId: string,
  loginHint?: string
): Promise<ConnectedGoogleAccount> {
  const cleanClientId = clientId.trim()
  if (!cleanClientId) {
    throw new Error('Enter your Web OAuth 2.0 Client ID first (expand Setup Guide).')
  }
  await ensureGisScriptLoaded()
  if (!window.google?.accounts?.oauth2) {
    throw new Error('Google Identity Services unavailable.')
  }
  const effectiveHint = loginHint || getDefaultGoogleAccountEmail()

  return new Promise((resolve, reject) => {
    const client = window.google!.accounts.oauth2.initTokenClient({
      client_id: cleanClientId,
      scope: OAUTH_SCOPES,
      prompt: 'select_account',
      hint: effectiveHint,
      callback: async (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error || 'Google authorization canceled.'))
          return
        }
        try {
          const uRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
            headers: { Authorization: `Bearer ${resp.access_token}` },
          })
          if (!uRes.ok) throw new Error('Failed to fetch Google user profile.')
          const profile = await uRes.json()
          const email = String(profile.email || '')
          resolve({
            email,
            name: String(profile.name || email),
            picture: profile.picture ? String(profile.picture) : undefined,
            roleLabel: inferRoleFromEmail(email),
            mode: 'oauth',
            accessToken: resp.access_token,
            expiresAt: Date.now() + Number(resp.expires_in || 3600) * 1000,
            syncCalendar: true,
            syncDrive: true,
            syncTasks: false,
            syncGmail: true,
          })
        } catch (err) {
          reject(err)
        }
      },
    })
    client.requestAccessToken({ prompt: 'select_account', hint: effectiveHint })
  })
}

export function isAccountTokenActive(acc: ConnectedGoogleAccount): boolean {
  return acc.mode === 'oauth' && Boolean(acc.accessToken) && Date.now() < acc.expiresAt - 30_000
}

export function resolveTargetAccountForCategory(
  accounts: ConnectedGoogleAccount[],
  category: SyncCategory,
  requireActiveOAuth = true
): ConnectedGoogleAccount | undefined {
  const pool = accounts.filter((a) => a.syncCalendar && (!requireActiveOAuth || isAccountTokenActive(a)))
  if (pool.length === 0) return undefined
  const targetRole: AccountRoleLabel =
    category === 'scouting'
      ? 'Scouting / Frontier'
      : category === 'clinic'
        ? 'Work / Clinic'
        : 'Family'
  const defLower = getDefaultGoogleAccountEmail().toLowerCase()
  return (
    pool.find((a) => a.roleLabel === targetRole) ||
    pool.find((a) => a.email.toLowerCase() === defLower) ||
    pool[0]
  )
}

// Zero-OAuth 1-Click Google Calendar Event Template URL (supports multi-account authuser!)
export function buildGoogleCalendarTemplateUrl(params: {
  title: string
  details: string
  location?: string
  dateIso: string
  startTime24?: string
  endTime24?: string
  accountEmail?: string
}): string {
  const cleanDate = params.dateIso.replace(/-/g, '')
  const s = (params.startTime24 || '09:00').replace(':', '')
  const e = (params.endTime24 || '10:00').replace(':', '')
  const dates = `${cleanDate}T${s}00/${cleanDate}T${e}00`
  const q = new URLSearchParams({
    action: 'TEMPLATE',
    text: params.title,
    dates,
    details: params.details,
  })
  if (params.location) q.set('location', params.location)
  if (params.accountEmail) q.set('authuser', params.accountEmail)
  return `https://calendar.google.com/calendar/render?${q.toString()}`
}

// 1. Multi-Account Google Calendar (Reads Visible Calendars & Enforces Strict Hawk Mountain / Frontier / Added-By-Me Purview)
export async function fetchMultiAccountCalendarEvents(
  accounts: ConnectedGoogleAccount[]
): Promise<WebGoogleCalendarEvent[]> {
  const active = accounts.filter((a) => a.syncCalendar && isAccountTokenActive(a))
  if (active.length === 0) return []
  const knownUserEmails = accounts.map((a) => a.email).filter(Boolean)

  const timeMin = encodeURIComponent(new Date(Date.now() - 90 * 24 * 3600_000).toISOString())
  const timeMax = encodeURIComponent(new Date(Date.now() + 365 * 24 * 3600_000).toISOString())

  const lists = await Promise.all(
    active.map(async (acc) => {
      try {
        let calTargets: { id: string; summary: string; isOwned: boolean }[] = [
          { id: 'primary', summary: acc.roleLabel, isOwned: true },
        ]
        try {
          const listRes = await fetch(
            'https://www.googleapis.com/calendar/v3/users/me/calendarList?maxResults=250&showHidden=false&showDeleted=false',
            { headers: { Authorization: `Bearer ${acc.accessToken}` } }
          )
          if (listRes.ok) {
            const listJson = await listRes.json()
            const rawCals: Record<string, unknown>[] = Array.isArray(listJson.items) ? listJson.items : []
            const discovered = rawCals
              .filter((c) => !c.deleted && !c.hidden && c.selected !== false && String(c.id || '').trim().length > 0)
              .slice(0, 50)
              .map((c) => ({
                id: String(c.id),
                summary: String(c.summaryOverride || c.summary || acc.roleLabel).trim() || acc.roleLabel,
                isOwned: Boolean(c.primary) || c.accessRole === 'owner',
              }))
            if (discovered.length > 0) {
              calTargets = discovered
            }
          }
        } catch {
          // Fall back to primary calendar if calendarList fails
        }

        const perCal = await Promise.all(
          calTargets.map(async (cal) => {
            const encCalId = encodeURIComponent(cal.id)
            const res = await fetch(
              `https://www.googleapis.com/calendar/v3/calendars/${encCalId}/events?singleEvents=true&orderBy=startTime&maxResults=500&timeMin=${timeMin}&timeMax=${timeMax}`,
              { headers: { Authorization: `Bearer ${acc.accessToken}` } }
            )
            if (!res.ok) return []
            const data = await res.json()
            const items: Record<string, unknown>[] = Array.isArray(data.items) ? data.items : []
            const mapped: WebGoogleCalendarEvent[] = []
            for (const ev of items) {
              if (ev.status === 'cancelled') continue
              const start = (ev.start || {}) as Record<string, string>
              const end = (ev.end || {}) as Record<string, string>
              const allDay = Boolean(start.date && !start.dateTime)
              const startObj = start.dateTime ? new Date(start.dateTime) : new Date(`${start.date}T00:00:00`)
              const endObj = end.dateTime ? new Date(end.dateTime) : new Date(`${end.date || start.date}T23:59:00`)
              const dateIso = allDay ? String(start.date) : toIsoDate(startObj)
              const timeLabel = allDay
                ? 'All day'
                : startObj.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
              const endTimeLabel = allDay
                ? ''
                : endObj.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
              const desc = String(ev.description || '')
              const extProps = (ev.extendedProperties as { private?: Record<string, string> } | undefined)?.private
              const geistSyncKey = extProps?.geistSyncKey || extractGeistSyncKey(desc)
              const cleanSummary = String(ev.summary || '').trim() || cal.summary || '(Calendar Event)'
              const loc = String(ev.location || '')
              const creatorObj = ev.creator as { email?: string; self?: boolean } | undefined
              const organizerObj = ev.organizer as { email?: string; self?: boolean } | undefined
              const iCalUID = String(ev.iCalUID || '')

              const addedByUser = computeIsAddedByUserForWebGoogleEvent({
                accountEmail: acc.email,
                calendarId: cal.id === 'primary' ? acc.email : cal.id,
                isOwnedCalendar: cal.isOwned,
                organizerEmail: organizerObj?.email || '',
                creatorEmail: creatorObj?.email || '',
                isCreatorOrOrganizerSelf: Boolean(creatorObj?.self || organizerObj?.self),
                description: desc,
                geistSyncKey,
                knownUserEmails,
                iCalUID,
              })

              if (
                !isGoogleCalendarEventInPurview({
                  title: cleanSummary,
                  location: loc,
                  description: desc,
                  isAddedByUser: addedByUser,
                  geistSyncKey,
                })
              ) {
                continue
              }

              mapped.push({
                id: `${acc.email}-${cal.id}-${String(ev.id)}`,
                rawEventId: String(ev.id || ''),
                calendarId: cal.id,
                calendarName: cal.summary,
                accountEmail: acc.email,
                roleLabel: acc.roleLabel,
                title: cleanSummary,
                dateIso,
                timeLabel,
                endTimeLabel,
                allDay,
                location: loc,
                startMs: Number.isNaN(startObj.getTime()) ? 0 : startObj.getTime(),
                endMs: Number.isNaN(endObj.getTime()) ? 0 : endObj.getTime(),
                geistSyncKey,
                addedByUser,
                htmlLink: ev.htmlLink ? String(ev.htmlLink) : undefined,
              })
            }
            return mapped
          })
        )
        return perCal.flat()
      } catch {
        return []
      }
    })
  )

  const seen = new Set<string>()
  return lists
    .flat()
    .sort((a, b) => a.startMs - b.startMs)
    .filter((ev) => {
      const dedupe = `${ev.accountEmail}|${ev.calendarId}|${ev.rawEventId || ev.title}|${ev.dateIso}|${ev.timeLabel}`
      if (seen.has(dedupe)) return false
      seen.add(dedupe)
      return true
    })
}

const CALENDAR_PREFIX_STRIPPER =
  /^(?:\[[^\]]+\]\s*|derm(?:atology)?\s+partners\s*(?:shift)?\s*[—\-:]\s*|mb\s+counseling\s*:\s*|merit\s+badge\s*:\s*|shift\s*:\s*)/i

export function normalizeCalendarTitle(raw: string): string {
  return raw
    .trim()
    .replace(CALENDAR_PREFIX_STRIPPER, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export function wasImportedFromGoogleCalendar(notes?: string): boolean {
  return Boolean(notes && notes.toLowerCase().includes('auto-imported from google calendar'))
}

export function isEventAlreadyOnWebGoogleCalendar(
  existingEvents: Pick<WebGoogleCalendarEvent, 'dateIso' | 'title' | 'location' | 'geistSyncKey'>[],
  params: {
    dateIso: string
    candidateTitle: string
    syncKey?: string
    candidateNotes?: string
    clinicName?: string
    clinicAddress?: string
    badgeName?: string
  }
): boolean {
  if (wasImportedFromGoogleCalendar(params.candidateNotes)) return true
  if (
    params.syncKey &&
    existingEvents.some(
      (e) => e.geistSyncKey && e.geistSyncKey.toLowerCase() === params.syncKey!.toLowerCase()
    )
  ) {
    return true
  }

  const sameDay = existingEvents.filter((e) => e.dateIso === params.dateIso)
  if (sameDay.length === 0) return false

  const normCand = normalizeCalendarTitle(params.candidateTitle)

  for (const ev of sameDay) {
    const normEx = normalizeCalendarTitle(ev.title)
    if (normCand && normEx) {
      if (normCand === normEx) return true
      if (normEx.length >= 5 && normCand.includes(normEx)) return true
      if (normCand.length >= 5 && normEx.includes(normCand)) return true
    }

    if (params.clinicName) {
      const baseTown = params.clinicName.split('(')[0].split('—')[0].split('-')[0].trim().toLowerCase()
      const combined = `${ev.title} ${ev.location}`.toLowerCase()
      if (baseTown.length >= 4 && combined.includes(baseTown)) return true
      const street = (params.clinicAddress || '').split(',')[0].trim().toLowerCase()
      if (street.length >= 6 && combined.includes(street)) return true
    }

    if (params.badgeName) {
      const cleanBadge = params.badgeName.trim().toLowerCase()
      if (cleanBadge.length >= 4 && ev.title.toLowerCase().includes(cleanBadge)) return true
    }

    if (normCand.includes('roundtable') && normEx.includes('roundtable')) return true
  }
  return false
}

async function upsertCalendarEventOnAccount(
  account: ConnectedGoogleAccount,
  payload: {
    title: string
    description: string
    location: string
    dateIso: string
    startTime24: string
    endTime24: string
    syncKey: string
    reminderMinutes?: number
    candidateNotes?: string
    clinicName?: string
    clinicAddress?: string
    badgeName?: string
  }
): Promise<boolean> {
  if (!isAccountTokenActive(account)) return false
  if (
    wasImportedFromGoogleCalendar(payload.candidateNotes) ||
    wasImportedFromGoogleCalendar(payload.description)
  ) {
    return false
  }

  // Hard Zero-Clutter Rule: check if this event (by syncKey OR semantic same-day match) is ALREADY on the user's calendar
  try {
    const qProp = encodeURIComponent(`geistSyncKey=${payload.syncKey}`)
    const searchRes = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events?privateExtendedProperty=${qProp}&maxResults=1`,
      { headers: { Authorization: `Bearer ${account.accessToken}` } }
    )
    if (searchRes.ok) {
      const sJson = await searchRes.json()
      if (sJson.items?.[0]?.id) return false // Already on calendar — do NOT duplicate!
    }

    const dayStart = encodeURIComponent(new Date(`${payload.dateIso}T00:00:00`).toISOString())
    const dayEnd = encodeURIComponent(new Date(`${payload.dateIso}T23:59:59`).toISOString())
    const dayRes = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&maxResults=100&timeMin=${dayStart}&timeMax=${dayEnd}`,
      { headers: { Authorization: `Bearer ${account.accessToken}` } }
    )
    if (dayRes.ok) {
      const dJson = await dayRes.json()
      const rawItems: Record<string, unknown>[] = Array.isArray(dJson.items) ? dJson.items : []
      const existingSameDay = rawItems
        .filter((ev) => ev.status !== 'cancelled')
        .map((ev) => {
          const desc = String(ev.description || '')
          const m = desc.match(/\[GEIST_ID:([^\]]+)\]/)
          return {
            dateIso: payload.dateIso,
            title: String(ev.summary || ''),
            location: String(ev.location || ''),
            geistSyncKey: m?.[1] || '',
          }
        })
      if (
        isEventAlreadyOnWebGoogleCalendar(existingSameDay, {
          dateIso: payload.dateIso,
          candidateTitle: payload.title,
          syncKey: payload.syncKey,
          candidateNotes: payload.candidateNotes,
          clinicName: payload.clinicName,
          clinicAddress: payload.clinicAddress,
          badgeName: payload.badgeName,
        })
      ) {
        return false // Already on calendar — skip inserting so we never clutter!
      }
    }
  } catch {
    // proceed only if check unavailable
  }

  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/New_York'
  const taggedDescription = payload.description.includes(`[GEIST_ID:${payload.syncKey}]`)
    ? payload.description
    : `${payload.description}\n\n[GEIST_ID:${payload.syncKey}]`.trim()

  const body = {
    summary: payload.title,
    description: taggedDescription,
    location: payload.location,
    start: { dateTime: `${payload.dateIso}T${payload.startTime24 || '09:00'}:00`, timeZone: tz },
    end: { dateTime: `${payload.dateIso}T${payload.endTime24 || '10:00'}:00`, timeZone: tz },
    extendedProperties: {
      private: {
        geistSyncKey: payload.syncKey,
      },
    },
    reminders: payload.reminderMinutes
      ? {
          useDefault: false,
          overrides: [{ method: 'popup', minutes: payload.reminderMinutes }],
        }
      : { useDefault: true },
  }

  const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${account.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })
  return res.ok
}

export async function deleteCalendarEventBySyncKey(
  accounts: ConnectedGoogleAccount[],
  syncKey: string
): Promise<boolean> {
  const active = accounts.filter((a) => a.syncCalendar && isAccountTokenActive(a))
  let removed = false
  for (const acc of active) {
    try {
      const qProp = encodeURIComponent(`geistSyncKey=${syncKey}`)
      const res = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events?privateExtendedProperty=${qProp}&maxResults=3`,
        { headers: { Authorization: `Bearer ${acc.accessToken}` } }
      )
      if (!res.ok) continue
      const json = await res.json()
      const items: { id?: string }[] = Array.isArray(json.items) ? json.items : []
      for (const item of items) {
        if (!item.id) continue
        const del = await fetch(
          `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(item.id)}`,
          {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${acc.accessToken}` },
          }
        )
        if (del.ok || del.status === 204) removed = true
      }
    } catch {
      // ignore network error
    }
  }
  return removed
}

export async function syncSingleMbSessionToGoogle(
  accounts: ConnectedGoogleAccount[],
  session: MbSession,
  badge: MeritBadge | undefined,
  openTemplateFallback = false
): Promise<{ syncedVia: 'oauth' | 'template' | 'none'; accountEmail?: string }> {
  if (wasImportedFromGoogleCalendar(session.notes)) return { syncedVia: 'none' }
  const bName = badge?.name || session.badge_id
  const prereqs = badge?.prerequisites?.length
    ? `\nPrerequisites:\n• ${badge.prerequisites.join('\n• ')}`
    : ''
  const title = `MB Counseling: ${bName} — ${session.scout_name} (${session.format})`
  const description = `Scouting America Merit Badge Counseling (${bName}). ${session.notes}${prereqs}`.trim()
  const endTime = session.end_time || '19:30'

  const oauthAcc = resolveTargetAccountForCategory(accounts, 'scouting', true)
  if (oauthAcc) {
    const ok = await upsertCalendarEventOnAccount(oauthAcc, {
      title,
      description,
      location: session.location_or_link,
      dateIso: session.date,
      startTime24: session.start_time,
      endTime24: endTime,
      syncKey: `mb:${session.id}`,
      reminderMinutes: 20,
      candidateNotes: session.notes,
      badgeName: bName,
    })
    return { syncedVia: ok ? 'oauth' : 'none', accountEmail: oauthAcc.email }
  }

  if (openTemplateFallback && typeof window !== 'undefined') {
    const linkedAcc = resolveTargetAccountForCategory(accounts, 'scouting', false)
    const url = buildGoogleCalendarTemplateUrl({
      title,
      details: `${description}\n\n[GEIST_ID:mb:${session.id}]`,
      location: session.location_or_link,
      dateIso: session.date,
      startTime24: session.start_time,
      endTime24: endTime,
      accountEmail: linkedAcc?.email,
    })
    window.open(url, '_blank', 'noopener,noreferrer')
    return { syncedVia: 'template', accountEmail: linkedAcc?.email }
  }
  return { syncedVia: 'none' }
}

export async function syncSingleShiftToGoogle(
  accounts: ConnectedGoogleAccount[],
  shift: Shift,
  clinic: Clinic | undefined,
  openTemplateFallback = false
): Promise<{ syncedVia: 'oauth' | 'template' | 'none'; accountEmail?: string }> {
  if (wasImportedFromGoogleCalendar(shift.notes)) return { syncedVia: 'none' }
  const cName = clinic?.name || shift.clinic_id
  const location = clinic?.address || `Dermatology Partners ${cName}`
  const title = `Derm Partners Shift — ${cName}`
  const description = `Leave Birdsboro (19508) by ${formatTime12h(shift.leave_by)} (${shift.round_trip_miles} mi RT${clinic?.route_note ? ` · ${clinic.route_note}` : ''}). ${shift.notes}`.trim()
  const reminder = (clinic?.est_drive_minutes || 30) + (shift.buffer_minutes || 15) + 10
  const endTime = shift.end_time || '16:30'

  const oauthAcc = resolveTargetAccountForCategory(accounts, 'clinic', true)
  if (oauthAcc) {
    const ok = await upsertCalendarEventOnAccount(oauthAcc, {
      title,
      description,
      location,
      dateIso: shift.date,
      startTime24: shift.start_time,
      endTime24: endTime,
      syncKey: `shift:${shift.id}`,
      reminderMinutes: reminder,
      candidateNotes: shift.notes,
      clinicName: cName,
      clinicAddress: clinic?.address,
    })
    return { syncedVia: ok ? 'oauth' : 'none', accountEmail: oauthAcc.email }
  }

  if (openTemplateFallback && typeof window !== 'undefined') {
    const linkedAcc = resolveTargetAccountForCategory(accounts, 'clinic', false)
    const url = buildGoogleCalendarTemplateUrl({
      title,
      details: `${description}\n\n[GEIST_ID:shift:${shift.id}]`,
      location,
      dateIso: shift.date,
      startTime24: shift.start_time,
      endTime24: endTime,
      accountEmail: linkedAcc?.email,
    })
    window.open(url, '_blank', 'noopener,noreferrer')
    return { syncedVia: 'template', accountEmail: linkedAcc?.email }
  }
  return { syncedVia: 'none' }
}

export async function syncSingleCouncilEventToGoogle(
  accounts: ConnectedGoogleAccount[],
  event: CouncilEvent,
  openTemplateFallback = false
): Promise<{ syncedVia: 'oauth' | 'template' | 'none'; accountEmail?: string }> {
  if (wasImportedFromGoogleCalendar(event.notes)) return { syncedVia: 'none' }
  const startTime = event.time || '19:00'
  const [h, m] = startTime.split(':').map(Number)
  const endTotal = ((Number.isNaN(h) ? 19 : h) * 60 + (Number.isNaN(m) ? 0 : m) + 90) % (24 * 60)
  const endTime = `${String(Math.floor(endTotal / 60)).padStart(2, '0')}:${String(endTotal % 60).padStart(2, '0')}`
  const title = `[${event.district}] ${event.title}`
  const description = `Hawk Mountain Council (${event.role_tag || 'Scouting'}). ${event.notes}`.trim()

  const oauthAcc = resolveTargetAccountForCategory(accounts, 'scouting', true)
  if (oauthAcc) {
    const ok = await upsertCalendarEventOnAccount(oauthAcc, {
      title,
      description,
      location: event.location,
      dateIso: event.date,
      startTime24: startTime,
      endTime24: endTime,
      syncKey: `council:${event.id}`,
      reminderMinutes: 30,
      candidateNotes: event.notes,
    })
    return { syncedVia: ok ? 'oauth' : 'none', accountEmail: oauthAcc.email }
  }

  if (openTemplateFallback && typeof window !== 'undefined') {
    const linkedAcc = resolveTargetAccountForCategory(accounts, 'scouting', false)
    const url = buildGoogleCalendarTemplateUrl({
      title,
      details: `${description}\n\n[GEIST_ID:council:${event.id}]`,
      location: event.location,
      dateIso: event.date,
      startTime24: startTime,
      endTime24: endTime,
      accountEmail: linkedAcc?.email,
    })
    window.open(url, '_blank', 'noopener,noreferrer')
    return { syncedVia: 'template', accountEmail: linkedAcc?.email }
  }
  return { syncedVia: 'none' }
}

export async function syncSingleFamilyItemToGoogle(
  accounts: ConnectedGoogleAccount[],
  item: FamilyItem,
  openTemplateFallback = false
): Promise<{ syncedVia: 'oauth' | 'template' | 'none'; accountEmail?: string }> {
  if (!item.due_date || !/^\d{4}-\d{2}-\d{2}$/.test(item.due_date)) return { syncedVia: 'none' }
  if (wasImportedFromGoogleCalendar(item.notes)) return { syncedVia: 'none' }
  const laneCap = item.lane.charAt(0).toUpperCase() + item.lane.slice(1)
  const title = `[${laneCap}] ${item.title}`
  const description = [item.subtag, item.notes].filter(Boolean).join(' — ')

  const oauthAcc = resolveTargetAccountForCategory(accounts, 'family', true)
  if (oauthAcc) {
    const ok = await upsertCalendarEventOnAccount(oauthAcc, {
      title,
      description,
      location: '',
      dateIso: item.due_date,
      startTime24: '09:00',
      endTime24: '10:00',
      syncKey: `family:${item.id}`,
      reminderMinutes: 30,
      candidateNotes: item.notes,
    })
    return { syncedVia: ok ? 'oauth' : 'none', accountEmail: oauthAcc.email }
  }

  if (openTemplateFallback && typeof window !== 'undefined') {
    const linkedAcc = resolveTargetAccountForCategory(accounts, 'family', false)
    const url = buildGoogleCalendarTemplateUrl({
      title,
      details: `${description}\n\n[GEIST_ID:family:${item.id}]`,
      dateIso: item.due_date,
      startTime24: '09:00',
      endTime24: '10:00',
      accountEmail: linkedAcc?.email,
    })
    window.open(url, '_blank', 'noopener,noreferrer')
    return { syncedVia: 'template', accountEmail: linkedAcc?.email }
  }
  return { syncedVia: 'none' }
}

export async function pushSchedulesToAccountCalendar(
  account: ConnectedGoogleAccount,
  sessions: MbSession[],
  shifts: Shift[],
  badges: MeritBadge[],
  clinics: Clinic[],
  councilEvents: CouncilEvent[] = [],
  familyItems: FamilyItem[] = []
): Promise<number> {
  if (!isAccountTokenActive(account)) {
    throw new Error(`Re-authorize ${account.email} first to push calendar events.`)
  }
  const badgeMap = Object.fromEntries(badges.map((b) => [b.id, b]))
  const clinicMap = Object.fromEntries(clinics.map((c) => [c.id, c]))
  let pushed = 0

  for (const s of sessions) {
    const badge = badgeMap[s.badge_id]
    const bName = badge?.name || s.badge_id
    const ok = await upsertCalendarEventOnAccount(account, {
      title: `MB Counseling: ${bName} — ${s.scout_name} (${s.format})`,
      description: `Scouting America Merit Badge Counseling (${bName}). ${s.notes}`.trim(),
      location: s.location_or_link,
      dateIso: s.date,
      startTime24: s.start_time,
      endTime24: s.end_time || '19:30',
      syncKey: `mb:${s.id}`,
      reminderMinutes: 20,
    })
    if (ok) pushed += 1
  }

  for (const ev of councilEvents.filter((e) => isCouncilEventInPurview(e))) {
    const startTime = ev.time || '19:00'
    const [h, m] = startTime.split(':').map(Number)
    const endTotal = ((Number.isNaN(h) ? 19 : h) * 60 + (Number.isNaN(m) ? 0 : m) + 90) % (24 * 60)
    const endTime = `${String(Math.floor(endTotal / 60)).padStart(2, '0')}:${String(endTotal % 60).padStart(2, '0')}`
    const ok = await upsertCalendarEventOnAccount(account, {
      title: `[${ev.district}] ${ev.title}`,
      description: `Hawk Mountain Council (${ev.role_tag}). ${ev.notes}`.trim(),
      location: ev.location,
      dateIso: ev.date,
      startTime24: startTime,
      endTime24: endTime,
      syncKey: `council:${ev.id}`,
      reminderMinutes: 30,
    })
    if (ok) pushed += 1
  }

  for (const sh of shifts) {
    const clinic = clinicMap[sh.clinic_id]
    const cName = clinic?.name || sh.clinic_id
    const ok = await upsertCalendarEventOnAccount(account, {
      title: `Derm Partners Shift — ${cName}`,
      description: `Leave Birdsboro (19508) by ${formatTime12h(sh.leave_by)} (${sh.round_trip_miles} mi RT). ${sh.notes}`.trim(),
      location: clinic?.address || `Dermatology Partners ${cName}`,
      dateIso: sh.date,
      startTime24: sh.start_time,
      endTime24: sh.end_time || '16:30',
      syncKey: `shift:${sh.id}`,
      reminderMinutes: (clinic?.est_drive_minutes || 30) + (sh.buffer_minutes || 15) + 10,
    })
    if (ok) pushed += 1
  }

  for (const fi of familyItems.filter((f) => !f.completed && /^\d{4}-\d{2}-\d{2}$/.test(f.due_date))) {
    const laneCap = fi.lane.charAt(0).toUpperCase() + fi.lane.slice(1)
    const ok = await upsertCalendarEventOnAccount(account, {
      title: `[${laneCap}] ${fi.title}`,
      description: [fi.subtag, fi.notes].filter(Boolean).join(' — '),
      location: '',
      dateIso: fi.due_date,
      startTime24: '09:00',
      endTime24: '10:00',
      syncKey: `family:${fi.id}`,
      reminderMinutes: 30,
    })
    if (ok) pushed += 1
  }

  return pushed
}

export async function syncAllSchedulesSmartAcrossAccounts(
  accounts: ConnectedGoogleAccount[],
  data: BootstrapData
): Promise<number> {
  const badgeMap = Object.fromEntries(data.meritBadges.map((b) => [b.id, b]))
  const clinicMap = Object.fromEntries(data.clinics.map((c) => [c.id, c]))
  let count = 0

  for (const s of data.mbSessions) {
    const res = await syncSingleMbSessionToGoogle(accounts, s, badgeMap[s.badge_id], false)
    if (res.syncedVia === 'oauth') count += 1
  }
  for (const ev of data.councilEvents.filter((e) => isCouncilEventInPurview(e))) {
    const res = await syncSingleCouncilEventToGoogle(accounts, ev, false)
    if (res.syncedVia === 'oauth') count += 1
  }
  for (const sh of data.shifts) {
    const res = await syncSingleShiftToGoogle(accounts, sh, clinicMap[sh.clinic_id], false)
    if (res.syncedVia === 'oauth') count += 1
  }
  for (const fi of data.familyItems.filter((f) => !f.completed && /^\d{4}-\d{2}-\d{2}$/.test(f.due_date))) {
    const res = await syncSingleFamilyItemToGoogle(accounts, fi, false)
    if (res.syncedVia === 'oauth') count += 1
  }
  return count
}

// Zero-OAuth .ics Calendar Export (imports into any Google Calendar account)
export function buildIcsScheduleExport(
  sessions: MbSession[],
  shifts: Shift[],
  badges: MeritBadge[],
  clinics: Clinic[],
  councilEvents: CouncilEvent[] = []
): string {
  const badgeMap = Object.fromEntries(badges.map((b) => [b.id, b]))
  const clinicMap = Object.fromEntries(clinics.map((c) => [c.id, c]))
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Geist Command Center//Scouting & Clinic//EN',
  ]

  const toIcsDt = (dateIso: string, time24: string) =>
    `${dateIso.replace(/-/g, '')}T${(time24 || '08:00').replace(':', '')}00`

  for (const s of sessions) {
    const bName = badgeMap[s.badge_id]?.name || s.badge_id
    lines.push(
      'BEGIN:VEVENT',
      `UID:mb-${s.id}@geist-command-center`,
      `DTSTART:${toIcsDt(s.date, s.start_time)}`,
      `DTEND:${toIcsDt(s.date, s.end_time || '19:30')}`,
      `SUMMARY:MB Counseling: ${bName} - ${s.scout_name} (${s.format})`,
      `LOCATION:${s.location_or_link}`,
      `DESCRIPTION:${s.notes} [GEIST_ID:mb:${s.id}]`,
      'END:VEVENT'
    )
  }

  for (const ev of councilEvents.filter((e) => isCouncilEventInPurview(e))) {
    const startTime = ev.time || '19:00'
    const [h, m] = startTime.split(':').map(Number)
    const endTotal = ((Number.isNaN(h) ? 19 : h) * 60 + (Number.isNaN(m) ? 0 : m) + 90) % (24 * 60)
    const endTime = `${String(Math.floor(endTotal / 60)).padStart(2, '0')}:${String(endTotal % 60).padStart(2, '0')}`
    lines.push(
      'BEGIN:VEVENT',
      `UID:council-${ev.id}@geist-command-center`,
      `DTSTART:${toIcsDt(ev.date, startTime)}`,
      `DTEND:${toIcsDt(ev.date, endTime)}`,
      `SUMMARY:[${ev.district}] ${ev.title}`,
      `LOCATION:${ev.location}`,
      `DESCRIPTION:Hawk Mountain Council (${ev.role_tag}) [GEIST_ID:council:${ev.id}]`,
      'END:VEVENT'
    )
  }

  for (const sh of shifts) {
    const clinic = clinicMap[sh.clinic_id]
    const cName = clinic?.name || sh.clinic_id
    lines.push(
      'BEGIN:VEVENT',
      `UID:shift-${sh.id}@geist-command-center`,
      `DTSTART:${toIcsDt(sh.date, sh.start_time)}`,
      `DTEND:${toIcsDt(sh.date, sh.end_time || '16:30')}`,
      `SUMMARY:Derm Partners Shift - ${cName}`,
      `LOCATION:${clinic?.address || `Dermatology Partners ${cName}`}`,
      `DESCRIPTION:Leave Birdsboro 19508 by ${formatTime12h(sh.leave_by)} (${sh.round_trip_miles} mi RT). ${sh.notes} [GEIST_ID:shift:${sh.id}]`,
      'END:VEVENT'
    )
  }

  lines.push('END:VCALENDAR')
  return lines.join('\r\n')
}

// 2. Multi-Account Google Drive Sync (100% compatible with Pixel Android App!)
export function exportUniversalSyncObject(data: BootstrapData) {
  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    settings: data.settings,
    mbSessions: data.mbSessions,
    scoutProgress: data.scoutProgress,
    councilEvents: data.councilEvents,
    shifts: data.shifts,
    vehicles: data.vehicles,
    serviceLogs: data.serviceLogs,
    familyItems: data.familyItems,
    journalEntries: data.journalEntries,
    downtimeGames: data.downtimeGames,
    phillyTeams: data.phillyTeams,
    timeEntries: data.timeEntries || [],
    clinicPlaybooks: data.clinicPlaybooks || [],
    credentials: data.credentials || [],
    commissionerLogs: data.commissionerLogs || [],
  }
}

export const FAMILY_SYNC_FILENAME = 'geist-family-shared.json'

async function findDriveFileIdByName(accessToken: string, filename: string): Promise<string | null> {
  const q = encodeURIComponent(`name='${filename}' and trashed=false`)
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&spaces=drive&fields=files(id,name,modifiedTime)&pageSize=1`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  )
  if (!res.ok) throw new Error(`Drive search failed (HTTP ${res.status})`)
  const data = await res.json()
  return data.files?.[0]?.id || null
}

async function uploadNamedJsonToDrive(
  account: ConnectedGoogleAccount,
  filename: string,
  payloadObj: unknown
): Promise<void> {
  if (!isAccountTokenActive(account)) {
    throw new Error(`Re-authorize ${account.email} first.`)
  }
  const jsonPayload = JSON.stringify(payloadObj, null, 2)
  const existingId = await findDriveFileIdByName(account.accessToken, filename)

  if (existingId) {
    const res = await fetch(
      `https://www.googleapis.com/upload/drive/v3/files/${existingId}?uploadType=media`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${account.accessToken}`,
          'Content-Type': 'application/json; charset=UTF-8',
        },
        body: jsonPayload,
      }
    )
    if (!res.ok) throw new Error(`Drive update failed (HTTP ${res.status})`)
    return
  }

  const boundary = `geist_pwa_${Date.now()}`
  const metadata = JSON.stringify({ name: filename, mimeType: 'application/json' })
  const multipart = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    metadata,
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    jsonPayload,
    `--${boundary}--`,
  ].join('\r\n')

  const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${account.accessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: multipart,
  })
  if (!res.ok) throw new Error(`Drive upload failed (HTTP ${res.status})`)
}

async function downloadNamedJsonFromDrive(
  account: ConnectedGoogleAccount,
  filename: string
): Promise<Partial<BootstrapData>> {
  if (!isAccountTokenActive(account)) {
    throw new Error(`Re-authorize ${account.email} first.`)
  }
  const fileId = await findDriveFileIdByName(account.accessToken, filename)
  if (!fileId) {
    throw new Error(`No ${filename} found yet in ${account.email}'s Google Drive.`)
  }
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
    headers: { Authorization: `Bearer ${account.accessToken}` },
  })
  if (!res.ok) throw new Error(`Drive download failed (HTTP ${res.status})`)
  return (await res.json()) as Partial<BootstrapData>
}

export async function uploadUniversalSyncToDrive(
  account: ConnectedGoogleAccount,
  data: BootstrapData
): Promise<void> {
  await uploadNamedJsonToDrive(account, SYNC_FILENAME, exportUniversalSyncObject(data))
}

export async function downloadUniversalSyncFromDrive(
  account: ConnectedGoogleAccount
): Promise<Partial<BootstrapData>> {
  return downloadNamedJsonFromDrive(account, SYNC_FILENAME)
}

export async function uploadFamilySharedSyncToDrive(
  account: ConnectedGoogleAccount,
  familyPayloadObj: unknown
): Promise<void> {
  await uploadNamedJsonToDrive(account, FAMILY_SYNC_FILENAME, familyPayloadObj)
}

export async function downloadFamilySharedSyncFromDrive(
  account: ConnectedGoogleAccount
): Promise<Partial<BootstrapData>> {
  return downloadNamedJsonFromDrive(account, FAMILY_SYNC_FILENAME)
}

export const COCAPTAIN_ROOM_FILENAME = 'geist-cocaptain-v5-room.json'

export async function uploadCoCaptainRoomToDrive(
  account: ConnectedGoogleAccount,
  packetObj: unknown
): Promise<void> {
  await uploadNamedJsonToDrive(account, COCAPTAIN_ROOM_FILENAME, packetObj)
}

export async function downloadCoCaptainRoomFromDrive(
  account: ConnectedGoogleAccount
): Promise<unknown> {
  return downloadNamedJsonFromDrive(account, COCAPTAIN_ROOM_FILENAME)
}

// 3. Google Tasks disabled per v1.8.0 (sync strictly Calendar, Drive, and Gmail only)
export async function fetchMultiAccountTasks(
  _accounts: ConnectedGoogleAccount[]
): Promise<WebGoogleTaskItem[]> {
  return []
}

export async function completeGoogleTaskRemote(
  account: ConnectedGoogleAccount,
  taskId: string
): Promise<void> {
  await fetch(`https://tasks.googleapis.com/tasks/v1/lists/@default/tasks/${taskId}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${account.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ status: 'completed' }),
  })
}

export async function pushFamilyChecklistToGoogleTasks(
  account: ConnectedGoogleAccount,
  items: FamilyItem[]
): Promise<number> {
  if (!isAccountTokenActive(account)) throw new Error(`Re-authorize ${account.email} first.`)
  const openItems = items.filter((i) => !i.completed)
  let count = 0
  for (const item of openItems) {
    const body: Record<string, string> = {
      title: `[${item.lane.toUpperCase()}] ${item.title}`,
      notes: item.notes,
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(item.due_date)) {
      body.due = `${item.due_date}T12:00:00.000Z`
    }
    const res = await fetch('https://tasks.googleapis.com/tasks/v1/lists/@default/tasks', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${account.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    })
    if (res.ok) count += 1
  }
  return count
}

// 4. Multi-Account Gmail Digest
export async function fetchMultiAccountGmail(
  accounts: ConnectedGoogleAccount[]
): Promise<WebGmailThreadItem[]> {
  const active = accounts.filter((a) => a.syncGmail && isAccountTokenActive(a))
  const lists = await Promise.all(
    active.map(async (acc) => {
      try {
        const q = encodeURIComponent('is:unread OR is:starred')
        const listRes = await fetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=5&q=${q}`,
          { headers: { Authorization: `Bearer ${acc.accessToken}` } }
        )
        if (!listRes.ok) return []
        const listJson = await listRes.json()
        const refs: { id: string }[] = Array.isArray(listJson.messages) ? listJson.messages : []

        const details = await Promise.all(
          refs.map(async (ref) => {
            const dRes = await fetch(
              `https://gmail.googleapis.com/gmail/v1/users/me/messages/${ref.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From`,
              { headers: { Authorization: `Bearer ${acc.accessToken}` } }
            )
            if (!dRes.ok) return null
            const dJson = await dRes.json()
            const headers: { name: string; value: string }[] = dJson?.payload?.headers || []
            const subject =
              headers.find((h) => h.name === 'Subject')?.value || '(No subject)'
            const fromRaw = headers.find((h) => h.name === 'From')?.value || ''
            const from = fromRaw.split('<')[0].trim().replace(/^"|"$/g, '') || fromRaw
            return {
              id: ref.id,
              threadId: String(dJson.threadId || ref.id),
              accountEmail: acc.email,
              subject,
              from,
              snippet: String(dJson.snippet || ''),
            } satisfies WebGmailThreadItem
          })
        )
        return details.filter((d): d is WebGmailThreadItem => d !== null)
      } catch {
        return []
      }
    })
  )
  return lists.flat()
}

// 5. Surgical Purge of ALL Events Pushed by Geist Command Center ([GEIST_ID:...] / Synced from Geist Command Center)
export async function purgeAllGeistEventsFromWebGoogleCalendars(
  accounts: ConnectedGoogleAccount[]
): Promise<number> {
  const active = accounts.filter((a) => a.syncCalendar && isAccountTokenActive(a))
  if (active.length === 0) return 0

  let totalDeleted = 0

  for (const acc of active) {
    let calIds = ['primary']
    try {
      const listRes = await fetch(
        'https://www.googleapis.com/calendar/v3/users/me/calendarList?maxResults=250&showHidden=false&showDeleted=false',
        { headers: { Authorization: `Bearer ${acc.accessToken}` } }
      )
      if (listRes.ok) {
        const listJson = await listRes.json()
        const rawCals: Record<string, unknown>[] = Array.isArray(listJson.items) ? listJson.items : []
        const writable = rawCals
          .filter(
            (c) =>
              (c.accessRole === 'owner' || c.accessRole === 'writer') &&
              String(c.id || '').trim().length > 0
          )
          .map((c) => String(c.id))
        if (writable.length > 0) calIds = writable
      }
    } catch {
      // Fallback to primary calendar
    }

    for (const calId of calIds) {
      const encCalId = encodeURIComponent(calId)
      const seenEventIds = new Set<string>()
      for (const queryTerm of ['GEIST_ID', 'Geist Command Center']) {
        try {
          const q = encodeURIComponent(queryTerm)
          const res = await fetch(
            `https://www.googleapis.com/calendar/v3/calendars/${encCalId}/events?q=${q}&maxResults=500&singleEvents=false`,
            { headers: { Authorization: `Bearer ${acc.accessToken}` } }
          )
          if (!res.ok) continue
          const data = await res.json()
          const items: Record<string, unknown>[] = Array.isArray(data.items) ? data.items : []
          for (const ev of items) {
            const evId = String(ev.id || '').trim()
            if (!evId || seenEventIds.has(evId) || ev.status === 'cancelled') continue
            const desc = String(ev.description || '')
            const extProps = (ev.extendedProperties as { private?: Record<string, string> } | undefined)?.private
            const isGeistAdded =
              Boolean(extProps?.geistSyncKey) ||
              desc.includes('[GEIST_ID:') ||
              desc.includes('Synced from Geist Command Center')
            if (!isGeistAdded) continue

            seenEventIds.add(evId)
            const delRes = await fetch(
              `https://www.googleapis.com/calendar/v3/calendars/${encCalId}/events/${encodeURIComponent(evId)}`,
              {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${acc.accessToken}` },
              }
            )
            if (delRes.ok || delRes.status === 204 || delRes.status === 410) {
              totalDeleted += 1
            }
          }
        } catch {
          // Continue scanning remaining calendars
        }
      }
    }
  }

  return totalDeleted
}

