import React, { useMemo, useState } from 'react'
import {
  Bell,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  DollarSign,
  Navigation,
  Plus,
  RefreshCw,
  Route,
  ShieldAlert,
  Stethoscope,
  Trash2,
  Users,
  Volume2,
} from 'lucide-react'
import type { Clinic, Shift } from '../types'
import { isExplicitOutsideScoutingDistrict } from '../utils/calendarPurview'
import {
  DEFAULT_DEDUCTION_MILES,
  DEFAULT_HOURLY_RATE_USD,
  DEFAULT_RATE_PER_MILE,
  computeReimbursementDollars,
  isClinicReimbursable,
  mondayOfWeekIso,
  parseLocalDate,
  toIsoDate,
  todayIso,
} from '../utils/date'
import { INTER_OFFICE_TRANSFER_LOG_KEY } from './Version63FlagshipSuite'

// ============================================================================
// GEIST COMMAND CENTER — SEASON 2 WAVE 2 (v6.4.0) WEB & IPHONE 15 PLUS SUITE
// 1:1 Google Drive JSON compatible with Android (`Version64FlagshipEngines.kt`):
//   1. NinetyDayPaycheckAndOtForecasterWebCard  (Work -> Pay & OT)
//   2. DermSuturePunchExcisionTrayBuilderWebCard (Work -> Clinic Floor, Zero PHI)
//   3. KidsMbcContactDirectoryWebCard           (Scouting -> Youth MBC, Synced)
//   4. FrontierSixtyDayCharterRadarWebCard      (Scouting -> Frontier #528)
//   5. TurnpikeVsTollFreeComparatorWebCard      (Driving -> Corridor)
//   6. SchoolHalfDayAndClosureStripWebCard      (Family -> School Bell, Synced)
//   7. AndroidAutoClinic51AndHopMirrorWebCard   (Driving -> Phase 2 51-Clinic Deck)
// ============================================================================

export const NINETY_DAY_PAY_FORECAST_KEY = 'v64NinetyDayPayForecastJson'
export const DERM_TRAY_RECIPES_KEY = 'v64DermProcedureTrayRecipesJson'
export const KIDS_MBC_DIRECTORY_KEY = 'v64KidsMbcDirectoryJson'
export const FRONTIER_CHARTER_RADAR_KEY = 'v64FrontierCharterRadarJson'
export const SCHOOL_CLOSURE_STRIP_KEY = 'v64SchoolClosureStripJson'

function CollapsibleV64Card({
  title,
  subtitle,
  badge,
  badgeAlert = false,
  icon,
  defaultOpen = false,
  children,
}: {
  title: string
  subtitle: string
  badge: string
  badgeAlert?: boolean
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
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold ${
              badgeAlert
                ? 'bg-amber-600 text-white'
                : 'bg-gold-500/20 text-forest-900 dark:text-gold-300'
            }`}
          >
            {badge}
          </span>
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </div>
      {open && <div className="space-y-4 pt-2 border-t border-[var(--border-subtle)]">{children}</div>}
    </section>
  )
}

// ============================================================================
// 1. 90-DAY PAYCHECK & OVERTIME FORECASTER WEB CARD
// ============================================================================

interface NinetyDayForecastConfigWeb {
  baseWeeklyRegHours: number
  whatIfExtraOtHoursPerWeek: number
  whatIfExtraFloatShiftsPerPeriod: number
  assumedFloatRoundTripMiles: number
  effectiveWithholdingPct: number
}

const DEFAULT_FORECAST_CFG: NinetyDayForecastConfigWeb = {
  baseWeeklyRegHours: 40.0,
  whatIfExtraOtHoursPerWeek: 0.0,
  whatIfExtraFloatShiftsPerPeriod: 0,
  assumedFloatRoundTripMiles: 64.0,
  effectiveWithholdingPct: 22.0,
}

function parseForecastCfg(raw?: string): NinetyDayForecastConfigWeb {
  if (!raw) return DEFAULT_FORECAST_CFG
  try {
    const p = JSON.parse(raw)
    return {
      baseWeeklyRegHours: Math.max(8, Math.min(40, Number(p.baseWeeklyRegHours) || 40)),
      whatIfExtraOtHoursPerWeek: Math.max(0, Math.min(30, Number(p.whatIfExtraOtHoursPerWeek) || 0)),
      whatIfExtraFloatShiftsPerPeriod: Math.max(
        0,
        Math.min(10, Math.round(Number(p.whatIfExtraFloatShiftsPerPeriod) || 0))
      ),
      assumedFloatRoundTripMiles: Math.max(10, Math.min(260, Number(p.assumedFloatRoundTripMiles) || 64)),
      effectiveWithholdingPct: Math.max(
        0,
        Math.min(45, Number.isFinite(Number(p.effectiveWithholdingPct)) ? Number(p.effectiveWithholdingPct) : 22)
      ),
    }
  } catch {
    return DEFAULT_FORECAST_CFG
  }
}

export function NinetyDayPaycheckAndOtForecasterWebCard({
  shifts,
  settings,
  onSaveSettings,
}: {
  shifts: Shift[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const cfg = useMemo(() => parseForecastCfg(settings[NINETY_DAY_PAY_FORECAST_KEY]), [settings])
  const hourlyRate =
    Number(settings.ccmaHourlyRateUsd) || Number(settings.hourlyPayRate) || DEFAULT_HOURLY_RATE_USD
  const otRate = Math.round(hourlyRate * 1.5 * 100) / 100
  const mileageRate = Number(settings.reimbRatePerMile) || DEFAULT_RATE_PER_MILE
  const deductMiles = Number(settings.reimbDeductionMiles) || DEFAULT_DEDUCTION_MILES

  const transfers = useMemo(() => {
    try {
      const raw = settings[INTER_OFFICE_TRANSFER_LOG_KEY]
      if (!raw) return [] as { dateIso: string; transferMiles: number }[]
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed?.transfers) ? parsed.transfers : []
    } catch {
      return []
    }
  }, [settings])

  const report = useMemo(() => {
    const anchorStr = settings.v55PaydayAnchorIso || todayIso()
    const mondayStr = mondayOfWeekIso(anchorStr)
    const mondayDate = parseLocalDate(mondayStr)
    const extraFloatReimb = computeReimbursementDollars(
      cfg.assumedFloatRoundTripMiles,
      deductMiles,
      mileageRate,
      'king-of-prussia'
    )

    const periods = Array.from({ length: 6 }, (_, idx) => {
      const pStart = new Date(mondayDate)
      pStart.setDate(mondayDate.getDate() + idx * 14)
      const pEnd = new Date(pStart)
      pEnd.setDate(pStart.getDate() + 13)
      const payDate = new Date(pEnd)
      payDate.setDate(pEnd.getDate() + 5)

      const pStartIso = toIsoDate(pStart)
      const pEndIso = toIsoDate(pEnd)
      const payDateIso = toIsoDate(payDate)

      const pShifts = shifts.filter((s) => s.date >= pStartIso && s.date <= pEndIso)
      const pHops = transfers.filter(
        (h: { dateIso: string; transferMiles: number }) =>
          h.dateIso >= pStartIso && h.dateIso <= pEndIso
      )

      const regHrs = Math.round(cfg.baseWeeklyRegHours * 2 * 10) / 10
      const otHrs = Math.round(cfg.whatIfExtraOtHoursPerWeek * 2 * 10) / 10
      const gross = Math.round((regHrs * hourlyRate + otHrs * otRate) * 100) / 100
      const net = Math.round(gross * (1 - cfg.effectiveWithholdingPct / 100) * 100) / 100

      const shiftMiUsd = pShifts.reduce(
        (acc, s) =>
          acc + computeReimbursementDollars(s.round_trip_miles, deductMiles, mileageRate, s.clinic_id),
        0
      )
      const hopMiUsd = pHops.reduce(
        (acc: number, h: { transferMiles: number }) =>
          acc + Math.max(0, Number(h.transferMiles) || 0) * mileageRate,
        0
      )
      const totalMileage =
        Math.round((shiftMiUsd + hopMiUsd + cfg.whatIfExtraFloatShiftsPerPeriod * extraFloatReimb) * 100) /
        100

      return {
        periodIndex: idx + 1,
        pStartIso,
        pEndIso,
        payDateIso,
        regHrs,
        otHrs,
        gross,
        net,
        totalMileage,
        inflow: Math.round((net + totalMileage) * 100) / 100,
      }
    })

    return {
      periods,
      totalGross: periods.reduce((a, p) => a + p.gross, 0),
      totalNet: periods.reduce((a, p) => a + p.net, 0),
      totalMileage: periods.reduce((a, p) => a + p.totalMileage, 0),
      totalInflow: periods.reduce((a, p) => a + p.inflow, 0),
    }
  }, [cfg, shifts, transfers, hourlyRate, otRate, mileageRate, deductMiles, settings.v55PaydayAnchorIso])

  const updateCfg = async (patch: Partial<NinetyDayForecastConfigWeb>) => {
    const next = { ...cfg, ...patch }
    await onSaveSettings({ [NINETY_DAY_PAY_FORECAST_KEY]: JSON.stringify(next) })
  }

  return (
    <CollapsibleV64Card
      title="90-Day Paycheck & Overtime Forecaster"
      subtitle={`Next 6 biweekly checks at $${hourlyRate.toFixed(2)}/hr ($${otRate.toFixed(2)}/hr OT) + tax-free $${mileageRate.toFixed(2)}/mi`}
      badge={`90d: $${report.totalInflow.toFixed(2)}`}
      icon={<DollarSign className="w-5 h-5" />}
    >
      <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-1">
        <p className="text-sm sm:text-base font-extrabold text-[var(--ink-primary)]">
          90-Day Combined Inflow: ${report.totalInflow.toFixed(2)}
        </p>
        <p className="text-xs text-[var(--ink-secondary)]">
          Est. Net W-2: ${report.totalNet.toFixed(2)} (Gross ${report.totalGross.toFixed(2)}) · Tax-Free Miles: +$
          {report.totalMileage.toFixed(2)}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-2xl border border-[var(--border-subtle)] px-3.5 py-2.5 flex items-center justify-between">
          <span className="font-bold text-[var(--ink-primary)]">
            What-If Extra OT / Week (${otRate.toFixed(2)}/hr)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                updateCfg({ whatIfExtraOtHoursPerWeek: Math.max(0, cfg.whatIfExtraOtHoursPerWeek - 1) })
              }
              className="w-7 h-7 rounded-lg surface-card border border-[var(--border-subtle)] font-extrabold"
            >
              -
            </button>
            <span className="font-mono font-extrabold">{cfg.whatIfExtraOtHoursPerWeek.toFixed(1)}h</span>
            <button
              type="button"
              onClick={() =>
                updateCfg({ whatIfExtraOtHoursPerWeek: Math.min(20, cfg.whatIfExtraOtHoursPerWeek + 1) })
              }
              className="w-7 h-7 rounded-lg surface-card border border-[var(--border-subtle)] font-extrabold"
            >
              +
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] px-3.5 py-2.5 flex items-center justify-between">
          <span className="font-bold text-[var(--ink-primary)]">What-If Travel Floats / Check</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                updateCfg({
                  whatIfExtraFloatShiftsPerPeriod: Math.max(0, cfg.whatIfExtraFloatShiftsPerPeriod - 1),
                })
              }
              className="w-7 h-7 rounded-lg surface-card border border-[var(--border-subtle)] font-extrabold"
            >
              -
            </button>
            <span className="font-mono font-extrabold">+{cfg.whatIfExtraFloatShiftsPerPeriod}</span>
            <button
              type="button"
              onClick={() =>
                updateCfg({
                  whatIfExtraFloatShiftsPerPeriod: Math.min(10, cfg.whatIfExtraFloatShiftsPerPeriod + 1),
                })
              }
              className="w-7 h-7 rounded-lg surface-card border border-[var(--border-subtle)] font-extrabold"
            >
              +
            </button>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        {report.periods.map((p) => (
          <div
            key={p.periodIndex}
            className="rounded-2xl border border-[var(--border-subtle)] px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
          >
            <div>
              <p className="font-extrabold text-[var(--ink-primary)]">
                Check #{p.periodIndex} · Payday {p.payDateIso}
              </p>
              <p className="text-[var(--ink-secondary)]">
                {p.pStartIso} → {p.pEndIso} · {p.regHrs}h reg{p.otHrs > 0 ? ` + ${p.otHrs}h OT` : ''}
              </p>
            </div>
            <div className="text-right">
              <p className="font-mono font-extrabold text-forest-800 dark:text-gold-300">
                ${p.inflow.toFixed(2)}
              </p>
              <p className="text-[11px] text-[var(--ink-secondary)]">Miles: +${p.totalMileage.toFixed(2)}</p>
            </div>
          </div>
        ))}
      </div>
    </CollapsibleV64Card>
  )
}

// ============================================================================
// 2. DERM SUTURE, PUNCH & EXCISION TRAY BUILDER WEB CARD (100% ZERO PHI)
// ============================================================================

interface DermTrayRecipeWeb {
  id: string
  procedureTitle: string
  bladeOrPunchSpec: string
  sutureSpec: string
  anesthesiaAndHemostasis: string
  instrumentsAndPathJar: string
  checkedStepsPipe: string
}

const DEFAULT_DERM_TRAYS: DermTrayRecipeWeb[] = [
  {
    id: 'tray-shave-bx',
    procedureTitle: 'Shave Biopsy Setup',
    bladeOrPunchSpec: 'DermaBlade / #15c blade + sterile gauze',
    sutureSpec: 'None (Spot bandage + white petrolatum)',
    anesthesiaAndHemostasis: '1% Lido w/ Epi (3 mL, 30G) · Aluminum Chloride + cotton-tip applicators',
    instrumentsAndPathJar: 'Formalin pathology jar + specimen biohazard bag + consent iPad',
    checkedStepsPipe: '',
  },
  {
    id: 'tray-punch-bx',
    procedureTitle: 'Punch Biopsy Setup (3mm / 4mm / 6mm)',
    bladeOrPunchSpec: '4mm (or 3mm) disposable biopsy punch',
    sutureSpec: '4-0 Nylon (trunk/ext) or 5-0 Nylon (face/neck) simple interrupted',
    anesthesiaAndHemostasis: '1% Lido w/ Epi · Gauze pressure + petrolatum dressing',
    instrumentsAndPathJar: 'Adson toothed forceps + Iris scissors + needle driver + Formalin jar',
    checkedStepsPipe: '',
  },
  {
    id: 'tray-elliptical-exc',
    procedureTitle: 'Standard Elliptical Excision',
    bladeOrPunchSpec: '#15 Bard-Parker scalpel + surgical skin marker + ruler',
    sutureSpec: 'Deep: 3-0 or 4-0 Vicryl/PDS · Top: 4-0 or 5-0 Nylon/Prolene',
    anesthesiaAndHemostasis: '1% or 2% Buffered Lido w/ Epi · Hyfrecator + grounding plate',
    instrumentsAndPathJar: 'Full sterile surgical pack + fenestrated drape + pressure dressing + post-op sheet',
    checkedStepsPipe: '',
  },
  {
    id: 'tray-edc',
    procedureTitle: 'ED&C (Electrodesiccation & Curettage)',
    bladeOrPunchSpec: '3mm & 4mm disposable Fox dermal curettes',
    sutureSpec: 'None (Pressure dressing + wound care sheet)',
    anesthesiaAndHemostasis: '1% Lido w/ Epi · Hyfrecator w/ sterile desiccation tip + AlCl3',
    instrumentsAndPathJar: 'Formalin jar (if pre-ED&C shave specimen taken) + 4x4 gauze',
    checkedStepsPipe: '',
  },
  {
    id: 'tray-mohs-repair',
    procedureTitle: 'Mohs Closure / Flap-Graft Tray',
    bladeOrPunchSpec: '#15 / #15c blades + fine skin hooks',
    sutureSpec: 'Deep: 4-0/5-0 Monocryl/Vicryl · Top: 5-0/6-0 Prolene or Fast-Gut',
    anesthesiaAndHemostasis: '1% Buffered Lido w/ Epi + Bupivacaine option · Bipolar/Hyfrecator',
    instrumentsAndPathJar: 'Fine Adson/Bishop-Harmon forceps + Webster needle driver + Telfa bolster pack',
    checkedStepsPipe: '',
  },
]

const TRAY_STAGES = [
  ['anesthesia', 'Lido / Epi Drawn & Labeled'],
  ['blade_punch', 'Blade / Punch & Sterile Pack Staged'],
  ['suture', 'Deep & Top Sutures Pulled'],
  ['hemostasis', 'AlCl3 / Hyfrecator Grounded'],
  ['path_jar', 'Formalin Jar & Zero-PHI Room Ready'],
] as const

function parseDermTraysWeb(raw?: string): DermTrayRecipeWeb[] {
  if (!raw) return DEFAULT_DERM_TRAYS
  try {
    const parsed = JSON.parse(raw)
    const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.trays) ? parsed.trays : []
    const clean = arr
      .filter((r: any) => r && String(r.procedureTitle || '').trim())
      .map((r: any) => ({
        id: String(r.id || `tray-${Date.now()}`),
        procedureTitle: String(r.procedureTitle).trim(),
        bladeOrPunchSpec: String(r.bladeOrPunchSpec || ''),
        sutureSpec: String(r.sutureSpec || ''),
        anesthesiaAndHemostasis: String(r.anesthesiaAndHemostasis || ''),
        instrumentsAndPathJar: String(r.instrumentsAndPathJar || ''),
        checkedStepsPipe: String(r.checkedStepsPipe || ''),
      }))
    return clean.length > 0 ? clean : DEFAULT_DERM_TRAYS
  } catch {
    return DEFAULT_DERM_TRAYS
  }
}

export function DermSuturePunchExcisionTrayBuilderWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const recipes = useMemo(() => parseDermTraysWeb(settings[DERM_TRAY_RECIPES_KEY]), [settings])
  const [selectedId, setSelectedId] = useState(recipes[0]?.id || 'tray-shave-bx')
  const activeTray = recipes.find((r) => r.id === selectedId) || recipes[0]
  const checkedSet = useMemo(
    () => new Set((activeTray.checkedStepsPipe || '').split('|').filter(Boolean)),
    [activeTray]
  )

  const [newTitle, setNewTitle] = useState('')
  const [newBlade, setNewBlade] = useState('')
  const [newSuture, setNewSuture] = useState('')
  const [newLido, setNewLido] = useState('')

  const saveList = async (next: DermTrayRecipeWeb[]) => {
    await onSaveSettings({ [DERM_TRAY_RECIPES_KEY]: JSON.stringify({ trays: next }) })
  }

  const toggleStage = async (key: string) => {
    const nextSet = new Set(checkedSet)
    if (nextSet.has(key)) nextSet.delete(key)
    else nextSet.add(key)
    await saveList(
      recipes.map((r) =>
        r.id === activeTray.id ? { ...r, checkedStepsPipe: Array.from(nextSet).join('|') } : r
      )
    )
  }

  return (
    <CollapsibleV64Card
      title="Derm Suture, Punch & Excision Tray Builder"
      subtitle="100% Zero-PHI sterile tray recipes & 5-point rooming verification"
      badge={`${checkedSet.size}/${TRAY_STAGES.length} Staged`}
      icon={<Stethoscope className="w-5 h-5" />}
    >
      <div className="flex flex-wrap gap-2">
        {recipes.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => setSelectedId(r.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
              r.id === activeTray.id
                ? 'bg-forest-800 text-white border-forest-800'
                : 'surface-card border-[var(--border-subtle)] text-[var(--ink-secondary)]'
            }`}
          >
            {r.procedureTitle}
          </button>
        ))}
      </div>

      <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-1 text-xs">
        <p className="font-extrabold text-[var(--ink-primary)]">{activeTray.procedureTitle}</p>
        <p>
          <span className="font-bold">Blade / Punch:</span> {activeTray.bladeOrPunchSpec}
        </p>
        <p>
          <span className="font-bold">Sutures:</span> {activeTray.sutureSpec}
        </p>
        <p>
          <span className="font-bold">Anesthesia / Hemostasis:</span> {activeTray.anesthesiaAndHemostasis}
        </p>
        {activeTray.instrumentsAndPathJar && (
          <p className="text-[var(--ink-secondary)]">Pack &amp; Path Jar: {activeTray.instrumentsAndPathJar}</p>
        )}
      </div>

      <div className="space-y-1.5 text-xs">
        {TRAY_STAGES.map(([k, label]) => (
          <label
            key={k}
            className="flex items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] px-3 py-2 cursor-pointer"
          >
            <input
              type="checkbox"
              checked={checkedSet.has(k)}
              onChange={() => toggleStage(k)}
              className="rounded"
            />
            <span className="font-semibold text-[var(--ink-primary)]">{label}</span>
          </label>
        ))}
      </div>

      <button
        type="button"
        onClick={() =>
          saveList(recipes.map((r) => (r.id === activeTray.id ? { ...r, checkedStepsPipe: '' } : r)))
        }
        className="inline-flex items-center justify-center gap-1.5 w-full py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-bold text-[var(--ink-primary)] hover:bg-[var(--surface-muted)]"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        Reset Tray Check for Next Room
      </button>

      <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-2 text-xs">
        <p className="font-extrabold text-[var(--ink-primary)]">Add Custom Zero-PHI Tray Recipe</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Procedure Tray Name"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2"
          />
          <input
            type="text"
            value={newBlade}
            onChange={(e) => setNewBlade(e.target.value)}
            placeholder="Blade / Punch / Curette Size"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2"
          />
          <input
            type="text"
            value={newSuture}
            onChange={(e) => setNewSuture(e.target.value)}
            placeholder="Deep & Top Suture Spec"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2"
          />
          <input
            type="text"
            value={newLido}
            onChange={(e) => setNewLido(e.target.value)}
            placeholder="Lido / Epi & Hemostasis"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2"
          />
        </div>
        <button
          type="button"
          onClick={async () => {
            if (!newTitle.trim()) return
            const created: DermTrayRecipeWeb = {
              id: `tray-${Date.now()}`,
              procedureTitle: newTitle.trim(),
              bladeOrPunchSpec: newBlade.trim() || '#15 blade',
              sutureSpec: newSuture.trim() || '4-0 Nylon',
              anesthesiaAndHemostasis: newLido.trim() || '1% Lido w/ Epi',
              instrumentsAndPathJar: 'Sterile pack + Formalin pathology jar',
              checkedStepsPipe: '',
            }
            await saveList([created, ...recipes])
            setSelectedId(created.id)
            setNewTitle('')
            setNewBlade('')
            setNewSuture('')
            setNewLido('')
          }}
          className="px-4 py-2 rounded-xl bg-forest-800 text-white font-extrabold hover:bg-forest-700"
        >
          Save Tray Recipe
        </button>
      </div>
    </CollapsibleV64Card>
  )
}

// ============================================================================
// 3. KIDS' MERIT BADGE COUNSELOR (MBC) DIRECTORY WEB CARD (SYNCED WITH ALYSSA)
// ============================================================================

interface KidsMbcEntryWeb {
  id: string
  youthTarget: string
  badgeName: string
  isEagleRequired: boolean
  counselorName: string
  troopOrDistrict: string
  email: string
  phone: string
  blueCardStatus: string
  notes: string
}

const DEFAULT_KIDS_MBC: KidsMbcEntryWeb[] = [
  {
    id: 'mbc-eagle-cit-society',
    youthTarget: 'Aubree',
    badgeName: 'Citizenship in Society',
    isEagleRequired: true,
    counselorName: 'Troop 595 / Frontier District MBC',
    troopOrDistrict: 'Frontier District · Hawk Mountain Council #528',
    email: '',
    phone: '',
    blueCardStatus: 'Need to Contact',
    notes: 'Confirm Scoutmaster unit Blue Card approval & Two-Deep parent CC',
  },
  {
    id: 'mbc-eagle-camping',
    youthTarget: 'Both',
    badgeName: 'Camping',
    isEagleRequired: true,
    counselorName: 'Troop 595 Outdoor MBC',
    troopOrDistrict: 'Troop 595 · Frontier District',
    email: '',
    phone: '',
    blueCardStatus: 'In Progress',
    notes: 'Sync 20 nights camping log & HMSR summer camp nights',
  },
]

function parseKidsMbcWeb(raw?: string): KidsMbcEntryWeb[] {
  if (!raw) return DEFAULT_KIDS_MBC
  try {
    const parsed = JSON.parse(raw)
    const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.mentors) ? parsed.mentors : []
    const clean = arr
      .filter((e: any) => e && String(e.badgeName || '').trim())
      .map((e: any) => ({
        id: String(e.id || `mbc-${Date.now()}`),
        youthTarget: String(e.youthTarget || 'Aubree'),
        badgeName: String(e.badgeName).trim(),
        isEagleRequired: Boolean(e.isEagleRequired ?? true),
        counselorName: String(e.counselorName || ''),
        troopOrDistrict: String(e.troopOrDistrict || 'Frontier District · Hawk Mountain Council #528'),
        email: String(e.email || ''),
        phone: String(e.phone || ''),
        blueCardStatus: String(e.blueCardStatus || 'Need to Contact'),
        notes: String(e.notes || ''),
      }))
    return clean.length > 0 ? clean : DEFAULT_KIDS_MBC
  } catch {
    return DEFAULT_KIDS_MBC
  }
}

export function KidsMbcContactDirectoryWebCard({
  settings,
  onSaveSettings,
  defaultYouthKey = 'aubree',
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
  defaultYouthKey?: 'aubree' | 'chase'
}) {
  const entries = useMemo(() => parseKidsMbcWeb(settings[KIDS_MBC_DIRECTORY_KEY]), [settings])
  const [youthTarget, setYouthTarget] = useState(defaultYouthKey === 'chase' ? 'Chase' : 'Aubree')
  const [badgeName, setBadgeName] = useState('')
  const [counselorName, setCounselorName] = useState('')
  const [contactInfo, setContactInfo] = useState('')
  const [copiedId, setCopiedId] = useState('')

  const saveList = async (next: KidsMbcEntryWeb[]) => {
    await onSaveSettings({ [KIDS_MBC_DIRECTORY_KEY]: JSON.stringify({ mentors: next }) })
  }

  const copyYptDraft = async (e: KidsMbcEntryWeb) => {
    const scoutLabel = e.youthTarget.toLowerCase() === 'both' ? 'Aubree & Chase Geist' : `${e.youthTarget} Geist`
    const draft = [
      `Subject: [${e.badgeName} Merit Badge] ${scoutLabel} — Two-Deep YPT Parent-CC Intro`,
      '',
      `Hello ${e.counselorName || 'Merit Badge Counselor'},`,
      '',
      `${scoutLabel} (${e.troopOrDistrict}) has Scoutmaster Blue Card approval to begin working on the ${e.badgeName} Merit Badge and would love to schedule an initial check-in with you.`,
      '',
      'YPT Two-Deep Adult Notice: Per Scouting America Youth Protection rules, Chad and/or Alyssa Geist (parents) are copied on this thread and will remain copied on all messages and present for virtual/in-person sessions.',
      '',
      'Thank you for volunteering with Frontier District · Hawk Mountain Council #528!',
      '— Chad & Alyssa Geist (Birdsboro, PA 19508)',
    ].join('\n')
    await navigator.clipboard?.writeText(draft)
    setCopiedId(e.id)
    setTimeout(() => setCopiedId(''), 1800)
  }

  return (
    <CollapsibleV64Card
      title="Kids' Merit Badge Counselor (MBC) Directory"
      subtitle="Aubree & Chase external badge mentors + Two-Deep YPT Parent-CC intro drafts (synced w/ Alyssa)"
      badge={`${entries.length} Mentors`}
      icon={<Users className="w-5 h-5" />}
    >
      <div className="space-y-2.5">
        {entries.map((e) => (
          <div
            key={e.id}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/60 p-3.5 space-y-2 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-2 py-0.5 rounded-full bg-forest-800 text-white text-[10px] font-bold">
                  {e.youthTarget}
                </span>
                <span className="font-extrabold text-[var(--ink-primary)] truncate">{e.badgeName}</span>
              </div>
              <button
                type="button"
                onClick={() => saveList(entries.filter((x) => x.id !== e.id))}
                className="text-[var(--ink-secondary)] hover:text-red-600 p-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-[var(--ink-secondary)]">
              {e.counselorName || 'Frontier District MBC'} · {e.troopOrDistrict}
              {e.email || e.phone ? ` · ${e.email} ${e.phone}` : ''}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  const nextStatus =
                    e.blueCardStatus === 'Need to Contact'
                      ? 'In Progress'
                      : e.blueCardStatus === 'In Progress'
                        ? 'Blue Card Signed'
                        : 'Need to Contact'
                  saveList(entries.map((x) => (x.id === e.id ? { ...x, blueCardStatus: nextStatus } : x)))
                }}
                className="px-3 py-1.5 rounded-xl surface-card border border-[var(--border-subtle)] font-bold"
              >
                Status: {e.blueCardStatus}
              </button>
              <button
                type="button"
                onClick={() => copyYptDraft(e)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-forest-800 text-white font-bold"
              >
                {copiedId === e.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedId === e.id ? 'Copied!' : 'Copy YPT Parent-CC Intro'}
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-2 text-xs">
        <div className="flex gap-2">
          {(['Aubree', 'Chase', 'Both'] as const).map((y) => (
            <button
              key={y}
              type="button"
              onClick={() => setYouthTarget(y)}
              className={`px-3 py-1 rounded-xl font-bold border ${
                youthTarget === y
                  ? 'bg-forest-800 text-white border-forest-800'
                  : 'surface-card border-[var(--border-subtle)]'
              }`}
            >
              {y}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            type="text"
            value={badgeName}
            onChange={(e) => setBadgeName(e.target.value)}
            placeholder="Merit Badge Name"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2"
          />
          <input
            type="text"
            value={counselorName}
            onChange={(e) => setCounselorName(e.target.value)}
            placeholder="Counselor Name"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2"
          />
          <input
            type="text"
            value={contactInfo}
            onChange={(e) => setContactInfo(e.target.value)}
            placeholder="Email or Phone"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2"
          />
        </div>
        <button
          type="button"
          onClick={async () => {
            if (!badgeName.trim()) return
            const created: KidsMbcEntryWeb = {
              id: `mbc-${Date.now()}`,
              youthTarget,
              badgeName: badgeName.trim(),
              isEagleRequired: true,
              counselorName: counselorName.trim() || 'Frontier District MBC',
              troopOrDistrict: 'Troop 595 · Frontier District',
              email: contactInfo.includes('@') ? contactInfo.trim() : '',
              phone: !contactInfo.includes('@') ? contactInfo.trim() : '',
              blueCardStatus: 'Need to Contact',
              notes: '',
            }
            await saveList([created, ...entries])
            setBadgeName('')
            setCounselorName('')
            setContactInfo('')
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-forest-800 text-white font-extrabold"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Counselor
        </button>
      </div>
    </CollapsibleV64Card>
  )
}

// ============================================================================
// 4. FRONTIER DISTRICT 60-DAY CHARTER & KEY-3 EARLY-WARNING RADAR WEB CARD
// ============================================================================

interface FrontierCharterUnitWeb {
  id: string
  unitName: string
  charterExpireIso: string
  key3YptCurrent: boolean
  minRosterMet: boolean
  renewalSubmitted: boolean
  commissionerNote: string
}

const DEFAULT_FRONTIER_UNITS: FrontierCharterUnitWeb[] = [
  {
    id: 'fc-troop-595',
    unitName: 'Troop 595 (Frontier District)',
    charterExpireIso: '2027-02-28',
    key3YptCurrent: true,
    minRosterMet: true,
    renewalSubmitted: false,
    commissionerNote: 'Verify adult YPT expirations & my.Scouting renewal cart 60 days out',
  },
  {
    id: 'fc-pack-595',
    unitName: 'Pack 595 (Frontier District)',
    charterExpireIso: '2027-02-28',
    key3YptCurrent: true,
    minRosterMet: true,
    renewalSubmitted: false,
    commissionerNote: 'Confirm COR digital signature readiness in my.Scouting',
  },
  {
    id: 'fc-troop-537',
    unitName: 'Troop 537 (Frontier District)',
    charterExpireIso: '2027-01-31',
    key3YptCurrent: true,
    minRosterMet: true,
    renewalSubmitted: false,
    commissionerNote: '30-day Frontier Commissioner Key-3 touchpoint',
  },
]

function parseFrontierCharterUnitsWeb(raw?: string): FrontierCharterUnitWeb[] {
  if (!raw) return DEFAULT_FRONTIER_UNITS
  try {
    const parsed = JSON.parse(raw)
    const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.units) ? parsed.units : []
    const clean = arr
      .filter(
        (u: any) =>
          u &&
          String(u.unitName || '').trim() &&
          !isExplicitOutsideScoutingDistrict(String(u.unitName), 'Frontier')
      )
      .map((u: any) => ({
        id: String(u.id || `fc-${Date.now()}`),
        unitName: String(u.unitName).trim(),
        charterExpireIso: String(u.charterExpireIso || '2027-02-28'),
        key3YptCurrent: Boolean(u.key3YptCurrent ?? true),
        minRosterMet: Boolean(u.minRosterMet ?? true),
        renewalSubmitted: Boolean(u.renewalSubmitted ?? false),
        commissionerNote: String(u.commissionerNote || ''),
      }))
    return clean.length > 0 ? clean : DEFAULT_FRONTIER_UNITS
  } catch {
    return DEFAULT_FRONTIER_UNITS
  }
}

export function FrontierSixtyDayCharterRadarWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const units = useMemo(
    () => parseFrontierCharterUnitsWeb(settings[FRONTIER_CHARTER_RADAR_KEY]),
    [settings]
  )
  const todayDate = parseLocalDate(todayIso())
  const [newUnitName, setNewUnitName] = useState('')
  const [newExpireIso, setNewExpireIso] = useState('2027-02-28')
  const [copiedId, setCopiedId] = useState('')

  const evaluated = useMemo(
    () =>
      units
        .map((u) => {
          const exp = parseLocalDate(u.charterExpireIso)
          const days = Math.round((exp.getTime() - todayDate.getTime()) / 86_400_000)
          const tier = u.renewalSubmitted
            ? 'CLEAR'
            : days <= 14 || !u.key3YptCurrent
              ? 'URGENT_14D'
              : days <= 30
                ? 'WARNING_30D'
                : days <= 60
                  ? 'RADAR_60D'
                  : 'CLEAR'
          const badge = u.renewalSubmitted
            ? 'Submitted ✓'
            : days <= 14
              ? `Urgent ${days}d`
              : days <= 30
                ? `30d Window (${days}d)`
                : days <= 60
                  ? `60d Radar (${days}d)`
                  : `${days}d Out`
          return { unit: u, days, tier, badge }
        })
        .sort((a, b) => a.days - b.days),
    [units, todayDate]
  )

  const activeCount = evaluated.filter((e) => e.tier !== 'CLEAR').length

  const saveUnits = async (next: FrontierCharterUnitWeb[]) => {
    await onSaveSettings({ [FRONTIER_CHARTER_RADAR_KEY]: JSON.stringify({ units: next }) })
  }

  return (
    <CollapsibleV64Card
      title="Frontier 60-Day Charter & Key-3 Early-Warning Radar"
      subtitle="Strict Frontier District · Hawk Mountain #528 recharter & YPT countdown"
      badge={activeCount > 0 ? `${activeCount} Within 60d` : 'All Clear'}
      badgeAlert={activeCount > 0}
      icon={<ShieldAlert className="w-5 h-5" />}
    >
      <div className="space-y-2.5">
        {evaluated.map(({ unit: u, days, tier, badge }) => (
          <div
            key={u.id}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/60 p-3.5 space-y-2 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-extrabold text-[var(--ink-primary)]">{u.unitName}</span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                  tier === 'URGENT_14D' ? 'bg-red-700 text-white' : 'bg-forest-800 text-white'
                }`}
              >
                {badge}
              </span>
            </div>
            <p className="text-[var(--ink-secondary)]">
              Expires: {u.charterExpireIso} · YPT: {u.key3YptCurrent ? 'Current ✓' : 'Needs Check'} · Renewal:{' '}
              {u.renewalSubmitted ? 'Submitted ✓' : 'Open'}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  saveUnits(
                    units.map((x) => (x.id === u.id ? { ...x, renewalSubmitted: !x.renewalSubmitted } : x))
                  )
                }
                className="px-3 py-1.5 rounded-xl surface-card border border-[var(--border-subtle)] font-bold"
              >
                {u.renewalSubmitted ? 'Submitted ✓' : 'Mark Submitted'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  const draft = [
                    `Subject: [Frontier District · Hawk Mountain #528] ${u.unitName} Charter Renewal Check-In (${u.charterExpireIso})`,
                    '',
                    `Hello ${u.unitName} Key 3 (Unit Leader, Committee Chair & Chartered Org Rep),`,
                    '',
                    `Checking in as your Frontier District Unit Commissioner — your unit charter renewal date (${u.charterExpireIso}) is ${days} day(s) away.`,
                    `• Key-3 & Adult YPT Current: ${u.key3YptCurrent ? 'Verified ✓' : 'Needs YPT Check'}`,
                    `• my.Scouting Renewal Submitted: ${u.renewalSubmitted ? 'Submitted ✓' : 'In Progress'}`,
                    '',
                    'Let me know how I can help clear any my.Scouting or YPT blockers before Frontier Roundtable!',
                    '— Chad Geist · Unit Commissioner, Frontier District · Hawk Mountain Council #528',
                  ].join('\n')
                  await navigator.clipboard?.writeText(draft)
                  setCopiedId(u.id)
                  setTimeout(() => setCopiedId(''), 1800)
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-forest-800 text-white font-bold"
              >
                {copiedId === u.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedId === u.id ? 'Copied!' : 'Copy Key-3 Check-In'}
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row gap-2 text-xs">
        <input
          type="text"
          value={newUnitName}
          onChange={(e) => setNewUnitName(e.target.value)}
          placeholder="Add Frontier Unit (e.g. Pack 511)"
          className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2"
        />
        <input
          type="date"
          value={newExpireIso}
          onChange={(e) => setNewExpireIso(e.target.value)}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2"
        />
        <button
          type="button"
          onClick={async () => {
            if (!newUnitName.trim() || isExplicitOutsideScoutingDistrict(newUnitName, 'Frontier')) return
            await saveUnits([
              ...units,
              {
                id: `fc-${Date.now()}`,
                unitName: newUnitName.trim(),
                charterExpireIso: newExpireIso,
                key3YptCurrent: true,
                minRosterMet: true,
                renewalSubmitted: false,
                commissionerNote: '',
              },
            ])
            setNewUnitName('')
          }}
          className="px-4 py-2 rounded-xl bg-forest-800 text-white font-extrabold"
        >
          Add Unit
        </button>
      </div>
    </CollapsibleV64Card>
  )
}

// ============================================================================
// 5. PA TURNPIKE VS. TOLL-FREE BACKROUTE COMPARATOR WEB CARD
// ============================================================================

const TURNPIKE_SPECS: Record<
  string,
  { ezPassRtUsd: number; rtMinSaved: number; tpkLabel: string; freeLabel: string }
> = {
  'king-of-prussia': {
    ezPassRtUsd: 8.6,
    rtMinSaved: 14,
    tpkLabel: 'I-176 S → I-76 E PA Turnpike (Morgantown ↔ Valley Forge)',
    freeLabel: 'US-422 E direct to Mall Blvd ($0 toll)',
  },
  'plymouth-meeting': {
    ezPassRtUsd: 11.8,
    rtMinSaved: 22,
    tpkLabel: 'I-176 S → I-76 E / I-276 E (Morgantown ↔ Norristown)',
    freeLabel: 'US-422 E → Egypt Rd / Germantown Pike ($0 toll)',
  },
  'bryn-mawr': {
    ezPassRtUsd: 10.4,
    rtMinSaved: 18,
    tpkLabel: 'I-176 S → I-76 E → I-476 S',
    freeLabel: 'US-422 E → US-202 S / County Line ($0 toll)',
  },
  hatboro: {
    ezPassRtUsd: 14.6,
    rtMinSaved: 28,
    tpkLabel: 'I-176 S → I-76 E / I-276 E (Willow Grove Exit)',
    freeLabel: 'US-422 E → PA-29 N / PA-63 E ($0 toll)',
  },
  'bensalem-bristol': {
    ezPassRtUsd: 17.8,
    rtMinSaved: 34,
    tpkLabel: 'I-176 S → I-276 E PA Turnpike (Bensalem Exit)',
    freeLabel: 'US-422 E → US-202 N / Street Rd ($0 toll)',
  },
  newtown: {
    ezPassRtUsd: 17.8,
    rtMinSaved: 32,
    tpkLabel: 'I-176 S → I-276 E PA Turnpike → PA-332 E',
    freeLabel: 'PA-100 N / PA-663 → US-202 N → PA-332 ($0 toll)',
  },
  lancaster: {
    ezPassRtUsd: 7.4,
    rtMinSaved: 10,
    tpkLabel: 'I-176 S → I-76 W (Morgantown ↔ Reading/Lancaster Exit 286)',
    freeLabel: 'PA-568 W → US-222 S → US-30 W ($0 toll)',
  },
  exton: {
    ezPassRtUsd: 6.2,
    rtMinSaved: 9,
    tpkLabel: 'I-176 S → I-76 E (Morgantown ↔ Downingtown Exit 312)',
    freeLabel: 'PA-345 S → PA-100 S through Eagle ($0 toll)',
  },
}

export function TurnpikeVsTollFreeComparatorWebCard({
  clinics,
  settings,
}: {
  clinics: Clinic[]
  settings: Record<string, string>
}) {
  const travelClinics = useMemo(
    () => clinics.filter((c) => isClinicReimbursable(c.id)).sort((a, b) => a.one_way_miles - b.one_way_miles),
    [clinics]
  )
  const [selectedId, setSelectedId] = useState('king-of-prussia')
  const [gasPrice, setGasPrice] = useState('3.35')
  const clinic = travelClinics.find((c) => c.id === selectedId) || travelClinics[0]

  const hourlyWage = Number(settings.ccmaHourlyRateUsd) || DEFAULT_HOURLY_RATE_USD
  const mileageRate = Number(settings.reimbRatePerMile) || DEFAULT_RATE_PER_MILE
  const deductMiles = Number(settings.reimbDeductionMiles) || DEFAULT_DEDUCTION_MILES

  const cmp = useMemo(() => {
    if (!clinic) return null
    const rtMiles = Math.round(clinic.one_way_miles * 2 * 10) / 10
    const reimbUsd = computeReimbursementDollars(rtMiles, deductMiles, mileageRate, clinic.id)
    const fuelUsd = Math.round((rtMiles / 31.0) * (Number(gasPrice) || 3.35) * 100) / 100
    const spec = TURNPIKE_SPECS[clinic.id] || {
      ezPassRtUsd: clinic.one_way_miles >= 40 ? Math.round(clinic.one_way_miles * 0.28 * 100) / 100 : 0,
      rtMinSaved: clinic.one_way_miles >= 40 ? Math.round(clinic.one_way_miles * 0.45) : 0,
      tpkLabel: `PA Turnpike E-ZPass Express (${clinic.route_note})`,
      freeLabel: 'Toll-Free US-422 / US-222 / PA-100 Backroute ($0 toll)',
    }
    const tollFreeNet = Math.round((reimbUsd - fuelUsd) * 100) / 100
    const turnpikeNet = Math.round((reimbUsd - fuelUsd - spec.ezPassRtUsd) * 100) / 100
    const costPerHrSaved =
      spec.rtMinSaved > 0 && spec.ezPassRtUsd > 0
        ? Math.round((spec.ezPassRtUsd / (spec.rtMinSaved / 60)) * 100) / 100
        : 0
    const recTpk =
      spec.ezPassRtUsd > 0 &&
      spec.rtMinSaved >= 12 &&
      costPerHrSaved <= hourlyWage * 1.35 &&
      turnpikeNet > 0

    return {
      rtMiles,
      reimbUsd,
      fuelUsd,
      spec,
      tollFreeNet,
      turnpikeNet,
      costPerHrSaved,
      recTpk,
    }
  }, [clinic, gasPrice, hourlyWage, mileageRate, deductMiles])

  return (
    <CollapsibleV64Card
      title="PA Turnpike vs. Toll-Free Backroute Comparator"
      subtitle="E-ZPass time saved vs. $0.76/mi net commute profit out of 19508"
      badge={cmp?.recTpk ? 'Turnpike Wins' : 'Toll-Free Wins'}
      icon={<Route className="w-5 h-5" />}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
        <select
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 font-semibold"
        >
          {travelClinics.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.one_way_miles} mi one-way)
            </option>
          ))}
        </select>
        <input
          type="number"
          step="0.05"
          value={gasPrice}
          onChange={(e) => setGasPrice(e.target.value)}
          placeholder="Gas $/gal"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 font-mono"
        />
      </div>

      {cmp && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/60 p-3.5 space-y-1">
            <p className="font-extrabold text-[var(--ink-primary)]">PA Turnpike (E-ZPass)</p>
            <p className="text-[var(--ink-secondary)]">{cmp.spec.tpkLabel}</p>
            <p>
              RT Toll: <span className="font-mono font-bold">${cmp.spec.ezPassRtUsd.toFixed(2)}</span> · Saves ~
              {cmp.spec.rtMinSaved}m RT (${cmp.costPerHrSaved.toFixed(2)}/hr)
            </p>
            <p className="font-extrabold text-forest-800 dark:text-gold-300">
              Net Commute Profit: ${cmp.turnpikeNet.toFixed(2)}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/60 p-3.5 space-y-1">
            <p className="font-extrabold text-[var(--ink-primary)]">Toll-Free Backroute</p>
            <p className="text-[var(--ink-secondary)]">{cmp.spec.freeLabel}</p>
            <p>
              RT Toll: <span className="font-mono font-bold">$0.00</span> · Kia Fuel: ${cmp.fuelUsd.toFixed(2)}
            </p>
            <p className="font-extrabold text-forest-800 dark:text-gold-300">
              Net Commute Profit: ${cmp.tollFreeNet.toFixed(2)}
            </p>
          </div>
        </div>
      )}
    </CollapsibleV64Card>
  )
}

// ============================================================================
// 6. SCHOOL HALF-DAY, EARLY-DISMISSAL & SNOW/CLOSURE STRIP WEB CARD (SYNCED)
// ============================================================================

interface SchoolAlertWeb {
  id: string
  dateIso: string
  alertType: string
  dismissalOrStartNote: string
  pickupOwner: string
  notes: string
}

const DEFAULT_SCHOOL_ALERTS: SchoolAlertWeb[] = [
  {
    id: 'sch-winter-break',
    dateIso: '2027-01-01',
    alertType: 'No School / Holiday',
    dismissalOrStartNote: "New Year's Day — Schools Closed",
    pickupOwner: 'Alyssa',
    notes: 'Daniel Boone / 19508 Winter Holiday',
  },
  {
    id: 'sch-mlk-inservice',
    dateIso: '2027-01-18',
    alertType: 'No School / Holiday',
    dismissalOrStartNote: 'MLK Jr. Day / In-Service',
    pickupOwner: 'Alyssa',
    notes: 'Confirm Aubree & Chase daytime plans if Chad has clinic',
  },
]

function parseSchoolAlertsWeb(raw?: string): SchoolAlertWeb[] {
  if (!raw) return DEFAULT_SCHOOL_ALERTS
  try {
    const parsed = JSON.parse(raw)
    const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.alerts) ? parsed.alerts : []
    const clean = arr
      .filter((a: any) => a && String(a.dateIso || '').trim())
      .map((a: any) => ({
        id: String(a.id || `sch-${Date.now()}`),
        dateIso: String(a.dateIso).trim(),
        alertType: String(a.alertType || 'Half-Day / Early Dismissal'),
        dismissalOrStartNote: String(a.dismissalOrStartNote || '11:30 AM Early Dismissal'),
        pickupOwner: String(a.pickupOwner || 'Alyssa'),
        notes: String(a.notes || ''),
      }))
      .sort((a: SchoolAlertWeb, b: SchoolAlertWeb) => a.dateIso.localeCompare(b.dateIso))
    return clean.length > 0 ? clean : DEFAULT_SCHOOL_ALERTS
  } catch {
    return DEFAULT_SCHOOL_ALERTS
  }
}

export function SchoolHalfDayAndClosureStripWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const today = todayIso()
  const alerts = useMemo(() => parseSchoolAlertsWeb(settings[SCHOOL_CLOSURE_STRIP_KEY]), [settings])
  const upcoming = useMemo(() => {
    const limit = parseLocalDate(today)
    limit.setDate(limit.getDate() + 21)
    const maxIso = toIsoDate(limit)
    return alerts.filter((a) => a.dateIso >= today && a.dateIso <= maxIso)
  }, [alerts, today])

  const [dateIso, setDateIso] = useState(today)
  const [alertType, setAlertType] = useState('Half-Day / Early Dismissal')
  const [note, setNote] = useState('11:30 AM Early Dismissal')
  const [owner, setOwner] = useState('Alyssa')

  const saveAlerts = async (next: SchoolAlertWeb[]) => {
    await onSaveSettings({
      [SCHOOL_CLOSURE_STRIP_KEY]: JSON.stringify({
        alerts: next.sort((a, b) => a.dateIso.localeCompare(b.dateIso)),
      }),
    })
  }

  return (
    <CollapsibleV64Card
      title="School Half-Day, Early-Dismissal & Snow Strip"
      subtitle="19508 school schedule exceptions & pickup owner (synced with Alyssa & Kia Deck)"
      badge={upcoming.length > 0 ? `${upcoming.length} Upcoming` : 'Normal Bell'}
      badgeAlert={upcoming.length > 0}
      icon={<Bell className="w-5 h-5" />}
      defaultOpen={upcoming.length > 0}
    >
      <div className="space-y-2">
        {alerts.slice(0, 8).map((a) => (
          <div
            key={a.id}
            className="rounded-2xl border border-[var(--border-subtle)] px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
          >
            <div>
              <p className="font-extrabold text-[var(--ink-primary)]">
                {a.dateIso} · {a.alertType}
              </p>
              <p className="text-[var(--ink-secondary)]">
                {a.dismissalOrStartNote} · Pickup: <span className="font-bold">{a.pickupOwner}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => saveAlerts(alerts.filter((x) => x.id !== a.id))}
              className="text-[var(--ink-secondary)] hover:text-red-600 p-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
        <input
          type="date"
          value={dateIso}
          onChange={(e) => setDateIso(e.target.value)}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2"
        />
        <select
          value={alertType}
          onChange={(e) => setAlertType(e.target.value)}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2"
        >
          <option value="Half-Day / Early Dismissal">Half-Day / Early Dismissal</option>
          <option value="No School / Holiday">No School / Holiday</option>
          <option value="2-Hour Delay / Snow">2-Hour Delay / Snow</option>
        </select>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="11:30 AM Dismissal"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2"
        />
        <select
          value={owner}
          onChange={(e) => setOwner(e.target.value)}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2"
        >
          <option value="Alyssa">Pickup: Alyssa</option>
          <option value="Chad">Pickup: Chad</option>
          <option value="Mom (Donna)">Pickup: Mom (Donna)</option>
        </select>
      </div>

      <button
        type="button"
        onClick={() =>
          saveAlerts([
            ...alerts,
            {
              id: `sch-${Date.now()}`,
              dateIso,
              alertType,
              dismissalOrStartNote: note.trim() || alertType,
              pickupOwner: owner,
              notes: '',
            },
          ])
        }
        className="w-full py-2.5 rounded-xl bg-forest-800 text-white text-xs font-extrabold hover:bg-forest-700"
      >
        Pin School Alert to Family Hub &amp; Alyssa iPhone
      </button>
    </CollapsibleV64Card>
  )
}

// ============================================================================
// 7. ANDROID AUTO MIRROR (PHASE 2) — ALL 51 CLINICS & INTER-OFFICE HOP DECK
// ============================================================================

export function AndroidAutoClinic51AndHopMirrorWebCard({
  clinics,
  settings,
  onSaveSettings,
}: {
  clinics: Clinic[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const [folder, setFolder] = useState<'hops' | 'home' | 'pa_travel' | 'de_md'>('hops')
  const rate = Number(settings.reimbRatePerMile) || DEFAULT_RATE_PER_MILE
  const deduct = Number(settings.reimbDeductionMiles) || DEFAULT_DEDUCTION_MILES

  const catalog = useMemo(() => {
    const sorted = [...clinics].sort((a, b) => a.one_way_miles - b.one_way_miles)
    const map = new Map(sorted.map((c) => [c.id, c]))
    const isDeMd = (c: Clinic) => /\b(DE|MD)\b/.test(c.address) || c.id.endsWith('-de') || c.id.endsWith('-md')
    const home = sorted.filter((c) => !isDeMd(c) && !isClinicReimbursable(c.id))
    const paTravel = sorted.filter((c) => !isDeMd(c) && isClinicReimbursable(c.id))
    const deMd = sorted.filter((c) => isDeMd(c))

    const hopPairs: [string, string][] = [
      ['exeter', 'wyomissing'],
      ['douglassville', 'pottstown'],
      ['exeter', 'west-lawn'],
      ['douglassville', 'king-of-prussia'],
      ['pottstown', 'oaks'],
      ['lancaster', 'york-pine-grove'],
    ]
    const hops = hopPairs
      .map(([fId, tId]) => {
        const f = map.get(fId)
        const t = map.get(tId)
        if (!f || !t) return null
        const mi = Math.round(Math.max(4.5, Math.abs(f.one_way_miles - t.one_way_miles) + 6.0) * 10) / 10
        return {
          from: f,
          to: t,
          miles: mi,
          usd: Math.round(mi * rate * 100) / 100,
        }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)

    return { home, paTravel, deMd, hops }
  }, [clinics, rate])

  const stampHop = async (fromId: string, toId: string, miles: number, toAddr: string) => {
    let existing: any[] = []
    try {
      const parsed = JSON.parse(settings[INTER_OFFICE_TRANSFER_LOG_KEY] || '{}')
      if (Array.isArray(parsed?.transfers)) existing = parsed.transfers
    } catch {
      existing = []
    }
    const next = [
      {
        id: `hop-${Date.now()}`,
        dateIso: todayIso(),
        fromClinicId: fromId,
        toClinicId: toId,
        transferMiles: miles,
        notes: 'Stamped via Kia Soul 51-Clinic Mirror',
      },
      ...existing,
    ]
    await onSaveSettings({ [INTER_OFFICE_TRANSFER_LOG_KEY]: JSON.stringify({ transfers: next }) })
    window.open(
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(toAddr)}`,
      '_blank',
      'noopener,noreferrer'
    )
  }

  return (
    <CollapsibleV64Card
      title="Android Auto Mirror (Phase 2) · 51-Clinic & Hop Deck"
      subtitle='Mirrors Tab 2 ("51 Clinics & Hops") on your 2023 Kia Soul 10.25" screen'
      badge={`${clinics.length} Clinics Live`}
      icon={<Car className="w-5 h-5" />}
    >
      <div className="rounded-3xl bg-[#0A1612] text-white p-5 space-y-3 border border-emerald-900/60">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['hops', `🔁 Split Hops (${catalog.hops.length})`],
              ['home', `🏠 Berks (${catalog.home.length})`],
              ['pa_travel', `🛣️ PA Travel (${catalog.paTravel.length})`],
              ['de_md', `🌎 DE & MD (${catalog.deMd.length})`],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFolder(k)}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors ${
                folder === k ? 'bg-gold-500 text-forest-950' : 'bg-[#132820] text-[#D5E6DC]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {folder === 'hops' ? (
          <div className="space-y-2">
            {catalog.hops.map((h) => (
              <div
                key={`${h.from.id}-${h.to.id}`}
                className="rounded-2xl bg-[#132820] px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <p className="font-extrabold text-white">
                    {h.from.name.split(' (')[0]} → {h.to.name.split(' (')[0]}
                  </p>
                  <p className="text-emerald-300">
                    {h.miles} mi · +${h.usd.toFixed(2)} (100% @ ${rate.toFixed(2)}/mi · $0 deduct)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => stampHop(h.from.id, h.to.id, h.miles, h.to.address || h.to.name)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-forest-700 hover:bg-forest-600 text-white font-extrabold shrink-0"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  Hop &amp; Route
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {(folder === 'home'
              ? catalog.home
              : folder === 'pa_travel'
                ? catalog.paTravel
                : catalog.deMd
            ).map((c) => {
              const reimb = computeReimbursementDollars(c.one_way_miles * 2, deduct, rate, c.id)
              return (
                <div
                  key={c.id}
                  className="rounded-2xl bg-[#132820] px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-extrabold text-white truncate">{c.name}</p>
                    <p className="text-[#D5E6DC] truncate">
                      {c.one_way_miles} mi (~{c.est_drive_minutes}m) · Reimb ${reimb.toFixed(2)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.address || c.name)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1.5 rounded-xl bg-forest-700 hover:bg-forest-600 text-white font-bold"
                    >
                      Route
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        if ('speechSynthesis' in window) {
                          window.speechSynthesis.cancel()
                          window.speechSynthesis.speak(
                            new SpeechSynthesisUtterance(
                              `Dermatology Partners ${c.name}, ${c.est_drive_minutes} minutes, reimbursement ${reimb.toFixed(2)} dollars.`
                            )
                          )
                        }
                      }}
                      className="p-1.5 rounded-xl border border-gold-400/40 text-gold-300"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </CollapsibleV64Card>
  )
}
