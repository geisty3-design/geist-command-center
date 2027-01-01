import React, { useMemo, useState } from 'react'
import {
  Award,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  Coffee,
  Compass,
  Copy,
  Edit3,
  HeartPulse,
  MapPin,
  Moon,
  Trash2,
  Trophy,
} from 'lucide-react'
import type { Clinic, CouncilEvent, MbSession, Shift } from '../types'
import { todayIso } from '../utils/date'

// ============================================================================
// GEIST COMMAND CENTER — WAVE 7 (v5.9.0) WEB & ALYSSA IPHONE 15 PLUS SUITE
// 1:1 Google Drive JSON compatible with Android (`Version59FlagshipEngines.kt`):
//   1. NextDayOfficeBedtimePlannerWebCard (Tomorrow's Office Sleep & Bedtime)
//   2. KittatinnyOaAndServiceHoursWebCard (Kittatinny Lodge #5 OA & Service Hrs)
//   3. EagleServiceProjectPlannerWebCard  (Aubree & Chase Eagle Project Workbook)
//   4. TravelClinicLunchAndBreakSpotWebCard (30-Min Lunch & Fast Pickup)
//   5. DualKiaRoadsideAndTireKitWebCard   (2023 & 2016 Kia Cold PSI & Roadside)
//   6. FamilyPhysicalsAndHealthPrepWebCard (PIAA/BSA Camp Forms & Donna Prep)
//   7. DowntimeTrophyAndWatchlistWebCard  (CFB 26/Madden 26 Trophies + Watchlist)
// ============================================================================

function CollapsibleV59Card({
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
  icon: React.ReactNode
  defaultOpen?: boolean
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 sm:p-6 space-y-4 shadow-sm">
      <div
        className="flex items-center justify-between gap-3 cursor-pointer select-none"
        onClick={() => setOpen((v) => !v)}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-forest-800 text-gold-300 flex items-center justify-center shrink-0">
            {icon}
          </div>
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-extrabold text-[var(--ink-primary)] truncate">
              {title}
            </h3>
            <p className="text-xs text-[var(--ink-secondary)] truncate">{subtitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="px-2.5 py-1 rounded-full bg-gold-500/20 text-forest-900 dark:text-gold-300 text-[11px] font-extrabold">
            {badge}
          </span>
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </div>
      {open && <div className="space-y-3 pt-1">{children}</div>}
    </section>
  )
}

function parseHhMmToMinutes(raw: string, fallbackMin: number): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec((raw || '').trim())
  if (!m) return fallbackMin
  const hh = Number(m[1])
  const mm = Number(m[2])
  if (Number.isNaN(hh) || Number.isNaN(mm)) return fallbackMin
  return ((hh * 60 + mm) % 1440 + 1440) % 1440
}

function minutesTo24h(totalMin: number): string {
  const norm = ((Math.round(totalMin) % 1440) + 1440) % 1440
  const hh = Math.floor(norm / 60)
  const mm = norm % 60
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
}

function minutesTo12h(totalMin: number): string {
  const norm = ((Math.round(totalMin) % 1440) + 1440) % 1440
  const hh24 = Math.floor(norm / 60)
  const mm = norm % 60
  const suffix = hh24 >= 12 ? 'PM' : 'AM'
  const hh12 = hh24 % 12 === 0 ? 12 : hh24 % 12
  return `${hh12}:${String(mm).padStart(2, '0')} ${suffix}`
}

function addDaysIsoV59(baseIso: string, days: number): string {
  const d = new Date(`${baseIso}T00:00:00`)
  if (Number.isNaN(d.getTime())) return baseIso
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

function addMonthsIsoV59(baseIso: string, months: number): string {
  const d = new Date(`${baseIso}T00:00:00`)
  if (Number.isNaN(d.getTime())) return baseIso
  d.setMonth(d.getMonth() + months)
  return d.toISOString().slice(0, 10)
}

function diffDaysIsoV59(fromIso: string, toIso: string): number | null {
  if (!fromIso || !toIso) return null
  const a = new Date(`${fromIso}T00:00:00`)
  const b = new Date(`${toIso}T00:00:00`)
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null
  return Math.round((b.getTime() - a.getTime()) / 86_400_000)
}

// ============================================================================
// 1. TOMORROW'S OFFICE SLEEP & BEDTIME PLANNER
// ============================================================================

export interface BedtimePlannerWebPrefs {
  targetSleepHours: number
  morningPrepMinutes: number
  fallAsleepMinutes: number
  windDownMinutes: number
  winterFrostBufferMinutes: number
  defaultShiftStart24: string
  offDayTargetWake24: string
  nightPrepDateIso: string
  scrubsReady: boolean
  lunchPacked: boolean
  kiaKeysFuelReady: boolean
  devicesCharging: boolean
}

export function computeWebTomorrowBedtimePlan({
  today,
  clinics,
  shifts,
  mbSessions = [],
  councilEvents = [],
  prefs,
  previewClinicId = '',
  previewStart24 = '',
}: {
  today: string
  clinics: Clinic[]
  shifts: Shift[]
  mbSessions?: MbSession[]
  councilEvents?: CouncilEvent[]
  prefs: BedtimePlannerWebPrefs
  previewClinicId?: string
  previewStart24?: string
}) {
  const tomorrowIso = addDaysIsoV59(today, 1)
  const clinicMap = new Map(clinics.map((c) => [c.id, c]))
  const scheduledTomorrow = [...shifts]
    .filter((s) => s.date === tomorrowIso)
    .sort((a, b) => a.start_time.localeCompare(b.start_time))[0]

  const overrideClinic = previewClinicId ? clinicMap.get(previewClinicId) : undefined
  const prepDone = [
    prefs.scrubsReady,
    prefs.lunchPacked,
    prefs.kiaKeysFuelReady,
    prefs.devicesCharging,
  ].filter(Boolean).length

  const sleepMinutesTotal = Math.round(prefs.targetSleepHours * 60) + prefs.fallAsleepMinutes
  const cycles = prefs.targetSleepHours / 1.5
  const sleepCyclesLabel =
    Math.abs(cycles - Math.round(cycles)) < 0.08
      ? `${Math.round(cycles)} full 90m cycles`
      : `${cycles.toFixed(1)} sleep cycles`

  if (overrideClinic || scheduledTomorrow) {
    const isOverride = Boolean(overrideClinic)
    const activeClinicId = overrideClinic?.id || scheduledTomorrow!.clinic_id
    const clinic = overrideClinic || clinicMap.get(activeClinicId)
    const officeName = clinic?.name || activeClinicId
    const start24 =
      previewStart24 ||
      (!isOverride && scheduledTomorrow ? scheduledTomorrow.start_time : '') ||
      scheduledTomorrow?.start_time ||
      prefs.defaultShiftStart24
    const driveMinutes = clinic?.est_drive_minutes ?? 25
    const bufferMinutes = !isOverride && scheduledTomorrow ? scheduledTomorrow.buffer_minutes : 15
    const frostMin = prefs.winterFrostBufferMinutes
    const rtMiles =
      !isOverride && scheduledTomorrow && scheduledTomorrow.round_trip_miles > 0
        ? scheduledTomorrow.round_trip_miles
        : Math.round(((clinic?.one_way_miles ?? 10) * 2) * 10) / 10

    const startMin = parseHhMmToMinutes(start24, 7 * 60 + 45)
    const leaveMin =
      !isOverride && !previewStart24 && scheduledTomorrow?.leave_by
        ? parseHhMmToMinutes(scheduledTomorrow.leave_by, 7 * 60) - frostMin
        : startMin - (driveMinutes + bufferMinutes + frostMin)
    const wakeMin = leaveMin - prefs.morningPrepMinutes
    const bedMin = wakeMin - sleepMinutesTotal
    const windDownMin = bedMin - prefs.windDownMinutes
    const caffeineMin = bedMin - 8 * 60

    const wakeNorm = ((wakeMin % 1440) + 1440) % 1440
    const bedNorm = ((bedMin % 1440) + 1440) % 1440
    const isEarlyMorningCommute = wakeNorm <= 5 * 60 + 45 || (bedNorm >= 18 * 60 && bedNorm <= 22 * 60)

    const headlineLabel = isOverride ? `What-If Preview · ${officeName}` : `Tomorrow · ${officeName}`
    const summaryShareText = `Tonight's Sleep Plan (${headlineLabel}): Lights-out by ${minutesTo12h(bedMin)} (screens off ${minutesTo12h(windDownMin)}) -> Wake ${minutesTo12h(wakeMin)} -> Leave Birdsboro 19508 by ${minutesTo12h(leaveMin)} for ${minutesTo12h(startMin)} shift (${driveMinutes} min drive).`

    return {
      tomorrowIso,
      headlineLabel,
      clinicId: activeClinicId,
      officeName,
      driveMinutes,
      roundTripMiles: rtMiles,
      shiftStart24: minutesTo24h(startMin),
      shiftStart12h: minutesTo12h(startMin),
      leaveBy12h: minutesTo12h(leaveMin),
      wakeAlarm12h: minutesTo12h(wakeMin),
      bedtime12h: minutesTo12h(bedMin),
      windDown12h: minutesTo12h(windDownMin),
      caffeineCutoff12h: minutesTo12h(caffeineMin),
      sleepCyclesLabel,
      prepDone,
      isEarlyMorningCommute,
      summaryShareText,
    }
  }

  const earlyMb = [...mbSessions]
    .filter((m) => m.date === tomorrowIso)
    .sort((a, b) => a.start_time.localeCompare(b.start_time))[0]
  const earlyCouncil = [...councilEvents]
    .filter((c) => c.date === tomorrowIso && /^\d{2}:\d{2}$/.test(c.time))
    .sort((a, b) => a.time.localeCompare(b.time))[0]

  const candidates = [
    earlyMb ? { time: earlyMb.start_time, title: `MB Session (${earlyMb.scout_name})` } : null,
    earlyCouncil ? { time: earlyCouncil.time, title: earlyCouncil.title } : null,
  ]
    .filter((x): x is { time: string; title: string } => Boolean(x))
    .sort((a, b) => a.time.localeCompare(b.time))

  const earliest = candidates[0]
  let wakeMin = parseHhMmToMinutes(prefs.offDayTargetWake24, 7 * 60)
  let leaveMin = wakeMin + prefs.morningPrepMinutes
  let headlineLabel = 'Off-Day Recovery Sleep'

  if (earliest && parseHhMmToMinutes(earliest.time, 10 * 60) < 10 * 60) {
    const evtStart = parseHhMmToMinutes(earliest.time, 8 * 60 + 30)
    leaveMin = evtStart - 25
    wakeMin = leaveMin - prefs.morningPrepMinutes
    headlineLabel = `Off-Day · ${earliest.title}`
  }

  const bedMin = wakeMin - sleepMinutesTotal
  const windDownMin = bedMin - prefs.windDownMinutes
  const caffeineMin = bedMin - 8 * 60
  const summaryShareText = `Tonight's Recovery Sleep Plan (${headlineLabel}): Lights-out by ${minutesTo12h(bedMin)} (screens off ${minutesTo12h(windDownMin)}) -> Target wake ${minutesTo12h(wakeMin)} (${prefs.targetSleepHours}h sleep).`

  return {
    tomorrowIso,
    headlineLabel,
    clinicId: '',
    officeName: earliest?.title || 'No Clinic Shift Tomorrow',
    driveMinutes: 0,
    roundTripMiles: 0,
    shiftStart24: minutesTo24h(leaveMin),
    shiftStart12h: minutesTo12h(leaveMin),
    leaveBy12h: minutesTo12h(leaveMin),
    wakeAlarm12h: minutesTo12h(wakeMin),
    bedtime12h: minutesTo12h(bedMin),
    windDown12h: minutesTo12h(windDownMin),
    caffeineCutoff12h: minutesTo12h(caffeineMin),
    sleepCyclesLabel,
    prepDone,
    isEarlyMorningCommute: false,
    summaryShareText,
  }
}

export function useBedtimePlannerPrefs(settings: Record<string, string>): BedtimePlannerWebPrefs {
  const today = todayIso()
  return useMemo(() => {
    const def: BedtimePlannerWebPrefs = {
      targetSleepHours: 7.5,
      morningPrepMinutes: 45,
      fallAsleepMinutes: 15,
      windDownMinutes: 30,
      winterFrostBufferMinutes: 0,
      defaultShiftStart24: '07:45',
      offDayTargetWake24: '07:00',
      nightPrepDateIso: today,
      scrubsReady: false,
      lunchPacked: false,
      kiaKeysFuelReady: false,
      devicesCharging: false,
    }
    try {
      const p = JSON.parse(settings.v59BedtimePlannerJson || 'null')
      if (!p) return def
      const sameNight = p.nightPrepDateIso === today
      return {
        ...def,
        ...p,
        nightPrepDateIso: today,
        scrubsReady: sameNight ? Boolean(p.scrubsReady) : false,
        lunchPacked: sameNight ? Boolean(p.lunchPacked) : false,
        kiaKeysFuelReady: sameNight ? Boolean(p.kiaKeysFuelReady) : false,
        devicesCharging: sameNight ? Boolean(p.devicesCharging) : false,
      }
    } catch {
      return def
    }
  }, [settings.v59BedtimePlannerJson, today])
}

export function NextDayOfficeBedtimePlannerWebCard({
  clinics,
  shifts,
  mbSessions = [],
  councilEvents = [],
  settings,
  onSaveSettings,
  defaultOpen = false,
}: {
  clinics: Clinic[]
  shifts: Shift[]
  mbSessions?: MbSession[]
  councilEvents?: CouncilEvent[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
  defaultOpen?: boolean
}) {
  const today = todayIso()
  const prefs = useBedtimePlannerPrefs(settings)
  const [previewClinicId, setPreviewClinicId] = useState('')
  const [previewStart24, setPreviewStart24] = useState('')
  const [copied, setCopied] = useState(false)

  const plan = useMemo(
    () =>
      computeWebTomorrowBedtimePlan({
        today,
        clinics,
        shifts,
        mbSessions,
        councilEvents,
        prefs,
        previewClinicId,
        previewStart24,
      }),
    [today, clinics, shifts, mbSessions, councilEvents, prefs, previewClinicId, previewStart24]
  )

  const savePrefs = async (next: BedtimePlannerWebPrefs) => {
    await onSaveSettings({ v59BedtimePlannerJson: JSON.stringify(next) })
  }

  const orderedClinics = useMemo(() => {
    const core = [
      'exeter',
      'wyomissing',
      'pottstown',
      'douglassville',
      'kutztown',
      'macungie',
      'schnecksville',
      'lancaster',
      'lewisburg',
      'hanover',
    ]
    const map = new Map(clinics.map((c) => [c.id, c]))
    const top = core.map((id) => map.get(id)).filter((c): c is Clinic => Boolean(c))
    const rest = clinics.filter((c) => !core.includes(c.id)).sort((a, b) => a.name.localeCompare(b.name))
    return [...top, ...rest]
  }, [clinics])

  return (
    <CollapsibleV59Card
      title="Tomorrow's Office Bedtime & Wake Planner"
      subtitle={`${plan.headlineLabel} · Bed ${plan.bedtime12h} · Wake ${plan.wakeAlarm12h} · Leave ${plan.leaveBy12h}`}
      badge={`Bed ${plan.bedtime12h}`}
      icon={<Moon className="w-5 h-5" />}
      defaultOpen={defaultOpen}
    >
      <div className="rounded-2xl bg-forest-900 text-white p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold uppercase tracking-wider text-gold-300">
          <span>{plan.headlineLabel}</span>
          <span>
            {prefs.targetSleepHours.toFixed(1)}h · {plan.sleepCyclesLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-[11px] text-white/75">Best Time to Go to Bed</div>
            <div className="text-2xl sm:text-3xl font-extrabold text-gold-300 tabular-nums">
              {plan.bedtime12h}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[11px] text-white/75">Wake-Up Alarm</div>
            <div className="text-xl sm:text-2xl font-extrabold text-white tabular-nums">
              {plan.wakeAlarm12h}
            </div>
          </div>
        </div>

        <div className="pt-2 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span>Screens Off &amp; Wind-Down: {plan.windDown12h}</span>
          <span className="font-bold text-gold-300">
            {plan.clinicId
              ? `Leave 19508: ${plan.leaveBy12h} (${plan.driveMinutes}m drive)`
              : `Caffeine Cutoff: ${plan.caffeineCutoff12h}`}
          </span>
        </div>
        {plan.clinicId && (
          <div className="text-[11px] text-white/75">
            Shift Start {plan.shiftStart12h} · {plan.roundTripMiles.toFixed(1)} mi RT · Caffeine cutoff{' '}
            {plan.caffeineCutoff12h}
          </div>
        )}
      </div>

      {/* Sleep Duration & Morning Prep Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            [7.0, '7.0h'],
            [7.5, '7.5h (5 Cycles)'],
            [8.0, '8.0h'],
            [8.5, '8.5h'],
          ].map(([hrs, lbl]) => (
            <button
              key={String(hrs)}
              type="button"
              onClick={() => savePrefs({ ...prefs, targetSleepHours: Number(hrs) })}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                Math.abs(prefs.targetSleepHours - Number(hrs)) < 0.05
                  ? 'bg-forest-800 text-gold-300'
                  : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold">Prep: {prefs.morningPrepMinutes}m</span>
          <button
            type="button"
            onClick={() =>
              savePrefs({ ...prefs, morningPrepMinutes: Math.max(15, prefs.morningPrepMinutes - 5) })
            }
            className="px-2.5 py-1 rounded-full border border-[var(--border-subtle)] text-xs font-bold"
          >
            -5m
          </button>
          <button
            type="button"
            onClick={() =>
              savePrefs({ ...prefs, morningPrepMinutes: Math.min(120, prefs.morningPrepMinutes + 5) })
            }
            className="px-2.5 py-1 rounded-full border border-[var(--border-subtle)] text-xs font-bold"
          >
            +5m
          </button>
          <button
            type="button"
            onClick={() =>
              savePrefs({
                ...prefs,
                winterFrostBufferMinutes: prefs.winterFrostBufferMinutes > 0 ? 0 : 15,
              })
            }
            className={`px-3 py-1 rounded-full text-xs font-bold ${
              prefs.winterFrostBufferMinutes > 0
                ? 'bg-sky-700 text-white'
                : 'border border-[var(--border-subtle)]'
            }`}
          >
            ❄️ +15m Frost
          </button>
        </div>
      </div>

      {/* Office Preview Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="block text-[11px] font-bold text-[var(--ink-secondary)] mb-1">
            Office Location (Auto Tomorrow or What-If Any Clinic)
          </label>
          <select
            value={previewClinicId}
            onChange={(e) => setPreviewClinicId(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs font-semibold"
          >
            <option value="">Auto (Tomorrow&apos;s Scheduled Shift)</option>
            {orderedClinics.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.est_drive_minutes}m · {c.one_way_miles} mi)
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-bold text-[var(--ink-secondary)] mb-1">
            Shift Start Time Override
          </label>
          <input
            type="time"
            value={previewStart24 || plan.shiftStart24}
            onChange={(e) => setPreviewStart24(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs font-mono"
          />
        </div>
      </div>

      {/* Night-Before Readiness Checklist */}
      <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-2">
        <div className="text-xs font-extrabold">Tonight&apos;s Pre-Bedtime Prep ({plan.prepDone}/4)</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {(
            [
              ['scrubsReady', 'Scrubs, Badge & Stethoscope Laid Out'],
              ['lunchPacked', '30-Min Lunch Cooler, Coffee & Water Packed'],
              ['kiaKeysFuelReady', '2023 Kia Soul Keys & Fuel Checked'],
              ['devicesCharging', 'Phone & Pixel Watch 4 Charging'],
            ] as const
          ).map(([field, label]) => (
            <label key={field} className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(prefs[field])}
                onChange={(e) => savePrefs({ ...prefs, [field]: e.target.checked })}
                className="rounded"
              />
              <span className={prefs[field] ? 'line-through opacity-70' : ''}>{label}</span>
            </label>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={() => {
          navigator.clipboard?.writeText(plan.summaryShareText)
          setCopied(true)
          setTimeout(() => setCopied(false), 1800)
        }}
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-forest-800 hover:bg-forest-700 text-white text-xs font-bold"
      >
        {copied ? <Check className="w-3.5 h-3.5 text-gold-300" /> : <Copy className="w-3.5 h-3.5" />}
        {copied ? 'Copied Tonight’s Bedtime Plan' : 'Copy Tonight’s Sleep & Leave-By Plan'}
      </button>
    </CollapsibleV59Card>
  )
}

// ============================================================================
// 2. KITTATINNY LODGE #5 (OA) & SCOUTING SERVICE HOURS VAULT
// ============================================================================

interface OaMemberWeb {
  memberId: string
  name: string
  roleLabel: string
  oaHonor: string
  ordealDateIso: string
  brotherhoodDateIso: string
  duesYear: string
  duesPaid: boolean
  hmsrServiceWeekends: number
  generalServiceHours: number
  conservationHours: number
  notes: string
}

interface KittatinnyEventWeb {
  id: string
  title: string
  location: string
  seasonLabel: string
  registeredOrAttended: boolean
}

const DEFAULT_OA_MEMBERS: OaMemberWeb[] = [
  {
    memberId: 'chad',
    name: 'Chad',
    roleLabel: 'Frontier Unit Commissioner & MBC',
    oaHonor: 'Brotherhood',
    ordealDateIso: '',
    brotherhoodDateIso: '',
    duesYear: '2027',
    duesPaid: true,
    hmsrServiceWeekends: 2,
    generalServiceHours: 18,
    conservationHours: 6,
    notes: 'Kittatinny Lodge #5 · Hawk Mountain Scout Reservation',
  },
  {
    memberId: 'aubree',
    name: 'Aubree',
    roleLabel: 'Star Scout · Path to Life & Eagle',
    oaHonor: 'Ordeal',
    ordealDateIso: '',
    brotherhoodDateIso: '',
    duesYear: '2027',
    duesPaid: true,
    hmsrServiceWeekends: 1,
    generalServiceHours: 9,
    conservationHours: 4,
    notes: 'Life Rank requires 6 hrs service (at least 3 hrs conservation-related)',
  },
  {
    memberId: 'chase',
    name: 'Chase',
    roleLabel: 'Scout Advancement & Outdoor Service',
    oaHonor: 'Candidate / Non-Member',
    ordealDateIso: '',
    brotherhoodDateIso: '',
    duesYear: '2027',
    duesPaid: false,
    hmsrServiceWeekends: 0,
    generalServiceHours: 6,
    conservationHours: 2,
    notes: 'Troop & conservation service hours toward rank advancement',
  },
]

const DEFAULT_OA_EVENTS: KittatinnyEventWeb[] = [
  {
    id: 'kit5-spring',
    title: 'Spring Service & Ordeal Weekend',
    location: 'Hawk Mountain Scout Reservation',
    seasonLabel: 'Spring',
    registeredOrAttended: false,
  },
  {
    id: 'kit5-summer',
    title: 'Summer Camp OA Call-Out & Ice Cream Social',
    location: 'HMSR Parade Field',
    seasonLabel: 'Summer',
    registeredOrAttended: false,
  },
  {
    id: 'kit5-fall',
    title: 'Fall Fellowship & Brotherhood Weekend',
    location: 'Hawk Mountain Scout Reservation',
    seasonLabel: 'Fall',
    registeredOrAttended: false,
  },
  {
    id: 'kit5-banquet',
    title: 'Kittatinny Lodge #5 Annual Winter Banquet',
    location: 'Berks / Schuylkill Venue',
    seasonLabel: 'Winter',
    registeredOrAttended: false,
  },
]

export function KittatinnyOaAndServiceHoursWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const state = useMemo(() => {
    try {
      const p = JSON.parse(settings.v59KittatinnyOaServiceJson || 'null')
      if (p && Array.isArray(p.members) && p.members.length > 0) {
        return {
          lodgeTitle: p.lodgeTitle || 'Kittatinny Lodge #5 · Hawk Mountain Council #528',
          members: p.members as OaMemberWeb[],
          lodgeEvents: Array.isArray(p.lodgeEvents) && p.lodgeEvents.length > 0 ? (p.lodgeEvents as KittatinnyEventWeb[]) : DEFAULT_OA_EVENTS,
        }
      }
    } catch {
      // use defaults
    }
    return {
      lodgeTitle: 'Kittatinny Lodge #5 · Hawk Mountain Council #528',
      members: DEFAULT_OA_MEMBERS,
      lodgeEvents: DEFAULT_OA_EVENTS,
    }
  }, [settings.v59KittatinnyOaServiceJson])

  const [selectedId, setSelectedId] = useState('aubree')
  const active = state.members.find((m) => m.memberId === selectedId) || state.members[0]
  const [exactOpen, setExactOpen] = useState(false)
  const [genDraft, setGenDraft] = useState('')
  const [consDraft, setConsDraft] = useState('')

  const persist = async (next: typeof state) => {
    await onSaveSettings({ v59KittatinnyOaServiceJson: JSON.stringify(next) })
  }

  const updateActive = async (patch: Partial<OaMemberWeb>) => {
    await persist({
      ...state,
      members: state.members.map((m) => (m.memberId === active.memberId ? { ...m, ...patch } : m)),
    })
  }

  const totalFamilyHrs = state.members.reduce(
    (acc, m) => acc + (m.generalServiceHours || 0) + (m.conservationHours || 0),
    0
  )

  return (
    <CollapsibleV59Card
      title="Kittatinny Lodge #5 (OA) & Service Hours"
      subtitle="Hawk Mountain Council #528 · Editable general & conservation service hours (Chad, Aubree & Chase)"
      badge={`${totalFamilyHrs.toFixed(1)}h total`}
      icon={<Compass className="w-5 h-5" />}
    >
      <div className="flex flex-wrap gap-1.5">
        {state.members.map((m) => (
          <button
            key={m.memberId}
            type="button"
            onClick={() => setSelectedId(m.memberId)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold ${
              m.memberId === active.memberId
                ? 'bg-forest-800 text-gold-300'
                : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
            }`}
          >
            {m.name} ({(m.generalServiceHours + m.conservationHours).toFixed(1)}h)
          </button>
        ))}
      </div>

      <div className="rounded-2xl bg-[var(--surface-muted)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-sm font-extrabold">{active.name}</div>
            <div className="text-xs text-[var(--ink-secondary)]">{active.roleLabel}</div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-gold-500/20 text-xs font-extrabold">
            {active.oaHonor}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {['Candidate / Non-Member', 'Ordeal', 'Brotherhood', 'Vigil'].map((honor) => (
            <button
              key={honor}
              type="button"
              onClick={() => updateActive({ oaHonor: honor })}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                active.oaHonor === honor
                  ? 'bg-forest-800 text-white'
                  : 'border border-[var(--border-subtle)]'
              }`}
            >
              {honor}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => updateActive({ duesPaid: !active.duesPaid })}
            className={`px-3 py-1 rounded-full text-xs font-bold ${
              active.duesPaid
                ? 'bg-emerald-700 text-white'
                : 'border border-[var(--border-subtle)]'
            }`}
          >
            {active.duesPaid ? 'Kittatinny #5 Dues Paid ✓' : `Dues Unpaid (${active.duesYear})`}
          </button>
          <div className="flex items-center gap-1.5 text-xs font-bold">
            <span>HMSR Service Wknds: {active.hmsrServiceWeekends}</span>
            <button
              type="button"
              onClick={() =>
                updateActive({ hmsrServiceWeekends: Math.max(0, active.hmsrServiceWeekends - 1) })
              }
              className="px-2 py-0.5 rounded-lg border border-[var(--border-subtle)]"
            >
              -1
            </button>
            <button
              type="button"
              onClick={() => updateActive({ hmsrServiceWeekends: active.hmsrServiceWeekends + 1 })}
              className="px-2 py-0.5 rounded-lg border border-[var(--border-subtle)]"
            >
              +1
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[var(--border-subtle)]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold">
              Community Service: {active.generalServiceHours.toFixed(1)}h
            </span>
            <div className="flex gap-1">
              {[-1, 1, 3].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() =>
                    updateActive({
                      generalServiceHours: Math.max(0, Math.round((active.generalServiceHours + d) * 10) / 10),
                    })
                  }
                  className="px-2 py-1 rounded-lg border border-[var(--border-subtle)] text-xs font-bold"
                >
                  {d > 0 ? `+${d}h` : `${d}h`}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold">
              Conservation: {active.conservationHours.toFixed(1)}h
            </span>
            <div className="flex gap-1">
              {[-1, 1].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() =>
                    updateActive({
                      conservationHours: Math.max(0, Math.round((active.conservationHours + d) * 10) / 10),
                    })
                  }
                  className="px-2 py-1 rounded-lg border border-[var(--border-subtle)] text-xs font-bold"
                >
                  {d > 0 ? `+${d}h` : `${d}h`}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setGenDraft(String(active.generalServiceHours))
                  setConsDraft(String(active.conservationHours))
                  setExactOpen((v) => !v)
                }}
                className="px-2 py-1 rounded-lg border border-[var(--border-subtle)] text-xs font-bold"
              >
                Exact
              </button>
            </div>
          </div>
        </div>

        {exactOpen && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <input
              type="number"
              step="0.5"
              value={genDraft}
              onChange={(e) => setGenDraft(e.target.value)}
              placeholder="General hrs"
              className="w-28 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1 text-xs"
            />
            <input
              type="number"
              step="0.5"
              value={consDraft}
              onChange={(e) => setConsDraft(e.target.value)}
              placeholder="Conservation hrs"
              className="w-28 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1 text-xs"
            />
            <button
              type="button"
              onClick={() => {
                updateActive({
                  generalServiceHours: Math.max(0, Number(genDraft) || 0),
                  conservationHours: Math.max(0, Number(consDraft) || 0),
                })
                setExactOpen(false)
              }}
              className="px-3 py-1 rounded-lg bg-forest-800 text-white text-xs font-bold"
            >
              Save Exact Hours
            </button>
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        <div className="text-xs font-extrabold">Kittatinny Lodge #5 · HMSR Calendar</div>
        {state.lodgeEvents.map((evt) => (
          <label key={evt.id} className="flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={evt.registeredOrAttended}
              onChange={() =>
                persist({
                  ...state,
                  lodgeEvents: state.lodgeEvents.map((e) =>
                    e.id === evt.id ? { ...e, registeredOrAttended: !e.registeredOrAttended } : e
                  ),
                })
              }
            />
            <span>
              <strong>{evt.title}</strong> · {evt.seasonLabel} ({evt.location})
            </span>
          </label>
        ))}
      </div>
    </CollapsibleV59Card>
  )
}

// ============================================================================
// 3. EAGLE SCOUT SERVICE PROJECT & WORKBOOK PLANNER (AUBREE & CHASE)
// ============================================================================

interface EagleProjectWebRecord {
  youthId: string
  youthName: string
  currentRankNote: string
  projectTitle: string
  beneficiaryOrg: string
  beneficiaryContact: string
  proposalDrafted: boolean
  unitLeaderAndCommitteeSigned: boolean
  beneficiarySigned: boolean
  frontierDistrictApproved: boolean
  finalReportSigned: boolean
  candidateHours: number
  volunteerHours: number
  materialsBudgetNote: string
  nextStepNote: string
}

const DEFAULT_EAGLE_PROJECTS: EagleProjectWebRecord[] = [
  {
    youthId: 'aubree',
    youthName: 'Aubree',
    currentRankNote: 'Star Scout -> Life -> Eagle Workbook',
    projectTitle: 'Community / Trail Improvement Project Ideas',
    beneficiaryOrg: 'Birdsboro / Hawk Mountain Local Beneficiary',
    beneficiaryContact: '',
    proposalDrafted: false,
    unitLeaderAndCommitteeSigned: false,
    beneficiarySigned: false,
    frontierDistrictApproved: false,
    finalReportSigned: false,
    candidateHours: 0,
    volunteerHours: 0,
    materialsBudgetNote: 'Track donated lumber, hardware & fundraising materials',
    nextStepNote: 'Complete Life Rank, then draft Eagle Project Proposal before workdays',
  },
  {
    youthId: 'chase',
    youthName: 'Chase',
    currentRankNote: 'Scout -> First Class -> Star/Life/Eagle Pipeline',
    projectTitle: 'Future Eagle Service Project Idea Bank',
    beneficiaryOrg: 'Local Park, School, Church or Camp Beneficiary',
    beneficiaryContact: '',
    proposalDrafted: false,
    unitLeaderAndCommitteeSigned: false,
    beneficiarySigned: false,
    frontierDistrictApproved: false,
    finalReportSigned: false,
    candidateHours: 0,
    volunteerHours: 0,
    materialsBudgetNote: 'Idea scratchpad as Chase helps on Troop Eagle workdays',
    nextStepNote: 'Log volunteer hours helping older Scouts’ Eagle projects',
  },
]

export function EagleServiceProjectPlannerWebCard({
  settings,
  onSaveSettings,
  defaultYouthId = 'aubree',
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
  defaultYouthId?: 'aubree' | 'chase'
}) {
  const projects = useMemo<EagleProjectWebRecord[]>(() => {
    try {
      const arr = JSON.parse(settings.v59EagleProjectPlannerJson || 'null')
      if (Array.isArray(arr) && arr.length > 0) return arr
    } catch {
      // ignore
    }
    return DEFAULT_EAGLE_PROJECTS
  }, [settings.v59EagleProjectPlannerJson])

  const [selectedYouth, setSelectedYouth] = useState<'aubree' | 'chase'>(defaultYouthId)
  const active = projects.find((p) => p.youthId === selectedYouth) || projects[0]
  const [editing, setEditing] = useState(false)
  const [titleDraft, setTitleDraft] = useState(active.projectTitle)
  const [benDraft, setBenDraft] = useState(active.beneficiaryOrg)

  const milestonesDone = [
    active.proposalDrafted,
    active.unitLeaderAndCommitteeSigned,
    active.beneficiarySigned,
    active.frontierDistrictApproved,
    active.finalReportSigned,
  ].filter(Boolean).length

  const updateActive = async (patch: Partial<EagleProjectWebRecord>) => {
    const next = projects.map((p) => (p.youthId === active.youthId ? { ...p, ...patch } : p))
    await onSaveSettings({ v59EagleProjectPlannerJson: JSON.stringify(next) })
  }

  return (
    <CollapsibleV59Card
      title="Eagle Scout Service Project Workbook"
      subtitle="Aubree & Chase · 5 Frontier District approval milestones & volunteer workday hours"
      badge={`${active.youthName}: ${milestonesDone}/5`}
      icon={<Award className="w-5 h-5" />}
    >
      <div className="flex gap-2">
        {(['aubree', 'chase'] as const).map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setSelectedYouth(id)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold capitalize ${
              active.youthId === id
                ? 'bg-forest-800 text-gold-300'
                : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
            }`}
          >
            {id}
          </button>
        ))}
      </div>

      <div className="rounded-2xl bg-[var(--surface-muted)] p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-sm font-extrabold">{active.projectTitle}</div>
            <div className="text-xs text-[var(--ink-secondary)]">
              Beneficiary: {active.beneficiaryOrg}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setTitleDraft(active.projectTitle)
              setBenDraft(active.beneficiaryOrg)
              setEditing((v) => !v)
            }}
            className="p-1.5 rounded-lg border border-[var(--border-subtle)]"
          >
            <Edit3 className="w-3.5 h-3.5" />
          </button>
        </div>

        {editing && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              placeholder="Project Title"
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              value={benDraft}
              onChange={(e) => setBenDraft(e.target.value)}
              placeholder="Beneficiary Org"
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={() => {
                updateActive({
                  projectTitle: titleDraft.trim() || active.projectTitle,
                  beneficiaryOrg: benDraft.trim() || active.beneficiaryOrg,
                })
                setEditing(false)
              }}
              className="px-3 py-1.5 rounded-lg bg-forest-800 text-white text-xs font-bold w-fit"
            >
              Save Project Info
            </button>
          </div>
        )}

        <div className="space-y-1.5">
          {(
            [
              ['proposalDrafted', '1. Eagle Project Proposal Drafted (Official Workbook)'],
              ['unitLeaderAndCommitteeSigned', '2. Unit Leader & Troop Committee Signatures'],
              ['beneficiarySigned', '3. Beneficiary Representative Signature'],
              ['frontierDistrictApproved', '4. Frontier District Advancement Approval (Before Work Starts)'],
              ['finalReportSigned', '5. Final Eagle Project Report & Signatures Complete'],
            ] as const
          ).map(([field, label]) => (
            <label key={field} className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(active[field])}
                onChange={(e) => updateActive({ [field]: e.target.checked })}
              />
              <span className={active[field] ? 'line-through opacity-70' : ''}>{label}</span>
            </label>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[var(--border-subtle)] text-xs font-bold">
          <div className="flex items-center justify-between">
            <span>
              {active.youthName} Planning/Lead: {active.candidateHours.toFixed(1)}h
            </span>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => updateActive({ candidateHours: Math.max(0, active.candidateHours - 1) })}
                className="px-2 py-0.5 rounded border border-[var(--border-subtle)]"
              >
                -1h
              </button>
              <button
                type="button"
                onClick={() => updateActive({ candidateHours: active.candidateHours + 1 })}
                className="px-2 py-0.5 rounded border border-[var(--border-subtle)]"
              >
                +1h
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span>Crew Workdays: {active.volunteerHours.toFixed(1)}h</span>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => updateActive({ volunteerHours: Math.max(0, active.volunteerHours - 2) })}
                className="px-2 py-0.5 rounded border border-[var(--border-subtle)]"
              >
                -2h
              </button>
              <button
                type="button"
                onClick={() => updateActive({ volunteerHours: active.volunteerHours + 5 })}
                className="px-2 py-0.5 rounded border border-[var(--border-subtle)]"
              >
                +5h
              </button>
            </div>
          </div>
        </div>
      </div>
    </CollapsibleV59Card>
  )
}

// ============================================================================
// 4. PER-CLINIC 30-MIN LUNCH BREAKROOM & FAST PICKUP DIRECTORY
// ============================================================================

interface ClinicBreakLunchWeb {
  clinicId: string
  hasFridge: boolean
  hasMicrowave: boolean
  hasFilteredWater: boolean
  hasCoffeeMaker: boolean
  fastLunchSpot1: string
  fastLunchSpot2: string
  pickupMinutesRoundTrip: number
  breakNote: string
}

function defaultWebLunchForClinic(clinicId: string, clinicName: string): ClinicBreakLunchWeb {
  const presets: Record<string, Partial<ClinicBreakLunchWeb>> = {
    exeter: { fastLunchSpot1: 'Wawa · Perkiomen Ave (Exeter)', fastLunchSpot2: 'Giant / Panera · Exeter Commons', pickupMinutesRoundTrip: 5 },
    wyomissing: { fastLunchSpot1: 'Wawa · Papermill Rd (Wyomissing)', fastLunchSpot2: 'Panera / Chipotle · Broadcasting Square', pickupMinutesRoundTrip: 6 },
    pottstown: { fastLunchSpot1: 'Wawa · High St / Armand Hammer Blvd', fastLunchSpot2: 'Chipotle / Giant · Upland Square', pickupMinutesRoundTrip: 6 },
    douglassville: { fastLunchSpot1: 'Wawa · US-422 Douglassville', fastLunchSpot2: 'Redner’s Quick Shoppe / Subway', pickupMinutesRoundTrip: 4 },
    kutztown: { fastLunchSpot1: 'Sheetz · US-222 Kutztown Rd', fastLunchSpot2: 'Weis Deli / Dunkin’ · Kutztown', pickupMinutesRoundTrip: 5 },
    macungie: { fastLunchSpot1: 'Wawa · Hamilton Blvd (Macungie)', fastLunchSpot2: 'Whole Foods / Chipotle · Hamilton Crossings', pickupMinutesRoundTrip: 7 },
    schnecksville: { fastLunchSpot1: 'Wawa / Sheetz · Route 309', fastLunchSpot2: 'Weis Deli · Route 873', pickupMinutesRoundTrip: 6 },
    lancaster: { fastLunchSpot1: 'Sheetz / Wawa · Oregon Pike / Rohrerstown Rd', fastLunchSpot2: 'Wegmans Market Cafe · Crossings Blvd', pickupMinutesRoundTrip: 8 },
    lewisburg: { fastLunchSpot1: 'Sheetz · US-15 Lewisburg', fastLunchSpot2: 'Giant / Panera · Bucknell Plaza', pickupMinutesRoundTrip: 6 },
    hanover: { fastLunchSpot1: 'Sheetz / Rutter’s · Carlisle St', fastLunchSpot2: 'Panera / Chipotle · North Hanover', pickupMinutesRoundTrip: 7 },
  }
  const hit = presets[clinicId] || {}
  return {
    clinicId,
    hasFridge: true,
    hasMicrowave: true,
    hasFilteredWater: true,
    hasCoffeeMaker: true,
    fastLunchSpot1: hit.fastLunchSpot1 || `Nearest Wawa / Sheetz (${clinicName})`,
    fastLunchSpot2: hit.fastLunchSpot2 || 'Local Grocery Deli / Mobile Order Pickup',
    pickupMinutesRoundTrip: hit.pickupMinutesRoundTrip || 6,
    breakNote: '30-min unpaid lunch · order ahead before 11:45 AM or pack cooler',
  }
}

export function TravelClinicLunchAndBreakSpotWebCard({
  clinics,
  shifts,
  settings,
  onSaveSettings,
}: {
  clinics: Clinic[]
  shifts: Shift[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const today = todayIso()
  const todayClinicId = shifts.find((s) => s.date === today)?.clinic_id || 'exeter'
  const [selectedClinicId, setSelectedClinicId] = useState(todayClinicId)

  const savedList = useMemo<ClinicBreakLunchWeb[]>(() => {
    try {
      const arr = JSON.parse(settings.v59ClinicBreakLunchJson || 'null')
      if (Array.isArray(arr)) return arr
    } catch {
      // ignore
    }
    return []
  }, [settings.v59ClinicBreakLunchJson])

  const clinicName = clinics.find((c) => c.id === selectedClinicId)?.name || selectedClinicId
  const profile =
    savedList.find((x) => x.clinicId === selectedClinicId) ||
    defaultWebLunchForClinic(selectedClinicId, clinicName)

  const saveProfile = async (updated: ClinicBreakLunchWeb) => {
    const rest = savedList.filter((x) => x.clinicId !== updated.clinicId)
    await onSaveSettings({ v59ClinicBreakLunchJson: JSON.stringify([...rest, updated]) })
  }

  return (
    <CollapsibleV59Card
      title="30-Min Lunch Breakroom & Fast Pickup"
      subtitle={`${clinicName} · Fridge/Microwave check & ~${profile.pickupMinutesRoundTrip}m mobile-order pickup spots`}
      badge={`${profile.pickupMinutesRoundTrip}m RT`}
      icon={<Coffee className="w-5 h-5" />}
    >
      <select
        value={selectedClinicId}
        onChange={(e) => setSelectedClinicId(e.target.value)}
        className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs font-semibold"
      >
        {clinics.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['hasFridge', '🧊 Staff Fridge'],
            ['hasMicrowave', '♨️ Microwave'],
            ['hasFilteredWater', '💧 Water / Ice'],
            ['hasCoffeeMaker', '☕ Keurig / Coffee'],
          ] as const
        ).map(([field, label]) => (
          <button
            key={field}
            type="button"
            onClick={() => saveProfile({ ...profile, [field]: !profile[field] })}
            className={`px-3 py-1 rounded-full text-xs font-bold ${
              profile[field]
                ? 'bg-forest-800 text-gold-300'
                : 'border border-[var(--border-subtle)] opacity-60'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {[profile.fastLunchSpot1, profile.fastLunchSpot2].filter(Boolean).map((spot) => (
          <div
            key={spot}
            className="rounded-2xl bg-[var(--surface-muted)] p-3 flex items-center justify-between gap-2"
          >
            <div className="min-w-0">
              <div className="text-xs font-extrabold truncate">{spot}</div>
              <div className="text-[11px] text-[var(--ink-secondary)]">
                ~{profile.pickupMinutesRoundTrip}m round-trip pickup
              </div>
            </div>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${spot} near ${clinicName} PA`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1 rounded-full bg-forest-800 text-white text-[11px] font-bold shrink-0 inline-flex items-center gap-1"
            >
              <MapPin className="w-3 h-3" />
              Go
            </a>
          </div>
        ))}
      </div>
    </CollapsibleV59Card>
  )
}

// ============================================================================
// 5. DUAL-KIA COLD PSI, WIPERS & ROADSIDE KIT
// ============================================================================

interface KiaRoadsideWebProfile {
  vehicleId: string
  vehicleTitle: string
  coldPsiSpec: string
  wiperSpec: string
  lastPsiCheckIso: string
  winterWasherFluidLoaded: boolean
  checkedGearPipe: string
  gloveboxNote: string
}

const STANDARD_KIT_WEB = [
  ['ice-scraper', 'Ice Scraper & Snow Brush'],
  ['jump-pack', 'Charged Lithium Jump Starter Pack'],
  ['headlamp', 'LED Headlamp / Flashlight'],
  ['first-aid', 'First Aid & Trauma Glove Pouch'],
  ['blanket', 'Thermal Blanket / Extra Gloves'],
  ['inflator', '12V Tire Inflator & Digital PSI Gauge'],
  ['cable', 'Braided USB-C CarPlay / Android Auto Cable'],
  ['ins-card', 'State Farm Card & Registration in Glovebox'],
] as const

const DEFAULT_KIA_KITS: KiaRoadsideWebProfile[] = [
  {
    vehicleId: 'kia-2023',
    vehicleTitle: "Chad's 2023 Kia Soul",
    coldPsiSpec: '33 PSI Front · 33 PSI Rear (Cold)',
    wiperSpec: '24" Driver · 18" Passenger · 11" Rear',
    lastPsiCheckIso: '2026-12-01',
    winterWasherFluidLoaded: true,
    checkedGearPipe: 'ice-scraper|jump-pack|headlamp|first-aid|cable|ins-card',
    gloveboxNote: 'PA Insp 10/2027 · PA Reg 10/9/2026–9/30/2027 · State Farm Monthly (6-Mo -> 2/28/2027)',
  },
  {
    vehicleId: 'kia-2016',
    vehicleTitle: "Alyssa's 2016 Kia Soul",
    coldPsiSpec: '33 PSI Front · 33 PSI Rear (Cold)',
    wiperSpec: '24" Driver · 20" Passenger · 11" Rear',
    lastPsiCheckIso: '2026-12-01',
    winterWasherFluidLoaded: true,
    checkedGearPipe: 'ice-scraper|first-aid|cable|ins-card',
    gloveboxNote: 'Co-Captain daily driver & family sports carpool',
  },
]

export function DualKiaRoadsideAndTireKitWebCard({
  activeVehicleId = 'kia-2023',
  settings,
  onSaveSettings,
}: {
  activeVehicleId?: string
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const today = todayIso()
  const profiles = useMemo<KiaRoadsideWebProfile[]>(() => {
    try {
      const arr = JSON.parse(settings.v59DualKiaRoadsideKitJson || 'null')
      if (Array.isArray(arr) && arr.length > 0) return arr
    } catch {
      // ignore
    }
    return DEFAULT_KIA_KITS
  }, [settings.v59DualKiaRoadsideKitJson])

  const [selectedVid, setSelectedVid] = useState(activeVehicleId)
  const active = profiles.find((p) => p.vehicleId === selectedVid) || profiles[0]
  const checkedSet = new Set((active.checkedGearPipe || '').split('|').filter(Boolean))

  const updateActive = async (patch: Partial<KiaRoadsideWebProfile>) => {
    const next = profiles.map((p) => (p.vehicleId === active.vehicleId ? { ...p, ...patch } : p))
    await onSaveSettings({ v59DualKiaRoadsideKitJson: JSON.stringify(next) })
  }

  return (
    <CollapsibleV59Card
      title="Dual-Kia Cold PSI, Wipers & Roadside Kit"
      subtitle={`${active.vehicleTitle} · ${active.coldPsiSpec} · PSI checked ${active.lastPsiCheckIso || '—'}`}
      badge={`${checkedSet.size}/${STANDARD_KIT_WEB.length} kit`}
      icon={<Car className="w-5 h-5" />}
    >
      <div className="flex gap-2">
        {profiles.map((p) => (
          <button
            key={p.vehicleId}
            type="button"
            onClick={() => setSelectedVid(p.vehicleId)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold ${
              p.vehicleId === active.vehicleId
                ? 'bg-forest-800 text-gold-300'
                : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
            }`}
          >
            {p.vehicleTitle}
          </button>
        ))}
      </div>

      <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-2">
        <div className="text-xs font-extrabold">{active.coldPsiSpec}</div>
        <div className="text-xs">Wiper Blades: {active.wiperSpec}</div>
        <div className="text-[11px] text-[var(--ink-secondary)]">{active.gloveboxNote}</div>
        <div className="flex items-center justify-between pt-1">
          <span className="text-xs font-bold">Last PSI Check: {active.lastPsiCheckIso}</span>
          <button
            type="button"
            onClick={() => updateActive({ lastPsiCheckIso: today })}
            className="px-3 py-1 rounded-full bg-forest-800 text-white text-xs font-bold"
          >
            PSI Checked Today ✓
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {STANDARD_KIT_WEB.map(([id, label]) => {
          const checked = checkedSet.has(id)
          return (
            <label key={id} className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={checked}
                onChange={() => {
                  const next = new Set(checkedSet)
                  if (checked) next.delete(id)
                  else next.add(id)
                  updateActive({ checkedGearPipe: Array.from(next).join('|') })
                }}
              />
              <span className={checked ? 'line-through opacity-70' : ''}>{label}</span>
            </label>
          )
        })}
      </div>
    </CollapsibleV59Card>
  )
}

// ============================================================================
// 6. FAMILY SPORTS/CAMP PHYSICALS & MOM (DONNA) APPOINTMENT PREP
// ============================================================================

interface FamilyHealthWebItem {
  id: string
  personName: string
  categoryLabel: string
  title: string
  lastCompletedIso: string
  nextDueIso: string
  questionsOrNotes: string
}

const DEFAULT_FAMILY_HEALTH: FamilyHealthWebItem[] = [
  {
    id: 'aubree-piaa',
    personName: 'Aubree',
    categoryLabel: 'PIAA CIPPE Physical',
    title: 'PIAA Softball & Marching Band Physical (Sections 5 & 6)',
    lastCompletedIso: '2026-06-10',
    nextDueIso: '2027-06-01',
    questionsOrNotes: 'Valid June 1 through spring softball postseason',
  },
  {
    id: 'aubree-bsa-abc',
    personName: 'Aubree',
    categoryLabel: 'BSA Medical A/B/C',
    title: 'Scouting America Annual Health & Medical Record (Parts A, B & C)',
    lastCompletedIso: '2026-06-10',
    nextDueIso: '2027-06-10',
    questionsOrNotes: 'Part C provider signature required annually for HMSR summer camp',
  },
  {
    id: 'chase-sports',
    personName: 'Chase',
    categoryLabel: 'Sports Physical',
    title: 'BICYFL Youth Football & Spring Baseball Physical',
    lastCompletedIso: '2026-07-01',
    nextDueIso: '2027-07-01',
    questionsOrNotes: 'Keep signed copy in Fridge Binder & Sports Bag',
  },
  {
    id: 'chase-bsa-abc',
    personName: 'Chase',
    categoryLabel: 'BSA Medical A/B/C',
    title: 'Scouting America Annual Health & Medical Record (Parts A, B & C)',
    lastCompletedIso: '2026-07-01',
    nextDueIso: '2027-07-01',
    questionsOrNotes: 'Required for Troop campouts & Hawk Mountain Scout Reservation',
  },
  {
    id: 'donna-appt-prep',
    personName: 'Mom (Donna)',
    categoryLabel: 'Doctor Ride & Questions',
    title: 'Mom (Donna) Next Appointment & Pharmacy Refill Questions',
    lastCompletedIso: '2026-11-15',
    nextDueIso: '2027-02-15',
    questionsOrNotes: 'Bring updated med list, insurance cards & follow-up questions',
  },
  {
    id: 'chad-alyssa-bsa',
    personName: 'Chad & Alyssa',
    categoryLabel: 'Adult Camp & Preventive',
    title: 'Adult BSA Medical A/B/C & Annual Dental / Vision Checkups',
    lastCompletedIso: '2026-06-15',
    nextDueIso: '2027-06-15',
    questionsOrNotes: 'Required for 72+ hr campouts / HMSR leadership',
  },
]

export function FamilyPhysicalsAndHealthPrepWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const today = todayIso()
  const items = useMemo<FamilyHealthWebItem[]>(() => {
    try {
      const arr = JSON.parse(settings.v59FamilyHealthPrepJson || 'null')
      if (Array.isArray(arr) && arr.length > 0) return arr
    } catch {
      // ignore
    }
    return DEFAULT_FAMILY_HEALTH
  }, [settings.v59FamilyHealthPrepJson])

  const audited = items.map((item) => {
    const days = diffDaysIsoV59(today, item.nextDueIso)
    const status = days === null ? 'READY' : days < 0 ? 'OVERDUE' : days <= 60 ? 'DUE_60D' : 'READY'
    return { item, status }
  })
  const dueCount = audited.filter((x) => x.status !== 'READY').length

  const saveList = async (next: FamilyHealthWebItem[]) => {
    await onSaveSettings({ v59FamilyHealthPrepJson: JSON.stringify(next) })
  }

  return (
    <CollapsibleV59Card
      title="PIAA Physicals, BSA Camp Forms & Donna Prep"
      subtitle="Aubree & Chase PIAA/HMSR Parts A-B-C due dates + Mom (Donna) doctor-ride questions"
      badge={dueCount > 0 ? `${dueCount} due` : 'All current'}
      icon={<HeartPulse className="w-5 h-5" />}
    >
      <div className="space-y-2.5">
        {audited.map(({ item, status }) => (
          <div key={item.id} className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-gold-600 dark:text-gold-400">
                {item.personName} · {item.categoryLabel}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-forest-800/15 text-[10px] font-extrabold">
                {status}
              </span>
            </div>
            <div className="text-xs font-extrabold">{item.title}</div>
            <div className="text-[11px] text-[var(--ink-secondary)]">
              Last: {item.lastCompletedIso || '—'} · Next Due: {item.nextDueIso || '—'}
            </div>
            {item.questionsOrNotes && <div className="text-xs">{item.questionsOrNotes}</div>}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  saveList(
                    items.map((x) =>
                      x.id === item.id
                        ? { ...x, lastCompletedIso: today, nextDueIso: addMonthsIsoV59(today, 12) }
                        : x
                    )
                  )
                }
                className="px-3 py-1 rounded-full bg-forest-800 text-white text-[11px] font-bold"
              >
                Done Today (+1 Yr) ✓
              </button>
              <input
                type="date"
                value={item.nextDueIso}
                onChange={(e) =>
                  saveList(
                    items.map((x) => (x.id === item.id ? { ...x, nextDueIso: e.target.value } : x))
                  )
                }
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-0.5 text-[11px]"
              />
            </div>
          </div>
        ))}
      </div>
    </CollapsibleV59Card>
  )
}

// ============================================================================
// 7. DOWNTIME DYNASTY TROPHY CASE & PHILLY WATCHLIST (+ BEDTIME ALERT)
// ============================================================================

export function DowntimeTrophyAndWatchlistWebCard({
  clinics,
  shifts,
  settings,
  onSaveSettings,
}: {
  clinics: Clinic[]
  shifts: Shift[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const today = todayIso()
  const bedPrefs = useBedtimePlannerPrefs(settings)
  const tomorrowPlan = useMemo(
    () => computeWebTomorrowBedtimePlan({ today, clinics, shifts, prefs: bedPrefs }),
    [today, clinics, shifts, bedPrefs]
  )

  const state = useMemo(() => {
    const def = {
      trophies: [
        {
          id: 'cfb-trophy-1',
          gameTag: 'CFB 27',
          seasonYear: 'Year 1',
          trophyOrBowlTitle: 'Conference Title & Bowl Victory',
          finalRecordOrScore: '12-2',
          mvpOrNote: 'Top-15 Recruiting Class momentum',
        },
        {
          id: 'madden-trophy-1',
          gameTag: 'Madden 27',
          seasonYear: 'Season 1',
          trophyOrBowlTitle: 'NFC East Division Champs',
          finalRecordOrScore: '13-4',
          mvpOrNote: 'Franchise playoff run',
        },
      ],
      watchlist: [
        {
          id: 'watch-eagles',
          teamId: 'eagles',
          matchupTitle: 'Eagles NFC Division Matchup',
          tipoffOrKickoffLabel: 'Sun 4:25 PM',
          isLateNightGame: false,
          dvrSecondHalf: false,
        },
        {
          id: 'watch-sixers',
          teamId: 'sixers',
          matchupTitle: 'Sixers Prime-Time Eastern Conf Tipoff',
          tipoffOrKickoffLabel: '8:00 PM Prime-Time',
          isLateNightGame: true,
          dvrSecondHalf: true,
        },
      ],
    }
    try {
      const p = JSON.parse(settings.v59DowntimeTrophyWatchJson || 'null')
      if (p) {
        return {
          trophies:
            Array.isArray(p.trophies) && p.trophies.length > 0
              ? p.trophies.map((t: any) => ({
                  ...t,
                  gameTag:
                    t.gameTag === 'CFB 26'
                      ? 'CFB 27'
                      : t.gameTag === 'Madden 26'
                        ? 'Madden 27'
                        : t.gameTag,
                }))
              : def.trophies,
          watchlist: Array.isArray(p.watchlist) ? p.watchlist : def.watchlist,
        }
      }
    } catch {
      // ignore
    }
    return def
  }, [settings.v59DowntimeTrophyWatchJson])

  const [teamId, setTeamId] = useState('phillies')
  const [matchupTitle, setMatchupTitle] = useState('')
  const [tipoffLabel, setTipoffLabel] = useState('')
  const [isLateNight, setIsLateNight] = useState(false)

  const persist = async (next: typeof state) => {
    await onSaveSettings({ v59DowntimeTrophyWatchJson: JSON.stringify(next) })
  }

  return (
    <CollapsibleV59Card
      title="Philly Must-Watch Broadcast Pinboard"
      subtitle="Pin upcoming Eagles, Phillies, Sixers & Flyers matchups with 2nd-half DVR & early-clinic bedtime flag"
      badge={`${state.watchlist.length} pinned`}
      icon={<Trophy className="w-5 h-5" />}
    >
      {tomorrowPlan.clinicId && tomorrowPlan.isEarlyMorningCommute && (
        <div className="rounded-2xl bg-forest-900 text-gold-300 p-3 text-xs font-bold">
          🌙 Early Clinic Alert ({tomorrowPlan.officeName}): Best bedtime tonight is{' '}
          {tomorrowPlan.bedtime12h} (Leave {tomorrowPlan.leaveBy12h}) — DVR 2nd half on 8:00 PM+ games!
        </div>
      )}

      <div className="space-y-2">
        {state.watchlist.map((w: any) => (
          <div
            key={w.id}
            className="rounded-2xl bg-[var(--surface-muted)] p-3 flex flex-wrap items-center justify-between gap-2"
          >
            <div>
              <div className="text-xs font-extrabold">
                📺 {w.matchupTitle}{' '}
                <span className="text-[var(--ink-secondary)] font-normal">
                  · {w.tipoffOrKickoffLabel}
                </span>
              </div>
              {w.isLateNightGame && (
                <div className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold">
                  Late Prime-Time · {w.dvrSecondHalf ? 'DVR 2nd Half ON ✓' : 'Live Watch'}
                </div>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  persist({
                    ...state,
                    watchlist: state.watchlist.map((x: any) =>
                      x.id === w.id ? { ...x, dvrSecondHalf: !x.dvrSecondHalf } : x
                    ),
                  })
                }
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                  w.dvrSecondHalf
                    ? 'bg-forest-800 text-white'
                    : 'border border-[var(--border-subtle)]'
                }`}
              >
                {w.dvrSecondHalf ? 'DVR ON' : 'DVR 2nd Half'}
              </button>
              <button
                type="button"
                onClick={() =>
                  persist({ ...state, watchlist: state.watchlist.filter((x: any) => x.id !== w.id) })
                }
                className="p-1 text-[var(--ink-secondary)] hover:text-red-600"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}

        <div className="flex flex-wrap gap-2 pt-1">
          <select
            value={teamId}
            onChange={(e) => setTeamId(e.target.value)}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
          >
            <option value="phillies">Phillies</option>
            <option value="eagles">Eagles</option>
            <option value="sixers">Sixers</option>
            <option value="flyers">Flyers</option>
          </select>
          <input
            type="text"
            value={matchupTitle}
            onChange={(e) => setMatchupTitle(e.target.value)}
            placeholder="Matchup (e.g. Phillies vs Braves)"
            className="flex-1 min-w-[160px] rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
          />
          <input
            type="text"
            value={tipoffLabel}
            onChange={(e) => setTipoffLabel(e.target.value)}
            placeholder="Time / TV (e.g. 7:05 PM NBCSP)"
            className="w-40 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
          />
          <label className="inline-flex items-center gap-1.5 text-xs px-2">
            <input
              type="checkbox"
              checked={isLateNight}
              onChange={(e) => setIsLateNight(e.target.checked)}
            />
            8 PM+ Late
          </label>
          <button
            type="button"
            onClick={() => {
              if (!matchupTitle.trim()) return
              persist({
                ...state,
                watchlist: [
                  {
                    id: `watch-${Date.now()}`,
                    teamId,
                    matchupTitle: matchupTitle.trim(),
                    tipoffOrKickoffLabel: tipoffLabel.trim() || 'Upcoming',
                    isLateNightGame: isLateNight,
                    dvrSecondHalf: isLateNight,
                  },
                  ...state.watchlist,
                ],
              })
              setMatchupTitle('')
              setTipoffLabel('')
              setIsLateNight(false)
            }}
            className="px-3 py-1.5 rounded-lg bg-forest-800 text-white text-xs font-bold"
          >
            + Pin Broadcast
          </button>
        </div>
      </div>
    </CollapsibleV59Card>
  )
}
