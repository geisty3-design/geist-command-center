import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  Activity,
  Award,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Cpu,
  Dumbbell,
  Flame,
  Gamepad2,
  Globe,
  HeartPulse,
  Home,
  Megaphone,
  MessageSquare,
  Mic,
  Music,
  Newspaper,
  PhoneCall,
  Rocket,
  Route,
  ShieldAlert,
  Stethoscope,
  Truck,
  Users,
  Volume2,
  Waves,
  Wrench,
  X,
} from 'lucide-react'
import type { BootstrapData, Clinic, FamilyItem, MeritBadge, Shift } from '../types'
import {
  DEFAULT_DEDUCTION_MILES,
  DEFAULT_RATE_PER_MILE,
  computeReimbursementDollars,
  daysBetween,
  formatTime12h,
  formatUsd,
  isClinicReimbursable,
  todayIso,
} from '../utils/date'
import {
  AUBREE_STAR_TO_EAGLE_MILESTONES,
  CHASE_TRAIL_TO_FIRST_CLASS_MILESTONES,
} from '../utils/familyPortability'

function countDoneIds(pipe?: string): number {
  return (pipe || '')
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean).length
}

// ============================================================================
// 1. EDITORIAL PHOTOGRAPHIC HERO & FROSTED GLASS CAPSULES
// ============================================================================

export function FrostedPill({
  children,
  gold = true,
  onClick,
}: {
  children: ReactNode
  gold?: boolean
  onClick?: () => void
}) {
  const base = `inline-flex items-center gap-1.5 px-3 py-1 rounded-full backdrop-blur-md bg-black/45 border border-white/20 text-[11px] font-bold tracking-wide tabular-nums ${
    gold ? 'text-gold-300' : 'text-white'
  }`
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={`${base} hover:bg-black/65 transition-colors`}>
        {children}
      </button>
    )
  }
  return <span className={base}>{children}</span>
}

export function PhotographicWebHero({
  photoSrc,
  minHeightClass = 'min-h-[220px]',
  children,
  id,
}: {
  photoSrc: string
  minHeightClass?: string
  children: ReactNode
  id?: string
}) {
  return (
    <section
      id={id}
      className={`relative overflow-hidden rounded-3xl shadow-lg border border-white/12 text-white ${minHeightClass}`}
    >
      <img
        src={photoSrc}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover object-center select-none pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-[#07130E]/35 via-[#091A13]/68 to-[#07140E]/92"
      />
      <div className="relative z-10 p-5 sm:p-7 flex flex-col justify-between gap-4 h-full">
        {children}
      </div>
    </section>
  )
}

// ============================================================================
// 2. EMBROIDERED-PATCH MERIT BADGE MEDALLIONS (ALL 18 BADGES)
// ============================================================================

function badgeStyleFor(badgeId: string): { Icon: typeof Award; bg: string } {
  switch (badgeId) {
    case 'first-aid':
      return { Icon: Stethoscope, bg: '#991B1B' }
    case 'emergency-preparedness':
      return { Icon: ShieldAlert, bg: '#B45309' }
    case 'lifesaving':
      return { Icon: Waves, bg: '#0369A1' }
    case 'personal-fitness':
      return { Icon: Dumbbell, bg: '#047857' }
    case 'communication':
      return { Icon: Megaphone, bg: '#1D4ED8' }
    case 'family-life':
      return { Icon: Home, bg: '#1E3A2F' }
    case 'healthcare-professions':
      return { Icon: HeartPulse, bg: '#0F766E' }
    case 'disabilities-awareness':
      return { Icon: Users, bg: '#4338CA' }
    case 'athletics':
      return { Icon: Activity, bg: '#C2410C' }
    case 'artificial-intelligence':
      return { Icon: Cpu, bg: '#312E81' }
    case 'astronomy':
      return { Icon: Globe, bg: '#1E1B4B' }
    case 'space-exploration':
      return { Icon: Rocket, bg: '#0F172A' }
    case 'competitive-gaming':
      return { Icon: Gamepad2, bg: '#581C87' }
    case 'geocaching':
      return { Icon: Compass, bg: '#14532D' }
    case 'journalism':
      return { Icon: Newspaper, bg: '#334155' }
    case 'music':
      return { Icon: Music, bg: '#7C2D12' }
    case 'american-labor':
      return { Icon: Wrench, bg: '#374151' }
    case 'truck-transportation':
      return { Icon: Truck, bg: '#1E293B' }
    default:
      return { Icon: Award, bg: '#1B4332' }
  }
}

export function VisualMeritBadgeWebMedallion({
  badge,
  scoutCount,
  selected,
  onClick,
}: {
  badge: MeritBadge
  scoutCount: number
  selected: boolean
  onClick: () => void
}) {
  const { Icon, bg } = badgeStyleFor(badge.id)
  const ringBorder = badge.is_eagle
    ? 'border-[#D6DCE5] ring-2 ring-[#D6DCE5]/45'
    : 'border-gold-400 ring-1 ring-gold-400/35'

  return (
    <button
      id={`badge-card-${badge.id}`}
      type="button"
      onClick={onClick}
      className={`group flex flex-col items-center text-center p-3 rounded-2xl border transition-all ${
        selected
          ? 'bg-forest-800 text-white border-gold-400 shadow-md scale-[1.02]'
          : 'bg-[var(--surface-card)] border-[var(--border-subtle)] hover:border-forest-600'
      }`}
    >
      <div className="relative">
        <div
          style={{ backgroundColor: bg }}
          className={`w-16 h-16 rounded-full border-[3.5px] ${ringBorder} shadow-inner flex items-center justify-center relative`}
        >
          <div className="absolute inset-1.5 rounded-full border border-dashed border-white/35 pointer-events-none" />
          <Icon className="w-7 h-7 text-white drop-shadow" />
        </div>
        {badge.is_eagle && (
          <span className="absolute -top-1 -left-1 px-1.5 py-0.5 rounded-full bg-slate-200 text-slate-900 text-[9px] font-extrabold uppercase shadow">
            Eagle
          </span>
        )}
        {scoutCount > 0 && (
          <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-gold-500 text-forest-950 text-[10px] font-extrabold flex items-center justify-center shadow tabular-nums">
            {scoutCount}
          </span>
        )}
      </div>

      <span className="mt-2.5 text-xs font-bold leading-tight line-clamp-2">{badge.name}</span>
      <span
        className={`mt-0.5 text-[10px] ${
          selected ? 'text-gold-300' : 'text-[var(--ink-secondary)]'
        }`}
      >
        {badge.category}
      </span>
    </button>
  )
}

// ============================================================================
// 3. WAVE 4.1: SUNDAY NIGHT "WEEK-AHEAD READINESS RITUAL" STORY BANNER & MODAL
// ============================================================================

const GEAR_PACK = ['Scrubs', 'DP Badge', 'Stethoscope', 'Charger', 'Lunch']

export function WeekAheadReadinessBanner({
  data,
  onSaveSettings,
}: {
  data: BootstrapData
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const [open, setOpen] = useState(false)
  const [slideIdx, setSlideIdx] = useState(0)

  const snap = useMemo(() => {
    const today = new Date()
    const dow = today.getDay() // 0 Sun .. 6 Sat
    // Show upcoming Mon..Sun if Sunday, otherwise current Mon..Sun
    const offsetToMon = dow === 0 ? 1 : 1 - dow
    const monday = new Date(today)
    monday.setDate(today.getDate() + offsetToMon)

    const clinicById = Object.fromEntries(data.clinics.map((c) => [c.id, c]))
    const deduct = Number(data.settings.reimbDeductionMiles ?? DEFAULT_DEDUCTION_MILES)
    const rate = Number(data.settings.reimbRatePerMile ?? DEFAULT_RATE_PER_MILE)

    let totalMiles = 0
    let totalReimb = 0
    let shiftsCount = 0
    let mbBooked = 0
    let openMbSlots = 0

    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday)
      d.setDate(monday.getDate() + i)
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`
      const dayLabel = d.toLocaleDateString('en-US', { weekday: 'short' })
      const dayShift = data.shifts.find((s) => s.date === iso)
      const dayMbs = data.mbSessions.filter((m) => m.date === iso)

      if (dayShift) {
        shiftsCount += 1
        totalMiles += dayShift.round_trip_miles
        if (isClinicReimbursable(dayShift.clinic_id)) {
          totalReimb += computeReimbursementDollars(
            dayShift.round_trip_miles,
            deduct,
            rate,
            dayShift.clinic_id
          )
        }
      }
      mbBooked += dayMbs.length
      const isMbOpenDay = i === 0 || i === 1 || i === 5
      if (isMbOpenDay && dayMbs.length === 0) openMbSlots += 1

      const primary = dayShift
        ? clinicById[dayShift.clinic_id]?.name || dayShift.clinic_id
        : i === 2
          ? 'Roundtable'
          : i === 3
            ? 'Scouts'
            : i === 4
              ? 'Rest'
              : i === 6
                ? 'Family'
                : dayMbs.length > 0
                  ? `${dayMbs.length} MB`
                  : 'Open'
      const secondary = dayShift ? `Leave ${formatTime12h(dayShift.leave_by)}` : iso.slice(5)
      return { iso, dayLabel, primary, secondary, hasShift: Boolean(dayShift) }
    })

    const kia = data.vehicles.find((v) => v.id === 'kia-2023') || data.vehicles[0]
    const oilRemaining = kia
      ? Math.max(0, kia.last_oil_odometer + kia.oil_interval_miles - kia.odometer)
      : 3500

    const rangeLabel = `${days[0].iso.slice(5)} → ${days[6].iso.slice(5)}`
    return {
      rangeLabel,
      days,
      shiftsCount,
      totalMiles: Math.round(totalMiles * 10) / 10,
      totalReimb,
      oilRemaining,
      mbBooked,
      openMbSlots,
      unitsTracked: (data.commissionerLogs || []).length,
    }
  }, [data])

  const packedSet = useMemo(
    () =>
      new Set(
        (data.settings.mondayGearPackedPipe || '')
          .split('|')
          .map((s) => s.trim())
          .filter(Boolean)
      ),
    [data.settings.mondayGearPackedPipe]
  )

  const toggleGear = async (item: string) => {
    const next = new Set(packedSet)
    if (next.has(item)) next.delete(item)
    else next.add(item)
    await onSaveSettings({ mondayGearPackedPipe: Array.from(next).join('|') })
  }

  const slidePhotos = [
    './media/photo_hawk_mountain.jpg',
    './media/photo_kia_soul.jpg',
    './media/photo_trail_compass.jpg',
    './media/photo_clinic_pavilion.jpg',
  ]

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setSlideIdx(0)
          setOpen(true)
        }}
        className="w-full text-left relative overflow-hidden rounded-3xl h-32 shadow-md border border-white/15 group"
      >
        <img
          src="./media/photo_trail_compass.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-[1.02] transition-transform duration-500"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#081610]/90 via-[#0A1D15]/68 to-[#081610]/35"
        />
        <div className="relative z-10 h-full px-6 flex items-center justify-between gap-4 text-white">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-gold-300">
                Week-Ahead Ritual · {snap.rangeLabel}
              </span>
              <FrostedPill>{snap.shiftsCount} Shifts · {snap.totalMiles} mi</FrostedPill>
            </div>
            <h3 className="text-lg sm:text-xl font-extrabold mt-1">
              90-Second Week Readiness Check
            </h3>
          </div>
          <span className="px-4 py-2 rounded-full bg-gold-500 text-forest-950 text-xs font-extrabold shrink-0 shadow">
            Launch →
          </span>
        </div>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-5 space-y-4 shadow-2xl">
            {/* Story Progress Bars */}
            <div className="flex items-center gap-2">
              {[0, 1, 2, 3].map((idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSlideIdx(idx)}
                  aria-label={`Slide ${idx + 1}`}
                  className={`h-1.5 flex-1 rounded-full transition-colors ${
                    idx <= slideIdx ? 'bg-gold-500' : 'bg-[var(--surface-muted)]'
                  }`}
                />
              ))}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-full hover:bg-[var(--surface-muted)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <PhotographicWebHero photoSrc={slidePhotos[slideIdx]} minHeightClass="min-h-[300px]">
              {slideIdx === 0 && (
                <>
                  <div>
                    <FrostedPill>1 / 4 · WEEK HORIZON ({snap.rangeLabel})</FrostedPill>
                    <h3 className="text-2xl font-extrabold mt-3">
                      {snap.shiftsCount} Shifts · {snap.mbBooked} Merit Badges
                    </h3>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {snap.days.map((d) => (
                      <div
                        key={d.iso}
                        className={`rounded-2xl p-2.5 backdrop-blur-md border ${
                          d.hasShift
                            ? 'bg-gold-500/90 text-forest-950 border-gold-300'
                            : 'bg-black/45 text-white border-white/15'
                        }`}
                      >
                        <div className="text-[10px] font-extrabold uppercase opacity-80">
                          {d.dayLabel}
                        </div>
                        <div className="text-xs font-extrabold truncate mt-0.5">{d.primary}</div>
                        <div className="text-[10px] tabular-nums opacity-85">{d.secondary}</div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {slideIdx === 1 && (
                <>
                  <div>
                    <FrostedPill>2 / 4 · 2023 KIA SOUL FLEET CHECK</FrostedPill>
                    <h3 className="text-2xl font-extrabold mt-3 tabular-nums">
                      {snap.totalMiles} Round-Trip Miles Planned
                    </h3>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-black/48 border border-white/15 p-4">
                      <p className="text-[10px] font-bold uppercase text-gold-300">Est. Payout</p>
                      <p className="text-2xl font-extrabold tabular-nums mt-1">
                        {formatUsd(snap.totalReimb)}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-black/48 border border-white/15 p-4">
                      <p className="text-[10px] font-bold uppercase text-gold-300">
                        Kia Oil Remaining
                      </p>
                      <p className="text-2xl font-extrabold tabular-nums mt-1">
                        {snap.oilRemaining.toLocaleString()} mi
                      </p>
                    </div>
                  </div>
                </>
              )}

              {slideIdx === 2 && (
                <>
                  <div>
                    <FrostedPill>3 / 4 · FRONTIER &amp; MERIT BADGES</FrostedPill>
                    <h3 className="text-2xl font-extrabold mt-3">Scouting Readiness</h3>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-2xl bg-black/48 border border-white/15 p-3.5">
                      <p className="text-[10px] font-bold uppercase text-gold-300">Booked MB</p>
                      <p className="text-xl font-extrabold tabular-nums mt-1">{snap.mbBooked}</p>
                    </div>
                    <div className="rounded-2xl bg-black/48 border border-white/15 p-3.5">
                      <p className="text-[10px] font-bold uppercase text-gold-300">Open Slots</p>
                      <p className="text-xl font-extrabold tabular-nums mt-1">{snap.openMbSlots}</p>
                    </div>
                    <div className="rounded-2xl bg-black/48 border border-white/15 p-3.5">
                      <p className="text-[10px] font-bold uppercase text-gold-300">
                        Commissioner Logs
                      </p>
                      <p className="text-xl font-extrabold tabular-nums mt-1">
                        {snap.unitsTracked}
                      </p>
                    </div>
                  </div>
                </>
              )}

              {slideIdx === 3 && (
                <>
                  <div>
                    <FrostedPill>4 / 4 · MONDAY MORNING PACK</FrostedPill>
                    <h3 className="text-2xl font-extrabold mt-3">Tap Gear as You Stage It</h3>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {GEAR_PACK.map((item) => {
                      const packed = packedSet.has(item)
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => toggleGear(item)}
                          className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-extrabold transition-all ${
                            packed
                              ? 'bg-gold-500 text-forest-950 shadow'
                              : 'bg-black/50 text-white border border-white/25'
                          }`}
                        >
                          {packed && <Check className="w-3.5 h-3.5" />}
                          {item}
                        </button>
                      )
                    })}
                  </div>
                </>
              )}
            </PhotographicWebHero>

            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => (slideIdx > 0 ? setSlideIdx((s) => s - 1) : setOpen(false))}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-full border border-[var(--border-subtle)] text-xs font-bold"
              >
                <ChevronLeft className="w-4 h-4" />
                {slideIdx === 0 ? 'Close' : 'Back'}
              </button>

              {slideIdx < 3 ? (
                <button
                  type="button"
                  onClick={() => setSlideIdx((s) => s + 1)}
                  className="inline-flex items-center gap-1 px-5 py-2 rounded-full bg-forest-800 text-white text-xs font-extrabold"
                >
                  Next
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={async () => {
                    await onSaveSettings({ lastWeekAheadCompletedIso: todayIso() })
                    setOpen(false)
                  }}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-gold-500 text-forest-950 text-xs font-extrabold"
                >
                  <Check className="w-4 h-4" />
                  Week Locked &amp; Ready
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}

// ============================================================================
// 4. WAVE 4.2 & 4.3: DANNY RADIAL RING + MOM CORRIDOR PAIRING + COURT OF HONOR
// ============================================================================

function classifyCorridor(clinicId: string): string {
  const id = clinicId.toLowerCase()
  if (['douglassville', 'pottstown', 'phoenixville', 'collegeville', 'king-of-prussia'].some((k) => id.includes(k))) {
    return 'US-422 East Corridor'
  }
  if (['exeter', 'wyomissing', 'west-lawn', 'shillington', 'reading'].some((k) => id.includes(k))) {
    return 'US-422 West · Reading'
  }
  if (['kutztown', 'macungie', 'schnecksville', 'allentown', 'bethlehem'].some((k) => id.includes(k))) {
    return 'US-222 North · Lehigh'
  }
  if (['lancaster', 'ephrata', 'lititz', 'hanover', 'york'].some((k) => id.includes(k))) {
    return 'US-222 South · Lancaster'
  }
  if (['lewisburg', 'selinsgrove', 'danville', 'bloomsburg'].some((k) => id.includes(k))) {
    return 'Susquehanna North'
  }
  return 'I-176 / Regional Route'
}

export function CorridorAndDannyWebDeck({
  items,
  shifts,
  clinics,
  settings,
  onToggleItem,
  onLogDannyCatchup,
}: {
  items: FamilyItem[]
  shifts: Shift[]
  clinics: Clinic[]
  settings: Record<string, string>
  onToggleItem: (item: FamilyItem) => Promise<void>
  onLogDannyCatchup: () => Promise<void>
}) {
  const today = todayIso()
  const hasDannyDate = Boolean(settings.dannyLastContact)
  const lastDanny = settings.dannyLastContact || today
  const daysSinceDanny = hasDannyDate ? Math.max(0, daysBetween(lastDanny, today)) : 0
  const cadence = Number(settings.dannyCadenceDays) || 14
  const isDue = hasDannyDate && daysSinceDanny >= cadence
  const ringPct = hasDannyDate ? Math.max(0.08, Math.min(1, 1 - (daysSinceDanny / cadence) * 0.85)) : 0
  const dannyPhone = settings.dannyPhone || ''

  const pairing = useMemo(() => {
    const openDonna = items.filter((i) => i.lane === 'donna' && !i.completed)
    if (openDonna.length === 0) return null
    const upcoming = [...shifts]
      .filter((s) => s.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date))[0]
    if (!upcoming) return null
    const clinicName = clinics.find((c) => c.id === upcoming.clinic_id)?.name || upcoming.clinic_id
    return {
      corridor: classifyCorridor(upcoming.clinic_id),
      clinicName,
      date: upcoming.date,
      errands: openDonna.slice(0, 4),
    }
  }, [items, shifts, clinics, today])

  const radius = 28
  const circ = 2 * Math.PI * radius

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Danny (South Carolina) Radial Ring Card */}
      <div className="surface-card rounded-3xl p-5 flex items-center gap-4">
        <div className="relative w-18 h-18 shrink-0 flex items-center justify-center">
          <svg className="w-18 h-18 -rotate-90" viewBox="0 0 68 68">
            <circle
              cx="34"
              cy="34"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="6"
              className="text-[var(--surface-muted)]"
            />
            <circle
              cx="34"
              cy="34"
              r={radius}
              fill="none"
              stroke={isDue ? '#EAB308' : '#10B981'}
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={circ * (1 - ringPct)}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-sm font-extrabold tabular-nums">
              {hasDannyDate ? `${daysSinceDanny}d` : 'Set'}
            </span>
            <span className="text-[9px] font-bold uppercase text-[var(--ink-secondary)]">SC</span>
          </div>
        </div>

        <div className="min-w-0 flex-1 space-y-2.5">
          <div>
            <h3 className="text-base font-extrabold text-[var(--ink-primary)]">
              {isDue ? 'Danny Catch-Up Due' : 'Danny · South Carolina'}
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={dannyPhone ? `tel:${dannyPhone}` : 'tel:'}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-forest-800 text-white text-xs font-bold"
            >
              <PhoneCall className="w-3.5 h-3.5 text-gold-300" />
              Call
            </a>
            <a
              href={
                dannyPhone
                  ? `sms:${dannyPhone}?body=${encodeURIComponent('Hey Danny! Thinking of you — free to catch up soon?')}`
                  : 'sms:'
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full surface-muted text-xs font-bold"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Text
            </a>
            <button
              id="log-danny-catchup-btn"
              type="button"
              onClick={onLogDannyCatchup}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gold-500/25 text-[var(--ink-primary)] text-xs font-extrabold hover:bg-gold-500/40"
            >
              <Check className="w-3.5 h-3.5" />
              Spoke
            </button>
          </div>
        </div>
      </div>

      {/* Mom (Donna) Route-Corridor Errand Pairing Card */}
      <div className="surface-card rounded-3xl p-5 flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Route className="w-4 h-4 text-gold-500 shrink-0" />
            <h3 className="text-sm font-extrabold truncate">
              {pairing ? `${pairing.corridor} · ${pairing.clinicName}` : 'Mom (Donna) Route Pairing'}
            </h3>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-forest-100 text-forest-800 dark:bg-forest-800 dark:text-gold-300 text-[10px] font-extrabold shrink-0">
            Mom’s Route
          </span>
        </div>

        {pairing ? (
          <div className="flex flex-wrap gap-2">
            {pairing.errands.map((errand) => (
              <button
                key={errand.id}
                type="button"
                onClick={() => onToggleItem(errand)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl surface-muted hover:bg-forest-800 hover:text-white text-xs font-semibold transition-colors"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-forest-700 dark:text-gold-400" />
                {errand.title}
              </button>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[var(--ink-secondary)]">
            All Mom errands clear along upcoming shift routes.
          </p>
        )}
      </div>
    </div>
  )
}

export function CourtOfHonorPhotographicWebWall({ data }: { data: BootstrapData }) {
  const aubreeDone = countDoneIds(data.settings.aubreeAdvancementDonePipe)
  const aubreeTotal = Math.max(1, AUBREE_STAR_TO_EAGLE_MILESTONES.length)
  const chaseDone = countDoneIds(data.settings.chaseAdvancementDonePipe)
  const chaseTotal = Math.max(1, CHASE_TRAIL_TO_FIRST_CLASS_MILESTONES.length)
  const eagleCount = data.meritBadges.filter((b) => b.is_eagle).length
  const completedCards = data.scoutProgress.filter(
    (s) => s.status === 'Completed' || s.status === 'Blue Card Ready'
  ).length

  const ranks = [
    { label: '1st Class', achieved: true, target: false },
    { label: 'Star', achieved: true, target: false },
    { label: 'Life', achieved: aubreeDone >= aubreeTotal, target: aubreeDone < aubreeTotal },
    { label: 'Eagle', achieved: false, target: aubreeDone >= aubreeTotal },
  ]

  return (
    <PhotographicWebHero photoSrc="./media/photo_trail_compass.jpg" minHeightClass="min-h-[225px]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <FrostedPill>COURT OF HONOR · EAGLE TRAIL</FrostedPill>
        <FrostedPill gold={false}>
          {data.meritBadges.length} Counselor Badges · {eagleCount} Eagle
        </FrostedPill>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
        <div className="lg:col-span-8 rounded-2xl backdrop-blur-md bg-black/48 border border-white/15 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-extrabold">Aubree · Star Scout</span>
            <span className="text-xs font-bold text-gold-300 tabular-nums">
              {aubreeDone} / {aubreeTotal} Life Reqs
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {ranks.map((r) => (
              <div key={r.label} className="flex flex-col items-center gap-1">
                <div
                  className={`w-12 h-12 rounded-full flex items-center justify-center border-2 ${
                    r.achieved
                      ? 'bg-gold-500 text-forest-950 border-white shadow'
                      : r.target
                        ? 'bg-forest-800/90 text-gold-300 border-gold-400'
                        : 'bg-black/45 text-white/45 border-white/20'
                  }`}
                >
                  <Award className="w-5 h-5" />
                </div>
                <span
                  className={`text-[11px] font-bold ${
                    r.achieved || r.target ? 'text-white' : 'text-white/55'
                  }`}
                >
                  {r.label}
                </span>
              </div>
            ))}
          </div>

          <div className="h-1.5 rounded-full bg-white/20 overflow-hidden">
            <div
              style={{ width: `${Math.max(8, Math.round((aubreeDone / aubreeTotal) * 100))}%` }}
              className="h-full bg-gold-400 rounded-full"
            />
          </div>
        </div>

        <div className="lg:col-span-4 grid grid-cols-2 lg:grid-cols-1 gap-2.5">
          <div className="rounded-2xl backdrop-blur-md bg-black/48 border border-white/15 p-3.5">
            <p className="text-[10px] font-bold uppercase text-gold-300">Chase Trail</p>
            <p className="text-lg font-extrabold tabular-nums mt-0.5">
              {chaseDone} / {chaseTotal} Milestones
            </p>
          </div>
          <div className="rounded-2xl backdrop-blur-md bg-black/48 border border-white/15 p-3.5">
            <p className="text-[10px] font-bold uppercase text-gold-300">Scouts Tracked</p>
            <p className="text-lg font-extrabold tabular-nums mt-0.5">
              {data.scoutProgress.length} ({completedCards} Ready)
            </p>
          </div>
        </div>
      </div>
    </PhotographicWebHero>
  )
}

// ============================================================================
// 5. WAVE 4.4: HANDS-FREE VOICE-TO-JOURNAL ("DRIVE-HOME AUDIO ANCHOR") MODAL
// ============================================================================

interface BrowserSpeechRecognition {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

export function VoiceToJournalWebModal({
  mode,
  prompts,
  existingAnswers,
  onSaveAnswers,
  onClose,
}: {
  mode: 'morning' | 'evening'
  prompts: string[]
  existingAnswers: [string, string, string, string, string]
  onSaveAnswers: (next: [string, string, string, string, string]) => Promise<void>
  onClose: () => void
}) {
  const [stepIdx, setStepIdx] = useState(0)
  const [draft, setDraft] = useState<[string, string, string, string, string]>(existingAnswers)
  const [listening, setListening] = useState(false)
  const recRef = useRef<BrowserSpeechRecognition | null>(null)

  const speakPrompt = (idx: number) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(`Prompt ${idx + 1}. ${prompts[idx]}`)
    u.rate = 0.98
    window.speechSynthesis.speak(u)
  }

  useEffect(() => {
    speakPrompt(stepIdx)
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
      recRef.current?.stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepIdx])

  const toggleListen = () => {
    const w = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition
    }
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition
    if (!Ctor) return

    if (listening) {
      recRef.current?.stop()
      setListening(false)
      return
    }
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()

    const rec = new Ctor()
    rec.lang = 'en-US'
    rec.interimResults = false
    rec.maxAlternatives = 1
    rec.onresult = (ev) => {
      const spoken = ev.results?.[0]?.[0]?.transcript?.trim() || ''
      if (spoken) {
        setDraft((prev) => {
          const next = [...prev] as [string, string, string, string, string]
          next[stepIdx] = next[stepIdx] ? `${next[stepIdx]} ${spoken}` : spoken
          return next
        })
        if (stepIdx < 4) {
          setStepIdx((s) => s + 1)
        }
      }
    }
    rec.onerror = () => setListening(false)
    rec.onend = () => setListening(false)
    recRef.current = rec
    setListening(true)
    rec.start()
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-5 space-y-4 shadow-2xl">
        <PhotographicWebHero photoSrc="./media/photo_campfire_lake.jpg" minHeightClass="min-h-[300px]">
          <div className="flex items-center justify-between">
            <FrostedPill>
              {mode === 'morning' ? 'MORNING ANCHOR' : 'EVENING REFLECTION'} · {stepIdx + 1} / 5
            </FrostedPill>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => speakPrompt(stepIdx)}
                className="p-2 rounded-full bg-black/45 hover:bg-black/65 text-gold-300"
                title="Read prompt aloud"
              >
                <Volume2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full bg-black/45 hover:bg-black/65 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <h3 className="text-xl sm:text-2xl font-extrabold leading-snug">{prompts[stepIdx]}</h3>

          <textarea
            rows={2}
            value={draft[stepIdx]}
            onChange={(e) => {
              const val = e.target.value
              setDraft((prev) => {
                const next = [...prev] as [string, string, string, string, string]
                next[stepIdx] = val
                return next
              })
            }}
            placeholder="Tap Speak Answer below or type..."
            className="w-full rounded-2xl bg-black/50 border border-gold-400/40 px-4 py-3 text-sm text-white placeholder:text-white/55 focus:outline-none focus:border-gold-400"
          />

          <div className="flex justify-center">
            <button
              type="button"
              onClick={toggleListen}
              className={`inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-extrabold shadow-lg transition-all ${
                listening
                  ? 'bg-red-500 text-white animate-pulse'
                  : 'bg-gold-500 hover:bg-gold-400 text-forest-950'
              }`}
            >
              <Mic className="w-4 h-4" />
              {listening ? 'Listening… Tap to Stop' : 'Tap & Speak Answer'}
            </button>
          </div>
        </PhotographicWebHero>

        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => (stepIdx > 0 ? setStepIdx((s) => s - 1) : onClose())}
            className="px-4 py-2 rounded-full border border-[var(--border-subtle)] text-xs font-bold"
          >
            {stepIdx === 0 ? 'Cancel' : '← Prev'}
          </button>

          <div className="flex items-center gap-2">
            {stepIdx < 4 && (
              <button
                type="button"
                onClick={() => setStepIdx((s) => s + 1)}
                className="px-4 py-2 rounded-full border border-[var(--border-subtle)] text-xs font-bold"
              >
                Next →
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                await onSaveAnswers(draft)
                onClose()
              }}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-forest-800 text-white text-xs font-extrabold"
            >
              <Flame className="w-3.5 h-3.5 text-gold-300" />
              Save Journal
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
