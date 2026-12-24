import { useMemo, useState } from 'react'
import {
  Backpack,
  Check,
  CheckCircle2,
  Edit3,
  MessageSquare,
  Plus,
  QrCode,
  Trash2,
  X,
} from 'lucide-react'
import type {
  Clinic,
  CouncilEvent,
  FamilyItem,
  MbSession,
  MeritBadge,
  Shift,
  TimeEntry,
} from '../types'
import {
  DEFAULT_DEDUCTION_MILES,
  DEFAULT_RATE_PER_MILE,
  computeReimbursableMiles,
  computeReimbursementDollars,
  daysBetween,
  decimalHours,
  formatTime12h,
  formatUsd,
  isClinicReimbursable,
  netWorkedSeconds,
  parseLocalDate,
  toIsoDate,
  todayIso,
} from '../utils/date'
import { RadialSvgGauge } from './VisualCraftCharts'
import { FrostedPill, PhotographicWebHero } from './Wave4PhotographicSuite'
import { IsoQrSvg } from './Wave6ScoutingProSuite'

// ============================================================================
// 0. FORWARD-ONLY + MANUAL MILEAGE REIMBURSEMENT ENGINE & CONTROLS
// ============================================================================

export const DEFAULT_REIMB_CUTOVER_ISO = '2026-12-20'
export const REIMB_MODE_AUTO_FROM_HERE = 'auto_from_here'
export const REIMB_MODE_MANUAL_ONLY = 'manual_only'

export interface ManualReimbursementEntry {
  id: string
  dateIso: string
  label: string
  reimbursableMiles: number
  payoutUsd: number
  notes: string
}

export interface ShiftReimbDecision {
  included: boolean
  reimbursableMiles: number
  payoutUsd: number
  statusBadge: string
  isPriorHistory: boolean
  isEligibleClinic: boolean
}

export interface ScopedReimbursementSummary {
  shiftReimbMiles: number
  shiftPayoutUsd: number
  manualReimbMiles: number
  manualPayoutUsd: number
  totalReimbMiles: number
  totalPayoutUsd: number
  totalActualCarMiles: number
  countedShiftCount: number
  manualEntryCount: number
}

export function parsePipeIds(raw?: string): Set<string> {
  if (!raw) return new Set()
  return new Set(
    raw
      .split('||')
      .map((s) => s.trim())
      .filter(Boolean)
  )
}

export function encodePipeIds(ids: Iterable<string>): string {
  return Array.from(new Set(ids))
    .filter(Boolean)
    .sort()
    .join('||')
}

export function parseManualReimbursements(rawJson?: string): ManualReimbursementEntry[] {
  if (!rawJson) return []
  try {
    const parsed = JSON.parse(rawJson)
    if (!Array.isArray(parsed)) return []
    return parsed
      .map((o, i) => ({
        id: String(o.id || `m-${i}`),
        dateIso: String(o.dateIso || todayIso()),
        label: String(o.label || 'Clinic Travel'),
        reimbursableMiles: Math.max(0, Number(o.reimbursableMiles) || 0),
        payoutUsd: Math.max(0, Number(o.payoutUsd) || 0),
        notes: String(o.notes || ''),
      }))
      .sort((a, b) => b.dateIso.localeCompare(a.dateIso))
  } catch {
    return []
  }
}

export function evaluateShiftReimbursement(
  shift: Shift,
  settings: Record<string, string>,
  deductionMiles = settings.reimbDeductionMiles !== undefined
    ? Number(settings.reimbDeductionMiles)
    : DEFAULT_DEDUCTION_MILES,
  ratePerMile = settings.reimbRatePerMile !== undefined
    ? Number(settings.reimbRatePerMile)
    : DEFAULT_RATE_PER_MILE
): ShiftReimbDecision {
  const splitOverrideEligible = Boolean(shift.notes && shift.notes.includes('[SPLIT_ELIGIBLE]'))
  const eligibleClinic = isClinicReimbursable(shift.clinic_id) || splitOverrideEligible
  if (!eligibleClinic) {
    return {
      included: false,
      reimbursableMiles: 0,
      payoutUsd: 0,
      statusBadge: 'Local $0',
      isPriorHistory: false,
      isEligibleClinic: false,
    }
  }

  const calcClinicId = splitOverrideEligible ? undefined : shift.clinic_id
  const potentialMi = computeReimbursableMiles(shift.round_trip_miles, deductionMiles, calcClinicId)
  const potentialUsd = computeReimbursementDollars(
    shift.round_trip_miles,
    deductionMiles,
    ratePerMile,
    calcClinicId
  )

  const mode = settings.reimbAutoMode || REIMB_MODE_AUTO_FROM_HERE
  const startDateIso =
    settings.reimbStartDateIso && settings.reimbStartDateIso.length >= 10
      ? settings.reimbStartDateIso
      : DEFAULT_REIMB_CUTOVER_ISO
  const legacyIds = parsePipeIds(settings.reimbLegacyPreV3IdsPipe)
  const createdFromHereIds = parsePipeIds(settings.reimbCreatedFromHereIdsPipe)
  const manualClaimIds = parsePipeIds(settings.reimbManualClaimShiftIdsPipe)
  const manualSkipIds = parsePipeIds(settings.reimbManualSkipShiftIdsPipe)

  if (manualSkipIds.has(shift.id)) {
    return {
      included: false,
      reimbursableMiles: 0,
      payoutUsd: 0,
      statusBadge: 'Skipped ($0)',
      isPriorHistory: false,
      isEligibleClinic: true,
    }
  }
  if (manualClaimIds.has(shift.id)) {
    return {
      included: true,
      reimbursableMiles: potentialMi,
      payoutUsd: potentialUsd,
      statusBadge: `Claimed ${formatUsd(potentialUsd)}`,
      isPriorHistory: false,
      isEligibleClinic: true,
    }
  }

  const isPrior = legacyIds.has(shift.id) || (shift.date < startDateIso && !createdFromHereIds.has(shift.id))
  if (isPrior) {
    return {
      included: false,
      reimbursableMiles: 0,
      payoutUsd: 0,
      statusBadge: 'Prior ($0)',
      isPriorHistory: true,
      isEligibleClinic: true,
    }
  }

  if (mode === REIMB_MODE_MANUAL_ONLY) {
    return {
      included: false,
      reimbursableMiles: 0,
      payoutUsd: 0,
      statusBadge: 'Tap +Claim',
      isPriorHistory: false,
      isEligibleClinic: true,
    }
  }

  return {
    included: true,
    reimbursableMiles: potentialMi,
    payoutUsd: potentialUsd,
    statusBadge: `Auto ${formatUsd(potentialUsd)}`,
    isPriorHistory: false,
    isEligibleClinic: true,
  }
}

export function toggleShiftClaimOverrideWeb(
  shift: Shift,
  settings: Record<string, string>
): { reimbManualClaimShiftIdsPipe: string; reimbManualSkipShiftIdsPipe: string } {
  const decision = evaluateShiftReimbursement(shift, settings)
  const claims = parsePipeIds(settings.reimbManualClaimShiftIdsPipe)
  const skips = parsePipeIds(settings.reimbManualSkipShiftIdsPipe)
  if (decision.included) {
    claims.delete(shift.id)
    skips.add(shift.id)
  } else {
    skips.delete(shift.id)
    claims.add(shift.id)
  }
  return {
    reimbManualClaimShiftIdsPipe: encodePipeIds(claims),
    reimbManualSkipShiftIdsPipe: encodePipeIds(skips),
  }
}

export function summarizeReimbursementScope(
  shifts: Shift[],
  settings: Record<string, string>,
  datePredicate: (dateIso: string) => boolean = () => true
): ScopedReimbursementSummary {
  const deduction =
    settings.reimbDeductionMiles !== undefined && !Number.isNaN(Number(settings.reimbDeductionMiles))
      ? Number(settings.reimbDeductionMiles)
      : DEFAULT_DEDUCTION_MILES
  const rate =
    settings.reimbRatePerMile !== undefined && !Number.isNaN(Number(settings.reimbRatePerMile))
      ? Number(settings.reimbRatePerMile)
      : DEFAULT_RATE_PER_MILE

  let shiftMi = 0
  let shiftUsd = 0
  let countedShifts = 0
  let carMiles = 0

  for (const s of shifts) {
    if (!datePredicate(s.date)) continue
    carMiles += s.round_trip_miles
    const dec = evaluateShiftReimbursement(s, settings, deduction, rate)
    if (dec.included) {
      shiftMi += dec.reimbursableMiles
      shiftUsd += dec.payoutUsd
      countedShifts += 1
    }
  }

  const manualList = parseManualReimbursements(settings.reimbManualEntriesJson).filter((m) =>
    datePredicate(m.dateIso)
  )
  const manualMi = manualList.reduce((acc, m) => acc + m.reimbursableMiles, 0)
  const manualUsd = manualList.reduce((acc, m) => acc + m.payoutUsd, 0)

  const r2 = (v: number) => Math.round(v * 100) / 100
  return {
    shiftReimbMiles: r2(shiftMi),
    shiftPayoutUsd: r2(shiftUsd),
    manualReimbMiles: r2(manualMi),
    manualPayoutUsd: r2(manualUsd),
    totalReimbMiles: r2(shiftMi + manualMi),
    totalPayoutUsd: r2(shiftUsd + manualUsd),
    totalActualCarMiles: r2(carMiles),
    countedShiftCount: countedShifts,
    manualEntryCount: manualList.length,
  }
}

export function ReimbursementForwardAndManualWebControls({
  clinics,
  settings,
  onSaveSettings,
  deductionMiles,
  ratePerMile,
  datePredicate,
}: {
  clinics: Clinic[]
  settings: Record<string, string>
  onSaveSettings?: (patch: Record<string, string>) => Promise<void>
  deductionMiles: number
  ratePerMile: number
  datePredicate: (dateIso: string) => boolean
}) {
  const mode = settings.reimbAutoMode || REIMB_MODE_AUTO_FROM_HERE
  const startDate = settings.reimbStartDateIso || DEFAULT_REIMB_CUTOVER_ISO
  const allManual = useMemo(
    () => parseManualReimbursements(settings.reimbManualEntriesJson),
    [settings.reimbManualEntriesJson]
  )
  const visibleManual = useMemo(
    () => allManual.filter((m) => datePredicate(m.dateIso)),
    [allManual, datePredicate]
  )

  const [showAdd, setShowAdd] = useState(false)
  const [dateDraft, setDateDraft] = useState(todayIso())
  const [labelDraft, setLabelDraft] = useState('')
  const [milesDraft, setMilesDraft] = useState('')
  const [usdDraft, setUsdDraft] = useState('')
  const [noteDraft, setNoteDraft] = useState('')

  const reimbClinics = useMemo(
    () => clinics.filter((c) => isClinicReimbursable(c.id)).slice(0, 8),
    [clinics]
  )

  if (!onSaveSettings) return null

  return (
    <div className="space-y-3 pt-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex p-1 rounded-xl bg-[var(--surface-muted)] text-xs">
          <button
            type="button"
            onClick={() => onSaveSettings({ reimbAutoMode: REIMB_MODE_AUTO_FROM_HERE })}
            className={`px-3 py-1 rounded-lg font-bold transition-colors ${
              mode === REIMB_MODE_AUTO_FROM_HERE
                ? 'bg-forest-800 text-white'
                : 'text-[var(--ink-secondary)]'
            }`}
          >
            Auto From Here ({startDate}+)
          </button>
          <button
            type="button"
            onClick={() => onSaveSettings({ reimbAutoMode: REIMB_MODE_MANUAL_ONLY })}
            className={`px-3 py-1 rounded-lg font-bold transition-colors ${
              mode === REIMB_MODE_MANUAL_ONLY
                ? 'bg-forest-800 text-white'
                : 'text-[var(--ink-secondary)]'
            }`}
          >
            Manual Only (Added By Me)
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-forest-800 hover:bg-forest-700 text-white text-xs font-extrabold"
        >
          <Plus className="w-3.5 h-3.5 text-gold-400" />
          Add Reimbursement
        </button>
      </div>

      <p className="text-[11px] text-[var(--ink-secondary)]">
        {mode === REIMB_MODE_MANUAL_ONLY
          ? 'Prior shifts ignored ($0) · counting only reimbursements you manually add or tap +Claim on.'
          : `Prior shifts before ${startDate} ignored ($0) · auto-counting new eligible travel shifts from here forward + manual entries.`}
      </p>

      {showAdd && (
        <div className="rounded-2xl surface-muted p-4 space-y-3 border border-[var(--border-subtle)]">
          <div className="flex flex-wrap gap-1.5">
            {reimbClinics.map((c) => {
              const rt = Number((c.one_way_miles * 2).toFixed(1))
              const netMi = computeReimbursableMiles(rt, deductionMiles, c.id)
              const usd = computeReimbursementDollars(rt, deductionMiles, ratePerMile, c.id)
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setLabelDraft(c.name)
                    setMilesDraft(netMi.toFixed(1))
                    setUsdDraft(usd.toFixed(2))
                  }}
                  className="px-2.5 py-1 rounded-full bg-[var(--surface-card)] border border-[var(--border-subtle)] text-[11px] font-bold hover:border-gold-500"
                >
                  {c.name} ({netMi.toFixed(1)} mi)
                </button>
              )
            })}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
            <input
              type="date"
              value={dateDraft}
              onChange={(e) => setDateDraft(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              placeholder="Clinic or trip label"
              value={labelDraft}
              onChange={(e) => setLabelDraft(e.target.value)}
              className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
            />
            <input
              type="number"
              step="0.1"
              placeholder="Reimb Mi"
              value={milesDraft}
              onChange={(e) => {
                setMilesDraft(e.target.value)
                const m = Number(e.target.value)
                if (!Number.isNaN(m) && m >= 0) setUsdDraft((m * ratePerMile).toFixed(2))
              }}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
            />
            <input
              type="number"
              step="0.01"
              placeholder="Payout $"
              value={usdDraft}
              onChange={(e) => setUsdDraft(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <input
              type="text"
              placeholder="Optional note (e.g. mid-day float hop)"
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={async () => {
                const mi = Math.max(0, Number(milesDraft) || 0)
                const usd = Math.max(0, Number(usdDraft) || mi * ratePerMile)
                if (mi <= 0 && usd <= 0) return
                const next: ManualReimbursementEntry[] = [
                  {
                    id: `m-${Date.now()}`,
                    dateIso: dateDraft || todayIso(),
                    label: labelDraft.trim() || 'Manual Clinic Mileage',
                    reimbursableMiles: mi,
                    payoutUsd: usd,
                    notes: noteDraft.trim(),
                  },
                  ...allManual,
                ]
                await onSaveSettings({ reimbManualEntriesJson: JSON.stringify(next) })
                setLabelDraft('')
                setMilesDraft('')
                setUsdDraft('')
                setNoteDraft('')
                setShowAdd(false)
              }}
              className="px-4 py-1.5 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
            >
              Save Entry
            </button>
          </div>
        </div>
      )}

      {visibleManual.length > 0 && (
        <div className="rounded-2xl surface-muted p-3 space-y-1.5">
          <div className="text-[11px] font-extrabold text-[var(--ink-secondary)]">
            Manual Reimbursements ({visibleManual.length})
          </div>
          {visibleManual.map((m) => (
            <div key={m.id} className="flex items-center justify-between gap-2 text-xs">
              <div className="truncate">
                <span className="font-bold">{m.dateIso} · {m.label}</span>
                <span className="text-[var(--ink-secondary)] ml-1.5">
                  ({m.reimbursableMiles.toFixed(1)} mi{m.notes ? ` · ${m.notes}` : ''})
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-mono font-bold">
                  {formatUsd(m.payoutUsd)}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onSaveSettings({
                      reimbManualEntriesJson: JSON.stringify(allManual.filter((x) => x.id !== m.id)),
                    })
                  }
                  className="text-[var(--ink-secondary)] hover:text-red-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ============================================================================
// 1. SCOUT MED-FORM (A/B/C), YPT RINGS & CAMPOUT LOADOUT DECK (WAVE 7.1)
// ============================================================================

const BASE_COMPLIANCE_RINGS = [
  { id: 'ypt-chad', title: 'YPT Training', holder: 'Chad', expiresIso: '', validityDays: 730 },
  { id: 'med-chad', title: 'Med Form A/B/C', holder: 'Chad', expiresIso: '', validityDays: 365 },
  { id: 'med-aubree', title: 'Med Form A/B/C', holder: 'Aubree', expiresIso: '', validityDays: 365 },
  { id: 'med-chase', title: 'Med Form A/B/C', holder: 'Chase', expiresIso: '', validityDays: 365 },
  { id: 'med-alyssa', title: 'Med Form A/B', holder: 'Alyssa', expiresIso: '', validityDays: 365 },
  { id: 'haz-wx', title: 'Hazardous Wx', holder: 'Chad', expiresIso: '', validityDays: 730 },
]

const SEASON_GEAR: Record<'tent' | 'winter' | 'summer', string[]> = {
  tent: [
    '3-Season Tent, Footprint & Stakes',
    'Rain Shell & Pack Cover',
    'CCMA Trail First-Aid & Tick Kit',
    '2L Water + Electrolytes',
    'Compass, Topo Map & Pocket Knife',
    'Blue Cards & Pen in Dry Bag',
  ],
  winter: [
    '0°F Sleeping Bag + Insulated Pad',
    'Wool Base Layers & Spare Socks',
    'CCMA Trauma & Blister First-Aid Kit',
    'Red-Beam Headlamp + Lithium Spares',
    'Insulated Nalgene + Hot Gear',
    'Signed Med Forms A/B/C Folder',
  ],
  summer: [
    'HMSR Footlocker & Mosquito Net',
    'Class A Uniform + Merit Badge Sash',
    'Swimmer Towel & Closed-Toe Shoes',
    'Sunscreen SPF 50 + Bug Spray',
    'CCMA Med-Kit & Hydration Packs',
    'Signed Part C Camp Physical',
  ],
}

export function ScoutMedComplianceAndCampoutWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const today = todayIso()
  const overrides = useMemo(() => {
    try {
      return settings.scouterComplianceRingsJson ? JSON.parse(settings.scouterComplianceRingsJson) : {}
    } catch {
      return {}
    }
  }, [settings.scouterComplianceRingsJson])

  const rings = useMemo(
    () =>
      BASE_COMPLIANCE_RINGS.map((r) => {
        const exp = typeof overrides[r.id] === 'string' && overrides[r.id].length >= 10 ? overrides[r.id] : r.expiresIso
        const isSet = exp.length >= 10
        const days = isSet ? daysBetween(today, exp) : 0
        return { ...r, expiresIso: exp, isSet, days }
      }),
    [overrides, today]
  )

  const [editingRingId, setEditingRingId] = useState<string | null>(null)
  const [ringDateDraft, setRingDateDraft] = useState('')
  const [season, setSeason] = useState<'tent' | 'winter' | 'summer'>('tent')
  const packed = useMemo(() => parsePipeIds(settings.campoutSeasonPackedPipe), [settings.campoutSeasonPackedPipe])
  const editingRing = rings.find((r) => r.id === editingRingId) || null

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 space-y-4 shadow-sm">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h3 className="text-base font-extrabold">Med Forms, YPT &amp; Campout Loadout Deck</h3>
          <p className="text-xs text-[var(--ink-secondary)]">
            Click any ring to enter or renew expiration · seasonal campout checklist
          </p>
        </div>
        <span className="px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-extrabold">
          {rings.filter((r) => r.isSet && r.days > 30).length}/{rings.length} SET
        </span>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 place-items-center">
        {rings.map((r) => {
          const stroke = !r.isSet
            ? 'text-slate-400'
            : r.days <= 30
              ? 'text-red-500'
              : r.days <= 90
                ? 'text-amber-500'
                : 'text-emerald-500'
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => {
                setEditingRingId(r.id)
                setRingDateDraft(r.expiresIso)
              }}
              title={r.isSet ? `Expires ${r.expiresIso} · Click to edit` : 'Click to enter expiration date'}
              className="flex flex-col items-center gap-1 hover:scale-105 transition-transform"
            >
              <RadialSvgGauge
                fraction={r.isSet ? Math.max(0.05, Math.min(1, r.days / r.validityDays)) : 0}
                centerPrimary={r.isSet ? `${r.days}d` : 'Set'}
                centerSecondary={r.holder}
                strokeColorClass={stroke}
                size={76}
              />
              <span className="text-[11px] font-semibold text-[var(--ink-secondary)] truncate max-w-[92px]">
                {r.title}
              </span>
            </button>
          )
        })}
      </div>

      {editingRing && (
        <div className="rounded-2xl surface-muted p-3.5 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold">
            {editingRing.holder} · {editingRing.title}:
          </span>
          <input
            type="date"
            value={ringDateDraft}
            onChange={(e) => setRingDateDraft(e.target.value)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1 text-xs"
          />
          <button
            type="button"
            onClick={() => {
              const d = parseLocalDate(today)
              d.setDate(d.getDate() + editingRing.validityDays)
              setRingDateDraft(toIsoDate(d))
            }}
            className="px-2.5 py-1 rounded-full border border-[var(--border-subtle)] font-semibold"
          >
            {editingRing.validityDays >= 700 ? '+2 Yrs from Today' : '+1 Yr from Today'}
          </button>
          <button
            type="button"
            onClick={async () => {
              const next = { ...overrides }
              if (ringDateDraft.trim()) next[editingRing.id] = ringDateDraft.trim()
              else delete next[editingRing.id]
              await onSaveSettings({ scouterComplianceRingsJson: JSON.stringify(next) })
              setEditingRingId(null)
            }}
            className="px-3 py-1 rounded-full bg-forest-800 text-white font-bold"
          >
            Save
          </button>
          {ringDateDraft && (
            <button
              type="button"
              onClick={async () => {
                const next = { ...overrides }
                delete next[editingRing.id]
                await onSaveSettings({ scouterComplianceRingsJson: JSON.stringify(next) })
                setEditingRingId(null)
              }}
              className="px-2.5 py-1 rounded-full text-red-600 font-semibold"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={() => setEditingRingId(null)}
            className="px-2 py-1 text-[var(--ink-secondary)]"
          >
            Cancel
          </button>
        </div>
      )}

      <div className="inline-flex p-1 rounded-xl bg-[var(--surface-muted)] text-xs">
        {(
          [
            ['tent', '3-Season Tent'],
            ['winter', 'Winter Cabin'],
            ['summer', 'HMSR Summer'],
          ] as const
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setSeason(k)}
            className={`px-3 py-1 rounded-lg font-bold transition-colors ${
              season === k ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {SEASON_GEAR[season].map((item) => {
          const key = `${season}:${item}`
          const on = packed.has(key)
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                const next = new Set(packed)
                if (on) next.delete(key)
                else next.add(key)
                onSaveSettings({ campoutSeasonPackedPipe: encodePipeIds(next) })
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                on
                  ? 'bg-forest-800 text-white'
                  : 'bg-[var(--surface-muted)] text-[var(--ink-primary)] hover:bg-forest-800/10'
              }`}
            >
              {on ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-gold-400" />
              ) : (
                <Backpack className="w-3.5 h-3.5 text-[var(--ink-secondary)]" />
              )}
              {item}
            </button>
          )
        })}
      </div>
    </section>
  )
}

// ============================================================================
// 2. BIWEEKLY PAY-PERIOD & MILEAGE "EXPECTED VS. PAID" AUDIT RING (WAVE 7.2)
// ============================================================================

export function BiweeklyPayAndMileageAuditWebCard({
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
  const [periodIdx, setPeriodIdx] = useState(0)
  const [editingRate, setEditingRate] = useState(false)
  const rate = Number(settings.ccmaHourlyRateUsd || settings.hourlyPayRate || 21.96) || 21.96
  const [rateDraft, setRateDraft] = useState(rate.toFixed(2))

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
      const regHrs = Math.round((Math.min(40, wk1Hrs) + Math.min(40, wk2Hrs)) * 100) / 100
      const otHrs = Math.round((Math.max(0, wk1Hrs - 40) + Math.max(0, wk2Hrs - 40)) * 100) / 100

      // Wave 10.1: FLSA non-worked Holiday / PTO / Sick hours pay straight-time ($21.96/hr) and never trigger 1.5x OT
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
      leaveHrs = Math.round(leaveHrs * 100) / 100
      const leavePayUsd = Math.round(leaveHrs * rate * 100) / 100
      const grossWages = Math.round((regHrs * rate + otHrs * rate * 1.5 + leavePayUsd) * 100) / 100

      const reimb = summarizeReimbursementScope(shifts, settings, (d) => d >= startIso && d <= endIso)
      const periodKey = `${startIso}_${endIso}`
      const paidSet = parsePipeIds(settings.paidBiweeklyPeriodsPipe)

      return {
        periodKey,
        label: `${labelPrefix} (${startIso.slice(5)}–${endIso.slice(5)})`,
        regHrs,
        otHrs,
        leaveHrs,
        grossWages,
        reimbMi: reimb.totalReimbMiles,
        reimbUsd: reimb.totalPayoutUsd,
        combinedUsd: Math.round((grossWages + reimb.totalPayoutUsd) * 100) / 100,
        paid: paidSet.has(periodKey),
      }
    }

    return [buildWindow(0, 'Current Biweekly'), buildWindow(-1, 'Prior Biweekly')]
  }, [rate, settings, shifts, timeEntries])

  const active = periods[periodIdx] || periods[0]

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 space-y-4 shadow-sm">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h3 className="text-base font-extrabold">Biweekly Pay &amp; Mileage Audit</h3>
          <p className="text-xs text-[var(--ink-secondary)]">
            Time Clock hours + forward/manual mileage check verification
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setRateDraft(rate > 0 ? rate.toFixed(2) : '')
            setEditingRate((v) => !v)
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border border-[var(--border-subtle)]"
        >
          <Edit3 className="w-3.5 h-3.5" />
          {rate > 0 ? `${formatUsd(rate)}/hr` : 'Set $/hr'}
        </button>
      </div>

      {editingRate && (
        <div className="flex items-center gap-2">
          <input
            type="number"
            step="0.25"
            placeholder="Enter $/hr"
            value={rateDraft}
            onChange={(e) => setRateDraft(e.target.value)}
            className="w-32 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-1.5 text-xs"
          />
          <button
            type="button"
            onClick={async () => {
              const nextVal = String(Math.max(0, Number(rateDraft) || 0))
              await onSaveSettings({ ccmaHourlyRateUsd: nextVal, hourlyPayRate: nextVal })
              setEditingRate(false)
            }}
            className="px-3 py-1.5 rounded-xl bg-forest-800 text-white text-xs font-bold"
          >
            Save Rate
          </button>
        </div>
      )}

      <div className="inline-flex p-1 rounded-xl bg-[var(--surface-muted)] text-xs">
        {periods.map((p, idx) => (
          <button
            key={p.periodKey}
            type="button"
            onClick={() => setPeriodIdx(idx)}
            className={`px-3 py-1 rounded-lg font-bold transition-colors ${
              periodIdx === idx ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-5">
        <RadialSvgGauge
          fraction={Math.max(0.06, Math.min(1, (active.regHrs + active.otHrs) / 80))}
          centerPrimary={formatUsd(active.combinedUsd)}
          centerSecondary={active.paid ? 'PAID ✓' : 'EXPECTED'}
          strokeColorClass={active.paid ? 'text-emerald-500' : 'text-amber-500'}
          size={104}
        />
        <div className="flex-1 min-w-[210px] space-y-2 text-xs">
          <div className="flex justify-between">
            <span className="text-[var(--ink-secondary)]">
              Gross Wages ({active.regHrs}h + {active.otHrs}h OT
              {active.leaveHrs > 0 ? ` + ${active.leaveHrs}h Leave` : ''})
            </span>
            <span className="font-mono font-extrabold">{formatUsd(active.grossWages)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--ink-secondary)]">
              Mileage Check ({active.reimbMi.toFixed(1)} reimb mi)
            </span>
            <span className="font-mono font-extrabold text-emerald-600 dark:text-emerald-400">
              {formatUsd(active.reimbUsd)}
            </span>
          </div>
          <div className="pt-1">
            <button
              type="button"
              onClick={() => {
                const paidSet = parsePipeIds(settings.paidBiweeklyPeriodsPipe)
                if (active.paid) paidSet.delete(active.periodKey)
                else paidSet.add(active.periodKey)
                onSaveSettings({ paidBiweeklyPeriodsPipe: encodePipeIds(paidSet) })
              }}
              className={`w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full text-xs font-extrabold transition-colors ${
                active.paid
                  ? 'bg-emerald-500 text-forest-950'
                  : 'bg-forest-800 hover:bg-forest-700 text-white'
              }`}
            >
              <Check className="w-3.5 h-3.5" />
              {active.paid ? 'Verified & Paid ✓ (Click to Undo)' : 'Mark Period Reimbursed & Paid'}
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}

// ============================================================================
// 3. TAP-TO-SCAN "FRONTIER SCOUTER & COUNSELOR PASS" (WAVE 7.3)
// ============================================================================

export function FrontierScouterQrPassWebButton({
  meritBadges,
  email = 'Geisty3@gmail.com',
}: {
  meritBadges: MeritBadge[]
  email?: string
}) {
  const [open, setOpen] = useState(false)
  const payload = `SCOUTER|Chad Geist|Frontier Dist UC & MBC (18 Badges)|Hawk Mtn #528|Open:Mon/Tue/Sat|${email}`

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-forest-800 hover:bg-forest-700 text-white text-xs font-extrabold shadow-sm"
      >
        <QrCode className="w-4 h-4 text-gold-400" />
        Frontier Scouter QR Pass
      </button>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-5 space-y-4 shadow-2xl">
            <div className="flex justify-end">
              <button type="button" onClick={() => setOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <PhotographicWebHero
              photoSrc={`${import.meta.env.BASE_URL}media/photo_hawk_mountain.jpg`}
              minHeightClass="min-h-[135px]"
            >
              <div className="flex items-center justify-between gap-2">
                <FrostedPill gold={false}>HAWK MOUNTAIN COUNCIL #528</FrostedPill>
                <FrostedPill>FRONTIER DISTRICT</FrostedPill>
              </div>
              <div>
                <h3 className="text-xl font-extrabold">Chad Geist</h3>
                <p className="text-xs text-white/90">
                  Unit Commissioner · 18-Badge Counselor · Open Mon / Tue / Sat
                </p>
              </div>
            </PhotographicWebHero>

            <div className="flex justify-center">
              <IsoQrSvg payload={payload} size={196} />
            </div>

            <div className="flex flex-wrap gap-1.5 justify-center">
              {meritBadges.map((b) => (
                <span
                  key={b.id}
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                    b.is_eagle
                      ? 'bg-forest-900 text-gold-300'
                      : 'bg-amber-500/15 text-[var(--ink-primary)]'
                  }`}
                >
                  {b.name}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  )
}

// ============================================================================
// 4. INTERACTIVE "TABLETOP VISUAL AIDS" FOR LIVE COUNSELING (WAVE 7.4)
// ============================================================================

const TABLETOP_DIAGRAMS = [
  {
    id: 'no-zones',
    badgeTitle: 'Truck Transportation',
    zones: [
      { title: 'Front No-Zone (20 ft)', callout: 'High hood blocks cars cutting in close — wait until the entire cab is visible in your rearview mirror.' },
      { title: 'Right Side (Wide 2-Lane)', callout: 'Largest blind spot! Tractor-trailers swing wide on right turns — never linger or pass on the right.' },
      { title: 'Left Side (Cab → Mid)', callout: "If you cannot see the CDL driver's face in their side mirror, they cannot see you." },
      { title: 'Rear No-Zone (200 ft)', callout: 'Zero rear-window view + air-brake lag requires a 4+ second following cushion.' },
    ],
  },
  {
    id: 'hurry-cases',
    badgeTitle: 'First Aid',
    zones: [
      { title: '1. Stopped Breathing', callout: 'Scene safe → Check responsiveness → Call 911/AED → Open airway & begin 30:2 CPR.' },
      { title: '2. Severe Bleeding', callout: 'Gloves on → Firm direct pressure with sterile gauze → High-and-tight tourniquet for arterial limb bleed.' },
      { title: '3. Internal Poisoning', callout: 'Identify container → Call 911 & Poison Control (800-222-1222) → Never induce vomiting unless directed.' },
      { title: '4. Heart Attack / Stroke', callout: 'Chest pressure or FAST stroke signs → Rapid 911 + AED ready + calm seated rest.' },
    ],
  },
  {
    id: 'polaris',
    badgeTitle: 'Astronomy',
    zones: [
      { title: 'Big Dipper Bowl', callout: 'Locate the 4 bowl stars and 3 handle stars of Ursa Major in the northern sky.' },
      { title: 'Merak & Dubhe Pointers', callout: 'Draw an imaginary line through the 2 outer bowl stars and project 5× their distance.' },
      { title: 'Polaris (True North)', callout: 'Sits within 1° of True North all year; altitude above horizon matches Birdsboro latitude (~40.3° N).' },
      { title: "Cassiopeia 'W' Check", callout: 'Sits directly opposite the Big Dipper across Polaris when low trees block the northern horizon.' },
    ],
  },
  {
    id: 'eprep-cycle',
    badgeTitle: 'Emergency Preparedness',
    zones: [
      { title: '1. Prevention', callout: 'Stop hazards early: smoke/CO detectors, safe camp stove fuel storage, weather checks.' },
      { title: '2. Protection', callout: 'Shield people in the moment: storm shelter plan, helmets, NOAA emergency alerts.' },
      { title: '3. Mitigation', callout: 'Reduce severity: 72-hr water/meds pack, sump battery backup, family contact card.' },
      { title: '4. Response', callout: 'Act calmly: patrol accountability roll-call, first-aid triage, safe evacuation.' },
      { title: '5. Recovery', callout: 'Restore & debrief: check on neighbors/Donna, restock 72-hr pack, update family plan.' },
    ],
  },
]

export function TabletopCounselingVisualAidsWebCard() {
  const [diagIdx, setDiagIdx] = useState(0)
  const [zoneIdx, setZoneIdx] = useState(0)
  const diag = TABLETOP_DIAGRAMS[diagIdx]
  const zone = diag.zones[zoneIdx] || diag.zones[0]

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 space-y-3.5 shadow-sm">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h3 className="text-base font-extrabold">Tabletop Counseling Visual Aids</h3>
          <p className="text-xs text-[var(--ink-secondary)]">
            Interactive diagrams to share with Scouts during live sessions (click diagram to cycle)
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {TABLETOP_DIAGRAMS.map((d, i) => (
            <button
              key={d.id}
              type="button"
              onClick={() => {
                setDiagIdx(i)
                setZoneIdx(0)
              }}
              className={`px-3 py-1 rounded-full text-xs font-extrabold transition-colors ${
                diagIdx === i
                  ? 'bg-forest-800 text-gold-300'
                  : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
              }`}
            >
              {d.badgeTitle}
            </button>
          ))}
        </div>
      </div>

      <div
        onClick={() => setZoneIdx((zoneIdx + 1) % diag.zones.length)}
        className="rounded-2xl bg-[#0A1912] p-3 flex items-center justify-center cursor-pointer select-none"
      >
        {diag.id === 'no-zones' ? (
          <svg viewBox="0 0 420 150" className="w-full max-w-md h-36">
            <rect x="295" y="49" width="85" height="52" rx="10" fill={zoneIdx === 0 ? '#EF4444AA' : '#F59E0B38'} />
            <rect x="115" y="96" width="175" height="44" rx="10" fill={zoneIdx === 1 ? '#EF4444AA' : '#F59E0B38'} />
            <rect x="145" y="10" width="115" height="38" rx="10" fill={zoneIdx === 2 ? '#EF4444AA' : '#F59E0B38'} />
            <rect x="18" y="51" width="90" height="48" rx="10" fill={zoneIdx === 3 ? '#EF4444AA' : '#F59E0B38'} />
            <rect x="115" y="56" width="132" height="36" rx="6" fill="#E2E8F0" />
            <rect x="251" y="58" width="38" height="32" rx="8" fill="#E3B65B" />
            <text x="181" y="78" textAnchor="middle" fill="#0F241A" fontSize="11" fontWeight="bold">53&apos; TRAILER</text>
          </svg>
        ) : diag.id === 'polaris' ? (
          <svg viewBox="0 0 420 150" className="w-full max-w-md h-36">
            <polyline
              points="60,108 102,96 140,92 180,96 190,122 240,118 245,86 180,96"
              fill="none"
              stroke="#94A3B888"
              strokeWidth="2.5"
            />
            <line x1="240" y1="118" x2="256" y2="22" stroke="#E3B65B" strokeWidth="2.5" strokeDasharray="7 6" />
            {[
              [60, 108], [102, 96], [140, 92], [180, 96], [190, 122], [240, 118], [245, 86],
            ].map(([x, y], idx) => (
              <circle key={idx} cx={x} cy={y} r={idx >= 5 ? 5.5 : 4} fill={idx >= 5 && zoneIdx === 1 ? '#E3B65B' : '#FFFFFF'} />
            ))}
            <circle cx="256" cy="22" r={zoneIdx === 2 ? 9 : 7} fill="#E3B65B" />
            <text x="272" y="26" fill="#F3CE7A" fontSize="11" fontWeight="bold">Polaris (True North)</text>
          </svg>
        ) : (
          <div className="flex items-center gap-3 py-6 flex-wrap justify-center">
            {diag.zones.map((z, idx) => (
              <span
                key={z.title}
                className={`px-3.5 py-2 rounded-2xl text-xs font-extrabold transition-all ${
                  idx === zoneIdx
                    ? 'bg-gold-400 text-forest-950 scale-105'
                    : 'bg-forest-900/80 text-white/75 border border-white/15'
                }`}
              >
                {z.title}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {diag.zones.map((z, idx) => (
          <button
            key={z.title}
            type="button"
            onClick={() => setZoneIdx(idx)}
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
              idx === zoneIdx
                ? 'bg-amber-500/20 text-amber-800 dark:text-gold-300'
                : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
            }`}
          >
            {z.title}
          </button>
        ))}
      </div>

      <div className="rounded-2xl surface-muted p-3 text-xs text-[var(--ink-primary)]">
        {zone.callout}
      </div>
    </section>
  )
}

// ============================================================================
// 5. EVENING "CLINIC-TO-SIDELINE HANDOFF RADAR" (WAVE 7.5)
// ============================================================================

export function EveningClinicToSidelineHandoffWebCard({
  shifts,
  clinics,
  mbSessions,
  councilEvents,
  familyItems,
  alyssaPhone = '',
}: {
  shifts: Shift[]
  clinics: Clinic[]
  mbSessions: MbSession[]
  councilEvents: CouncilEvent[]
  familyItems: FamilyItem[]
  alyssaPhone?: string
}) {
  const alerts = useMemo(() => {
    const clinicMap = new Map(clinics.map((c) => [c.id, c]))
    const today = todayIso()
    const maxDate = parseLocalDate(today)
    maxDate.setDate(maxDate.getDate() + 10)
    const maxIso = toIsoDate(maxDate)

    const toMins = (hhmm: string) => {
      const [h, m] = hhmm.slice(0, 5).split(':').map(Number)
      return (h || 0) * 60 + (m || 0)
    }
    const fmt24 = (mins: number) => {
      const m = ((mins % 1440) + 1440) % 1440
      return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
    }

    return shifts
      .filter((s) => s.date >= today && s.date <= maxIso)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((sh) => {
        const clinic = clinicMap.get(sh.clinic_id)
        if (!clinic) return null
        const homeMins = toMins(sh.end_time) + clinic.est_drive_minutes
        const home24 = fmt24(homeMins)

        const cands: { start24: string; title: string }[] = []
        mbSessions
          .filter((m) => m.date === sh.date)
          .forEach((m) => cands.push({ start24: m.start_time, title: `MB Session (${m.scout_name})` }))
        councilEvents
          .filter((c) => c.date === sh.date)
          .forEach((c) => cands.push({ start24: c.time || '19:00', title: c.title }))
        familyItems
          .filter((f) => !f.completed && f.due_date === sh.date)
          .forEach((f) => cands.push({ start24: '17:45', title: `${f.lane}: ${f.title}` }))

        const dow = parseLocalDate(sh.date).getDay()
        if (dow === 3 && !cands.some((c) => c.title.toLowerCase().includes('roundtable'))) {
          cands.push({ start24: '19:00', title: 'Frontier District Roundtable' })
        }
        if (dow === 4 && !cands.some((c) => c.title.toLowerCase().includes('scout'))) {
          cands.push({ start24: '18:30', title: 'Thursday Scouts Night' })
        }

        const evening = cands
          .filter((c) => toMins(c.start24) >= 15 * 60)
          .sort((a, b) => toMins(a.start24) - toMins(b.start24))[0]
        if (!evening) return null

        const buffer = toMins(evening.start24) - homeMins
        const severity = buffer < 0 ? 'OVERLAP' : buffer <= 35 ? 'TIGHT' : 'COMFORTABLE'
        const sms = `Hey! Wrapping at ${clinic.name} at ${formatTime12h(sh.end_time)} (${sh.date}) — ETA home ~${formatTime12h(home24)} before ${evening.title} at ${formatTime12h(evening.start24)} (${buffer >= 0 ? `${buffer}m window` : `${-buffer}m overlap`}).`
        return {
          id: sh.id,
          dateIso: sh.date,
          clinicName: clinic.name,
          home24,
          evTitle: evening.title,
          evStart24: evening.start24,
          buffer,
          severity,
          sms,
        }
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
  }, [clinics, councilEvents, familyItems, mbSessions, shifts])

  if (alerts.length === 0) return null
  const tightCount = alerts.filter((a) => a.severity !== 'COMFORTABLE').length

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 space-y-3 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-extrabold">Clinic → Evening Handoff Radar</h3>
          <p className="text-xs text-[var(--ink-secondary)]">
            Compares clinic drive-home ETA against evening Scout &amp; sideline start times
          </p>
        </div>
        <span
          className={`px-3 py-1 rounded-full text-[11px] font-extrabold ${
            tightCount > 0
              ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
              : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          {tightCount > 0 ? `${tightCount} TIGHT` : 'ALL CLEAR'}
        </span>
      </div>

      <div className="space-y-2">
        {alerts.slice(0, 3).map((a) => (
          <div
            key={a.id}
            className="rounded-2xl surface-muted p-3 flex flex-wrap items-center justify-between gap-2"
          >
            <div>
              <div className="text-xs font-extrabold">
                {a.dateIso.slice(5)} · {a.clinicName} → {a.evTitle}
              </div>
              <div
                className={`text-[11px] font-bold ${
                  a.severity === 'OVERLAP'
                    ? 'text-red-600 dark:text-red-400'
                    : a.severity === 'TIGHT'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                Home ETA {formatTime12h(a.home24)} vs {formatTime12h(a.evStart24)} (
                {a.buffer >= 0 ? `+${a.buffer}m buffer` : `${a.buffer}m overlap`})
              </div>
            </div>
            <a
              href={`sms:${alyssaPhone}?body=${encodeURIComponent(a.sms)}`}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[11px] font-bold"
            >
              <MessageSquare className="w-3 h-3" />
              Alyssa SMS
            </a>
          </div>
        ))}
      </div>
    </section>
  )
}

// ============================================================================
// 6. 2023 & 2016 KIA SOUL "REIMBURSEMENT VS. REAL CAR COST" GAUGE (WAVE 7.6)
// ============================================================================

export function KiaMarginVsCostWebCard({
  vehicleName,
  reimbSummary,
  scopeLabel,
  mpg = 31,
  gasPriceUsd = 3.29,
}: {
  vehicleName: string
  reimbSummary: ScopedReimbursementSummary
  scopeLabel: string
  mpg?: number
  gasPriceUsd?: number
}) {
  const carMi = reimbSummary.totalActualCarMiles
  const gallons = Math.round((carMi / Math.max(12, mpg)) * 100) / 100
  const fuelUsd = Math.round(gallons * gasPriceUsd * 100) / 100
  const wearUsd = Math.round(carMi * 0.045 * 100) / 100
  const totalCost = Math.round((fuelUsd + wearUsd) * 100) / 100
  const net = Math.round((reimbSummary.totalPayoutUsd - totalCost) * 100) / 100
  const maxBar = Math.max(reimbSummary.totalPayoutUsd, totalCost, 1)

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 space-y-3.5 shadow-sm">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h3 className="text-base font-extrabold">{vehicleName} · Payout vs. Real Car Cost</h3>
          <p className="text-xs text-[var(--ink-secondary)]">
            {scopeLabel} · {carMi.toFixed(1)} car mi ({gallons} gal @ {mpg} MPG)
          </p>
        </div>
        <span
          className={`px-3 py-1 rounded-full text-xs font-mono font-extrabold ${
            net >= 0
              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
              : 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
          }`}
        >
          {net >= 0 ? '+' : ''}
          {formatUsd(net)} NET
        </span>
      </div>

      <div className="space-y-2.5 text-xs">
        <div className="space-y-1">
          <div className="flex justify-between font-bold">
            <span>Mileage Reimbursement Earned</span>
            <span className="font-mono text-emerald-600 dark:text-emerald-400">
              {formatUsd(reimbSummary.totalPayoutUsd)}
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all"
              style={{ width: `${Math.max(4, Math.min(100, (reimbSummary.totalPayoutUsd / maxBar) * 100))}%` }}
            />
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between">
            <span className="text-[var(--ink-secondary)]">
              Est. Fuel ({formatUsd(fuelUsd)}) + Oil/Tire Wear ({formatUsd(wearUsd)})
            </span>
            <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
              {formatUsd(totalCost)}
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
            <div
              className="h-full rounded-full bg-amber-500 transition-all"
              style={{ width: `${Math.max(4, Math.min(100, (totalCost / maxBar) * 100))}%` }}
            />
          </div>
        </div>
      </div>
    </section>
  )
}
