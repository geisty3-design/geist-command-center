import { useMemo, useState } from 'react'
import {
  Award,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  Mail,
  Minus,
  Phone,
  Plus,
  Shield,
  Trash2,
  Users,
} from 'lucide-react'
import type { MeritBadge, ScoutProgress } from '../types'
import { daysBetween, todayIso } from '../utils/date'
import {
  RANK_SPECS,
  parseProfile,
  type WebScoutbookYouthProfile,
} from './ScoutbookPlusYouthSuite'

// ============================================================================
// GEIST COMMAND CENTER — WAVE 4 (v5.6.0): DEEP SCOUTING AMERICA MASTERY (WEB)
// 1:1 JSON schema compatible with Native Pixel Android `Version56FlagshipEngines.kt`
// & Alyssa's iPhone 15 Plus Co-Captain App!
// ============================================================================

function CollapsibleV56Card({
  title,
  subtitle,
  badge,
  icon,
  defaultOpen = false,
  children,
}: {
  title: string
  subtitle: string
  badge: string
  icon?: React.ReactNode
  defaultOpen?: boolean
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className="surface-card rounded-3xl overflow-hidden border border-[var(--border-subtle)]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-3 text-left hover:bg-[var(--surface-muted)]/50 transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0">
          {icon && (
            <div className="w-9 h-9 rounded-2xl bg-forest-900 text-gold-400 flex items-center justify-center shrink-0">
              {icon}
            </div>
          )}
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-extrabold text-[var(--ink-primary)] truncate">
              {title}
            </h3>
            <p className="text-xs text-[var(--ink-secondary)] mt-0.5 line-clamp-1">{subtitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="px-2.5 py-1 rounded-full bg-forest-900 text-gold-300 text-[11px] font-extrabold">
            {badge}
          </span>
          {open ? (
            <ChevronUp className="w-4 h-4 text-[var(--ink-secondary)]" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[var(--ink-secondary)]" />
          )}
        </div>
      </button>
      {open && <div className="px-5 sm:px-6 pb-5 pt-2 space-y-4 border-t border-[var(--border-subtle)]">{children}</div>}
    </section>
  )
}

function computePalmPins(palmsCount: number): { silver: number; gold: number; bronze: number; label: string } {
  const clamped = Math.max(0, Math.floor(palmsCount))
  const silver = Math.floor(clamped / 3)
  const rem = clamped % 3
  const gold = rem === 2 ? 1 : 0
  const bronze = rem === 1 ? 1 : 0
  const parts: string[] = []
  if (silver > 0) parts.push(silver === 1 ? '1 Silver Palm' : `${silver} Silver Palms`)
  if (gold > 0) parts.push(gold === 1 ? '1 Gold Palm' : `${gold} Gold Palms`)
  if (bronze > 0) parts.push(bronze === 1 ? '1 Bronze Palm' : `${bronze} Bronze Palms`)
  return {
    silver,
    gold,
    bronze,
    label: parts.length ? parts.join(' + ') : 'No Eagle Palms yet (first Bronze Palm at 26 badges)',
  }
}

// ============================================================================
// 1. [SCOUTING -> KIDS] AUTOMATIC EAGLE PALM SIMULATOR WEB CARD
// ============================================================================

export function EaglePalmSimulatorWebCard({
  selectedKid,
  settings,
  onSaveSettings,
}: {
  selectedKid: 'aubree' | 'chase'
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const profileKey = `scoutbookPlus_${selectedKid}_json`
  const extraKey = `v56EaglePalmExtra_${selectedKid}`
  const whatIfExtra = Math.min(30, Math.max(0, Number(settings[extraKey] || '0') || 0))

  const profile = useMemo(
    () => parseProfile(settings[profileKey], selectedKid),
    [settings, profileKey, selectedKid]
  )

  const sim = useMemo(() => {
    const completed = profile.meritBadges.filter(
      (m) => m.status === 'COMPLETED' || m.status === 'AWARDED'
    ).length
    const inProgress = profile.meritBadges.filter((m) => m.status === 'IN_PROGRESS').length
    const simulatedTotal = completed + whatIfExtra
    const extraBeyond21 = Math.max(0, simulatedTotal - 21)
    const palmsCount = Math.floor(extraBeyond21 / 5)

    const eagleRank = profile.ranks.find((r) => r.rankId === 'eagle')
    const isEagleEarned = Boolean(
      eagleRank &&
        (eagleRank.status === 'EARNED' ||
          eagleRank.status === 'AWARDED' ||
          eagleRank.earnedDateIso)
    )
    const eagleBorDate = eagleRank?.earnedDateIso || ''
    const priorToBor =
      !isEagleEarned || !eagleBorDate
        ? simulatedTotal
        : profile.meritBadges.filter(
            (m) =>
              (m.status === 'COMPLETED' || m.status === 'AWARDED') &&
              (!m.completedDateIso || m.completedDateIso <= eagleBorDate)
          ).length
    const instantPalms = Math.floor(Math.max(0, priorToBor - 21) / 5)
    const pins = computePalmPins(palmsCount)
    const nextTarget = 21 + (palmsCount + 1) * 5
    const needed = Math.max(0, nextTarget - simulatedTotal)

    const maxStep = Math.min(10, Math.max(5, palmsCount + 2))
    const ladder = Array.from({ length: maxStep }, (_, i) => {
      const palmNum = i + 1
      const target = 21 + palmNum * 5
      return {
        palmNum,
        target,
        combo: computePalmPins(palmNum).label,
        reachedActual: completed >= target,
        reachedSim: simulatedTotal >= target,
      }
    })

    return {
      completed,
      inProgress,
      simulatedTotal,
      palmsCount,
      instantPalms,
      pins,
      nextTarget,
      needed,
      ladder,
    }
  }, [profile, whatIfExtra])

  const badgeText =
    sim.palmsCount > 0 ? `${sim.palmsCount} Palm(s) · ${sim.simulatedTotal} MBs` : `${sim.simulatedTotal}/26 MBs`

  return (
    <CollapsibleV56Card
      title={`${profile.displayName} · Eagle Palm Simulator`}
      subtitle="Instant Eagle BOR Palms, 5-badge blocks beyond 21 & Bronze / Gold / Silver pin combination"
      badge={badgeText}
      icon={<Award className="w-4 h-4" />}
    >
      <div className="rounded-2xl bg-forest-900 text-white p-4 space-y-1.5">
        <div className="text-[11px] font-extrabold uppercase tracking-wider text-gold-300">
          Official Pin Wearing Combination (Fewest Devices Rule)
        </div>
        <div className="text-base sm:text-lg font-extrabold">{sim.pins.label}</div>
        <p className="text-xs text-forest-100/90">
          {sim.completed} completed in Scoutbook Plus
          {whatIfExtra > 0 ? ` + ${whatIfExtra} simulated = ${sim.simulatedTotal} total` : ''} ·{' '}
          <strong>{sim.needed}</strong> more badge(s) to reach {sim.nextTarget} MB Palm
        </p>
        {sim.instantPalms > 0 && (
          <p className="text-xs font-bold text-gold-300 pt-1">
            Instant Eagle BOR Rule: {sim.instantPalms} Palm(s) eligible immediately at Eagle Board of Review (zero 3-month wait)!
          </p>
        )}
      </div>

      <div className="rounded-2xl surface-muted p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-extrabold text-[var(--ink-primary)]">
            What-If Extra Merit Badges (+{whatIfExtra})
          </div>
          <div className="text-[11px] text-[var(--ink-secondary)]">
            {sim.inProgress} currently In-Progress in {profile.displayName}&apos;s Scoutbook Plus binder
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSaveSettings({ [extraKey]: String(Math.max(0, whatIfExtra - 1)) })}
            className="p-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] hover:bg-[var(--surface-muted)]"
            aria-label="Decrease simulated badges"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <span className="text-sm font-extrabold tabular-nums w-10 text-center">+{whatIfExtra}</span>
          <button
            type="button"
            onClick={() => onSaveSettings({ [extraKey]: String(Math.min(30, whatIfExtra + 1)) })}
            className="p-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] hover:bg-[var(--surface-muted)]"
            aria-label="Increase simulated badges"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {sim.inProgress > 0 && (
          <button
            type="button"
            onClick={() => onSaveSettings({ [extraKey]: String(sim.inProgress) })}
            className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-bold hover:bg-[var(--surface-muted)]"
          >
            Simulate +{sim.inProgress} In-Progress
          </button>
        )}
        <button
          type="button"
          onClick={() =>
            onSaveSettings({
              [extraKey]: String(Math.min(30, Math.max(0, sim.nextTarget - sim.completed))),
            })
          }
          className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-bold hover:bg-[var(--surface-muted)]"
        >
          Jump to {sim.nextTarget} MBs
        </button>
        {whatIfExtra > 0 && (
          <button
            type="button"
            onClick={() => onSaveSettings({ [extraKey]: '0' })}
            className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-bold text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]"
          >
            Reset (0)
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {sim.ladder.map((step) => (
          <div
            key={step.palmNum}
            className="rounded-2xl surface-muted p-3 flex items-center justify-between gap-2"
          >
            <div>
              <div className="text-xs font-extrabold text-[var(--ink-primary)]">
                {step.target} Merit Badges — Palm #{step.palmNum}
              </div>
              <div className="text-[11px] text-[var(--ink-secondary)]">Wear: {step.combo}</div>
            </div>
            <span
              className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold shrink-0 ${
                step.reachedActual
                  ? 'bg-emerald-700 text-white'
                  : step.reachedSim
                    ? 'bg-gold-500 text-forest-950'
                    : 'bg-[var(--surface-card)] text-[var(--ink-secondary)] border border-[var(--border-subtle)]'
              }`}
            >
              {step.reachedActual
                ? 'EARNED'
                : step.reachedSim
                  ? 'WHAT-IF'
                  : `${Math.max(0, step.target - sim.simulatedTotal)} left`}
            </span>
          </div>
        ))}
      </div>
    </CollapsibleV56Card>
  )
}

// ============================================================================
// 2. [SCOUTING -> KIDS] KITTATINNY LODGE #5 OA & NATIONAL OUTDOOR AWARDS
// ============================================================================

const DEFAULT_OA_LODGE = 'Kittatinny Lodge #5 · Hawk Mountain Council #528'
const FIRST_CLASS_PLUS = new Set(['first-class', 'star', 'life', 'eagle'])

function normalizeWebLodge(raw?: string): string {
  const trimmed = (raw || '').trim()
  if (!trimmed || /witauchsoman/i.test(trimmed)) return DEFAULT_OA_LODGE
  return trimmed
}

export function OaAndNationalOutdoorAwardsWebCard({
  selectedKid,
  settings,
  onSaveSettings,
}: {
  selectedKid: 'aubree' | 'chase'
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const profileKey = `scoutbookPlus_${selectedKid}_json`
  const profile = useMemo(
    () => parseProfile(settings[profileKey], selectedKid),
    [settings, profileKey, selectedKid]
  )
  const today = todayIso()

  const report = useMemo(() => {
    const isFirstClassPlus = profile.ranks.some(
      (r) =>
        FIRST_CLASS_PLUS.has(r.rankId) &&
        (r.status === 'EARNED' || r.status === 'AWARDED' || Boolean(r.earnedDateIso))
    )

    const tripsIn2Yr = profile.campingTrips.filter((c) => {
      if (!c.startDateIso) return true
      const ageDays = daysBetween(c.startDateIso, today)
      return ageDays >= 0 && ageDays <= 730
    })

    const manualSummerNights = Math.max(
      0,
      tripsIn2Yr
        .filter((c) => c.isLongTermSummerCamp)
        .reduce((s, c) => s + Math.max(0, c.tentNights || 0), 0) +
        (profile.manualSummerCampNightsAdjust || 0)
    )
    const hasLongTerm5Night =
      tripsIn2Yr.some((c) => {
        const total = Math.max(0, c.tentNights || 0) + Math.max(0, c.cabinNights || 0)
        return c.isLongTermSummerCamp && total >= 5
      }) || manualSummerNights >= 5
    const longTermCounted = hasLongTerm5Night ? 5 : 0
    const shortTermTent2Yr = Math.max(
      0,
      tripsIn2Yr
        .filter((c) => !c.isLongTermSummerCamp)
        .reduce((s, c) => s + Math.max(0, c.tentNights || 0), 0) +
        (profile.manualTentNightsAdjust || 0)
    )

    const qualifyingOaNights = longTermCounted + shortTermTent2Yr
    const oaRemaining = Math.max(0, 15 - qualifyingOaNights)
    const isOaEligible = isFirstClassPlus && hasLongTerm5Night && qualifyingOaNights >= 15

    const completedSet = new Set(
      profile.meritBadges
        .filter((m) => m.status === 'COMPLETED' || m.status === 'AWARDED')
        .flatMap((m) => [m.badgeId.toLowerCase(), m.badgeName.toLowerCase()])
    )
    const hasBadge = (...keys: string[]) =>
      keys.some((k) => Array.from(completedSet).some((v) => v === k || v.includes(k)))

    const loggedTent = profile.campingTrips.reduce((s, c) => s + Math.max(0, c.tentNights || 0), 0)
    const loggedCabin = profile.campingTrips.reduce((s, c) => s + Math.max(0, c.cabinNights || 0), 0)
    const totalCampingNights =
      Math.max(0, loggedTent + (profile.manualTentNightsAdjust || 0) + (profile.manualSummerCampNightsAdjust || 0)) +
      Math.max(0, loggedCabin + (profile.manualCabinNightsAdjust || 0))
    const hasCampingMb = hasBadge('camping')
    const campingEarned = isFirstClassPlus && hasCampingMb && totalCampingNights >= 25
    const campingGold = campingEarned && totalCampingNights >= 50 ? Math.floor((totalCampingNights - 25) / 25) : 0

    const totalHikeMiles = Math.max(
      0,
      Math.round(
        (profile.hikes.reduce((s, h) => s + Math.max(0, h.miles || 0), 0) +
          (profile.manualHikingMilesAdjust || 0)) *
          10
      ) / 10
    )
    const hasHikeMb = hasBadge('hiking', 'backpacking')
    const hikingEarned = isFirstClassPlus && hasHikeMb && totalHikeMiles >= 100
    const hikingGold = hikingEarned && totalHikeMiles >= 200 ? Math.floor((totalHikeMiles - 100) / 100) : 0

    const conservationHours = Math.max(
      0,
      Math.round(
        (profile.serviceProjects
          .filter((p) => p.isConservation)
          .reduce((s, p) => s + Math.max(0, p.hours || 0), 0) +
          (profile.manualConservationHoursAdjust || 0)) *
          10
      ) / 10
    )
    const hasConsMb = hasBadge(
      'environmental-science',
      'environmental science',
      'sustainability',
      'soil-and-water-conservation',
      'soil and water'
    )
    const consEarned = isFirstClassPlus && hasConsMb && conservationHours >= 25
    const consGold = consEarned && conservationHours >= 50 ? Math.floor((conservationHours - 25) / 25) : 0

    const segments = [
      {
        id: 'camping',
        title: 'NOA Camping Segment',
        reqBadge: 'Camping MB',
        hasBadge: hasCampingMb,
        current: totalCampingNights,
        target: 25,
        unit: 'nights',
        earned: campingEarned,
        gold: campingGold,
      },
      {
        id: 'hiking',
        title: 'NOA Hiking Segment',
        reqBadge: 'Hiking or Backpacking MB',
        hasBadge: hasHikeMb,
        current: totalHikeMiles,
        target: 100,
        unit: 'miles',
        earned: hikingEarned,
        gold: hikingGold,
      },
      {
        id: 'conservation',
        title: 'NOA Conservation Segment',
        reqBadge: 'Env. Science / Sustainability / Soil & Water MB',
        hasBadge: hasConsMb,
        current: conservationHours,
        target: 25,
        unit: 'hrs',
        earned: consEarned,
        gold: consGold,
      },
    ]

    const lodge = normalizeWebLodge(profile.oaLodgeName)
    const oaSummary = ['Candidate', 'Ordeal', 'Brotherhood', 'Vigil'].includes(profile.oaStatus)
      ? `Active Arrowman (${profile.oaStatus}) · ${lodge}`
      : isOaEligible
        ? `Election-Ready for Unit OA Election (${qualifyingOaNights}/15 qualifying 2-yr nights + First Class+)`
        : [
            !isFirstClassPlus ? 'Needs First Class rank' : '',
            !hasLongTerm5Night ? 'Needs 1 long-term camp (5+ nights)' : '',
            oaRemaining > 0 ? `Needs ${oaRemaining} more 2-yr camping night(s)` : '',
          ]
            .filter(Boolean)
            .join(' · ')

    return {
      lodge,
      isFirstClassPlus,
      hasLongTerm5Night,
      shortTermTent2Yr,
      qualifyingOaNights,
      isOaEligible,
      oaSummary,
      segments,
    }
  }, [profile, today])

  const earnedSegs = report.segments.filter((s) => s.earned).length
  const badgeText =
    report.isOaEligible || profile.oaStatus
      ? `OA Ready · ${earnedSegs}/3 NOA`
      : `OA ${report.qualifyingOaNights}/15n · ${earnedSegs}/3 NOA`

  return (
    <CollapsibleV56Card
      title={`${profile.displayName} · OA & National Outdoor Awards`}
      subtitle="Kittatinny Lodge #5 2-year 15-night election rule + NOA Camping, Hiking & Conservation"
      badge={badgeText}
      icon={<Compass className="w-4 h-4" />}
    >
      <div
        className={`rounded-2xl p-4 space-y-1.5 ${
          report.isOaEligible || profile.oaStatus
            ? 'bg-forest-900 text-white'
            : 'surface-muted text-[var(--ink-primary)]'
        }`}
      >
        <div
          className={`text-[11px] font-extrabold uppercase tracking-wider ${
            report.isOaEligible || profile.oaStatus ? 'text-gold-300' : 'text-forest-800 dark:text-gold-300'
          }`}
        >
          Order of the Arrow · {report.lodge}
        </div>
        <div className="text-sm sm:text-base font-extrabold">{report.oaSummary}</div>
        <p
          className={`text-xs ${
            report.isOaEligible || profile.oaStatus ? 'text-forest-100/90' : 'text-[var(--ink-secondary)]'
          }`}
        >
          First Class+: <strong>{report.isFirstClassPlus ? 'Yes' : 'Not yet'}</strong> · 5-Night Long-Term Camp (2 yr):{' '}
          <strong>{report.hasLongTerm5Night ? 'Yes (5n)' : 'No (0n)'}</strong> · Short-Term Tent Nights (2 yr):{' '}
          <strong>{report.shortTermTent2Yr}n</strong> · Total Qualifying:{' '}
          <strong>{report.qualifyingOaNights}/15 nights</strong>
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { code: '', label: 'Pre-Election' },
          { code: 'Candidate', label: 'Candidate' },
          { code: 'Ordeal', label: 'Ordeal' },
          { code: 'Brotherhood', label: 'Brotherhood' },
          { code: 'Vigil', label: 'Vigil' },
        ].map((opt) => (
          <button
            key={opt.label}
            type="button"
            onClick={() => {
              const updated: WebScoutbookYouthProfile = {
                ...profile,
                oaStatus: opt.code,
                oaLodgeName: normalizeWebLodge(profile.oaLodgeName),
              }
              onSaveSettings({ [profileKey]: JSON.stringify(updated) })
            }}
            className={`px-3 py-1.5 rounded-full text-xs font-extrabold transition-colors ${
              profile.oaStatus === opt.code
                ? 'bg-forest-800 text-gold-300'
                : 'border border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]'
            }`}
          >
            OA: {opt.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {report.segments.map((seg) => {
          const pct = Math.min(100, Math.round((seg.current / seg.target) * 100))
          return (
            <div key={seg.id} className="rounded-2xl surface-muted p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[var(--ink-primary)]">{seg.title}</span>
                <span
                  className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                    seg.earned
                      ? 'bg-emerald-700 text-white'
                      : 'bg-[var(--surface-card)] text-[var(--ink-secondary)]'
                  }`}
                >
                  {seg.earned
                    ? seg.gold > 0
                      ? `EARNED + ${seg.gold} Gold`
                      : 'EARNED'
                    : `${seg.current}/${seg.target} ${seg.unit}`}
                </span>
              </div>
              <div className="h-2 rounded-full bg-[var(--surface-card)] overflow-hidden">
                <div
                  className="h-full bg-forest-700 dark:bg-gold-400 transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="text-[11px] text-[var(--ink-secondary)]">
                {seg.reqBadge}: <strong>{seg.hasBadge ? 'Completed ✓' : 'Needed'}</strong>
              </div>
            </div>
          )
        })}
      </div>
    </CollapsibleV56Card>
  )
}

// ============================================================================
// 3. [SCOUTING -> 18 BADGES] MULTI-SCOUT MIDWAY / TROOP WORKSHOP MODE
// ============================================================================

interface WebWorkshopScoutEntry {
  id: string
  scoutName: string
  troopNumber: string
  completedReqPipe: string
  notes: string
}

interface WebMultiScoutWorkshopRoster {
  id: string
  workshopTitle: string
  badgeId: string
  badgeName: string
  dateIso: string
  location: string
  twoDeepAdultPartner: string
  reqColumnsPipe: string
  scouts: WebWorkshopScoutEntry[]
}

function parseWorkshopRosters(raw?: string): WebMultiScoutWorkshopRoster[] {
  if (!raw) return []
  try {
    const arr = JSON.parse(raw)
    return Array.isArray(arr) ? arr : []
  } catch {
    return []
  }
}

export function MultiScoutWorkshopModeWebCard({
  meritBadges,
  settings,
  onSaveSettings,
  onPushToTrackedScout,
}: {
  meritBadges: MeritBadge[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
  onPushToTrackedScout?: (payload: Omit<ScoutProgress, 'id' | 'updated_at'>) => Promise<void>
}) {
  const rosters = useMemo(
    () => parseWorkshopRosters(settings.v56WorkshopRosters),
    [settings.v56WorkshopRosters]
  )
  const [selectedId, setSelectedId] = useState('')
  const [showCreate, setShowCreate] = useState(rosters.length === 0)
  const [title, setTitle] = useState('Frontier Merit Badge Midway')
  const [badgeId, setBadgeId] = useState(meritBadges[0]?.id || 'first-aid')
  const [dateIso, setDateIso] = useState(todayIso())
  const [location, setLocation] = useState('Hawk Mountain / Frontier Workshop (Two-Deep)')
  const [twoDeepAdult, setTwoDeepAdult] = useState('2nd Registered Adult / Unit Leader On-Site')
  const [reqColsInput, setReqColsInput] = useState('Req 1, Req 2, Req 3, Req 4, Req 5')
  const [scoutName, setScoutName] = useState('')
  const [scoutTroop, setScoutTroop] = useState('Troop ')
  const [copiedMsg, setCopiedMsg] = useState('')

  const activeRoster = rosters.find((r) => r.id === selectedId) || rosters[0] || null

  const saveRosters = async (next: WebMultiScoutWorkshopRoster[]) => {
    await onSaveSettings({ v56WorkshopRosters: JSON.stringify(next) })
  }

  const reqCols = useMemo(() => {
    if (!activeRoster) return ['Req 1', 'Req 2', 'Req 3', 'Req 4']
    const cols = (activeRoster.reqColumnsPipe || '')
      .split('||')
      .map((s) => s.trim())
      .filter(Boolean)
    return cols.length ? cols : ['Req 1', 'Req 2', 'Req 3', 'Req 4']
  }, [activeRoster])

  const copyText = async (label: string, text: string) => {
    await navigator.clipboard?.writeText(text)
    setCopiedMsg(label)
    setTimeout(() => setCopiedMsg(''), 2200)
  }

  return (
    <CollapsibleV56Card
      title="Multi-Scout Midway & Troop Workshop Mode"
      subtitle="Group requirement matrix for up to 20 Scouts + 1-tap YPT Advancement Chair & Scoutbook CSV export"
      badge={`${rosters.length} Workshop(s)`}
      icon={<Users className="w-4 h-4" />}
    >
      <div className="flex flex-wrap items-center gap-2">
        {rosters.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => setSelectedId(r.id)}
            className={`px-3 py-1.5 rounded-full text-xs font-extrabold transition-colors ${
              activeRoster?.id === r.id
                ? 'bg-forest-800 text-gold-300'
                : 'border border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]'
            }`}
          >
            {r.badgeName} · {r.scouts.length} Scouts
          </button>
        ))}
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="px-3 py-1.5 rounded-full text-xs font-extrabold border border-[var(--border-subtle)] hover:bg-[var(--surface-muted)]"
        >
          {showCreate ? 'Close New' : '+ New Workshop'}
        </button>
      </div>

      {(showCreate || rosters.length === 0) && (
        <div className="rounded-2xl surface-muted p-4 space-y-3">
          <div className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
            Create Group Merit Badge Workshop
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Workshop Title"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
            <select
              value={badgeId}
              onChange={(e) => setBadgeId(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            >
              {meritBadges.map((mb) => (
                <option key={mb.id} value={mb.id}>
                  {mb.name}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={dateIso}
              onChange={(e) => setDateIso(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Location"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={twoDeepAdult}
              onChange={(e) => setTwoDeepAdult(e.target.value)}
              placeholder="YPT Two-Deep Registered Adult Partner"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={reqColsInput}
              onChange={(e) => setReqColsInput(e.target.value)}
              placeholder="Requirements (e.g. Req 1, Req 2, Req 5a)"
              className="flex-1 min-w-[200px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
            <button
              type="button"
              onClick={async () => {
                const mb = meritBadges.find((b) => b.id === badgeId)
                const pipe = reqColsInput
                  .split(/,|\|\|/)
                  .map((s) => s.trim())
                  .filter(Boolean)
                  .join('||')
                const created: WebMultiScoutWorkshopRoster = {
                  id: `ws-${Date.now()}`,
                  workshopTitle: title.trim() || 'Merit Badge Workshop',
                  badgeId,
                  badgeName: mb?.name || 'First Aid',
                  dateIso,
                  location: location.trim(),
                  twoDeepAdultPartner: twoDeepAdult.trim(),
                  reqColumnsPipe: pipe || 'Req 1||Req 2||Req 3||Req 4',
                  scouts: [],
                }
                await saveRosters([created, ...rosters])
                setSelectedId(created.id)
                setShowCreate(false)
              }}
              className="px-4 py-2 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-extrabold"
            >
              Start Workshop Roster
            </button>
          </div>
        </div>
      )}

      {activeRoster && (
        <div className="space-y-3">
          <div className="rounded-2xl bg-forest-900 text-white p-4 flex items-start justify-between gap-3">
            <div>
              <div className="text-sm font-extrabold">
                {activeRoster.badgeName} · {activeRoster.workshopTitle}
              </div>
              <div className="text-xs text-forest-100/90 mt-0.5">
                {activeRoster.dateIso} · {activeRoster.location} · YPT Partner:{' '}
                {activeRoster.twoDeepAdultPartner}
              </div>
            </div>
            <button
              type="button"
              onClick={() => saveRosters(rosters.filter((r) => r.id !== activeRoster.id))}
              className="p-1.5 text-gold-300 hover:text-red-300"
              title="Remove workshop"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={scoutName}
              onChange={(e) => setScoutName(e.target.value)}
              placeholder="Scout First Name + Initial..."
              className="flex-1 min-w-[160px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={scoutTroop}
              onChange={(e) => setScoutTroop(e.target.value)}
              placeholder="Troop #"
              className="w-32 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
            <button
              type="button"
              onClick={async () => {
                if (!scoutName.trim()) return
                const entry: WebWorkshopScoutEntry = {
                  id: `sc-${Date.now()}`,
                  scoutName: scoutName.trim(),
                  troopNumber: scoutTroop.trim(),
                  completedReqPipe: '',
                  notes: '',
                }
                const updated = { ...activeRoster, scouts: [...activeRoster.scouts, entry] }
                await saveRosters(rosters.map((r) => (r.id === activeRoster.id ? updated : r)))
                setScoutName('')
              }}
              className="px-3.5 py-2 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-extrabold"
            >
              + Add Scout
            </button>
          </div>

          {activeRoster.scouts.length > 0 && (
            <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)]">
              <table className="w-full text-xs">
                <thead className="bg-[var(--surface-muted)]">
                  <tr>
                    <th className="text-left px-3 py-2 font-extrabold">Scout (Troop)</th>
                    {reqCols.map((req) => (
                      <th key={req} className="px-2 py-2 text-center">
                        <button
                          type="button"
                          onClick={async () => {
                            const allHave = activeRoster.scouts.every((s) =>
                              s.completedReqPipe.split('||').includes(req)
                            )
                            const updatedScouts = activeRoster.scouts.map((s) => {
                              const set = new Set(
                                s.completedReqPipe.split('||').map((x) => x.trim()).filter(Boolean)
                              )
                              if (allHave) set.delete(req)
                              else set.add(req)
                              return { ...s, completedReqPipe: Array.from(set).join('||') }
                            })
                            await saveRosters(
                              rosters.map((r) =>
                                r.id === activeRoster.id ? { ...activeRoster, scouts: updatedScouts } : r
                              )
                            )
                          }}
                          className="px-2 py-1 rounded-lg bg-[var(--surface-card)] border border-[var(--border-subtle)] font-extrabold hover:border-forest-600"
                          title="Toggle this requirement for all Scouts"
                        >
                          {req}
                        </button>
                      </th>
                    ))}
                    <th className="px-3 py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {activeRoster.scouts.map((sc) => {
                    const doneSet = new Set(
                      sc.completedReqPipe.split('||').map((x) => x.trim()).filter(Boolean)
                    )
                    const isComplete = reqCols.every((c) => doneSet.has(c))
                    return (
                      <tr key={sc.id}>
                        <td className="px-3 py-2 font-semibold">
                          <div>{sc.scoutName}</div>
                          <div className="text-[10px] text-[var(--ink-secondary)]">
                            {sc.troopNumber || 'Troop'} ·{' '}
                            {isComplete ? 'COMPLETE' : `${doneSet.size}/${reqCols.length} signed`}
                          </div>
                        </td>
                        {reqCols.map((req) => {
                          const checked = doneSet.has(req)
                          return (
                            <td key={req} className="px-2 py-2 text-center">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={async () => {
                                  const nextSet = new Set(doneSet)
                                  if (checked) nextSet.delete(req)
                                  else nextSet.add(req)
                                  const updatedScouts = activeRoster.scouts.map((s) =>
                                    s.id === sc.id
                                      ? { ...s, completedReqPipe: Array.from(nextSet).join('||') }
                                      : s
                                  )
                                  await saveRosters(
                                    rosters.map((r) =>
                                      r.id === activeRoster.id
                                        ? { ...activeRoster, scouts: updatedScouts }
                                        : r
                                    )
                                  )
                                }}
                                className="rounded accent-forest-700 w-4 h-4 cursor-pointer"
                              />
                            </td>
                          )
                        })}
                        <td className="px-3 py-2 text-right space-x-1.5">
                          {onPushToTrackedScout && (
                            <button
                              type="button"
                              onClick={() =>
                                onPushToTrackedScout({
                                  badge_id: activeRoster.badgeId,
                                  scout_name: sc.scoutName,
                                  troop: sc.troopNumber,
                                  status: isComplete ? 'Blue Card Ready' : 'Counseling',
                                  prereqs_done: [],
                                  notes: `${activeRoster.workshopTitle} (${activeRoster.dateIso}): Signed ${Array.from(doneSet).join(', ') || 'Attendance'}`,
                                })
                              }
                              className="px-2 py-1 rounded-lg border border-[var(--border-subtle)] text-[11px] font-bold hover:bg-[var(--surface-muted)]"
                            >
                              → Blue Card
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              const updated = {
                                ...activeRoster,
                                scouts: activeRoster.scouts.filter((s) => s.id !== sc.id),
                              }
                              await saveRosters(
                                rosters.map((r) => (r.id === activeRoster.id ? updated : r))
                              )
                            }}
                            className="p-1 text-[var(--ink-secondary)] hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5 inline" />
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const complete = activeRoster.scouts.filter((s) => {
                  const set = new Set(s.completedReqPipe.split('||').filter(Boolean))
                  return reqCols.every((c) => set.has(c))
                })
                const partial = activeRoster.scouts.filter((s) => !complete.includes(s))
                const lines = [
                  '=== MERIT BADGE WORKSHOP SIGN-OFF SUMMARY (YPT TWO-DEEP) ===',
                  `Event: ${activeRoster.workshopTitle}`,
                  `Merit Badge: ${activeRoster.badgeName} | Date: ${activeRoster.dateIso}`,
                  `Location: ${activeRoster.location}`,
                  `Counselor: Chad Geist (Frontier District · Hawk Mountain Council #528)`,
                  `YPT Two-Deep Adult Present: ${activeRoster.twoDeepAdultPartner}`,
                  '',
                  `COMPLETED BLUE CARDS (${complete.length}):`,
                  ...(complete.length
                    ? complete.map(
                        (s) => `  • ${s.scoutName} (${s.troopNumber || 'Troop'}) — COMPLETE (${reqCols.join(', ')})`
                      )
                    : ['  • None yet']),
                  '',
                  `PARTIAL BLUE CARDS (${partial.length}):`,
                  ...(partial.length
                    ? partial.map((s) => {
                        const set = new Set(s.completedReqPipe.split('||').filter(Boolean))
                        const done = reqCols.filter((c) => set.has(c))
                        const open = reqCols.filter((c) => !set.has(c))
                        return `  • ${s.scoutName} (${s.troopNumber || 'Troop'}) — Signed: ${done.join(', ') || 'Attendance'} | Remaining: ${open.join(', ')}`
                      })
                    : ['  • None']),
                  '',
                  'Please CC parent/guardian and unit leader on all replies per Scouting America YPT.',
                ]
                copyText('YPT Summary', lines.join('\n'))
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-extrabold"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy YPT Advancement Chair Summary
            </button>

            <button
              type="button"
              onClick={() => {
                const esc = (v: string) => `"${(v || '').replace(/"/g, '""')}"`
                const rows = [
                  'Scout Name,Troop,Merit Badge,Date,Status,Signed Requirements,Remaining Requirements',
                  ...activeRoster.scouts.map((s) => {
                    const set = new Set(s.completedReqPipe.split('||').filter(Boolean))
                    const done = reqCols.filter((c) => set.has(c))
                    const open = reqCols.filter((c) => !set.has(c))
                    return [
                      esc(s.scoutName),
                      esc(s.troopNumber),
                      esc(activeRoster.badgeName),
                      esc(activeRoster.dateIso),
                      esc(open.length === 0 ? 'Completed' : 'Partial'),
                      esc(done.join('; ')),
                      esc(open.join('; ')),
                    ].join(',')
                  }),
                ]
                copyText('Scoutbook CSV', rows.join('\n'))
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-extrabold hover:bg-[var(--surface-muted)]"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy Scoutbook CSV
            </button>

            {copiedMsg && (
              <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                ✓ Copied {copiedMsg}
              </span>
            )}
          </div>
        </div>
      )}
    </CollapsibleV56Card>
  )
}

// ============================================================================
// 4. [SCOUTING -> 18 BADGES] PER-BADGE COUNSELOR TEACHING NOTES & BERKS HOOKS
// ============================================================================

const BERKS_BADGE_GUIDES_18: Record<
  string,
  { localHook: string; prompt: string; gear: string }
> = {
  'first-aid': {
    localHook:
      'Trail ankle/bleeding triage at French Creek State Park or Hay Creek where EMS response takes 15–25 minutes; practical CCMA wound-care & infection-control habits (Zero-PHI).',
    prompt:
      'If a patrol mate slips on wet rocks 2 miles down Hopewell Trail, what are your first 60 seconds of scene safety and primary assessment?',
    gear: 'Patrol first-aid kit, SAM splint, triangular cravats, trauma gauze, nitrile gloves, CPR pocket mask',
  },
  'emergency-preparedness': {
    localHook:
      'Schuylkill River flood zones around Birdsboro/Douglassville, PA winter ice-storm power outages, and Berks County DES alert mobilization.',
    prompt:
      'If an ice storm knocks out power in Birdsboro for 72 hours in January, how does your family heat, hydrate, and check on older neighbors?',
    gear: '72-hour family go-bag, NOAA weather radio, headlamp, local Berks evacuation & rally-point map',
  },
  lifesaving: {
    localHook:
      'Reach-Throw-Row-Go rescue ladder at Hawk Mountain Scout Reservation waterfront or local community pool.',
    prompt:
      'Why do trained rescuers always try Reach and Throw before entering the water — even when they are strong swimmers?',
    gear: 'Throw bag / ring buoy, rescue tube, reaching pole, BSA Safe Swim Defense & Buddy Board visual',
  },
  'personal-fitness': {
    localHook:
      'Connecting 12-week progressive logs to spring/fall Berks youth sports conditioning or hiking Blue Mountain / Pinnacle trails.',
    prompt:
      'Which baseline number changed the most between Week 1 and Week 12, and what habit kept you consistent on busy school weeks?',
    gear: 'Stopwatch, sit-and-reach tape measure, 12-week fitness log template, MyPlate nutrition guide',
  },
  communication: {
    localHook:
      'Attending a Birdsboro Borough Council or Daniel Boone / Twin Valley School Board meeting (Req 5) and scripting a Troop Court of Honor (Req 8).',
    prompt:
      'At the public meeting you attended, how did the strongest speaker make their point respectfully in under 3 minutes?',
    gear: 'Sample Court of Honor emcee script, 5-minute speech timer cards, public-meeting note sheet',
  },
  'family-life': {
    localHook:
      'Building a 90-day chore routine that genuinely helps parents during busy sports/clinic weeks and running a Sunday Family Meeting.',
    prompt:
      'What was one family project where working together went smoother than expected — and one chore that took real discipline for 90 days?',
    gear: '90-day duty tracker sheet, sample family council agenda card',
  },
  'healthcare-professions': {
    localHook:
      'Outpatient care team walkthrough (CCMA, RN, PA-C, NP, MD/DO, Mohs histotech) across PA specialty clinics — 100% Zero-PHI career exploration.',
    prompt:
      'How many different healthcare professionals contribute to a single clinic visit before and after the physician walks into the exam room?',
    gear: 'Blood pressure cuff & stethoscope, unopened sterile tray visual, PA healthcare licensing chart',
  },
  'disabilities-awareness': {
    localHook:
      'People-first respectful language and hands-on ADA ramp, doorway, and restroom accessibility audit at a Berks school, church, or meeting hall.',
    prompt:
      'What barrier did you spot in a building you walk into every week that you had never noticed before your accessibility audit?',
    gear: 'Tape measure for ADA 32"/36" doorway & ramp checks, accessibility audit worksheet',
  },
  athletics: {
    localHook:
      'Tying BICYFL youth football, baseball, softball, or track conditioning into structured 4-month improvement benchmarks.',
    prompt:
      "How do proper warmup, hydration, and sportsmanship show leadership when a game isn't going your team's way?",
    gear: 'Agility cones, stopwatch, 4-month progressive athletic training log',
  },
  'artificial-intelligence': {
    localHook:
      'How AI models predict tokens, spotting hallucinations with primary sources, school academic honesty, and keeping youth/Scout PII private.',
    prompt:
      'Where did an AI tool save time in your project — and where did you catch it confidently making something up that you had to verify?',
    gear: 'Offline prompt-verification comparison cards, privacy/PII redaction checklist',
  },
  astronomy: {
    localHook:
      'Dark-sky stargazing at French Creek State Park / Hopewell Furnace or Blue Mountain ridge away from Reading/422 glare.',
    prompt:
      "How do you use the Big Dipper's pointer stars to find Polaris and orient yourself without a compass at camp?",
    gear: 'Red-lens night flashlight, planisphere star wheel, binoculars, 4-night Moon phase sketch cards',
  },
  'space-exploration': {
    localHook:
      'NAR Model Rocket Safety Code check & wind-drift recovery setup on an open Berks field, plus Artemis & GPS satellite applications.',
    prompt:
      'Why does a model rocket need its center of pressure behind its center of gravity before you ever press the launch button?',
    gear: 'Demo model rocket cutaway, NAR Safety Code checklist',
  },
  'competitive-gaming': {
    localHook:
      "Shot-calling teamwork, handling 'tilt' with Scout Law sportsmanship, healthy sleep/homework guardrails, and online Personal Safety.",
    prompt:
      'How is calm callout communication in a close match similar to leading a patrol when dinner is running late in the rain?',
    gear: 'Healthy play & screen-balance planner, team comms & sportsmanship rubric',
  },
  geocaching: {
    localHook:
      'Lat/Lon waypoint navigation and Cache In Trash Out (CITO) stewardship at French Creek State Park, Antietam Lake, or Schuylkill River Trail.',
    prompt:
      'Why does Leave No Trace matter when 50 geocachers look for the same hidden container off a wooded trail?',
    gear: 'Sample ammo-can / bison-tube cache containers, waterproof logbook, GPS / compass, CITO bags',
  },
  journalism: {
    localHook:
      "Covering a Frontier District Camporee, Borough event, or game using 5 W's, primary quotes, and Reading/Berks local newsroom standards.",
    prompt:
      'What is the difference between a verified eyewitness fact, an attributed quote, and an editorial opinion?',
    gear: 'Reporter steno pad, inverted-pyramid lead worksheet, local print/digital article samples',
  },
  music: {
    localHook:
      'Connecting school concert/marching band rehearsals, bugling at camp colors, or leading a campfire song for Req 3 & Req 4.',
    prompt:
      'When teaching a rhythm or song to younger Scouts, how do you break it down so everyone joins in confidently?',
    gear: 'Metronome / tuner, instrument family chart, troop campfire song sheet',
  },
  'american-labor': {
    localHook:
      'From Hopewell Furnace ironworkers and Reading Railroad shops to modern PA skilled trades, healthcare safety (OSHA), and fair workplace standards.',
    prompt:
      'How did workplace safety rules we take for granted today — like eye protection, break times, and youth hour limits — come into law?',
    gear: 'Hopewell/Reading industrial timeline card, OSHA PPE examples, interview question guide',
  },
  'truck-transportation': {
    localHook:
      "I-78, US-422, US-222, and PA Turnpike distribution hubs across Berks & Lehigh Valley — supply chains, CDL pre-trip checks, and tractor-trailer 'No-Zone' blind spots.",
    prompt:
      "When you start driving on US-422 or I-78, where are the four 'No-Zone' blind spots around an 80,000-lb tractor-trailer?",
    gear: 'Tractor-trailer No-Zone diagram, PA freight corridor map, sample pre-trip inspection checklist',
  },
}

interface WebCustomBadgeNote {
  badgeId: string
  customTalkingPoints: string
  demoGearChecklist: string
  favoriteLocalSpot: string
}

export function BadgeCounselorTeachingNotesWebCard({
  meritBadges,
  settings,
  onSaveSettings,
}: {
  meritBadges: MeritBadge[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const [selectedBadgeId, setSelectedBadgeId] = useState(meritBadges[0]?.id || 'first-aid')
  const [savedToast, setSavedToast] = useState(false)

  const notesMap = useMemo(() => {
    const map = new Map<string, WebCustomBadgeNote>()
    try {
      const arr = JSON.parse(settings.v56BadgeTeachingNotes || '[]')
      if (Array.isArray(arr)) {
        arr.forEach((n: WebCustomBadgeNote) => {
          if (n?.badgeId) map.set(n.badgeId, n)
        })
      }
    } catch {
      // ignore invalid JSON
    }
    return map
  }, [settings.v56BadgeTeachingNotes])

  const activeBadge = meritBadges.find((b) => b.id === selectedBadgeId) || meritBadges[0]
  const guide = BERKS_BADGE_GUIDES_18[selectedBadgeId] || BERKS_BADGE_GUIDES_18['first-aid']
  const curCustom = notesMap.get(selectedBadgeId)

  const [talkingPoints, setTalkingPoints] = useState(curCustom?.customTalkingPoints || '')
  const [demoGear, setDemoGear] = useState(curCustom?.demoGearChecklist || '')
  const [localSpot, setLocalSpot] = useState(curCustom?.favoriteLocalSpot || '')

  const switchBadge = (bid: string) => {
    setSelectedBadgeId(bid)
    const c = notesMap.get(bid)
    setTalkingPoints(c?.customTalkingPoints || '')
    setDemoGear(c?.demoGearChecklist || '')
    setLocalSpot(c?.favoriteLocalSpot || '')
  }

  return (
    <CollapsibleV56Card
      title="Counselor Teaching Notes & Berks County Hooks"
      subtitle="Local Birdsboro / Hawk Mountain #528 examples, discussion prompts & demo gear across your 18 badges"
      badge="18 Local Guides"
      icon={<BookOpen className="w-4 h-4" />}
    >
      <div className="flex flex-wrap gap-1.5">
        {meritBadges.map((mb) => {
          const hasCustom = Boolean(notesMap.get(mb.id)?.customTalkingPoints)
          return (
            <button
              key={mb.id}
              type="button"
              onClick={() => switchBadge(mb.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                selectedBadgeId === mb.id
                  ? 'bg-forest-800 text-gold-300'
                  : 'border border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]'
              }`}
            >
              {hasCustom ? `★ ${mb.name}` : mb.name}
            </button>
          )
        })}
      </div>

      <div className="rounded-2xl bg-forest-900 text-white p-4 space-y-2">
        <div className="text-[11px] font-extrabold uppercase tracking-wider text-gold-300">
          {activeBadge?.name || selectedBadgeId} · Berks County &amp; Hawk Mountain #528 Hook
        </div>
        <p className="text-xs sm:text-sm text-forest-50">{guide.localHook}</p>
        <p className="text-xs text-gold-300 font-semibold pt-1 border-t border-white/15">
          Scout Opening Question: &ldquo;{guide.prompt}&rdquo;
        </p>
        <p className="text-xs text-forest-100/85">Suggested Tabletop Gear: {guide.gear}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <input
          type="text"
          value={talkingPoints}
          onChange={(e) => setTalkingPoints(e.target.value)}
          placeholder="My personal counselor talking points / common pitfalls..."
          className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
        />
        <input
          type="text"
          value={demoGear}
          onChange={(e) => setDemoGear(e.target.value)}
          placeholder="My Demo Tote / Gear to Pack"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
        />
        <input
          type="text"
          value={localSpot}
          onChange={(e) => setLocalSpot(e.target.value)}
          placeholder="Favorite Local Berks Spot / Venue"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
        />
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={async () => {
            const next = new Map(notesMap)
            next.set(selectedBadgeId, {
              badgeId: selectedBadgeId,
              customTalkingPoints: talkingPoints.trim(),
              demoGearChecklist: demoGear.trim(),
              favoriteLocalSpot: localSpot.trim(),
            })
            const arr = Array.from(next.values()).filter(
              (n) => n.customTalkingPoints || n.demoGearChecklist || n.favoriteLocalSpot
            )
            await onSaveSettings({ v56BadgeTeachingNotes: JSON.stringify(arr) })
            setSavedToast(true)
            setTimeout(() => setSavedToast(false), 2000)
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-extrabold"
        >
          <Check className="w-3.5 h-3.5" />
          Save Counselor Notes
        </button>
        {savedToast && (
          <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
            ✓ Saved {activeBadge?.name} Notes
          </span>
        )}
      </div>
    </CollapsibleV56Card>
  )
}

// ============================================================================
// 5. [SCOUTING -> FRONTIER] ASSIGNED UNITS KEY-3 DIRECTORY & CHARTER RENEWAL
// ============================================================================

interface WebFrontierUnitKey3 {
  id: string
  unitName: string
  charteredOrg: string
  charterRenewalYm: string
  unitLeaderName: string
  unitLeaderPhone: string
  unitLeaderEmail: string
  committeeChairName: string
  committeeChairPhone: string
  committeeChairEmail: string
  corName: string
  corPhone: string
  corEmail: string
  completedStepsPipe: string
  notes: string
}

const RENEWAL_STEPS_5 = [
  { id: 'ypt_current', label: '100% Registered Adults YPT Current Through Renewal' },
  { id: 'key3_myscouting', label: 'Key-3 Active & Verified in my.Scouting' },
  { id: 'roster_audit', label: 'Youth & Adult Roster / Fee Inventory Audited' },
  { id: 'unit_health_plan', label: 'Commissioner Unit Health Check Logged' },
  { id: 'submitted_ontime', label: 'Annual Charter Renewal Submitted & Approved' },
]

export function FrontierKey3AndCharterRenewalWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const units = useMemo<WebFrontierUnitKey3[]>(() => {
    try {
      const arr = JSON.parse(settings.v56FrontierKey3Units || '[]')
      return Array.isArray(arr) ? arr : []
    } catch {
      return []
    }
  }, [settings.v56FrontierKey3Units])

  const [showAdd, setShowAdd] = useState(units.length === 0)
  const [unitName, setUnitName] = useState('')
  const [charteredOrg, setCharteredOrg] = useState('')
  const [renewalYm, setRenewalYm] = useState('2027-02')
  const [smName, setSmName] = useState('')
  const [smPhone, setSmPhone] = useState('')
  const [smEmail, setSmEmail] = useState('')
  const [ccName, setCcName] = useState('')
  const [ccPhone, setCcPhone] = useState('')
  const [ccEmail, setCcEmail] = useState('')
  const [corName, setCorName] = useState('')
  const [corPhone, setCorPhone] = useState('')
  const [corEmail, setCorEmail] = useState('')

  const saveUnits = async (next: WebFrontierUnitKey3[]) => {
    await onSaveSettings({ v56FrontierKey3Units: JSON.stringify(next) })
  }

  return (
    <CollapsibleV56Card
      title="Assigned Units Key-3 & Charter Renewal"
      subtitle="Frontier District SM/CM, Committee Chair & COR directory + 5-step annual renewal checklist"
      badge={`${units.length} Unit(s)`}
      icon={<Shield className="w-4 h-4" />}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-extrabold text-[var(--ink-secondary)]">
          Assigned Frontier Units ({units.length})
        </span>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-extrabold hover:bg-[var(--surface-muted)]"
        >
          {showAdd ? 'Close Form' : '+ Add Assigned Unit'}
        </button>
      </div>

      {showAdd && (
        <div className="rounded-2xl surface-muted p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={unitName}
              onChange={(e) => setUnitName(e.target.value)}
              placeholder="Unit (e.g. Troop 595 / Pack 595)"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={charteredOrg}
              onChange={(e) => setCharteredOrg(e.target.value)}
              placeholder="Chartered Organization"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
            <input
              type="month"
              value={renewalYm}
              onChange={(e) => setRenewalYm(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={smName}
              onChange={(e) => setSmName(e.target.value)}
              placeholder="Unit Leader (SM/CM) Name"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
            />
            <input
              type="tel"
              value={smPhone}
              onChange={(e) => setSmPhone(e.target.value)}
              placeholder="SM/CM Phone"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
            />
            <input
              type="email"
              value={smEmail}
              onChange={(e) => setSmEmail(e.target.value)}
              placeholder="SM/CM Email"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={ccName}
              onChange={(e) => setCcName(e.target.value)}
              placeholder="Committee Chair Name"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
            />
            <input
              type="tel"
              value={ccPhone}
              onChange={(e) => setCcPhone(e.target.value)}
              placeholder="CC Phone"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
            />
            <input
              type="email"
              value={ccEmail}
              onChange={(e) => setCcEmail(e.target.value)}
              placeholder="CC Email"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={corName}
              onChange={(e) => setCorName(e.target.value)}
              placeholder="Chartered Org Rep (COR) Name"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
            />
            <input
              type="tel"
              value={corPhone}
              onChange={(e) => setCorPhone(e.target.value)}
              placeholder="COR Phone"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
            />
            <input
              type="email"
              value={corEmail}
              onChange={(e) => setCorEmail(e.target.value)}
              placeholder="COR Email"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
            />
          </div>

          <button
            type="button"
            onClick={async () => {
              if (!unitName.trim()) return
              const created: WebFrontierUnitKey3 = {
                id: `u-${Date.now()}`,
                unitName: unitName.trim(),
                charteredOrg: charteredOrg.trim(),
                charterRenewalYm: renewalYm.trim(),
                unitLeaderName: smName.trim(),
                unitLeaderPhone: smPhone.trim(),
                unitLeaderEmail: smEmail.trim(),
                committeeChairName: ccName.trim(),
                committeeChairPhone: ccPhone.trim(),
                committeeChairEmail: ccEmail.trim(),
                corName: corName.trim(),
                corPhone: corPhone.trim(),
                corEmail: corEmail.trim(),
                completedStepsPipe: '',
                notes: '',
              }
              await saveUnits([created, ...units])
              setUnitName('')
              setCharteredOrg('')
              setSmName(''); setSmPhone(''); setSmEmail('')
              setCcName(''); setCcPhone(''); setCcEmail('')
              setCorName(''); setCorPhone(''); setCorEmail('')
              setShowAdd(false)
            }}
            className="px-4 py-2 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-extrabold"
          >
            Save Unit Key-3 Directory
          </button>
        </div>
      )}

      <div className="space-y-3">
        {units.map((u) => {
          const doneSet = new Set(
            (u.completedStepsPipe || '').split('||').map((s) => s.trim()).filter(Boolean)
          )
          const groupEmails = [u.unitLeaderEmail, u.committeeChairEmail, u.corEmail]
            .map((e) => (e || '').trim())
            .filter((e) => e.includes('@'))
            .join(',')
          return (
            <div key={u.id} className="rounded-2xl surface-muted p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-extrabold text-[var(--ink-primary)]">
                    {u.unitName} · Renewal {u.charterRenewalYm || 'TBD'}
                  </div>
                  {u.charteredOrg && (
                    <div className="text-xs text-[var(--ink-secondary)]">{u.charteredOrg}</div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                      doneSet.size >= 5 ? 'bg-emerald-700 text-white' : 'bg-forest-900 text-gold-300'
                    }`}
                  >
                    {doneSet.size}/5 Steps
                  </span>
                  <button
                    type="button"
                    onClick={() => saveUnits(units.filter((x) => x.id !== u.id))}
                    className="p-1 text-[var(--ink-secondary)] hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                {[
                  { role: 'Unit Leader', name: u.unitLeaderName, phone: u.unitLeaderPhone, email: u.unitLeaderEmail },
                  { role: 'Committee Chair', name: u.committeeChairName, phone: u.committeeChairPhone, email: u.committeeChairEmail },
                  { role: 'COR', name: u.corName, phone: u.corPhone, email: u.corEmail },
                ].map((k) => (
                  <div key={k.role} className="rounded-xl bg-[var(--surface-card)] p-2.5 border border-[var(--border-subtle)]">
                    <div className="text-[10px] font-bold uppercase text-[var(--ink-secondary)]">{k.role}</div>
                    <div className="font-bold mt-0.5">{k.name || '—'}</div>
                    <div className="flex items-center gap-2 mt-1">
                      {k.phone && (
                        <a
                          href={`tel:${k.phone}`}
                          className="inline-flex items-center gap-1 text-[11px] text-forest-800 dark:text-gold-300 hover:underline"
                        >
                          <Phone className="w-3 h-3" /> Call
                        </a>
                      )}
                      {k.email && (
                        <a
                          href={`mailto:${k.email}`}
                          className="inline-flex items-center gap-1 text-[11px] text-forest-800 dark:text-gold-300 hover:underline"
                        >
                          <Mail className="w-3 h-3" /> Email
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {groupEmails && (
                <a
                  href={`mailto:${groupEmails}?subject=${encodeURIComponent(`${u.unitName} Commissioner Check-In & Charter Renewal (${u.charterRenewalYm})`)}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-xs font-bold hover:bg-[var(--surface-muted)]"
                >
                  <Mail className="w-3.5 h-3.5" />
                  Email Entire {u.unitName} Key-3 Together
                </a>
              )}

              <div className="space-y-1.5 pt-1">
                {RENEWAL_STEPS_5.map((step) => {
                  const checked = doneSet.has(step.id)
                  return (
                    <label
                      key={step.id}
                      className="flex items-center gap-2 text-xs cursor-pointer select-none"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={async () => {
                          const next = new Set(doneSet)
                          if (checked) next.delete(step.id)
                          else next.add(step.id)
                          await saveUnits(
                            units.map((x) =>
                              x.id === u.id
                                ? { ...x, completedStepsPipe: Array.from(next).join('||') }
                                : x
                            )
                          )
                        }}
                        className="rounded accent-forest-700"
                      />
                      <span className={checked ? 'line-through text-[var(--ink-secondary)]' : ''}>
                        {step.label}
                      </span>
                    </label>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    </CollapsibleV56Card>
  )
}

// ============================================================================
// 6. [SCOUTING -> KIDS] SEASONAL COURT OF HONOR RECOGNITION SUMMARY
// ============================================================================

export function CourtOfHonorRecognitionWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const [scope, setScope] = useState<'both' | 'aubree' | 'chase'>('both')
  const [copied, setCopied] = useState(false)
  const today = todayIso()
  const sinceDate = settings.v56CohLastDateIso || ''

  const aubree = useMemo(
    () => parseProfile(settings.scoutbookPlus_aubree_json, 'aubree'),
    [settings.scoutbookPlus_aubree_json]
  )
  const chase = useMemo(
    () => parseProfile(settings.scoutbookPlus_chase_json, 'chase'),
    [settings.scoutbookPlus_chase_json]
  )

  const report = useMemo(() => {
    const profiles =
      scope === 'aubree' ? [aubree] : scope === 'chase' ? [chase] : [aubree, chase]
    const pending: Array<{
      key: string
      scoutName: string
      category: 'RANK' | 'EAGLE_MB' | 'ELECTIVE_MB' | 'AWARD'
      title: string
      earnedDateIso: string
      supplyNote: string
    }> = []

    for (const p of profiles) {
      for (const r of p.ranks) {
        const earned = r.status === 'EARNED' || r.status === 'AWARDED' || Boolean(r.earnedDateIso)
        if (earned && r.status !== 'AWARDED' && !r.awardedDateIso) {
          const rName = RANK_SPECS.find((s) => s.rankId === r.rankId)?.rankName || r.rankId
          pending.push({
            key: `${p.scoutKey}-r-${r.rankId}`,
            scoutName: p.displayName,
            category: 'RANK',
            title: `${rName} Rank`,
            earnedDateIso: r.earnedDateIso,
            supplyNote: 'Rank emblem + pocket card + parent pin',
          })
        }
      }
      for (const mb of p.meritBadges) {
        if (mb.status === 'COMPLETED' && !mb.awardedDateIso) {
          pending.push({
            key: `${p.scoutKey}-mb-${mb.id}`,
            scoutName: p.displayName,
            category: mb.isEagleRequired ? 'EAGLE_MB' : 'ELECTIVE_MB',
            title: `${mb.badgeName} MB`,
            earnedDateIso: mb.completedDateIso,
            supplyNote: mb.isEagleRequired
              ? 'Silver-border Eagle-required MB patch + pocket card'
              : 'Green-border elective MB patch + pocket card',
          })
        }
      }
      for (const aw of p.awards) {
        if (aw.earnedDateIso && !aw.awardedDateIso) {
          pending.push({
            key: `${p.scoutKey}-aw-${aw.id}`,
            scoutName: p.displayName,
            category: 'AWARD',
            title: aw.awardName,
            earnedDateIso: aw.earnedDateIso,
            supplyNote: `${aw.category || 'Award'} patch / device + card`,
          })
        }
      }
    }

    const ranks = pending.filter((i) => i.category === 'RANK').length
    const silverMb = pending.filter((i) => i.category === 'EAGLE_MB').length
    const greenMb = pending.filter((i) => i.category === 'ELECTIVE_MB').length
    const awards = pending.filter((i) => i.category === 'AWARD').length

    const lines = [
      '=== SEASONAL COURT OF HONOR & SCOUT SHOP LIST (HAWK MOUNTAIN #528) ===',
      `Pending Pickup Totals: ${ranks} Rank(s) · ${silverMb} Silver-Border Eagle MB(s) · ${greenMb} Green-Border Elective MB(s) · ${awards} Award(s)`,
      '',
      ...(pending.length
        ? pending.map(
            (i) =>
              `• ${i.scoutName} — ${i.title}${i.earnedDateIso ? ` [Earned ${i.earnedDateIso}]` : ''} (${i.supplyNote})`
          )
        : ['All earned Ranks, Merit Badges, and Special Awards are marked Awarded!']),
    ]

    return {
      pending,
      ranks,
      silverMb,
      greenMb,
      awards,
      shoppingText: lines.join('\n'),
    }
  }, [scope, aubree, chase])

  const markAwarded = (p: WebScoutbookYouthProfile): WebScoutbookYouthProfile => ({
    ...p,
    ranks: p.ranks.map((r) =>
      (r.status === 'EARNED' || r.earnedDateIso) && r.status !== 'AWARDED' && !r.awardedDateIso
        ? { ...r, status: 'AWARDED', awardedDateIso: today }
        : r
    ),
    meritBadges: p.meritBadges.map((m) =>
      m.status === 'COMPLETED' && !m.awardedDateIso
        ? { ...m, status: 'AWARDED', awardedDateIso: today }
        : m
    ),
    awards: p.awards.map((a) =>
      a.earnedDateIso && !a.awardedDateIso ? { ...a, awardedDateIso: today } : a
    ),
  })

  return (
    <CollapsibleV56Card
      title="Seasonal Court of Honor & Scout Shop Summary"
      subtitle="Live earned-not-yet-awarded Ranks, Silver/Green-Border Merit Badges & Awards for Aubree & Chase"
      badge={`${report.pending.length} To Present`}
      icon={<Award className="w-4 h-4" />}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex p-1 rounded-full surface-muted">
          {(
            [
              ['both', 'Aubree + Chase'],
              ['aubree', 'Aubree Only'],
              ['chase', 'Chase Only'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setScope(id)}
              className={`px-3 py-1 rounded-full text-xs font-extrabold transition-colors ${
                scope === id
                  ? 'bg-forest-800 text-gold-300'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-[var(--ink-secondary)]">Last COH:</span>
          <input
            type="date"
            value={sinceDate}
            onChange={(e) => onSaveSettings({ v56CohLastDateIso: e.target.value })}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1 text-xs"
          />
        </div>
      </div>

      <div className="rounded-2xl bg-forest-900 text-white p-4 space-y-1">
        <div className="text-[11px] font-extrabold uppercase tracking-wider text-gold-300">
          Hawk Mountain #528 Scout Shop Pickup Summary
        </div>
        <div className="text-sm sm:text-base font-extrabold">
          {report.ranks} Rank(s) · {report.silverMb} Silver-Border Eagle MB(s) · {report.greenMb}{' '}
          Green-Border Elective MB(s) · {report.awards} Award(s)
        </div>
        <p className="text-xs text-forest-100/90">
          {report.pending.length === 0
            ? 'All earned Ranks, Merit Badges, and Special Awards are marked Awarded!'
            : `${report.pending.length} completed item(s) waiting for Court of Honor presentation`}
        </p>
      </div>

      {report.pending.length > 0 && (
        <>
          <div className="space-y-2">
            {report.pending.map((item) => (
              <div
                key={item.key}
                className="rounded-2xl surface-muted p-3 flex items-center justify-between gap-2"
              >
                <div>
                  <div className="text-xs font-extrabold text-[var(--ink-primary)]">
                    {item.scoutName} · {item.title}
                  </div>
                  <div className="text-[11px] text-[var(--ink-secondary)]">
                    {item.supplyNote}
                    {item.earnedDateIso ? ` · Earned ${item.earnedDateIso}` : ''}
                  </div>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                    item.category === 'EAGLE_MB' || item.category === 'RANK'
                      ? 'bg-gold-500 text-forest-950'
                      : 'bg-forest-800 text-white'
                  }`}
                >
                  {item.category === 'RANK'
                    ? 'RANK'
                    : item.category === 'EAGLE_MB'
                      ? 'SILVER MB'
                      : item.category === 'ELECTIVE_MB'
                        ? 'GREEN MB'
                        : 'AWARD'}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard?.writeText(report.shoppingText)
                setCopied(true)
                setTimeout(() => setCopied(false), 2000)
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-extrabold"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy Scout Shop List
            </button>

            <button
              type="button"
              onClick={async () => {
                const patch: Record<string, string> = { v56CohLastDateIso: today }
                if (scope === 'both' || scope === 'aubree') {
                  patch.scoutbookPlus_aubree_json = JSON.stringify(markAwarded(aubree))
                }
                if (scope === 'both' || scope === 'chase') {
                  patch.scoutbookPlus_chase_json = JSON.stringify(markAwarded(chase))
                }
                await onSaveSettings(patch)
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-extrabold hover:bg-[var(--surface-muted)]"
            >
              <Check className="w-3.5 h-3.5" />
              Mark All Presented as Awarded Today
            </button>

            {copied && (
              <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                ✓ Copied Scout Shop List
              </span>
            )}
          </div>
        </>
      )}
    </CollapsibleV56Card>
  )
}
