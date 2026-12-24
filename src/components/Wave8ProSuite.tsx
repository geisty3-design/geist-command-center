import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeftRight,
  Award,
  Car,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Edit3,
  Lock,
  Mail,
  MapPin,
  Plus,
  Stethoscope,
  Trash2,
} from 'lucide-react'
import type {
  Clinic,
  ClinicPlaybook,
  MbSession,
  MeritBadge,
  ScoutProgress,
  Shift,
  TimeEntry,
  Vehicle,
} from '../types'
import {
  DEFAULT_DEDUCTION_MILES,
  DEFAULT_RATE_PER_MILE,
  decimalHours,
  formatDisplayDate,
  formatTime12h,
  formatUsd,
  isClinicReimbursable,
  isTimeEntryActive,
  netWorkedSeconds,
  parseDateAndHhMmToEpochMs,
  parseLocalDate,
  splitRegularAndOvertimeHours,
  toIsoDate,
  todayIso,
} from '../utils/date'
import { BIRDSBORO_HOME, CLINIC_COORDS, milesBetween } from '../utils/fieldPowerPack'
import { summarizeReimbursementScope } from './Wave7FlagshipSuite'

// ============================================================================
// WAVE 8.1: MULTI-STOP "SPLIT / FLOAT DAY" 3-LEG TRIANGLE ROUTE CALCULATOR
// ============================================================================

const PA_ROAD_WINDING_FACTOR = 1.28
export const SPLIT_ELIGIBLE_TAG = '[SPLIT_ELIGIBLE]'

export function computeInterClinicRoadMiles(clinicA: Clinic, clinicB: Clinic): number {
  if (clinicA.id === clinicB.id) return 0
  const coordA = CLINIC_COORDS[clinicA.id] || BIRDSBORO_HOME
  const coordB = CLINIC_COORDS[clinicB.id] || BIRDSBORO_HOME
  const straight = milesBetween(coordA.lat, coordA.lon, coordB.lat, coordB.lon)
  return Number(Math.max(1.5, straight * PA_ROAD_WINDING_FACTOR).toFixed(1))
}

export function SplitFloatDayWebCard({
  clinics,
  settings,
  activeVehicleId,
  onCreateSplitShift,
}: {
  clinics: Clinic[]
  settings: Record<string, string>
  activeVehicleId: string
  onCreateSplitShift: (payload: {
    date: string
    clinic_id: string
    start_time: string
    end_time: string
    buffer_minutes: number
    vehicle_id: string
    round_trip_miles: number
    apply_mileage: boolean
    notes: string
  }) => Promise<void>
}) {
  const [expanded, setExpanded] = useState(false)
  const [stopAId, setStopAId] = useState('exeter')
  const [stopBId, setStopBId] = useState('macungie')
  const [customLeg2, setCustomLeg2] = useState('')
  const [shiftDate, setShiftDate] = useState(todayIso())
  const [startTime, setStartTime] = useState('08:00')
  const [endTime, setEndTime] = useState('16:30')
  const [applyOdoNow, setApplyOdoNow] = useState(false)
  const [extraNote, setExtraNote] = useState('')
  const [savedBanner, setSavedBanner] = useState('')

  const deductionMiles =
    settings.reimbDeductionMiles !== undefined
      ? Number(settings.reimbDeductionMiles)
      : DEFAULT_DEDUCTION_MILES
  const ratePerMile =
    settings.reimbRatePerMile !== undefined
      ? Number(settings.reimbRatePerMile)
      : DEFAULT_RATE_PER_MILE

  const clinicA = clinics.find((c) => c.id === stopAId) || clinics[0]
  const clinicB = clinics.find((c) => c.id === stopBId) || clinics[1] || clinics[0]

  const routeEval = useMemo(() => {
    if (!clinicA || !clinicB) return null
    const leg1 = Number(Math.max(0, clinicA.one_way_miles).toFixed(1))
    const autoLeg2 = computeInterClinicRoadMiles(clinicA, clinicB)
    const parsedCustom = customLeg2.trim() ? Number(customLeg2) : NaN
    const leg2 =
      !Number.isNaN(parsedCustom) && parsedCustom >= 0
        ? Number(parsedCustom.toFixed(1))
        : autoLeg2
    const leg3 = Number(Math.max(0, clinicB.one_way_miles).toFixed(1))
    const totalCarMiles = Number((leg1 + leg2 + leg3).toFixed(1))
    const isReimbursable =
      isClinicReimbursable(clinicA.id) || isClinicReimbursable(clinicB.id)
    const reimbursableMiles = isReimbursable
      ? Number(Math.max(0, totalCarMiles - deductionMiles).toFixed(1))
      : 0
    const payoutUsd = isReimbursable
      ? Number((reimbursableMiles * ratePerMile).toFixed(2))
      : 0
    const estTransferMin = leg2 <= 0 ? 0 : Math.max(5, Math.round(leg2 * 1.45 + 4))
    return {
      leg1,
      leg2,
      autoLeg2,
      leg3,
      totalCarMiles,
      isReimbursable,
      reimbursableMiles,
      payoutUsd,
      estTransferMin,
    }
  }, [clinicA, clinicB, customLeg2, deductionMiles, ratePerMile])

  if (!clinicA || !clinicB || !routeEval) return null

  const mapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
    'Birdsboro, PA 19508'
  )}&waypoints=${encodeURIComponent(
    clinicA.address || `Dermatology Partners ${clinicA.name}`
  )}%7C${encodeURIComponent(
    clinicB.address || `Dermatology Partners ${clinicB.name}`
  )}&destination=${encodeURIComponent('Birdsboro, PA 19508')}`

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-forest-800 text-gold-300 flex items-center justify-center">
            <Car className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-extrabold">Split / Float Day 3-Leg Route Calculator</h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              19508 → {clinicA.name} → {clinicB.name} → 19508 ({routeEval.totalCarMiles} mi)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-full bg-gold-500/20 text-forest-800 dark:text-gold-300 text-xs font-extrabold font-mono">
            {routeEval.isReimbursable ? formatUsd(routeEval.payoutUsd) : 'Local $0'}
          </span>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="px-3.5 py-1.5 rounded-full bg-[var(--surface-muted)] text-xs font-bold hover:bg-forest-800 hover:text-white transition-colors"
          >
            {expanded ? 'Collapse' : 'Plan Split Day'}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="space-y-4 pt-1">
          <p className="text-xs text-[var(--ink-secondary)]">
            Midday float between two clinics: calculates all 3 driven legs for your Kia Soul and applies a single daily -{deductionMiles} mi base deduction @ {formatUsd(ratePerMile)}/mi whenever either stop is outside the 5 local offices.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-11 gap-2 items-center">
            <div className="sm:col-span-5 space-y-1">
              <label className="text-[11px] font-bold text-[var(--ink-secondary)]">AM STOP 1</label>
              <select
                value={stopAId}
                onChange={(e) => {
                  setStopAId(e.target.value)
                  setCustomLeg2('')
                }}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs font-bold"
              >
                {clinics.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.one_way_miles} mi from 19508)
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-1 flex justify-center pt-4">
              <button
                type="button"
                onClick={() => {
                  setStopAId(stopBId)
                  setStopBId(stopAId)
                  setCustomLeg2('')
                }}
                className="p-2 rounded-full bg-[var(--surface-muted)] hover:bg-forest-800 hover:text-white transition-colors"
                title="Swap AM and PM stops"
              >
                <ArrowLeftRight className="w-4 h-4" />
              </button>
            </div>

            <div className="sm:col-span-5 space-y-1">
              <label className="text-[11px] font-bold text-[var(--ink-secondary)]">PM STOP 2</label>
              <select
                value={stopBId}
                onChange={(e) => {
                  setStopBId(e.target.value)
                  setCustomLeg2('')
                }}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs font-bold"
              >
                {clinics.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.one_way_miles} mi to 19508)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-2xl bg-forest-900 text-white p-4 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-bold text-gold-300">
              <span>3-LEG TRIANGLE TELEMETRY</span>
              <span>~{routeEval.estTransferMin}m midday transfer</span>
            </div>
            <div className="font-mono text-xs text-emerald-100">
              19508 → {clinicA.name} ({routeEval.leg1} mi) → {clinicB.name} ({routeEval.leg2} mi) → 19508 ({routeEval.leg3} mi)
            </div>
            <div className="flex items-center justify-between pt-1">
              <div>
                <div className="text-[10px] uppercase text-emerald-200">Kia Soul Driven</div>
                <div className="text-lg font-extrabold font-mono">{routeEval.totalCarMiles} mi</div>
              </div>
              <div className="text-right">
                <div className="text-[10px] uppercase text-gold-300">Split Reimbursement</div>
                <div className="text-lg font-extrabold font-mono text-gold-300">
                  {routeEval.isReimbursable
                    ? `${formatUsd(routeEval.payoutUsd)} (${routeEval.reimbursableMiles} mi)`
                    : '$0.00 (Both Local)'}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input
              type="date"
              value={shiftDate}
              onChange={(e) => setShiftDate(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
            />
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
            />
            <input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
            />
            <input
              type="number"
              step="0.1"
              placeholder={`Leg 2 mi (auto ${routeEval.autoLeg2})`}
              value={customLeg2}
              onChange={(e) => setCustomLeg2(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              placeholder="Optional float note (e.g. AM Mohs / PM Gen Derm)"
              value={extraNote}
              onChange={(e) => setExtraNote(e.target.value)}
              className="flex-1 min-w-[200px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
            />
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={applyOdoNow}
                onChange={(e) => setApplyOdoNow(e.target.checked)}
              />
              Apply {routeEval.totalCarMiles} mi to Kia odometer
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                const baseNote = `Split/Float: ${clinicA.name} → ${clinicB.name} (${routeEval.leg1} + ${routeEval.leg2} + ${routeEval.leg3} = ${routeEval.totalCarMiles} mi)`
                const tag =
                  routeEval.isReimbursable && !isClinicReimbursable(clinicA.id)
                    ? ` ${SPLIT_ELIGIBLE_TAG}`
                    : ''
                const fullNotes = extraNote.trim()
                  ? `${baseNote} · ${extraNote.trim()}${tag}`
                  : `${baseNote}${tag}`
                await onCreateSplitShift({
                  date: shiftDate,
                  clinic_id: clinicA.id,
                  start_time: startTime,
                  end_time: endTime,
                  buffer_minutes: 15,
                  vehicle_id: activeVehicleId,
                  round_trip_miles: routeEval.totalCarMiles,
                  apply_mileage: applyOdoNow,
                  notes: fullNotes,
                })
                setExtraNote('')
                setSavedBanner(
                  `Logged Split/Float shift (${clinicA.name} → ${clinicB.name}, ${routeEval.totalCarMiles} mi)!`
                )
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-extrabold"
            >
              <Plus className="w-4 h-4 text-gold-300" />
              Log Split / Float Shift ({routeEval.totalCarMiles} mi · {formatUsd(routeEval.payoutUsd)})
            </button>

            <a
              href={mapsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl border border-[var(--border-subtle)] text-xs font-bold hover:bg-[var(--surface-muted)]"
            >
              <MapPin className="w-4 h-4 text-forest-700 dark:text-gold-300" />
              Open 3-Stop Google Maps
            </a>
          </div>

          {savedBanner && (
            <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
              {savedBanner}
            </div>
          )}
        </div>
      )}
    </section>
  )
}

// ============================================================================
// WAVE 8.2: "FORGOT TO CLOCK OUT" 9.5-HOUR SMART GUARDRAIL & 1-TAP BACKDATE
// ============================================================================

export function ForgotClockOutGuardrailWebBanner({
  timeEntries,
  shifts,
  clinics,
  settings,
  onSaveSettings,
  onBackdateClockOut,
}: {
  timeEntries: TimeEntry[]
  shifts: Shift[]
  clinics: Clinic[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
  onBackdateClockOut: (
    entry: TimeEntry,
    endTime24: string,
    breakMinutes: number
  ) => Promise<void>
}) {
  const activeEntry = timeEntries.find((e) => isTimeEntryActive(e))
  const nowMs = Date.now()

  const alert = useMemo(() => {
    if (!activeEntry) return null
    if (settings.snoozedClockGuardrailEntryId === activeEntry.id) return null
    const inMs =
      activeEntry.clock_in_epoch_ms ||
      parseDateAndHhMmToEpochMs(activeEntry.date, activeEntry.clock_in_time || '08:00')
    const wallSec = Math.max(0, Math.floor((nowMs - inMs) / 1000))
    const netSec = netWorkedSeconds(activeEntry, nowMs)
    if (wallSec < 34_200 && netSec < 34_200) return null

    const matchingShift =
      shifts.find((s) => s.date === activeEntry.date && s.clinic_id === activeEntry.clinic_id) ||
      shifts.find((s) => s.date === activeEntry.date)

    return {
      entry: activeEntry,
      wallHrs: decimalHours(wallSec),
      suggestedEnd: matchingShift?.end_time || '16:30',
      suggestedBreak: activeEntry.break_minutes > 0 ? activeEntry.break_minutes : 30,
    }
  }, [activeEntry, nowMs, settings.snoozedClockGuardrailEntryId, shifts])

  const [endTimeDraft, setEndTimeDraft] = useState(alert?.suggestedEnd || '16:30')
  const [breakDraft, setBreakDraft] = useState(alert?.suggestedBreak ?? 30)

  if (!alert) return null

  const clinicName =
    alert.entry.clinic_id === 'admin'
      ? 'Admin / Training'
      : clinics.find((c) => c.id === alert.entry.clinic_id)?.name || alert.entry.clinic_id

  return (
    <section className="rounded-3xl bg-amber-950 text-amber-50 border border-amber-500/40 p-5 space-y-3">
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-gold-400 shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <h3 className="text-sm font-extrabold text-gold-300">
            9.5h+ Shift Guardrail · Forgot to Clock Out?
          </h3>
          <p className="text-xs text-amber-200">
            {clinicName} ({alert.entry.date}) has been running {alert.wallHrs.toFixed(1)} hrs since{' '}
            {formatTime12h(alert.entry.clock_in_time)}. Backdate your clock-out in 1 tap so an overnight timer doesn&apos;t skew your $21.96/hr pay audit.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="time"
          value={endTimeDraft}
          onChange={(e) => setEndTimeDraft(e.target.value)}
          className="rounded-xl bg-black/30 border border-amber-400/30 px-3 py-1.5 text-xs text-white font-bold"
        />
        {[0, 30].map((bm) => (
          <button
            key={bm}
            type="button"
            onClick={() => setBreakDraft(bm)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
              breakDraft === bm ? 'bg-gold-500 text-forest-950' : 'bg-white/10 text-white'
            }`}
          >
            {bm === 0 ? 'No Break' : '30m Lunch'}
          </button>
        ))}

        <button
          type="button"
          onClick={() => onBackdateClockOut(alert.entry, endTimeDraft, breakDraft)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gold-500 hover:bg-gold-400 text-forest-950 text-xs font-extrabold"
        >
          <CheckCircle2 className="w-4 h-4" />
          Backdate Out {formatTime12h(endTimeDraft)}
        </button>

        <button
          type="button"
          onClick={() => onSaveSettings({ snoozedClockGuardrailEntryId: alert.entry.id })}
          className="px-3.5 py-2 rounded-full border border-white/25 text-xs font-bold text-white hover:bg-white/10"
        >
          Keep Running
        </button>
      </div>
    </section>
  )
}

// ============================================================================
// WAVE 8.3: PAYSTUB & EXPENSE CHECK RECONCILER ("EXPECTED VS. DEPOSITED")
// ============================================================================

interface WebPaystubDeposit {
  wagesDepositedUsd: number
  mileageDepositedUsd: number
  wagesEntered: boolean
  mileageEntered: boolean
  note: string
}

export function PaystubReconcilerWebCard({
  timeEntries,
  shifts,
  settings,
  onSaveSettings,
}: {
  timeEntries: TimeEntry[]
  shifts: Shift[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const [expanded, setExpanded] = useState(false)
  const [periodIdx, setPeriodIdx] = useState(0)
  const rate = Number(settings.ccmaHourlyRateUsd || settings.hourlyPayRate || 21.96) || 21.96

  const periods = useMemo(() => {
    const anchor = parseLocalDate('2026-12-07')
    const now = parseLocalDate(todayIso())
    const diffDays = Math.floor((now.getTime() - anchor.getTime()) / 86_400_000)
    const pIdx = Math.floor(diffDays / 14)

    const buildWindow = (offsetPeriods: number, labelPrefix: string) => {
      const start = new Date(anchor.getTime())
      start.setDate(start.getDate() + (pIdx + offsetPeriods) * 14)
      const wk1End = new Date(start.getTime())
      wk1End.setDate(wk1End.getDate() + 6)
      const wk2Start = new Date(start.getTime())
      wk2Start.setDate(wk2Start.getDate() + 7)
      const end = new Date(start.getTime())
      end.setDate(end.getDate() + 13)

      const startIso = toIsoDate(start)
      const wk1EndIso = toIsoDate(wk1End)
      const wk2StartIso = toIsoDate(wk2Start)
      const endIso = toIsoDate(end)
      const nowMs = Date.now()

      const wk1Hrs = decimalHours(
        timeEntries
          .filter((e) => e.date >= startIso && e.date <= wk1EndIso)
          .reduce((s, e) => s + netWorkedSeconds(e, nowMs), 0)
      )
      const wk2Hrs = decimalHours(
        timeEntries
          .filter((e) => e.date >= wk2StartIso && e.date <= endIso)
          .reduce((s, e) => s + netWorkedSeconds(e, nowMs), 0)
      )
      const s1 = splitRegularAndOvertimeHours(wk1Hrs)
      const s2 = splitRegularAndOvertimeHours(wk2Hrs)
      const regHrs = Number((s1.regular + s2.regular).toFixed(2))
      const otHrs = Number((s1.overtime + s2.overtime).toFixed(2))

      let leaveHrs = 0
      try {
        const leaveArr = settings.paidLeaveEntriesJson ? JSON.parse(settings.paidLeaveEntriesJson) : []
        if (Array.isArray(leaveArr)) {
          for (const item of leaveArr) {
            const d = String(item?.dateIso || '')
            if (d >= startIso && d <= endIso && Number(item?.hours) > 0) {
              leaveHrs += Number(item.hours)
            }
          }
        }
      } catch {
        leaveHrs = 0
      }
      leaveHrs = Number(leaveHrs.toFixed(2))
      const grossWages = Number((regHrs * rate + otHrs * rate * 1.5 + leaveHrs * rate).toFixed(2))
      const reimb = summarizeReimbursementScope(
        shifts,
        settings,
        (d: string) => d >= startIso && d <= endIso
      )
      return {
        periodKey: `${startIso}_${endIso}`,
        label: `${labelPrefix} (${start.getMonth() + 1}/${start.getDate()}–${end.getMonth() + 1}/${end.getDate()})`,
        regHrs,
        otHrs,
        leaveHrs,
        grossWages,
        reimbMiles: reimb.totalReimbMiles,
        reimbUsd: reimb.totalPayoutUsd,
      }
    }
    return [buildWindow(0, 'Current Biweekly'), buildWindow(-1, 'Prior Biweekly')]
  }, [rate, settings, shifts, timeEntries])

  const depositsMap = useMemo<Record<string, WebPaystubDeposit>>(() => {
    if (!settings.paystubDepositsJson) return {}
    try {
      return JSON.parse(settings.paystubDepositsJson) || {}
    } catch {
      return {}
    }
  }, [settings.paystubDepositsJson])

  const active = periods[periodIdx] || periods[0]
  const dep = depositsMap[active.periodKey]

  const [wagesInput, setWagesInput] = useState('')
  const [mileageInput, setMileageInput] = useState('')
  const [noteInput, setNoteInput] = useState('')

  const selectPeriod = (idx: number) => {
    setPeriodIdx(idx)
    const p = periods[idx]
    const d = p ? depositsMap[p.periodKey] : undefined
    setWagesInput(d?.wagesEntered ? d.wagesDepositedUsd.toFixed(2) : '')
    setMileageInput(d?.mileageEntered ? d.mileageDepositedUsd.toFixed(2) : '')
    setNoteInput(d?.note || '')
  }

  const mileageVar = dep?.mileageEntered ? Number((dep.mileageDepositedUsd - active.reimbUsd).toFixed(2)) : 0
  const wageVar = dep?.wagesEntered ? Number((dep.wagesDepositedUsd - active.grossWages).toFixed(2)) : 0

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-forest-800 text-gold-300 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-extrabold">Paystub &amp; Mileage Check Reconciler</h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              Expected @ $21.96/hr &amp; $0.76/mi vs. actual bank deposit
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!expanded) selectPeriod(periodIdx)
            setExpanded((v) => !v)
          }}
          className="px-3.5 py-1.5 rounded-full bg-[var(--surface-muted)] text-xs font-bold hover:bg-forest-800 hover:text-white transition-colors"
        >
          {expanded ? 'Collapse' : 'Compare Deposit'}
        </button>
      </div>

      {expanded && (
        <div className="space-y-4">
          <div className="inline-flex p-1 rounded-xl bg-[var(--surface-muted)] text-xs">
            {periods.map((p, idx) => (
              <button
                key={p.periodKey}
                type="button"
                onClick={() => selectPeriod(idx)}
                className={`px-3 py-1.5 rounded-lg font-bold ${
                  periodIdx === idx ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-2xl surface-muted p-3.5">
              <div className="text-[11px] font-bold text-[var(--ink-secondary)]">EXPECTED GROSS WAGES</div>
              <div className="text-lg font-extrabold font-mono">{formatUsd(active.grossWages)}</div>
              <div className="text-xs text-[var(--ink-secondary)]">
                {active.regHrs}h reg{active.otHrs > 0 ? ` + ${active.otHrs}h OT` : ''}
              </div>
            </div>
            <div className="rounded-2xl surface-muted p-3.5">
              <div className="text-[11px] font-bold text-[var(--ink-secondary)]">EXPECTED MILEAGE CHECK</div>
              <div className="text-lg font-extrabold font-mono">{formatUsd(active.reimbUsd)}</div>
              <div className="text-xs text-[var(--ink-secondary)]">{active.reimbMiles} reimb mi</div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="number"
              step="0.01"
              placeholder="Paystub Gross (or Net) $"
              value={wagesInput}
              onChange={(e) => setWagesInput(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
            />
            <input
              type="number"
              step="0.01"
              placeholder="Mileage Check Deposited $"
              value={mileageInput}
              onChange={(e) => setMileageInput(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
            />
            <input
              type="text"
              placeholder="Note (e.g. Concur batch #)"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
            />
          </div>

          {dep && (dep.mileageEntered || dep.wagesEntered) && (
            <div
              className={`rounded-2xl p-3.5 text-xs space-y-1 ${
                dep.mileageEntered && mileageVar < -0.5
                  ? 'bg-red-500/15 text-red-700 dark:text-red-300 font-semibold'
                  : 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 font-semibold'
              }`}
            >
              {dep.mileageEntered && (
                <div>
                  {Math.abs(mileageVar) <= 0.5
                    ? `✓ Mileage deposit matches expected ${formatUsd(active.reimbUsd)}!`
                    : mileageVar < -0.5
                    ? `⚠ Mileage deposit is ${formatUsd(-mileageVar)} below expected — check for an unsubmitted travel clinic shift.`
                    : `Mileage deposit is +${formatUsd(mileageVar)} above this window.`}
                </div>
              )}
              {dep.wagesEntered && (
                <div>
                  {Math.abs(wageVar) <= 1.0
                    ? `✓ Paystub gross matches expected ${formatUsd(active.grossWages)}!`
                    : wageVar < -1.0
                    ? `Paystub entered is ${formatUsd(-wageVar)} below gross (normal if entering net after taxes/benefits).`
                    : `Paystub entered is +${formatUsd(wageVar)} above expected regular/OT hours.`}
                </div>
              )}
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                const wEntered = wagesInput.trim() !== ''
                const mEntered = mileageInput.trim() !== ''
                const next = { ...depositsMap }
                if (!wEntered && !mEntered && !noteInput.trim()) {
                  delete next[active.periodKey]
                } else {
                  next[active.periodKey] = {
                    wagesDepositedUsd: Math.max(0, Number(wagesInput) || 0),
                    mileageDepositedUsd: Math.max(0, Number(mileageInput) || 0),
                    wagesEntered: wEntered,
                    mileageEntered: mEntered,
                    note: noteInput.trim(),
                  }
                }
                await onSaveSettings({ paystubDepositsJson: JSON.stringify(next) })
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-forest-800 text-white text-xs font-extrabold"
            >
              <Check className="w-3.5 h-3.5 text-gold-300" />
              Save Deposit Audit
            </button>
            {dep && (
              <button
                type="button"
                onClick={async () => {
                  const next = { ...depositsMap }
                  delete next[active.periodKey]
                  setWagesInput('')
                  setMileageInput('')
                  setNoteInput('')
                  await onSaveSettings({ paystubDepositsJson: JSON.stringify(next) })
                }}
                className="px-3.5 py-2 rounded-2xl border border-[var(--border-subtle)] text-xs font-bold"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

// ============================================================================
// WAVE 8.4: TODAY VIEW "CLINIC PROVIDER & ROOMING QUICK-CARD"
// ============================================================================

export function TodayClinicProviderQuickWebCard({
  clinics,
  shifts,
  timeEntries,
  clinicPlaybooks,
  onSavePlaybook,
}: {
  clinics: Clinic[]
  shifts: Shift[]
  timeEntries: TimeEntry[]
  clinicPlaybooks: ClinicPlaybook[]
  onSavePlaybook: (
    clinicId: string,
    payload: Omit<ClinicPlaybook, 'clinic_id' | 'updated_at_ms'>
  ) => Promise<void>
}) {
  const focus = useMemo(() => {
    if (!clinics.length) return null
    const today = todayIso()
    const tmrDate = parseLocalDate(today)
    tmrDate.setDate(tmrDate.getDate() + 1)
    const tomorrow = toIsoDate(tmrDate)

    const activePunch = timeEntries.find((e) => isTimeEntryActive(e) && e.clinic_id !== 'admin')
    const todayShift = shifts.find((s) => s.date === today)
    const tomorrowShift = shifts.find((s) => s.date === tomorrow)

    let targetClinic: Clinic | undefined
    let targetShift: Shift | undefined
    let badge = ''

    if (activePunch) {
      targetClinic = clinics.find((c) => c.id === activePunch.clinic_id)
      targetShift = todayShift
      badge = '● ON SHIFT NOW'
    }
    if (!targetClinic && todayShift) {
      targetClinic = clinics.find((c) => c.id === todayShift.clinic_id)
      targetShift = todayShift
      badge = "TODAY'S CLINIC"
    }
    if (!targetClinic && tomorrowShift) {
      targetClinic = clinics.find((c) => c.id === tomorrowShift.clinic_id)
      targetShift = tomorrowShift
      badge = "TOMORROW'S PREP"
    }
    if (!targetClinic) return null

    const pb = clinicPlaybooks.find((p) => p.clinic_id === targetClinic!.id)
    return { clinic: targetClinic, shift: targetShift, pb, badge }
  }, [clinicPlaybooks, clinics, shifts, timeEntries])

  const [editing, setEditing] = useState(false)
  const [doorCodes, setDoorCodes] = useState('')
  const [wifiInfo, setWifiInfo] = useState('')
  const [providerPrefs, setProviderPrefs] = useState('')
  const [parkingNote, setParkingNote] = useState('')
  const [lunchSpot, setLunchSpot] = useState('')
  const [notes, setNotes] = useState('')

  if (!focus) return null

  const openEditor = () => {
    setDoorCodes(focus.pb?.door_codes || '')
    setWifiInfo(focus.pb?.wifi_info || '')
    setProviderPrefs(focus.pb?.provider_prefs || '')
    setParkingNote(focus.pb?.parking_note || '')
    setLunchSpot(focus.pb?.lunch_spot || '')
    setNotes(focus.pb?.notes || '')
    setEditing(true)
  }

  const hasContent = Boolean(
    focus.pb &&
      (focus.pb.door_codes ||
        focus.pb.wifi_info ||
        focus.pb.provider_prefs ||
        focus.pb.parking_note ||
        focus.pb.lunch_spot ||
        focus.pb.notes)
  )

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 sm:p-6 space-y-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-gold-500 text-forest-950 text-[11px] font-extrabold">
            <Stethoscope className="w-3.5 h-3.5" />
            {focus.badge}
          </span>
          <h3 className="text-base font-extrabold">
            {focus.clinic.name} · Provider &amp; Rooming Quick-Card
          </h3>
          <p className="text-xs text-[var(--ink-secondary)]">
            {focus.shift
              ? `${formatDisplayDate(focus.shift.date)} · ${formatTime12h(focus.shift.start_time)}–${formatTime12h(focus.shift.end_time)} · Leave ${formatTime12h(focus.shift.leave_by)}`
              : `${focus.clinic.one_way_miles} mi from 19508 · ~${focus.clinic.est_drive_minutes}m drive`}
          </p>
        </div>

        <button
          type="button"
          onClick={openEditor}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--surface-muted)] hover:bg-forest-800 hover:text-white text-xs font-bold transition-colors"
        >
          <Edit3 className="w-3.5 h-3.5" />
          {hasContent ? 'Edit Playbook' : '+ Add Site Playbook'}
        </button>
      </div>

      {!editing && !hasContent && (
        <div className="rounded-2xl surface-muted p-3.5 text-xs text-[var(--ink-secondary)]">
          No site playbook saved for <strong>{focus.clinic.name}</strong> yet — add Door/Alarm codes, Provider biopsy/Mohs tray &amp; glove preferences, Wi-Fi, and staff parking so they surface automatically on shift mornings.
        </div>
      )}

      {!editing && hasContent && focus.pb && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          {focus.pb.door_codes && (
            <div className="rounded-2xl surface-muted p-3">
              <div className="text-[10px] font-bold text-[var(--ink-secondary)]">DOOR / ALARM</div>
              <div className="font-mono font-extrabold mt-0.5">{focus.pb.door_codes}</div>
            </div>
          )}
          {focus.pb.wifi_info && (
            <div className="rounded-2xl surface-muted p-3">
              <div className="text-[10px] font-bold text-[var(--ink-secondary)]">CLINIC WI-FI</div>
              <div className="font-mono font-semibold mt-0.5">{focus.pb.wifi_info}</div>
            </div>
          )}
          {focus.pb.parking_note && (
            <div className="rounded-2xl surface-muted p-3">
              <div className="text-[10px] font-bold text-[var(--ink-secondary)]">PARKING</div>
              <div className="mt-0.5">{focus.pb.parking_note}</div>
            </div>
          )}
          {focus.pb.provider_prefs && (
            <div className="sm:col-span-3 rounded-2xl surface-muted p-3">
              <div className="text-[10px] font-bold text-[var(--ink-secondary)]">
                PROVIDER &amp; ROOMING PREFS (GLOVES / TRAYS / MOHS)
              </div>
              <div className="font-semibold mt-0.5">{focus.pb.provider_prefs}</div>
            </div>
          )}
        </div>
      )}

      {editing && (
        <div className="rounded-2xl surface-muted p-4 space-y-3 border border-[var(--border-subtle)]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              placeholder="Door / Alarm / Lockbox Codes"
              value={doorCodes}
              onChange={(e) => setDoorCodes(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
            <input
              type="text"
              placeholder="Clinic Wi-Fi / Printer"
              value={wifiInfo}
              onChange={(e) => setWifiInfo(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
          </div>
          <input
            type="text"
            placeholder="Provider Preferences (Glove sizes, Biopsy/Mohs tray, Lidocaine, Suture)"
            value={providerPrefs}
            onChange={(e) => setProviderPrefs(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              placeholder="Staff Parking"
              value={parkingNote}
              onChange={(e) => setParkingNote(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
            <input
              type="text"
              placeholder="Nearby Lunch / Coffee"
              value={lunchSpot}
              onChange={(e) => setLunchSpot(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
          </div>
          <input
            type="text"
            placeholder="Extra Rooming / Autoclave / Supply Notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                await onSavePlaybook(focus.clinic.id, {
                  door_codes: doorCodes.trim(),
                  parking_note: parkingNote.trim(),
                  provider_prefs: providerPrefs.trim(),
                  wifi_info: wifiInfo.trim(),
                  lunch_spot: lunchSpot.trim(),
                  notes: notes.trim(),
                })
                setEditing(false)
              }}
              className="px-4 py-2 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
            >
              Save Playbook
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-3 py-2 rounded-xl text-xs font-semibold text-[var(--ink-secondary)]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

// ============================================================================
// WAVE 8.5: "PARTIAL BLUE CARDS WAITING ON SCOUTS" FOLLOW-UP QUEUE (YPT READY)
// ============================================================================

interface WebYptContact {
  parentName?: string
  parentEmail?: string
  parentPhone?: string
  leaderEmail?: string
}

export function PartialBlueCardFollowUpWebCard({
  meritBadges,
  scoutProgress,
  mbSessions,
  settings,
  onSaveSettings,
  onTouchScoutToday,
}: {
  meritBadges: MeritBadge[]
  scoutProgress: ScoutProgress[]
  mbSessions: MbSession[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
  onTouchScoutToday: (scout: ScoutProgress) => Promise<void>
}) {
  const [filterMode, setFilterMode] = useState<'all' | 'aging'>('all')
  const [editingYptId, setEditingYptId] = useState<string | null>(null)
  const [pName, setPName] = useState('')
  const [pEmail, setPEmail] = useState('')
  const [lEmail, setLEmail] = useState('')

  const yptMap = useMemo<Record<string, WebYptContact>>(() => {
    if (!settings.yptTwoDeepJson) return {}
    try {
      return JSON.parse(settings.yptTwoDeepJson) || {}
    } catch {
      return {}
    }
  }, [settings.yptTwoDeepJson])

  const signoffsMap = useMemo<Record<string, Record<string, string>>>(() => {
    if (!settings.mbReqSignoffsJson) return {}
    try {
      return JSON.parse(settings.mbReqSignoffsJson) || {}
    } catch {
      return {}
    }
  }, [settings.mbReqSignoffsJson])

  const queue = useMemo(() => {
    const today = todayIso()
    const nowMs = parseLocalDate(today).getTime()
    return scoutProgress
      .filter((sp) => sp.status !== 'Completed')
      .map((sp) => {
        const badge = meritBadges.find((b) => b.id === sp.badge_id)
        if (!badge) return null
        const touchIso = (sp.updated_at || today).slice(0, 10)
        const daysSince = Math.max(
          0,
          Math.floor((nowMs - parseLocalDate(touchIso).getTime()) / 86_400_000)
        )
        const dated = signoffsMap[sp.id] || {}
        const doneCount = Object.keys(dated).length || sp.prereqs_done.length
        const totalCount = Math.max(badge.prerequisites.length, doneCount, 5)
        const contact = yptMap[sp.id] || {}
        const isYptReady = Boolean(
          (contact.parentEmail && contact.parentEmail.includes('@')) ||
            (contact.leaderEmail && contact.leaderEmail.includes('@'))
        )
        const nextSess = mbSessions
          .filter(
            (m) =>
              m.date >= today &&
              m.badge_id === sp.badge_id &&
              m.scout_name.toLowerCase() === sp.scout_name.toLowerCase()
          )
          .sort((a, b) => a.date.localeCompare(b.date))[0]

        return {
          sp,
          badge,
          daysSince,
          doneCount,
          totalCount,
          contact,
          isYptReady,
          isAging: daysSince >= 21,
          nextSessionIso: nextSess?.date,
        }
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .sort((a, b) => b.daysSince - a.daysSince)
  }, [mbSessions, meritBadges, scoutProgress, signoffsMap, yptMap])

  const agingCount = queue.filter((q) => q.isAging).length
  const visible = filterMode === 'aging' ? queue.filter((q) => q.isAging) : queue

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-forest-800 text-gold-300 flex items-center justify-center">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-extrabold">Partial Blue Cards Follow-Up Queue</h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              {queue.length === 0
                ? 'Active Merit Badge partials appear here with YPT Two-Deep check-ins'
                : `${queue.length} open partials · ${agingCount > 0 ? `${agingCount} waiting 21+ days` : 'all checked in recently'}`}
            </p>
          </div>
        </div>
        <span className="px-3 py-1 rounded-full bg-forest-800/10 dark:bg-gold-500/20 text-xs font-extrabold">
          {queue.length} open
        </span>
      </div>

      {queue.length === 0 ? (
        <div className="rounded-2xl surface-muted p-3.5 text-xs text-[var(--ink-secondary)]">
          No open partial Blue Cards right now — when you track a Scout under any of your 18 Merit Badges above, their remaining requirements and 1-tap YPT Two-Deep check-ins queue up automatically here.
        </div>
      ) : (
        <>
          <div className="inline-flex p-1 rounded-xl bg-[var(--surface-muted)] text-xs">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`px-3 py-1 rounded-lg font-bold ${
                filterMode === 'all' ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
              }`}
            >
              All Open ({queue.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('aging')}
              className={`px-3 py-1 rounded-lg font-bold ${
                filterMode === 'aging' ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
              }`}
            >
              21+ Days Waiting ({agingCount})
            </button>
          </div>

          <div className="space-y-2.5">
            {visible.map((item) => {
              const ccEmails = [item.contact.parentEmail, item.contact.leaderEmail]
                .filter((e): e is string => Boolean(e && e.includes('@')))
                .join(',')
              const subject = `[Scouting America YPT Two-Deep] ${item.badge.name} Merit Badge — ${item.sp.scout_name}`
              const body = `Hi ${item.sp.scout_name} and ${item.contact.parentName || 'Parent/Leader'},\n\nQuick check-in on your ${item.badge.name} Merit Badge (${item.sp.status}, ${item.doneCount}/${item.totalCount} items verified). Open counseling days are Monday, Tuesday, and Saturday.\n\nYours in Scouting,\nChad Geist · Frontier District Merit Badge Counselor\n(YPT Two-Deep Leadership Copy: Parent/Leader included per Scouting America Youth Protection policy.)`

              return (
                <div
                  key={item.sp.id}
                  className="rounded-2xl surface-muted p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold">
                        {item.sp.scout_name} ({item.sp.troop || 'Frontier'})
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[var(--surface-card)] text-[10px] font-bold">
                        {item.badge.name}
                      </span>
                    </div>
                    <div className="text-xs text-[var(--ink-secondary)]">
                      {item.sp.status} · {item.doneCount}/{item.totalCount} items ·{' '}
                      <span className={item.isAging ? 'text-red-600 dark:text-red-400 font-bold' : ''}>
                        {item.daysSince === 0 ? 'Checked in today' : `${item.daysSince}d since last touch`}
                      </span>
                      {item.nextSessionIso ? ` · Next session ${item.nextSessionIso}` : ''}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {item.isYptReady ? (
                      <a
                        href={`mailto:${ccEmails}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}
                        onClick={() => onTouchScoutToday(item.sp)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-forest-800 text-white text-xs font-bold"
                      >
                        <Mail className="w-3.5 h-3.5 text-gold-300" />
                        YPT Check-In
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingYptId(item.sp.id)
                          setPName(item.contact.parentName || '')
                          setPEmail(item.contact.parentEmail || '')
                          setLEmail(item.contact.leaderEmail || '')
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-600 text-white text-xs font-bold"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        Set Adult CC (YPT)
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onTouchScoutToday(item.sp)}
                      className="px-3 py-1.5 rounded-full border border-[var(--border-subtle)] text-xs font-bold hover:bg-[var(--surface-card)]"
                    >
                      Touched Today
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}

      {editingYptId && (
        <div className="rounded-2xl surface-muted p-4 space-y-2.5 border border-[var(--border-subtle)]">
          <div className="text-xs font-extrabold">
            Scouting America YPT Two-Deep Adult Contact (Required before digital Scout check-in)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              placeholder="Parent / Guardian Name"
              value={pName}
              onChange={(e) => setPName(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
            />
            <input
              type="email"
              placeholder="Parent Email (CC)"
              value={pEmail}
              onChange={(e) => setPEmail(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
            />
            <input
              type="email"
              placeholder="Unit Leader Email (CC)"
              value={lEmail}
              onChange={(e) => setLEmail(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                const next = {
                  ...yptMap,
                  [editingYptId]: {
                    parentName: pName.trim(),
                    parentEmail: pEmail.trim(),
                    leaderEmail: lEmail.trim(),
                  },
                }
                await onSaveSettings({ yptTwoDeepJson: JSON.stringify(next) })
                setEditingYptId(null)
              }}
              className="px-3.5 py-1.5 rounded-xl bg-forest-800 text-white text-xs font-bold"
            >
              Save YPT Contact
            </button>
            <button
              type="button"
              onClick={() => setEditingYptId(null)}
              className="px-3 py-1.5 text-xs text-[var(--ink-secondary)]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

// ============================================================================
// WAVE 8.6: SCOUTING AMERICA VOLUNTEER TAX-DEDUCTION MILEAGE LEDGER ($0.14/MI)
// ============================================================================

export interface ScoutingTaxTripWeb {
  id: string
  dateIso: string
  purpose: string
  category: string
  destination: string
  roundTripMiles: number
  vehicleId: string
  odometerApplied: boolean
  notes?: string
}

const SCOUTING_TAX_PRESETS = [
  { label: 'Frontier District Roundtable', category: 'Roundtable', destination: 'Frontier District Roundtable', miles: 18.0 },
  { label: 'Unit Commissioner Visit', category: 'Commissioner', destination: 'Frontier District Unit Visit', miles: 14.0 },
  { label: 'Hawk Mtn Council Service Center', category: 'Council', destination: '5027 Pottsville Pike, Reading, PA', miles: 26.0 },
  { label: 'Hawk Mountain Scout Reservation', category: 'Campout', destination: '402 Blue Mountain Rd, Schuylkill Haven, PA', miles: 74.0 },
  { label: 'In-Person Merit Badge Session', category: 'Merit Badge', destination: 'Frontier District Counseling', miles: 12.0 },
]

export function ScoutingVolunteerTaxMileageWebCard({
  settings,
  vehicles,
  activeVehicleId,
  onSaveSettings,
  onAdjustVehicleOdometer,
}: {
  settings: Record<string, string>
  vehicles: Vehicle[]
  activeVehicleId: string
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
  onAdjustVehicleOdometer?: (vehicleId: string, deltaMiles: number) => Promise<void>
}) {
  const [expanded, setExpanded] = useState(false)
  const [dateIso, setDateIso] = useState(todayIso())
  const [purpose, setPurpose] = useState('')
  const [category, setCategory] = useState('Roundtable')
  const [destination, setDestination] = useState('')
  const [milesText, setMilesText] = useState('')
  const [applyOdo, setApplyOdo] = useState(true)
  const [copiedCsv, setCopiedCsv] = useState(false)

  const irsRate = Number(settings.scoutingTaxRatePerMile || 0.14) || 0.14
  const currentYear = new Date().getFullYear()

  const trips = useMemo<ScoutingTaxTripWeb[]>(() => {
    if (!settings.scoutingTaxTripsJson) return []
    try {
      const arr = JSON.parse(settings.scoutingTaxTripsJson)
      return Array.isArray(arr)
        ? arr.sort((a, b) => String(b.dateIso).localeCompare(String(a.dateIso)))
        : []
    } catch {
      return []
    }
  }, [settings.scoutingTaxTripsJson])

  const ytdTrips = trips.filter((t) => String(t.dateIso).startsWith(`${currentYear}-`))
  const ytdMiles = Number(ytdTrips.reduce((s, t) => s + (Number(t.roundTripMiles) || 0), 0).toFixed(1))
  const ytdDeductionUsd = Number((ytdMiles * irsRate).toFixed(2))
  const activeVeh = vehicles.find((v) => v.id === activeVehicleId) || vehicles[0]

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-forest-800 text-gold-300 flex items-center justify-center">
            <Car className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-extrabold">
              Scouting Volunteer Tax Mileage ($0.14/mi IRS Log)
            </h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              {currentYear} YTD: {ytdMiles} volunteer mi · {formatUsd(ytdDeductionUsd)} charitable deduction (separate from $0.76/mi work ledger)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-full bg-gold-500/20 text-forest-800 dark:text-gold-300 text-xs font-extrabold font-mono">
            {formatUsd(ytdDeductionUsd)}
          </span>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="px-3.5 py-1.5 rounded-full bg-[var(--surface-muted)] text-xs font-bold hover:bg-forest-800 hover:text-white transition-colors"
          >
            {expanded ? 'Collapse' : '+ Log Volunteer Miles'}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {SCOUTING_TAX_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setPurpose(p.label)
                  setCategory(p.category)
                  setDestination(p.destination)
                  setMilesText(String(p.miles))
                }}
                className="px-3 py-1 rounded-full bg-[var(--surface-muted)] hover:bg-forest-800 hover:text-white text-xs font-bold transition-colors"
              >
                + {p.label} ({p.miles} mi)
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input
              type="date"
              value={dateIso}
              onChange={(e) => setDateIso(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
            />
            <input
              type="text"
              placeholder="Volunteer Purpose"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
            />
            <input
              type="text"
              placeholder="Destination"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
            />
            <input
              type="number"
              step="0.1"
              placeholder="Round-Trip Miles"
              value={milesText}
              onChange={(e) => setMilesText(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={applyOdo}
                onChange={(e) => setApplyOdo(e.target.checked)}
              />
              Also add driven miles to {activeVeh?.name || 'Kia Soul'} odometer
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  const mi = Number(milesText)
                  if (!purpose.trim() || Number.isNaN(mi) || mi <= 0) return
                  const created: ScoutingTaxTripWeb = {
                    id: `st-${Date.now()}`,
                    dateIso: dateIso || todayIso(),
                    purpose: purpose.trim(),
                    category,
                    destination: destination.trim(),
                    roundTripMiles: Number(mi.toFixed(1)),
                    vehicleId: activeVehicleId,
                    odometerApplied: applyOdo,
                  }
                  await onSaveSettings({
                    scoutingTaxTripsJson: JSON.stringify([created, ...trips]),
                  })
                  if (applyOdo && onAdjustVehicleOdometer) {
                    await onAdjustVehicleOdometer(activeVehicleId, Math.round(created.roundTripMiles))
                  }
                  setPurpose('')
                  setDestination('')
                  setMilesText('')
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-forest-800 text-white text-xs font-extrabold"
              >
                <Plus className="w-3.5 h-3.5 text-gold-300" />
                Log Volunteer Trip
              </button>

              {ytdTrips.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const header =
                      'Date,Organization,Category,Volunteer Purpose,Origin,Destination,Round-Trip Miles,IRS Rate,Deduction USD'
                    const rows = ytdTrips.map((t) =>
                      [
                        t.dateIso,
                        '"Scouting America — Hawk Mountain Council #528"',
                        `"${t.category}"`,
                        `"${t.purpose.replace(/"/g, '""')}"`,
                        '"Birdsboro, PA 19508"',
                        `"${(t.destination || '').replace(/"/g, '""')}"`,
                        t.roundTripMiles.toFixed(1),
                        irsRate.toFixed(2),
                        (t.roundTripMiles * irsRate).toFixed(2),
                      ].join(',')
                    )
                    navigator.clipboard?.writeText([header, ...rows].join('\n'))
                    setCopiedCsv(true)
                    setTimeout(() => setCopiedCsv(false), 2500)
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border border-[var(--border-subtle)] text-xs font-bold"
                >
                  <ClipboardCopy className="w-3.5 h-3.5" />
                  {copiedCsv ? 'Copied CSV!' : 'Copy Tax CSV'}
                </button>
              )}
            </div>
          </div>

          {trips.length > 0 && (
            <div className="space-y-2 pt-1">
              {trips.slice(0, 10).map((t) => (
                <div
                  key={t.id}
                  className="rounded-2xl surface-muted px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-bold">
                      {t.purpose} <span className="text-[var(--ink-secondary)]">({t.category})</span>
                    </div>
                    <div className="text-[var(--ink-secondary)] font-mono">
                      {t.dateIso} · {t.roundTripMiles} mi · {formatUsd(t.roundTripMiles * irsRate)}
                      {t.odometerApplied ? ' · Kia Odo ✓' : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const next = trips.filter((x) => x.id !== t.id)
                      await onSaveSettings({ scoutingTaxTripsJson: JSON.stringify(next) })
                      if (t.odometerApplied && onAdjustVehicleOdometer) {
                        await onAdjustVehicleOdometer(t.vehicleId, -Math.round(t.roundTripMiles))
                      }
                    }}
                    className="p-1.5 rounded-lg text-[var(--ink-secondary)] hover:text-red-600"
                    title="Remove volunteer trip"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
