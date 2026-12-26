import { useMemo, useState } from 'react'
import {
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  MapPin,
  Navigation,
  PhoneCall,
  Plus,
  Send,
  ShieldCheck,
  Sunrise,
  Trash2,
  Volume2,
} from 'lucide-react'
import type {
  Clinic,
  FamilyItem,
  JournalEntry,
  MbSession,
  MeritBadge,
  Shift,
  TimeEntry,
  Vehicle,
} from '../types'
import {
  DEFAULT_DEDUCTION_MILES,
  DEFAULT_RATE_PER_MILE,
  computeReimbursementDollars,
  formatTime12h,
  formatUsd,
  getDayOfWeek,
  isClinicReimbursable,
  netWorkedSeconds,
  parseLocalDate,
  toIsoDate,
  todayIso,
} from '../utils/date'

function localGuardrailForIso(dateIso: string): { shortLabel: string; label: string } {
  const dow = getDayOfWeek(dateIso) // 0=Sun..6=Sat
  switch (dow) {
    case 1:
    case 2:
    case 6:
      return { shortLabel: 'MB Open', label: 'Open for Merit Badges' }
    case 3:
      return { shortLabel: 'Roundtable', label: 'Frontier District Roundtable' }
    case 4:
      return { shortLabel: 'Scouts Night', label: 'Scouts Night' }
    case 5:
      return { shortLabel: 'Rest Day', label: 'Rest Day' }
    default:
      return { shortLabel: 'Family Day', label: 'Family Day' }
  }
}

function cleanV54Token(raw: string): string {
  return raw.replace(/\|/g, '/').replace(/;;/g, ';').replace(/[\r\n]/g, ' ').trim()
}

function addDaysIso(baseIso: string, delta: number): string {
  const d = parseLocalDate(baseIso)
  d.setDate(d.getDate() + delta)
  return toIsoDate(d)
}

function currentMondayIso(refIso: string = todayIso()): string {
  const dow = getDayOfWeek(refIso)
  return dow === 0 ? addDaysIso(refIso, -6) : addDaysIso(refIso, -(dow - 1))
}

function mapsUrlFrom19508(destination: string): string {
  const clean = destination.trim() || 'Birdsboro, PA 19508'
  return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent('Birdsboro, PA 19508')}&destination=${encodeURIComponent(clean)}`
}

function CollapsibleV54Card({
  title,
  subtitle,
  badge,
  defaultOpen = false,
  children,
}: {
  title: string
  subtitle: string
  badge: string
  defaultOpen?: boolean
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className="surface-card rounded-3xl overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-3 text-left hover:bg-[var(--surface-muted)]/50 transition-colors"
      >
        <div className="min-w-0">
          <h3 className="text-sm sm:text-base font-extrabold text-[var(--ink-primary)] truncate">
            {title}
          </h3>
          <p className="text-xs text-[var(--ink-secondary)] mt-0.5 line-clamp-1">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="px-2.5 py-1 rounded-full bg-forest-800 text-gold-300 text-[11px] font-bold">
            {badge}
          </span>
          <span className="w-7 h-7 rounded-full bg-[var(--surface-muted)] flex items-center justify-center text-[var(--ink-secondary)]">
            {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </div>
      </button>
      {open && (
        <div className="px-5 sm:px-6 pb-6 pt-4 border-t border-[var(--border-subtle)] space-y-4">
          {children}
        </div>
      )}
    </section>
  )
}

// ============================================================================
// 1. TODAY SECTION: FIRST-UNLOCK MORNING BRIEFING CARD (AFTER 5:00 AM)
// ============================================================================

const MORNING_DISMISSED_KEY = 'v54MorningBriefDismissedDate'

export function FirstUnlockMorningBriefingWebCard({
  clinics,
  shifts,
  vehicles,
  activeVehicleId,
  mbSessions,
  meritBadges,
  familyItems,
  journalEntries,
  settings,
  onSaveSettings,
  onOpenJournal,
}: {
  clinics: Clinic[]
  shifts: Shift[]
  vehicles: Vehicle[]
  activeVehicleId: string
  mbSessions: MbSession[]
  meritBadges: MeritBadge[]
  familyItems: FamilyItem[]
  journalEntries: JournalEntry[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
  onOpenJournal?: () => void
}) {
  const today = todayIso()
  const hourNow = new Date().getHours()
  const shouldAutoOpen =
    hourNow >= 5 && (settings[MORNING_DISMISSED_KEY] || '').trim() !== today

  const digest = useMemo(() => {
    const guardrail = localGuardrailForIso(today)
    const clinicMap = new Map(clinics.map((c) => [c.id, c]))
    const badgeMap = new Map(meritBadges.map((b) => [b.id, b]))
    const todayShift = shifts.find((s) => s.date === today)
    const deduction = parseFloat(settings.reimbDeductionMiles || '') || DEFAULT_DEDUCTION_MILES
    const rate = parseFloat(settings.reimbRatePerMile || '') || DEFAULT_RATE_PER_MILE
    const activeKia = vehicles.find((v) => v.id === activeVehicleId) || vehicles[0]
    const oilLeft = activeKia
      ? Math.max(0, activeKia.oil_interval_miles - (activeKia.odometer - activeKia.last_oil_odometer))
      : 0

    let headline = 'Off-Day Driving & Family Rhythm'
    let commuteLine = activeKia
      ? `${activeKia.name}: ${activeKia.odometer.toLocaleString()} mi · Oil in ${oilLeft.toLocaleString()} mi`
      : 'No clinic shift scheduled today · Dual-Kia Garage ready'

    if (todayShift) {
      const c = clinicMap.get(todayShift.clinic_id)
      const cName = c?.name || todayShift.clinic_id
      headline = `${cName} · Leave 19508 by ${formatTime12h(todayShift.leave_by)}`
      const reimbUsd = computeReimbursementDollars(
        todayShift.round_trip_miles,
        deduction,
        rate,
        todayShift.clinic_id
      )
      const reimbTag =
        isClinicReimbursable(todayShift.clinic_id) && reimbUsd > 0
          ? `Est. mileage reimb ${formatUsd(reimbUsd)}`
          : 'Local clinic ($0.00 mileage reimb)'
      commuteLine = `${formatTime12h(todayShift.start_time)}–${formatTime12h(todayShift.end_time)} · ${todayShift.round_trip_miles.toFixed(1)} mi RT · ${reimbTag}`
    }

    // Parse v53 dinner plan if saved
    const rawDinners = settings.v53WeeklyDinnerPlan || ''
    let plannedTonight = ''
    for (const row of rawDinners.split(';;')) {
      const p = row.split('|')
      if (p[0] === today && p[1]) {
        plannedTonight = p[1]
        break
      }
    }
    const dow = getDayOfWeek(today)
    const isBusyNight =
      Boolean(todayShift && (todayShift.round_trip_miles >= 60 || todayShift.end_time >= '17:00')) ||
      dow === 3 ||
      dow === 4
    const dinnerLine = plannedTonight
      ? `Tonight: ${plannedTonight}`
      : isBusyNight
        ? 'Busy Night → Crockpot / 20-Min Quick Meal recommended'
        : 'Open Evening → Home Cook Night'

    const todaySessions = mbSessions.filter((s) => s.date === today)
    const dueFam = familyItems.filter((f) => !f.completed && f.due_date === today)
    const docketParts: string[] = []
    if (todaySessions.length > 0) {
      docketParts.push(
        `${todaySessions.length} MB session(s): ${todaySessions
          .map((s) => `${badgeMap.get(s.badge_id)?.name || s.badge_id} (${s.scout_name})`)
          .join(', ')}`
      )
    }
    if (dueFam.length > 0) {
      docketParts.push(
        `${dueFam.length} family item(s): ${dueFam
          .slice(0, 2)
          .map((f) => f.title)
          .join(', ')}`
      )
    }
    const docketLine =
      docketParts.length > 0
        ? docketParts.join(' · ')
        : 'Clear local docket — no Merit Badge sessions or dated family tasks due today'

    const amEntry = journalEntries.find((j) => j.entry_date === today && j.mode === 'morning')
    const morningDone = Boolean(
      amEntry &&
        [amEntry.prompt_1, amEntry.prompt_2, amEntry.prompt_3, amEntry.prompt_4, amEntry.prompt_5].some(
          (p) => (p || '').trim().length > 0
        )
    )

    const spokenScript = `Good morning. ${headline}. ${commuteLine}. Today's Scouting rhythm is ${guardrail.label}. ${dinnerLine}. ${docketLine}.`

    return {
      isWorkDay: Boolean(todayShift),
      headline,
      commuteLine,
      guardrailLine: `${guardrail.shortLabel}: ${guardrail.label}`,
      dinnerLine,
      docketLine,
      morningDone,
      spokenScript,
    }
  }, [
    today,
    clinics,
    shifts,
    vehicles,
    activeVehicleId,
    mbSessions,
    meritBadges,
    familyItems,
    journalEntries,
    settings,
  ])

  const speakAloud = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel()
      window.speechSynthesis.speak(new SpeechSynthesisUtterance(digest.spokenScript))
    }
  }

  return (
    <CollapsibleV54Card
      title="First-Unlock Morning Briefing"
      subtitle={digest.headline}
      badge={shouldAutoOpen ? 'Good Morning' : 'Reviewed ✓'}
      defaultOpen={shouldAutoOpen}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="p-3.5 rounded-2xl bg-[var(--surface-muted)] space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-forest-700 dark:text-gold-400 uppercase">
            <Sunrise className="w-3.5 h-3.5" />
            {digest.isWorkDay ? 'Clinic & Leave-By (19508)' : 'Off-Day Kia & Garage'}
          </div>
          <p className="text-sm font-extrabold text-[var(--ink-primary)]">{digest.headline}</p>
          <p className="text-xs text-[var(--ink-secondary)]">{digest.commuteLine}</p>
        </div>

        <div className="p-3.5 rounded-2xl bg-[var(--surface-muted)] space-y-1 text-xs">
          <div className="text-[11px] font-extrabold text-gold-600 dark:text-gold-400 uppercase">
            Rhythm · Dinner · Today&apos;s Docket
          </div>
          <p className="font-semibold text-[var(--ink-primary)]">• {digest.guardrailLine}</p>
          <p className="text-[var(--ink-primary)]">• {digest.dinnerLine}</p>
          <p className="text-[var(--ink-secondary)]">• {digest.docketLine}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={speakAloud}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-forest-800 hover:bg-forest-700 text-white text-xs font-bold"
        >
          <Volume2 className="w-3.5 h-3.5 text-gold-400" />
          Speak Briefing
        </button>

        {!digest.morningDone && onOpenJournal && (
          <button
            type="button"
            onClick={onOpenJournal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full surface-card border text-xs font-bold text-[var(--ink-primary)]"
          >
            5-Prompt Morning Anchor
          </button>
        )}

        {shouldAutoOpen && (
          <button
            type="button"
            onClick={() => onSaveSettings({ [MORNING_DISMISSED_KEY]: today })}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full surface-card border text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            <Check className="w-3.5 h-3.5" />
            Got It Today
          </button>
        )}
      </div>
    </CollapsibleV54Card>
  )
}

// ============================================================================
// 2. WORK SECTION: CLOCK-OUT WRAP-UP & TOMORROW PREP PROMPT CARD
// ============================================================================

const PREP_CHECKS_KEY = 'v54TomorrowPrepChecksPipe'
const PREP_STEPS: [string, string][] = [
  ['scrubs', 'Scrubs & CCMA badge set out'],
  ['lunch', 'Lunch, coffee mug & water bottle packed'],
  ['kia', '2023 Kia Soul fuel & keys ready for Leave-By'],
  ['trays', "Tomorrow's provider tray & glove notes reviewed"],
]

export function ClockOutWrapUpAndTomorrowPrepWebCard({
  clinics,
  shifts,
  timeEntries,
  settings,
  onSaveSettings,
}: {
  clinics: Clinic[]
  shifts: Shift[]
  timeEntries: TimeEntry[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const today = todayIso()
  const tomorrow = addDaysIso(today, 1)
  const monday = currentMondayIso(today)
  const sunday = addDaysIso(monday, 6)

  const digest = useMemo(() => {
    const clinicMap = new Map(clinics.map((c) => [c.id, c]))
    const hourlyRate = parseFloat(settings.hourlyPayRate || '') || 21.96
    const deduction = parseFloat(settings.reimbDeductionMiles || '') || DEFAULT_DEDUCTION_MILES
    const rate = parseFloat(settings.reimbRatePerMile || '') || DEFAULT_RATE_PER_MILE
    const nowMs = Date.now()

    const todayEntries = timeEntries.filter((e) => e.date === today)
    const todayHrs =
      todayEntries.reduce((acc, e) => acc + netWorkedSeconds(e, nowMs), 0) / 3600
    const weekEntries = timeEntries.filter((e) => e.date >= monday && e.date <= sunday)
    const weekHrs =
      weekEntries.reduce((acc, e) => acc + netWorkedSeconds(e, nowMs), 0) / 3600
    const weekOtHrs = Math.max(0, weekHrs - 40)

    const priorWeekHrs = Math.max(0, weekHrs - todayHrs)
    const todayOtHrs =
      Math.max(0, priorWeekHrs + todayHrs - 40) - Math.max(0, priorWeekHrs - 40)
    const todayRegHrs = Math.max(0, todayHrs - todayOtHrs)
    const todayHourlyUsd = todayRegHrs * hourlyRate + todayOtHrs * hourlyRate * 1.5

    const todayShift = shifts.find((s) => s.date === today)
    const primaryCid = todayEntries[0]?.clinic_id || todayShift?.clinic_id || 'exeter'
    const primaryClinic = clinicMap.get(primaryCid)
    const todayRt =
      todayShift?.round_trip_miles ??
      (primaryClinic ? Math.round(primaryClinic.one_way_miles * 20) / 10 : 0)
    const todayMileageUsd =
      todayHrs > 0 || todayShift
        ? computeReimbursementDollars(todayRt, deduction, rate, primaryCid)
        : 0

    const upcoming = [...shifts]
      .filter((s) => s.date >= tomorrow)
      .sort((a, b) => a.date.localeCompare(b.date))
    const nextShift = upcoming[0] || null
    const isTomorrow = nextShift?.date === tomorrow
    const nextClinicName = nextShift
      ? clinicMap.get(nextShift.clinic_id)?.name || nextShift.clinic_id
      : 'Off Tomorrow'

    // Read matching v53 provider tray prefs
    const rawPrefs = settings.v53ProviderTrayPrefs || ''
    const matchingPrefs = rawPrefs
      .split(';;')
      .map((r) => r.split('|'))
      .filter((p) => p.length >= 7 && nextShift && p[1] === nextShift.clinic_id && p[2])
    const traySummary =
      matchingPrefs.length > 0
        ? matchingPrefs
            .map(
              (p) =>
                `${p[2]} (Gloves ${p[3] || 'Med'}${p[4] ? `: ${p[4].slice(0, 48)}` : ''})`
            )
            .join(' · ')
        : nextShift
          ? `No custom provider tray card saved for ${nextClinicName} yet`
          : 'No clinic shift scheduled tomorrow — enjoy your off-day rhythm'

    const prepDate = nextShift?.date || tomorrow
    const checkedSet = new Set(
      (settings[PREP_CHECKS_KEY] || '')
        .split('||')
        .map((t) => t.trim())
        .filter(Boolean)
    )
    const checklist = PREP_STEPS.map(([key, label]) => ({
      key,
      label,
      checked: checkedSet.has(`${prepDate}:${key}`),
    }))

    return {
      todayHrs,
      weekHrs,
      weekOtHrs,
      todayHourlyUsd,
      todayMileageUsd,
      todayTotalUsd: todayHourlyUsd + todayMileageUsd,
      todayClinicName: primaryClinic?.name || primaryCid,
      nextShift,
      isTomorrow,
      nextClinicName,
      traySummary,
      prepDate,
      checklist,
    }
  }, [clinics, shifts, timeEntries, settings, today, tomorrow, monday, sunday])

  const toggleStep = async (stepKey: string) => {
    const token = `${digest.prepDate}:${stepKey}`
    const existing = new Set(
      (settings[PREP_CHECKS_KEY] || '')
        .split('||')
        .map((s) => s.trim())
        .filter((s) => s.startsWith(`${digest.prepDate}:`))
    )
    if (existing.has(token)) existing.delete(token)
    else existing.add(token)
    await onSaveSettings({ [PREP_CHECKS_KEY]: Array.from(existing).sort().join('||') })
  }

  return (
    <CollapsibleV54Card
      title="Clock-Out Wrap-Up & Tomorrow Prep"
      subtitle={
        digest.isTomorrow && digest.nextShift
          ? `Tomorrow: ${digest.nextClinicName} · Leave 19508 by ${formatTime12h(digest.nextShift.leave_by)}`
          : `Today: ${digest.todayHrs.toFixed(2)}h (${formatUsd(digest.todayTotalUsd)})`
      }
      badge={`${digest.checklist.filter((c) => c.checked).length}/${digest.checklist.length} Prepped`}
      defaultOpen={false}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="p-3.5 rounded-2xl bg-[var(--surface-muted)] space-y-1">
          <div className="text-[11px] font-extrabold text-forest-700 dark:text-gold-400 uppercase">
            Today&apos;s Shift Wrap-Up ({digest.todayClinicName})
          </div>
          <p className="text-xs sm:text-sm font-bold text-[var(--ink-primary)]">
            {digest.todayHrs.toFixed(2)} hrs today ({digest.weekHrs.toFixed(2)} / 40.0h wk
            {digest.weekOtHrs > 0 ? `, ${digest.weekOtHrs.toFixed(2)}h OT` : ''})
          </p>
          <p className="text-xs text-[var(--ink-secondary)]">
            Pay {formatUsd(digest.todayHourlyUsd)} + Mileage {formatUsd(digest.todayMileageUsd)} ={' '}
            <span className="font-bold text-[var(--ink-primary)]">
              {formatUsd(digest.todayTotalUsd)}
            </span>
          </p>
        </div>

        <div className="p-3.5 rounded-2xl bg-[var(--surface-muted)] space-y-1">
          <div className="text-[11px] font-extrabold text-gold-600 dark:text-gold-400 uppercase">
            {digest.isTomorrow
              ? `Tomorrow's Clinic Prep (${tomorrow})`
              : digest.nextShift
                ? `Tomorrow Off · Next Shift (${digest.nextShift.date})`
                : "Tomorrow's Schedule"}
          </div>
          <p className="text-xs sm:text-sm font-bold text-[var(--ink-primary)]">
            {digest.nextShift
              ? `${digest.nextClinicName} · Leave 19508 by ${formatTime12h(digest.nextShift.leave_by)}`
              : 'No upcoming Dermatology Partners shift logged yet'}
          </p>
          <p className="text-xs text-[var(--ink-secondary)]">{digest.traySummary}</p>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="text-xs font-bold text-[var(--ink-primary)]">
          Evening Bag &amp; Scrubs Lock-In
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {digest.checklist.map((step) => (
            <label
              key={step.key}
              className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[var(--surface-muted)] cursor-pointer text-xs"
            >
              <input
                type="checkbox"
                checked={step.checked}
                onChange={() => toggleStep(step.key)}
                className="rounded accent-forest-700"
              />
              <span className={step.checked ? 'line-through text-[var(--ink-secondary)]' : ''}>
                {step.label}
              </span>
            </label>
          ))}
        </div>
      </div>
    </CollapsibleV54Card>
  )
}

// ============================================================================
// 3 & 4. SHARED AWAY-FIELD & OFF-DAY KIA DESTINATIONS CODECS
// ============================================================================

const AWAY_FIELDS_KEY = 'v54AwayFieldDirectory'
const CUSTOM_OFFDAY_STOPS_KEY = 'v54CustomOffDayStops'

interface AwayFieldWire {
  id: string
  venueName: string
  sportTag: string
  addressOrTown: string
  fieldNumber: string
  parkingTip: string
  chairCanopyRule: string
  estOneWayMiles: number
}

const SPORT_TAGS = ['BICYFL Football', 'Softball', 'Baseball', 'Marching Band']

const DEFAULT_AWAY_FIELDS: AwayFieldWire[] = [
  {
    id: 'dbhs-stadium',
    venueName: 'Daniel Boone Blazer Stadium',
    sportTag: 'Marching Band',
    addressOrTown: '501 Chestnut St, Birdsboro, PA 19508',
    fieldNumber: 'Main Turf Stadium',
    parkingTip: 'Upper student lot behind home stands for quick band trailer exit',
    chairCanopyRule: 'Metal bleachers — bring stadium seat cushions & blanket',
    estOneWayMiles: 2.0,
  },
  {
    id: 'birdsboro-rustic',
    venueName: 'Rustic Park & Youth Complex',
    sportTag: 'Baseball',
    addressOrTown: '1314 Hay Creek Rd, Birdsboro, PA 19508',
    fieldNumber: 'Upper & Lower Diamonds',
    parkingTip: 'Gravel lot along Hay Creek Rd — watch foul-ball zone near 1B',
    chairCanopyRule: 'Bring folding lawn chairs & pop-up canopy along outfield line',
    estOneWayMiles: 3.2,
  },
  {
    id: 'exeter-lorane',
    venueName: 'Exeter / Lorane Hollow Athletic Fields',
    sportTag: 'BICYFL Football',
    addressOrTown: '400 Lorane Rd, Reading, PA 19606',
    fieldNumber: 'BICYFL Game Field & Score Table',
    parkingTip: 'Arrive 25m early on multi-level BICYFL Saturdays; overflow grass lot',
    chairCanopyRule: 'Sideline folding chairs recommended; scorekeepers covered at table',
    estOneWayMiles: 6.5,
  },
  {
    id: 'octorara-fastpitch',
    venueName: 'Twin Valley / Morgantown Fastpitch Diamonds',
    sportTag: 'Softball',
    addressOrTown: '4897 Twin Valley Rd, Elverson, PA 19520',
    fieldNumber: 'Varsity / JV Fastpitch Diamond',
    parkingTip: 'Lower athletic lot off Twin Valley Rd',
    chairCanopyRule: 'Bring folding chairs + sun canopy; limited shade behind backstop',
    estOneWayMiles: 11.4,
  },
]

function parseAwayFields(raw?: string): AwayFieldWire[] {
  if (!raw || !raw.trim()) return DEFAULT_AWAY_FIELDS
  const out: AwayFieldWire[] = []
  for (const row of raw.split(';;')) {
    const p = row.split('|')
    if (p.length >= 7 && p[1].trim()) {
      out.push({
        id: p[0] || crypto.randomUUID(),
        venueName: p[1],
        sportTag: p[2] || 'BICYFL Football',
        addressOrTown: p[3] || '',
        fieldNumber: p[4] || '',
        parkingTip: p[5] || '',
        chairCanopyRule: p[6] || '',
        estOneWayMiles: parseFloat(p[7] || '10') || 10,
      })
    }
  }
  return out.length > 0 ? out : DEFAULT_AWAY_FIELDS
}

function encodeAwayFields(items: AwayFieldWire[]): string {
  return items
    .map((v) =>
      [
        cleanV54Token(v.id),
        cleanV54Token(v.venueName),
        cleanV54Token(v.sportTag),
        cleanV54Token(v.addressOrTown),
        cleanV54Token(v.fieldNumber),
        cleanV54Token(v.parkingTip),
        cleanV54Token(v.chairCanopyRule),
        v.estOneWayMiles.toFixed(1),
      ].join('|')
    )
    .join(';;')
}

interface OffDayStopWire {
  id: string
  name: string
  category: string
  address: string
  oneWayMiles: number
  notes: string
  isBuiltIn?: boolean
}

const BUILT_IN_OFFDAY_STOPS: OffDayStopWire[] = [
  {
    id: 'hmsr-camp',
    name: 'Hawk Mountain Scout Reservation',
    category: 'Scouting Camp',
    address: '402 Blue Mountain Rd, Schuylkill Haven, PA 17972',
    oneWayMiles: 34.0,
    notes: 'Camporee, summer camp & weekend troop cabins',
    isBuiltIn: true,
  },
  {
    id: 'hmc-council',
    name: 'Hawk Mountain Council #528 Service Center',
    category: 'Scouting Camp',
    address: '4909 Perkiomen Ave, Reading, PA 19606',
    oneWayMiles: 6.8,
    notes: 'Scout Shop, Eagle Binder turn-in & Frontier District support',
    isBuiltIn: true,
  },
  {
    id: 'french-creek',
    name: 'French Creek State Park (Hopewell Lake)',
    category: 'Family & Park',
    address: '843 Park Rd, Elverson, PA 19520',
    oneWayMiles: 7.5,
    notes: 'Close trail hikes, geocaching & family lake loop from 19508',
    isBuiltIn: true,
  },
  {
    id: 'camp-mack',
    name: 'J. Edward Mack Scout Reservation',
    category: 'Scouting Camp',
    address: '2 Scout Ln, Newmanstown, PA 17073',
    oneWayMiles: 29.5,
    notes: 'Regional camporee & training weekend grounds',
    isBuiltIn: true,
  },
]

function parseCustomOffDayStops(raw?: string): OffDayStopWire[] {
  if (!raw || !raw.trim()) return []
  return raw
    .split(';;')
    .map((r) => r.split('|'))
    .filter((p) => p.length >= 6 && p[1].trim())
    .map((p) => ({
      id: p[0] || crypto.randomUUID(),
      name: p[1],
      category: p[2] || 'Custom',
      address: p[3] || '',
      oneWayMiles: parseFloat(p[4] || '10') || 10,
      notes: p[5] || '',
      isBuiltIn: false,
    }))
}

function encodeCustomOffDayStops(items: OffDayStopWire[]): string {
  return items
    .filter((i) => !i.isBuiltIn)
    .map((i) =>
      [
        cleanV54Token(i.id),
        cleanV54Token(i.name),
        cleanV54Token(i.category),
        cleanV54Token(i.address),
        i.oneWayMiles.toFixed(1),
        cleanV54Token(i.notes),
      ].join('|')
    )
    .join(';;')
}

export function OffDayKiaDestinationsWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const [filterCat, setFilterCat] = useState('ALL')
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [miles, setMiles] = useState('12.0')
  const [notes, setNotes] = useState('')

  const customStops = useMemo(
    () => parseCustomOffDayStops(settings[CUSTOM_OFFDAY_STOPS_KEY]),
    [settings]
  )
  const fieldStops: OffDayStopWire[] = useMemo(
    () =>
      parseAwayFields(settings[AWAY_FIELDS_KEY]).map((f) => ({
        id: `field-${f.id}`,
        name: `${f.venueName} (${f.sportTag})`,
        category: 'Sideline Field',
        address: f.addressOrTown,
        oneWayMiles: f.estOneWayMiles,
        notes: [f.fieldNumber ? `Field ${f.fieldNumber}` : '', f.parkingTip]
          .filter(Boolean)
          .join(' · '),
        isBuiltIn: true,
      })),
    [settings]
  )

  const allStops = useMemo(
    () => [...customStops, ...BUILT_IN_OFFDAY_STOPS, ...fieldStops],
    [customStops, fieldStops]
  )
  const filtered =
    filterCat === 'ALL' ? allStops : allStops.filter((s) => s.category === filterCat)

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    const added: OffDayStopWire = {
      id: crypto.randomUUID(),
      name: name.trim(),
      category: 'Custom',
      address: address.trim(),
      oneWayMiles: parseFloat(miles) || 10,
      notes: notes.trim(),
      isBuiltIn: false,
    }
    await onSaveSettings({
      [CUSTOM_OFFDAY_STOPS_KEY]: encodeCustomOffDayStops([added, ...customStops]),
    })
    setName('')
    setAddress('')
    setNotes('')
  }

  return (
    <CollapsibleV54Card
      title="2023 Kia Soul · Off-Day Camp & Family Destinations"
      subtitle="1-tap routing from Birdsboro 19508 (synced to Kia Soul Android Auto)"
      badge={`${allStops.length} Stops`}
      defaultOpen={false}
    >
      <div className="flex flex-wrap gap-1.5">
        {['ALL', 'Scouting Camp', 'Sideline Field', 'Family & Park', 'Custom'].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilterCat(cat)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold ${
              filterCat === cat
                ? 'bg-forest-800 text-white'
                : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {filtered.map((stop) => (
          <div
            key={stop.id}
            className="p-3.5 rounded-2xl bg-[var(--surface-muted)] flex items-start justify-between gap-3"
          >
            <div className="min-w-0 space-y-0.5">
              <div className="text-[10px] font-extrabold text-gold-600 dark:text-gold-400 uppercase">
                {stop.category} · ~{(stop.oneWayMiles * 2).toFixed(1)} mi RT
              </div>
              <p className="text-xs sm:text-sm font-bold text-[var(--ink-primary)]">{stop.name}</p>
              {stop.address && (
                <p className="text-xs text-[var(--ink-secondary)]">{stop.address}</p>
              )}
              {stop.notes && (
                <p className="text-[11px] text-[var(--ink-secondary)]">{stop.notes}</p>
              )}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <a
                href={mapsUrlFrom19508(stop.address || stop.name)}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 rounded-full bg-forest-800 text-gold-300 hover:bg-forest-700"
                title="Open Google Maps from 19508"
              >
                <Navigation className="w-3.5 h-3.5" />
              </a>
              {!stop.isBuiltIn && (
                <button
                  type="button"
                  onClick={() =>
                    onSaveSettings({
                      [CUSTOM_OFFDAY_STOPS_KEY]: encodeCustomOffDayStops(
                        customStops.filter((c) => c.id !== stop.id)
                      ),
                    })
                  }
                  className="p-1.5 text-[var(--ink-secondary)] hover:text-red-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 border-t border-[var(--border-subtle)]">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Place / Camp / Relative"
          className="px-3 py-2 rounded-xl surface-card border text-xs"
        />
        <input
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Address or Town"
          className="px-3 py-2 rounded-xl surface-card border text-xs"
        />
        <input
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Parking / Gate note"
          className="px-3 py-2 rounded-xl surface-card border text-xs"
        />
        <div className="flex gap-2">
          <input
            value={miles}
            onChange={(e) => setMiles(e.target.value)}
            placeholder="1-way mi"
            className="w-20 px-2.5 py-2 rounded-xl surface-card border text-xs"
          />
          <button
            type="submit"
            className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-bold"
          >
            <Plus className="w-3.5 h-3.5 text-gold-400" />
            Save
          </button>
        </div>
      </form>
    </CollapsibleV54Card>
  )
}

// ============================================================================
// 4. FAMILY -> SPORTS: AWAY-GAME FIELD & STADIUM DIRECTORY WEB CARD
// ============================================================================

export function AwayGameFieldDirectoryWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const venues = useMemo(() => parseAwayFields(settings[AWAY_FIELDS_KEY]), [settings])
  const [sportFilter, setSportFilter] = useState('ALL')
  const [copiedId, setCopiedId] = useState('')

  const [venueName, setVenueName] = useState('')
  const [sportTag, setSportTag] = useState(SPORT_TAGS[0])
  const [addressOrTown, setAddressOrTown] = useState('')
  const [fieldNumber, setFieldNumber] = useState('')
  const [parkingTip, setParkingTip] = useState('')
  const [chairCanopyRule, setChairCanopyRule] = useState('')
  const [estMiles, setEstMiles] = useState('10.0')

  const filtered =
    sportFilter === 'ALL' ? venues : venues.filter((v) => v.sportTag === sportFilter)

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!venueName.trim()) return
    const created: AwayFieldWire = {
      id: crypto.randomUUID(),
      venueName: venueName.trim(),
      sportTag,
      addressOrTown: addressOrTown.trim(),
      fieldNumber: fieldNumber.trim(),
      parkingTip: parkingTip.trim(),
      chairCanopyRule: chairCanopyRule.trim(),
      estOneWayMiles: parseFloat(estMiles) || 10,
    }
    await onSaveSettings({
      [AWAY_FIELDS_KEY]: encodeAwayFields([created, ...venues]),
    })
    setVenueName('')
    setAddressOrTown('')
    setFieldNumber('')
    setParkingTip('')
    setChairCanopyRule('')
  }

  return (
    <CollapsibleV54Card
      title="Away-Game Field & Stadium Directory"
      subtitle="GPS, Field #, Parking Tips & Chair/Canopy Rules (Synced with Alyssa's iPhone 15 Plus)"
      badge={`${venues.length} Fields`}
      defaultOpen={false}
    >
      <div className="flex flex-wrap gap-1.5">
        {['ALL', ...SPORT_TAGS].map((tag) => (
          <button
            key={tag}
            type="button"
            onClick={() => setSportFilter(tag)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold ${
              sportFilter === tag
                ? 'bg-forest-800 text-white'
                : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
            }`}
          >
            {tag}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {filtered.map((v) => (
          <div key={v.id} className="p-3.5 rounded-2xl bg-[var(--surface-muted)] space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-extrabold text-gold-600 dark:text-gold-400 uppercase">
                  {v.sportTag}
                  {v.fieldNumber ? ` · ${v.fieldNumber}` : ''}
                </div>
                <p className="text-sm font-extrabold text-[var(--ink-primary)]">{v.venueName}</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <a
                  href={mapsUrlFrom19508(v.addressOrTown || v.venueName)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1.5 rounded-full bg-forest-800 text-gold-300"
                  title="Directions from Birdsboro 19508"
                >
                  <MapPin className="w-3.5 h-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => {
                    const txt = [
                      `${v.venueName} (${v.sportTag})${v.fieldNumber ? ` — ${v.fieldNumber}` : ''}`,
                      v.addressOrTown ? `GPS: ${v.addressOrTown}` : '',
                      v.parkingTip ? `Parking: ${v.parkingTip}` : '',
                      v.chairCanopyRule ? `Sideline: ${v.chairCanopyRule}` : '',
                    ]
                      .filter(Boolean)
                      .join('\n')
                    navigator.clipboard?.writeText(txt)
                    setCopiedId(v.id)
                    setTimeout(() => setCopiedId(''), 1800)
                  }}
                  className="p-1.5 rounded-full surface-card border text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  title="Copy Carpool Pin"
                >
                  {copiedId === v.id ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSaveSettings({
                      [AWAY_FIELDS_KEY]: encodeAwayFields(venues.filter((x) => x.id !== v.id)),
                    })
                  }
                  className="p-1.5 text-[var(--ink-secondary)] hover:text-red-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            {v.addressOrTown && (
              <p className="text-xs text-[var(--ink-primary)]">
                📍 {v.addressOrTown} (~{v.estOneWayMiles} mi from 19508)
              </p>
            )}
            {v.parkingTip && (
              <p className="text-xs text-[var(--ink-secondary)]">🅿️ Parking: {v.parkingTip}</p>
            )}
            {v.chairCanopyRule && (
              <p className="text-xs text-[var(--ink-secondary)]">🪑 Chairs/Canopy: {v.chairCanopyRule}</p>
            )}
          </div>
        ))}
      </div>

      <form onSubmit={handleAdd} className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
        <div className="text-xs font-bold text-[var(--ink-primary)]">Add Away Complex / Stadium</div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            value={venueName}
            onChange={(e) => setVenueName(e.target.value)}
            placeholder="Complex / Stadium Name"
            className="px-3 py-2 rounded-xl surface-card border text-xs"
          />
          <select
            value={sportTag}
            onChange={(e) => setSportTag(e.target.value)}
            className="px-3 py-2 rounded-xl surface-card border text-xs"
          >
            {SPORT_TAGS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <input
            value={fieldNumber}
            onChange={(e) => setFieldNumber(e.target.value)}
            placeholder="Field / Diamond #"
            className="px-3 py-2 rounded-xl surface-card border text-xs"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            value={addressOrTown}
            onChange={(e) => setAddressOrTown(e.target.value)}
            placeholder="Address or Town"
            className="px-3 py-2 rounded-xl surface-card border text-xs"
          />
          <input
            value={parkingTip}
            onChange={(e) => setParkingTip(e.target.value)}
            placeholder="Parking Lot Tip"
            className="px-3 py-2 rounded-xl surface-card border text-xs"
          />
          <div className="flex gap-2">
            <input
              value={chairCanopyRule}
              onChange={(e) => setChairCanopyRule(e.target.value)}
              placeholder="Chairs / Canopy note"
              className="flex-1 px-3 py-2 rounded-xl surface-card border text-xs"
            />
            <input
              value={estMiles}
              onChange={(e) => setEstMiles(e.target.value)}
              placeholder="mi"
              className="w-16 px-2 py-2 rounded-xl surface-card border text-xs"
            />
          </div>
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-forest-800 hover:bg-forest-700 text-white text-xs font-bold"
        >
          <Plus className="w-3.5 h-3.5 text-gold-400" />
          Save Field to Sports &amp; Kia Directory
        </button>
      </form>
    </CollapsibleV54Card>
  )
}

// ============================================================================
// 5. SCOUTING -> 18 BADGES: POST-SESSION SUMMARY & BLUE CARD SENDER (YPT 2-DEEP)
// ============================================================================

const POST_SESSION_HISTORY_KEY = 'v54PostSessionHistory'

export function PostSessionBlueCardSenderWebCard({
  meritBadges,
  mbSessions,
  settings,
  onSaveSettings,
}: {
  meritBadges: MeritBadge[]
  mbSessions: MbSession[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const recentSession = useMemo(
    () => [...mbSessions].sort((a, b) => b.date.localeCompare(a.date))[0],
    [mbSessions]
  )
  const [badgeId, setBadgeId] = useState(
    recentSession?.badge_id || meritBadges[0]?.id || 'first-aid'
  )
  const selectedBadge = meritBadges.find((b) => b.id === badgeId) || meritBadges[0]
  const prereqList: string[] = useMemo(() => {
    if (!selectedBadge?.prerequisites) return []
    return Array.isArray(selectedBadge.prerequisites) ? selectedBadge.prerequisites : []
  }, [selectedBadge])

  const [scoutName, setScoutName] = useState(recentSession?.scout_name || '')
  const [troopLabel, setTroopLabel] = useState('Troop ')
  const [sessionDate, setSessionDate] = useState(recentSession?.date || todayIso())
  const [sessionFormat, setSessionFormat] = useState(recentSession?.format || 'In-Person')
  const [statusLabel, setStatusLabel] = useState<'Partial' | 'Completed'>('Partial')
  const [checkedReqs, setCheckedReqs] = useState<string[]>([])
  const [completedExtra, setCompletedExtra] = useState('')
  const [remainingExtra, setRemainingExtra] = useState('')
  const [nextStepNote, setNextStepNote] = useState('')
  const [copied, setCopied] = useState(false)

  const summaryText = useMemo(() => {
    const scout = scoutName.trim() || 'Scout'
    const troop = troopLabel.trim() || 'Unit'
    const eagleTag = selectedBadge?.is_eagle ? ' (Eagle-Required)' : ''
    const doneCombined = [...checkedReqs, completedExtra.trim()].filter(Boolean).join('; ')
    const unchecked =
      checkedReqs.length > 0 ? prereqList.filter((r) => !checkedReqs.includes(r)) : []
    const remCombined =
      statusLabel === 'Completed'
        ? 'None — all Merit Badge requirements verified complete!'
        : [...unchecked, remainingExtra.trim()].filter(Boolean).join('; ') ||
          'See remaining open prerequisites on Blue Card / Scoutbook Plus'
    const nextClean =
      nextStepNote.trim() ||
      (statusLabel === 'Completed'
        ? 'Ready for Counselor signature in Scoutbook Plus / Application for Merit Badge (34124) & Unit Leader review.'
        : 'Reply-all with a parent/guardian copied when ready to book a Mon, Tue, or Sat follow-up session.')

    return [
      'SCOUTING AMERICA — MERIT BADGE SESSION & BLUE CARD UPDATE',
      'YPT Two-Deep Notice: Please keep Parent/Guardian and Unit Leader / Advancement Chair copied on all replies.',
      '--------------------------------------------------',
      `Scout: ${scout} (${troop})`,
      `Merit Badge: ${selectedBadge?.name || 'Merit Badge'}${eagleTag}`,
      `Session Date: ${sessionDate} (${sessionFormat})`,
      `Blue Card / Scoutbook Plus Status: ${statusLabel.toUpperCase()}`,
      '',
      'Completed Today:',
      `• ${doneCombined || 'Reviewed core discussions and active requirements'}`,
      '',
      'Remaining Requirements:',
      `• ${remCombined}`,
      '',
      'Next Steps:',
      `• ${nextClean}`,
      '',
      'Yours in Scouting,',
      'Chad Geist · Merit Badge Counselor, Hawk Mountain Council #528 (Frontier District)',
    ].join('\n')
  }, [
    scoutName,
    troopLabel,
    selectedBadge,
    sessionDate,
    sessionFormat,
    statusLabel,
    checkedReqs,
    prereqList,
    completedExtra,
    remainingExtra,
    nextStepNote,
  ])

  const historyRows = useMemo(() => {
    const raw = settings[POST_SESSION_HISTORY_KEY] || ''
    if (!raw.trim()) return []
    return raw
      .split(';;')
      .map((r) => r.split('|'))
      .filter((p) => p.length >= 7 && p[3])
  }, [settings])

  const recordLog = async () => {
    const row = [
      crypto.randomUUID(),
      cleanV54Token(sessionDate),
      cleanV54Token(badgeId),
      cleanV54Token(selectedBadge?.name || badgeId),
      cleanV54Token(scoutName || 'Scout'),
      cleanV54Token(troopLabel || 'Unit'),
      statusLabel,
      cleanV54Token(completedExtra || 'Session logged'),
      cleanV54Token(remainingExtra || ''),
    ].join('|')
    const prev = (settings[POST_SESSION_HISTORY_KEY] || '')
      .split(';;')
      .filter(Boolean)
      .slice(0, 24)
    await onSaveSettings({ [POST_SESSION_HISTORY_KEY]: [row, ...prev].join(';;') })
  }

  return (
    <CollapsibleV54Card
      title="Post-Session Summary & Blue Card Sender"
      subtitle="Scouting America YPT 2-Deep progress update (Parent + Unit Leader copy)"
      badge={statusLabel}
      defaultOpen={false}
    >
      {mbSessions.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {[...mbSessions]
            .sort((a, b) => b.date.localeCompare(a.date))
            .slice(0, 4)
            .map((s) => {
              const bName = meritBadges.find((b) => b.id === s.badge_id)?.name || s.badge_id
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setBadgeId(s.badge_id)
                    setScoutName(s.scout_name)
                    setSessionDate(s.date)
                    setSessionFormat(s.format)
                    setCheckedReqs([])
                  }}
                  className="px-3 py-1 rounded-full bg-[var(--surface-muted)] hover:bg-forest-800 hover:text-white text-xs font-semibold"
                >
                  {s.scout_name} · {bName} ({s.date})
                </button>
              )
            })}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
        <select
          value={badgeId}
          onChange={(e) => {
            setBadgeId(e.target.value)
            setCheckedReqs([])
          }}
          className="px-3 py-2 rounded-xl surface-card border text-xs font-semibold"
        >
          {meritBadges.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name} {b.is_eagle ? '★' : ''}
            </option>
          ))}
        </select>
        <input
          value={scoutName}
          onChange={(e) => setScoutName(e.target.value)}
          placeholder="Scout First Name & Initial"
          className="px-3 py-2 rounded-xl surface-card border text-xs"
        />
        <input
          value={troopLabel}
          onChange={(e) => setTroopLabel(e.target.value)}
          placeholder="Troop #"
          className="px-3 py-2 rounded-xl surface-card border text-xs"
        />
        <div className="inline-flex p-1 rounded-xl bg-[var(--surface-muted)]">
          {(['Partial', 'Completed'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusLabel(st)}
              className={`flex-1 py-1 rounded-lg text-xs font-bold ${
                statusLabel === st ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {prereqList.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-bold text-[var(--ink-secondary)]">
            Tap Prerequisites Verified Today:
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {prereqList.map((req) => (
              <label
                key={req}
                className="flex items-center gap-2 p-2 rounded-xl bg-[var(--surface-muted)] text-xs cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={checkedReqs.includes(req)}
                  onChange={() =>
                    setCheckedReqs((prev) =>
                      prev.includes(req) ? prev.filter((x) => x !== req) : [...prev, req]
                    )
                  }
                  className="rounded accent-forest-700"
                />
                <span>{req}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <input
          value={completedExtra}
          onChange={(e) => setCompletedExtra(e.target.value)}
          placeholder="Requirements completed today (e.g. Req 1, 2a-c)"
          className="px-3 py-2 rounded-xl surface-card border text-xs"
        />
        {statusLabel === 'Partial' && (
          <input
            value={remainingExtra}
            onChange={(e) => setRemainingExtra(e.target.value)}
            placeholder="Remaining requirements"
            className="px-3 py-2 rounded-xl surface-card border text-xs"
          />
        )}
        <input
          value={nextStepNote}
          onChange={(e) => setNextStepNote(e.target.value)}
          placeholder="Next step note (optional)"
          className="px-3 py-2 rounded-xl surface-card border text-xs"
        />
      </div>

      <pre className="p-3.5 rounded-2xl bg-[var(--surface-muted)] text-xs whitespace-pre-wrap font-sans leading-relaxed text-[var(--ink-primary)]">
        {summaryText}
      </pre>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={async () => {
            navigator.clipboard?.writeText(summaryText)
            setCopied(true)
            setTimeout(() => setCopied(false), 1800)
            await recordLog()
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-forest-800 hover:bg-forest-700 text-white text-xs font-bold"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <ShieldCheck className="w-3.5 h-3.5 text-gold-400" />}
          {copied ? 'Copied YPT 2-Deep Summary!' : 'Copy YPT Blue Card Summary'}
        </button>

        <a
          href={`mailto:?subject=${encodeURIComponent(`Merit Badge Update (${selectedBadge?.name || 'Scouting'}) — ${scoutName || 'Scout'} [Parent & Unit Leader Copy]`)}&body=${encodeURIComponent(summaryText)}`}
          onClick={() => {
            void recordLog()
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full surface-card border text-xs font-bold text-[var(--ink-primary)]"
        >
          <Send className="w-3.5 h-3.5" />
          Open Email Draft (2-Deep)
        </a>
      </div>

      {historyRows.length > 0 && (
        <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1">
          <div className="text-[11px] font-bold text-[var(--ink-secondary)]">
            Recent Blue Card Summaries Sent ({historyRows.length})
          </div>
          {historyRows.slice(0, 3).map((r) => (
            <p key={r[0]} className="text-xs text-[var(--ink-secondary)]">
              • {r[1]} · {r[4]} ({r[5]}) — {r[3]} [{r[6]}]
            </p>
          ))}
        </div>
      )}
    </CollapsibleV54Card>
  )
}

// ============================================================================
// 6. FAMILY -> MOM & DANNY: MOM APPOINTMENT RIDE TRACKER & "TELL DANNY" QUEUE
// ============================================================================

const MOM_RIDES_KEY = 'v54MomAppointments'
const DANNY_QUEUE_KEY = 'v54TellDannyQueue'

interface MomRideWire {
  id: string
  dateIso: string
  timeLabel: string
  title: string
  location: string
  driverAssigned: string
  pickupBufferMin: number
  completed: boolean
}

interface DannyTopicWire {
  id: string
  addedDateIso: string
  category: string
  topicText: string
  discussed: boolean
}

function parseMomRides(raw?: string): MomRideWire[] {
  if (!raw || !raw.trim()) return []
  return raw
    .split(';;')
    .map((r) => r.split('|'))
    .filter((p) => p.length >= 8 && p[3].trim())
    .map((p) => ({
      id: p[0] || crypto.randomUUID(),
      dateIso: p[1],
      timeLabel: p[2],
      title: p[3],
      location: p[4],
      driverAssigned: p[5] || 'Chad',
      pickupBufferMin: parseInt(p[6] || '20', 10) || 20,
      completed: p[7] === '1',
    }))
}

function encodeMomRides(items: MomRideWire[]): string {
  return items
    .map((m) =>
      [
        cleanV54Token(m.id),
        cleanV54Token(m.dateIso),
        cleanV54Token(m.timeLabel),
        cleanV54Token(m.title),
        cleanV54Token(m.location),
        cleanV54Token(m.driverAssigned),
        String(m.pickupBufferMin),
        m.completed ? '1' : '0',
      ].join('|')
    )
    .join(';;')
}

function parseDannyTopics(raw?: string): DannyTopicWire[] {
  if (!raw || !raw.trim()) return []
  return raw
    .split(';;')
    .map((r) => r.split('|'))
    .filter((p) => p.length >= 5 && p[3].trim())
    .map((p) => ({
      id: p[0] || crypto.randomUUID(),
      addedDateIso: p[1],
      category: p[2] || 'Family',
      topicText: p[3],
      discussed: p[4] === '1',
    }))
}

function encodeDannyTopics(items: DannyTopicWire[]): string {
  return items
    .map((t) =>
      [
        cleanV54Token(t.id),
        cleanV54Token(t.addedDateIso),
        cleanV54Token(t.category),
        cleanV54Token(t.topicText),
        t.discussed ? '1' : '0',
      ].join('|')
    )
    .join(';;')
}

export function MomRideAndTellDannyWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const momRides = useMemo(() => parseMomRides(settings[MOM_RIDES_KEY]), [settings])
  const dannyTopics = useMemo(() => parseDannyTopics(settings[DANNY_QUEUE_KEY]), [settings])
  const [subTab, setSubTab] = useState<'mom' | 'danny'>('mom')

  const [mDate, setMDate] = useState(todayIso())
  const [mTime, setMTime] = useState('10:00 AM')
  const [mTitle, setMTitle] = useState('')
  const [mLoc, setMLoc] = useState('')
  const [mDriver, setMDriver] = useState('Chad')
  const [mBuffer, setMBuffer] = useState('20')

  const [dCat, setDCat] = useState('Kids & Sports')
  const [dTopic, setDTopic] = useState('')

  const openMom = momRides.filter((m) => !m.completed).length
  const openDanny = dannyTopics.filter((d) => !d.discussed).length

  const addMomRide = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!mTitle.trim()) return
    const created: MomRideWire = {
      id: crypto.randomUUID(),
      dateIso: mDate || todayIso(),
      timeLabel: mTime || '10:00 AM',
      title: mTitle.trim(),
      location: mLoc.trim(),
      driverAssigned: mDriver,
      pickupBufferMin: parseInt(mBuffer, 10) || 20,
      completed: false,
    }
    await onSaveSettings({ [MOM_RIDES_KEY]: encodeMomRides([created, ...momRides]) })
    setMTitle('')
    setMLoc('')
  }

  const addDannyTopic = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!dTopic.trim()) return
    const created: DannyTopicWire = {
      id: crypto.randomUUID(),
      addedDateIso: todayIso(),
      category: dCat,
      topicText: dTopic.trim(),
      discussed: false,
    }
    await onSaveSettings({ [DANNY_QUEUE_KEY]: encodeDannyTopics([created, ...dannyTopics]) })
    setDTopic('')
  }

  return (
    <CollapsibleV54Card
      title={'Mom (Donna) Rides & "Tell Danny" Queue'}
      subtitle="Shared ride assignments + South Carolina brother catch-up topics"
      badge={`${openMom} Mom · ${openDanny} Danny`}
      defaultOpen={false}
    >
      <div className="inline-flex p-1 rounded-2xl bg-[var(--surface-muted)] gap-1">
        <button
          type="button"
          onClick={() => setSubTab('mom')}
          className={`px-4 py-1.5 rounded-xl text-xs font-bold ${
            subTab === 'mom' ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
          }`}
        >
          Mom Rides ({openMom})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('danny')}
          className={`px-4 py-1.5 rounded-xl text-xs font-bold ${
            subTab === 'danny' ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
          }`}
        >
          Tell Danny ({openDanny})
        </button>
      </div>

      {subTab === 'mom' ? (
        <div className="space-y-3">
          {momRides.length === 0 ? (
            <p className="text-xs text-[var(--ink-secondary)]">
              No upcoming rides logged for Mom (Donna). Add medical appointments, pharmacy runs, or household pickups below so you and Alyssa always see who&apos;s driving.
            </p>
          ) : (
            <div className="space-y-2">
              {momRides.map((ride) => (
                <div
                  key={ride.id}
                  className="p-3 rounded-2xl bg-[var(--surface-muted)] flex items-center justify-between gap-3"
                >
                  <label className="flex items-start gap-2.5 cursor-pointer min-w-0">
                    <input
                      type="checkbox"
                      checked={ride.completed}
                      onChange={() =>
                        onSaveSettings({
                          [MOM_RIDES_KEY]: encodeMomRides(
                            momRides.map((x) =>
                              x.id === ride.id ? { ...x, completed: !x.completed } : x
                            )
                          ),
                        })
                      }
                      className="mt-1 rounded accent-forest-700"
                    />
                    <div className="min-w-0">
                      <div className="text-[10px] font-extrabold text-gold-600 dark:text-gold-400 uppercase">
                        {ride.dateIso} · {ride.timeLabel} · Driver: {ride.driverAssigned} ({ride.pickupBufferMin}m buffer)
                      </div>
                      <p
                        className={`text-xs sm:text-sm font-bold ${
                          ride.completed ? 'line-through text-[var(--ink-secondary)]' : ''
                        }`}
                      >
                        {ride.title}
                      </p>
                      {ride.location && (
                        <p className="text-xs text-[var(--ink-secondary)]">{ride.location}</p>
                      )}
                    </div>
                  </label>
                  <div className="flex items-center gap-1 shrink-0">
                    {ride.location && (
                      <a
                        href={mapsUrlFrom19508(ride.location)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded-full bg-forest-800 text-gold-300"
                      >
                        <Compass className="w-3.5 h-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onSaveSettings({
                          [MOM_RIDES_KEY]: encodeMomRides(
                            momRides.filter((x) => x.id !== ride.id)
                          ),
                        })
                      }
                      className="p-1.5 text-[var(--ink-secondary)] hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={addMomRide} className="grid grid-cols-1 sm:grid-cols-6 gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <input
              type="date"
              value={mDate}
              onChange={(e) => setMDate(e.target.value)}
              className="px-2.5 py-2 rounded-xl surface-card border text-xs"
            />
            <input
              value={mTime}
              onChange={(e) => setMTime(e.target.value)}
              placeholder="Time"
              className="px-2.5 py-2 rounded-xl surface-card border text-xs"
            />
            <input
              value={mTitle}
              onChange={(e) => setMTitle(e.target.value)}
              placeholder="Appointment / Errand"
              className="px-2.5 py-2 rounded-xl surface-card border text-xs sm:col-span-2"
            />
            <input
              value={mLoc}
              onChange={(e) => setMLoc(e.target.value)}
              placeholder="Office / Address"
              className="px-2.5 py-2 rounded-xl surface-card border text-xs"
            />
            <div className="flex gap-1.5">
              <select
                value={mDriver}
                onChange={(e) => setMDriver(e.target.value)}
                className="px-2 py-2 rounded-xl surface-card border text-xs"
              >
                {['Chad', 'Alyssa', 'Shared'].map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <input
                value={mBuffer}
                onChange={(e) => setMBuffer(e.target.value)}
                title="Pickup buffer minutes"
                className="w-12 px-2 py-2 rounded-xl surface-card border text-xs"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-xl bg-forest-800 text-white text-xs font-bold"
              >
                Add
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="space-y-3">
          {dannyTopics.length === 0 ? (
            <p className="text-xs text-[var(--ink-secondary)]">
              Jot down kids&apos; rank wins, BICYFL/softball highlights, or Philly sports takes during the week so they&apos;re right in front of you when you call Danny in South Carolina.
            </p>
          ) : (
            <div className="space-y-2">
              {dannyTopics.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-2xl bg-[var(--surface-muted)] flex items-center justify-between gap-3"
                >
                  <label className="flex items-start gap-2.5 cursor-pointer min-w-0">
                    <input
                      type="checkbox"
                      checked={item.discussed}
                      onChange={() =>
                        onSaveSettings({
                          [DANNY_QUEUE_KEY]: encodeDannyTopics(
                            dannyTopics.map((x) =>
                              x.id === item.id ? { ...x, discussed: !x.discussed } : x
                            )
                          ),
                        })
                      }
                      className="mt-1 rounded accent-forest-700"
                    />
                    <div>
                      <div className="text-[10px] font-extrabold text-gold-600 dark:text-gold-400 uppercase">
                        {item.category} · Added {item.addedDateIso}
                      </div>
                      <p
                        className={`text-xs sm:text-sm ${
                          item.discussed ? 'line-through text-[var(--ink-secondary)]' : ''
                        }`}
                      >
                        {item.topicText}
                      </p>
                    </div>
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      onSaveSettings({
                        [DANNY_QUEUE_KEY]: encodeDannyTopics(
                          dannyTopics.filter((x) => x.id !== item.id)
                        ),
                      })
                    }
                    className="p-1.5 text-[var(--ink-secondary)] hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}

              {openDanny > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onSaveSettings({
                      [DANNY_QUEUE_KEY]: encodeDannyTopics(
                        dannyTopics.map((x) => ({ ...x, discussed: true }))
                      ),
                      dannyLastContact: todayIso(),
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full surface-card border text-xs font-bold text-[var(--ink-primary)]"
                >
                  <PhoneCall className="w-3.5 h-3.5 text-emerald-500" />
                  Mark All Shared &amp; Stamp Danny Call Today
                </button>
              )}
            </div>
          )}

          <form onSubmit={addDannyTopic} className="flex flex-wrap gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <select
              value={dCat}
              onChange={(e) => setDCat(e.target.value)}
              className="px-3 py-2 rounded-xl surface-card border text-xs"
            >
              {['Kids & Sports', 'Scouting', 'Family', 'Philly Sports'].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              value={dTopic}
              onChange={(e) => setDTopic(e.target.value)}
              placeholder='Add "Tell Danny" topic…'
              className="flex-1 min-w-[180px] px-3 py-2 rounded-xl surface-card border text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-bold"
            >
              <Plus className="w-3.5 h-3.5 text-gold-400" />
              Queue for Danny
            </button>
          </form>
        </div>
      )}
    </CollapsibleV54Card>
  )
}
