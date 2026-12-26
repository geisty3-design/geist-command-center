import { useMemo, useState } from 'react'
import {
  Backpack,
  Calculator,
  CalendarPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Fuel,
  Send,
  ShieldCheck,
  Trash2,
  Trophy,
} from 'lucide-react'
import type {
  BootstrapData,
  Clinic,
  FamilyItem,
  FamilyLane,
  MeritBadge,
  Shift,
  TimeEntry,
} from '../types'
import {
  DEFAULT_DEDUCTION_MILES,
  DEFAULT_HOURLY_RATE_USD,
  DEFAULT_RATE_PER_MILE,
  computeLeaveByLocal,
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
import { summarizeReimbursementScope } from './Wave7FlagshipSuite'

function sanitizePipe(raw: string): string {
  return raw.replace(/\|/g, '/').replace(/[\r\n]/g, ' ').trim()
}

function addDaysIso(baseIso: string, delta: number): string {
  const d = parseLocalDate(baseIso)
  d.setDate(d.getDate() + delta)
  return toIsoDate(d)
}

function nextMondayForLockInIso(refIso: string = todayIso()): string {
  const dow = getDayOfWeek(refIso) // 0=Sun..6=Sat
  if (dow === 0) return addDaysIso(refIso, 1)
  if (dow === 6) return addDaysIso(refIso, 2)
  return addDaysIso(refIso, -(dow - 1))
}

function CollapsibleCard({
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
// 1. TODAY SECTION: 60-SECOND SUNDAY NIGHT "WEEK LOCK-IN" WIZARD
// ============================================================================

export function SundayWeekLockInWizardWebCard({
  data,
  onBatchSaveWeekShifts,
}: {
  data: BootstrapData
  onBatchSaveWeekShifts: (
    painted: Record<string, string>,
    removedDates: string[]
  ) => Promise<void>
}) {
  const isWeekend = useMemo(() => {
    const dow = getDayOfWeek(todayIso())
    return dow === 0 || dow === 6
  }, [])

  const [weekOffset, setWeekOffset] = useState(0)
  const [stepIdx, setStepIdx] = useState<0 | 1 | 2 | 3>(0)
  const [brushClinicId, setBrushClinicId] = useState('exeter')
  const [draftOverrides, setDraftOverrides] = useState<Record<string, string>>({})
  const [copiedMsg, setCopiedMsg] = useState('')

  const baseMondayIso = useMemo(
    () => addDaysIso(nextMondayForLockInIso(), weekOffset * 7),
    [weekOffset]
  )

  const hourlyRate =
    Number.parseFloat(data.settings.hourlyWageRate || '') || DEFAULT_HOURLY_RATE_USD
  const mileRate =
    Number.parseFloat(data.settings.reimbRatePerMile || '') || DEFAULT_RATE_PER_MILE
  const deductMiles =
    Number.parseFloat(data.settings.reimbDeductionMiles || '') || DEFAULT_DEDUCTION_MILES

  const quickClinics = useMemo(() => {
    const fav = [
      'exeter',
      'wyomissing',
      'pottstown',
      'douglassville',
      'west-lawn',
      'kutztown',
      'lancaster',
      'macungie',
      'schnecksville',
      'lewisburg',
      'hanover',
    ]
    const map = Object.fromEntries(data.clinics.map((c) => [c.id, c]))
    return fav.map((id) => map[id]).filter(Boolean)
  }, [data.clinics])

  const summary = useMemo(() => {
    const clinicMap = Object.fromEntries(data.clinics.map((c) => [c.id, c]))
    const shiftByDate = Object.fromEntries(data.shifts.map((s) => [s.date, s]))
    const dayShorts = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    const days: {
      dateIso: string
      dayShort: string
      guardrailLabel: string
      mbOpen: boolean
      clinicId: string
      clinicName: string
      leaveBy12h: string
      rtMiles: number
      familyTitles: string[]
      kiaSplit: string
    }[] = []
    const openMbDates: string[] = []
    const overlaps: string[] = []

    let workDays = 0
    let totalHours = 0
    let totalReimb = 0

    for (let i = 0; i < 7; i += 1) {
      const iso = addDaysIso(baseMondayIso, i)
      const dow = getDayOfWeek(iso)
      const rule = data.guardrails[dow]
      const override = draftOverrides[iso]
      const existing = shiftByDate[iso]
      const resolvedCid =
        override === 'off' ? '' : override ? override : existing ? existing.clinic_id : ''
      const clinic = resolvedCid ? clinicMap[resolvedCid] : undefined
      const rt = clinic ? Number((clinic.one_way_miles * 2).toFixed(1)) : 0
      const leave24 =
        clinic && existing && existing.clinic_id === clinic.id
          ? existing.leave_by
          : clinic
            ? computeLeaveByLocal('08:00', clinic.est_drive_minutes, 15)
            : ''

      if (clinic) {
        workDays += 1
        totalHours += 8
        totalReimb += computeReimbursementDollars(rt, deductMiles, mileRate, clinic.id)
      }

      const mbCount = data.mbSessions.filter((s) => s.date === iso).length
      if (rule?.allowed && mbCount === 0) {
        openMbDates.push(`${dayShorts[dow]} ${iso.slice(5)}`)
      }

      const dayFam = data.familyItems.filter((f) => !f.completed && f.due_date === iso)
      const famTitles = dayFam.map((f) => `${f.lane}: ${f.title}`)
      if (dayFam.length >= 2 || (clinic && rt >= 60 && dayFam.length > 0)) {
        overlaps.push(
          dayFam.length >= 2
            ? `${dayShorts[dow]} (${iso}): ${dayFam.map((f) => f.title).join(' + ')}`
            : `${dayShorts[dow]} (${iso}): Long ${clinic?.name} float (${rt} mi RT) + ${dayFam[0].title}`
        )
      }

      const kiaSplit =
        clinic && dayFam.length > 0
          ? `Chad -> 2023 Kia Soul (${clinic.name}) · Alyssa -> 2016 Kia Soul (Kids/Home)`
          : clinic
            ? `Chad -> 2023 Kia Soul (${clinic.name})`
            : dayFam.length > 0
              ? 'Off-Day Driving -> 2023 Kia Soul primary / 2016 Soul backup'
              : 'Both Kia Souls at Birdsboro 19508'

      days.push({
        dateIso: iso,
        dayShort: dayShorts[dow],
        guardrailLabel: rule?.shortLabel || 'Schedule',
        mbOpen: Boolean(rule?.allowed),
        clinicId: resolvedCid,
        clinicName: clinic?.name || 'Off / Driving',
        leaveBy12h: leave24 ? formatTime12h(leave24) : '',
        rtMiles: rt,
        familyTitles: famTitles,
        kiaSplit,
      })
    }

    const regHrs = Math.min(40, totalHours)
    const otHrs = Math.max(0, totalHours - 40)
    const grossWages = regHrs * hourlyRate + otHrs * hourlyRate * 1.5
    const endIso = addDaysIso(baseMondayIso, 6)

    const smsLines = [
      `Geist Week Game Plan (${baseMondayIso} -> ${endIso})`,
      ...days.map((d) => {
        const w = d.clinicId ? `Work: ${d.clinicName} (Leave ${d.leaveBy12h})` : 'Off-Day'
        const f = d.familyTitles.length > 0 ? ` | ${d.familyTitles.join(', ')}` : ''
        return `• ${d.dayShort}: ${w} · ${d.guardrailLabel}${f}`
      }),
    ]
    if (overlaps.length > 0) {
      smsLines.push(`Carpool Split: ${overlaps[0]}`)
    }

    return {
      weekStartIso: baseMondayIso,
      weekEndIso: endIso,
      days,
      workDays,
      grossWages,
      totalReimb,
      openMbDates,
      overlaps,
      smsDraft: smsLines.join('\n'),
    }
  }, [
    baseMondayIso,
    data.clinics,
    data.familyItems,
    data.guardrails,
    data.mbSessions,
    data.shifts,
    deductMiles,
    draftOverrides,
    hourlyRate,
    mileRate,
  ])

  return (
    <CollapsibleCard
      title="60-Second Sunday Week Lock-In Wizard"
      subtitle="Paint next week's clinics, check Mon/Tue/Sat Merit Badge slots, spot carpool overlaps & text Alyssa"
      badge={`${summary.workDays}d Work · ${formatUsd(summary.totalReimb)} Reimb`}
      defaultOpen={isWeekend}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold">
          Week of {summary.weekStartIso} → {summary.weekEndIso}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setWeekOffset((w) => w - 1)
              setDraftOverrides({})
            }}
            className="px-2.5 py-1 rounded-full surface-muted text-xs font-semibold"
          >
            ← Prev
          </button>
          <button
            type="button"
            onClick={() => {
              setWeekOffset((w) => w + 1)
              setDraftOverrides({})
            }}
            className="px-2.5 py-1 rounded-full surface-muted text-xs font-semibold"
          >
            Next →
          </button>
        </div>
      </div>

      <div className="inline-flex p-1 rounded-2xl surface-muted flex-wrap gap-1">
        {(
          [
            [0, '1. Clinics'],
            [1, '2. Badges'],
            [2, '3. Dual-Kia Carpool'],
            [3, '4. Send to Alyssa'],
          ] as const
        ).map(([idx, label]) => (
          <button
            key={idx}
            type="button"
            onClick={() => setStepIdx(idx)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              stepIdx === idx ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {stepIdx === 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setBrushClinicId('off')}
              className={`px-3 py-1 rounded-full text-xs font-bold border ${
                brushClinicId === 'off'
                  ? 'bg-forest-800 text-white border-forest-800'
                  : 'border-[var(--border-subtle)]'
              }`}
            >
              Off-Day
            </button>
            {quickClinics.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setBrushClinicId(c.id)}
                className={`px-3 py-1 rounded-full text-xs font-bold border ${
                  brushClinicId === c.id
                    ? 'bg-forest-800 text-white border-forest-800'
                    : 'border-[var(--border-subtle)]'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {summary.days.slice(0, 6).map((d) => (
              <button
                key={d.dateIso}
                type="button"
                onClick={() =>
                  setDraftOverrides((prev) => ({ ...prev, [d.dateIso]: brushClinicId }))
                }
                className="text-left rounded-2xl p-3 surface-muted hover:border-forest-600 border border-transparent transition-all"
              >
                <div className="text-xs font-extrabold">
                  {d.dayShort} ({d.dateIso.slice(5)}) · {d.clinicName}
                </div>
                <div className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
                  {d.clinicId
                    ? `Leave 19508 ${d.leaveBy12h} · ${d.rtMiles} mi RT`
                    : 'Auto Off-Day Driving Mode'}
                </div>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold">
              Est: {formatUsd(summary.grossWages)} wages + {formatUsd(summary.totalReimb)} mileage
            </span>
            <button
              type="button"
              onClick={async () => {
                const painted: Record<string, string> = {}
                const removed: string[] = []
                for (const [iso, cid] of Object.entries(draftOverrides)) {
                  if (cid === 'off') removed.push(iso)
                  else if (cid) painted[iso] = cid
                }
                await onBatchSaveWeekShifts(painted, removed)
                setDraftOverrides({})
                setStepIdx(1)
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-forest-800 text-white text-xs font-extrabold"
            >
              <Check className="w-3.5 h-3.5 text-gold-300" />
              Save Shifts &amp; Next
            </button>
          </div>
        </div>
      )}

      {stepIdx === 1 && (
        <div className="space-y-3">
          <div className="rounded-2xl surface-muted p-4 space-y-1">
            <div className="text-xs font-extrabold">
              Open Mon / Tue / Sat Merit Badge Slots ({summary.openMbDates.length})
            </div>
            <div className="text-xs text-[var(--ink-secondary)]">
              {summary.openMbDates.length === 0
                ? 'All Mon/Tue/Sat slots already have sessions booked!'
                : `Available: ${summary.openMbDates.join(' · ')}`}
            </div>
            <div className="text-[11px] text-[var(--ink-secondary)]">
              {data.scoutProgress.filter((p) => p.status !== 'Completed').length} partial/active
              Scouts in queue · Wed Roundtable, Thu Scouts Night, Fri Rest &amp; Sun Family locked.
            </div>
          </div>
          <button
            type="button"
            onClick={() => setStepIdx(2)}
            className="px-4 py-2 rounded-full bg-forest-800 text-white text-xs font-bold"
          >
            Next: Dual-Kia Carpool →
          </button>
        </div>
      )}

      {stepIdx === 2 && (
        <div className="space-y-2.5">
          {summary.overlaps.length === 0 ? (
            <div className="rounded-2xl surface-muted p-3 text-xs font-bold text-emerald-700 dark:text-emerald-300">
              ✓ Zero carpool collisions detected this week across Work, Aubree, Chase &amp; BICYFL.
            </div>
          ) : (
            summary.overlaps.map((o) => (
              <div
                key={o}
                className="rounded-2xl bg-amber-500/15 border border-amber-500/30 p-3 text-xs font-bold"
              >
                ⚠️ {o}
              </div>
            ))
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {summary.days
              .filter((d) => d.clinicId || d.familyTitles.length > 0)
              .map((d) => (
                <div key={d.dateIso} className="rounded-2xl surface-muted p-3">
                  <div className="text-xs font-extrabold">
                    {d.dayShort} ({d.dateIso.slice(5)})
                  </div>
                  <div className="text-[11px] text-[var(--ink-secondary)]">{d.kiaSplit}</div>
                </div>
              ))}
          </div>
          <button
            type="button"
            onClick={() => setStepIdx(3)}
            className="px-4 py-2 rounded-full bg-forest-800 text-white text-xs font-bold"
          >
            Next: Send to Alyssa →
          </button>
        </div>
      )}

      {stepIdx === 3 && (
        <div className="space-y-3">
          <pre className="rounded-2xl surface-muted p-3.5 text-xs whitespace-pre-wrap font-sans">
            {summary.smsDraft}
          </pre>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`sms:?&body=${encodeURIComponent(summary.smsDraft)}`}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-forest-800 text-white text-xs font-extrabold"
            >
              <Send className="w-3.5 h-3.5 text-gold-300" />
              Text to Alyssa&apos;s iPhone
            </a>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard?.writeText(summary.smsDraft)
                setCopiedMsg('Copied week game plan!')
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full surface-muted text-xs font-bold"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy
            </button>
            {copiedMsg && <span className="text-xs text-emerald-600 font-bold">{copiedMsg}</span>}
          </div>
        </div>
      )}
    </CollapsibleCard>
  )
}

// ============================================================================
// 2. WORK SECTION: FLOAT SHIFT "WORTH IT?" SWAP CALCULATOR
// ============================================================================

export function FloatShiftWorthItWebCard({
  clinics,
  timeEntries,
  settings,
}: {
  clinics: Clinic[]
  timeEntries: TimeEntry[]
  settings: Record<string, string>
}) {
  const [clinicId, setClinicId] = useState('lancaster')
  const [shiftHours, setShiftHours] = useState('8.5')
  const [gasPrice, setGasPrice] = useState(settings.kiaGasPriceUsd || '3.35')
  const [kiaMpg] = useState(settings.kia2023AvgMpg || '31.0')
  const [tollsUsd, setTollsUsd] = useState('0.00')
  const [useWeekOt, setUseWeekOt] = useState(true)

  const weekWorkedHours = useMemo(() => {
    const mon = nextMondayForLockInIso()
    const sun = addDaysIso(mon, 6)
    const nowMs = Date.now()
    const secs = timeEntries
      .filter((e) => e.date >= mon && e.date <= sun)
      .reduce((acc, e) => acc + netWorkedSeconds(e, nowMs), 0)
    return secs / 3600
  }, [timeEntries])

  const evaluation = useMemo(() => {
    const clinic = clinics.find((c) => c.id === clinicId) || clinics[0]
    if (!clinic) return null
    const hourlyRate = Number.parseFloat(settings.hourlyWageRate || '') || DEFAULT_HOURLY_RATE_USD
    const mileRate = Number.parseFloat(settings.reimbRatePerMile || '') || DEFAULT_RATE_PER_MILE
    const deductMiles =
      Number.parseFloat(settings.reimbDeductionMiles || '') || DEFAULT_DEDUCTION_MILES

    const hrs = Math.min(16, Math.max(1, Number.parseFloat(shiftHours) || 8.5))
    const priorHrs = useWeekOt ? Math.max(0, weekWorkedHours) : 0
    const regCap = Math.max(0, 40 - priorHrs)
    const regHrs = Math.min(hrs, regCap)
    const otHrs = Math.max(0, hrs - regHrs)
    const grossWage = regHrs * hourlyRate + otHrs * hourlyRate * 1.5

    const rtMiles = Number((clinic.one_way_miles * 2).toFixed(1))
    const reimbUsd = computeReimbursementDollars(rtMiles, deductMiles, mileRate, clinic.id)
    const mpg = Math.max(12, Number.parseFloat(kiaMpg) || 31)
    const gas = Math.max(0, Number.parseFloat(gasPrice) || 3.35)
    const fuelCost = (rtMiles / mpg) * gas
    const tolls = Math.max(0, Number.parseFloat(tollsUsd) || 0)
    const netMileageProfit = reimbUsd - fuelCost - tolls
    const totalAfterCarCost = grossWage + netMileageProfit
    const rtDriveHours = (clinic.est_drive_minutes * 2) / 60
    const effectiveHourly = totalAfterCarCost / Math.max(1, hrs + rtDriveHours)
    const isLocal = !isClinicReimbursable(clinic.id)

    const verdict =
      otHrs > 0 && reimbUsd > 20
        ? 'OT + Float Bonus'
        : netMileageProfit >= 25
          ? 'High-Profit Float'
          : isLocal
            ? 'Local 5-Office Rule'
            : 'Solid Coverage'

    return {
      clinic,
      hrs,
      regHrs,
      otHrs,
      rtMiles,
      grossWage,
      reimbUsd,
      fuelCost,
      tolls,
      netMileageProfit,
      totalAfterCarCost,
      rtDriveHours,
      effectiveHourly,
      verdict,
    }
  }, [clinicId, clinics, gasPrice, kiaMpg, settings, shiftHours, tollsUsd, useWeekOt, weekWorkedHours])

  return (
    <CollapsibleCard
      title='Float Shift "Worth It?" Swap Calculator'
      subtitle="Compare exact $21.96/hr ($32.94 OT) pay + $0.76/mi tax-free mileage minus 2023 Kia Soul gas & drive time across all 51 offices"
      badge={evaluation ? `${formatUsd(evaluation.effectiveHourly)}/hr eff` : '51 Clinics'}
      defaultOpen={false}
    >
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <label className="text-xs font-semibold space-y-1 sm:col-span-2">
          <span>Target Dermatology Partners Clinic</span>
          <select
            value={clinicId}
            onChange={(e) => setClinicId(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
          >
            {clinics.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({(c.one_way_miles * 2).toFixed(1)} mi RT ·{' '}
                {isClinicReimbursable(c.id) ? 'Eligible $0.76/mi' : '$0.00 Local Rule'})
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-semibold space-y-1">
          <span>Shift Hours</span>
          <input
            type="number"
            step="0.5"
            value={shiftHours}
            onChange={(e) => setShiftHours(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
          />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs font-semibold space-y-1">
            <span>Gas $/gal</span>
            <input
              type="number"
              step="0.05"
              value={gasPrice}
              onChange={(e) => setGasPrice(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-2 text-xs"
            />
          </label>
          <label className="text-xs font-semibold space-y-1">
            <span>RT Tolls $</span>
            <input
              type="number"
              step="0.5"
              value={tollsUsd}
              onChange={(e) => setTollsUsd(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-2 text-xs"
            />
          </label>
        </div>
      </div>

      <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
        <input
          type="checkbox"
          checked={useWeekOt}
          onChange={(e) => setUseWeekOt(e.target.checked)}
        />
        <span>
          Include this week&apos;s logged hours ({weekWorkedHours.toFixed(1)}h) for 1.5x FLSA
          Overtime ($32.94/hr)
        </span>
      </label>

      {evaluation && (
        <div className="rounded-2xl bg-forest-900 text-white p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-gold-300 flex items-center gap-1.5">
              <Calculator className="w-4 h-4" />
              {evaluation.clinic.name} · {evaluation.verdict}
            </span>
            <span className="text-xs font-extrabold">
              {formatUsd(evaluation.effectiveHourly)}/hr door-to-door
            </span>
          </div>
          <div className="text-lg font-extrabold">
            Total Payout After Gas &amp; Tolls: {formatUsd(evaluation.totalAfterCarCost)}
          </div>
          <div className="text-xs text-forest-100/90">
            Wages: {formatUsd(evaluation.grossWage)} ({evaluation.regHrs.toFixed(1)}h reg
            {evaluation.otHrs > 0 ? ` + ${evaluation.otHrs.toFixed(1)}h OT` : ''}) · Tax-Free
            Mileage: {formatUsd(evaluation.reimbUsd)} · Est Kia Gas/Tolls: -
            {formatUsd(evaluation.fuelCost + evaluation.tolls)} · Net Mileage Profit:{' '}
            {formatUsd(evaluation.netMileageProfit)}
          </div>
        </div>
      )}
    </CollapsibleCard>
  )
}

// ============================================================================
// 3. DRIVING SECTION: PA TURNPIKE / FUEL PROFIT LEDGER & CORRIDOR WEATHER
// ============================================================================

const FUEL_TOLLS_KEY = 'drivingFuelAndTollsLedger_v52'

interface DrivingExpenseWire {
  id: string
  dateIso: string
  vehicleId: string
  kind: 'fuel' | 'toll'
  corridorOrStation: string
  amountUsd: number
  gallons: number
}

function parseDrivingExpenses(raw?: string): DrivingExpenseWire[] {
  if (!raw) return []
  return raw
    .split(';;')
    .map((row) => {
      const p = row.split('|')
      if (p.length < 6) return null
      const amt = Number.parseFloat(p[5])
      if (!Number.isFinite(amt)) return null
      return {
        id: p[0] || crypto.randomUUID(),
        dateIso: p[1],
        vehicleId: p[2] || 'kia-2023',
        kind: (p[3] === 'toll' ? 'toll' : 'fuel') as 'fuel' | 'toll',
        corridorOrStation: p[4],
        amountUsd: amt,
        gallons: Number.parseFloat(p[6] || '0') || 0,
      }
    })
    .filter((x): x is DrivingExpenseWire => x !== null)
    .sort((a, b) => b.dateIso.localeCompare(a.dateIso))
}

function encodeDrivingExpenses(entries: DrivingExpenseWire[]): string {
  return entries
    .map((e) =>
      [
        sanitizePipe(e.id),
        sanitizePipe(e.dateIso),
        sanitizePipe(e.vehicleId),
        e.kind,
        sanitizePipe(e.corridorOrStation),
        e.amountUsd.toFixed(2),
        e.gallons.toFixed(2),
      ].join('|')
    )
    .join(';;')
}

const PA_CORRIDOR_PRESETS = [
  'I-176 / PA Turnpike Morgantown',
  'PA Turnpike Reading / Lancaster',
  'PA Turnpike Lehigh Valley (476)',
  'US-422 Pottstown / Wyomissing',
  'US-222 Kutztown / Lancaster',
  'PA-100 Macungie / Pottstown',
]

export function PaTurnpikeFuelProfitAndCorridorWebCard({
  shifts,
  settings,
  activeVehicleId,
  onSaveSettings,
}: {
  shifts: Shift[]
  settings: Record<string, string>
  activeVehicleId: string
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const entries = useMemo(() => parseDrivingExpenses(settings[FUEL_TOLLS_KEY]), [settings])
  const reimbSummary = useMemo(
    () => summarizeReimbursementScope(shifts, settings),
    [shifts, settings]
  )

  const [kind, setKind] = useState<'fuel' | 'toll'>('fuel')
  const [station, setStation] = useState('Sheetz Birdsboro 422')
  const [amount, setAmount] = useState('')
  const [gallons, setGallons] = useState('')

  const totals = useMemo(() => {
    const fuel = entries.filter((e) => e.kind === 'fuel').reduce((s, e) => s + e.amountUsd, 0)
    const tolls = entries.filter((e) => e.kind === 'toll').reduce((s, e) => s + e.amountUsd, 0)
    const gals = entries.filter((e) => e.kind === 'fuel').reduce((s, e) => s + e.gallons, 0)
    const netSurplus = reimbSummary.totalPayoutUsd - (fuel + tolls)
    return { fuel, tolls, gals, netSurplus }
  }, [entries, reimbSummary.totalPayoutUsd])

  const corridors = [
    {
      name: 'US-422 (Exeter / Wyomissing / Pottstown)',
      detail: 'Birdsboro 19508 primary local corridor · Check morning merge pace',
      badge: 'Clear · Standard',
    },
    {
      name: 'I-176 & PA Turnpike (Lancaster / Hanover)',
      detail: 'Morgantown Interchange · Log E-ZPass tolls below for true float net',
      badge: 'Turnpike Ready',
    },
    {
      name: 'US-222 & PA-100 (Kutztown / Macungie / Schnecksville)',
      detail: 'Lehigh Valley float route from Birdsboro 19508',
      badge: 'Clear · Standard',
    },
  ]

  return (
    <CollapsibleCard
      title="PA Turnpike, Fuel Profit & 19508 Corridors"
      subtitle="Track real Kia gas & E-ZPass tolls against your tax-free $0.76/mi mileage reimbursement"
      badge={`${formatUsd(totals.netSurplus)} Net`}
      defaultOpen={true}
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        {corridors.map((c) => (
          <div key={c.name} className="rounded-2xl surface-muted p-3 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold">{c.name}</span>
              <span className="px-2 py-0.5 rounded-full bg-forest-800 text-gold-300 text-[10px] font-bold shrink-0">
                {c.badge}
              </span>
            </div>
            <p className="text-[11px] text-[var(--ink-secondary)]">{c.detail}</p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl bg-forest-900 text-white p-4 space-y-1">
        <div className="text-[11px] font-extrabold text-gold-300 flex items-center gap-1.5">
          <Fuel className="w-3.5 h-3.5" />
          TAX-FREE MILEAGE VS. ACTUAL KIA GAS &amp; E-ZPASS
        </div>
        <div className="text-lg font-extrabold">
          Net Surplus Pocketed: {formatUsd(totals.netSurplus)}
        </div>
        <div className="text-xs text-forest-100/90">
          Earned: {formatUsd(reimbSummary.totalPayoutUsd)} · Gas: {formatUsd(totals.fuel)} (
          {totals.gals.toFixed(1)} gal) · PA Turnpike Tolls: {formatUsd(totals.tolls)}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            setKind('fuel')
            setStation('Sheetz Birdsboro 422')
          }}
          className={`px-3.5 py-1.5 rounded-full text-xs font-bold ${
            kind === 'fuel' ? 'bg-forest-800 text-white' : 'surface-muted'
          }`}
        >
          ⛽ Gas Fill-Up
        </button>
        <button
          type="button"
          onClick={() => {
            setKind('toll')
            setStation(PA_CORRIDOR_PRESETS[0])
          }}
          className={`px-3.5 py-1.5 rounded-full text-xs font-bold ${
            kind === 'toll' ? 'bg-forest-800 text-white' : 'surface-muted'
          }`}
        >
          🛣️ PA Turnpike / E-ZPass
        </button>
      </div>

      {kind === 'toll' && (
        <div className="flex flex-wrap gap-1.5">
          {PA_CORRIDOR_PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setStation(p)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                station === p
                  ? 'bg-forest-800 text-white border-forest-800'
                  : 'border-[var(--border-subtle)]'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
        <input
          type="text"
          value={station}
          onChange={(e) => setStation(e.target.value)}
          placeholder={kind === 'toll' ? 'Interchange / Corridor' : 'Gas Station'}
          className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
        />
        <input
          type="number"
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="Amount $"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
        />
        {kind === 'fuel' ? (
          <input
            type="number"
            step="0.01"
            value={gallons}
            onChange={(e) => setGallons(e.target.value)}
            placeholder="Gallons"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
          />
        ) : (
          <div />
        )}
      </div>

      <button
        type="button"
        onClick={async () => {
          const amt = Number.parseFloat(amount)
          if (!Number.isFinite(amt) || amt <= 0) return
          const created: DrivingExpenseWire = {
            id: crypto.randomUUID(),
            dateIso: todayIso(),
            vehicleId: activeVehicleId || 'kia-2023',
            kind,
            corridorOrStation: station || (kind === 'toll' ? 'PA Turnpike' : 'Gas Fill-Up'),
            amountUsd: amt,
            gallons: kind === 'fuel' ? Number.parseFloat(gallons) || 0 : 0,
          }
          await onSaveSettings({
            [FUEL_TOLLS_KEY]: encodeDrivingExpenses([created, ...entries]),
          })
          setAmount('')
          setGallons('')
        }}
        className="px-4 py-2 rounded-full bg-forest-800 text-white text-xs font-extrabold"
      >
        + Log {kind === 'toll' ? 'PA Turnpike Toll' : 'Kia Gas Fill-Up'}
      </button>

      {entries.length > 0 && (
        <div className="space-y-1.5">
          {entries.slice(0, 5).map((e) => (
            <div
              key={e.id}
              className="rounded-2xl surface-muted px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
            >
              <div>
                <span className="font-bold">
                  {e.kind === 'toll' ? '🛣️' : '⛽'} {e.corridorOrStation} · {formatUsd(e.amountUsd)}
                </span>
                <span className="text-[var(--ink-secondary)] ml-2">
                  {e.dateIso} · {e.vehicleId.includes('2016') ? '2016 Soul' : '2023 Soul'}
                  {e.gallons > 0 ? ` · ${e.gallons.toFixed(2)} gal` : ''}
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  onSaveSettings({
                    [FUEL_TOLLS_KEY]: encodeDrivingExpenses(entries.filter((x) => x.id !== e.id)),
                  })
                }
                className="p-1 text-[var(--ink-secondary)] hover:text-red-600"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </CollapsibleCard>
  )
}

// ============================================================================
// 4A. SCOUTING (18 BADGES): YPT 2-DEEP PARENT & SCOUT PREREQ MESSAGE BUILDER
// ============================================================================

export function YptSafePrerequisiteMessageWebCard({
  meritBadges,
}: {
  meritBadges: MeritBadge[]
}) {
  const [badgeId, setBadgeId] = useState(meritBadges[0]?.id || '')
  const [scoutName, setScoutName] = useState('')
  const [troopLabel, setTroopLabel] = useState('Troop ')
  const [parentName, setParentName] = useState('')
  const [parentEmail, setParentEmail] = useState('')
  const [copied, setCopied] = useState(false)

  const openDates = useMemo(() => {
    const out: string[] = []
    let cursor = todayIso()
    let guard = 0
    while (out.length < 4 && guard < 28) {
      const dow = getDayOfWeek(cursor)
      if (dow === 1 || dow === 2 || dow === 6) {
        const d = parseLocalDate(cursor)
        out.push(
          d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
        )
      }
      cursor = addDaysIso(cursor, 1)
      guard += 1
    }
    return out
  }, [])

  const badge = meritBadges.find((b) => b.id === badgeId) || meritBadges[0]
  const cleanScout = scoutName.trim() || 'Scout'
  const cleanParent = parentName.trim() || 'Parent/Guardian & Unit Leader'
  const cleanTroop = troopLabel.trim() || 'Hawk Mountain Council'

  const subject = badge
    ? `Scouting America ${badge.name} Merit Badge — ${cleanScout} (${cleanTroop}) [Parent/Leader CC'd]`
    : ''
  const body = useMemo(() => {
    if (!badge) return ''
    const prereqLines =
      badge.prerequisites.length > 0
        ? badge.prerequisites.map((p) => `• ${p}`).join('\n')
        : `• Review current ${badge.name} Merit Badge requirements and bring notes/questions.`
    return [
      `Hi ${cleanScout} and ${cleanParent},`,
      '',
      `I'm looking forward to working with you on the ${badge.name}${badge.is_eagle ? ' (Eagle-Required)' : ''} Merit Badge!`,
      'Per Scouting America Youth Protection two-deep digital communication guidelines, please keep a parent/guardian or unit leader copied on all replies and present for sessions.',
      '',
      'Before our session, please review these prerequisites & bring your unit-leader signed Blue Card (or Scoutbook Plus readiness):',
      prereqLines,
      '',
      'My next open Merit Badge counseling days (In-Person or Virtual — Mon / Tue / Sat schedule):',
      ...openDates.map((d) => `• ${d}`),
      '',
      'Let me know which day works best for your family!',
      '',
      'Yours in Scouting,',
      'Chad Geist',
      'Merit Badge Counselor & Frontier District Unit Commissioner',
      'Hawk Mountain Council · Scouting America',
    ].join('\n')
  }, [badge, cleanParent, cleanScout, openDates])

  return (
    <CollapsibleCard
      title="YPT 2-Deep Parent & Scout Prerequisite Message Builder"
      subtitle="Build a Scouting America Youth Protection compliant prerequisite & Blue Card email/text for any of your 18 Merit Badges"
      badge="No 1-on-1 Safe"
      defaultOpen={false}
    >
      <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
        <select
          value={badge?.id || ''}
          onChange={(e) => setBadgeId(e.target.value)}
          className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs font-semibold"
        >
          {meritBadges.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name} {b.is_eagle ? '★' : ''}
            </option>
          ))}
        </select>
        <input
          type="text"
          value={scoutName}
          onChange={(e) => setScoutName(e.target.value)}
          placeholder="Scout First Name"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
        />
        <input
          type="text"
          value={troopLabel}
          onChange={(e) => setTroopLabel(e.target.value)}
          placeholder="Troop #"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
        />
        <input
          type="text"
          value={parentName}
          onChange={(e) => setParentName(e.target.value)}
          placeholder="Parent / Leader Name"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
        />
      </div>

      <input
        type="email"
        value={parentEmail}
        onChange={(e) => setParentEmail(e.target.value)}
        placeholder="Parent or Unit Leader Email (required CC for 2-deep YPT)"
        className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
      />

      <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-3 text-xs font-bold flex items-center gap-2">
        <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
        <span>
          Scouting America YPT 2-Deep Compliant: Jointly addresses {cleanScout} + {cleanParent} (no
          1-on-1 youth contact).
        </span>
      </div>

      <pre className="rounded-2xl surface-muted p-3.5 text-xs whitespace-pre-wrap font-sans">
        {body}
      </pre>

      <div className="flex flex-wrap items-center gap-2">
        <a
          href={`mailto:${encodeURIComponent(parentEmail.trim())}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-forest-800 text-white text-xs font-extrabold"
        >
          <Send className="w-3.5 h-3.5 text-gold-300" />
          Open Email Draft (Parent CC)
        </a>
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard?.writeText(`${subject}\n\n${body}`)
            setCopied(true)
            setTimeout(() => setCopied(false), 2500)
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full surface-muted text-xs font-bold"
        >
          <Copy className="w-3.5 h-3.5" />
          {copied ? 'Copied!' : 'Copy Text'}
        </button>
      </div>
    </CollapsibleCard>
  )
}

// ============================================================================
// 4B. SCOUTING (KIDS' SCOUTING): REUSABLE CAMPOUT FAMILY PACKING LOADOUTS
// ============================================================================

const PACKING_SETTINGS_KEY = 'scoutingPackingChecks_v52'

const LOADOUT_TEMPLATES = [
  {
    id: 'weekend_tent',
    title: 'Weekend Tent Campout',
    subtitle: 'Hawk Mountain Troop Weekend Patrol Loadout',
    items: [
      'Class A Field Uniform & Neckerchief',
      'BSA Annual Health & Medical Record (Parts A & B)',
      'Scouts BSA Handbook & Pen in Ziploc',
      'Tent, Ground Cloth & Stakes',
      'Sleeping Bag & Insulated Pad',
      'Headlamp + Spare Batteries',
      'Rain Jacket & Extra Wool Socks',
      'Mess Kit, Mug & Filled Water Bottle',
      'Personal First Aid Kit & Ten Essentials',
    ],
  },
  {
    id: 'summer_camp',
    title: 'Hawk Mountain Summer Camp',
    subtitle: 'Full Week Resident Camp + Physician Part C',
    items: [
      'Signed Medical Form Parts A, B & Physician Part C',
      'Class A Uniform + 3 Activity Class B Tees',
      'Signed Blue Cards & Merit Badge Prerequisites',
      'Footlocker / Pack, Sleeping Bag & Mosquito Net',
      'Swim Trunks, Towel & Closed-Toe Water Shoes',
      'Rain Gear, Poncho & Broken-In Hiking Boots',
      '2 Refillable Water Bottles, Sunscreen & Bug Spray',
      'Headlamp, Watch & Camp Chair',
    ],
  },
  {
    id: 'winter_cabin',
    title: 'Winter Cabin / Klondike',
    subtitle: 'Cold-Weather Layering & Zero-Cotton Gear',
    items: [
      'Synthetic/Fleece Base Layers (Zero Cotton)',
      'Insulated Winter Coat, Hat & Waterproof Gloves',
      '0°F–20°F Sleeping Bag + Extra Blanket',
      'Insulated Waterproof Boots & 3 Pairs Wool Socks',
      'Class A Uniform & Medical Form Parts A & B',
      'Thermos, Mess Kit & Headlamp',
    ],
  },
  {
    id: 'court_roundtable',
    title: 'Court of Honor / Roundtable',
    subtitle: 'Dress Class A, Sash, Blue Cards & Advancement Binder',
    items: [
      'Pressed Class A Uniform & Merit Badge Sash',
      'Scoutbook Plus / Advancement Binder & Blue Cards',
      'Signed Rank / Eagle Workbook Signatures',
      'Frontier District Commissioner Notes & QR Pass',
    ],
  },
]

export function CampoutFamilyPackingLoadoutWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const [loadoutId, setLoadoutId] = useState(LOADOUT_TEMPLATES[0].id)
  const rawPipe = settings[PACKING_SETTINGS_KEY] || ''
  const checkedSet = useMemo(
    () =>
      new Set(
        rawPipe
          .split('||')
          .map((s) => s.trim())
          .filter(Boolean)
      ),
    [rawPipe]
  )

  const template = LOADOUT_TEMPLATES.find((t) => t.id === loadoutId) || LOADOUT_TEMPLATES[0]
  const people = [
    ['chad', 'You'],
    ['aubree', 'Aubree'],
    ['chase', 'Chase'],
  ] as const

  const totalBoxes = template.items.length * people.length
  const checkedCount = template.items.reduce((acc, _, idx) => {
    return (
      acc +
      people.filter(([pKey]) => checkedSet.has(`${template.id}:${pKey}:${idx}`)).length
    )
  }, 0)

  const toggleBox = async (key: string) => {
    const next = new Set(checkedSet)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    await onSaveSettings({ [PACKING_SETTINGS_KEY]: Array.from(next).sort().join('||') })
  }

  return (
    <CollapsibleCard
      title="Campout & Court of Honor Family Packing Loadouts"
      subtitle="Reusable gear checklists with separate columns for You, Aubree & Chase"
      badge={`${checkedCount}/${totalBoxes} Packed`}
      defaultOpen={false}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {LOADOUT_TEMPLATES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setLoadoutId(t.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold ${
                loadoutId === t.id ? 'bg-forest-800 text-white' : 'surface-muted'
              }`}
            >
              <Backpack className="w-3.5 h-3.5 inline mr-1" />
              {t.title}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={async () => {
            const kept = Array.from(checkedSet).filter((k) => !k.startsWith(`${template.id}:`))
            await onSaveSettings({ [PACKING_SETTINGS_KEY]: kept.sort().join('||') })
          }}
          className="px-3 py-1.5 rounded-full surface-muted text-xs font-bold"
        >
          Reset Trip
        </button>
      </div>

      <div className="space-y-2">
        {template.items.map((itemLabel, idx) => (
          <div
            key={itemLabel}
            className="rounded-2xl surface-muted p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
          >
            <span className="text-xs font-bold">{itemLabel}</span>
            <div className="flex items-center gap-1.5 shrink-0">
              {people.map(([pKey, pLabel]) => {
                const k = `${template.id}:${pKey}:${idx}`
                const done = checkedSet.has(k)
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => toggleBox(k)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all ${
                      done
                        ? 'bg-forest-800 text-gold-300 border-forest-800'
                        : 'border-[var(--border-subtle)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    {done ? `✓ ${pLabel}` : pLabel}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </CollapsibleCard>
  )
}

// ============================================================================
// 5A. FAMILY (SPORTS & CARPOOL): LIVE BICYFL SIDELINE SCOREBOARD CONSOLE
// ============================================================================

const BICYFL_GAME_KEY = 'bicyflLiveScoreboard_v52'

interface BicyflGameWire {
  homeTeam: string
  awayTeam: string
  homeScore: number
  awayScore: number
  quarterIdx: number
  down: number
  yardsToGo: number
  homeTimeouts: number
  awayTimeouts: number
  recentPlays: string[]
}

function parseBicyflGame(raw?: string): BicyflGameWire {
  if (!raw) {
    return {
      homeTeam: 'Birdsboro',
      awayTeam: 'Visitor',
      homeScore: 0,
      awayScore: 0,
      quarterIdx: 0,
      down: 1,
      yardsToGo: 10,
      homeTimeouts: 3,
      awayTimeouts: 3,
      recentPlays: [],
    }
  }
  const p = raw.split('|')
  if (p.length < 9) {
    return {
      homeTeam: 'Birdsboro',
      awayTeam: 'Visitor',
      homeScore: 0,
      awayScore: 0,
      quarterIdx: 0,
      down: 1,
      yardsToGo: 10,
      homeTimeouts: 3,
      awayTimeouts: 3,
      recentPlays: [],
    }
  }
  return {
    homeTeam: p[0] || 'Birdsboro',
    awayTeam: p[1] || 'Visitor',
    homeScore: Number.parseInt(p[2], 10) || 0,
    awayScore: Number.parseInt(p[3], 10) || 0,
    quarterIdx: Math.min(4, Math.max(0, Number.parseInt(p[4], 10) || 0)),
    down: Math.min(4, Math.max(1, Number.parseInt(p[5], 10) || 1)),
    yardsToGo: Math.min(99, Math.max(1, Number.parseInt(p[6], 10) || 10)),
    homeTimeouts: Math.min(3, Math.max(0, Number.parseInt(p[7], 10) || 3)),
    awayTimeouts: Math.min(3, Math.max(0, Number.parseInt(p[8], 10) || 3)),
    recentPlays: (p[9] || '').split('~').filter(Boolean),
  }
}

function encodeBicyflGame(g: BicyflGameWire): string {
  return [
    sanitizePipe(g.homeTeam),
    sanitizePipe(g.awayTeam),
    String(g.homeScore),
    String(g.awayScore),
    String(g.quarterIdx),
    String(g.down),
    String(g.yardsToGo),
    String(g.homeTimeouts),
    String(g.awayTimeouts),
    g.recentPlays
      .slice(0, 8)
      .map((x) => sanitizePipe(x).replace(/~/g, '-'))
      .join('~'),
  ].join('|')
}

export function BicyflSidelineScoreboardWebCard({
  settings,
  onSaveSettings,
  onCreateFamilyItem,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
  onCreateFamilyItem: (
    payload: Omit<FamilyItem, 'id' | 'completed' | 'created_at'>
  ) => Promise<void>
}) {
  const game = useMemo(() => parseBicyflGame(settings[BICYFL_GAME_KEY]), [settings])
  const quarters = ['Q1', 'Q2', 'Q3', 'Q4', 'OT']
  const qLabel = quarters[game.quarterIdx] || 'Q1'
  const downLabels = ['1st', '2nd', '3rd', '4th']

  const saveGame = async (next: BicyflGameWire) => {
    await onSaveSettings({ [BICYFL_GAME_KEY]: encodeBicyflGame(next) })
  }

  const scorePoints = async (isHome: boolean, pts: number, tag: string) => {
    const nextHome = isHome ? Math.max(0, game.homeScore + pts) : game.homeScore
    const nextAway = !isHome ? Math.max(0, game.awayScore + pts) : game.awayScore
    const team = isHome ? game.homeTeam : game.awayTeam
    const play = `${qLabel} · ${team} ${tag} (${pts >= 0 ? `+${pts}` : pts}) -> ${nextHome}-${nextAway}`
    await saveGame({
      ...game,
      homeScore: nextHome,
      awayScore: nextAway,
      recentPlays: [play, ...game.recentPlays.slice(0, 7)],
    })
  }

  const recapText = `🏈 BICYFL Scoreboard Recap (${todayIso()} · ${qLabel})\n${game.homeTeam}: ${game.homeScore} | ${game.awayTeam}: ${game.awayScore}\nTimeouts Left: ${game.homeTeam} ${game.homeTimeouts} · ${game.awayTeam} ${game.awayTimeouts}`

  return (
    <CollapsibleCard
      title="BICYFL Live Sideline Scorekeeper Console"
      subtitle="Outdoor-readable TD / PAT / 2PT / FG, quarter, down & timeout pad for BICYFL scorekeeping duty"
      badge={`${game.homeScore}-${game.awayScore} · ${qLabel}`}
      defaultOpen={false}
    >
      <div className="grid grid-cols-2 gap-2.5">
        <input
          type="text"
          value={game.homeTeam}
          onChange={(e) => saveGame({ ...game, homeTeam: e.target.value })}
          placeholder="Home Team"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs font-bold"
        />
        <input
          type="text"
          value={game.awayTeam}
          onChange={(e) => saveGame({ ...game, awayTeam: e.target.value })}
          placeholder="Away Team"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs font-bold"
        />
      </div>

      <div className="rounded-3xl bg-forest-900 text-white p-5 flex items-center justify-between gap-4">
        <div className="text-center flex-1">
          <div className="text-xs font-extrabold text-gold-300 uppercase truncate">
            {game.homeTeam}
          </div>
          <div className="text-4xl font-extrabold tabular-nums my-1">{game.homeScore}</div>
          <button
            type="button"
            onClick={() =>
              saveGame({
                ...game,
                homeTimeouts: game.homeTimeouts <= 0 ? 3 : game.homeTimeouts - 1,
              })
            }
            className="text-[11px] text-forest-100 font-bold"
          >
            TO: {'●'.repeat(game.homeTimeouts)}
            {'○'.repeat(3 - game.homeTimeouts)}
          </button>
        </div>

        <div className="text-center space-y-2">
          <button
            type="button"
            onClick={() => saveGame({ ...game, quarterIdx: (game.quarterIdx + 1) % 5 })}
            className="px-4 py-1.5 rounded-full bg-gold-500 text-forest-950 text-xs font-extrabold"
          >
            {qLabel}
          </button>
          <div>
            <button
              type="button"
              onClick={() => saveGame({ ...game, down: game.down >= 4 ? 1 : game.down + 1 })}
              className="text-xs font-bold text-white/90"
            >
              {downLabels[game.down - 1] || '1st'} &amp; {game.yardsToGo}
            </button>
          </div>
        </div>

        <div className="text-center flex-1">
          <div className="text-xs font-extrabold text-gold-300 uppercase truncate">
            {game.awayTeam}
          </div>
          <div className="text-4xl font-extrabold tabular-nums my-1">{game.awayScore}</div>
          <button
            type="button"
            onClick={() =>
              saveGame({
                ...game,
                awayTimeouts: game.awayTimeouts <= 0 ? 3 : game.awayTimeouts - 1,
              })
            }
            className="text-[11px] text-forest-100 font-bold"
          >
            TO: {'●'.repeat(game.awayTimeouts)}
            {'○'.repeat(3 - game.awayTimeouts)}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <div className="text-xs font-extrabold">{game.homeTeam} Scoring</div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                [6, 'TD', '+6 TD'],
                [1, 'PAT', '+1 PAT'],
                [2, '2PT/Saf', '+2 2PT'],
                [3, 'FG', '+3 FG'],
                [-1, 'Adj', '-1'],
              ] as const
            ).map(([pts, tag, lbl]) => (
              <button
                key={lbl}
                type="button"
                onClick={() => scorePoints(true, pts, tag)}
                className="px-3 py-1.5 rounded-full surface-muted text-xs font-bold hover:bg-forest-800 hover:text-white"
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-xs font-extrabold">{game.awayTeam} Scoring</div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                [6, 'TD', '+6 TD'],
                [1, 'PAT', '+1 PAT'],
                [2, '2PT/Saf', '+2 2PT'],
                [3, 'FG', '+3 FG'],
                [-1, 'Adj', '-1'],
              ] as const
            ).map(([pts, tag, lbl]) => (
              <button
                key={lbl}
                type="button"
                onClick={() => scorePoints(false, pts, tag)}
                className="px-3 py-1.5 rounded-full surface-muted text-xs font-bold hover:bg-forest-800 hover:text-white"
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>
      </div>

      {game.recentPlays.length > 0 && (
        <div className="rounded-2xl surface-muted p-3 space-y-1 text-xs">
          <div className="font-extrabold">Recent Scoring Log</div>
          {game.recentPlays.slice(0, 4).map((p, idx) => (
            <div key={`${p}-${idx}`} className="text-[var(--ink-secondary)]">
              • {p}
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <a
          href={`sms:?&body=${encodeURIComponent(recapText)}`}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-forest-800 text-white text-xs font-extrabold"
        >
          <Trophy className="w-3.5 h-3.5 text-gold-300" />
          Text Game Recap
        </a>
        <button
          type="button"
          onClick={() =>
            onCreateFamilyItem({
              lane: 'football',
              item_type: 'schedule',
              title: `BICYFL Final: ${game.homeTeam} ${game.homeScore} - ${game.awayTeam} ${game.awayScore}`,
              subtag: 'BICYFL Scorekeeping',
              due_date: todayIso(),
              notes: game.recentPlays.slice(0, 5).join(' | '),
            })
          }
          className="px-3.5 py-2 rounded-full surface-muted text-xs font-bold"
        >
          Save to BICYFL Lane
        </button>
        <button
          type="button"
          onClick={() =>
            saveGame({
              ...game,
              homeScore: 0,
              awayScore: 0,
              quarterIdx: 0,
              down: 1,
              yardsToGo: 10,
              homeTimeouts: 3,
              awayTimeouts: 3,
              recentPlays: [],
            })
          }
          className="px-3.5 py-2 rounded-full surface-muted text-xs font-bold"
        >
          New Game
        </button>
      </div>
    </CollapsibleCard>
  )
}

// ============================================================================
// 5B. FAMILY (SPORTS & CARPOOL): PASTE-ANY-SCHEDULE IMPORTER
// ============================================================================

const MONTH_MAP: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
}

function parsePastedScheduleLines(
  rawText: string,
  defaultSubtag: string
): { dateIso: string; title: string; subtag: string }[] {
  if (!rawText.trim()) return []
  const refYear = new Date().getFullYear()
  const out: { dateIso: string; title: string; subtag: string }[] = []
  const seen = new Set<string>()

  for (const rawLine of rawText.split(/\r?\n/)) {
    const cleaned = rawLine.trim().replace(/^[•\-*]\s*/, '').trim()
    if (cleaned.length < 4) continue

    let dateIso: string | null = null
    let remainder = cleaned

    const isoMatch = cleaned.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/)
    if (isoMatch) {
      const y = Number(isoMatch[1])
      const m = String(Number(isoMatch[2])).padStart(2, '0')
      const d = String(Number(isoMatch[3])).padStart(2, '0')
      dateIso = `${y}-${m}-${d}`
      remainder = cleaned.replace(isoMatch[0], '').trim()
    }

    if (!dateIso) {
      const slashMatch = cleaned.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(20\d{2}|\d{2}))?\b/)
      if (slashMatch) {
        const mNum = Number(slashMatch[1])
        const dNum = Number(slashMatch[2])
        const yRaw = slashMatch[3]
        const yNum = yRaw ? (yRaw.length === 2 ? 2000 + Number(yRaw) : Number(yRaw)) : refYear
        if (mNum >= 1 && mNum <= 12 && dNum >= 1 && dNum <= 31) {
          dateIso = `${yNum}-${String(mNum).padStart(2, '0')}-${String(dNum).padStart(2, '0')}`
          remainder = cleaned.replace(slashMatch[0], '').trim()
        }
      }
    }

    if (!dateIso) {
      const monthMatch = cleaned.match(
        /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+(\d{1,2})(?:,?\s*(20\d{2}))?\b/i
      )
      if (monthMatch) {
        const mNum = MONTH_MAP[monthMatch[1].slice(0, 3).toLowerCase()] || 1
        const dNum = Number(monthMatch[2])
        const yNum = monthMatch[3] ? Number(monthMatch[3]) : refYear
        dateIso = `${yNum}-${String(mNum).padStart(2, '0')}-${String(dNum).padStart(2, '0')}`
        remainder = cleaned.replace(monthMatch[0], '').trim()
      }
    }

    if (!dateIso) continue
    const title =
      remainder
        .replace(/^(Mon|Tue|Tues|Wed|Thu|Thur|Thurs|Fri|Sat|Sun)[a-z]*[.,:;\-\s]*/i, '')
        .replace(/^[\s\-–—:,|]+|[\s\-–—:,|]+$/g, '') || `${defaultSubtag} Event`

    const dedupeKey = `${dateIso}|${title.toLowerCase()}`
    if (!seen.has(dedupeKey)) {
      seen.add(dedupeKey)
      out.push({ dateIso, title, subtag: defaultSubtag })
    }
  }
  return out
}

export function PasteAnyScheduleImporterWebCard({
  onCreateFamilyItem,
}: {
  onCreateFamilyItem: (
    payload: Omit<FamilyItem, 'id' | 'completed' | 'created_at'>
  ) => Promise<void>
}) {
  const [lane, setLane] = useState<FamilyLane>('aubree')
  const [subtag, setSubtag] = useState('Softball')
  const [rawPaste, setRawPaste] = useState('')
  const [statusMsg, setStatusMsg] = useState('')

  const parsed = useMemo(() => parsePastedScheduleLines(rawPaste, subtag), [rawPaste, subtag])

  const presets: [FamilyLane, string, string][] = [
    ['aubree', 'Aubree · Softball', 'Softball'],
    ['aubree', 'Aubree · Marching Band', 'Marching Band'],
    ['chase', 'Chase · Baseball', 'Baseball'],
    ['chase', 'Chase · Football', 'Football'],
    ['football', 'BICYFL Scorekeeping', 'BICYFL Scorekeeping'],
    ['alyssa', 'Alyssa & Family', 'Shared Plan'],
  ]

  return (
    <CollapsibleCard
      title="Paste-Any-Schedule Importer (TeamSnap / Email / Band)"
      subtitle='Paste raw coaching emails, GroupMe lists, or band calendars (e.g., "5/14 vs Exeter 6:00 PM") to add the whole season in one click'
      badge={parsed.length > 0 ? `${parsed.length} Ready` : 'Bulk Add'}
      defaultOpen={false}
    >
      <div className="flex flex-wrap gap-1.5">
        {presets.map(([pLane, label, pSub]) => (
          <button
            key={label}
            type="button"
            onClick={() => {
              setLane(pLane)
              setSubtag(pSub)
            }}
            className={`px-3 py-1.5 rounded-full text-xs font-bold ${
              lane === pLane && subtag === pSub ? 'bg-forest-800 text-white' : 'surface-muted'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <textarea
        rows={4}
        value={rawPaste}
        onChange={(e) => setRawPaste(e.target.value)}
        placeholder={'5/12 vs Exeter Fastpitch 6:00 PM\nMay 16 @ Twin Valley Doubleheader 10:00 AM'}
        className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-2.5 text-xs"
      />

      {parsed.length > 0 && (
        <div className="space-y-2">
          <div className="space-y-1.5">
            {parsed.slice(0, 6).map((r) => (
              <div
                key={`${r.dateIso}-${r.title}`}
                className="rounded-xl surface-muted px-3 py-2 flex items-center justify-between text-xs"
              >
                <span className="font-bold">{r.title}</span>
                <span className="font-mono text-[11px] text-[var(--ink-secondary)]">
                  {r.dateIso} · {r.subtag}
                </span>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={async () => {
              for (const r of parsed) {
                await onCreateFamilyItem({
                  lane,
                  item_type: 'schedule',
                  title: r.title,
                  subtag: r.subtag,
                  due_date: r.dateIso,
                  notes: 'Imported via Paste-Schedule',
                })
              }
              setStatusMsg(`✓ Imported ${parsed.length} events!`)
              setRawPaste('')
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-forest-800 text-white text-xs font-extrabold"
          >
            <CalendarPlus className="w-3.5 h-3.5 text-gold-300" />
            Import All {parsed.length} Events
          </button>
        </div>
      )}
      {statusMsg && <div className="text-xs font-bold text-emerald-600">{statusMsg}</div>}
    </CollapsibleCard>
  )
}
