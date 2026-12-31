import type { CouncilEvent } from '../types'

/**
 * v6.1.1 Strict Calendar & Council Purview Guardrail (Web PWA & Co-Captain App):
 * Keeps ONLY items that mention "Hawk Mountain", mention "Frontier", or were added by Chad himself.
 * Out-of-purview items (other Scouting districts like Cacoosing, Appalachian, Blue Mountain, Schuylkill,
 * subscribed read-only third-party calendars, or external invites not mentioning Hawk Mountain / Frontier)
 * are dropped completely instead of being dimmed or collapsed.
 */
export const USER_ADDED_COUNCIL_PREFIX = 'user-ce-'

const EXPLICIT_OUTSIDE_DISTRICT_NAMES = new Set([
  'cacoosing',
  'appalachian',
  'blue mountain',
  'schuylkill',
  'battlefield',
  'conestoga',
  'susquehanna',
  'minsi trails',
  'cradle of liberty',
  'chester county',
  'pennsylvania dutch',
  'pa dutch',
  'new birth of freedom',
  'anthracite',
])

const OUTSIDE_SCOUTING_TITLE_REGEX =
  /(?:\b(?:cacoosing)\b|^\s*\[(?:cacoosing|appalachian|blue\s+mountain|schuylkill|battlefield|conestoga|susquehanna|minsi\s+trails|cradle\s+of\s+liberty|anthracite)\]|(?:\b(?:appalachian|blue\s+mountain|schuylkill|battlefield|conestoga|susquehanna|minsi\s+trails|cradle\s+of\s+liberty|chester\s+county|pennsylvania\s+dutch|pa\s+dutch|new\s+birth\s+of\s+freedom|anthracite)\s+(?:district|council|roundtable|camporee|klondike|committee|commissioner|pinewood|court\s+of\s+honor|dinner|day\s+camp|cub\s+day\s+camp)))/i

const EXTERNAL_SCOUTING_FEED_SIGNATURES = [
  '247scouting.com',
  'scoutingevent.com',
  'hmc-bsa.org',
  'hawkmountainbsa',
  'blackpug',
  'tockify.com',
]

const SUBSCRIBED_SYSTEM_OR_URL_CALENDAR_TOKENS = [
  '#holiday@group.v.calendar.google.com',
  '#contacts@group.v.calendar.google.com',
  '#sports@group.v.calendar.google.com',
  '@import.calendar.google.com',
]

export function isExplicitOutsideScoutingDistrict(
  title: string,
  district = '',
  _location = ''
): boolean {
  const titleLower = (title || '').toLowerCase()
  const distLower = (district || '').trim().toLowerCase()
  if (titleLower.includes('frontier') || distLower.includes('frontier')) {
    return false
  }
  if (distLower && EXPLICIT_OUTSIDE_DISTRICT_NAMES.has(distLower)) {
    return true
  }
  return OUTSIDE_SCOUTING_TITLE_REGEX.test(title || '')
}

export function mentionsHawkMountainOrFrontier(params: {
  title: string
  location?: string
  description?: string
  district?: string
  roleTag?: string
}): boolean {
  if (isExplicitOutsideScoutingDistrict(params.title, params.district || '', params.location || '')) {
    return false
  }
  const combined = `${params.title || ''} ${params.district || ''} ${params.roleTag || ''} ${params.location || ''} ${params.description || ''}`.toLowerCase()
  return combined.includes('hawk mountain') || combined.includes('frontier')
}

export function isExternalScoutingFeedText(description = '', uidOrId = ''): boolean {
  const hay = `${description} ${uidOrId}`.toLowerCase()
  return EXTERNAL_SCOUTING_FEED_SIGNATURES.some((sig) => hay.includes(sig))
}

export function computeIsAddedByUserForWebGoogleEvent(params: {
  accountEmail: string
  calendarId: string
  isOwnedCalendar: boolean
  organizerEmail?: string
  creatorEmail?: string
  isCreatorOrOrganizerSelf?: boolean
  description?: string
  geistSyncKey?: string
  knownUserEmails?: string[]
  iCalUID?: string
}): boolean {
  const desc = params.description || ''
  if (params.geistSyncKey || desc.toLowerCase().includes('synced from geist command center')) {
    return true
  }
  if (isExternalScoutingFeedText(desc, params.iCalUID || '')) {
    return false
  }
  const calIdLower = (params.calendarId || '').trim().toLowerCase()
  if (SUBSCRIBED_SYSTEM_OR_URL_CALENDAR_TOKENS.some((tok) => calIdLower.includes(tok))) {
    return false
  }

  const userEmails = new Set<string>(['geisty3@gmail.com'])
  if (params.accountEmail) userEmails.add(params.accountEmail.trim().toLowerCase())
  for (const em of params.knownUserEmails || []) {
    if (em) userEmails.add(em.trim().toLowerCase())
  }

  const creatorLower = (params.creatorEmail || '').trim().toLowerCase()
  const orgLower = (params.organizerEmail || '').trim().toLowerCase()

  if (params.isCreatorOrOrganizerSelf) return true
  if (creatorLower && userEmails.has(creatorLower)) return true
  if (orgLower && userEmails.has(orgLower)) return true

  if (params.isOwnedCalendar) {
    if (!orgLower || (calIdLower && orgLower === calIdLower)) {
      return true
    }
  }
  return false
}

export function isGoogleCalendarEventInPurview(params: {
  title: string
  location?: string
  description?: string
  isAddedByUser: boolean
  geistSyncKey?: string
}): boolean {
  if (params.geistSyncKey) return true
  if (isExplicitOutsideScoutingDistrict(params.title, '', params.location || '')) {
    return false
  }
  if (params.isAddedByUser) return true
  return mentionsHawkMountainOrFrontier({
    title: params.title,
    location: params.location,
    description: params.description,
  })
}

export function isUserAddedCouncilEvent(event: CouncilEvent): boolean {
  if (event.id.startsWith(USER_ADDED_COUNCIL_PREFIX)) return true
  if (event.id.startsWith('ce-') || event.id.startsWith('auto-')) return false
  const notesLower = String(event.notes || '').toLowerCase()
  if (
    notesLower.includes('auto-imported') ||
    notesLower.includes('auto-detected') ||
    notesLower.includes('auto-scheduled') ||
    event.notes === 'Monthly Frontier District Roundtable.'
  ) {
    return false
  }
  return !isExplicitOutsideScoutingDistrict(event.title, event.district, event.location)
}

export function isCouncilEventInPurview(event: CouncilEvent): boolean {
  if (event.id.startsWith(USER_ADDED_COUNCIL_PREFIX)) return true
  if (isExplicitOutsideScoutingDistrict(event.title, event.district, event.location)) {
    return false
  }
  return (
    isUserAddedCouncilEvent(event) ||
    mentionsHawkMountainOrFrontier({
      title: event.title,
      location: event.location,
      description: event.notes,
      district: event.district,
      roleTag: event.role_tag,
    })
  )
}
