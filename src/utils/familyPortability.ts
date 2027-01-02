import type { BootstrapData, Clinic, TabId } from '../types'

export type FamilyProfileId = 'you' | 'alyssa' | 'aubree' | 'chase' | 'donna'

export interface FamilyProfileSpec {
  id: FamilyProfileId
  shortLabel: string
  badgeTitle: string
  subtitle: string
  isVaultOwner: boolean
  allowedTabs: TabId[]
  defaultLane: 'all' | 'alyssa' | 'aubree' | 'chase' | 'donna'
}

export const FAMILY_PROFILES: FamilyProfileSpec[] = [
  {
    id: 'you',
    shortLabel: 'You',
    badgeTitle: 'Full Command (Admin)',
    subtitle: 'Travel CCMA · Frontier District · Full Private Vault & Family Hub',
    isVaultOwner: true,
    allowedTabs: [
      'rhythm',
      'work',
      'driving',
      'scouting',
      'family',
      'playstation',
      'journal',
      'calendar',
      'clock',
      'commute',
      'downtime',
    ],
    defaultLane: 'all',
  },
  {
    id: 'alyssa',
    shortLabel: 'Alyssa',
    badgeTitle: 'Alyssa · Co-Captain Mode',
    subtitle: "Shared Family Plans · Kids' Scouting · 2016 Kia Soul Driving & Sports",
    isVaultOwner: false,
    allowedTabs: ['family', 'scouting', 'driving', 'calendar', 'commute'],
    defaultLane: 'alyssa',
  },
  {
    id: 'aubree',
    shortLabel: 'Aubree',
    badgeTitle: 'Aubree · Star Scout, Softball & Band',
    subtitle: 'Star-to-Life/Eagle Scouting · Softball · Marching Band & Checklist',
    isVaultOwner: false,
    allowedTabs: ['scouting', 'family', 'calendar'],
    defaultLane: 'aubree',
  },
  {
    id: 'chase',
    shortLabel: 'Chase',
    badgeTitle: 'Chase · Scout Rank, Baseball & Football',
    subtitle: 'Trail-to-First-Class Scouting · Baseball Pitch Counter & BICYFL Football',
    isVaultOwner: false,
    allowedTabs: ['scouting', 'family', 'calendar'],
    defaultLane: 'chase',
  },
  {
    id: 'donna',
    shortLabel: 'Mom',
    badgeTitle: 'Mom (Donna) · Simple Support View',
    subtitle: 'Big-Button Grocery & Errand Requests · Upcoming Visits & Family Contacts',
    isVaultOwner: false,
    allowedTabs: ['family'],
    defaultLane: 'donna',
  },
]

export function isScheduledToWorkOnDateWeb(
  dateIso: string,
  shifts: { date: string }[],
  timeEntries: { date: string; clock_out_time?: string; clock_out_epoch_ms?: number }[]
): boolean {
  const clean = (dateIso || '').trim()
  if (!clean) return false
  if (shifts.some((s) => s.date === clean)) return true
  if (
    timeEntries.some(
      (e) =>
        (!e.clock_out_time && (!e.clock_out_epoch_ms || e.clock_out_epoch_ms <= 0)) ||
        e.date === clean
    )
  ) {
    return true
  }
  return false
}

export function resolveFamilyProfile(raw?: string | null): FamilyProfileSpec {
  const clean = (raw || '').trim().toLowerCase()
  return FAMILY_PROFILES.find((p) => p.id === clean) || FAMILY_PROFILES[0]
}

// ============================================================================
// YOUTH SCOUTING AMERICA ADVANCEMENT CHECKLISTS (AUBREE & CHASE)
// ============================================================================

export interface YouthAdvancementMilestone {
  id: string
  rankTag: string
  title: string
  detail: string
}

export const AUBREE_STAR_TO_EAGLE_MILESTONES: YouthAdvancementMilestone[] = [
  {
    id: 'aubree-life-1',
    rankTag: 'Life Req 1',
    title: 'Active in Troop for 6 Months as a Star Scout',
    detail: 'Participate consistently in troop meetings, campouts, and service events.',
  },
  {
    id: 'aubree-life-2',
    rankTag: 'Life Req 2',
    title: 'Demonstrate Scout Spirit (Scout Oath & Scout Law)',
    detail: 'Live the Scout Oath and Law daily at home, school, marching band, softball, and troop.',
  },
  {
    id: 'aubree-life-3',
    rankTag: 'Life Req 3',
    title: 'Earn 5 More Merit Badges (11 Total, incl. 7 Eagle-Required)',
    detail: 'At least 3 of the 5 additional badges for Life must be from the Eagle-required list.',
  },
  {
    id: 'aubree-life-4',
    rankTag: 'Life Req 4',
    title: '6 Hours Approved Service (incl. 3+ Hours Conservation)',
    detail: 'Scoutmaster-approved service projects, with at least 3 hours conservation-related.',
  },
  {
    id: 'aubree-life-5',
    rankTag: 'Life Req 5',
    title: 'Serve 4 Months in a Troop Position of Responsibility',
    detail: 'SPL, ASPL, Patrol Leader, Troop Guide, Scribe, Quartermaster, or approved role.',
  },
  {
    id: 'aubree-life-6',
    rankTag: 'Life Req 6',
    title: 'Use Teaching EDGE to Teach a Younger Scout',
    detail: 'Explain, Demonstrate, Guide, and Enable a Tenderfoot/Second/First Class skill.',
  },
  {
    id: 'aubree-life-7',
    rankTag: 'Life Req 7–8',
    title: 'Complete Scoutmaster Conference & Life Board of Review',
    detail: 'Schedule conference and troop committee Board of Review for Life Rank.',
  },
  {
    id: 'aubree-eagle-1',
    rankTag: 'Eagle Prep',
    title: 'Map Remaining Eagle-Required Merit Badges (14 Eagle / 21 Total)',
    detail: 'Track multi-month badges early (Personal Fitness, Family Life, Personal Management).',
  },
  {
    id: 'aubree-eagle-2',
    rankTag: 'Eagle Project',
    title: 'Brainstorm Eagle Scout Service Project Beneficiary & Proposal',
    detail: 'Download current Scouting America Eagle Scout Service Project Workbook after Life BOR.',
  },
]

export const CHASE_TRAIL_TO_FIRST_CLASS_MILESTONES: YouthAdvancementMilestone[] = [
  {
    id: 'chase-scout-1',
    rankTag: 'Scout',
    title: 'Scout Oath, Scout Law, Motto, Slogan & Outdoor Code',
    detail: 'Repeat from memory and explain their meaning in your own words.',
  },
  {
    id: 'chase-scout-2',
    rankTag: 'Safety',
    title: 'Personal Safety Awareness & Youth Protection Exercises',
    detail: 'Complete the pamphlet exercises with a parent/guardian.',
  },
  {
    id: 'chase-scout-3',
    rankTag: 'Knots & Woods',
    title: 'Square Knot, Two Half-Hitches, Taut-Line Hitch & Pocketknife Safety',
    detail: "Whip and fuse rope ends and earn Totin' Chip / pocketknife safety pledge.",
  },
  {
    id: 'chase-tf-1',
    rankTag: 'Tenderfoot',
    title: 'Patrol Campout: Pitch Tent & Help Cook a Camp Meal',
    detail: 'Sleep in a tent you helped pitch on a troop/patrol campout and assist with cooking.',
  },
  {
    id: 'chase-tf-2',
    rankTag: 'Tenderfoot',
    title: '30-Day Physical Fitness Benchmark & Improvement Check',
    detail: 'Record baseline push-ups, curl-ups, sit-and-reach, and 1-mile walk/run, then improve after 30 days.',
  },
  {
    id: 'chase-tf-3',
    rankTag: 'First Aid',
    title: 'Personal First-Aid Kit & Common Camp First Aid',
    detail: 'Assemble personal hiking first-aid kit and demonstrate care for cuts, blisters, burns & bites.',
  },
  {
    id: 'chase-2c-1',
    rankTag: 'Second Class',
    title: "Compass & Map 5-Mile Hike + Firem'n Chit Campfire",
    detail: 'Use compass and map together on a 5-mile hike and safely prepare/light a cooking fire.',
  },
  {
    id: 'chase-2c-2',
    rankTag: 'Aquatics',
    title: 'Safe Swim Defense & Beginner/Swimmer Water Check',
    detail: 'Demonstrate water rescue reaching/throwing methods and complete swim check.',
  },
  {
    id: 'chase-1c-1',
    rankTag: 'First Class',
    title: 'Patrol Menu Planning, Lashings & Scoutmaster Conference / BOR',
    detail: 'Lead patrol camp meal menu/gear list, demonstrate lashings, and complete rank conference.',
  },
]

export function parseDoneMilestoneIds(pipeStr?: string): Set<string> {
  return new Set(
    (pipeStr || '')
      .split('||')
      .map((s) => s.trim())
      .filter(Boolean)
  )
}

export function toggleDoneMilestoneId(pipeStr: string | undefined, id: string): string {
  const next = parseDoneMilestoneIds(pipeStr)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  return Array.from(next).join('||')
}

// ============================================================================
// SHARED HOUSEHOLD & EMERGENCY "FRIDGE DOOR" BINDER
// ============================================================================

export interface HouseholdBinderCardItem {
  id: string
  category: string
  title: string
  detail: string
}

export const DEFAULT_HOUSEHOLD_BINDER_CARDS: HouseholdBinderCardItem[] = [
  {
    id: 'binder-kia-specs',
    category: 'Garage',
    title: '2023 & 2016 Kia Soul Quick Specs',
    detail:
      "2023 Kia Soul: 0W-20 Full Synthetic · 33 PSI F/R · 5,000 mi oil interval.\nAlyssa's 2016 Kia Soul: 5W-20 · 33 PSI F/R · 5,000 mi oil interval.",
  },
  {
    id: 'binder-birdsboro-home',
    category: 'Home (19508)',
    title: 'Birdsboro House & Weekly Home Rhythm',
    detail:
      'Wed: Frontier Roundtable · Thu: Scouts Night · Fri: Rest Day · Sun: Family Day.\nAdd trash/recycling day, HVAC filter size, or guest Wi-Fi here.',
  },
  {
    id: 'binder-youth-contacts',
    category: 'Kids & Troop',
    title: 'Troop, Band, Softball, Baseball & BICYFL Contacts',
    detail:
      'Store Scoutmaster / Band Director / BICYFL & Diamond coach contacts and field locations here so both parents have them offline.',
  },
  {
    id: 'binder-donna-family',
    category: 'Family Support',
    title: 'Mom (Donna) Errands, Pharmacy & Emergency Notes',
    detail: 'Preferred grocery/pharmacy notes, emergency contacts, and family sizes/gift reminders.',
  },
]

export function parseHouseholdBinderCards(jsonStr?: string): HouseholdBinderCardItem[] {
  if (!jsonStr) return DEFAULT_HOUSEHOLD_BINDER_CARDS
  try {
    const parsed = JSON.parse(jsonStr)
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.filter((c) => c && c.id && c.title)
    }
  } catch {
    // ignore malformed json
  }
  return DEFAULT_HOUSEHOLD_BINDER_CARDS
}

export function serializeHouseholdBinderCards(cards: HouseholdBinderCardItem[]): string {
  return JSON.stringify(cards)
}

// ============================================================================
// 1-TAP "HEADING HOME TO BIRDSBORO (19508) ETA" BUILDER
// ============================================================================

export function buildHeadingHomeEta(clinic?: Clinic, nowDate: Date = new Date()) {
  const clinicName = clinic?.name || 'the clinic'
  const driveMinutes = Math.max(5, clinic?.est_drive_minutes || 25)
  const etaDate = new Date(nowDate.getTime() + driveMinutes * 60_000)
  const etaLabel12h = etaDate.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  const smsBody = `Hey! Just wrapped up at Dermatology Partners ${clinicName} — heading home to Birdsboro now. ETA ~${etaLabel12h} (~${driveMinutes}m drive).`
  return { clinicName, driveMinutes, etaLabel12h, smsBody }
}

// ============================================================================
// FAMILY-SAFE SHARED BOARD EXPORT & PORTABLE .GEISTBACKUP DOWNLOADER
// ============================================================================

export const FAMILY_ALLOWED_SETTING_KEYS = new Set([
  'aubreeAdvancementDonePipe',
  'chaseAdvancementDonePipe',
  'householdBinderJson',
  'v62HouseholdEmergencyShutoffJson',
  'v63FamilyFridgePinboardJson',
  'v64KidsMbcDirectoryJson',
  'v64SchoolClosureStripJson',
  'v65WeatherTierCampoutPackingJson',
  'v65DualKiaPartsGloveboxJson',
  'v65DonnaErrandBundlerJson',
  'v66KittatinnyLodge5TrackerJson',
  'v66EagleBorMockDeckJson',
  'v66FamilyGiftVaultJson',
  'v70CoCaptainLiveArrivalJson',
  'v70SharedWeekendGameplanJson',
  'v74FamilyCarpoolMatrixJson',
  'v74SharedPantryParJson',
  'v74KidsPamphletProgressJson',
  'v74KidsRoutineStreaksJson',
  'v74KiaWiperCabinBulbJson',
  'v74Home19508SeasonalLogJson',
  'v74KittatinnyPatchVaultJson',
  'v80RoleDashboardFocusJson',
  'v80EagleTimelinePosterNotesJson',
  'v84FamilyRecipeBoxJson',
  'v84AisleGrocerySorterJson',
  'v84KidsCoolerPackingGridJson',
  'v84FamilyTakeoutOrdersJson',
  'v84GrubmasterCostSplitterJson',
  'v84CohPotluckSignupJson',
  'v91HomeBannerMode',
  'v91HomeCustomPhotoDataUri',
  'v91YouthRankPhotosJson',
  'v91VehiclePhotosJson',
  'v92BlueCardPhotosJson',
  'v92SharedListPhotosJson',
  'v92Ps5PhotoModeGalleryJson',
  'dannyLastContact',
  'dannyCadenceDays',
  'dannyNotes',
])

export function exportFamilySharedSyncObject(data: BootstrapData) {
  const safeSettings: Record<string, string> = {}
  for (const key of FAMILY_ALLOWED_SETTING_KEYS) {
    if (data.settings[key] !== undefined) {
      safeSettings[key] = data.settings[key]
    }
  }

  return {
    schemaVersion: 1,
    syncScope: 'family_shared',
    exportedAt: new Date().toISOString(),
    settings: safeSettings,
    familyItems: data.familyItems,
    vehicles: data.vehicles,
    serviceLogs: data.serviceLogs,
    // Sanitized clinic town schedule (date + clinic_id + start/end + leave_by only, no private notes)
    shifts: data.shifts.map((s) => ({
      ...s,
      notes: '',
    })),
  }
}

export function downloadJsonBackupFile(filename: string, payloadObj: unknown) {
  const json = JSON.stringify(payloadObj, null, 2)
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 5000)
}

// ============================================================================
// PURE ZERO-DEPENDENCY OFFLINE QR CODE ENCODER (ISO/IEC 18004 Version 5-L)
// 37x37 modules, 108 data codewords + 26 RS EC codewords (up to 106 UTF-8 bytes)
// ============================================================================

export function encodeQrMatrix(content: string): boolean[][] {
  const SIZE = 37
  const DATA_CODEWORDS = 108
  const EC_CODEWORDS = 26
  const FORMAT_L_MASK_0 = 0x77c4

  const raw = new TextEncoder().encode(content)
  const payload = raw.length <= 106 ? raw : raw.slice(0, 106)

  const bits: number[] = []
  const pushBits = (val: number, count: number) => {
    for (let i = count - 1; i >= 0; i--) bits.push((val >>> i) & 1)
  }

  pushBits(0b0100, 4)
  pushBits(payload.length, 8)
  for (const b of payload) pushBits(b & 0xff, 8)
  const remBits = DATA_CODEWORDS * 8 - bits.length
  pushBits(0, Math.min(4, remBits))
  while (bits.length % 8 !== 0) bits.push(0)

  const dataBytes = new Array<number>(DATA_CODEWORDS).fill(0)
  for (let i = 0; i < bits.length / 8; i++) {
    let v = 0
    for (let b = 0; b < 8; b++) v = (v << 1) | bits[i * 8 + b]
    dataBytes[i] = v
  }
  let padToggle = true
  for (let i = bits.length / 8; i < DATA_CODEWORDS; i++) {
    dataBytes[i] = padToggle ? 0xec : 0x11
    padToggle = !padToggle
  }

  const ecBytes = reedSolomonRemainder(dataBytes, EC_CODEWORDS)
  const allBits: number[] = []
  for (const cw of dataBytes) for (let i = 7; i >= 0; i--) allBits.push((cw >>> i) & 1)
  for (const cw of ecBytes) for (let i = 7; i >= 0; i--) allBits.push((cw >>> i) & 1)
  for (let i = 0; i < 7; i++) allBits.push(0)

  const modules: boolean[][] = Array.from({ length: SIZE }, () => new Array<boolean>(SIZE).fill(false))
  const isFunc: boolean[][] = Array.from({ length: SIZE }, () => new Array<boolean>(SIZE).fill(false))

  const setFunc = (r: number, c: number, dark: boolean) => {
    if (r >= 0 && r < SIZE && c >= 0 && c < SIZE) {
      modules[r][c] = dark
      isFunc[r][c] = true
    }
  }

  const placeFinder = (topR: number, leftC: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = topR + dr
        const c = leftC + dc
        if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) continue
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6 && (dr === 0 || dr === 6 || dc === 0 || dc === 6)
        const inCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4
        setFunc(r, c, inOuter || inCenter)
      }
    }
  }

  placeFinder(0, 0)
  placeFinder(0, SIZE - 7)
  placeFinder(SIZE - 7, 0)

  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      setFunc(30 + dr, 30 + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1)
    }
  }

  for (let i = 8; i < SIZE - 8; i++) {
    if (!isFunc[6][i]) setFunc(6, i, i % 2 === 0)
    if (!isFunc[i][6]) setFunc(i, 6, i % 2 === 0)
  }

  setFunc(29, 8, true)
  for (let i = 0; i <= 8; i++) {
    if (!isFunc[8][i]) setFunc(8, i, false)
    if (!isFunc[i][8]) setFunc(i, 8, false)
  }
  for (let i = 0; i <= 7; i++) if (!isFunc[8][SIZE - 1 - i]) setFunc(8, SIZE - 1 - i, false)
  for (let i = 0; i <= 6; i++) if (!isFunc[SIZE - 1 - i][8]) setFunc(SIZE - 1 - i, 8, false)

  let bitIdx = 0
  let upward = true
  let rightCol = SIZE - 1
  while (rightCol >= 1) {
    if (rightCol === 6) rightCol -= 1
    for (let step = 0; step < SIZE; step++) {
      const r = upward ? SIZE - 1 - step : step
      for (let offset = 0; offset <= 1; offset++) {
        const c = rightCol - offset
        if (!isFunc[r][c]) {
          const rawDark = bitIdx < allBits.length && allBits[bitIdx] === 1
          bitIdx++
          modules[r][c] = (r + c) % 2 === 0 ? !rawDark : rawDark
        }
      }
    }
    upward = !upward
    rightCol -= 2
  }

  const fmtBit = (pos: number) => ((FORMAT_L_MASK_0 >>> pos) & 1) === 1
  const topLeftCoords: [number, number][] = [
    [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8], [7, 8], [8, 8],
    [8, 7], [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  ]
  for (let bit = 0; bit <= 14; bit++) {
    const [r, c] = topLeftCoords[bit]
    modules[r][c] = fmtBit(bit)
  }
  for (let bit = 0; bit <= 7; bit++) modules[8][SIZE - 1 - bit] = fmtBit(bit)
  for (let bit = 8; bit <= 14; bit++) modules[SIZE - 15 + bit][8] = fmtBit(bit)

  return modules
}

function reedSolomonRemainder(data: number[], degree: number): number[] {
  const exp = new Array<number>(512).fill(0)
  const log = new Array<number>(256).fill(0)
  let x = 1
  for (let i = 0; i < 255; i++) {
    exp[i] = x
    log[x] = i
    x <<= 1
    if ((x & 0x100) !== 0) x ^= 0x11d
  }
  for (let i = 255; i < 512; i++) exp[i] = exp[i - 255]
  const mul = (a: number, b: number) => (a === 0 || b === 0 ? 0 : exp[log[a] + log[b]])

  let poly = [1]
  for (let i = 0; i < degree; i++) {
    const next = new Array<number>(poly.length + 1).fill(0)
    const root = exp[i]
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j]
      next[j + 1] ^= mul(poly[j], root)
    }
    poly = next
  }

  const rem = new Array<number>(degree).fill(0)
  for (const b of data) {
    const factor = b ^ rem[0]
    for (let k = 0; k < degree - 1; k++) rem[k] = rem[k + 1]
    rem[degree - 1] = 0
    for (let j = 0; j < degree; j++) rem[j] ^= mul(poly[j + 1], factor)
  }
  return rem
}
