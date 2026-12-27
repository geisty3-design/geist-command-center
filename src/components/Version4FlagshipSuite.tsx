import { useMemo, useState } from 'react'
import {
  Camera,
  Car,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  DollarSign,
  Download,
  Fuel,
  MapPin,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react'
import type { BootstrapData, Clinic, Shift, TimeEntry } from '../types'
import {
  computeLeaveByLocal,
  computeReimbursableMiles,
  computeReimbursementDollars,
  daysBetween,
  DEFAULT_DEDUCTION_MILES,
  DEFAULT_HOURLY_RATE_USD,
  DEFAULT_RATE_PER_MILE,
  formatTime12h,
  formatUsd,
  isClinicReimbursable,
  todayIso,
} from '../utils/date'
import {
  ALL_BSA_MERIT_BADGES,
  findCatalogBadge,
  importFromScoutbookTextOrCsv,
  parseProfile,
  RANK_SPECS,
  type WebScoutbookYouthProfile,
} from './ScoutbookPlusYouthSuite'

// ============================================================================
// VERSION 4.0.0 FLAGSHIP SUITE — WEB PWA MIRROR (1:1 SCHEMA WITH ANDROID v4.0.0)
// 1. Live Two-Way Scoutbook Plus <-> Kids' Path to Eagle Readiness & Outdoor Locker
// 2. Adaptive Command Deck Focus Modes + "Ask Command Center" Instant Query Bar
// 3. 3-in-1 Work Schedule / Blue Card / Gas & PA Turnpike Toll Receipt OCR Scanner
// 4. Cub Scout Adventures (Lion -> AOL) + Eagle Form 512-728 Chronological Verifier
// 5. Net Take-Home Paycheck Forecaster + Tolls/Parking Add-On + Expense Portal Packet
// 6. Dual-Kia Soul (2023 & 2016) Digital Glovebox & Fuel Fill-Up / Real MPG Logbook
// 7. Time-Machine .geistbackup Snapshots + Selective Kids' Scouting Share Packet
// 8. 51-Clinic Travel CCMA Coverage Wall (PA / DE / MD)
// ============================================================================

export interface WebEagleSlotSpec {
  num: number
  slotId: string
  legacyWebId: string
  defaultTitle: string
  eagle: boolean
  eagleGroup: string
  candidateBadgeIds: string[]
}

export const WEB_EAGLE_21_SPECS: WebEagleSlotSpec[] = [
  { num: 1, slotId: 'eagle-first-aid', legacyWebId: 'first-aid', defaultTitle: 'First Aid', eagle: true, eagleGroup: 'single:first-aid', candidateBadgeIds: ['first-aid'] },
  { num: 2, slotId: 'eagle-cit-comm', legacyWebId: 'cit-community', defaultTitle: 'Cit. Community', eagle: true, eagleGroup: 'single:cit-community', candidateBadgeIds: ['cit-community'] },
  { num: 3, slotId: 'eagle-cit-nat', legacyWebId: 'cit-nation', defaultTitle: 'Cit. Nation', eagle: true, eagleGroup: 'single:cit-nation', candidateBadgeIds: ['cit-nation'] },
  { num: 4, slotId: 'eagle-cit-world', legacyWebId: 'cit-world', defaultTitle: 'Cit. World', eagle: true, eagleGroup: 'single:cit-world', candidateBadgeIds: ['cit-world'] },
  { num: 5, slotId: 'eagle-cit-soc', legacyWebId: 'cit-society', defaultTitle: 'Cit. Society', eagle: true, eagleGroup: 'single:cit-society', candidateBadgeIds: ['cit-society'] },
  { num: 6, slotId: 'eagle-comm', legacyWebId: 'communication', defaultTitle: 'Communication', eagle: true, eagleGroup: 'single:communication', candidateBadgeIds: ['communication'] },
  { num: 7, slotId: 'eagle-cooking', legacyWebId: 'cooking', defaultTitle: 'Cooking', eagle: true, eagleGroup: 'single:cooking', candidateBadgeIds: ['cooking'] },
  { num: 8, slotId: 'eagle-pers-fit', legacyWebId: 'personal-fitness', defaultTitle: 'Personal Fit.', eagle: true, eagleGroup: 'single:personal-fitness', candidateBadgeIds: ['personal-fitness'] },
  { num: 9, slotId: 'eagle-lifesaving-eprep', legacyWebId: 'eprep-lifesaving', defaultTitle: 'Lifesaving / E-Prep', eagle: true, eagleGroup: 'eprep-life', candidateBadgeIds: ['lifesaving', 'emergency-preparedness'] },
  { num: 10, slotId: 'eagle-pers-mgmt', legacyWebId: 'personal-mgmt', defaultTitle: 'Personal Mgmt', eagle: true, eagleGroup: 'single:personal-management', candidateBadgeIds: ['personal-management'] },
  { num: 11, slotId: 'eagle-camping', legacyWebId: 'camping', defaultTitle: 'Camping', eagle: true, eagleGroup: 'single:camping', candidateBadgeIds: ['camping'] },
  { num: 12, slotId: 'eagle-family-life', legacyWebId: 'family-life', defaultTitle: 'Family Life', eagle: true, eagleGroup: 'single:family-life', candidateBadgeIds: ['family-life'] },
  { num: 13, slotId: 'eagle-env-sust', legacyWebId: 'enviro-sustain', defaultTitle: 'Enviro / Sustain.', eagle: true, eagleGroup: 'env-sust', candidateBadgeIds: ['environmental-science', 'sustainability'] },
  { num: 14, slotId: 'eagle-swim-hike-cycle', legacyWebId: 'swimming-hike-cycle', defaultTitle: 'Swim / Hike / Cyc.', eagle: true, eagleGroup: 'swim-hike-cyc', candidateBadgeIds: ['swimming', 'hiking', 'cycling'] },
  { num: 15, slotId: 'elective-1', legacyWebId: 'elec-1', defaultTitle: 'Music', eagle: false, eagleGroup: '', candidateBadgeIds: ['music'] },
  { num: 16, slotId: 'elective-2', legacyWebId: 'elec-2', defaultTitle: 'Athletics', eagle: false, eagleGroup: '', candidateBadgeIds: ['athletics'] },
  { num: 17, slotId: 'elective-3', legacyWebId: 'elec-3', defaultTitle: 'Healthcare', eagle: false, eagleGroup: '', candidateBadgeIds: ['healthcare-professions'] },
  { num: 18, slotId: 'elective-4', legacyWebId: 'elec-4', defaultTitle: 'Astronomy', eagle: false, eagleGroup: '', candidateBadgeIds: ['astronomy'] },
  { num: 19, slotId: 'elective-5', legacyWebId: 'elec-5', defaultTitle: 'Geocaching', eagle: false, eagleGroup: '', candidateBadgeIds: ['geocaching'] },
  { num: 20, slotId: 'elective-6', legacyWebId: 'elec-6', defaultTitle: 'AI / Tech', eagle: false, eagleGroup: '', candidateBadgeIds: ['artificial-intelligence'] },
  { num: 21, slotId: 'elective-7', legacyWebId: 'elec-7', defaultTitle: 'Space Expl.', eagle: false, eagleGroup: '', candidateBadgeIds: ['space-exploration'] },
]

export interface WebEagleBinderRaw {
  earnedSlotIds: string[]
  earnedSlotIdsPipe?: string
  porMonthsCompleted: number
  projectPhaseIndex: number
  projectHoursLogged: number
  projectTitle: string
}

function parseJsonSafe<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function binderSettingKeyFor(scoutKey: 'aubree' | 'chase'): string {
  return scoutKey === 'chase' ? 'chaseEagleBinderJson' : 'aubreeEagleBinderJson'
}

export function parseEagleBinderCompat(raw: string | undefined): WebEagleBinderRaw {
  const parsed = parseJsonSafe<Partial<WebEagleBinderRaw>>(raw, {})
  const set = new Set<string>(Array.isArray(parsed.earnedSlotIds) ? parsed.earnedSlotIds : [])
  if (parsed.earnedSlotIdsPipe) {
    parsed.earnedSlotIdsPipe
      .split('||')
      .filter(Boolean)
      .forEach((s) => set.add(s))
  }
  return {
    earnedSlotIds: Array.from(set),
    porMonthsCompleted: Math.max(0, Math.min(6, Number(parsed.porMonthsCompleted) || 0)),
    projectPhaseIndex: Math.max(0, Math.min(4, Number(parsed.projectPhaseIndex) || 0)),
    projectHoursLogged: Math.max(0, Number(parsed.projectHoursLogged) || 0),
    projectTitle: String(parsed.projectTitle || ''),
  }
}

export function encodeEagleBinderCompat(b: WebEagleBinderRaw): string {
  const cleanIds = Array.from(new Set(b.earnedSlotIds)).sort()
  return JSON.stringify({
    earnedSlotIds: cleanIds,
    earnedSlotIdsPipe: cleanIds.join('||'),
    porMonthsCompleted: b.porMonthsCompleted,
    projectPhaseIndex: b.projectPhaseIndex,
    projectHoursLogged: Math.round(b.projectHoursLogged * 10) / 10,
    projectTitle: b.projectTitle,
  })
}

export interface WebLiveMedallion {
  spec: WebEagleSlotSpec
  displayTitle: string
  isEarned: boolean
  isInProgress: boolean
  fromScoutbook: boolean
  completedDateIso: string
  badgeId: string
  awardedDateIso: string
  counselorName: string
  status: 'IN_PROGRESS' | 'COMPLETED' | 'AWARDED' | ''
  notes: string
}

export interface WebLiveEagleReadiness {
  scoutKey: 'aubree' | 'chase'
  displayName: string
  currentRankName: string
  medallions: WebLiveMedallion[]
  eagleRequiredEarned: number
  electiveEarned: number
  earnedTotal: number
  porMonthsCompleted: number
  porDisplayLabel: string
  projectPhaseIndex: number
  projectHoursLogged: number
  projectTitle: string
  syncedFromScoutbookCount: number
}

export function deriveWebLiveEagleReadiness(
  scoutKey: 'aubree' | 'chase',
  settings: Record<string, string>
): WebLiveEagleReadiness {
  const binder = parseEagleBinderCompat(settings[binderSettingKeyFor(scoutKey)])
  const manualIds = new Set(binder.earnedSlotIds)
  const profile = parseProfile(settings[`scoutbookPlus_${scoutKey}_json`], scoutKey)
  const today = todayIso()

  const completedMbs = profile.meritBadges.filter(
    (m) => m.status === 'COMPLETED' || m.status === 'AWARDED'
  )
  const inProgMbs = profile.meritBadges.filter((m) => m.status === 'IN_PROGRESS')

  type SbHit = {
    badgeId: string
    name: string
    date: string
    awardedDateIso: string
    counselorName: string
    status: 'IN_PROGRESS' | 'COMPLETED' | 'AWARDED'
    notes: string
  }
  const eagleMatches = new Map<string, SbHit>()
  const overflowOrElective: SbHit[] = []

  for (const mb of completedMbs) {
    const cat =
      ALL_BSA_MERIT_BADGES.find((b) => b.id === mb.badgeId) || findCatalogBadge(mb.badgeName)
    const specHit = WEB_EAGLE_21_SPECS.filter((s) => s.eagle).find(
      (s) =>
        s.candidateBadgeIds.includes(mb.badgeId) ||
        (cat?.eagleGroup && s.eagleGroup === cat.eagleGroup)
    )
    const hit: SbHit = {
      badgeId: mb.badgeId,
      name: mb.badgeName,
      date: mb.completedDateIso,
      awardedDateIso: mb.awardedDateIso,
      counselorName: mb.counselorName,
      status: mb.status,
      notes: mb.notes,
    }
    if (specHit && !eagleMatches.has(specHit.slotId)) {
      eagleMatches.set(specHit.slotId, hit)
    } else {
      overflowOrElective.push(hit)
    }
  }

  const directElectiveBySlot = new Map<string, SbHit>()
  const remainingElectives = [...overflowOrElective]
  for (const eSpec of WEB_EAGLE_21_SPECS.filter((s) => !s.eagle)) {
    const idx = remainingElectives.findIndex((h) => eSpec.candidateBadgeIds.includes(h.badgeId))
    if (idx >= 0) {
      directElectiveBySlot.set(eSpec.slotId, remainingElectives.splice(idx, 1)[0])
    }
  }

  let elecCursor = 0
  const medallions: WebLiveMedallion[] = WEB_EAGLE_21_SPECS.map((spec) => {
    const manualHit = manualIds.has(spec.slotId) || manualIds.has(spec.legacyWebId)
    if (spec.eagle) {
      const sb = eagleMatches.get(spec.slotId)
      const inProg = inProgMbs.find((m) => spec.candidateBadgeIds.includes(m.badgeId))
      const earned = Boolean(sb) || manualHit
      return {
        spec,
        displayTitle: sb ? sb.name : inProg ? `${inProg.badgeName} (IP)` : spec.defaultTitle,
        isEarned: earned,
        isInProgress: !sb && Boolean(inProg),
        fromScoutbook: Boolean(sb),
        completedDateIso: sb?.date || '',
        badgeId: sb?.badgeId || inProg?.badgeId || spec.candidateBadgeIds[0] || '',
        awardedDateIso: sb?.awardedDateIso || '',
        counselorName: sb?.counselorName || inProg?.counselorName || '',
        status: sb?.status || (earned ? 'COMPLETED' : inProg ? 'IN_PROGRESS' : ''),
        notes: sb?.notes || inProg?.notes || '',
      }
    }
    const directElec = directElectiveBySlot.get(spec.slotId)
    const sbElec = directElec || remainingElectives[elecCursor]
    if (!directElec && sbElec) {
      elecCursor++
    }
    if (sbElec) {
      return {
        spec,
        displayTitle: sbElec.name,
        isEarned: true,
        isInProgress: false,
        fromScoutbook: true,
        completedDateIso: sbElec.date || '',
        badgeId: sbElec.badgeId,
        awardedDateIso: sbElec.awardedDateIso,
        counselorName: sbElec.counselorName,
        status: sbElec.status,
        notes: sbElec.notes,
      }
    }
    return {
      spec,
      displayTitle: spec.defaultTitle,
      isEarned: manualHit,
      isInProgress: false,
      fromScoutbook: false,
      completedDateIso: '',
      badgeId: spec.candidateBadgeIds[0] || '',
      awardedDateIso: '',
      counselorName: '',
      status: manualHit ? 'COMPLETED' : '',
      notes: '',
    }
  })

  const porDays = profile.positions.reduce((s, p) => {
    if (!p.startDateIso) return s
    return s + Math.max(0, daysBetween(p.startDateIso, p.endDateIso || today) + 1)
  }, 0)
  const sbPorMonths = Math.min(6, Math.floor(porDays / 30))
  const effectivePorMonths = Math.max(binder.porMonthsCompleted, sbPorMonths)

  const eagleProjHoursSb = profile.serviceProjects
    .filter((s) => s.isEagleProject)
    .reduce((acc, s) => acc + Math.max(0, s.hours || 0), 0)
  const effectiveProjHours =
    Math.round(Math.max(binder.projectHoursLogged, eagleProjHoursSb) * 10) / 10
  const effectiveTitle = profile.eagleProjectTitle.trim() || binder.projectTitle.trim()

  const rankMap = new Map(profile.ranks.map((r) => [r.rankId, r]))
  let currentRankName = 'Unranked / Joining'
  RANK_SPECS.slice(0, 7).forEach((sp) => {
    const r = rankMap.get(sp.rankId)
    if (r && (r.status === 'EARNED' || r.status === 'AWARDED' || r.earnedDateIso)) {
      currentRankName = sp.rankName
    }
  })

  const eagleRequiredEarned = medallions.filter((m) => m.spec.eagle && m.isEarned).length
  const electiveEarned = medallions.filter((m) => !m.spec.eagle && m.isEarned).length

  return {
    scoutKey,
    displayName: profile.displayName || (scoutKey === 'chase' ? 'Chase' : 'Aubree'),
    currentRankName,
    medallions,
    eagleRequiredEarned,
    electiveEarned,
    earnedTotal: eagleRequiredEarned + electiveEarned,
    porMonthsCompleted: effectivePorMonths,
    porDisplayLabel: profile.positions[0]?.positionTitle || `${effectivePorMonths}/6m Leadership`,
    projectPhaseIndex:
      effectiveTitle && binder.projectPhaseIndex === 0 ? 1 : binder.projectPhaseIndex,
    projectHoursLogged: effectiveProjHours,
    projectTitle: effectiveTitle,
    syncedFromScoutbookCount: medallions.filter((m) => m.fromScoutbook).length,
  }
}

export function saveWebMedallionBadgeCompletionTwoWay(
  scoutKey: 'aubree' | 'chase',
  spec: WebEagleSlotSpec,
  payload: {
    badgeId: string
    completedDateIso: string
    awardedDateIso?: string
    counselorName?: string
    notes?: string
    status?: 'IN_PROGRESS' | 'COMPLETED' | 'AWARDED'
  },
  settings: Record<string, string>
): Record<string, string> {
  const bKey = binderSettingKeyFor(scoutKey)
  const sbKey = `scoutbookPlus_${scoutKey}_json`
  const binder = parseEagleBinderCompat(settings[bKey])
  const profile = parseProfile(settings[sbKey], scoutKey)

  const resolvedId = payload.badgeId || spec.candidateBadgeIds[0] || spec.legacyWebId
  const cat = ALL_BSA_MERIT_BADGES.find((b) => b.id === resolvedId) || findCatalogBadge(resolvedId)
  const status = payload.status || 'COMPLETED'
  const isEarnedStatus = status === 'COMPLETED' || status === 'AWARDED'

  const nextSet = new Set(binder.earnedSlotIds)
  if (isEarnedStatus) {
    nextSet.add(spec.slotId)
  } else {
    nextSet.delete(spec.slotId)
    nextSet.delete(spec.legacyWebId)
  }

  const existing = profile.meritBadges.find((m) => m.badgeId === resolvedId)
  const updatedRec = {
    id: existing?.id || `ymb-${Date.now()}`,
    badgeId: resolvedId,
    badgeName: cat?.name || existing?.badgeName || spec.defaultTitle,
    isEagleRequired: cat?.isEagle ?? existing?.isEagleRequired ?? spec.eagle,
    status,
    completedDateIso: payload.completedDateIso.trim(),
    awardedDateIso: (payload.awardedDateIso || '').trim(),
    counselorName: (payload.counselorName || '').trim(),
    notes: (payload.notes || '').trim(),
  }

  const nextMbs = existing
    ? profile.meritBadges.map((m) => (m.badgeId === resolvedId ? updatedRec : m))
    : [updatedRec, ...profile.meritBadges]

  return {
    [bKey]: encodeEagleBinderCompat({
      ...binder,
      earnedSlotIds: Array.from(nextSet),
    }),
    [sbKey]: JSON.stringify({
      ...profile,
      meritBadges: nextMbs,
    }),
  }
}

export function removeWebMedallionBadgeTwoWay(
  scoutKey: 'aubree' | 'chase',
  spec: WebEagleSlotSpec,
  badgeId: string,
  settings: Record<string, string>
): Record<string, string> {
  const bKey = binderSettingKeyFor(scoutKey)
  const sbKey = `scoutbookPlus_${scoutKey}_json`
  const binder = parseEagleBinderCompat(settings[bKey])
  const profile = parseProfile(settings[sbKey], scoutKey)

  const nextSet = new Set(binder.earnedSlotIds)
  nextSet.delete(spec.slotId)
  nextSet.delete(spec.legacyWebId)

  const dropIds = badgeId ? new Set([badgeId]) : new Set(spec.candidateBadgeIds)
  const nextMbs = profile.meritBadges.filter((m) => !dropIds.has(m.badgeId))

  return {
    [bKey]: encodeEagleBinderCompat({
      ...binder,
      earnedSlotIds: Array.from(nextSet),
    }),
    [sbKey]: JSON.stringify({
      ...profile,
      meritBadges: nextMbs,
    }),
  }
}

export function toggleWebMedallionTwoWay(
  scoutKey: 'aubree' | 'chase',
  spec: WebEagleSlotSpec,
  settings: Record<string, string>
): Record<string, string> {
  const bKey = binderSettingKeyFor(scoutKey)
  const sbKey = `scoutbookPlus_${scoutKey}_json`
  const binder = parseEagleBinderCompat(settings[bKey])
  const profile = parseProfile(settings[sbKey], scoutKey)
  const live = deriveWebLiveEagleReadiness(scoutKey, settings)
  const med = live.medallions.find((m) => m.spec.slotId === spec.slotId)
  const currentlyEarned = med?.isEarned ?? false

  const nextSet = new Set(binder.earnedSlotIds)
  let nextMbs = [...profile.meritBadges]
  const primaryId = spec.candidateBadgeIds[0]
  const cat = ALL_BSA_MERIT_BADGES.find((b) => b.id === primaryId)

  if (currentlyEarned) {
    nextSet.delete(spec.slotId)
    nextSet.delete(spec.legacyWebId)
    nextMbs = nextMbs.filter(
      (m) =>
        !spec.candidateBadgeIds.includes(m.badgeId) &&
        m.badgeName.toLowerCase() !== (med?.displayTitle || '').toLowerCase()
    )
  } else {
    nextSet.add(spec.slotId)
    if (cat && !nextMbs.some((m) => m.badgeId === cat.id)) {
      nextMbs.unshift({
        id: `ymb-${Date.now()}`,
        badgeId: cat.id,
        badgeName: cat.name,
        isEagleRequired: cat.isEagle,
        status: 'COMPLETED',
        completedDateIso: todayIso(),
        awardedDateIso: '',
        counselorName: '',
        notes: 'Synced from Path to Eagle Readiness Binder',
      })
    }
  }

  const nextBinder: WebEagleBinderRaw = {
    ...binder,
    earnedSlotIds: Array.from(nextSet),
  }
  const nextProfile: WebScoutbookYouthProfile = {
    ...profile,
    meritBadges: nextMbs,
  }
  return {
    [bKey]: encodeEagleBinderCompat(nextBinder),
    [sbKey]: JSON.stringify(nextProfile),
  }
}

export function deriveWebLiveOutdoorTotals(
  scoutKey: 'aubree' | 'chase',
  manual: {
    tentNights: number
    cabinNights: number
    hikingMiles: number
    serviceHours: number
    conservationHours: number
  },
  settings: Record<string, string>
) {
  const profile = parseProfile(settings[`scoutbookPlus_${scoutKey}_json`], scoutKey)
  const sbTent = profile.campingTrips.reduce((s, c) => s + Math.max(0, c.tentNights || 0), 0)
  const sbCabin = profile.campingTrips.reduce((s, c) => s + Math.max(0, c.cabinNights || 0), 0)
  const sbHike =
    Math.round(profile.hikes.reduce((s, h) => s + Math.max(0, h.miles || 0), 0) * 10) / 10
  const sbServ =
    Math.round(
      profile.serviceProjects.reduce((s, p) => s + Math.max(0, p.hours || 0), 0) * 10
    ) / 10
  const sbCons =
    Math.round(
      profile.serviceProjects
        .filter((p) => p.isConservation)
        .reduce((s, p) => s + Math.max(0, p.hours || 0), 0) * 10
    ) / 10

  return {
    tentNights: Math.max(manual.tentNights, sbTent),
    cabinNights: Math.max(manual.cabinNights, sbCabin),
    hikingMiles: Math.max(manual.hikingMiles, sbHike),
    serviceHours: Math.max(manual.serviceHours, sbServ),
    conservationHours: Math.max(manual.conservationHours, sbCons),
    hasScoutbookRecords:
      profile.campingTrips.length + profile.hikes.length + profile.serviceProjects.length > 0,
  }
}

// ============================================================================
// PILLAR 3 ENGINE: EAGLE FORM 512-728 CHRONOLOGICAL VERIFIER + CUB ADVENTURES
// ============================================================================

export function auditWebEagleForm512728(
  scoutKey: 'aubree' | 'chase',
  settings: Record<string, string>
) {
  const profile = parseProfile(settings[`scoutbookPlus_${scoutKey}_json`], scoutKey)
  const live = deriveWebLiveEagleReadiness(scoutKey, settings)
  const today = todayIso()
  const orderedIds = ['scout', 'tenderfoot', 'second-class', 'first-class', 'star', 'life']
  const rankDates = new Map<string, string>()
  profile.ranks.forEach((r) => {
    const d = r.earnedDateIso || r.awardedDateIso
    if ((r.status === 'EARNED' || r.status === 'AWARDED' || d) && d) {
      rankDates.set(r.rankId, d)
    }
  })

  const warnings: string[] = []
  let chronological = true
  let prevRank = ''
  let prevDate = ''
  for (const rid of orderedIds) {
    const dt = rankDates.get(rid)
    if (dt) {
      if (prevDate && dt < prevDate) {
        chronological = false
        warnings.push(`${rid} date (${dt}) is earlier than ${prevRank} (${prevDate}).`)
      }
      prevRank = rid
      prevDate = dt
    }
  }

  const lifeDate = rankDates.get('life') || ''
  const lifeMonths = lifeDate
    ? Math.max(0, Math.round((daysBetween(lifeDate, today) / 30.4375) * 10) / 10)
    : 0
  const sixMonthsLifeMet = Boolean(lifeDate) && daysBetween(lifeDate, today) >= 182
  if (!lifeDate) warnings.push('Life Scout BOR date not logged in Scoutbook Plus yet.')
  else if (!sixMonthsLifeMet)
    warnings.push(`Life Scout tenure is ${lifeMonths}m (6.0 months required for Eagle).`)

  const twentyOneMet = live.eagleRequiredEarned >= 14 && live.earnedTotal >= 21
  if (!twentyOneMet)
    warnings.push(
      `Merit Badges: ${live.eagleRequiredEarned}/14 Eagle-Required and ${live.earnedTotal}/21 total.`
    )

  const eaglePorDays = profile.positions
    .filter((p) => {
      const low = p.positionTitle.toLowerCase()
      return !low.includes('bugler') && !low.includes('assistant patrol leader')
    })
    .reduce((sum, p) => {
      if (!p.startDateIso) return sum
      const effStart = lifeDate && p.startDateIso < lifeDate ? lifeDate : p.startDateIso
      const effEnd = p.endDateIso || today
      return effEnd >= effStart ? sum + daysBetween(effStart, effEnd) + 1 : sum
    }, 0)
  const qualifyingPorMet = eaglePorDays >= 180 || (!lifeDate && live.porMonthsCompleted >= 6)
  if (!qualifyingPorMet) {
    warnings.push(
      `Qualifying Eagle POR after Life BOR: ${Math.round((eaglePorDays / 30.4375) * 10) / 10}m (6m required; Bugler/APL excluded).`
    )
  }

  const shortTent = profile.campingTrips
    .filter((c) => !c.isLongTermSummerCamp)
    .reduce((s, c) => s + Math.max(0, c.tentNights || 0), 0)
  const longTermCapped = profile.campingTrips
    .filter((c) => c.isLongTermSummerCamp)
    .reduce((mx, c) => Math.max(mx, Math.min(6, Math.max(0, c.tentNights || 0))), 0)
  const campingMbNights = shortTent + longTermCapped
  const camping20Met =
    campingMbNights >= 20 ||
    live.medallions.some((m) => m.spec.slotId === 'eagle-camping' && m.isEarned)

  const projectLogged = live.projectTitle.trim().length > 0 && live.projectHoursLogged > 0
  if (!projectLogged) warnings.push('Eagle Scout Service Project title & hours not logged yet.')

  const checksPassed = [
    chronological,
    sixMonthsLifeMet,
    twentyOneMet,
    qualifyingPorMet,
    camping20Met,
    projectLogged,
  ].filter(Boolean).length

  return {
    chronological,
    sixMonthsLifeMet,
    lifeMonths,
    twentyOneMet,
    qualifyingPorMet,
    camping20Met,
    campingMbNights,
    projectLogged,
    checksPassed,
    isApplicationReady: checksPassed === 6,
    warnings,
  }
}

// ============================================================================
// 1. PILLAR 1: ADAPTIVE COMMAND DECK + "ASK COMMAND CENTER" QUERY BAR
// ============================================================================

function clinicStateOf(c: Clinic): 'PA' | 'DE' | 'MD' {
  const m = c.address.match(/\b(PA|DE|MD)\b/)
  return (m?.[1] as 'PA' | 'DE' | 'MD') || 'PA'
}

export function V4AdaptiveCommandDeckAndAskWebCard({
  data,
  onSaveSettings,
  onNavigateTab,
}: {
  data: BootstrapData
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
  onNavigateTab: (tab: 'rhythm' | 'clock' | 'commute' | 'family' | 'journal' | 'downtime') => void
}) {
  const savedMode = data.settings.v4CommandFocusMode || 'AUTO'
  const [query, setQuery] = useState('')

  const activeDeck = useMemo(() => {
    const today = todayIso()
    const isClockedIn = (data.timeEntries || []).some((t) => !t.clock_out_time)
    const hasShiftToday = data.shifts.some((s) => s.date === today)
    const hr = new Date().getHours()
    const dow = new Date().getDay() // 0=Sun..6=Sat
    if (savedMode !== 'AUTO') return savedMode
    if (isClockedIn || (hasShiftToday && hr >= 5 && hr < 17)) return 'CLINIC_WORKDAY'
    if (dow === 3 || dow === 4 || ((dow === 1 || dow === 2) && hr >= 17)) return 'SCOUTING_EVENING'
    return 'SIDELINE_FAMILY'
  }, [savedMode, data.timeEntries, data.shifts])

  const deckMeta: Record<
    string,
    { title: string; subtitle: string; ctaLabel: string; ctaTab: 'clock' | 'rhythm' | 'family' }
  > = {
    CLINIC_WORKDAY: {
      title: 'Clinic & Commute Mode',
      subtitle: 'Prioritizing Leave-By 19508 countdown, Time Clock, Derm Trays & Net Pay.',
      ctaLabel: 'Open Time Clock',
      ctaTab: 'clock',
    },
    SCOUTING_EVENING: {
      title: 'Scouting & Frontier Mode',
      subtitle: 'Prioritizing Guardrails, Scoutbook Plus, Path to Eagle Readiness & Form 512-728.',
      ctaLabel: 'Open Kids Eagle Binder',
      ctaTab: 'family',
    },
    SIDELINE_FAMILY: {
      title: 'Family, Sidelines & Anchor Mode',
      subtitle: 'Prioritizing Family Lanes, BICYFL/Ballfield Recaps, Danny Catch-Up & Anchor.',
      ctaLabel: 'Open Family Hub',
      ctaTab: 'family',
    },
  }
  const currentMeta = deckMeta[activeDeck] || deckMeta.SIDELINE_FAMILY

  const answer = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return null
    const hourly = Number(data.settings.hourlyPayRateUsd) || DEFAULT_HOURLY_RATE_USD
    const mileageRate = Number(data.settings.reimbRatePerMile) || DEFAULT_RATE_PER_MILE
    const deduct = Number(data.settings.reimbDeductionMiles) || DEFAULT_DEDUCTION_MILES

    if (q.includes('aubree') || (q.includes('eagle') && !q.includes('chase'))) {
      const live = deriveWebLiveEagleReadiness('aubree', data.settings)
      const a512 = auditWebEagleForm512728('aubree', data.settings)
      return {
        headline: `Aubree: ${live.earnedTotal}/21 Eagle Badges (${live.eagleRequiredEarned}/14 Req · ${live.electiveEarned}/7 Elec)`,
        detail: `Rank: ${live.currentRankName} · Leadership: ${live.porMonthsCompleted}/6m · Form 512-728: ${a512.checksPassed}/6 verified`,
        tab: 'family' as const,
      }
    }
    if (q.includes('chase')) {
      const live = deriveWebLiveEagleReadiness('chase', data.settings)
      const out = deriveWebLiveOutdoorTotals(
        'chase',
        { tentNights: 0, cabinNights: 0, hikingMiles: 0, serviceHours: 0, conservationHours: 0 },
        data.settings
      )
      return {
        headline: `Chase: ${live.currentRankName} · ${live.earnedTotal}/21 Badges`,
        detail: `Outdoor: ${out.tentNights} camp nights · ${out.hikingMiles} trail mi · ${out.serviceHours}h service`,
        tab: 'family' as const,
      }
    }
    const clinicHit = [...data.clinics]
      .sort((a, b) => b.name.length - a.name.length)
      .find(
        (c) =>
          q.includes(c.name.toLowerCase()) || q.includes(c.id.replace(/-/g, ' ').toLowerCase())
      )
    if (clinicHit) {
      const rt = Math.round(clinicHit.one_way_miles * 20) / 10
      const reimbUsd = computeReimbursementDollars(rt, deduct, mileageRate, clinicHit.id)
      const count = data.shifts.filter((s) => s.clinic_id === clinicHit.id).length
      const leave8 = computeLeaveByLocal('08:00', clinicHit.est_drive_minutes, 15)
      return {
        headline: `${clinicHit.name} (${clinicStateOf(clinicHit)}) · ${count} shift(s) logged`,
        detail: isClinicReimbursable(clinicHit.id)
          ? `Leave 19508 by ${formatTime12h(leave8)} for 8:00 AM · ${rt} mi RT · ${formatUsd(reimbUsd)} tax-free reimb`
          : `Leave 19508 by ${formatTime12h(leave8)} for 8:00 AM · ${rt} mi RT · Local cluster ($0.00 reimb)`,
        tab: 'commute' as const,
      }
    }
    if (q.includes('pay') || q.includes('net') || q.includes('hour') || q.includes('check')) {
      const start14 = new Date(Date.now() - 13 * 86400_000).toISOString().slice(0, 10)
      const today = todayIso()
      const hrs = (data.timeEntries || [])
        .filter((e) => e.date >= start14 && e.date <= today && e.clock_out_epoch_ms > e.clock_in_epoch_ms)
        .reduce(
          (s, e) =>
            s +
            Math.max(
              0,
              (e.clock_out_epoch_ms - e.clock_in_epoch_ms) / 3600_000 - (e.break_minutes || 0) / 60
            ),
          0
        )
      const gross = hrs * hourly
      const withhold = Number(data.settings.v4PayWithholdingPct || 21.5)
      const net = gross * (1 - withhold / 100)
      return {
        headline: `14-Day Forecast: ${formatUsd(net)} est. net (${formatUsd(gross)} gross)`,
        detail: `${hrs.toFixed(2)}h worked @ ${formatUsd(hourly)}/hr (${withhold}% withholding applied)`,
        tab: 'clock' as const,
      }
    }
    if (q.includes('kia') || q.includes('oil') || q.includes('mpg') || q.includes('gas')) {
      const v =
        data.vehicles.find((veh) => veh.id === (data.settings.activeVehicleId || 'kia-2023')) ||
        data.vehicles[0]
      const due = (v?.last_oil_odometer || 0) + (v?.oil_interval_miles || 5000)
      return {
        headline: `${v?.name || '2023 Kia Soul'} · ${v?.odometer?.toLocaleString() || 0} mi`,
        detail: `Next oil service in ${Math.max(0, due - (v?.odometer || 0)).toLocaleString()} mi (due @ ${due.toLocaleString()} mi)`,
        tab: 'commute' as const,
      }
    }
    const visited = new Set(data.shifts.map((s) => s.clinic_id)).size
    return {
      headline: `v4.0 Command Summary · ${visited}/${data.clinics.length} Clinics Visited`,
      detail: `Try asking: "Aubree Eagle", "Chase", "Lancaster", "14-day pay", or "2023 Kia oil"`,
      tab: 'rhythm' as const,
    }
  }, [query, data])

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 space-y-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-forest-900 text-gold-400 flex items-center justify-center">
            <Compass className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full bg-gold-500/20 text-gold-700 dark:text-gold-300 text-[10px] font-extrabold">
                v4.0 COMMAND DECK
              </span>
              <h3 className="text-sm sm:text-base font-extrabold">{currentMeta.title}</h3>
            </div>
            <p className="text-xs text-[var(--ink-secondary)]">{currentMeta.subtitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigateTab(currentMeta.ctaTab)}
          className="px-3.5 py-1.5 rounded-full bg-forest-800 hover:bg-forest-700 text-gold-300 text-xs font-extrabold"
        >
          {currentMeta.ctaLabel} &rarr;
        </button>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['AUTO', '⚡ Auto'],
            ['CLINIC_WORKDAY', '🏥 Workday'],
            ['SCOUTING_EVENING', '⚜️ Scouting'],
            ['SIDELINE_FAMILY', '🏟️ Family'],
          ] as const
        ).map(([code, label]) => (
          <button
            key={code}
            type="button"
            onClick={() => onSaveSettings({ v4CommandFocusMode: code })}
            className={`px-3 py-1 rounded-full text-xs font-bold transition-colors ${
              savedMode === code
                ? 'bg-forest-800 text-white'
                : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Ask Command Center Instant Query Bar */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--ink-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='Ask Command Center (e.g. "Aubree Eagle", "Chase", "Lancaster", "14-day pay", "Kia oil")'
            className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] pl-9 pr-4 py-2.5 text-xs font-medium"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            ['14-Day Net Pay', '14-day net pay'],
            ['Aubree Eagle', 'Aubree Eagle'],
            ['Chase Rank', 'Chase'],
            ['Lancaster Shift', 'Lancaster'],
            ['Kia Oil & MPG', '2023 Kia oil'],
          ].map(([lbl, q]) => (
            <button
              key={lbl}
              type="button"
              onClick={() => setQuery(q)}
              className="px-2.5 py-1 rounded-full bg-[var(--surface-muted)] hover:bg-forest-800/10 text-[11px] font-semibold"
            >
              {lbl}
            </button>
          ))}
        </div>

        {answer && (
          <div className="rounded-2xl bg-forest-900 text-white p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-xs font-extrabold text-gold-300">{answer.headline}</div>
              <div className="text-[11px] text-white/85">{answer.detail}</div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab(answer.tab)}
              className="px-3 py-1 rounded-full bg-gold-400 text-forest-950 text-xs font-extrabold"
            >
              Open &rarr;
            </button>
          </div>
        )}
      </div>
    </section>
  )
}

// ============================================================================
// 2. PILLAR 2: 3-IN-1 SCHEDULE, BLUE CARD & GAS/TOLL RECEIPT SCANNER
// ============================================================================

export function ThreeInOneOcrScannerWebCard({
  clinics,
  settings,
  activeVehicleId,
  onCreateShift,
  onSaveSettings,
}: {
  clinics: Clinic[]
  settings: Record<string, string>
  activeVehicleId: string
  onCreateShift: (payload: {
    date: string
    clinic_id: string
    start_time: string
    end_time: string
    buffer_minutes: number
    vehicle_id: string
    apply_mileage: boolean
    notes: string
  }) => Promise<void>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const [expanded, setExpanded] = useState(false)
  const [mode, setMode] = useState<'SCHEDULE' | 'SCOUTBOOK' | 'RECEIPT'>('SCHEDULE')
  const [targetScout, setTargetScout] = useState<'aubree' | 'chase'>('aubree')
  const [rawText, setRawText] = useState('')
  const [statusMsg, setStatusMsg] = useState('')

  const parsedShifts = useMemo(() => {
    if (mode !== 'SCHEDULE' || !rawText.trim()) return []
    const sortedClinics = [...clinics].sort((a, b) => b.name.length - a.name.length)
    const lines = rawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length >= 4)
    const out: { date: string; clinic: Clinic; start: string; end: string }[] = []
    let activeDate = todayIso()
    for (const line of lines) {
      const isoHit = line.match(/\b(20\d{2})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/)
      const usHit = line.match(/\b(0?[1-9]|1[0-2])\/(0?[1-9]|[12]\d|3[01])(?:\/(20\d{2}|\d{2}))?\b/)
      if (isoHit) activeDate = isoHit[0]
      else if (usHit) {
        const yr = usHit[3]
          ? usHit[3].length === 2
            ? `20${usHit[3]}`
            : usHit[3]
          : String(new Date().getFullYear())
        activeDate = `${yr}-${String(Number(usHit[1])).padStart(2, '0')}-${String(Number(usHit[2])).padStart(2, '0')}`
      }
      const lower = line.toLowerCase()
      const clinic = sortedClinics.find((c) => {
        const short = c.name.replace(/^Dermatology Partners\s*-?\s*/i, '').toLowerCase()
        return (short.length >= 4 && lower.includes(short)) || lower.includes(c.id.replace(/-/g, ' '))
      })
      if (!clinic) continue
      const withoutDates = line
        .replace(/\b20\d{2}-\d{1,2}-\d{1,2}\b/g, ' ')
        .replace(/\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/g, ' ')
      const tr = withoutDates.match(
        /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:[-–]|to)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i
      )
      let start = '08:00'
      let end = '16:30'
      if (tr) {
        let h1 = Number(tr[1])
        const m1 = Number(tr[2] || 0)
        const ap1 = (tr[3] || '').toLowerCase()
        if (ap1 === 'pm' && h1 < 12) h1 += 12
        if (ap1 === 'am' && h1 === 12) h1 = 0
        let h2 = Number(tr[4])
        const m2 = Number(tr[5] || 0)
        const ap2 = (tr[6] || '').toLowerCase()
        if (ap2 === 'pm' && h2 < 12) h2 += 12
        else if (!ap2 && h2 >= 1 && h2 <= 7 && h2 < h1) h2 += 12
        start = `${String(h1).padStart(2, '0')}:${String(m1).padStart(2, '0')}`
        end = `${String(h2).padStart(2, '0')}:${String(m2).padStart(2, '0')}`
      }
      if (!out.some((x) => x.date === activeDate && x.clinic.id === clinic.id)) {
        out.push({ date: activeDate, clinic, start, end })
      }
    }
    return out
  }, [mode, rawText, clinics])

  const parsedReceipt = useMemo(() => {
    if (mode !== 'RECEIPT' || !rawText.trim()) return null
    const lower = rawText.toLowerCase()
    const kind =
      lower.includes('turnpike') || lower.includes('ezpass') || lower.includes('e-zpass') || lower.includes('toll')
        ? 'TOLL'
        : lower.includes('parking') || lower.includes('garage')
          ? 'PARKING'
          : 'FUEL'
    const isoHit = rawText.match(/\b(20\d{2})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/)
    const dateIso = isoHit ? isoHit[0] : todayIso()
    const amounts = Array.from(rawText.matchAll(/\$\s*(\d{1,4}\.\d{2})\b/g)).map((m) => Number(m[1]))
    const amountUsd = amounts.length > 0 ? Math.max(...amounts) : 0
    const galHit = rawText.match(/(\d{1,2}\.\d{2,3})\s*(?:gal|gallons|g)\b/i)
    const gallons = galHit ? Number(galHit[1]) : 0
    const odoHit = rawText.match(/(?:odo|odometer|miles|mileage)\s*[:#-]?\s*(\d{4,6})\b/i)
    const odometer = odoHit ? Number(odoHit[1]) : 0
    return { kind, dateIso, amountUsd, gallons, odometer }
  }, [mode, rawText])

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 space-y-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-forest-900 text-gold-400 flex items-center justify-center">
            <Camera className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold">
              3-in-1 Work Schedule, Blue Card &amp; Receipt Importer
            </h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              Drop a text/CSV printout or paste OCR text to batch-add shifts, Scoutbook records, or tolls/fuel
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--surface-muted)] text-xs font-bold"
        >
          {expanded ? 'Hide' : 'Open'}
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {expanded && (
        <div className="space-y-3 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['SCHEDULE', '🏥 Work Schedule'],
                  ['SCOUTBOOK', '⚜️ Blue Card / Scoutbook'],
                  ['RECEIPT', '⛽ Gas / Toll Receipt'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setMode(k)}
                  className={`px-3 py-1 rounded-full text-xs font-bold ${
                    mode === k
                      ? 'bg-forest-800 text-white'
                      : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[var(--border-subtle)] text-xs font-bold cursor-pointer hover:bg-[var(--surface-muted)]">
              <Upload className="w-3.5 h-3.5" />
              Load .txt / .csv File
              <input
                type="file"
                accept=".txt,.csv,text/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0]
                  if (!file) return
                  const txt = await file.text()
                  setRawText(txt)
                }}
              />
            </label>
          </div>

          {mode === 'SCOUTBOOK' && (
            <div className="inline-flex p-1 rounded-xl bg-[var(--surface-muted)] text-xs">
              {(['aubree', 'chase'] as const).map((sk) => (
                <button
                  key={sk}
                  type="button"
                  onClick={() => setTargetScout(sk)}
                  className={`px-3 py-1 rounded-lg font-bold ${
                    targetScout === sk ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
                  }`}
                >
                  Import to {sk === 'aubree' ? 'Aubree' : 'Chase'}
                </button>
              ))}
            </div>
          )}

          <textarea
            rows={4}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder={
              mode === 'SCHEDULE'
                ? 'Paste schedule text (e.g. "2026-12-28 Lancaster 8:00 AM - 4:30 PM")'
                : mode === 'SCOUTBOOK'
                  ? 'Paste Scoutbook Plus / Blue Card text — auto-syncs Path to Eagle Readiness!'
                  : 'Paste Gas or PA Turnpike E-ZPass receipt text (date, $ total, gallons, odometer)'
            }
            className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-3 text-xs font-mono"
          />

          {mode === 'SCHEDULE' && parsedShifts.length > 0 && (
            <div className="space-y-2">
              {parsedShifts.map((ps) => (
                <div
                  key={`${ps.date}-${ps.clinic.id}`}
                  className="rounded-xl bg-[var(--surface-muted)] px-3 py-2 text-xs flex justify-between"
                >
                  <span className="font-bold">
                    {ps.date} · {ps.clinic.name}
                  </span>
                  <span className="font-mono">
                    {ps.start}–{ps.end}
                  </span>
                </div>
              ))}
              <button
                type="button"
                onClick={async () => {
                  for (const ps of parsedShifts) {
                    await onCreateShift({
                      date: ps.date,
                      clinic_id: ps.clinic.id,
                      start_time: ps.start,
                      end_time: ps.end,
                      buffer_minutes: 15,
                      vehicle_id: activeVehicleId || 'kia-2023',
                      apply_mileage: false,
                      notes: 'Imported via v4.0 3-in-1 Schedule Scanner',
                    })
                  }
                  setStatusMsg(`Added ${parsedShifts.length} rotating clinic shift(s)!`)
                  setRawText('')
                }}
                className="w-full py-2.5 rounded-2xl bg-forest-800 hover:bg-forest-700 text-gold-300 text-xs font-extrabold"
              >
                Import {parsedShifts.length} Shift(s) Now
              </button>
            </div>
          )}

          {mode === 'SCOUTBOOK' && rawText.trim() && (
            <button
              type="button"
              onClick={async () => {
                const key = `scoutbookPlus_${targetScout}_json`
                const cur = parseProfile(settings[key], targetScout)
                const { merged, count } = importFromScoutbookTextOrCsv(cur, rawText)
                await onSaveSettings({ [key]: JSON.stringify(merged) })
                setStatusMsg(
                  `Imported ${count} record(s) into ${targetScout === 'aubree' ? 'Aubree' : 'Chase'} Scoutbook Plus & synced Path to Eagle Readiness!`
                )
                setRawText('')
              }}
              className="w-full py-2.5 rounded-2xl bg-forest-800 hover:bg-forest-700 text-gold-300 text-xs font-extrabold"
            >
              Import into {targetScout === 'aubree' ? "Aubree's" : "Chase's"} Scoutbook &amp; Sync Eagle Binder
            </button>
          )}

          {mode === 'RECEIPT' && parsedReceipt && parsedReceipt.amountUsd > 0 && (
            <div className="space-y-2">
              <div className="rounded-xl bg-[var(--surface-muted)] px-3 py-2 text-xs">
                Detected <strong>{parsedReceipt.kind}</strong> · {parsedReceipt.dateIso} ·{' '}
                <strong>{formatUsd(parsedReceipt.amountUsd)}</strong>
                {parsedReceipt.gallons > 0 ? ` · ${parsedReceipt.gallons.toFixed(2)} gal` : ''}
                {parsedReceipt.odometer > 0 ? ` · Odo ${parsedReceipt.odometer}` : ''}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const tolls = parseJsonSafe<TollExpenseItem[]>(settings.v4TollsAndParkingJson, [])
                    const next: TollExpenseItem[] = [
                      {
                        id: `tl-${Date.now()}`,
                        dateIso: parsedReceipt.dateIso,
                        clinicId: 'lancaster',
                        category: parsedReceipt.kind === 'PARKING' ? 'PARKING' : 'TOLL',
                        amountUsd: parsedReceipt.amountUsd,
                        notes: 'Imported via v4.0 Receipt Scanner',
                      },
                      ...tolls,
                    ]
                    await onSaveSettings({ v4TollsAndParkingJson: JSON.stringify(next) })
                    setStatusMsg(`Logged ${formatUsd(parsedReceipt.amountUsd)} to Tolls & Parking!`)
                    setRawText('')
                  }}
                  className="py-2 rounded-xl bg-forest-800 text-white text-xs font-bold"
                >
                  Save to Tolls &amp; Parking Reimb
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const logs = parseJsonSafe<KiaFuelLogItem[]>(settings.v4KiaFuelLogsJson, [])
                    const next: KiaFuelLogItem[] = [
                      {
                        id: `fl-${Date.now()}`,
                        vehicleId: activeVehicleId || 'kia-2023',
                        dateIso: parsedReceipt.dateIso,
                        odometer: parsedReceipt.odometer,
                        gallons: parsedReceipt.gallons > 0 ? parsedReceipt.gallons : 10,
                        totalCostUsd: parsedReceipt.amountUsd,
                        stationNote: 'Receipt Scanner',
                      },
                      ...logs,
                    ]
                    await onSaveSettings({ v4KiaFuelLogsJson: JSON.stringify(next) })
                    setStatusMsg(`Logged ${formatUsd(parsedReceipt.amountUsd)} fill-up to Kia Fuel Logbook!`)
                    setRawText('')
                  }}
                  className="py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-bold"
                >
                  Save to Kia Fuel / MPG Logbook
                </button>
              </div>
            </div>
          )}

          {statusMsg && (
            <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300">{statusMsg}</div>
          )}
        </div>
      )}
    </section>
  )
}

// ============================================================================
// 3. PILLAR 3: CUB SCOUT ADVENTURES + EAGLE FORM 512-728 VERIFIER
// ============================================================================

const WEB_CUB_RANKS = [
  { id: 'lion', name: 'Lion', grade: 'Kindergarten', emoji: '🦁', adventures: ["Lion's Honor", 'Fun on the Run!', 'Mountain Lion', 'King of the Jungle', "I'll Do It Myself", 'Pick My Path'] },
  { id: 'tiger', name: 'Tiger', grade: '1st Grade', emoji: '🐯', adventures: ['Bobcat (Tiger)', 'Tigers in the Wild', 'Team Tiger', 'Tiger Roar', 'Tiger Bites', 'Tiger Circles'] },
  { id: 'wolf', name: 'Wolf', grade: '2nd Grade', emoji: '🐺', adventures: ['Bobcat (Wolf)', 'Paws on the Path', 'Running With the Pack', 'Council Fire', 'Footsteps', 'Safety in Numbers'] },
  { id: 'bear', name: 'Bear', grade: '3rd Grade', emoji: '🐻', adventures: ['Bobcat (Bear)', 'Bear Habitat', 'Bear Strong', 'Fellowship', 'Standing Tall', 'Paws for Action'] },
  { id: 'webelos', name: 'Webelos', grade: '4th Grade', emoji: '🧭', adventures: ['Bobcat (Webelos)', 'Webelos Walkabout', 'Stronger, Faster, Higher', 'My Community', 'My Safety', 'My Family'] },
  { id: 'aol', name: 'Arrow of Light', grade: '5th Grade', emoji: '🏹', adventures: ['Bobcat (AOL)', 'Outdoor Adventurer', 'Personal Fitness', 'Citizenship', 'First Aid', 'Duty to God'] },
] as const

export function CubScoutAdventuresAndEagle512728WebCard({
  settings,
  onSaveSettings,
  defaultScoutKey = 'aubree',
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
  defaultScoutKey?: 'aubree' | 'chase'
}) {
  const [expanded, setExpanded] = useState(false)
  const [scoutKey, setScoutKey] = useState<'aubree' | 'chase'>(defaultScoutKey)
  const [viewTab, setViewTab] = useState<'512-728' | 'CUB'>('512-728')
  const [cubRankId, setCubRankId] = useState<string>('aol')

  const audit = useMemo(() => auditWebEagleForm512728(scoutKey, settings), [scoutKey, settings])
  const cubKey = `cubScoutHistory_${scoutKey}_json`
  const cubState = useMemo(
    () =>
      parseJsonSafe<{ earnedRankDates: Record<string, string>; completedAdventures: string[] }>(
        settings[cubKey],
        { earnedRankDates: {}, completedAdventures: [] }
      ),
    [settings, cubKey]
  )
  const activeCub = WEB_CUB_RANKS.find((r) => r.id === cubRankId) || WEB_CUB_RANKS[5]

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 space-y-4 shadow-sm">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-forest-900 text-gold-400 flex items-center justify-center">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold">
              Eagle Application (Form 512-728) Verifier &amp; Cub Scout Vault
            </h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              Chronological BOR date audit, 6-month Life tenure, POR rules &amp; Lion &rarr; Arrow of Light archive
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`px-3 py-1 rounded-full text-xs font-extrabold ${
              audit.isApplicationReady
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
            }`}
          >
            {audit.checksPassed}/6 Form 512-728
          </span>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="px-3 py-1 rounded-full bg-[var(--surface-muted)] text-xs font-bold"
          >
            {expanded ? 'Hide' : 'Inspect'}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="space-y-4 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex p-1 rounded-xl bg-[var(--surface-muted)] text-xs">
              {(['aubree', 'chase'] as const).map((sk) => (
                <button
                  key={sk}
                  type="button"
                  onClick={() => setScoutKey(sk)}
                  className={`px-3 py-1 rounded-lg font-bold ${
                    scoutKey === sk ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
                  }`}
                >
                  {sk === 'aubree' ? 'Aubree' : 'Chase'}
                </button>
              ))}
            </div>
            <div className="inline-flex p-1 rounded-xl bg-[var(--surface-muted)] text-xs">
              <button
                type="button"
                onClick={() => setViewTab('512-728')}
                className={`px-3 py-1 rounded-lg font-bold ${
                  viewTab === '512-728' ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
                }`}
              >
                Eagle Form 512-728
              </button>
              <button
                type="button"
                onClick={() => setViewTab('CUB')}
                className={`px-3 py-1 rounded-lg font-bold ${
                  viewTab === 'CUB' ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
                }`}
              >
                Cub Scout Archive
              </button>
            </div>
          </div>

          {viewTab === '512-728' ? (
            <div className="space-y-2">
              {(
                [
                  [audit.chronological, '1. Chronological Rank BOR Dates (Scout → Life)'],
                  [audit.sixMonthsLifeMet, `2. Active 6+ Months as Life Scout (${audit.lifeMonths}m)`],
                  [audit.twentyOneMet, '3. 21 Merit Badges (All 14 Eagle-Required + 7 Electives)'],
                  [audit.qualifyingPorMet, '4. 6+ Months Qualifying Eagle POR (excludes Bugler / APL)'],
                  [audit.camping20Met, `5. Camping MB 20 Qualifying Nights (${audit.campingMbNights}/20, <=6 summer camp)`],
                  [audit.projectLogged, '6. Eagle Scout Service Project Title & Hours Logged'],
                ] as const
              ).map(([ok, label]) => (
                <div
                  key={label}
                  className="rounded-xl bg-[var(--surface-muted)] px-3.5 py-2.5 flex items-center gap-2.5 text-xs"
                >
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 ${
                      ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-500'
                    }`}
                  />
                  <span className="font-semibold">{label}</span>
                </div>
              ))}
              {audit.warnings.map((w) => (
                <div key={w} className="text-[11px] text-amber-700 dark:text-amber-300 pl-2">
                  • {w}
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {WEB_CUB_RANKS.map((cr) => (
                  <button
                    key={cr.id}
                    type="button"
                    onClick={() => setCubRankId(cr.id)}
                    className={`px-3 py-1 rounded-full text-xs font-bold ${
                      cubRankId === cr.id
                        ? 'bg-forest-800 text-white'
                        : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    {cr.emoji} {cr.name} {cubState.earnedRankDates[cr.id] ? '✓' : ''}
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between rounded-xl bg-[var(--surface-muted)] px-3.5 py-2.5 text-xs">
                <div>
                  <div className="font-bold">
                    {activeCub.emoji} {activeCub.name} ({activeCub.grade})
                  </div>
                  <div className="text-[11px] text-[var(--ink-secondary)]">
                    {cubState.earnedRankDates[activeCub.id]
                      ? `Earned ${cubState.earnedRankDates[activeCub.id]}`
                      : 'Not marked earned yet'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const nextDates = { ...cubState.earnedRankDates }
                    if (nextDates[activeCub.id]) delete nextDates[activeCub.id]
                    else nextDates[activeCub.id] = todayIso()
                    await onSaveSettings({
                      [cubKey]: JSON.stringify({ ...cubState, earnedRankDates: nextDates }),
                    })
                  }}
                  className="px-3 py-1 rounded-full bg-forest-800 text-white font-bold"
                >
                  {cubState.earnedRankDates[activeCub.id] ? 'Earned ✓' : 'Mark Earned'}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {activeCub.adventures.map((adv) => {
                  const key = `${activeCub.id}:${adv}`
                  const done = cubState.completedAdventures.includes(key)
                  return (
                    <label
                      key={key}
                      className="flex items-center gap-2 rounded-xl bg-[var(--surface-muted)] px-3 py-2 text-xs cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={done}
                        onChange={async () => {
                          const nextSet = new Set(cubState.completedAdventures)
                          if (done) nextSet.delete(key)
                          else nextSet.add(key)
                          await onSaveSettings({
                            [cubKey]: JSON.stringify({
                              ...cubState,
                              completedAdventures: Array.from(nextSet),
                            }),
                          })
                        }}
                      />
                      <span className="font-medium">{adv}</span>
                    </label>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

// ============================================================================
// 4. PILLAR 4: NET PAYCHECK FORECASTER + PA TURNPIKE TOLLS + EXPENSE PACKET
// ============================================================================

interface TollExpenseItem {
  id: string
  dateIso: string
  clinicId: string
  category: 'TOLL' | 'PARKING' | 'SUPPLY'
  amountUsd: number
  notes: string
}

export function NetPayForecasterAndExpensePacketWebCard({
  timeEntries,
  shifts,
  clinics,
  settings,
  onSaveSettings,
}: {
  timeEntries: TimeEntry[]
  shifts: Shift[]
  clinics: Clinic[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const [expanded, setExpanded] = useState(false)
  const [copied, setCopied] = useState(false)
  const [tollCat, setTollCat] = useState<'TOLL' | 'PARKING' | 'SUPPLY'>('TOLL')
  const [tollAmt, setTollAmt] = useState('')
  const [tollDate, setTollDate] = useState(todayIso())
  const [tollNote, setTollNote] = useState('')

  const withholdPct = Number(settings.v4PayWithholdingPct || 21.5)
  const preTaxDeduct = Number(settings.v4PayPreTaxDeductionUsd || 0)
  const [withholdDraft, setWithholdDraft] = useState(String(withholdPct))
  const [deductDraft, setDeductDraft] = useState(String(preTaxDeduct))

  const tolls = useMemo(
    () => parseJsonSafe<TollExpenseItem[]>(settings.v4TollsAndParkingJson, []),
    [settings.v4TollsAndParkingJson]
  )

  const today = todayIso()
  const start14 = useMemo(
    () => new Date(Date.now() - 13 * 86400_000).toISOString().slice(0, 10),
    []
  )

  const calc = useMemo(() => {
    const hourly = Number(settings.hourlyPayRateUsd) || DEFAULT_HOURLY_RATE_USD
    const mileageRate = Number(settings.reimbRatePerMile) || DEFAULT_RATE_PER_MILE
    const deductMi = Number(settings.reimbDeductionMiles) || DEFAULT_DEDUCTION_MILES

    const periodPunches = timeEntries.filter(
      (e) => e.date >= start14 && e.date <= today && e.clock_out_epoch_ms > e.clock_in_epoch_ms
    )
    const totalHrs = periodPunches.reduce(
      (s, e) =>
        s +
        Math.max(
          0,
          (e.clock_out_epoch_ms - e.clock_in_epoch_ms) / 3600_000 - (e.break_minutes || 0) / 60
        ),
      0
    )
    const regHrs = Math.min(80, totalHrs)
    const otHrs = Math.max(0, totalHrs - 80)
    const grossWage = regHrs * hourly + otHrs * hourly * 1.5
    const taxable = Math.max(0, grossWage - preTaxDeduct)
    const withholdUsd = taxable * (Math.min(60, Math.max(0, withholdPct)) / 100)
    const netWage = Math.max(0, grossWage - preTaxDeduct - withholdUsd)

    // Forward-only reimbursable shifts in window
    const fromHere = new Set(
      (settings.reimbCreatedFromHereIdsPipe || '').split('||').filter(Boolean)
    )
    const manualIn = new Set(
      (settings.reimbManualIncludeIdsPipe || '').split('||').filter(Boolean)
    )
    const manualOut = new Set(
      (settings.reimbManualExcludeIdsPipe || '').split('||').filter(Boolean)
    )
    const eligShifts = shifts.filter(
      (sh) =>
        sh.date >= start14 &&
        sh.date <= today &&
        !manualOut.has(sh.id) &&
        (fromHere.has(sh.id) || manualIn.has(sh.id)) &&
        isClinicReimbursable(sh.clinic_id)
    )
    const reimbMiles = eligShifts.reduce(
      (s, sh) => s + computeReimbursableMiles(sh.round_trip_miles, deductMi, sh.clinic_id),
      0
    )
    const reimbMileageUsd = eligShifts.reduce(
      (s, sh) =>
        s +
        computeReimbursementDollars(sh.round_trip_miles, deductMi, mileageRate, sh.clinic_id),
      0
    )
    const periodTolls = tolls.filter((t) => t.dateIso >= start14 && t.dateIso <= today)
    const tollsUsd = periodTolls.reduce((s, t) => s + (t.amountUsd || 0), 0)

    return {
      totalHrs,
      grossWage,
      netWage,
      reimbMiles,
      reimbMileageUsd,
      tollsUsd,
      periodTolls,
      eligShifts,
      totalDeposit: netWage + reimbMileageUsd + tollsUsd,
    }
  }, [timeEntries, shifts, settings, tolls, start14, today, withholdPct, preTaxDeduct])

  const clinicMap = useMemo(() => new Map(clinics.map((c) => [c.id, c.name])), [clinics])

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 space-y-4 shadow-sm">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-emerald-700 text-white flex items-center justify-center">
            <DollarSign className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold">
              Net Take-Home Paycheck Forecaster &amp; Expense Claim Packet
            </h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              14-day net wages + tax-free $0.76/mi mileage + PA Turnpike tolls/parking
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-full bg-emerald-600/15 text-emerald-800 dark:text-emerald-200 text-xs font-extrabold font-mono">
            {formatUsd(calc.totalDeposit)} Net + Reimb
          </span>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="px-3 py-1 rounded-full bg-[var(--surface-muted)] text-xs font-bold"
          >
            {expanded ? 'Hide' : 'Details'}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="space-y-4 pt-1">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl bg-[var(--surface-muted)] p-3">
              <div className="text-[10px] font-bold text-[var(--ink-secondary)]">EST. NET WAGES</div>
              <div className="text-lg font-extrabold font-mono">{formatUsd(calc.netWage)}</div>
              <div className="text-[11px] text-[var(--ink-secondary)]">
                Gross {formatUsd(calc.grossWage)} ({calc.totalHrs.toFixed(1)}h)
              </div>
            </div>
            <div className="rounded-2xl bg-[var(--surface-muted)] p-3">
              <div className="text-[10px] font-bold text-[var(--ink-secondary)]">TAX-FREE MILEAGE</div>
              <div className="text-lg font-extrabold font-mono">{formatUsd(calc.reimbMileageUsd)}</div>
              <div className="text-[11px] text-[var(--ink-secondary)]">
                {calc.reimbMiles.toFixed(1)} reimb mi
              </div>
            </div>
            <div className="rounded-2xl bg-[var(--surface-muted)] p-3">
              <div className="text-[10px] font-bold text-[var(--ink-secondary)]">TOLLS &amp; PARKING</div>
              <div className="text-lg font-extrabold font-mono">{formatUsd(calc.tollsUsd)}</div>
              <div className="text-[11px] text-[var(--ink-secondary)]">
                {calc.periodTolls.length} receipt(s)
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="number"
              step="0.5"
              value={withholdDraft}
              onChange={(e) => setWithholdDraft(e.target.value)}
              placeholder="Withholding %"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
            />
            <input
              type="number"
              step="1"
              value={deductDraft}
              onChange={(e) => setDeductDraft(e.target.value)}
              placeholder="Pre-tax $ / check"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
            />
            <button
              type="button"
              onClick={() =>
                onSaveSettings({
                  v4PayWithholdingPct: withholdDraft,
                  v4PayPreTaxDeductionUsd: deductDraft,
                })
              }
              className="rounded-xl bg-forest-800 text-white text-xs font-bold py-2"
            >
              Save Tax Settings
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <select
              value={tollCat}
              onChange={(e) => setTollCat(e.target.value as TollExpenseItem['category'])}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs font-bold"
            >
              <option value="TOLL">PA Turnpike Toll</option>
              <option value="PARKING">Parking Garage</option>
              <option value="SUPPLY">Supply Reimb</option>
            </select>
            <input
              type="date"
              value={tollDate}
              onChange={(e) => setTollDate(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
            />
            <input
              type="number"
              step="0.01"
              value={tollAmt}
              onChange={(e) => setTollAmt(e.target.value)}
              placeholder="Amount ($)"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
            />
            <div className="flex gap-1.5">
              <input
                type="text"
                value={tollNote}
                onChange={(e) => setTollNote(e.target.value)}
                placeholder="Note"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={async () => {
                  const amt = Number(tollAmt)
                  if (!amt || amt <= 0) return
                  const next: TollExpenseItem[] = [
                    {
                      id: `tl-${Date.now()}`,
                      dateIso: tollDate || today,
                      clinicId: 'lancaster',
                      category: tollCat,
                      amountUsd: amt,
                      notes: tollNote.trim(),
                    },
                    ...tolls,
                  ]
                  await onSaveSettings({ v4TollsAndParkingJson: JSON.stringify(next) })
                  setTollAmt('')
                  setTollNote('')
                }}
                className="px-3 rounded-xl bg-forest-800 text-gold-300 text-xs font-extrabold"
              >
                +Add
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={async () => {
              const lines = [
                `TRAVEL CCMA EXPENSE CLAIM PACKET (${start14} to ${today})`,
                `Origin: Birdsboro, PA 19508`,
                `Reimbursable Mileage: ${calc.reimbMiles.toFixed(1)} mi = ${formatUsd(calc.reimbMileageUsd)}`,
                ...calc.eligShifts.map(
                  (s) =>
                    `  • ${s.date} · ${clinicMap.get(s.clinic_id) || s.clinic_id} · ${s.round_trip_miles} mi RT`
                ),
                `Tolls & Parking: ${formatUsd(calc.tollsUsd)}`,
                ...calc.periodTolls.map(
                  (t) => `  • ${t.dateIso} · ${t.category}: ${formatUsd(t.amountUsd)} (${t.notes})`
                ),
                `TOTAL TAX-FREE EXPENSE REIMBURSEMENT: ${formatUsd(calc.reimbMileageUsd + calc.tollsUsd)}`,
              ]
              await navigator.clipboard?.writeText(lines.join('\n'))
              setCopied(true)
              setTimeout(() => setCopied(false), 2500)
            }}
            className="w-full py-2.5 rounded-2xl bg-forest-900 hover:bg-forest-800 text-gold-300 text-xs font-extrabold inline-flex items-center justify-center gap-2"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied Portal Expense Packet!' : 'Copy 1-Tap Expense Portal Claim Packet'}
          </button>
        </div>
      )}
    </section>
  )
}

// ============================================================================
// 5. PILLAR 5: DUAL-KIA DIGITAL GLOVEBOX & FUEL / REAL MPG LOGBOOK
// ============================================================================

interface KiaFuelLogItem {
  id: string
  vehicleId: string
  dateIso: string
  odometer: number
  gallons: number
  totalCostUsd: number
  stationNote: string
}

interface KiaGloveboxItem {
  vin: string
  paPlate: string
  oilViscosity: string
  tirePsi: string
  wiperSizes: string
  paRegistrationDueIso: string
  insuranceCarrierNote: string
}

export function DualKiaGloveboxAndFuelMpgWebCard({
  vehicles,
  activeVehicleId,
  settings,
  onSaveSettings,
}: {
  vehicles: BootstrapData['vehicles']
  activeVehicleId: string
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const [expanded, setExpanded] = useState(false)
  const [vehId, setVehId] = useState(activeVehicleId || 'kia-2023')
  const [tab, setTab] = useState<'MPG' | 'GLOVEBOX'>('MPG')

  const fuelLogs = useMemo(
    () => parseJsonSafe<KiaFuelLogItem[]>(settings.v4KiaFuelLogsJson, []),
    [settings.v4KiaFuelLogsJson]
  )
  const vehLogs = useMemo(
    () => fuelLogs.filter((f) => f.vehicleId === vehId).sort((a, b) => a.odometer - b.odometer),
    [fuelLogs, vehId]
  )

  const mpgStats = useMemo(() => {
    const totalSpent = vehLogs.reduce((s, f) => s + (f.totalCostUsd || 0), 0)
    const totalGal = vehLogs.reduce((s, f) => s + (f.gallons || 0), 0)
    const avgPrice = totalGal > 0 ? totalSpent / totalGal : 0
    const withOdo = vehLogs.filter((f) => f.odometer > 0)
    let mpg = 0
    let costPerMi = 0
    if (withOdo.length >= 2) {
      const spanMi = withOdo[withOdo.length - 1].odometer - withOdo[0].odometer
      const galAfterFirst = withOdo.slice(1).reduce((s, f) => s + f.gallons, 0)
      const costAfterFirst = withOdo.slice(1).reduce((s, f) => s + f.totalCostUsd, 0)
      if (spanMi > 0 && galAfterFirst > 0) {
        mpg = spanMi / galAfterFirst
        costPerMi = costAfterFirst / spanMi
      }
    }
    const rate = Number(settings.reimbRatePerMile) || DEFAULT_RATE_PER_MILE
    return {
      fillCount: vehLogs.length,
      mpg,
      avgPrice,
      costPerMi,
      netProfitPerMile: Math.max(0, rate - (costPerMi > 0 ? costPerMi : 0.11)),
    }
  }, [vehLogs, settings.reimbRatePerMile])

  const gbKey = vehId === 'kia-2016' ? 'v4Glovebox_kia2016_json' : 'v4Glovebox_kia2023_json'
  const gb = useMemo<KiaGloveboxItem>(
    () => ({
      vin: '',
      paPlate: '',
      oilViscosity: vehId === 'kia-2016' ? '5W-20 / 5W-30 Full Synthetic' : '0W-20 Full Synthetic',
      tirePsi: '33 PSI Front / 33 PSI Rear',
      wiperSizes: '24" Driver / 20" Passenger / 11" Rear',
      paRegistrationDueIso: '',
      insuranceCarrierNote: '',
      ...parseJsonSafe<Partial<KiaGloveboxItem>>(settings[gbKey], {}),
    }),
    [settings, gbKey, vehId]
  )

  const [odoDraft, setOdoDraft] = useState('')
  const [galDraft, setGalDraft] = useState('')
  const [costDraft, setCostDraft] = useState('')
  const [gbDraft, setGbDraft] = useState<KiaGloveboxItem>(gb)

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 space-y-4 shadow-sm">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-forest-900 text-gold-400 flex items-center justify-center">
            <Fuel className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold">
              Dual-Kia Soul Digital Glovebox &amp; Real MPG Profit Logbook
            </h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              2023 &amp; 2016 Kia Soul specs, VIN/Plate vault &amp; true net profit out of $0.76/mi
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-full bg-gold-500/20 text-gold-800 dark:text-gold-300 text-xs font-extrabold">
            {mpgStats.mpg > 0 ? `${mpgStats.mpg.toFixed(1)} MPG` : 'MPG Ready'}
          </span>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="px-3 py-1 rounded-full bg-[var(--surface-muted)] text-xs font-bold"
          >
            {expanded ? 'Hide' : 'Open'}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="space-y-4 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex p-1 rounded-xl bg-[var(--surface-muted)] text-xs">
              {vehicles.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    setVehId(v.id)
                    setGbDraft({
                      ...gb,
                      ...parseJsonSafe(
                        settings[
                          v.id === 'kia-2016' ? 'v4Glovebox_kia2016_json' : 'v4Glovebox_kia2023_json'
                        ],
                        {}
                      ),
                    })
                  }}
                  className={`px-3 py-1 rounded-lg font-bold ${
                    vehId === v.id ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
                  }`}
                >
                  {v.name.includes('2016') ? "Alyssa's 2016 Soul" : '2023 Kia Soul'}
                </button>
              ))}
            </div>
            <div className="inline-flex p-1 rounded-xl bg-[var(--surface-muted)] text-xs">
              <button
                type="button"
                onClick={() => setTab('MPG')}
                className={`px-3 py-1 rounded-lg font-bold ${
                  tab === 'MPG' ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
                }`}
              >
                Fuel &amp; Real MPG
              </button>
              <button
                type="button"
                onClick={() => {
                  setGbDraft(gb)
                  setTab('GLOVEBOX')
                }}
                className={`px-3 py-1 rounded-lg font-bold ${
                  tab === 'GLOVEBOX' ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
                }`}
              >
                Digital Glovebox
              </button>
            </div>
          </div>

          {tab === 'MPG' ? (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-2xl bg-[var(--surface-muted)] p-3">
                  <div className="text-[10px] font-bold text-[var(--ink-secondary)]">REAL MPG</div>
                  <div className="text-lg font-extrabold font-mono">
                    {mpgStats.mpg > 0 ? mpgStats.mpg.toFixed(1) : '—'}
                  </div>
                </div>
                <div className="rounded-2xl bg-[var(--surface-muted)] p-3">
                  <div className="text-[10px] font-bold text-[var(--ink-secondary)]">GAS COST / MI</div>
                  <div className="text-lg font-extrabold font-mono">
                    {mpgStats.costPerMi > 0 ? formatUsd(mpgStats.costPerMi) : '—'}
                  </div>
                </div>
                <div className="rounded-2xl bg-[var(--surface-muted)] p-3">
                  <div className="text-[10px] font-bold text-[var(--ink-secondary)]">NET PROFIT / MI</div>
                  <div className="text-lg font-extrabold font-mono text-emerald-600">
                    {formatUsd(mpgStats.netProfitPerMile)}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input
                  type="number"
                  value={odoDraft}
                  onChange={(e) => setOdoDraft(e.target.value)}
                  placeholder="Odometer"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  step="0.01"
                  value={galDraft}
                  onChange={(e) => setGalDraft(e.target.value)}
                  placeholder="Gallons"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  step="0.01"
                  value={costDraft}
                  onChange={(e) => setCostDraft(e.target.value)}
                  placeholder="Total Paid ($)"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const gal = Number(galDraft)
                    const cost = Number(costDraft)
                    if (!gal || !cost) return
                    const next: KiaFuelLogItem[] = [
                      {
                        id: `fl-${Date.now()}`,
                        vehicleId: vehId,
                        dateIso: todayIso(),
                        odometer: Number(odoDraft) || 0,
                        gallons: gal,
                        totalCostUsd: cost,
                        stationNote: '',
                      },
                      ...fuelLogs,
                    ]
                    await onSaveSettings({ v4KiaFuelLogsJson: JSON.stringify(next) })
                    setOdoDraft('')
                    setGalDraft('')
                    setCostDraft('')
                  }}
                  className="rounded-xl bg-forest-800 text-gold-300 text-xs font-extrabold py-2"
                >
                  Log Fill-Up
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={gbDraft.paPlate}
                onChange={(e) => setGbDraft({ ...gbDraft, paPlate: e.target.value })}
                placeholder="PA License Plate"
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={gbDraft.vin}
                onChange={(e) => setGbDraft({ ...gbDraft, vin: e.target.value })}
                placeholder="17-Digit VIN"
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={gbDraft.oilViscosity}
                onChange={(e) => setGbDraft({ ...gbDraft, oilViscosity: e.target.value })}
                placeholder="Oil Spec"
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={gbDraft.tirePsi}
                onChange={(e) => setGbDraft({ ...gbDraft, tirePsi: e.target.value })}
                placeholder="Tire PSI"
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={gbDraft.wiperSizes}
                onChange={(e) => setGbDraft({ ...gbDraft, wiperSizes: e.target.value })}
                placeholder="Wiper Blade Sizes"
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={gbDraft.insuranceCarrierNote}
                onChange={(e) => setGbDraft({ ...gbDraft, insuranceCarrierNote: e.target.value })}
                placeholder="PA Registration / Insurance Note"
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={() => onSaveSettings({ [gbKey]: JSON.stringify(gbDraft) })}
                className="sm:col-span-2 py-2 rounded-xl bg-forest-800 text-gold-300 text-xs font-extrabold"
              >
                Save Digital Glovebox
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

// ============================================================================
// 6. PILLAR 6: TIME-MACHINE .GEISTBACKUP SNAPSHOTS & SELECTIVE KIDS SHARE
// ============================================================================

export function TimeMachineSnapshotAndFamilyBeamWebCard({
  data,
  onRestoreBackup,
}: {
  data: BootstrapData
  onRestoreBackup: (payload: Partial<BootstrapData>) => Promise<void>
}) {
  const [expanded, setExpanded] = useState(false)
  const [msg, setMsg] = useState('')

  const downloadBlob = (content: string, filename: string) => {
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 space-y-4 shadow-sm">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-forest-900 text-gold-400 flex items-center justify-center">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold">
              Time-Machine Vault Snapshots &amp; Selective Kids&apos; Scouting Share
            </h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              Save/restore full `.geistbackup` snapshots or share ONLY Aubree &amp; Chase Scouting (zero pay/journal/codes)
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="px-3 py-1 rounded-full bg-[var(--surface-muted)] text-xs font-bold"
        >
          {expanded ? 'Hide' : 'Snapshots'}
        </button>
      </div>

      {expanded && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => {
              downloadBlob(
                JSON.stringify({ schema: 'geist_backup_v4', exportedAt: new Date().toISOString(), ...data }, null, 2),
                `GeistVault_${todayIso()}.geistbackup.json`
              )
              setMsg('Downloaded full .geistbackup vault snapshot!')
            }}
            className="py-2.5 px-3 rounded-2xl bg-forest-800 hover:bg-forest-700 text-gold-300 text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Save Full Vault Snapshot
          </button>

          <label className="py-2.5 px-3 rounded-2xl border border-[var(--border-subtle)] hover:bg-[var(--surface-muted)] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Restore Snapshot File
            <input
              type="file"
              accept=".json,.geistbackup"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0]
                if (!file) return
                try {
                  const parsed = JSON.parse(await file.text()) as Partial<BootstrapData>
                  await onRestoreBackup(parsed)
                  setMsg(`Restored snapshot from ${file.name}!`)
                } catch {
                  setMsg('Invalid snapshot JSON file.')
                }
              }}
            />
          </label>

          <button
            type="button"
            onClick={() => {
              const safePacket = {
                packetType: 'geist_kids_scouting_share_v4',
                exportedAtIso: todayIso(),
                privacyNotice: 'Contains ONLY youth Scouting advancement — zero private journal, pay, or door codes.',
                settings: {
                  scoutbookPlus_aubree_json: data.settings.scoutbookPlus_aubree_json || '',
                  scoutbookPlus_chase_json: data.settings.scoutbookPlus_chase_json || '',
                  aubreeEagleBinderJson: data.settings.aubreeEagleBinderJson || '',
                  chaseEagleBinderJson: data.settings.chaseEagleBinderJson || '',
                  chaseRankBoardJson: data.settings.chaseRankBoardJson || '',
                  scoutOutdoorLogsJson: data.settings.scoutOutdoorLogsJson || '',
                },
              }
              downloadBlob(
                JSON.stringify(safePacket, null, 2),
                `Geist_Kids_Scouting_Share_${todayIso()}.json`
              )
              setMsg('Exported privacy-safe Kids Scouting Share Packet for Alyssa / Troop Leaders!')
            }}
            className="py-2.5 px-3 rounded-2xl bg-[var(--surface-muted)] hover:bg-forest-800/10 text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
          >
            <Share2 className="w-3.5 h-3.5" />
            Share Kids&apos; Scouting Only
          </button>

          {msg && (
            <div className="sm:col-span-3 text-xs font-bold text-emerald-700 dark:text-emerald-300">
              {msg}
            </div>
          )}
        </div>
      )}
    </section>
  )
}

// ============================================================================
// 7. PILLAR 7: 51-CLINIC TRAVEL COVERAGE WALL (PA / DE / MD)
// ============================================================================

export function Clinic51CoverageAnalyticsWebCard({
  clinics,
  shifts,
  timeEntries,
}: {
  clinics: Clinic[]
  shifts: Shift[]
  timeEntries: TimeEntry[]
}) {
  const [expanded, setExpanded] = useState(false)

  const stats = useMemo(() => {
    const counts = new Map<string, number>()
    shifts.forEach((s) => counts.set(s.clinic_id, (counts.get(s.clinic_id) || 0) + 1))
    timeEntries.forEach((t) => {
      if (t.clinic_id && t.clinic_id !== 'admin') {
        counts.set(t.clinic_id, Math.max(1, counts.get(t.clinic_id) || 0))
      }
    })
    const visitedIds = new Set(Array.from(counts.keys()).filter((id) => clinics.some((c) => c.id === id)))
    const paVisited = clinics.filter((c) => clinicStateOf(c) === 'PA' && visitedIds.has(c.id)).length
    const deVisited = clinics.filter((c) => clinicStateOf(c) === 'DE' && visitedIds.has(c.id)).length
    const mdVisited = clinics.filter((c) => clinicStateOf(c) === 'MD' && visitedIds.has(c.id)).length
    const top = Array.from(counts.entries())
      .map(([id, cnt]) => ({ clinic: clinics.find((c) => c.id === id), cnt }))
      .filter((x) => x.clinic)
      .sort((a, b) => b.cnt - a.cnt)
      .slice(0, 6)
    return { visitedIds, paVisited, deVisited, mdVisited, top }
  }, [clinics, shifts, timeEntries])

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 space-y-4 shadow-sm">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-forest-900 text-gold-400 flex items-center justify-center">
            <MapPin className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold">
              51-Clinic Travel CCMA Coverage Wall
            </h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              PA ({stats.paVisited}/{clinics.filter((c) => clinicStateOf(c) === 'PA').length}) · DE ({stats.deVisited}/
              {clinics.filter((c) => clinicStateOf(c) === 'DE').length}) · MD ({stats.mdVisited}/
              {clinics.filter((c) => clinicStateOf(c) === 'MD').length})
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-full bg-forest-800 text-gold-300 text-xs font-extrabold">
            {stats.visitedIds.size}/{clinics.length} Visited
          </span>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="px-3 py-1 rounded-full bg-[var(--surface-muted)] text-xs font-bold"
          >
            {expanded ? 'Hide' : 'Wall'}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="space-y-3 pt-1">
          <div className="w-full h-2.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
            <div
              className="h-full bg-gold-500 rounded-full transition-all"
              style={{
                width: `${Math.min(100, Math.round((stats.visitedIds.size / Math.max(1, clinics.length)) * 100))}%`,
              }}
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {clinics.map((c) => {
              const hit = stats.visitedIds.has(c.id)
              return (
                <span
                  key={c.id}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                    hit
                      ? 'bg-forest-800 text-gold-300'
                      : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)] opacity-75'
                  }`}
                >
                  {hit ? '✓ ' : ''}
                  {c.name} ({clinicStateOf(c)})
                </span>
              )
            })}
          </div>
          {stats.top.length > 0 && (
            <div className="text-xs text-[var(--ink-secondary)] flex items-center gap-1.5 flex-wrap">
              <Car className="w-3.5 h-3.5" />
              <strong>Top Visited:</strong>
              {stats.top.map((t) => `${t.clinic?.name} (${t.cnt})`).join(' · ')}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
