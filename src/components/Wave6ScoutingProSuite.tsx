import { useMemo, useState } from 'react'
import {
  Check,
  Copy,
  Download,
  Edit3,
  Footprints,
  HeartHandshake,
  Mail,
  MessageSquare,
  Phone,
  Plus,
  QrCode,
  ShieldCheck,
  Star,
  Tent,
  X,
} from 'lucide-react'
import type { MeritBadge, ScoutProgress } from '../types'
import { daysBetween, todayIso } from '../utils/date'
import { RadialSvgGauge } from './VisualCraftCharts'
import { FrostedPill, PhotographicWebHero } from './Wave4PhotographicSuite'

// ============================================================================
// 1. PURE-TYPESCRIPT ISO/IEC 18004 SCANNABLE QR CODE MATRIX GENERATOR (V1..V6, ECC-L)
// ============================================================================

interface QrVersionSpec {
  version: number
  size: number
  dataCw: number
  ecCw: number
  align: number[]
}

const QR_SPECS: QrVersionSpec[] = [
  { version: 1, size: 21, dataCw: 19, ecCw: 7, align: [] },
  { version: 2, size: 25, dataCw: 34, ecCw: 10, align: [6, 18] },
  { version: 3, size: 29, dataCw: 55, ecCw: 15, align: [6, 22] },
  { version: 4, size: 33, dataCw: 80, ecCw: 20, align: [6, 26] },
  { version: 5, size: 37, dataCw: 108, ecCw: 26, align: [6, 30] },
  { version: 6, size: 41, dataCw: 136, ecCw: 36, align: [6, 34] },
]

function gfMul(a: number, b: number): number {
  let x = a
  let y = b
  let res = 0
  for (let i = 0; i < 8; i++) {
    if ((y & 1) !== 0) res ^= x
    const hi = x & 0x80
    x = (x << 1) & 0xff
    if (hi !== 0) x ^= 0x11d
    y >>>= 1
  }
  return res
}

function reedSolomonRemainder(data: number[], degree: number): number[] {
  let gen = [1]
  let root = 1
  for (let d = 0; d < degree; d++) {
    const next = new Array(gen.length + 1).fill(0)
    for (let i = 0; i < gen.length; i++) {
      next[i] ^= gen[i]
      next[i + 1] ^= gfMul(gen[i], root)
    }
    gen = next
    root = gfMul(root, 2)
  }
  const rem = new Array(degree).fill(0)
  for (const b of data) {
    const factor = b ^ rem[0]
    for (let i = 0; i < degree - 1; i++) rem[i] = rem[i + 1]
    rem[degree - 1] = 0
    for (let i = 0; i < degree; i++) {
      rem[i] ^= gfMul(gen[i + 1], factor)
    }
  }
  return rem
}

export function encodeIsoQrMatrix(payload: string): boolean[][] {
  const utf8 = Array.from(new TextEncoder().encode(payload)).slice(0, 130)
  const spec = QR_SPECS.find((s) => utf8.length + 3 <= s.dataCw) || QR_SPECS[QR_SPECS.length - 1]

  const bits: number[] = []
  const pushBits = (val: number, count: number) => {
    for (let i = count - 1; i >= 0; i--) bits.push((val >>> i) & 1)
  }
  pushBits(0b0100, 4)
  pushBits(utf8.length, 8)
  for (const b of utf8) pushBits(b, 8)
  const maxBits = spec.dataCw * 8
  const term = Math.min(4, maxBits - bits.length)
  for (let i = 0; i < term; i++) bits.push(0)
  while (bits.length % 8 !== 0) bits.push(0)

  const dataCw: number[] = []
  for (let i = 0; i < bits.length && dataCw.length < spec.dataCw; i += 8) {
    let v = 0
    for (let b = 0; b < 8; b++) v = (v << 1) | bits[i + b]
    dataCw.push(v)
  }
  let padToggle = true
  while (dataCw.length < spec.dataCw) {
    dataCw.push(padToggle ? 0xec : 0x11)
    padToggle = !padToggle
  }

  let fullCw: number[]
  if (spec.version < 6) {
    fullCw = [...dataCw, ...reedSolomonRemainder(dataCw, spec.ecCw)]
  } else {
    const b1 = dataCw.slice(0, 68)
    const b2 = dataCw.slice(68, 136)
    const ec1 = reedSolomonRemainder(b1, 18)
    const ec2 = reedSolomonRemainder(b2, 18)
    fullCw = []
    for (let i = 0; i < 68; i++) fullCw.push(b1[i], b2[i])
    for (let i = 0; i < 18; i++) fullCw.push(ec1[i], ec2[i])
  }

  const n = spec.size
  const modules: boolean[][] = Array.from({ length: n }, () => new Array(n).fill(false))
  const isFunc: boolean[][] = Array.from({ length: n }, () => new Array(n).fill(false))

  const setFunc = (r: number, c: number, dark: boolean) => {
    if (r >= 0 && r < n && c >= 0 && c < n) {
      modules[r][c] = dark
      isFunc[r][c] = true
    }
  }

  const drawFinder = (topR: number, leftC: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = topR + dr
        const c = leftC + dc
        if (r < 0 || r >= n || c < 0 || c >= n) continue
        const outer = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6 && (dr === 0 || dr === 6 || dc === 0 || dc === 6)
        const core = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4
        setFunc(r, c, outer || core)
      }
    }
  }

  drawFinder(0, 0)
  drawFinder(0, n - 7)
  drawFinder(n - 7, 0)

  for (let i = 8; i < n - 8; i++) {
    setFunc(6, i, i % 2 === 0)
    setFunc(i, 6, i % 2 === 0)
  }

  for (const ar of spec.align) {
    for (const ac of spec.align) {
      const overlaps =
        (ar <= 8 && ac <= 8) || (ar <= 8 && ac >= n - 9) || (ar >= n - 9 && ac <= 8)
      if (overlaps) continue
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          setFunc(ar + dr, ac + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1)
        }
      }
    }
  }

  setFunc(4 * spec.version + 9, 8, true)
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      isFunc[8][i] = true
      isFunc[i][8] = true
    }
  }
  for (let i = 0; i < 8; i++) {
    isFunc[8][n - 1 - i] = true
    isFunc[n - 1 - i][8] = true
  }

  let bitIdx = 0
  const totalBits = fullCw.length * 8
  let upward = true
  for (let rightCol = n - 1; rightCol >= 1; rightCol -= 2) {
    if (rightCol === 6) rightCol = 5
    for (let step = 0; step < n; step++) {
      const r = upward ? n - 1 - step : step
      for (let offset = 0; offset <= 1; offset++) {
        const c = rightCol - offset
        if (!isFunc[r][c]) {
          let dark = false
          if (bitIdx < totalBits) {
            const cw = fullCw[bitIdx >>> 3]
            dark = ((cw >>> (7 - (bitIdx & 7))) & 1) !== 0
          }
          modules[r][c] = (r + c) % 2 === 0 ? !dark : dark
          bitIdx++
        }
      }
    }
    upward = !upward
  }

  const formatBits = 0x77c4
  const fmtBit = (idx: number) => ((formatBits >>> idx) & 1) !== 0
  const tlCoords: [number, number][] = [
    [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5],
    [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  ]
  for (let i = 0; i < 15; i++) {
    const [r, c] = tlCoords[i]
    modules[r][c] = fmtBit(14 - i)
  }
  for (let i = 0; i < 7; i++) modules[n - 1 - i][8] = fmtBit(14 - i)
  for (let i = 0; i < 8; i++) modules[8][n - 8 + i] = fmtBit(7 - i)

  return modules
}

export function IsoQrSvg({ payload, size = 188 }: { payload: string; size?: number }) {
  const matrix = useMemo(() => encodeIsoQrMatrix(payload), [payload])
  const n = matrix.length
  return (
    <div className="inline-flex p-3 rounded-2xl bg-white shadow-md border border-slate-200">
      <svg width={size} height={size} viewBox={`0 0 ${n} ${n}`} shapeRendering="crispEdges">
        <rect width={n} height={n} fill="#FFFFFF" />
        {matrix.map((row, r) =>
          row.map((dark, c) =>
            dark ? <rect key={`${r}-${c}`} x={c} y={r} width={1.03} height={1.03} fill="#11261C" /> : null
          )
        )}
      </svg>
    </div>
  )
}

// ============================================================================
// 2. 18-BADGE NUMBERED REQUIREMENT CATALOG & SCOUTBOOK PLUS CSV BUILDER
// ============================================================================

export interface BadgeReqSpec {
  code: string
  shortLabel: string
}

export const MERIT_BADGE_REQ_CATALOG: Record<string, BadgeReqSpec[]> = {
  'first-aid': [
    { code: '1', shortLabel: 'First Class baseline' },
    { code: '2', shortLabel: 'Triage & 911 EMS' },
    { code: '3', shortLabel: 'Wounds & bleeding' },
    { code: '4', shortLabel: 'CPR & AED demo' },
    { code: '5', shortLabel: 'Inspect 2 kits' },
    { code: '6', shortLabel: 'Choking & allergy' },
    { code: '7', shortLabel: 'Burns & blisters' },
    { code: '8', shortLabel: 'Splints & transport' },
  ],
  'emergency-preparedness': [
    { code: '1', shortLabel: 'First Aid MB earned' },
    { code: '2a', shortLabel: '5-phase chart' },
    { code: '2b', shortLabel: 'Family escape plan' },
    { code: '3', shortLabel: '3 home hazards' },
    { code: '4', shortLabel: 'Rescue safety' },
    { code: '5', shortLabel: 'Transport & crowd' },
    { code: '6', shortLabel: 'NIMS / Council org' },
    { code: '7', shortLabel: 'Emergency drill' },
    { code: '8', shortLabel: '72-hr pack inspect' },
  ],
  lifesaving: [
    { code: '1', shortLabel: '400-yd swim' },
    { code: '2', shortLabel: 'Reach-Throw-Row-Go' },
    { code: '3', shortLabel: 'Reach & throw' },
    { code: '4', shortLabel: 'Row / craft assist' },
    { code: '5', shortLabel: 'Swim rescue w/ aid' },
    { code: '6', shortLabel: 'Unconscious tow' },
    { code: '7', shortLabel: 'Grip escapes' },
    { code: '8', shortLabel: 'Spinal care' },
    { code: '9', shortLabel: 'CPR review' },
  ],
  'personal-fitness': [
    { code: '1a', shortLabel: 'Physical & dental' },
    { code: '1b', shortLabel: 'Preventive health' },
    { code: '2', shortLabel: 'Fitness components' },
    { code: '3', shortLabel: 'Nutrition & sleep' },
    { code: '4', shortLabel: 'Baseline test' },
    { code: '5', shortLabel: '12-wk plan' },
    { code: '6', shortLabel: '12-wk workout log' },
    { code: '7', shortLabel: 'Final benchmark' },
    { code: '8', shortLabel: 'Fitness careers' },
  ],
  communication: [
    { code: '1', shortLabel: '1-day comm log' },
    { code: '2', shortLabel: 'Creative intro' },
    { code: '3', shortLabel: '5-min speech' },
    { code: '4', shortLabel: 'Guest interview' },
    { code: '5', shortLabel: 'Public meeting' },
    { code: '6', shortLabel: 'Teaching EDGE' },
    { code: '7', shortLabel: 'Editor / web copy' },
    { code: '8', shortLabel: 'MC campfire / COH' },
    { code: '9', shortLabel: 'Comm careers' },
  ],
  'family-life': [
    { code: '1', shortLabel: 'Why family matters' },
    { code: '2', shortLabel: 'Member roles' },
    { code: '3', shortLabel: '90-day chore log' },
    { code: '4', shortLabel: 'Solo home project' },
    { code: '5', shortLabel: 'Family project' },
    { code: '6a', shortLabel: 'Lead family mtg' },
    { code: '6b', shortLabel: 'Family discussion' },
    { code: '7', shortLabel: 'Parenting roles' },
  ],
  'healthcare-professions': [
    { code: '1', shortLabel: 'MD/DO/PA/NP' },
    { code: '2', shortLabel: 'RN & CCMA roles' },
    { code: '3', shortLabel: 'Allied & lab roles' },
    { code: '4', shortLabel: 'Licensing & CEUs' },
    { code: '5', shortLabel: 'Clinic visit / Q&A' },
    { code: '6', shortLabel: 'EHR & med tech' },
    { code: '7', shortLabel: 'HIPAA & ethics' },
  ],
  'disabilities-awareness': [
    { code: '1', shortLabel: 'Etiquette' },
    { code: '2', shortLabel: 'Agency visit' },
    { code: '3', shortLabel: 'Myths vs facts' },
    { code: '4', shortLabel: 'Site access audit' },
    { code: '5', shortLabel: 'Inclusive activity' },
    { code: '6', shortLabel: 'ADA / advocacy' },
    { code: '7', shortLabel: 'Support careers' },
  ],
  athletics: [
    { code: '1a', shortLabel: 'Heat & hydration' },
    { code: '1b', shortLabel: 'Physical exam' },
    { code: '2', shortLabel: 'Warm-up routine' },
    { code: '3', shortLabel: '3-mo event log' },
    { code: '4', shortLabel: 'Rules & officiating' },
    { code: '5', shortLabel: 'Host athletic meet' },
    { code: '6', shortLabel: 'Sportsmanship' },
  ],
  'artificial-intelligence': [
    { code: '1', shortLabel: 'AI/ML/GenAI' },
    { code: '2', shortLabel: 'Daily AI uses' },
    { code: '3', shortLabel: 'Data & bias' },
    { code: '4', shortLabel: 'Fact-checking' },
    { code: '5', shortLabel: 'Ethics & privacy' },
    { code: '6', shortLabel: 'Hands-on AI lab' },
    { code: '7', shortLabel: 'Human-in-loop' },
  ],
  astronomy: [
    { code: '1', shortLabel: 'Solar/night safety' },
    { code: '2', shortLabel: 'Light pollution' },
    { code: '3', shortLabel: 'Optics & scopes' },
    { code: '4', shortLabel: '10 constellations' },
    { code: '5', shortLabel: '5 visible planets' },
    { code: '6', shortLabel: '4-night Moon sketch' },
    { code: '7', shortLabel: 'Stellar lifecycle' },
    { code: '8', shortLabel: 'Star party / obs.' },
    { code: '9', shortLabel: 'Space careers' },
  ],
  'space-exploration': [
    { code: '1', shortLabel: 'Why explore space' },
    { code: '2', shortLabel: 'Pioneer card' },
    { code: '3', shortLabel: '2 rocket launches' },
    { code: '4', shortLabel: 'Orbital physics' },
    { code: '5', shortLabel: 'Robotic vs crewed' },
    { code: '6', shortLabel: 'Moon/Mars base' },
    { code: '7', shortLabel: 'Space spinoffs' },
    { code: '8', shortLabel: 'Aerospace careers' },
  ],
  'competitive-gaming': [
    { code: '1', shortLabel: 'Posture & 20-20-20' },
    { code: '2', shortLabel: 'Tilt & comms' },
    { code: '3', shortLabel: 'Parent OK & safety' },
    { code: '4', shortLabel: 'VOD review' },
    { code: '5', shortLabel: 'Bracket event' },
    { code: '6', shortLabel: 'Esports careers' },
  ],
  geocaching: [
    { code: '1', shortLabel: 'Trail hazards' },
    { code: '2', shortLabel: 'LNT & CITO' },
    { code: '3', shortLabel: 'GPS coord formats' },
    { code: '4', shortLabel: 'Map & compass' },
    { code: '5', shortLabel: 'Waypoint test' },
    { code: '6', shortLabel: 'Land permission' },
    { code: '7', shortLabel: 'Log 3 caches' },
    { code: '8', shortLabel: 'Travel Bug / course' },
  ],
  journalism: [
    { code: '1', shortLabel: '1st Amendment' },
    { code: '2', shortLabel: 'Compare 3 outlets' },
    { code: '3', shortLabel: 'Hard-news lead' },
    { code: '4', shortLabel: 'Interview article' },
    { code: '5', shortLabel: 'Newsroom Q&A' },
    { code: '6', shortLabel: 'Media careers' },
  ],
  music: [
    { code: '1', shortLabel: '5 instrument grps' },
    { code: '2', shortLabel: 'Tempo & notation' },
    { code: '3', shortLabel: 'Live performance' },
    { code: '4', shortLabel: 'Lead song / compose' },
    { code: '5', shortLabel: 'American music' },
  ],
  'american-labor': [
    { code: '1', shortLabel: 'Worker laws' },
    { code: '2', shortLabel: 'Labor timeline' },
    { code: '3', shortLabel: 'FLSA, OT & OSHA' },
    { code: '4', shortLabel: 'Union / trade Q&A' },
    { code: '5', shortLabel: 'Bargaining & arb.' },
    { code: '6', shortLabel: 'Modern workforce' },
  ],
  'truck-transportation': [
    { code: '1', shortLabel: 'Major freight lines' },
    { code: '2', shortLabel: '4 No-Zones & HOS' },
    { code: '3', shortLabel: 'Pre-trip systems' },
    { code: '4', shortLabel: 'Cold-chain & rail' },
    { code: '5', shortLabel: 'Bill of lading' },
    { code: '6', shortLabel: 'Carrier / CDL Q&A' },
    { code: '7', shortLabel: '5 freight classes' },
    { code: '8', shortLabel: 'Logistics careers' },
  ],
}

function parseJsonSafe<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function csvCell(s: string): string {
  const clean = s.replace(/[\r\n]+/g, ' ').trim()
  return clean.includes(',') || clean.includes('"') ? `"${clean.replace(/"/g, '""')}"` : clean
}

export function ScoutbookPlusWebExportBar({
  meritBadges,
  scoutProgress,
  settings,
}: {
  meritBadges: MeritBadge[]
  scoutProgress: ScoutProgress[]
  settings: Record<string, string>
}) {
  const handleDownloadCsv = () => {
    const badgeMap = new Map(meritBadges.map((b) => [b.id, b]))
    const signoffs = parseJsonSafe<Record<string, Record<string, string>>>(settings.mbReqSignoffsJson, {})
    const explicitDates = parseJsonSafe<Record<string, string>>(settings.mbScoutCompletedDatesJson, {})
    const lines = [
      'Scout Name,Unit,Advancement Type,Advancement Name,Eagle Required,Requirement,Status,Date Completed,Counselor,Council / District',
    ]
    const today = todayIso()
    for (const sp of scoutProgress) {
      const badge = badgeMap.get(sp.badge_id)
      if (!badge) continue
      const reqList = MERIT_BADGE_REQ_CATALOG[badge.id] || []
      const dated = signoffs[sp.id] || {}
      const datedCount = Object.keys(dated).length
      const explicitDate = (explicitDates[sp.id] || '').trim()
      const isComplete =
        sp.status === 'Completed' || Boolean(explicitDate) || (reqList.length > 0 && datedCount >= reqList.length)
      const statusText = isComplete
        ? 'Counselor Approved / Complete'
        : `Partial (${datedCount}/${reqList.length})`
      const doneDates = Object.values(dated).sort()
      const overallDate = explicitDate || (isComplete ? doneDates[doneDates.length - 1] || today : '')
      lines.push(
        [
          csvCell(sp.scout_name),
          csvCell(sp.troop || 'Troop 595'),
          'Merit Badge',
          csvCell(badge.name),
          badge.is_eagle ? 'Yes' : 'No',
          'ALL',
          csvCell(statusText),
          overallDate,
          'Chad Geist',
          'Hawk Mountain Council / Frontier District',
        ].join(',')
      )
      for (const [code, dt] of Object.entries(dated).sort(([a], [b]) => a.localeCompare(b))) {
        lines.push(
          [
            csvCell(sp.scout_name),
            csvCell(sp.troop || 'Troop 595'),
            'Merit Badge Requirement',
            csvCell(badge.name),
            badge.is_eagle ? 'Yes' : 'No',
            csvCell(`Req ${code}`),
            'Completed',
            dt,
            'Chad Geist',
            'Hawk Mountain Council / Frontier District',
          ].join(',')
        )
      }
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `ScoutbookPlus_IA2_MeritBadges_${today}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="rounded-2xl bg-forest-900 text-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 mb-4">
      <div>
        <div className="text-xs font-extrabold text-gold-400 tracking-wide">
          Scoutbook Plus · Internet Advancement 2.0 Bridge
        </div>
        <div className="text-[11px] text-white/80">
          {scoutProgress.length} tracked records · 1-tap CSV upload report (zero double-entry)
        </div>
      </div>
      <button
        type="button"
        onClick={handleDownloadCsv}
        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gold-400 hover:bg-gold-300 text-forest-950 text-xs font-extrabold transition-colors"
      >
        <Download className="w-3.5 h-3.5" />
        Export IA 2.0 CSV
      </button>
    </div>
  )
}

// ============================================================================
// 3. SCOUT REQUIREMENT MATRIX + 12-WK / 90-DAY HABIT GRIDS + YPT 2-DEEP + QR
// ============================================================================

interface YptContact {
  parentName: string
  parentEmail: string
  parentPhone: string
  leaderEmail: string
}

export function ScoutProWebMatrixAndYptStrip({
  badge,
  progress,
  settings,
  onSaveSettings,
  onMarkReady,
}: {
  badge: MeritBadge
  progress: ScoutProgress
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
  onMarkReady?: () => void
}) {
  const reqs = MERIT_BADGE_REQ_CATALOG[badge.id] || []
  const allSignoffs = useMemo(
    () => parseJsonSafe<Record<string, Record<string, string>>>(settings.mbReqSignoffsJson, {}),
    [settings.mbReqSignoffsJson]
  )
  const datedMap = allSignoffs[progress.id] || {}
  const completedDatesMap = useMemo(
    () => parseJsonSafe<Record<string, string>>(settings.mbScoutCompletedDatesJson, {}),
    [settings.mbScoutCompletedDatesJson]
  )
  const explicitCompletedDate = (completedDatesMap[progress.id] || '').trim()

  const habitWeeksCount =
    badge.id === 'personal-fitness' || badge.id === 'athletics'
      ? 12
      : badge.id === 'family-life'
        ? 13
        : 0
  const allHabitWeeks = useMemo(
    () => parseJsonSafe<Record<string, number[]>>(settings.mbHabitWeeksJson, {}),
    [settings.mbHabitWeeksJson]
  )
  const checkedWeeks = new Set(allHabitWeeks[progress.id] || [])

  const allYpt = useMemo(
    () => parseJsonSafe<Record<string, YptContact>>(settings.yptTwoDeepJson, {}),
    [settings.yptTwoDeepJson]
  )
  const contact: YptContact = allYpt[progress.id] || {
    parentName: '',
    parentEmail: '',
    parentPhone: '',
    leaderEmail: '',
  }
  const yptReady =
    contact.parentEmail.includes('@') ||
    contact.leaderEmail.includes('@') ||
    contact.parentPhone.replace(/\D/g, '').length >= 7

  const [showYptModal, setShowYptModal] = useState(false)
  const [showQrModal, setShowQrModal] = useState(false)
  const [draftContact, setDraftContact] = useState<YptContact>(contact)
  const [editingReqCode, setEditingReqCode] = useState<string | null>(null)
  const [editingReqDateDraft, setEditingReqDateDraft] = useState<string>('')

  const doneCount = Object.keys(datedMap).length
  const totalCount = reqs.length
  const isCompleteCard =
    progress.status === 'Completed' || Boolean(explicitCompletedDate) || (totalCount > 0 && doneCount >= totalCount)

  const handleReqClick = async (code: string) => {
    const existingDt = datedMap[code]
    if (existingDt) {
      setEditingReqCode(code)
      setEditingReqDateDraft(existingDt)
      return
    }
    const nextScout = { ...datedMap, [code]: explicitCompletedDate || todayIso() }
    const nextRoot = { ...allSignoffs, [progress.id]: nextScout }
    await onSaveSettings({ mbReqSignoffsJson: JSON.stringify(nextRoot) })
    if (Object.keys(nextScout).length >= totalCount && progress.status !== 'Completed') {
      onMarkReady?.()
    }
  }

  const saveEditedReqDate = async (code: string, dateVal: string) => {
    const nextScout = { ...datedMap }
    if (!dateVal.trim()) {
      delete nextScout[code]
    } else {
      nextScout[code] = dateVal.trim()
    }
    const nextRoot = { ...allSignoffs, [progress.id]: nextScout }
    await onSaveSettings({ mbReqSignoffsJson: JSON.stringify(nextRoot) })
    setEditingReqCode(null)
  }

  const toggleWeek = async (wk: number) => {
    const next = new Set(checkedWeeks)
    if (next.has(wk)) next.delete(wk)
    else next.add(wk)
    const nextRoot = { ...allHabitWeeks, [progress.id]: Array.from(next).sort((a, b) => a - b) }
    await onSaveSettings({ mbHabitWeeksJson: JSON.stringify(nextRoot) })
  }

  const buildYptBody = () => {
    const adult = contact.parentName || 'Parent/Guardian & Unit Leadership'
    const signedKeys = Object.keys(datedMap).sort()
    return [
      `Hi ${progress.scout_name} and ${adult},`,
      '',
      `Quick update on ${badge.name} Merit Badge (${progress.troop || 'Frontier District'}):`,
      `• Status: ${progress.status} (${doneCount}/${totalCount} requirements verified)`,
      explicitCompletedDate ? `• Date Completed: ${explicitCompletedDate}` : '',
      signedKeys.length ? `• Signed Requirements: ${signedKeys.join(', ')}` : '',
      '• Open Counseling Days: Monday, Tuesday, or Saturday',
      '',
      'Yours in Scouting,',
      'Chad Geist · Merit Badge Counselor · Frontier District, Hawk Mountain Council',
      '(YPT Two-Deep Leadership Copy: Parent/Guardian & Unit Leader included per Scouting America Youth Protection policy.)',
    ]
      .filter(Boolean)
      .join('\n')
  }

  const handleYptEmail = () => {
    const ccs = [contact.parentEmail.trim(), contact.leaderEmail.trim()].filter((e) => e.includes('@'))
    if (ccs.length === 0) {
      setDraftContact(contact)
      setShowYptModal(true)
      return
    }
    const subject = encodeURIComponent(`[Scouting America YPT Two-Deep] ${badge.name} Merit Badge — ${progress.scout_name}`)
    const body = encodeURIComponent(buildYptBody())
    window.location.href = `mailto:?cc=${encodeURIComponent(ccs.join(','))}&subject=${subject}&body=${body}`
  }

  const qrPayload = useMemo(() => {
    const statusCode = isCompleteCard ? 'COMPLETE' : `PARTIAL(${doneCount}/${totalCount})`
    const sortedDates = Object.values(datedMap).sort()
    const stamp = explicitCompletedDate || sortedDates[sortedDates.length - 1] || todayIso()
    return `SCOUTING-MB|${progress.scout_name.slice(0, 24)}|${(progress.troop || 'Frontier').slice(0, 14)}|${badge.name.slice(0, 24)}|${statusCode}|MBC:Chad Geist|HawkMtn-Frontier|${stamp}`
  }, [badge.name, datedMap, doneCount, explicitCompletedDate, isCompleteCard, progress.scout_name, progress.troop, totalCount])

  return (
    <div className="space-y-2.5 pt-2 border-t border-[var(--border-subtle)]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-[var(--ink-primary)]">
          Req Sign-Offs ({doneCount}/{totalCount})
          {doneCount > 0 && (
            <span className="font-normal text-[var(--ink-secondary)] ml-1">· click signed req to edit date</span>
          )}
        </span>
        <span
          className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
            isCompleteCard
              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
              : 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
          }`}
        >
          {isCompleteCard ? 'COMPLETE BLUE CARD' : 'PARTIAL BLUE CARD'}
        </span>
      </div>

      {/* Tap-to-Date Numbered Requirement Matrix */}
      <div className="flex flex-wrap gap-1.5">
        {reqs.map((r) => {
          const dt = datedMap[r.code]
          const signed = Boolean(dt)
          return (
            <button
              key={r.code}
              type="button"
              onClick={() => handleReqClick(r.code)}
              title={`${r.code}: ${r.shortLabel}${signed ? ` (Signed ${dt} — click to edit date)` : ''}`}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                signed
                  ? 'bg-forest-800 text-white'
                  : 'bg-[var(--surface-muted)] text-[var(--ink-primary)] hover:bg-forest-800/15'
              }`}
            >
              {signed && <Check className="w-3 h-3 text-gold-400" />}
              <span>{signed ? `${r.code} · ${dt.slice(5)} ✎` : `${r.code} ${r.shortLabel.slice(0, 11)}`}</span>
            </button>
          )
        })}
      </div>

      {editingReqCode && (
        <div className="rounded-xl border border-gold-500/40 bg-[var(--surface-muted)] p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold">Edit Req {editingReqCode} Sign-Off Date:</span>
          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={editingReqDateDraft}
              onChange={(e) => setEditingReqDateDraft(e.target.value)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-1 text-xs"
            />
            <button
              type="button"
              onClick={() => saveEditedReqDate(editingReqCode, editingReqDateDraft)}
              className="px-2.5 py-1 rounded-lg bg-forest-800 text-white font-bold"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => saveEditedReqDate(editingReqCode, '')}
              className="px-2 py-1 rounded-lg text-red-600 font-bold"
            >
              Uncheck
            </button>
            <button
              type="button"
              onClick={() => setEditingReqCode(null)}
              className="px-1.5 py-1 text-[var(--ink-secondary)]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* 12-Week / 90-Day Visual Habit Grid */}
      {habitWeeksCount > 0 && (
        <div className="rounded-xl bg-[var(--surface-muted)] p-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span>
              {badge.id === 'family-life'
                ? '90-Day Home Duty Chart (13 Weeks)'
                : '12-Week Fitness & Benchmark Log'}
            </span>
            <span className="text-emerald-600 dark:text-emerald-400">
              {checkedWeeks.size}/{habitWeeksCount} wks
            </span>
          </div>
          <div className="flex flex-wrap gap-1">
            {Array.from({ length: habitWeeksCount }, (_, idx) => idx + 1).map((wk) => {
              const on = checkedWeeks.has(wk)
              return (
                <button
                  key={wk}
                  type="button"
                  onClick={() => toggleWeek(wk)}
                  className={`w-8 h-6 rounded-md text-[10px] font-extrabold transition-colors ${
                    on
                      ? 'bg-emerald-500 text-forest-950'
                      : 'bg-[var(--surface-card)] text-[var(--ink-secondary)] border border-[var(--border-subtle)]'
                  }`}
                >
                  W{wk}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* YPT Two-Deep Contact Guardrail + Scannable Blue-Card QR */}
      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        <button
          type="button"
          onClick={handleYptEmail}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-muted)] hover:bg-forest-800/10 text-[11px] font-bold"
        >
          <Mail className="w-3 h-3 text-forest-700 dark:text-gold-400" />
          {yptReady ? 'YPT Email (2-Deep ✓)' : 'Set YPT 2-Deep CC'}
        </button>

        {contact.parentPhone && (
          <a
            href={`sms:${contact.parentPhone}?body=${encodeURIComponent(buildYptBody())}`}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-[11px] font-bold"
          >
            <MessageSquare className="w-3 h-3" />
            Parent SMS
          </a>
        )}

        <button
          type="button"
          onClick={() => {
            setDraftContact(contact)
            setShowYptModal(true)
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[var(--border-subtle)] text-[11px] font-semibold"
        >
          <ShieldCheck className="w-3 h-3" />
          2-Deep Guard
        </button>

        <button
          type="button"
          onClick={() => setShowQrModal(true)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-forest-800 hover:bg-forest-700 text-white text-[11px] font-bold"
        >
          <QrCode className="w-3 h-3 text-gold-400" />
          Blue-Card QR
        </button>
      </div>

      {showYptModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-extrabold">YPT Two-Deep Adult Contacts · {progress.scout_name}</h4>
              <button type="button" onClick={() => setShowYptModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[var(--ink-secondary)]">
              Scouting America Youth Protection requires copying a parent/guardian or second adult leader on all digital youth communication.
            </p>
            <div className="space-y-2">
              <input
                type="text"
                placeholder="Parent / Guardian Name"
                value={draftContact.parentName}
                onChange={(e) => setDraftContact({ ...draftContact, parentName: e.target.value })}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
              />
              <input
                type="email"
                placeholder="Parent Email (Auto-CC)"
                value={draftContact.parentEmail}
                onChange={(e) => setDraftContact({ ...draftContact, parentEmail: e.target.value })}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
              />
              <input
                type="tel"
                placeholder="Parent Mobile (YPT SMS)"
                value={draftContact.parentPhone}
                onChange={(e) => setDraftContact({ ...draftContact, parentPhone: e.target.value })}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
              />
              <input
                type="email"
                placeholder="Troop Leader / Advancement Chair Email (Auto-CC)"
                value={draftContact.leaderEmail}
                onChange={(e) => setDraftContact({ ...draftContact, leaderEmail: e.target.value })}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowYptModal(false)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const next = { ...allYpt, [progress.id]: draftContact }
                  await onSaveSettings({ yptTwoDeepJson: JSON.stringify(next) })
                  setShowYptModal(false)
                }}
                className="px-4 py-1.5 rounded-xl bg-forest-800 text-white text-xs font-bold"
              >
                Save Two-Deep Guardrail
              </button>
            </div>
          </div>
        </div>
      )}

      {showQrModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 text-center space-y-3 shadow-2xl">
            <div className="flex justify-end">
              <button type="button" onClick={() => setShowQrModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <span className="inline-block px-3 py-1 rounded-full bg-forest-900 text-gold-400 text-[10px] font-extrabold">
              {isCompleteCard ? 'VERIFIED COMPLETE BLUE CARD' : 'VERIFIED PARTIAL BLUE CARD'}
            </span>
            <h4 className="text-base font-extrabold">
              {badge.name} · {progress.scout_name}
            </h4>
            <p className="text-xs text-[var(--ink-secondary)]">
              {progress.troop || 'Frontier District'} · {doneCount}/{totalCount} Requirements Dated
            </p>
            <div className="flex justify-center py-1">
              <IsoQrSvg payload={qrPayload} size={196} />
            </div>
            <p className="text-[10px] font-mono text-[var(--ink-secondary)] break-all">{qrPayload}</p>
          </div>
        </div>
      )}
    </div>
  )
}

// ============================================================================
// 4. AUBREE'S VISUAL 21-BADGE "EAGLE BINDER" & SERVICE PROJECT TRACKER
// ============================================================================

import {
  auditWebEagleForm512728,
  binderSettingKeyFor,
  deriveWebLiveEagleReadiness,
  deriveWebLiveOutdoorTotals,
  encodeEagleBinderCompat,
  parseEagleBinderCompat,
  removeWebMedallionBadgeTwoWay,
  saveWebMedallionBadgeCompletionTwoWay,
  type WebLiveMedallion,
} from './Version4FlagshipSuite'
import { ALL_BSA_MERIT_BADGES, parseProfile } from './ScoutbookPlusYouthSuite'

const PROJECT_PHASES = ['Concept', 'Proposal', 'Fundraising', 'Work Days', 'Final Sign-Off']

export function AubreeEagleBinderWebCard({
  settings,
  onSaveSettings,
  defaultScoutKey = 'aubree',
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
  defaultScoutKey?: 'aubree' | 'chase'
}) {
  const [selectedScout, setSelectedScout] = useState<'aubree' | 'chase'>(defaultScoutKey)
  const bKey = binderSettingKeyFor(selectedScout)
  const sbKey = `scoutbookPlus_${selectedScout}_json`

  const rawBinder = useMemo(
    () => parseEagleBinderCompat(settings[bKey]),
    [settings, bKey]
  )
  const live = useMemo(
    () => deriveWebLiveEagleReadiness(selectedScout, settings),
    [selectedScout, settings]
  )
  const audit512 = useMemo(
    () => auditWebEagleForm512728(selectedScout, settings),
    [selectedScout, settings]
  )

  const [editingProj, setEditingProj] = useState(false)
  const [projTitleDraft, setProjTitleDraft] = useState(live.projectTitle)
  const [projHoursDraft, setProjHoursDraft] = useState(String(live.projectHoursLogged))
  const [editingMedallion, setEditingMedallion] = useState<WebLiveMedallion | null>(null)
  const [medBadgeIdDraft, setMedBadgeIdDraft] = useState('')
  const [medStatusDraft, setMedStatusDraft] = useState<'IN_PROGRESS' | 'COMPLETED' | 'AWARDED'>('COMPLETED')
  const [medCompletedDateDraft, setMedCompletedDateDraft] = useState('')
  const [medAwardedDateDraft, setMedAwardedDateDraft] = useState('')
  const [medCounselorDraft, setMedCounselorDraft] = useState('')
  const [medNotesDraft, setMedNotesDraft] = useState('')
  const [medElectiveSearch, setMedElectiveSearch] = useState('')

  const openMedallionEditor = (med: WebLiveMedallion) => {
    setEditingMedallion(med)
    setMedBadgeIdDraft(med.badgeId || med.spec.candidateBadgeIds[0] || '')
    setMedStatusDraft((med.status as 'IN_PROGRESS' | 'COMPLETED' | 'AWARDED') || 'COMPLETED')
    setMedCompletedDateDraft(med.completedDateIso || (med.isEarned ? '' : todayIso()))
    setMedAwardedDateDraft(med.awardedDateIso || '')
    setMedCounselorDraft(med.counselorName || '')
    setMedNotesDraft(med.notes || '')
    setMedElectiveSearch('')
  }

  const saveBinder = async (next: typeof rawBinder) => {
    await onSaveSettings({ [bKey]: encodeEagleBinderCompat(next) })
  }

  const eagleReqCount = live.eagleRequiredEarned
  const electiveCount = live.electiveEarned
  const totalEarned = live.earnedTotal

  return (
    <div className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 space-y-5 shadow-sm">
      <PhotographicWebHero
        photoSrc={`${import.meta.env.BASE_URL}media/photo_hawk_mountain.jpg`}
        minHeightClass="min-h-[155px]"
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <FrostedPill gold={false}>
            {live.displayName.toUpperCase()} · {live.currentRankName.toUpperCase()} · EAGLE BINDER
          </FrostedPill>
          <FrostedPill>{totalEarned} / 21 BADGES</FrostedPill>
        </div>
        <div>
          <h3 className="text-xl font-extrabold tracking-tight">Path to Eagle Readiness</h3>
          <p className="text-xs text-white/85 mt-0.5">
            {eagleReqCount}/14 Silver Eagle-Required · {electiveCount}/7 Gold Electives · Click any badge to edit completion date
          </p>
        </div>
      </PhotographicWebHero>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex p-1 rounded-xl bg-[var(--surface-muted)] text-xs">
          {(
            [
              ['aubree', 'Aubree'],
              ['chase', 'Chase'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setSelectedScout(k)
                setEditingMedallion(null)
              }}
              className={`px-3 py-1 rounded-lg font-bold transition-colors ${
                selectedScout === k ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-extrabold">
          ✓ Synced w/ Scoutbook ({audit512.checksPassed}/6 Form 512-728)
        </span>
      </div>

      <div className="grid grid-cols-3 gap-3 place-items-center py-1">
        <RadialSvgGauge
          fraction={totalEarned / 21}
          centerPrimary={`${totalEarned}/21`}
          centerSecondary="BADGES"
          strokeColorClass="text-amber-500"
          size={94}
        />
        <button
          type="button"
          onClick={() =>
            saveBinder({
              ...rawBinder,
              porMonthsCompleted: (live.porMonthsCompleted + 1) % 7,
            })
          }
          title="Tap to advance Position of Responsibility months"
          className="hover:scale-105 transition-transform"
        >
          <RadialSvgGauge
            fraction={live.porMonthsCompleted / 6}
            centerPrimary={`${live.porMonthsCompleted}/6m`}
            centerSecondary="LEADERSHIP"
            strokeColorClass="text-emerald-500"
            size={94}
          />
        </button>
        <button
          type="button"
          onClick={() =>
            saveBinder({
              ...rawBinder,
              projectHoursLogged: Math.round((live.projectHoursLogged + 1.5) * 10) / 10,
            })
          }
          title="Tap to log +1.5 project volunteer hours"
          className="hover:scale-105 transition-transform"
        >
          <RadialSvgGauge
            fraction={Math.min(1, live.projectHoursLogged / 40)}
            centerPrimary={`${live.projectHoursLogged.toFixed(1)}h`}
            centerSecondary="+1.5H PROJ"
            strokeColorClass="text-sky-500"
            size={94}
          />
        </button>
      </div>

      {/* 21-Slot Medallion Grid — Click any medallion to edit Completed Date & Badge details */}
      <div className="flex flex-wrap gap-2">
        {live.medallions.map((med) => {
          const earned = med.isEarned
          const ringClass = med.spec.eagle
            ? 'border-slate-300 dark:border-slate-400'
            : 'border-amber-400 dark:border-amber-400'
          return (
            <button
              key={med.spec.slotId}
              type="button"
              onClick={() => openMedallionEditor(med)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border-2 text-xs font-bold transition-all text-left ${ringClass} ${
                earned
                  ? 'bg-forest-900 text-white shadow-sm'
                  : med.isInProgress
                    ? 'bg-amber-500/15 text-[var(--ink-primary)]'
                    : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)] opacity-75 hover:opacity-100'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full text-[9px] font-extrabold inline-flex items-center justify-center shrink-0 ${
                  earned
                    ? med.spec.eagle
                      ? 'bg-slate-200 text-forest-950'
                      : 'bg-gold-400 text-forest-950'
                    : 'bg-[var(--surface-card)] text-[var(--ink-secondary)]'
                }`}
              >
                {med.spec.num}
              </span>
              <span className="leading-tight">
                <span className="block">{med.displayTitle}</span>
                {earned && (
                  <span className="block text-[10px] font-bold text-gold-300">
                    {med.completedDateIso ? `✓ ${med.completedDateIso}` : '✎ Set date'}
                  </span>
                )}
              </span>
            </button>
          )
        })}
      </div>

      {editingMedallion && (
        <div className="rounded-2xl border border-gold-500/45 bg-[var(--surface-muted)] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-extrabold">
              {live.displayName} · Slot #{editingMedallion.spec.num}:{' '}
              {ALL_BSA_MERIT_BADGES.find((b) => b.id === medBadgeIdDraft)?.name || editingMedallion.displayTitle}
            </div>
            <button
              type="button"
              onClick={() => setEditingMedallion(null)}
              className="text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {editingMedallion.spec.candidateBadgeIds.length > 1 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-[var(--ink-secondary)]">Eagle Option:</span>
              {editingMedallion.spec.candidateBadgeIds.map((cid) => {
                const cObj = ALL_BSA_MERIT_BADGES.find((b) => b.id === cid)
                return (
                  <button
                    key={cid}
                    type="button"
                    onClick={() => setMedBadgeIdDraft(cid)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                      medBadgeIdDraft === cid
                        ? 'bg-forest-800 text-white'
                        : 'bg-[var(--surface-card)] border border-[var(--border-subtle)]'
                    }`}
                  >
                    {cObj?.name || cid}
                  </button>
                )
              })}
            </div>
          ) : !editingMedallion.spec.eagle ? (
            <div className="space-y-1.5">
              <input
                type="text"
                value={medElectiveSearch}
                onChange={(e) => setMedElectiveSearch(e.target.value)}
                placeholder="Switch Elective Badge (search 135+ BSA badges)..."
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
              />
              {medElectiveSearch.trim() && (
                <div className="flex flex-wrap gap-1.5">
                  {ALL_BSA_MERIT_BADGES.filter((b) =>
                    b.name.toLowerCase().includes(medElectiveSearch.trim().toLowerCase())
                  )
                    .slice(0, 8)
                    .map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setMedBadgeIdDraft(cat.id)
                          setMedElectiveSearch('')
                        }}
                        className="px-2.5 py-1 rounded-full bg-[var(--surface-card)] border border-[var(--border-subtle)] text-[11px] font-bold hover:bg-forest-800 hover:text-white"
                      >
                        {cat.name}
                      </button>
                    ))}
                </div>
              )}
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <label className="space-y-1 text-[11px] font-bold">
              <span className="text-[var(--ink-secondary)]">Status</span>
              <select
                value={medStatusDraft}
                onChange={(e) => setMedStatusDraft(e.target.value as 'IN_PROGRESS' | 'COMPLETED' | 'AWARDED')}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs font-bold"
              >
                <option value="COMPLETED">Completed</option>
                <option value="AWARDED">Awarded at COH</option>
                <option value="IN_PROGRESS">In Progress / Partial</option>
              </select>
            </label>
            <label className="space-y-1 text-[11px] font-bold">
              <span className="text-[var(--ink-secondary)]">Date Completed</span>
              <input
                type="date"
                value={medCompletedDateDraft}
                onChange={(e) => setMedCompletedDateDraft(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
              />
            </label>
            <label className="space-y-1 text-[11px] font-bold">
              <span className="text-[var(--ink-secondary)]">COH Awarded Date</span>
              <input
                type="date"
                value={medAwardedDateDraft}
                onChange={(e) => {
                  setMedAwardedDateDraft(e.target.value)
                  if (e.target.value) setMedStatusDraft('AWARDED')
                }}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
              />
            </label>
            <label className="space-y-1 text-[11px] font-bold">
              <span className="text-[var(--ink-secondary)]">Counselor</span>
              <input
                type="text"
                value={medCounselorDraft}
                onChange={(e) => setMedCounselorDraft(e.target.value)}
                placeholder="Counselor Name"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={medNotesDraft}
              onChange={(e) => setMedNotesDraft(e.target.value)}
              placeholder="Notes..."
              className="flex-1 min-w-[160px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={async () => {
                const patch = saveWebMedallionBadgeCompletionTwoWay(
                  selectedScout,
                  editingMedallion.spec,
                  {
                    badgeId: medBadgeIdDraft,
                    completedDateIso: medCompletedDateDraft,
                    awardedDateIso: medAwardedDateDraft,
                    counselorName: medCounselorDraft,
                    notes: medNotesDraft,
                    status: medStatusDraft,
                  },
                  settings
                )
                await onSaveSettings(patch)
                setEditingMedallion(null)
              }}
              className="px-3.5 py-1.5 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
            >
              {editingMedallion.isEarned ? 'Save Completion Date' : 'Mark Earned & Save Date'}
            </button>
            {editingMedallion.isEarned && (
              <button
                type="button"
                onClick={async () => {
                  const patch = removeWebMedallionBadgeTwoWay(
                    selectedScout,
                    editingMedallion.spec,
                    medBadgeIdDraft,
                    settings
                  )
                  await onSaveSettings(patch)
                  setEditingMedallion(null)
                }}
                className="px-3 py-1.5 rounded-xl text-red-600 text-xs font-bold"
              >
                Unmark
              </button>
            )}
          </div>
        </div>
      )}

      {/* Eagle Service Project 5-Phase Stepper */}
      <div className="rounded-2xl surface-muted p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-gold-600 dark:text-gold-400">
              Eagle Service Project
            </div>
            <div className="text-sm font-bold truncate">
              {live.projectTitle || 'Not set yet — click Edit or add in Scoutbook Plus'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setProjTitleDraft(live.projectTitle)
              setProjHoursDraft(String(live.projectHoursLogged))
              setEditingProj(!editingProj)
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold hover:bg-[var(--surface-card)]"
          >
            <Edit3 className="w-3.5 h-3.5" />
            Edit
          </button>
        </div>

        {editingProj && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
            <input
              type="text"
              value={projTitleDraft}
              onChange={(e) => setProjTitleDraft(e.target.value)}
              className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
              placeholder="Project title"
            />
            <div className="flex gap-1.5">
              <input
                type="number"
                step="0.5"
                value={projHoursDraft}
                onChange={(e) => setProjHoursDraft(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={async () => {
                  const cleanTitle = projTitleDraft.trim() || live.projectTitle
                  const cleanHrs = Number(projHoursDraft) || live.projectHoursLogged
                  const sbProf = parseProfile(settings[sbKey], selectedScout)
                  await onSaveSettings({
                    [bKey]: encodeEagleBinderCompat({
                      ...rawBinder,
                      projectTitle: cleanTitle,
                      projectHoursLogged: cleanHrs,
                    }),
                    [sbKey]: JSON.stringify({
                      ...sbProf,
                      eagleProjectTitle: cleanTitle,
                    }),
                  })
                  setEditingProj(false)
                }}
                className="px-3 py-1.5 rounded-xl bg-forest-800 text-white text-xs font-bold"
              >
                Save
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-1.5">
          {PROJECT_PHASES.map((phase, idx) => {
            const active = idx <= live.projectPhaseIndex
            return (
              <button
                key={phase}
                type="button"
                onClick={() => saveBinder({ ...rawBinder, projectPhaseIndex: idx })}
                className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors ${
                  active
                    ? 'bg-forest-800 text-gold-300'
                    : 'bg-[var(--surface-card)] text-[var(--ink-secondary)]'
                }`}
              >
                {idx + 1}. {phase}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

// ============================================================================
// 5. OFFLINE OUTDOOR LOGS: NIGHTS UNDER CANVAS, HIKING MILES & SERVICE HOURS
// ============================================================================

interface ScoutOutdoorData {
  tentNights: number
  cabinNights: number
  hikingMiles: number
  serviceHours: number
  conservationHours: number
  recentEntries: string[]
}

const DEFAULT_OUTDOOR: Record<'aubree' | 'chase', ScoutOutdoorData> = {
  aubree: {
    tentNights: 0,
    cabinNights: 0,
    hikingMiles: 0,
    serviceHours: 0,
    conservationHours: 0,
    recentEntries: [],
  },
  chase: {
    tentNights: 0,
    cabinNights: 0,
    hikingMiles: 0,
    serviceHours: 0,
    conservationHours: 0,
    recentEntries: [],
  },
}

export function OutdoorActivityWebCard({
  settings,
  onSaveSettings,
  defaultScout = 'aubree',
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
  defaultScout?: 'aubree' | 'chase'
}) {
  const [scoutKey, setScoutKey] = useState<'aubree' | 'chase'>(defaultScout)
  const rootMap = useMemo(
    () => parseJsonSafe<Partial<Record<'aubree' | 'chase', ScoutOutdoorData>>>(settings.scoutOutdoorLogsJson, {}),
    [settings.scoutOutdoorLogsJson]
  )
  const manualLog: ScoutOutdoorData = {
    ...DEFAULT_OUTDOOR[scoutKey],
    ...(rootMap[scoutKey] || {}),
  }
  const liveTotals = useMemo(
    () => deriveWebLiveOutdoorTotals(scoutKey, manualLog, settings),
    [scoutKey, manualLog, settings]
  )
  const log: ScoutOutdoorData = {
    ...manualLog,
    ...liveTotals,
  }

  const updateScoutLog = async (patch: Partial<ScoutOutdoorData>, entryLine: string) => {
    const nextScout: ScoutOutdoorData = {
      ...log,
      ...patch,
      recentEntries: [`${todayIso()}: ${entryLine}`, ...(log.recentEntries || [])].slice(0, 5),
    }
    await onSaveSettings({
      scoutOutdoorLogsJson: JSON.stringify({ ...rootMap, [scoutKey]: nextScout }),
    })
  }

  const oaEligible = log.tentNights >= 15

  return (
    <div className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 space-y-4 shadow-sm">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h3 className="text-base font-extrabold">Outdoor & Service Locker</h3>
          <p className="text-xs text-[var(--ink-secondary)]">
            {liveTotals.hasScoutbookRecords
              ? 'Live-synced with Scoutbook Plus Camping Trips, Hikes & Service'
              : '100% offline campout nights, trail miles & conservation service hours'}
          </p>
        </div>
        <span
          className={`px-3 py-1 rounded-full text-[11px] font-extrabold ${
            oaEligible
              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
              : 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
          }`}
        >
          {oaEligible ? 'OA 15-NT ELIGIBLE ✓' : `${log.tentNights}/15 OA TENT`}
        </span>
      </div>

      <div className="inline-flex p-1 rounded-xl bg-[var(--surface-muted)] text-xs">
        {(
          [
            ['aubree', 'Aubree (Star Scout)'],
            ['chase', 'Chase (Trail to 1st Class)'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setScoutKey(k)}
            className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
              scoutKey === k ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-3 place-items-center py-1">
        <div className="text-center">
          <RadialSvgGauge
            fraction={log.tentNights / 20}
            centerPrimary={`${log.tentNights}/20`}
            centerSecondary="TENT NTS"
            strokeColorClass="text-emerald-500"
            size={92}
          />
          <div className="text-[11px] text-[var(--ink-secondary)] mt-1">
            +{log.cabinNights} cabin ({log.tentNights + log.cabinNights} tot)
          </div>
        </div>
        <div className="text-center">
          <RadialSvgGauge
            fraction={log.hikingMiles / 50}
            centerPrimary={log.hikingMiles.toFixed(1)}
            centerSecondary="TRAIL MI"
            strokeColorClass="text-amber-500"
            size={92}
          />
          <div className="text-[11px] text-[var(--ink-secondary)] mt-1">50-mi trail ring</div>
        </div>
        <div className="text-center">
          <RadialSvgGauge
            fraction={log.serviceHours / 20}
            centerPrimary={`${log.serviceHours.toFixed(1)}h`}
            centerSecondary="SERVICE"
            strokeColorClass="text-sky-500"
            size={92}
          />
          <div className="text-[11px] text-[var(--ink-secondary)] mt-1">
            {log.conservationHours.toFixed(1)}h conserv.
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => updateScoutLog({ tentNights: log.tentNights + 1 }, '+1 Tent Night under stars')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-forest-800 hover:bg-forest-700 text-white text-xs font-bold"
        >
          <Tent className="w-3.5 h-3.5 text-gold-400" />
          +1 Tent Night
        </button>
        <button
          type="button"
          onClick={() => updateScoutLog({ cabinNights: log.cabinNights + 1 }, '+1 Cabin Campout Night')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--border-subtle)] text-xs font-bold"
        >
          +1 Cabin
        </button>
        <button
          type="button"
          onClick={() =>
            updateScoutLog(
              { hikingMiles: Math.round((log.hikingMiles + 3) * 10) / 10 },
              '+3.0 Trail Miles hiked'
            )
          }
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--border-subtle)] text-xs font-bold"
        >
          <Footprints className="w-3.5 h-3.5" />
          +3 Trail Mi
        </button>
        <button
          type="button"
          onClick={() =>
            updateScoutLog(
              {
                serviceHours: Math.round((log.serviceHours + 2) * 10) / 10,
                conservationHours: Math.round((log.conservationHours + 1) * 10) / 10,
              },
              '+2.0 Service Hrs (+1h Conservation)'
            )
          }
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--border-subtle)] text-xs font-bold"
        >
          <HeartHandshake className="w-3.5 h-3.5" />
          +2h Service
        </button>
      </div>

      {log.recentEntries?.length > 0 && (
        <div className="rounded-2xl surface-muted p-3 space-y-1 text-xs text-[var(--ink-secondary)]">
          {log.recentEntries.slice(0, 3).map((line, i) => (
            <div key={i}>• {line}</div>
          ))}
        </div>
      )}
    </div>
  )
}

// ============================================================================
// 6. FRONTIER DISTRICT "UNIT HEALTH PULSE RADAR" (COMMISSIONER TOOLS UPGRADE)
// ============================================================================

interface FrontierUnitPulse {
  unitId: string
  unitName: string
  healthStatus: 'GREEN' | 'GOLD' | 'RED'
  charterRenewalIso: string
  lastVisitIso: string
  unitLeaderName: string
  unitLeaderPhone: string
  committeeChairName: string
  corName: string
  focusNote: string
}

const DEFAULT_FRONTIER_UNITS: FrontierUnitPulse[] = []

export function FrontierUnitHealthWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const units = useMemo(() => {
    const parsed = parseJsonSafe<FrontierUnitPulse[]>(settings.frontierUnitsHealthJson, [])
    return parsed.length > 0 ? parsed : DEFAULT_FRONTIER_UNITS
  }, [settings.frontierUnitsHealthJson])

  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [editing, setEditing] = useState<FrontierUnitPulse | null>(null)

  const saveUnits = async (next: FrontierUnitPulse[]) => {
    await onSaveSettings({ frontierUnitsHealthJson: JSON.stringify(next) })
  }

  const cycleHealth = (s: FrontierUnitPulse['healthStatus']): FrontierUnitPulse['healthStatus'] =>
    s === 'GREEN' ? 'GOLD' : s === 'GOLD' ? 'RED' : 'GREEN'

  const thriving = units.filter((u) => u.healthStatus === 'GREEN').length
  const today = todayIso()

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 space-y-4 shadow-sm">
      <PhotographicWebHero
        photoSrc={`${import.meta.env.BASE_URL}media/photo_trail_compass.jpg`}
        minHeightClass="min-h-[145px]"
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <FrostedPill gold={false}>FRONTIER DISTRICT · UNIT COMMISSIONER</FrostedPill>
          <FrostedPill>
            {thriving}/{units.length} THRIVING
          </FrostedPill>
        </div>
        <div className="flex items-end justify-between gap-3 flex-wrap">
          <div>
            <h3 className="text-xl font-extrabold tracking-tight">Unit Health Pulse Radar</h3>
            <p className="text-xs text-white/85">
              Tap health ring to cycle · 1-tap copy for my.Scouting Commissioner Tools
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setEditing({
                unitId: `unit-${Date.now()}`,
                unitName: '',
                healthStatus: 'GREEN',
                charterRenewalIso: '2027-02-28',
                lastVisitIso: today,
                unitLeaderName: 'Scoutmaster / Cubmaster',
                unitLeaderPhone: '',
                committeeChairName: 'Committee Chair',
                corName: 'COR',
                focusNote: '',
              })
            }
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-gold-400 text-forest-950 text-xs font-extrabold"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Unit
          </button>
        </div>
      </PhotographicWebHero>

      {units.length === 0 && (
        <div className="rounded-2xl surface-muted p-4 text-xs text-[var(--ink-secondary)]">
          No units added yet — click <strong>+ Add Unit</strong> above to add your assigned Frontier District units.
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {units.map((u) => {
          const charterDays = daysBetween(today, u.charterRenewalIso)
          const visitDays = Math.max(0, daysBetween(u.lastVisitIso, today))
          const strokeClass =
            u.healthStatus === 'GREEN'
              ? 'text-emerald-500'
              : u.healthStatus === 'GOLD'
                ? 'text-amber-500'
                : 'text-red-500'
          const fraction = u.healthStatus === 'GREEN' ? 0.92 : u.healthStatus === 'GOLD' ? 0.62 : 0.32

          const copyAssessment = async () => {
            const summary = [
              'my.Scouting Commissioner Tools — Simple Unit Assessment',
              'Council: Hawk Mountain Council (#528) · District: Frontier District',
              `Unit: ${u.unitName} · Assessment Date: ${today}`,
              `Unit Health Pulse: ${u.healthStatus}`,
              `Charter Renewal Target: ${u.charterRenewalIso} (${charterDays} days)`,
              `Last Contact: ${u.lastVisitIso} · Key-3: ${u.unitLeaderName} / ${u.committeeChairName} / ${u.corName}`,
              `Notes & Action Plan: ${u.focusNote || 'Routine unit contact completed.'}`,
              'Logged by: Chad Geist, Frontier District Unit Commissioner',
            ].join('\n')
            await navigator.clipboard?.writeText(summary)
            setCopiedId(u.unitId)
            setTimeout(() => setCopiedId(null), 2200)
          }

          return (
            <div key={u.unitId} className="rounded-2xl surface-muted p-4 space-y-3 flex flex-col justify-between">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    saveUnits(
                      units.map((item) =>
                        item.unitId === u.unitId
                          ? { ...item, healthStatus: cycleHealth(item.healthStatus), lastVisitIso: today }
                          : item
                      )
                    )
                  }
                  title="Tap ring to cycle GREEN / GOLD / RED"
                >
                  <RadialSvgGauge
                    fraction={fraction}
                    centerPrimary={u.healthStatus}
                    centerSecondary={`${visitDays}d ago`}
                    strokeColorClass={strokeClass}
                    size={74}
                  />
                </button>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <h4 className="text-sm font-extrabold truncate">{u.unitName}</h4>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--surface-card)] shrink-0">
                      Charter {charterDays}d
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--ink-secondary)] truncate">
                    Key-3: {u.unitLeaderName} · {u.committeeChairName} · {u.corName}
                  </p>
                  {u.focusNote && (
                    <p className="text-xs text-[var(--ink-primary)] line-clamp-2">{u.focusNote}</p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={copyAssessment}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-forest-800 hover:bg-forest-700 text-white text-[11px] font-bold"
                >
                  <Copy className="w-3 h-3 text-gold-400" />
                  {copiedId === u.unitId ? 'Copied Assessment!' : 'Copy for my.Scouting'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    saveUnits(
                      units.map((item) =>
                        item.unitId === u.unitId ? { ...item, lastVisitIso: today } : item
                      )
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[var(--border-subtle)] text-[11px] font-semibold"
                >
                  <Star className="w-3 h-3" />
                  Visited
                </button>
                {u.unitLeaderPhone && (
                  <a
                    href={`tel:${u.unitLeaderPhone}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[var(--border-subtle)] text-[11px] font-semibold"
                  >
                    <Phone className="w-3 h-3" />
                    Key-3
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setEditing(u)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[var(--border-subtle)] text-[11px] font-semibold"
                >
                  <Edit3 className="w-3 h-3" />
                  Edit
                </button>
              </div>
            </div>
          )
        })}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-extrabold">Frontier District Unit · Key-3 & Plan</h4>
              <button type="button" onClick={() => setEditing(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              <input
                type="text"
                placeholder="Unit Name (e.g. Troop 595 · Birdsboro)"
                value={editing.unitName}
                onChange={(e) => setEditing({ ...editing, unitName: e.target.value })}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
              />
              <input
                type="date"
                value={editing.charterRenewalIso}
                onChange={(e) => setEditing({ ...editing, charterRenewalIso: e.target.value })}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Unit Leader (SM/CM)"
                  value={editing.unitLeaderName}
                  onChange={(e) => setEditing({ ...editing, unitLeaderName: e.target.value })}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
                />
                <input
                  type="tel"
                  placeholder="Leader Phone"
                  value={editing.unitLeaderPhone}
                  onChange={(e) => setEditing({ ...editing, unitLeaderPhone: e.target.value })}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Committee Chair"
                  value={editing.committeeChairName}
                  onChange={(e) => setEditing({ ...editing, committeeChairName: e.target.value })}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  placeholder="COR"
                  value={editing.corName}
                  onChange={(e) => setEditing({ ...editing, corName: e.target.value })}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
                />
              </div>
              <input
                type="text"
                placeholder="Commissioner Action Plan / Notes"
                value={editing.focusNote}
                onChange={(e) => setEditing({ ...editing, focusNote: e.target.value })}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!editing.unitName.trim()) return
                  const exists = units.some((u) => u.unitId === editing.unitId)
                  const next = exists
                    ? units.map((u) => (u.unitId === editing.unitId ? editing : u))
                    : [...units, editing]
                  await saveUnits(next)
                  setEditing(null)
                }}
                className="px-4 py-1.5 rounded-xl bg-forest-800 text-white text-xs font-bold"
              >
                Save Unit
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
