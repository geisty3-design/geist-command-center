import { useMemo } from 'react'
import { RotateCcw, X } from 'lucide-react'
import type { Clinic, JournalEntry, Shift, TimeEntry, Vehicle } from '../types'
import {
  computeReimbursableMiles,
  decimalHours,
  isClinicReimbursable,
  netWorkedSeconds,
  parseLocalDate,
  toIsoDate,
  todayIso,
} from '../utils/date'

interface RadialSvgGaugeProps {
  fraction: number
  centerPrimary: string
  centerSecondary: string
  strokeColorClass?: string
  size?: number
}

export function RadialSvgGauge({
  fraction,
  centerPrimary,
  centerSecondary,
  strokeColorClass = 'text-emerald-600 dark:text-emerald-400',
  size = 96,
}: RadialSvgGaugeProps) {
  const clamped = Math.max(0, Math.min(1, fraction))
  const strokeWidth = 9
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const arcSpan = circumference * 0.78 // ~280 deg open arc
  const dashOffset = arcSpan * (1 - clamped)

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="overflow-visible -rotate-[230deg]">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={`${arcSpan} ${circumference}`}
          className="text-[var(--border-subtle)]/70"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={`${arcSpan} ${circumference}`}
          strokeDashoffset={dashOffset}
          className={`${strokeColorClass} transition-all duration-500`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
        <span className="text-base font-bold tabular-nums leading-none text-[var(--ink-primary)]">
          {centerPrimary}
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)] mt-1">
          {centerSecondary}
        </span>
      </div>
    </div>
  )
}

/**
 * 14-Day Pay-Period Hours Sparkline + 40h Weekly Target Gauge
 */
export function FourteenDayHoursChart({
  entries,
  thisWeekHours,
  nowMs,
}: {
  entries: TimeEntry[]
  thisWeekHours: number
  nowMs: number
}) {
  const today = todayIso()
  const dayBars = useMemo(() => {
    const base = parseLocalDate(today)
    const list: { iso: string; shortDay: string; hours: number }[] = []
    for (let offset = 13; offset >= 0; offset--) {
      const d = new Date(base)
      d.setDate(base.getDate() - offset)
      const iso = toIsoDate(d)
      const secs = entries
        .filter((e) => e.date === iso)
        .reduce((acc, e) => acc + netWorkedSeconds(e, nowMs), 0)
      const shortDay = d.toLocaleDateString('en-US', { weekday: 'narrow' })
      list.push({ iso, shortDay, hours: decimalHours(secs) })
    }
    return list
  }, [entries, today, nowMs])

  const maxBar = Math.max(8, ...dayBars.map((b) => b.hours))
  const fourteenDayTotal = dayBars.reduce((acc, b) => acc + b.hours, 0)
  const overtimeHrs = Math.max(0, thisWeekHours - 40)

  return (
    <section className="surface-card rounded-3xl p-5 sm:p-6 flex flex-col md:flex-row items-start md:items-center gap-6">
      <RadialSvgGauge
        fraction={thisWeekHours / 40}
        centerPrimary={`${thisWeekHours.toFixed(1)}h`}
        centerSecondary="of 40h wk"
        strokeColorClass={
          overtimeHrs > 0
            ? 'text-gold-500 dark:text-gold-400'
            : 'text-forest-700 dark:text-emerald-400'
        }
        size={100}
      />

      <div className="flex-1 w-full min-w-0 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
              14-Day Pay-Period Rhythm
            </h3>
            <p className="text-xs text-[var(--ink-secondary)] tabular-nums">
              {fourteenDayTotal.toFixed(2)} hrs logged across last 14 days
            </p>
          </div>
          {overtimeHrs > 0 && (
            <span className="px-2.5 py-0.5 rounded-full bg-gold-100 text-gold-700 dark:bg-gold-500/20 dark:text-gold-300 text-xs font-bold tabular-nums">
              +{overtimeHrs.toFixed(2)}h OT
            </span>
          )}
        </div>

        <div className="h-16 flex items-end gap-1.5 pt-2">
          {dayBars.map((bar) => {
            const pct = bar.hours > 0 ? Math.max(12, Math.round((bar.hours / maxBar) * 100)) : 8
            const isToday = bar.iso === today
            const barClass =
              bar.hours <= 0.01
                ? 'bg-[var(--surface-muted)]'
                : bar.hours > 8.5
                  ? 'bg-gold-500'
                  : isToday
                    ? 'bg-emerald-600 dark:bg-emerald-400'
                    : 'bg-forest-700/80 dark:bg-emerald-500/75'
            return (
              <div
                key={bar.iso}
                title={`${bar.iso}: ${bar.hours.toFixed(2)} hrs`}
                className="flex-1 flex flex-col items-center gap-1 min-w-0"
              >
                <div className="w-full h-11 flex items-end">
                  <div
                    className={`w-full rounded-t-md transition-all duration-300 ${barClass}`}
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span
                  className={`text-[10px] tabular-nums leading-none ${
                    isToday
                      ? 'font-bold text-forest-800 dark:text-gold-300'
                      : 'text-[var(--ink-secondary)]'
                  }`}
                >
                  {bar.shortDay}
                </span>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/**
 * Kia Soul Dual Health Arc Gauges + Reimbursable vs. Local 5-Office Miles Split Bar
 */
export function VehicleHealthGaugesCard({
  vehicle,
  shifts,
  deductionMiles,
}: {
  vehicle: Vehicle
  shifts: Shift[]
  clinics?: Clinic[]
  deductionMiles: number
}) {
  const oilDriven = Math.max(0, vehicle.odometer - vehicle.last_oil_odometer)
  const oilRemaining = Math.max(0, vehicle.oil_interval_miles - oilDriven)
  const oilLifePct =
    vehicle.oil_interval_miles > 0
      ? Math.max(0, Math.min(1, oilRemaining / vehicle.oil_interval_miles))
      : 1

  const tireDriven = Math.max(0, vehicle.odometer - vehicle.last_tire_odometer)
  const tireRemaining = Math.max(0, vehicle.tire_interval_miles - tireDriven)
  const tireLifePct =
    vehicle.tire_interval_miles > 0
      ? Math.max(0, Math.min(1, tireRemaining / vehicle.tire_interval_miles))
      : 1

  const { reimbMilesTotal, localMilesTotal } = useMemo(() => {
    let reimb = 0
    let local = 0
    shifts.forEach((s) => {
      if (isClinicReimbursable(s.clinic_id)) {
        reimb += computeReimbursableMiles(s.round_trip_miles, deductionMiles, s.clinic_id)
      } else {
        local += s.round_trip_miles
      }
    })
    return { reimbMilesTotal: reimb, localMilesTotal: local }
  }, [shifts, deductionMiles])

  const combinedSplit = Math.max(1, reimbMilesTotal + localMilesTotal)
  const reimbWidthPct = Math.round((reimbMilesTotal / combinedSplit) * 100)

  return (
    <div className="rounded-2xl surface-muted p-4 space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-3 flex items-center gap-3">
          <RadialSvgGauge
            fraction={oilLifePct}
            centerPrimary={`${Math.round(oilLifePct * 100)}%`}
            centerSecondary="Oil Life"
            strokeColorClass={
              oilLifePct < 0.15
                ? 'text-red-600 dark:text-red-400'
                : oilLifePct < 0.3
                  ? 'text-gold-500'
                  : 'text-forest-700 dark:text-emerald-400'
            }
            size={74}
          />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[var(--ink-primary)]">Oil Interval</p>
            <p className="text-xs font-bold tabular-nums text-[var(--ink-secondary)] mt-0.5">
              {oilRemaining.toLocaleString()} mi left
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-3 flex items-center gap-3">
          <RadialSvgGauge
            fraction={tireLifePct}
            centerPrimary={`${Math.round(tireLifePct * 100)}%`}
            centerSecondary="Tires"
            strokeColorClass={
              tireLifePct < 0.15
                ? 'text-red-600 dark:text-red-400'
                : tireLifePct < 0.3
                  ? 'text-gold-500'
                  : 'text-forest-700 dark:text-emerald-400'
            }
            size={74}
          />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[var(--ink-primary)]">Rotation</p>
            <p className="text-xs font-bold tabular-nums text-[var(--ink-secondary)] mt-0.5">
              {tireRemaining.toLocaleString()} mi left
            </p>
          </div>
        </div>
      </div>

      {/* Reimbursable vs Local 5-Office Split Bar */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-medium tabular-nums">
          <span className="text-forest-700 dark:text-emerald-400 font-semibold">
            Reimbursable: {Math.round(reimbMilesTotal).toLocaleString()} mi
          </span>
          <span className="text-[var(--ink-secondary)]">
            Local 5-Office ($0 Reimb): {Math.round(localMilesTotal).toLocaleString()} mi
          </span>
        </div>
        <div className="h-2.5 rounded-full bg-[var(--surface-card)] border border-[var(--border-subtle)] overflow-hidden flex">
          <div
            className="h-full bg-forest-700 dark:bg-emerald-500 transition-all duration-500"
            style={{ width: `${reimbWidthPct}%` }}
          />
        </div>
      </div>
    </div>
  )
}

/**
 * 30-Day Anchor Reflection Consistency Heatmap
 */
export function ThirtyDayAnchorHeatmap({
  entries,
  selectedDate,
  onSelectDate,
}: {
  entries: JournalEntry[]
  selectedDate: string
  onSelectDate: (iso: string) => void
}) {
  const today = todayIso()
  const cells = useMemo(() => {
    const byDate = new Map<string, Set<string>>()
    entries.forEach((e) => {
      if (!byDate.has(e.entry_date)) byDate.set(e.entry_date, new Set())
      byDate.get(e.entry_date)!.add(e.mode)
    })

    const base = parseLocalDate(today)
    const list: { iso: string; dayNum: number; hasAm: boolean; hasPm: boolean }[] = []
    for (let offset = 29; offset >= 0; offset--) {
      const d = new Date(base)
      d.setDate(base.getDate() - offset)
      const iso = toIsoDate(d)
      const modes = byDate.get(iso)
      list.push({
        iso,
        dayNum: d.getDate(),
        hasAm: Boolean(modes?.has('morning')),
        hasPm: Boolean(modes?.has('evening')),
      })
    }
    return list
  }, [entries, today])

  const activeDays = cells.filter((c) => c.hasAm || c.hasPm).length

  return (
    <section className="surface-card rounded-2xl p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
            30-Day Reflection Rhythm
          </h3>
          <p className="text-xs text-[var(--ink-secondary)] tabular-nums">
            {activeDays} of last 30 days anchored · click any square to jump to that date
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-[var(--ink-secondary)]">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500/45 inline-block" /> AM or PM
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-xs bg-forest-800 dark:bg-gold-400 inline-block" /> Full AM+PM
          </span>
        </div>
      </div>

      <div className="grid grid-cols-10 sm:grid-cols-15 gap-1.5">
        {cells.map((cell) => {
          const isSelected = cell.iso === selectedDate
          const both = cell.hasAm && cell.hasPm
          const either = cell.hasAm || cell.hasPm
          const bgClass = both
            ? 'bg-forest-800 text-gold-300 dark:bg-gold-400 dark:text-forest-950 font-bold'
            : either
              ? 'bg-emerald-500/30 text-forest-900 dark:text-emerald-200 font-semibold'
              : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)] hover:bg-[var(--border-subtle)]/60'
          return (
            <button
              key={cell.iso}
              type="button"
              onClick={() => onSelectDate(cell.iso)}
              title={`${cell.iso}${both ? ' (Morning + Evening)' : cell.hasAm ? ' (Morning)' : cell.hasPm ? ' (Evening)' : ''}`}
              className={`h-8 rounded-lg text-[11px] tabular-nums flex items-center justify-center transition-all ${bgClass} ${
                isSelected ? 'ring-2 ring-gold-500 ring-offset-1 ring-offset-[var(--surface-card)]' : ''
              }`}
            >
              {cell.dayNum}
            </button>
          )
        })}
      </div>
    </section>
  )
}

/**
 * Floating Reversible Undo Toast Banner
 */
export function FloatingUndoToast({
  message,
  onUndo,
  onDismiss,
}: {
  message: string
  onUndo: () => void
  onDismiss: () => void
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-md w-[calc(100%-2rem)] rounded-full bg-forest-950 text-white px-5 py-3 shadow-xl border border-white/15 flex items-center justify-between gap-3"
    >
      <span className="text-xs sm:text-sm font-medium truncate">{message}</span>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onUndo}
          className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-gold-500 hover:bg-gold-400 text-forest-950 text-xs font-bold transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Undo
        </button>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss Undo notification"
          className="p-1 rounded-full text-white/70 hover:text-white hover:bg-white/10 transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  )
}
