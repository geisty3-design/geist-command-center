import { useMemo, useState } from 'react'
import {
  Award,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Edit3,
  Footprints,
  Plus,
  Printer,
  Shield,
  Tent,
  Trash2,
  Upload,
} from 'lucide-react'
import {
  compressImageFileToDataUri,
  parseKeyedPhotoMap,
  rankPhotoKey,
  setKeyedPhoto,
  youthBlueCardPhotoKey,
} from '../utils/cleanPhotos'
import { daysBetween, todayIso } from '../utils/date'

// ============================================================================
// WAVE 11 (v3.6.0) — FULL SCOUTBOOK PLUS / INTERNET ADVANCEMENT 2.0 YOUTH SUITE
// 1:1 JSON schema compatible with Android (`scoutbookPlus_aubree_json` &
// `scoutbookPlus_chase_json`) via Google Drive sync!
// ============================================================================

export interface WebBsaCatalogBadge {
  id: string
  name: string
  isEagle: boolean
  eagleGroup: string
}

export interface WebYouthRankRecord {
  rankId: string
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'EARNED' | 'AWARDED'
  smcDateIso: string
  earnedDateIso: string
  awardedDateIso: string
  notes: string
}

export interface WebYouthMeritBadgeRecord {
  id: string
  badgeId: string
  badgeName: string
  isEagleRequired: boolean
  status: 'IN_PROGRESS' | 'COMPLETED' | 'AWARDED'
  completedDateIso: string
  awardedDateIso: string
  counselorName: string
  notes: string
}

export interface WebYouthPositionRecord {
  id: string
  positionTitle: string
  unitName: string
  patrolName: string
  startDateIso: string
  endDateIso: string
  appliesToRank: string
  notes: string
}

export interface WebYouthCampingRecord {
  id: string
  tripName: string
  location: string
  startDateIso: string
  endDateIso: string
  tentNights: number
  cabinNights: number
  isLongTermSummerCamp: boolean
  notes: string
}

export interface WebYouthHikeRecord {
  id: string
  trailName: string
  location: string
  dateIso: string
  miles: number
  elevationGainFeet: number
  notes: string
}

export interface WebYouthServiceRecord {
  id: string
  projectTitle: string
  organization: string
  dateIso: string
  hours: number
  isConservation: boolean
  isEagleProject: boolean
  notes: string
}

export interface WebYouthAwardRecord {
  id: string
  awardName: string
  category: string
  earnedDateIso: string
  awardedDateIso: string
  notes: string
}

export interface WebScoutbookYouthProfile {
  scoutKey: string
  displayName: string
  bsaMemberId: string
  unitLabel: string
  patrolName: string
  dateJoinedIso: string
  swimClassification: string
  swimTestDateIso: string
  oaStatus: string
  oaLodgeName: string
  oaOrdealDateIso: string
  oaBrotherhoodDateIso: string
  eagleProjectTitle: string
  eagleProjectBeneficiary: string
  manualTentNightsAdjust: number
  manualCabinNightsAdjust: number
  manualSummerCampNightsAdjust: number
  manualHikingMilesAdjust: number
  manualServiceHoursAdjust: number
  manualConservationHoursAdjust: number
  manualLeadershipDaysAdjust: number
  ranks: WebYouthRankRecord[]
  meritBadges: WebYouthMeritBadgeRecord[]
  positions: WebYouthPositionRecord[]
  campingTrips: WebYouthCampingRecord[]
  hikes: WebYouthHikeRecord[]
  serviceProjects: WebYouthServiceRecord[]
  awards: WebYouthAwardRecord[]
}

export const RANK_SPECS = [
  { rankId: 'scout', rankName: 'Scout', emoji: '⚜️', tenureMonths: 0 },
  { rankId: 'tenderfoot', rankName: 'Tenderfoot', emoji: '🏕️', tenureMonths: 0 },
  { rankId: 'second-class', rankName: 'Second Class', emoji: '🧭', tenureMonths: 0 },
  { rankId: 'first-class', rankName: 'First Class', emoji: '🦅', tenureMonths: 0 },
  { rankId: 'star', rankName: 'Star', emoji: '⭐', tenureMonths: 4 },
  { rankId: 'life', rankName: 'Life', emoji: '❤️', tenureMonths: 6 },
  { rankId: 'eagle', rankName: 'Eagle Scout', emoji: '🏅', tenureMonths: 6 },
  { rankId: 'palm-bronze', rankName: 'Eagle Palm (Bronze)', emoji: '🥉', tenureMonths: 0 },
  { rankId: 'palm-gold', rankName: 'Eagle Palm (Gold)', emoji: '🥇', tenureMonths: 0 },
  { rankId: 'palm-silver', rankName: 'Eagle Palm (Silver)', emoji: '🥈', tenureMonths: 0 },
] as const

export const QUALIFYING_POSITIONS = [
  'Senior Patrol Leader (SPL)',
  'Assistant Senior Patrol Leader (ASPL)',
  'Patrol Leader',
  'Troop Guide',
  'Quartermaster',
  'Scribe',
  'Den Chief',
  'Chaplain Aide',
  'Historian',
  'Instructor',
  'Librarian',
  'Webmaster',
  'Outdoor Ethics Guide',
  'Order of the Arrow Troop Representative',
  'Junior Assistant Scoutmaster (JASM)',
  'Bugler (Star/Life Only)',
  'Assistant Patrol Leader (Patrol Role)',
] as const

export const AWARD_PRESETS: [string, string][] = [
  ["Totin' Chip", 'Woods Tools'],
  ["Firem'n Chit", 'Woods Tools'],
  ['Cyber Chip / Digital Safety', 'Safety'],
  ['Paul Bunyan Woodsman', 'Woods Tools'],
  ['Mile Swim BSA', 'Aquatics'],
  ['BSA Lifeguard', 'Aquatics'],
  ['Snorkeling BSA', 'Aquatics'],
  ['Kayaking BSA', 'Aquatics'],
  ['50-Miler Award', 'High Adventure'],
  ['Historic Trails Award', 'Outdoor'],
  ['World Conservation Award', 'Conservation'],
  ['National Outdoor Award — Camping', 'National Outdoor'],
  ['National Outdoor Award — Hiking', 'National Outdoor'],
  ['National Outdoor Award — Aquatics', 'National Outdoor'],
  ['National Outdoor Award — Conservation', 'National Outdoor'],
  ['NYLT (National Youth Leadership Training)', 'Leadership'],
  ['Den Chief Service Award', 'Leadership'],
  ['Interpreter Strip', 'Honor'],
  ['Religious Emblem', 'Faith'],
  ['Recruiter Strip', 'Service'],
]

export const ALL_BSA_MERIT_BADGES: WebBsaCatalogBadge[] = [
  { id: 'camping', name: 'Camping', isEagle: true, eagleGroup: 'single:camping' },
  { id: 'cit-community', name: 'Citizenship in the Community', isEagle: true, eagleGroup: 'single:cit-community' },
  { id: 'cit-nation', name: 'Citizenship in the Nation', isEagle: true, eagleGroup: 'single:cit-nation' },
  { id: 'cit-society', name: 'Citizenship in Society', isEagle: true, eagleGroup: 'single:cit-society' },
  { id: 'cit-world', name: 'Citizenship in the World', isEagle: true, eagleGroup: 'single:cit-world' },
  { id: 'communication', name: 'Communication', isEagle: true, eagleGroup: 'single:communication' },
  { id: 'cooking', name: 'Cooking', isEagle: true, eagleGroup: 'single:cooking' },
  { id: 'cycling', name: 'Cycling', isEagle: true, eagleGroup: 'swim-hike-cyc' },
  { id: 'emergency-preparedness', name: 'Emergency Preparedness', isEagle: true, eagleGroup: 'eprep-life' },
  { id: 'environmental-science', name: 'Environmental Science', isEagle: true, eagleGroup: 'env-sust' },
  { id: 'family-life', name: 'Family Life', isEagle: true, eagleGroup: 'single:family-life' },
  { id: 'first-aid', name: 'First Aid', isEagle: true, eagleGroup: 'single:first-aid' },
  { id: 'hiking', name: 'Hiking', isEagle: true, eagleGroup: 'swim-hike-cyc' },
  { id: 'lifesaving', name: 'Lifesaving', isEagle: true, eagleGroup: 'eprep-life' },
  { id: 'personal-fitness', name: 'Personal Fitness', isEagle: true, eagleGroup: 'single:personal-fitness' },
  { id: 'personal-management', name: 'Personal Management', isEagle: true, eagleGroup: 'single:personal-management' },
  { id: 'sustainability', name: 'Sustainability', isEagle: true, eagleGroup: 'env-sust' },
  { id: 'swimming', name: 'Swimming', isEagle: true, eagleGroup: 'swim-hike-cyc' },
  ...[
    'American Business', 'American Cultures', 'American Heritage', 'American Labor', 'Animal Science',
    'Animation', 'Archaeology', 'Archery', 'Architecture', 'Art', 'Artificial Intelligence', 'Astronomy',
    'Athletics', 'Automotive Maintenance', 'Aviation', 'Backpacking', 'Basketry', 'Bird Study', 'Bugling',
    'Canoeing', 'Chemistry', 'Chess', 'Climbing', 'Coin Collecting', 'Collections', 'Competitive Gaming',
    'Composite Materials', 'Crime Prevention', 'Cybersecurity', 'Dentistry', 'Digital Technology',
    'Disabilities Awareness', 'Dog Care', 'Drafting', 'Electricity', 'Electronics', 'Energy', 'Engineering',
    'Entrepreneurship', 'Exploration', 'Farm Mechanics', 'Fingerprinting', 'Fire Safety',
    'Fish and Wildlife Management', 'Fishing', 'Fly-Fishing', 'Forestry', 'Game Design', 'Gardening',
    'Genealogy', 'Geocaching', 'Geology', 'Golf', 'Graphic Arts', 'Healthcare Professions', 'Home Repairs',
    'Horsemanship', 'Indian Lore', 'Insect Study', 'Inventing', 'Journalism', 'Kayaking',
    'Landscape Architecture', 'Law', 'Leatherwork', 'Mammal Study', 'Metalwork', 'Mining in Society',
    'Model Design and Building', 'Motorboating', 'Moviemaking', 'Multisport', 'Music', 'Nature',
    'Nuclear Science', 'Oceanography', 'Orienteering', 'Painting', 'Pets', 'Photography', 'Pioneering',
    'Plant Science', 'Plumbing', 'Pottery', 'Programming', 'Public Health', 'Public Speaking',
    'Pulp and Paper', 'Radio', 'Railroading', 'Reading', 'Reptile and Amphibian Study', 'Rifle Shooting',
    'Robotics', 'Rowing', 'Safety', 'Salesmanship', 'Scholarship', 'Scouting Heritage', 'Scuba Diving',
    'Sculpture', 'Search and Rescue', 'Shotgun Shooting', 'Signs, Signals, and Codes', 'Skating',
    'Small-Boat Sailing', 'Snow Sports', 'Soil and Water Conservation', 'Space Exploration', 'Sports',
    'Stamp Collecting', 'Surveying', 'Textile', 'Theater', 'Traffic Safety', 'Truck Transportation',
    'Veterinary Medicine', 'Water Sports', 'Weather', 'Welding', 'Whitewater', 'Wilderness Survival',
    'Wood Carving', 'Woodwork',
  ].map((name) => ({
    id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
    name,
    isEagle: false,
    eagleGroup: '',
  })),
]

function emptyProfile(scoutKey: string): WebScoutbookYouthProfile {
  return {
    scoutKey,
    displayName: scoutKey === 'chase' ? 'Chase' : 'Aubree',
    bsaMemberId: '',
    unitLabel: '',
    patrolName: '',
    dateJoinedIso: '',
    swimClassification: '',
    swimTestDateIso: '',
    oaStatus: '',
    oaLodgeName: '',
    oaOrdealDateIso: '',
    oaBrotherhoodDateIso: '',
    eagleProjectTitle: '',
    eagleProjectBeneficiary: '',
    manualTentNightsAdjust: 0,
    manualCabinNightsAdjust: 0,
    manualSummerCampNightsAdjust: 0,
    manualHikingMilesAdjust: 0,
    manualServiceHoursAdjust: 0,
    manualConservationHoursAdjust: 0,
    manualLeadershipDaysAdjust: 0,
    ranks: [],
    meritBadges: [],
    positions: [],
    campingTrips: [],
    hikes: [],
    serviceProjects: [],
    awards: [],
  }
}

export function parseProfile(rawJson: string | undefined, scoutKey: string): WebScoutbookYouthProfile {
  const base = emptyProfile(scoutKey)
  if (!rawJson) return base
  try {
    const o = JSON.parse(rawJson)
    if (!o || typeof o !== 'object') return base
    return {
      ...base,
      ...o,
      scoutKey,
      displayName: o.displayName || base.displayName,
      manualTentNightsAdjust: Number(o.manualTentNightsAdjust) || 0,
      manualCabinNightsAdjust: Number(o.manualCabinNightsAdjust) || 0,
      manualSummerCampNightsAdjust: Number(o.manualSummerCampNightsAdjust) || 0,
      manualHikingMilesAdjust: Number(o.manualHikingMilesAdjust) || 0,
      manualServiceHoursAdjust: Number(o.manualServiceHoursAdjust) || 0,
      manualConservationHoursAdjust: Number(o.manualConservationHoursAdjust) || 0,
      manualLeadershipDaysAdjust: Number(o.manualLeadershipDaysAdjust) || 0,
      ranks: Array.isArray(o.ranks) ? o.ranks : [],
      meritBadges: Array.isArray(o.meritBadges) ? o.meritBadges : [],
      positions: Array.isArray(o.positions) ? o.positions : [],
      campingTrips: Array.isArray(o.campingTrips) ? o.campingTrips : [],
      hikes: Array.isArray(o.hikes) ? o.hikes : [],
      serviceProjects: Array.isArray(o.serviceProjects) ? o.serviceProjects : [],
      awards: Array.isArray(o.awards) ? o.awards : [],
    }
  } catch {
    return base
  }
}

export function findCatalogBadge(q: string): WebBsaCatalogBadge | undefined {
  const norm = q.trim().toLowerCase().replace(/&/g, 'and').replace(/\s+merit\s+badge$/, '').trim()
  if (!norm) return undefined
  return (
    ALL_BSA_MERIT_BADGES.find((b) => b.id === norm || b.name.toLowerCase() === norm) ||
    ALL_BSA_MERIT_BADGES.find((b) => norm.length >= 4 && b.name.toLowerCase().startsWith(norm))
  )
}

function extractDatesIso(text: string): string[] {
  const out: string[] = []
  const isoMatches = text.match(/\b(20\d{2}|19\d{2})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/g)
  if (isoMatches) out.push(...isoMatches)
  const usRegex = /\b(0?[1-9]|1[0-2])\/(0?[1-9]|[12]\d|3[01])\/(20\d{2}|\d{2})\b/g
  let m: RegExpExecArray | null
  while ((m = usRegex.exec(text)) !== null) {
    const mm = String(Number(m[1])).padStart(2, '0')
    const dd = String(Number(m[2])).padStart(2, '0')
    const yyyy = m[3].length === 2 ? `20${m[3]}` : m[3]
    out.push(`${yyyy}-${mm}-${dd}`)
  }
  return Array.from(new Set(out))
}

export function importFromScoutbookTextOrCsv(
  existing: WebScoutbookYouthProfile,
  rawText: string
): { merged: WebScoutbookYouthProfile; count: number } {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  if (lines.length === 0) return { merged: existing, count: 0 }

  const ranksMap = new Map(existing.ranks.map((r) => [r.rankId, r]))
  const badgesMap = new Map(existing.meritBadges.map((m) => [m.badgeId, m]))
  const positions = [...existing.positions]
  const campingTrips = [...existing.campingTrips]
  const hikes = [...existing.hikes]
  const serviceProjects = [...existing.serviceProjects]
  const awards = [...existing.awards]
  let bsaMemberId = existing.bsaMemberId
  let count = 0

  const isCsv =
    lines[0].includes(',') &&
    /advancement|merit badge|record type|bsa|member/i.test(lines[0])
  const dataLines = isCsv ? lines.slice(1) : lines

  for (const line of dataLines) {
    const idMatch = line.match(/\b(1\d{7,9})\b/)
    if (idMatch && !bsaMemberId) bsaMemberId = idMatch[1]

    const dates = extractDatesIso(line)
    const d1 = dates[0] || ''
    const d2 = dates[1] || ''
    const lower = line.toLowerCase()

    if (/merit badge requirement|\breq\s+\d/i.test(line)) continue

    // POR check
    const porHit = QUALIFYING_POSITIONS.find((p) =>
      lower.includes(p.split(' (')[0].toLowerCase())
    )
    if (porHit) {
      const start = d1 || todayIso()
      if (!positions.some((p) => p.positionTitle === porHit && p.startDateIso === start)) {
        positions.unshift({
          id: `por-${Date.now()}-${count}`,
          positionTitle: porHit,
          unitName: existing.unitLabel,
          patrolName: '',
          startDateIso: start,
          endDateIso: d2,
          appliesToRank: '',
          notes: '',
        })
        count++
      }
      continue
    }

    // Campout check
    const nightsMatch = line.match(/(\d+)\s*(?:tent\s*)?nights?/i)
    if (nightsMatch || /^camp(?:out|ing\s+trip)?\s*[:-]/i.test(line)) {
      const n = nightsMatch ? Math.max(1, Number(nightsMatch[1])) : 2
      const title =
        line
          .replace(/^camp(?:out|ing\s+trip)?\s*[:-]\s*/i, '')
          .split(/\s-\s|,/)[0]
          .trim() || 'Troop Campout'
      const isCabin = lower.includes('cabin')
      campingTrips.unshift({
        id: `camp-${Date.now()}-${count}`,
        tripName: title,
        location: '',
        startDateIso: d1 || todayIso(),
        endDateIso: d2,
        tentNights: isCabin ? 0 : n,
        cabinNights: isCabin ? n : 0,
        isLongTermSummerCamp: lower.includes('summer camp') || n >= 5,
        notes: '',
      })
      count++
      continue
    }

    // Hike check
    const miMatch = line.match(/(\d+(?:\.\d+)?)\s*(?:mi|miles)\b/i)
    if (miMatch && /hike|trail|backpack/i.test(line)) {
      const miles = Number(miMatch[1]) || 0
      if (miles > 0) {
        hikes.unshift({
          id: `hike-${Date.now()}-${count}`,
          trailName: line.replace(/^hike\s*[:-]\s*/i, '').split(/\s-\s|,/)[0].trim() || 'Trail Hike',
          location: '',
          dateIso: d1 || todayIso(),
          miles,
          elevationGainFeet: 0,
          notes: '',
        })
        count++
        continue
      }
    }

    // Service check
    const hrMatch = line.match(/(\d+(?:\.\d+)?)\s*(?:hrs?|hours?)\b/i)
    if (hrMatch && /service|conservation|cleanup|eagle project/i.test(line)) {
      const hours = Number(hrMatch[1]) || 0
      if (hours > 0) {
        serviceProjects.unshift({
          id: `svc-${Date.now()}-${count}`,
          projectTitle: line.replace(/^service\s*[:-]\s*/i, '').split(/\s-\s|,/)[0].trim() || 'Service Project',
          organization: '',
          dateIso: d1 || todayIso(),
          hours,
          isConservation: /conservation|trail/i.test(line),
          isEagleProject: /eagle project/i.test(line),
          notes: '',
        })
        count++
        continue
      }
    }

    // Rank check
    const rankHit = RANK_SPECS.find((r) =>
      new RegExp(`\\b${r.rankName.replace(/[()]/g, '\\$&')}\\b`, 'i').test(line)
    )
    if (rankHit && (d1 || /earned|awarded/i.test(line))) {
      ranksMap.set(rankHit.rankId, {
        rankId: rankHit.rankId,
        status: /awarded/i.test(line) || d2 ? 'AWARDED' : 'EARNED',
        smcDateIso: '',
        earnedDateIso: d1,
        awardedDateIso: d2 || (/awarded/i.test(line) ? d1 : ''),
        notes: '',
      })
      count++
      continue
    }

    // Special award check
    const awHit = AWARD_PRESETS.find(([aw]) => lower.includes(aw.toLowerCase()))
    if (awHit) {
      if (!awards.some((a) => a.awardName.toLowerCase() === awHit[0].toLowerCase())) {
        awards.unshift({
          id: `aw-${Date.now()}-${count}`,
          awardName: awHit[0],
          category: awHit[1],
          earnedDateIso: d1,
          awardedDateIso: d2,
          notes: '',
        })
        count++
      }
      continue
    }

    // Merit Badge check (CSV cells or line prefix)
    const cells = isCsv ? line.split(',').map((s) => s.replace(/^"|"$/g, '').trim()) : [line.split(/\s-\s|\(|,/)[0].trim()]
    const mbHit = cells.map((c) => findCatalogBadge(c)).find(Boolean)
    if (mbHit) {
      badgesMap.set(mbHit.id, {
        id: badgesMap.get(mbHit.id)?.id || `ymb-${Date.now()}-${count}`,
        badgeId: mbHit.id,
        badgeName: mbHit.name,
        isEagleRequired: mbHit.isEagle,
        status: /partial|in progress/i.test(line) ? 'IN_PROGRESS' : /awarded/i.test(line) || d2 ? 'AWARDED' : 'COMPLETED',
        completedDateIso: d1,
        awardedDateIso: d2 || (/awarded/i.test(line) ? d1 : ''),
        counselorName: '',
        notes: '',
      })
      count++
    }
  }

  return {
    merged: {
      ...existing,
      bsaMemberId,
      ranks: Array.from(ranksMap.values()),
      meritBadges: Array.from(badgesMap.values()).sort(
        (a, b) => Number(b.isEagleRequired) - Number(a.isEagleRequired) || a.badgeName.localeCompare(b.badgeName)
      ),
      positions,
      campingTrips,
      hikes,
      serviceProjects,
      awards,
    },
    count,
  }
}

export function ScoutbookPlusYouthWebCard({
  settings,
  onSaveSettings,
  defaultScoutKey = 'aubree',
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
  defaultScoutKey?: 'aubree' | 'chase'
}) {
  const [expanded, setExpanded] = useState(true)
  const [scoutKey, setScoutKey] = useState<'aubree' | 'chase'>(defaultScoutKey)
  const settingKey = `scoutbookPlus_${scoutKey}_json`

  const profile = useMemo(
    () => parseProfile(settings[settingKey], scoutKey),
    [settings, settingKey, scoutKey]
  )

  const saveProfile = async (next: WebScoutbookYouthProfile) => {
    await onSaveSettings({ [`scoutbookPlus_${next.scoutKey}_json`]: JSON.stringify(next) })
  }

  const today = todayIso()

  const audit = useMemo(() => {
    const rankMap = new Map(profile.ranks.map((r) => [r.rankId, r]))
    const mainRanks = RANK_SPECS.slice(0, 7)
    let highestIdx = -1
    let highestDate = ''
    mainRanks.forEach((spec, idx) => {
      const r = rankMap.get(spec.rankId)
      if (r && (r.status === 'EARNED' || r.status === 'AWARDED' || r.earnedDateIso)) {
        highestIdx = idx
        highestDate = r.earnedDateIso || r.awardedDateIso
      }
    })
    const currentRank = highestIdx >= 0 ? mainRanks[highestIdx].rankName : 'Joining / Unranked'
    const nextRank = highestIdx + 1 < mainRanks.length ? mainRanks[highestIdx + 1].rankName : 'Eagle Palms'
    const monthsInRank = highestDate ? Math.max(0, Math.round((daysBetween(highestDate, today) / 30.4375) * 10) / 10) : 0

    const completedMbs = profile.meritBadges.filter((m) => m.status === 'COMPLETED' || m.status === 'AWARDED')
    const inProgMbs = profile.meritBadges.filter((m) => m.status === 'IN_PROGRESS').length
    const filledGroups = new Set<string>()
    let eagleSlots = 0
    let electiveSlots = 0
    for (const mb of completedMbs) {
      const cat = ALL_BSA_MERIT_BADGES.find((b) => b.id === mb.badgeId) || findCatalogBadge(mb.badgeName)
      const grp = cat?.isEagle ? cat.eagleGroup || `single:${cat.id}` : mb.isEagleRequired ? `single:${mb.badgeId}` : ''
      if (grp && !filledGroups.has(grp) && eagleSlots < 14) {
        filledGroups.add(grp)
        eagleSlots++
      } else {
        electiveSlots++
      }
    }
    const totalToward21 = Math.min(21, Math.min(14, eagleSlots) + Math.min(7, electiveSlots))

    const loggedShortTent = profile.campingTrips
      .filter((c) => !c.isLongTermSummerCamp)
      .reduce((s, c) => s + Math.max(0, c.tentNights || 0), 0)
    const loggedSummerTent = profile.campingTrips
      .filter((c) => c.isLongTermSummerCamp)
      .reduce((s, c) => s + Math.max(0, c.tentNights || 0), 0)
    const loggedCabin = profile.campingTrips.reduce((s, c) => s + Math.max(0, c.cabinNights || 0), 0)

    const shortTermTentNights = Math.max(0, loggedShortTent + (profile.manualTentNightsAdjust || 0))
    const summerCampTentNights = Math.max(0, loggedSummerTent + (profile.manualSummerCampNightsAdjust || 0))
    const tentNights = shortTermTentNights + summerCampTentNights
    const cabinNights = Math.max(0, loggedCabin + (profile.manualCabinNightsAdjust || 0))
    const totalCampingNights = tentNights + cabinNights

    const bestLoggedLongTerm = profile.campingTrips
      .filter((c) => c.isLongTermSummerCamp)
      .reduce((mx, c) => Math.max(mx, Math.min(6, Math.max(0, c.tentNights || 0))), 0)
    const bestLongTerm = Math.max(bestLoggedLongTerm, Math.min(6, summerCampTentNights))
    const campingMbNights = shortTermTentNights + bestLongTerm
    const oaEligible = (summerCampTentNights >= 5 ? 5 : 0) + shortTermTentNights >= 15 || tentNights >= 15

    const loggedHikeMiles = profile.hikes.reduce((s, h) => s + Math.max(0, h.miles || 0), 0)
    const hikingMiles = Math.max(0, Math.round((loggedHikeMiles + (profile.manualHikingMilesAdjust || 0)) * 10) / 10)

    const loggedSvcHours = profile.serviceProjects.reduce((s, p) => s + Math.max(0, p.hours || 0), 0)
    const serviceHours = Math.max(0, Math.round((loggedSvcHours + (profile.manualServiceHoursAdjust || 0)) * 10) / 10)

    const loggedConsHours = profile.serviceProjects
      .filter((p) => p.isConservation)
      .reduce((s, p) => s + Math.max(0, p.hours || 0), 0)
    const conservationHours = Math.max(
      0,
      Math.round((loggedConsHours + (profile.manualConservationHoursAdjust || 0)) * 10) / 10
    )

    const loggedPorDays = profile.positions.reduce((s, p) => {
      if (!p.startDateIso) return s
      return s + Math.max(0, daysBetween(p.startDateIso, p.endDateIso || today) + 1)
    }, 0)
    const porDays = Math.max(0, loggedPorDays + (profile.manualLeadershipDaysAdjust || 0))
    const porMonths = Math.round((porDays / 30.4375) * 10) / 10
    const activePor = profile.positions.find((p) => !p.endDateIso)?.positionTitle || 'None active'

    const needsCoh: string[] = []
    profile.ranks.forEach((r) => {
      if (r.status === 'EARNED' && !r.awardedDateIso) {
        const nm = RANK_SPECS.find((s) => s.rankId === r.rankId)?.rankName || r.rankId
        needsCoh.push(`Rank: ${nm}`)
      }
    })
    profile.meritBadges.forEach((m) => {
      if (m.status === 'COMPLETED' && !m.awardedDateIso) needsCoh.push(`MB: ${m.badgeName}`)
    })
    profile.awards.forEach((a) => {
      if (a.earnedDateIso && !a.awardedDateIso) needsCoh.push(`Award: ${a.awardName}`)
    })

    return {
      currentRank,
      highestDate,
      nextRank,
      monthsInRank,
      completedCount: completedMbs.length,
      inProgMbs,
      eagleSlots,
      electiveSlots,
      totalToward21,
      loggedShortTent,
      loggedSummerTent,
      loggedCabin,
      loggedHikeMiles,
      loggedSvcHours,
      loggedConsHours,
      loggedPorDays,
      shortTermTentNights,
      summerCampTentNights,
      tentNights,
      cabinNights,
      totalCampingNights,
      campingMbNights,
      oaEligible,
      hikingMiles,
      serviceHours,
      conservationHours,
      porDays,
      porMonths,
      activePor,
      needsCoh,
    }
  }, [profile, today])

  const [showQuickTotalsEditor, setShowQuickTotalsEditor] = useState(false)
  const [exactDrafts, setExactDrafts] = useState<Record<string, string>>({})

  type OverallMetricKey =
    | 'tent_nights'
    | 'summer_camp_nights'
    | 'cabin_nights'
    | 'hiking_miles'
    | 'service_hours'
    | 'conservation_hours'
    | 'leadership_days'

  const getCurrentMetricValue = (metric: OverallMetricKey): number => {
    switch (metric) {
      case 'tent_nights':
        return audit.shortTermTentNights
      case 'summer_camp_nights':
        return audit.summerCampTentNights
      case 'cabin_nights':
        return audit.cabinNights
      case 'hiking_miles':
        return audit.hikingMiles
      case 'service_hours':
        return audit.serviceHours
      case 'conservation_hours':
        return audit.conservationHours
      case 'leadership_days':
        return audit.porDays
    }
  }

  const applyExactOverallMetric = async (metric: OverallMetricKey, rawTarget: number) => {
    const target = Math.max(0, rawTarget)
    switch (metric) {
      case 'tent_nights':
        await saveProfile({ ...profile, manualTentNightsAdjust: Math.round(target) - audit.loggedShortTent })
        break
      case 'summer_camp_nights':
        await saveProfile({
          ...profile,
          manualSummerCampNightsAdjust: Math.round(target) - audit.loggedSummerTent,
        })
        break
      case 'cabin_nights':
        await saveProfile({ ...profile, manualCabinNightsAdjust: Math.round(target) - audit.loggedCabin })
        break
      case 'hiking_miles':
        await saveProfile({
          ...profile,
          manualHikingMilesAdjust: Math.round((target - audit.loggedHikeMiles) * 10) / 10,
        })
        break
      case 'service_hours':
        await saveProfile({
          ...profile,
          manualServiceHoursAdjust: Math.round((target - audit.loggedSvcHours) * 10) / 10,
        })
        break
      case 'conservation_hours':
        await saveProfile({
          ...profile,
          manualConservationHoursAdjust: Math.round((target - audit.loggedConsHours) * 10) / 10,
        })
        break
      case 'leadership_days':
        await saveProfile({ ...profile, manualLeadershipDaysAdjust: Math.round(target) - audit.loggedPorDays })
        break
    }
  }

  const adjustOverallMetric = async (metric: OverallMetricKey, delta: number) => {
    await applyExactOverallMetric(metric, Math.max(0, getCurrentMetricValue(metric) + delta))
  }

  const [tab, setTab] = useState<
    'ranks' | 'badges' | 'positions' | 'camping' | 'hikes_service' | 'awards_profile' | 'import_export'
  >('ranks')

  // Rank edit state
  const [editingRankId, setEditingRankId] = useState<string | null>(null)
  const [rankStatusDraft, setRankStatusDraft] = useState<WebYouthRankRecord['status']>('EARNED')
  const [rankSmcDraft, setRankSmcDraft] = useState('')
  const [rankEarnedDraft, setRankEarnedDraft] = useState(today)
  const [rankAwardedDraft, setRankAwardedDraft] = useState('')
  const [rankNotesDraft, setRankNotesDraft] = useState('')

  // Badge tab state
  const [badgeView, setBadgeView] = useState<'mine' | 'eagle' | 'all'>('mine')
  const [badgeQuery, setBadgeQuery] = useState('')
  const [quickBadgeDate, setQuickBadgeDate] = useState(today)
  const [editingBadge, setEditingBadge] = useState<WebYouthMeritBadgeRecord | null>(null)

  // POR state
  const [porTitle, setPorTitle] = useState<string>(QUALIFYING_POSITIONS[0])
  const [porStart, setPorStart] = useState(today)
  const [porEnd, setPorEnd] = useState('')
  const [porRank, setPorRank] = useState('Star')
  const [porNotes, setPorNotes] = useState('')

  // Camp state
  const [campName, setCampName] = useState('')
  const [campLoc, setCampLoc] = useState('')
  const [campStart, setCampStart] = useState(today)
  const [campTent, setCampTent] = useState('2')
  const [campCabin, setCampCabin] = useState('0')
  const [campSummer, setCampSummer] = useState(false)

  // Hike & Service state
  const [hikeTrail, setHikeTrail] = useState('')
  const [hikeDate, setHikeDate] = useState(today)
  const [hikeMiles, setHikeMiles] = useState('')
  const [svcTitle, setSvcTitle] = useState('')
  const [svcDate, setSvcDate] = useState(today)
  const [svcHours, setSvcHours] = useState('')
  const [svcConserv, setSvcConserv] = useState(false)
  const [svcEagle, setSvcEagle] = useState(false)

  // Profile & Awards state
  const [customAwName, setCustomAwName] = useState('')
  const [customAwDate, setCustomAwDate] = useState(today)

  // Import state
  const [importText, setImportText] = useState('')
  const [importStatus, setImportStatus] = useState('')

  const printIndividualHistoryPdf = () => {
    const win = window.open('', '_blank', 'width=940,height=840')
    if (!win) return
    const rankRows = RANK_SPECS.filter(
      (s) => !s.rankId.startsWith('palm-') || profile.ranks.some((r) => r.rankId === s.rankId)
    )
      .map((s) => {
        const r = profile.ranks.find((x) => x.rankId === s.rankId)
        return `<tr><td><b>${s.rankName}</b></td><td>${r?.status || '—'}</td><td>${r?.smcDateIso || '—'}</td><td><b>${r?.earnedDateIso || '—'}</b></td><td>${r?.awardedDateIso || '—'}</td></tr>`
      })
      .join('')
    const mbRows = profile.meritBadges
      .map(
        (m) =>
          `<tr><td>${m.isEagleRequired ? '<b>[Eagle]</b>' : '[Elec]'} ${m.badgeName}</td><td>${m.status}</td><td>${m.completedDateIso || '—'}</td><td>${m.awardedDateIso || '—'}</td><td>${m.counselorName || '—'}</td></tr>`
      )
      .join('')
    const porRows = profile.positions
      .map(
        (p) =>
          `<tr><td><b>${p.positionTitle}</b></td><td>${p.startDateIso} &rarr; ${p.endDateIso || 'Current'}</td><td>${p.appliesToRank || '—'}</td></tr>`
      )
      .join('')
    const actRows = [
      ...profile.campingTrips.map(
        (c) => `<li><b>[Camp]</b> ${c.startDateIso} · ${c.tripName} (${c.tentNights} tent / ${c.cabinNights} cabin${c.isLongTermSummerCamp ? ' · Summer Camp' : ''})</li>`
      ),
      ...profile.hikes.map((h) => `<li><b>[Hike]</b> ${h.dateIso} · ${h.trailName} — ${h.miles} mi</li>`),
      ...profile.serviceProjects.map(
        (s) => `<li><b>[${s.isEagleProject ? 'Eagle Project' : s.isConservation ? 'Conservation' : 'Service'}]</b> ${s.dateIso} · ${s.projectTitle} — ${s.hours} hrs</li>`
      ),
      ...profile.awards.map((a) => `<li><b>[Award]</b> ${a.awardName} (${a.earnedDateIso || 'Earned'})</li>`),
    ].join('')

    win.document.write(`<!doctype html><html><head><title>${profile.displayName} — Scoutbook Plus Individual History</title>
<style>
  body{font-family:system-ui,-apple-system,sans-serif;color:#182320;margin:28px;font-size:12px}
  .hdr{background:#142D21;color:#fff;padding:18px 22px;border-radius:12px}
  .hdr small{color:#F3CE7A;font-weight:700}
  table{width:100%;border-collapse:collapse;margin-top:8px}
  th,td{border:1px solid #D5DDD8;padding:6px 8px;text-align:left}
  th{background:#EAF2EE;color:#142D21}
  h3{margin:18px 0 6px;color:#142D21;text-transform:uppercase;font-size:13px}
</style></head><body>
  <div class="hdr">
    <small>SCOUTING AMERICA · INDIVIDUAL ADVANCEMENT &amp; ACTIVITY HISTORY REPORT</small>
    <h1 style="margin:4px 0;font-size:20px">${profile.displayName} · Rank: ${audit.currentRank}</h1>
    <small>BSA ID: ${profile.bsaMemberId || '—'} · Unit: ${profile.unitLabel || 'Troop'} ${profile.patrolName ? `(${profile.patrolName})` : ''} · Eagle Slots: ${audit.totalToward21}/21 (${audit.eagleSlots}/14 Eagle + ${audit.electiveSlots} Elec) · Camping: ${audit.tentNights} Tent Nts · Hikes: ${audit.hikingMiles} mi · Service: ${audit.serviceHours}h</small>
  </div>
  <h3>1. Rank Advancement History</h3>
  <table><tr><th>Rank</th><th>Status</th><th>SMC Date</th><th>BOR Earned Date</th><th>COH Awarded Date</th></tr>${rankRows}</table>
  <h3>2. Merit Badges (${audit.completedCount} Completed)</h3>
  <table><tr><th>Merit Badge</th><th>Status</th><th>Completed</th><th>Awarded</th><th>Counselor</th></tr>${mbRows || '<tr><td colspan="5">None logged yet</td></tr>'}</table>
  <h3>3. Youth Leadership Positions of Responsibility (${audit.porDays} days / ~${audit.porMonths} mo)</h3>
  <table><tr><th>Position</th><th>Dates</th><th>Rank Credit</th></tr>${porRows || '<tr><td colspan="3">None logged yet</td></tr>'}</table>
  <h3>4. Camping, Hiking, Service &amp; Special Awards</h3>
  <ul>${actRows || '<li>None logged yet</li>'}</ul>
  <script>window.onload=()=>window.print()</script>
</body></html>`)
    win.document.close()
  }

  const downloadScoutbookCsv = () => {
    const esc = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s)
    const rows = [
      'Scout Name,BSA Member ID,Unit,Record Type,Item Name,Eagle Required,Status,Start/Earned Date,End/Awarded Date,Quantity,Notes',
      ...profile.ranks.map((r) =>
        [profile.displayName, profile.bsaMemberId, profile.unitLabel, 'Rank', r.rankId, '', r.status, r.earnedDateIso, r.awardedDateIso, '', r.notes].map(esc).join(',')
      ),
      ...profile.meritBadges.map((m) =>
        [profile.displayName, profile.bsaMemberId, profile.unitLabel, 'Merit Badge', m.badgeName, m.isEagleRequired ? 'Yes' : 'No', m.status, m.completedDateIso, m.awardedDateIso, '', m.notes].map(esc).join(',')
      ),
      ...profile.positions.map((p) =>
        [profile.displayName, profile.bsaMemberId, profile.unitLabel, 'Youth Position', p.positionTitle, '', p.endDateIso ? 'COMPLETED' : 'ACTIVE', p.startDateIso, p.endDateIso, '', p.notes].map(esc).join(',')
      ),
      ...profile.campingTrips.map((c) =>
        [profile.displayName, profile.bsaMemberId, profile.unitLabel, 'Camping Log', c.tripName, '', c.isLongTermSummerCamp ? 'Summer Camp' : 'Campout', c.startDateIso, c.endDateIso, `${c.tentNights} tent/${c.cabinNights} cabin`, c.notes].map(esc).join(',')
      ),
      ...profile.hikes.map((h) =>
        [profile.displayName, profile.bsaMemberId, profile.unitLabel, 'Hiking Log', h.trailName, '', 'COMPLETED', h.dateIso, '', `${h.miles} mi`, h.notes].map(esc).join(',')
      ),
      ...profile.serviceProjects.map((s) =>
        [profile.displayName, profile.bsaMemberId, profile.unitLabel, 'Service Log', s.projectTitle, '', s.isConservation ? 'Conservation' : 'Service', s.dateIso, '', `${s.hours} hrs`, s.notes].map(esc).join(',')
      ),
    ].join('\n')
    const blob = new Blob([rows], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `ScoutbookPlus_${profile.displayName}_History.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const rankPhotosMap = useMemo(
    () => parseKeyedPhotoMap(settings.v91YouthRankPhotosJson),
    [settings.v91YouthRankPhotosJson]
  )
  const blueCardPhotosMap = useMemo(
    () => parseKeyedPhotoMap(settings.v92BlueCardPhotosJson),
    [settings.v92BlueCardPhotosJson]
  )

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-bold">
              Scoutbook Plus · {profile.displayName}
            </h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              <strong>{audit.currentRank}</strong> &rarr; {audit.nextRank} ·{' '}
              <strong>{audit.totalToward21}/21</strong> Eagle Slots ·{' '}
              <strong>{audit.tentNights}</strong> Tent Nights · <strong>{audit.porMonths} mo</strong> Leadership
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex p-1 rounded-full bg-[var(--surface-muted)] text-xs">
            {(['aubree', 'chase'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setScoutKey(k)}
                className={`px-3.5 py-1.5 rounded-full font-semibold transition-colors ${
                  scoutKey === k ? 'bg-blue-600 text-white' : 'text-[var(--ink-secondary)]'
                }`}
              >
                {k === 'aubree' ? 'Aubree' : 'Chase'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="p-2 rounded-full bg-[var(--surface-muted)]"
          >
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="space-y-4 pt-1">
          {/* KPI Strip (Click Camping or Leadership tile to open instant +/- & Set-Exact totals editor) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => setTab('ranks')}
              className="text-left rounded-2xl bg-blue-50/70 dark:bg-blue-950/35 p-3.5 hover:ring-2 hover:ring-blue-500/40 transition-all"
            >
              <div className="text-[10px] font-bold uppercase text-[var(--ink-secondary)]">Current Rank</div>
              <div className="text-lg font-bold">{audit.currentRank}</div>
              <div className="text-[11px] text-[var(--ink-secondary)]">
                {audit.highestDate ? `BOR ${audit.highestDate} (${audit.monthsInRank} mo)` : 'Tap to add rank dates'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setTab('badges')}
              className="text-left rounded-2xl bg-[var(--surface-muted)] p-3.5 hover:ring-2 hover:ring-blue-500/40 transition-all"
            >
              <div className="text-[10px] font-bold uppercase text-[var(--ink-secondary)]">Eagle 21-Slot Track</div>
              <div className="text-lg font-bold font-mono text-blue-600 dark:text-blue-400">
                {audit.totalToward21} / 21
              </div>
              <div className="text-[11px] text-[var(--ink-secondary)]">
                {audit.eagleSlots}/14 Eagle · {audit.electiveSlots} Elective ({audit.completedCount} total)
              </div>
            </button>

            <button
              type="button"
              onClick={() => setShowQuickTotalsEditor((v) => !v)}
              className="text-left rounded-2xl bg-[var(--surface-muted)] p-3.5 hover:ring-2 hover:ring-blue-500/40 transition-all"
            >
              <div className="text-[10px] font-bold uppercase text-[var(--ink-secondary)] flex items-center justify-between">
                <span>Camping &amp; Hiking</span>
                <span className="text-blue-600 dark:text-blue-400">± Edit</span>
              </div>
              <div className="text-lg font-bold font-mono">{audit.campingMbNights}/20 MB Nts</div>
              <div className="text-[11px] text-[var(--ink-secondary)]">
                {audit.tentNights} tent ({audit.cabinNights} cabin) · {audit.hikingMiles} mi{audit.oaEligible ? ' · OA ✓' : ''}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setShowQuickTotalsEditor((v) => !v)}
              className="text-left rounded-2xl bg-[var(--surface-muted)] p-3.5 hover:ring-2 hover:ring-blue-500/40 transition-all"
            >
              <div className="text-[10px] font-bold uppercase text-[var(--ink-secondary)] flex items-center justify-between">
                <span>Leadership &amp; Service</span>
                <span className="text-blue-600 dark:text-blue-400">± Edit</span>
              </div>
              <div className="text-lg font-bold font-mono text-blue-600 dark:text-blue-400">
                {audit.porMonths} mo · {audit.serviceHours}h
              </div>
              <div className="text-[11px] text-[var(--ink-secondary)] truncate">
                {audit.activePor} · {audit.conservationHours}h conserv.
              </div>
            </button>
          </div>

          {/* Direct +/- Add/Subtract & Set-Exact Overall Totals Drawer */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => setShowQuickTotalsEditor((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-muted)] hover:bg-forest-800 hover:text-white text-xs font-extrabold transition-colors"
            >
              <Edit3 className="w-3.5 h-3.5" />
              {showQuickTotalsEditor
                ? 'Hide Overall Totals Quick Editor'
                : '± Edit Camping Nights, Hiking, Service & Leadership Totals'}
            </button>

            {showQuickTotalsEditor && (
              <div className="rounded-2xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] p-4 space-y-3">
                <div>
                  <div className="text-xs font-extrabold text-[var(--ink-primary)]">
                    Add, Subtract or Set Exact Overall Totals ({profile.displayName})
                  </div>
                  <div className="text-[11px] text-[var(--ink-secondary)]">
                    Updates Scoutbook Plus, Camping MB 20-night progress, Kittatinny Lodge #5 OA 15-night eligibility &amp; National Outdoor Awards live — without needing to log every older trip one by one.
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {(
                    [
                      {
                        key: 'tent_nights' as OverallMetricKey,
                        label: 'Weekend / Short-Term Tent Nights',
                        unit: 'nights',
                        value: audit.shortTermTentNights,
                        steps: [-1, 1, 2, 5],
                      },
                      {
                        key: 'summer_camp_nights' as OverallMetricKey,
                        label: 'Summer Camp Tent Nights (5+ = OA Long-Term)',
                        unit: 'nights',
                        value: audit.summerCampTentNights,
                        steps: [-1, 1, 5, 6],
                      },
                      {
                        key: 'cabin_nights' as OverallMetricKey,
                        label: 'Cabin / Lock-In Nights',
                        unit: 'nights',
                        value: audit.cabinNights,
                        steps: [-1, 1, 2],
                      },
                      {
                        key: 'hiking_miles' as OverallMetricKey,
                        label: 'Overall Hiking Miles',
                        unit: 'mi',
                        value: audit.hikingMiles,
                        steps: [-1, 1, 5, 10],
                      },
                      {
                        key: 'service_hours' as OverallMetricKey,
                        label: 'Overall Service Hours',
                        unit: 'hrs',
                        value: audit.serviceHours,
                        steps: [-1, -0.5, 0.5, 1, 5],
                      },
                      {
                        key: 'conservation_hours' as OverallMetricKey,
                        label: 'Conservation Service Hours (NOA)',
                        unit: 'hrs',
                        value: audit.conservationHours,
                        steps: [-1, 0.5, 1, 5],
                      },
                      {
                        key: 'leadership_days' as OverallMetricKey,
                        label: 'Leadership Tenure Days (30d ≈ 1 mo)',
                        unit: 'days',
                        value: audit.porDays,
                        steps: [-30, -7, 7, 30],
                      },
                    ]
                  ).map((row) => {
                    const draft = exactDrafts[row.key] ?? ''
                    return (
                      <div
                        key={row.key}
                        className="rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold">{row.label}</span>
                          <span className="font-mono text-sm font-extrabold text-forest-800 dark:text-gold-300">
                            {row.value} {row.unit}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex flex-wrap items-center gap-1">
                            {row.steps.map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => adjustOverallMetric(row.key, st)}
                                className={`px-2 py-1 rounded-lg text-[11px] font-mono font-extrabold ${
                                  st < 0
                                    ? 'bg-red-500/12 text-red-700 dark:text-red-300 hover:bg-red-500/20'
                                    : 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-500/25'
                                }`}
                              >
                                {st > 0 ? `+${st}` : st}
                              </button>
                            ))}
                          </div>
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              step="any"
                              min={0}
                              value={draft}
                              onChange={(e) =>
                                setExactDrafts((prev) => ({ ...prev, [row.key]: e.target.value }))
                              }
                              placeholder="Exact"
                              className="w-18 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2 py-1 text-xs font-mono"
                            />
                            <button
                              type="button"
                              onClick={async () => {
                                if (!draft.trim()) return
                                const parsed = Number(draft)
                                if (Number.isNaN(parsed) || parsed < 0) return
                                await applyExactOverallMetric(row.key, parsed)
                                setExactDrafts((prev) => ({ ...prev, [row.key]: '' }))
                              }}
                              className="px-2.5 py-1 rounded-lg bg-forest-800 text-white text-[11px] font-extrabold"
                            >
                              Set
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          {audit.needsCoh.length > 0 && (
            <div className="rounded-2xl bg-gold-500/15 border border-gold-500/35 px-4 py-2.5 text-xs">
              <span className="font-extrabold">🏅 Needs Awarding at Next Court of Honor ({audit.needsCoh.length}): </span>
              <span>{audit.needsCoh.slice(0, 6).join(' · ')}</span>
            </div>
          )}

          {/* 7 Scoutbook Plus Sub-Tabs */}
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['ranks', 'Ranks & Dates'],
                ['badges', `Merit Badges (${profile.meritBadges.length})`],
                ['positions', `Youth Positions (${profile.positions.length})`],
                ['camping', `Camping Trips (${profile.campingTrips.length})`],
                ['hikes_service', `Hikes & Service (${profile.hikes.length + profile.serviceProjects.length})`],
                ['awards_profile', `Awards & BSA ID (${profile.awards.length})`],
                ['import_export', 'Import CSV / PDF'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  tab === id
                    ? 'bg-blue-600 text-white'
                    : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* TAB 1: RANKS, AWARDED DATES & MILESTONE PHOTOS */}
          {tab === 'ranks' && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {RANK_SPECS.map((spec) => {
                  const rec = profile.ranks.find((r) => r.rankId === spec.rankId)
                  const st = rec?.status || 'NOT_STARTED'
                  const rPhoto = rankPhotosMap[rankPhotoKey(profile.scoutKey, spec.rankId)]
                  const openRankEditor = () => {
                    setEditingRankId(spec.rankId)
                    setRankStatusDraft(rec?.status || 'EARNED')
                    setRankSmcDraft(rec?.smcDateIso || '')
                    setRankEarnedDraft(rec?.earnedDateIso || today)
                    setRankAwardedDraft(rec?.awardedDateIso || '')
                    setRankNotesDraft(rec?.notes || '')
                  }
                  return (
                    <div
                      key={spec.rankId}
                      onClick={openRankEditor}
                      className="rounded-2xl bg-[var(--surface-muted)] p-3.5 flex items-center justify-between gap-2.5 cursor-pointer hover:ring-1 hover:ring-blue-400/50 transition-all"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {rPhoto && (
                          <img
                            src={rPhoto}
                            alt={`${profile.displayName} ${spec.rankName}`}
                            className="w-11 h-11 rounded-xl object-cover border border-[var(--border-subtle)] shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-bold truncate">
                            {spec.emoji} {spec.rankName}{' '}
                            {spec.tenureMonths > 0 && (
                              <span className="text-[11px] font-normal text-[var(--ink-secondary)]">
                                ({spec.tenureMonths} mo)
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[var(--ink-secondary)] truncate">
                            {rec?.earnedDateIso ? `BOR: ${rec.earnedDateIso}` : 'No BOR date yet'}
                            {rec?.awardedDateIso ? ` · COH: ${rec.awardedDateIso}` : ''}
                            {rPhoto ? ' · Photo attached' : ''}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          openRankEditor()
                        }}
                        className={`px-3 py-1 rounded-full text-xs font-semibold shrink-0 ${
                          st === 'AWARDED'
                            ? 'bg-emerald-600 text-white'
                            : st === 'EARNED'
                              ? 'bg-blue-600 text-white'
                              : 'bg-[var(--surface-card)] border border-[var(--border-subtle)]'
                        }`}
                      >
                        {st === 'AWARDED' ? 'Awarded ✓' : st === 'EARNED' ? 'BOR Earned' : '+ Set Date'}
                      </button>
                    </div>
                  )
                })}
              </div>

              {editingRankId && (() => {
                const activeRankPhotoKey = rankPhotoKey(profile.scoutKey, editingRankId)
                const activeRankPhoto = rankPhotosMap[activeRankPhotoKey]
                const editingRankName = RANK_SPECS.find((s) => s.rankId === editingRankId)?.rankName || editingRankId
                return (
                  <div className="rounded-2xl border border-blue-500/35 bg-[var(--surface-card)] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="text-xs font-bold">
                        {editingRankName} · {profile.displayName}
                      </div>
                      <div className="flex items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-xs font-semibold cursor-pointer">
                          <Camera className="w-3.5 h-3.5" />
                          {activeRankPhoto ? 'Change Photo' : 'Attach Rank / COH Photo'}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0]
                              if (!file) return
                              const uri = await compressImageFileToDataUri(file, 800, 0.78)
                              const nextJson = setKeyedPhoto(
                                settings.v91YouthRankPhotosJson,
                                activeRankPhotoKey,
                                uri
                              )
                              await onSaveSettings({ v91YouthRankPhotosJson: nextJson })
                              e.target.value = ''
                            }}
                          />
                        </label>
                        {activeRankPhoto && (
                          <button
                            type="button"
                            onClick={async () => {
                              const nextJson = setKeyedPhoto(
                                settings.v91YouthRankPhotosJson,
                                activeRankPhotoKey,
                                ''
                              )
                              await onSaveSettings({ v91YouthRankPhotosJson: nextJson })
                            }}
                            className="px-2.5 py-1.5 rounded-full text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                          >
                            Remove Photo
                          </button>
                        )}
                      </div>
                    </div>

                    {activeRankPhoto && (
                      <div className="rounded-2xl overflow-hidden border border-[var(--border-subtle)] max-h-56 bg-[var(--surface-muted)]">
                        <img
                          src={activeRankPhoto}
                          alt={`${profile.displayName} ${editingRankName} milestone`}
                          className="w-full max-h-56 object-cover"
                        />
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                      <select
                        value={rankStatusDraft}
                        onChange={(e) => setRankStatusDraft(e.target.value as WebYouthRankRecord['status'])}
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs font-semibold"
                      >
                        <option value="IN_PROGRESS">Working / In Progress</option>
                        <option value="EARNED">Completed (BOR Passed)</option>
                        <option value="AWARDED">Awarded at Court of Honor</option>
                        <option value="NOT_STARTED">Clear / Not Started</option>
                      </select>
                      <input
                        type="date"
                        value={rankSmcDraft}
                        onChange={(e) => setRankSmcDraft(e.target.value)}
                        title="Scoutmaster Conference Date"
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
                      />
                      <input
                        type="date"
                        value={rankEarnedDraft}
                        onChange={(e) => setRankEarnedDraft(e.target.value)}
                        title="Board of Review Earned Date"
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
                      />
                      <input
                        type="date"
                        value={rankAwardedDraft}
                        onChange={(e) => setRankAwardedDraft(e.target.value)}
                        title="Court of Honor Awarded Date"
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={rankNotesDraft}
                        onChange={(e) => setRankNotesDraft(e.target.value)}
                        placeholder="Board notes / unit..."
                        className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const others = profile.ranks.filter((r) => r.rankId !== editingRankId)
                          const nextRanks =
                            rankStatusDraft === 'NOT_STARTED'
                              ? others
                              : [
                                  ...others,
                                  {
                                    rankId: editingRankId,
                                    status: rankStatusDraft,
                                    smcDateIso: rankSmcDraft,
                                    earnedDateIso: rankEarnedDraft,
                                    awardedDateIso: rankAwardedDraft,
                                    notes: rankNotesDraft.trim(),
                                  },
                                ]
                          await saveProfile({ ...profile, ranks: nextRanks })
                          setEditingRankId(null)
                        }}
                        className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold"
                      >
                        Save Rank
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingRankId(null)}
                        className="px-3 py-2 rounded-xl text-xs font-semibold"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )
              })()}
            </div>
          )}

          {/* TAB 2: FULL 135+ MERIT BADGE CATALOG & EARNED TRACKER */}
          {tab === 'badges' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex p-1 rounded-xl bg-[var(--surface-muted)] text-xs">
                  {(
                    [
                      ['mine', `${profile.displayName}'s Badges (${profile.meritBadges.length})`],
                      ['eagle', 'Eagle-Required (18)'],
                      ['all', `All ${ALL_BSA_MERIT_BADGES.length} BSA Badges`],
                    ] as const
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setBadgeView(k)}
                      className={`px-3 py-1 rounded-lg font-bold ${
                        badgeView === k ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={badgeQuery}
                  onChange={(e) => {
                    setBadgeQuery(e.target.value)
                    if (e.target.value && badgeView === 'mine' && profile.meritBadges.length === 0) {
                      setBadgeView('all')
                    }
                  }}
                  placeholder="Search 135+ Merit Badges (Camping, Archery, Welding...)"
                  className="flex-1 min-w-[210px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
                />
                <input
                  type="date"
                  value={quickBadgeDate}
                  onChange={(e) => setQuickBadgeDate(e.target.value)}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
                />
              </div>

              {editingBadge && (() => {
                const bcKey = youthBlueCardPhotoKey(scoutKey, editingBadge.badgeId)
                const bcPhoto = blueCardPhotosMap[bcKey]
                return (
                <div className="rounded-2xl border border-blue-600/35 bg-[var(--surface-card)] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="text-xs font-extrabold">
                      Editing {editingBadge.badgeName} ({profile.displayName})
                    </div>
                    <div className="flex items-center gap-1.5">
                      <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-700 text-white text-[11px] font-bold cursor-pointer">
                        <Camera className="w-3.5 h-3.5" />
                        {bcPhoto ? 'Retake Blue Card' : 'Snap Blue Card'}
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0]
                            if (!file) return
                            const uri = await compressImageFileToDataUri(file, 960, 0.8)
                            const nextJson = setKeyedPhoto(settings.v92BlueCardPhotosJson, bcKey, uri)
                            await onSaveSettings({ v92BlueCardPhotosJson: nextJson })
                            e.target.value = ''
                          }}
                        />
                      </label>
                      <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--surface-muted)] text-[var(--ink-primary)] border border-[var(--border-subtle)] text-[11px] font-semibold cursor-pointer">
                        <Upload className="w-3 h-3" />
                        Gallery
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0]
                            if (!file) return
                            const uri = await compressImageFileToDataUri(file, 960, 0.8)
                            const nextJson = setKeyedPhoto(settings.v92BlueCardPhotosJson, bcKey, uri)
                            await onSaveSettings({ v92BlueCardPhotosJson: nextJson })
                            e.target.value = ''
                          }}
                        />
                      </label>
                      {bcPhoto && (
                        <button
                          type="button"
                          onClick={async () => {
                            const nextJson = setKeyedPhoto(settings.v92BlueCardPhotosJson, bcKey, '')
                            await onSaveSettings({ v92BlueCardPhotosJson: nextJson })
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="w-3 h-3" /> Remove Photo
                        </button>
                      )}
                    </div>
                  </div>
                  {bcPhoto && (
                    <div className="rounded-xl overflow-hidden border border-[var(--border-subtle)] bg-[var(--surface-muted)]">
                      <img
                        src={bcPhoto}
                        alt={`${editingBadge.badgeName} Signed 3-Part Blue Card`}
                        className="w-full max-h-56 object-contain bg-black/5"
                      />
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <label className="space-y-1 text-[11px] font-bold">
                      <span className="text-[var(--ink-secondary)]">Status</span>
                      <select
                        value={editingBadge.status}
                        onChange={(e) =>
                          setEditingBadge({
                            ...editingBadge,
                            status: e.target.value as WebYouthMeritBadgeRecord['status'],
                          })
                        }
                        className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2.5 py-1.5 text-xs font-bold"
                      >
                        <option value="IN_PROGRESS">In Progress / Partial</option>
                        <option value="COMPLETED">Completed</option>
                        <option value="AWARDED">Awarded at COH</option>
                      </select>
                    </label>
                    <label className="space-y-1 text-[11px] font-bold">
                      <span className="text-[var(--ink-secondary)]">Date Completed</span>
                      <input
                        type="date"
                        value={editingBadge.completedDateIso}
                        onChange={(e) =>
                          setEditingBadge({
                            ...editingBadge,
                            completedDateIso: e.target.value,
                            status:
                              e.target.value && editingBadge.status === 'IN_PROGRESS'
                                ? 'COMPLETED'
                                : editingBadge.status,
                          })
                        }
                        className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2.5 py-1.5 text-xs"
                      />
                    </label>
                    <label className="space-y-1 text-[11px] font-bold">
                      <span className="text-[var(--ink-secondary)]">COH Awarded Date</span>
                      <input
                        type="date"
                        value={editingBadge.awardedDateIso}
                        onChange={(e) =>
                          setEditingBadge({
                            ...editingBadge,
                            awardedDateIso: e.target.value,
                            status: e.target.value ? 'AWARDED' : editingBadge.status,
                          })
                        }
                        className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2.5 py-1.5 text-xs"
                      />
                    </label>
                    <label className="space-y-1 text-[11px] font-bold">
                      <span className="text-[var(--ink-secondary)]">Merit Badge Counselor</span>
                      <input
                        type="text"
                        value={editingBadge.counselorName}
                        onChange={(e) => setEditingBadge({ ...editingBadge, counselorName: e.target.value })}
                        placeholder="Counselor Name"
                        className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2.5 py-1.5 text-xs"
                      />
                    </label>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <input
                      type="text"
                      value={editingBadge.notes}
                      onChange={(e) => setEditingBadge({ ...editingBadge, notes: e.target.value })}
                      placeholder="Open partial reqs or notes..."
                      className="flex-1 min-w-[160px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const next = profile.meritBadges.map((m) =>
                          m.id === editingBadge.id ? editingBadge : m
                        )
                        await saveProfile({ ...profile, meritBadges: next })
                        setEditingBadge(null)
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-blue-700 text-white text-xs font-extrabold"
                    >
                      Save Badge &amp; Date
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await saveProfile({
                          ...profile,
                          meritBadges: profile.meritBadges.filter((m) => m.id !== editingBadge.id),
                        })
                        setEditingBadge(null)
                      }}
                      className="px-3 py-1.5 rounded-xl text-red-600 text-xs font-bold"
                    >
                      Remove
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingBadge(null)}
                      className="px-2.5 py-1.5 rounded-xl text-[var(--ink-secondary)] text-xs font-bold"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
                )
              })()}

              {badgeView === 'mine' ? (
                profile.meritBadges.length === 0 ? (
                  <div className="rounded-2xl bg-[var(--surface-muted)] p-4 text-xs text-[var(--ink-secondary)]">
                    No Merit Badges recorded for {profile.displayName} yet — click <strong>Eagle-Required (18)</strong> or{' '}
                    <strong>All {ALL_BSA_MERIT_BADGES.length} BSA Badges</strong> above to check off completed &amp; partial badges in 1 click!
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {profile.meritBadges
                      .filter((m) => !badgeQuery || m.badgeName.toLowerCase().includes(badgeQuery.toLowerCase()))
                      .map((m) => {
                        const hasBlueCard = Boolean(blueCardPhotosMap[youthBlueCardPhotoKey(scoutKey, m.badgeId)])
                        return (
                        <div
                          key={m.id}
                          onClick={() => setEditingBadge(m)}
                          className="rounded-2xl bg-[var(--surface-muted)] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs cursor-pointer hover:ring-1 hover:ring-blue-600/50"
                        >
                          <div>
                            <div className="font-extrabold flex items-center gap-1.5 flex-wrap">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] ${
                                  m.isEagleRequired
                                    ? 'bg-blue-700 text-white'
                                    : 'bg-slate-200 dark:bg-slate-700 text-[var(--ink-primary)]'
                                }`}
                              >
                                {m.isEagleRequired ? 'Eagle' : 'Elec'}
                              </span>
                              {m.badgeName}
                              {hasBlueCard && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-700 text-white text-[10px] font-bold">
                                  <Camera className="w-2.5 h-2.5" /> Blue Card
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[var(--ink-secondary)]">
                              {m.status}
                              {m.completedDateIso ? ` · Earned ${m.completedDateIso}` : ' · Click to set completed date'}
                              {m.awardedDateIso ? ` · COH ${m.awardedDateIso}` : ''}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setEditingBadge(m)
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-700 text-white text-[10px] font-extrabold shrink-0"
                          >
                            <Edit3 className="w-3 h-3" />
                            {m.completedDateIso || 'Set Date'}
                          </button>
                        </div>
                        )
                      })}
                  </div>
                )
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 max-h-80 overflow-y-auto pr-1">
                  {ALL_BSA_MERIT_BADGES.filter((b) => (badgeView === 'eagle' ? b.isEagle : true))
                    .filter((b) => !badgeQuery || b.name.toLowerCase().includes(badgeQuery.toLowerCase()))
                    .map((cat) => {
                      const existing = profile.meritBadges.find((m) => m.badgeId === cat.id)
                      return (
                        <div
                          key={cat.id}
                          className="rounded-xl bg-[var(--surface-muted)] px-3 py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="truncate">
                            <div className="font-bold truncate">{cat.name}</div>
                            <div className="text-[10px] text-[var(--ink-secondary)]">
                              {cat.isEagle ? 'Eagle-Required' : 'Elective'}
                            </div>
                          </div>
                          {existing ? (
                            <button
                              type="button"
                              onClick={() => setEditingBadge(existing)}
                              className="px-2.5 py-1 rounded-full bg-emerald-700 text-white text-[10px] font-extrabold shrink-0"
                            >
                              {existing.completedDateIso
                                ? `✓ ${existing.completedDateIso} · Edit`
                                : `${existing.status === 'IN_PROGRESS' ? 'Partial' : 'Earned'} · Edit Date`}
                            </button>
                          ) : (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  saveProfile({
                                    ...profile,
                                    meritBadges: [
                                      ...profile.meritBadges,
                                      {
                                        id: `ymb-${Date.now()}`,
                                        badgeId: cat.id,
                                        badgeName: cat.name,
                                        isEagleRequired: cat.isEagle,
                                        status: 'COMPLETED',
                                        completedDateIso: quickBadgeDate,
                                        awardedDateIso: '',
                                        counselorName: '',
                                        notes: '',
                                      },
                                    ],
                                  })
                                }
                                className="px-2.5 py-1 rounded-full bg-forest-800 text-white text-[10px] font-extrabold"
                              >
                                + Earned
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  saveProfile({
                                    ...profile,
                                    meritBadges: [
                                      ...profile.meritBadges,
                                      {
                                        id: `ymb-${Date.now()}`,
                                        badgeId: cat.id,
                                        badgeName: cat.name,
                                        isEagleRequired: cat.isEagle,
                                        status: 'IN_PROGRESS',
                                        completedDateIso: '',
                                        awardedDateIso: '',
                                        counselorName: '',
                                        notes: '',
                                      },
                                    ],
                                  })
                                }
                                className="px-2 py-1 rounded-full border border-[var(--border-subtle)] text-[10px] font-bold"
                              >
                                Partial
                              </button>
                            </div>
                          )}
                        </div>
                      )
                    })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: YOUTH LEADERSHIP POSITIONS OF RESPONSIBILITY */}
          {tab === 'positions' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                <select
                  value={porTitle}
                  onChange={(e) => setPorTitle(e.target.value)}
                  className="sm:col-span-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs font-bold"
                >
                  {QUALIFYING_POSITIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={porStart}
                  onChange={(e) => setPorStart(e.target.value)}
                  className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-2 text-xs"
                />
                <input
                  type="date"
                  value={porEnd}
                  onChange={(e) => setPorEnd(e.target.value)}
                  title="Leave blank if current position"
                  className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-2 text-xs"
                />
                <input
                  type="text"
                  value={porRank}
                  onChange={(e) => setPorRank(e.target.value)}
                  placeholder="Rank (Star/Life/Eagle)"
                  className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const rec: WebYouthPositionRecord = {
                      id: `por-${Date.now()}`,
                      positionTitle: porTitle,
                      unitName: profile.unitLabel,
                      patrolName: '',
                      startDateIso: porStart || today,
                      endDateIso: porEnd,
                      appliesToRank: porRank.trim(),
                      notes: porNotes.trim(),
                    }
                    await saveProfile({ ...profile, positions: [rec, ...profile.positions] })
                    setPorNotes('')
                  }}
                  className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
                >
                  <Plus className="w-3.5 h-3.5 text-gold-300" /> Add POR
                </button>
              </div>

              {profile.positions.length === 0 ? (
                <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 text-xs text-[var(--ink-secondary)]">
                  No past or active Youth Leadership Positions logged yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {profile.positions.map((p) => {
                    const days = Math.max(0, daysBetween(p.startDateIso, p.endDateIso || today) + 1)
                    const mos = (days / 30.4375).toFixed(1)
                    return (
                      <div
                        key={p.id}
                        className="rounded-2xl bg-[var(--surface-muted)] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <div className="font-extrabold">
                            {p.positionTitle}{' '}
                            {!p.endDateIso && (
                              <span className="ml-1.5 px-2 py-0.5 rounded-full bg-emerald-500 text-forest-950 text-[10px]">
                                ACTIVE
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-mono text-[var(--ink-secondary)]">
                            {p.startDateIso} &rarr; {p.endDateIso || 'Present'} · {days} days (~{mos} mo)
                            {p.appliesToRank ? ` · [${p.appliesToRank}]` : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            saveProfile({
                              ...profile,
                              positions: profile.positions.filter((x) => x.id !== p.id),
                            })
                          }
                          className="p-1.5 text-[var(--ink-secondary)] hover:text-red-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: CAMPING TRIPS LOG */}
          {tab === 'camping' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                <input
                  type="text"
                  value={campName}
                  onChange={(e) => setCampName(e.target.value)}
                  placeholder="Campout / Summer Camp Name"
                  className="sm:col-span-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={campLoc}
                  onChange={(e) => setCampLoc(e.target.value)}
                  placeholder="Location (HMSR...)"
                  className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
                />
                <input
                  type="date"
                  value={campStart}
                  onChange={(e) => setCampStart(e.target.value)}
                  className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-2 text-xs"
                />
                <input
                  type="number"
                  value={campTent}
                  onChange={(e) => setCampTent(e.target.value)}
                  placeholder="Tent Nts"
                  className="sm:col-span-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-2 text-xs font-mono"
                />
                <input
                  type="number"
                  value={campCabin}
                  onChange={(e) => setCampCabin(e.target.value)}
                  placeholder="Cabin"
                  className="sm:col-span-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-2 text-xs font-mono"
                />
                <label className="sm:col-span-1 flex items-center gap-1 text-[11px] font-bold">
                  <input
                    type="checkbox"
                    checked={campSummer}
                    onChange={(e) => setCampSummer(e.target.checked)}
                  />
                  Summer
                </label>
                <button
                  type="button"
                  onClick={async () => {
                    if (!campName.trim()) return
                    const rec: WebYouthCampingRecord = {
                      id: `camp-${Date.now()}`,
                      tripName: campName.trim(),
                      location: campLoc.trim(),
                      startDateIso: campStart || today,
                      endDateIso: '',
                      tentNights: Math.max(0, Number(campTent) || 0),
                      cabinNights: Math.max(0, Number(campCabin) || 0),
                      isLongTermSummerCamp: campSummer,
                      notes: '',
                    }
                    await saveProfile({ ...profile, campingTrips: [rec, ...profile.campingTrips] })
                    setCampName('')
                    setCampLoc('')
                    setCampSummer(false)
                  }}
                  className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
                >
                  <Tent className="w-3.5 h-3.5 text-gold-300" /> Log Trip
                </button>
              </div>

              {profile.campingTrips.map((c) => (
                <div
                  key={c.id}
                  className="rounded-2xl bg-[var(--surface-muted)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-extrabold">
                      🏕️ {c.tripName}{' '}
                      {c.isLongTermSummerCamp && (
                        <span className="ml-1 px-2 py-0.5 rounded-full bg-gold-500 text-forest-950 text-[10px]">
                          Long-Term Camp
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[var(--ink-secondary)]">
                      {c.startDateIso} · <strong>{c.tentNights}</strong> tent / <strong>{c.cabinNights}</strong> cabin nights
                      {c.location ? ` · ${c.location}` : ''}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        saveProfile({
                          ...profile,
                          campingTrips: profile.campingTrips.map((x) =>
                            x.id === c.id ? { ...x, tentNights: Math.max(0, (x.tentNights || 0) - 1) } : x
                          ),
                        })
                      }
                      className="px-2 py-0.5 rounded-lg bg-red-500/12 text-red-700 dark:text-red-300 text-[11px] font-mono font-bold"
                    >
                      -1 Tent
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        saveProfile({
                          ...profile,
                          campingTrips: profile.campingTrips.map((x) =>
                            x.id === c.id ? { ...x, tentNights: (x.tentNights || 0) + 1 } : x
                          ),
                        })
                      }
                      className="px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 text-[11px] font-mono font-bold"
                    >
                      +1 Tent
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        saveProfile({
                          ...profile,
                          campingTrips: profile.campingTrips.map((x) =>
                            x.id === c.id ? { ...x, cabinNights: Math.max(0, (x.cabinNights || 0) - 1) } : x
                          ),
                        })
                      }
                      className="px-2 py-0.5 rounded-lg bg-[var(--surface-card)] border border-[var(--border-subtle)] text-[11px] font-mono font-bold"
                    >
                      -1 Cabin
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        saveProfile({
                          ...profile,
                          campingTrips: profile.campingTrips.map((x) =>
                            x.id === c.id ? { ...x, cabinNights: (x.cabinNights || 0) + 1 } : x
                          ),
                        })
                      }
                      className="px-2 py-0.5 rounded-lg bg-[var(--surface-card)] border border-[var(--border-subtle)] text-[11px] font-mono font-bold"
                    >
                      +1 Cabin
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        saveProfile({
                          ...profile,
                          campingTrips: profile.campingTrips.map((x) =>
                            x.id === c.id ? { ...x, isLongTermSummerCamp: !x.isLongTermSummerCamp } : x
                          ),
                        })
                      }
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold ${
                        c.isLongTermSummerCamp
                          ? 'bg-gold-500 text-forest-950'
                          : 'bg-[var(--surface-card)] border border-[var(--border-subtle)] text-[var(--ink-secondary)]'
                      }`}
                    >
                      Summer Camp
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        saveProfile({
                          ...profile,
                          campingTrips: profile.campingTrips.filter((x) => x.id !== c.id),
                        })
                      }
                      className="p-1.5 text-[var(--ink-secondary)] hover:text-red-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB 5: HIKING & SERVICE LOGS */}
          {tab === 'hikes_service' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-2">
                  <div className="text-xs font-extrabold flex items-center gap-1.5">
                    <Footprints className="w-3.5 h-3.5" /> Add Hike ({audit.hikingMiles} mi total)
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={hikeTrail}
                      onChange={(e) => setHikeTrail(e.target.value)}
                      placeholder="Trail Name"
                      className="col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      step="0.1"
                      value={hikeMiles}
                      onChange={(e) => setHikeMiles(e.target.value)}
                      placeholder="Miles"
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs font-mono"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="date"
                      value={hikeDate}
                      onChange={(e) => setHikeDate(e.target.value)}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const mi = Number(hikeMiles) || 0
                        if (!hikeTrail.trim() || mi <= 0) return
                        await saveProfile({
                          ...profile,
                          hikes: [
                            {
                              id: `hike-${Date.now()}`,
                              trailName: hikeTrail.trim(),
                              location: '',
                              dateIso: hikeDate || today,
                              miles: mi,
                              elevationGainFeet: 0,
                              notes: '',
                            },
                            ...profile.hikes,
                          ],
                        })
                        setHikeTrail('')
                        setHikeMiles('')
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
                    >
                      + Save Hike
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-2">
                  <div className="text-xs font-extrabold">
                    Add Service / Conservation ({audit.serviceHours}h · {audit.conservationHours}h conserv.)
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={svcTitle}
                      onChange={(e) => setSvcTitle(e.target.value)}
                      placeholder="Project Name"
                      className="col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      step="0.5"
                      value={svcHours}
                      onChange={(e) => setSvcHours(e.target.value)}
                      placeholder="Hours"
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs font-mono"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 text-xs">
                    <input
                      type="date"
                      value={svcDate}
                      onChange={(e) => setSvcDate(e.target.value)}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
                    />
                    <label className="flex items-center gap-1 font-bold">
                      <input type="checkbox" checked={svcConserv} onChange={(e) => setSvcConserv(e.target.checked)} />
                      Conservation
                    </label>
                    <label className="flex items-center gap-1 font-bold">
                      <input type="checkbox" checked={svcEagle} onChange={(e) => setSvcEagle(e.target.checked)} />
                      Eagle Proj
                    </label>
                    <button
                      type="button"
                      onClick={async () => {
                        const hrs = Number(svcHours) || 0
                        if (!svcTitle.trim() || hrs <= 0) return
                        await saveProfile({
                          ...profile,
                          serviceProjects: [
                            {
                              id: `svc-${Date.now()}`,
                              projectTitle: svcTitle.trim(),
                              organization: '',
                              dateIso: svcDate || today,
                              hours: hrs,
                              isConservation: svcConserv,
                              isEagleProject: svcEagle,
                              notes: '',
                            },
                            ...profile.serviceProjects,
                          ],
                        })
                        setSvcTitle('')
                        setSvcHours('')
                        setSvcConserv(false)
                        setSvcEagle(false)
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-gold-500 text-forest-950 font-extrabold"
                    >
                      + Save Service
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                {profile.hikes.map((h) => (
                  <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--surface-muted)] px-3 py-2 text-xs">
                    <span>🥾 <strong>{h.trailName}</strong> — {h.miles} mi ({h.dateIso})</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          saveProfile({
                            ...profile,
                            hikes: profile.hikes.map((x) =>
                              x.id === h.id ? { ...x, miles: Math.max(0, Math.round(((x.miles || 0) - 1) * 10) / 10) } : x
                            ),
                          })
                        }
                        className="px-2 py-0.5 rounded-lg bg-red-500/12 text-red-700 dark:text-red-300 text-[11px] font-mono font-bold"
                      >
                        -1m
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          saveProfile({
                            ...profile,
                            hikes: profile.hikes.map((x) =>
                              x.id === h.id ? { ...x, miles: Math.round(((x.miles || 0) + 1) * 10) / 10 } : x
                            ),
                          })
                        }
                        className="px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 text-[11px] font-mono font-bold"
                      >
                        +1m
                      </button>
                      <button type="button" onClick={() => saveProfile({ ...profile, hikes: profile.hikes.filter((x) => x.id !== h.id) })} className="p-1">
                        <Trash2 className="w-3.5 h-3.5 text-[var(--ink-secondary)] hover:text-red-500" />
                      </button>
                    </div>
                  </div>
                ))}
                {profile.serviceProjects.map((s) => (
                  <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--surface-muted)] px-3 py-2 text-xs">
                    <span>
                      🤝 <strong>{s.projectTitle}</strong> — {s.hours}h ({s.dateIso})
                      {s.isConservation ? ' · [Conservation]' : ''}
                      {s.isEagleProject ? ' · [Eagle Project]' : ''}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          saveProfile({
                            ...profile,
                            serviceProjects: profile.serviceProjects.map((x) =>
                              x.id === s.id ? { ...x, hours: Math.max(0, Math.round(((x.hours || 0) - 0.5) * 10) / 10) } : x
                            ),
                          })
                        }
                        className="px-2 py-0.5 rounded-lg bg-red-500/12 text-red-700 dark:text-red-300 text-[11px] font-mono font-bold"
                      >
                        -0.5h
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          saveProfile({
                            ...profile,
                            serviceProjects: profile.serviceProjects.map((x) =>
                              x.id === s.id ? { ...x, hours: Math.round(((x.hours || 0) + 0.5) * 10) / 10 } : x
                            ),
                          })
                        }
                        className="px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 text-[11px] font-mono font-bold"
                      >
                        +0.5h
                      </button>
                      <button type="button" onClick={() => saveProfile({ ...profile, serviceProjects: profile.serviceProjects.filter((x) => x.id !== s.id) })} className="p-1">
                        <Trash2 className="w-3.5 h-3.5 text-[var(--ink-secondary)] hover:text-red-500" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 6: AWARDS, TOTIN'/FIREM'N, OA, SWIM & BSA MEMBER ID */}
          {tab === 'awards_profile' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                <input
                  type="text"
                  defaultValue={profile.bsaMemberId}
                  onBlur={(e) => saveProfile({ ...profile, bsaMemberId: e.target.value.trim() })}
                  placeholder="BSA Member ID"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs font-mono"
                />
                <input
                  type="text"
                  defaultValue={profile.unitLabel}
                  onBlur={(e) => saveProfile({ ...profile, unitLabel: e.target.value.trim() })}
                  placeholder="Unit (e.g. Troop 595)"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  defaultValue={profile.patrolName}
                  onBlur={(e) => saveProfile({ ...profile, patrolName: e.target.value.trim() })}
                  placeholder="Patrol Name"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  defaultValue={profile.swimClassification}
                  onBlur={(e) => saveProfile({ ...profile, swimClassification: e.target.value.trim() })}
                  placeholder="Swim (Swimmer/Beginner)"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  defaultValue={profile.oaStatus}
                  onBlur={(e) => saveProfile({ ...profile, oaStatus: e.target.value.trim() })}
                  placeholder="OA (Ordeal/Brotherhood)"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  defaultValue={profile.oaLodgeName}
                  onBlur={(e) => saveProfile({ ...profile, oaLodgeName: e.target.value.trim() })}
                  placeholder="OA Lodge (Kittatinny #5)"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {AWARD_PRESETS.map(([awName, awCat]) => {
                  const hasIt = profile.awards.some((a) => a.awardName.toLowerCase() === awName.toLowerCase())
                  return (
                    <button
                      key={awName}
                      type="button"
                      onClick={() => {
                        const next = hasIt
                          ? profile.awards.filter((a) => a.awardName.toLowerCase() !== awName.toLowerCase())
                          : [
                              {
                                id: `aw-${Date.now()}`,
                                awardName: awName,
                                category: awCat,
                                earnedDateIso: customAwDate || today,
                                awardedDateIso: '',
                                notes: '',
                              },
                              ...profile.awards,
                            ]
                        void saveProfile({ ...profile, awards: next })
                      }}
                      className={`px-3 py-1 rounded-full text-xs font-bold ${
                        hasIt
                          ? 'bg-emerald-500 text-forest-950'
                          : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
                      }`}
                    >
                      {hasIt ? `✓ ${awName}` : `+ ${awName}`}
                    </button>
                  )
                })}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={customAwName}
                  onChange={(e) => setCustomAwName(e.target.value)}
                  placeholder="Custom Award / Patch / NOVA / Religious Emblem..."
                  className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
                />
                <input
                  type="date"
                  value={customAwDate}
                  onChange={(e) => setCustomAwDate(e.target.value)}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!customAwName.trim()) return
                    await saveProfile({
                      ...profile,
                      awards: [
                        {
                          id: `aw-${Date.now()}`,
                          awardName: customAwName.trim(),
                          category: 'Award',
                          earnedDateIso: customAwDate || today,
                          awardedDateIso: '',
                          notes: '',
                        },
                        ...profile.awards,
                      ],
                    })
                    setCustomAwName('')
                  }}
                  className="px-3.5 py-2 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
                >
                  + Add Award
                </button>
              </div>
            </div>
          )}

          {/* TAB 7: SCOUTBOOK PLUS CSV / REPORT IMPORTER & PDF EXPORTER */}
          {tab === 'import_export' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={printIndividualHistoryPdf}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-extrabold"
                >
                  <Printer className="w-4 h-4 text-gold-300" />
                  Print / Save Individual History PDF
                </button>

                <button
                  type="button"
                  onClick={downloadScoutbookCsv}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl border border-[var(--border-subtle)] text-xs font-bold"
                >
                  <Download className="w-4 h-4" />
                  Download Scoutbook Plus CSV
                </button>

                <label className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-gold-500 text-forest-950 text-xs font-extrabold cursor-pointer">
                  <Upload className="w-4 h-4" />
                  Import .CSV / .TXT File
                  <input
                    type="file"
                    accept=".csv,.txt"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0]
                      if (!file) return
                      const raw = await file.text()
                      const { merged, count } = importFromScoutbookTextOrCsv(profile, raw)
                      await saveProfile(merged)
                      setImportStatus(`Imported ${count} Scoutbook Plus record(s) into ${profile.displayName}!`)
                    }}
                  />
                </label>
              </div>

              <textarea
                rows={3}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder="Or paste lines from Scoutbook Plus / Individual History Report: Star - 2025-11-12 | First Aid - 07/18/2025 | Patrol Leader 2025-09-01 to 2026-03-01 | Campout: HMSR - 6 nights - 2025-07-13"
                className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-2.5 text-xs"
              />

              {importText.trim() && (
                <button
                  type="button"
                  onClick={async () => {
                    const { merged, count } = importFromScoutbookTextOrCsv(profile, importText)
                    await saveProfile(merged)
                    setImportText('')
                    setImportStatus(`Imported ${count} Scoutbook Plus record(s) into ${profile.displayName}!`)
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
                >
                  <Check className="w-4 h-4 text-gold-300" />
                  Import Pasted Records into {profile.displayName}
                </button>
              )}

              {importStatus && (
                <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  <Award className="w-3.5 h-3.5 inline mr-1" />
                  {importStatus}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
