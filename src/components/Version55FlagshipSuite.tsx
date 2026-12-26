import { useMemo, useState } from 'react'
import {
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  DollarSign,
  Plus,
  Receipt,
  Trash2,
  TrendingUp,
} from 'lucide-react'
import type { Shift, TimeEntry, Vehicle } from '../types'
import {
  DEFAULT_HOURLY_RATE_USD,
  DEFAULT_RATE_PER_MILE,
  formatUsd,
  mondayOfWeekIso,
  netWorkedSeconds,
  parseLocalDate,
  toIsoDate,
  todayIso,
} from '../utils/date'
import { summarizeReimbursementScope } from './Wave7FlagshipSuite'
import { parseKiaCompliance } from './Version53FlagshipSuite'

function cleanV55Token(raw: string): string {
  return raw.replace(/\|/g, '/').replace(/;;/g, ';').replace(/[\r\n]/g, ' ').trim()
}

function addDaysIso(baseIso: string, delta: number): string {
  const d = parseLocalDate(baseIso)
  d.setDate(d.getDate() + delta)
  return toIsoDate(d)
}

function CollapsibleV55Card({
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
// 1. WORK -> PAY: PAY-RATE HISTORY & EFFECTIVE-DATE RAISE LEDGER WEB CARD
// ============================================================================

const PAY_RATE_HISTORY_KEY = 'v55PayRateHistory'

interface PayRateRecordWire {
  id: string
  effectiveDateIso: string
  hourlyRateUsd: number
  note: string
}

const DEFAULT_PAY_BASELINE: PayRateRecordWire = {
  id: 'base-2196',
  effectiveDateIso: '2026-01-01',
  hourlyRateUsd: DEFAULT_HOURLY_RATE_USD,
  note: 'Travel CCMA Baseline Rate ($21.96/hr · 1.5x OT $32.94/hr)',
}

function parsePayRateHistory(raw?: string): PayRateRecordWire[] {
  if (!raw || !raw.trim()) return [DEFAULT_PAY_BASELINE]
  const out: PayRateRecordWire[] = []
  for (const row of raw.split(';;')) {
    const p = row.split('|')
    const rate = parseFloat(p[2] || '')
    if (p.length >= 4 && p[1] && rate > 0) {
      out.push({
        id: p[0] || crypto.randomUUID(),
        effectiveDateIso: p[1].trim(),
        hourlyRateUsd: Math.round(rate * 100) / 100,
        note: p[3] || '',
      })
    }
  }
  out.sort((a, b) => a.effectiveDateIso.localeCompare(b.effectiveDateIso))
  return out.length > 0 ? out : [DEFAULT_PAY_BASELINE]
}

function encodePayRateHistory(items: PayRateRecordWire[]): string {
  return [...items]
    .sort((a, b) => a.effectiveDateIso.localeCompare(b.effectiveDateIso))
    .map((r) =>
      [
        cleanV55Token(r.id),
        cleanV55Token(r.effectiveDateIso),
        r.hourlyRateUsd.toFixed(2),
        cleanV55Token(r.note),
      ].join('|')
    )
    .join(';;')
}

function resolveRateForDateWeb(dateIso: string, records: PayRateRecordWire[]): number {
  const sorted = [...records].sort((a, b) => a.effectiveDateIso.localeCompare(b.effectiveDateIso))
  let active = sorted[0]?.hourlyRateUsd || DEFAULT_HOURLY_RATE_USD
  for (const r of sorted) {
    if (r.effectiveDateIso <= dateIso) active = r.hourlyRateUsd
  }
  return active
}

export function PayRateHistoryRaiseLedgerWebCard({
  timeEntries,
  settings,
  onSaveSettings,
}: {
  timeEntries: TimeEntry[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const today = todayIso()
  const yearPrefix = `${today.slice(0, 4)}-`
  const records = useMemo(() => parsePayRateHistory(settings[PAY_RATE_HISTORY_KEY]), [settings])

  const [effDate, setEffDate] = useState(today)
  const [newRate, setNewRate] = useState('')
  const [newNote, setNewNote] = useState('Annual Merit / Float Raise')

  const audit = useMemo(() => {
    const activeToday = resolveRateForDateWeb(today, records)
    const nowMs = Date.now()
    const yearEntries = [...timeEntries]
      .filter((e) => e.date.startsWith(yearPrefix))
      .sort((a, b) => a.date.localeCompare(b.date) || a.clock_in_time.localeCompare(b.clock_in_time))

    const byWeek = new Map<string, TimeEntry[]>()
    for (const e of yearEntries) {
      const wk = mondayOfWeekIso(e.date)
      const list = byWeek.get(wk) || []
      list.push(e)
      byWeek.set(wk, list)
    }

    let totalHrs = 0
    let totalOtHrs = 0
    let totalGross = 0
    for (const weekList of byWeek.values()) {
      let running = 0
      for (const e of weekList) {
        const hrs = netWorkedSeconds(e, nowMs) / 3600
        const rate = resolveRateForDateWeb(e.date, records)
        const otInShift = Math.max(0, running + hrs - 40) - Math.max(0, running - 40)
        const regInShift = Math.max(0, hrs - otInShift)
        totalHrs += hrs
        totalOtHrs += otInShift
        totalGross += regInShift * rate + otInShift * rate * 1.5
        running += hrs
      }
    }

    return {
      activeToday,
      activeOt: Math.round(activeToday * 1.5 * 100) / 100,
      totalHrs,
      totalOtHrs,
      totalGross,
    }
  }, [records, timeEntries, today, yearPrefix])

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    const parsed = parseFloat(newRate)
    if (!parsed || parsed <= 0) return
    const next = [
      ...records,
      {
        id: crypto.randomUUID(),
        effectiveDateIso: effDate || today,
        hourlyRateUsd: Math.round(parsed * 100) / 100,
        note: newNote.trim(),
      },
    ].sort((a, b) => a.effectiveDateIso.localeCompare(b.effectiveDateIso))
    const activeNow = resolveRateForDateWeb(today, next)
    await onSaveSettings({
      [PAY_RATE_HISTORY_KEY]: encodePayRateHistory(next),
      hourlyPayRate: activeNow.toFixed(2),
      ccmaHourlyRateUsd: activeNow.toFixed(2),
    })
    setNewRate('')
  }

  return (
    <CollapsibleV55Card
      title="Pay-Rate History & Effective-Date Raise Ledger"
      subtitle={`Active: ${formatUsd(audit.activeToday)}/hr (1.5x OT ${formatUsd(audit.activeOt)}/hr) — preserves historical shifts`}
      badge={`${formatUsd(audit.activeToday)}/hr`}
      defaultOpen={false}
    >
      <div className="p-3.5 rounded-2xl bg-[var(--surface-muted)] space-y-1 text-xs">
        <div className="text-[11px] font-extrabold text-gold-600 dark:text-gold-400 uppercase flex items-center gap-1.5">
          <TrendingUp className="w-3.5 h-3.5" />
          {today.slice(0, 4)} YTD Effective-Date Pay Audit
        </div>
        <p className="font-bold text-[var(--ink-primary)]">
          {audit.totalHrs.toFixed(2)} hrs worked ({audit.totalOtHrs.toFixed(2)}h OT) →{' '}
          {formatUsd(audit.totalGross)} gross
        </p>
        <p className="text-[var(--ink-secondary)]">
          Shifts before an effective date stay locked at their historical rate; shifts on/after automatically calculate at the new rate.
        </p>
      </div>

      <div className="space-y-2">
        {records.map((r) => (
          <div
            key={r.id}
            className="p-3 rounded-2xl bg-[var(--surface-muted)] flex items-center justify-between gap-3 text-xs"
          >
            <div>
              <p className="font-bold text-[var(--ink-primary)]">
                Effective {r.effectiveDateIso} · {formatUsd(r.hourlyRateUsd)}/hr (OT{' '}
                {formatUsd(r.hourlyRateUsd * 1.5)}/hr)
              </p>
              {r.note && <p className="text-[var(--ink-secondary)]">{r.note}</p>}
            </div>
            {records.length > 1 && (
              <button
                type="button"
                onClick={async () => {
                  const next = records.filter((x) => x.id !== r.id)
                  const activeNow = resolveRateForDateWeb(today, next)
                  await onSaveSettings({
                    [PAY_RATE_HISTORY_KEY]: encodePayRateHistory(next),
                    hourlyPayRate: activeNow.toFixed(2),
                    ccmaHourlyRateUsd: activeNow.toFixed(2),
                  })
                }}
                className="p-1.5 text-[var(--ink-secondary)] hover:text-red-600"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>

      <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 border-t border-[var(--border-subtle)]">
        <input
          type="date"
          value={effDate}
          onChange={(e) => setEffDate(e.target.value)}
          className="px-3 py-2 rounded-xl surface-card border text-xs"
        />
        <input
          type="number"
          step="0.01"
          value={newRate}
          onChange={(e) => setNewRate(e.target.value)}
          placeholder="New $/hr"
          className="px-3 py-2 rounded-xl surface-card border text-xs"
        />
        <input
          value={newNote}
          onChange={(e) => setNewNote(e.target.value)}
          placeholder="Raise / differential note"
          className="px-3 py-2 rounded-xl surface-card border text-xs"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-bold"
        >
          <Plus className="w-3.5 h-3.5 text-gold-400" />
          Add Rate
        </button>
      </form>
    </CollapsibleV55Card>
  )
}

// ============================================================================
// 2. WORK -> PAY: MILEAGE CHECK DEPOSIT MATCHER WEB CARD
// ============================================================================

const MILEAGE_DEPOSITS_KEY = 'v55MileageDeposits'

interface MileageClaimWire {
  id: string
  periodLabel: string
  submittedDateIso: string
  claimedMiles: number
  expectedUsd: number
  status: string
  depositedDateIso: string
  depositedUsd: number
}

function parseMileageClaims(raw?: string): MileageClaimWire[] {
  if (!raw || !raw.trim()) return []
  return raw
    .split(';;')
    .map((r) => r.split('|'))
    .filter((p) => p.length >= 8 && p[1])
    .map((p) => ({
      id: p[0] || crypto.randomUUID(),
      periodLabel: p[1],
      submittedDateIso: p[2],
      claimedMiles: parseFloat(p[3] || '0') || 0,
      expectedUsd: parseFloat(p[4] || '0') || 0,
      status: p[5] || 'Submitted',
      depositedDateIso: p[6] || '',
      depositedUsd: parseFloat(p[7] || '0') || 0,
    }))
}

function encodeMileageClaims(items: MileageClaimWire[]): string {
  return items
    .map((r) =>
      [
        cleanV55Token(r.id),
        cleanV55Token(r.periodLabel),
        cleanV55Token(r.submittedDateIso),
        r.claimedMiles.toFixed(1),
        r.expectedUsd.toFixed(2),
        cleanV55Token(r.status),
        cleanV55Token(r.depositedDateIso),
        r.depositedUsd.toFixed(2),
      ].join('|')
    )
    .join(';;')
}

export function MileageDepositMatcherWebCard({
  shifts,
  settings,
  onSaveSettings,
}: {
  shifts: Shift[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const today = todayIso()
  const monthPrefix = today.slice(0, 7)
  const allReimb = useMemo(() => summarizeReimbursementScope(shifts, settings), [shifts, settings])
  const monthReimb = useMemo(
    () => summarizeReimbursementScope(shifts, settings, (d) => d.startsWith(monthPrefix)),
    [shifts, settings, monthPrefix]
  )
  const claims = useMemo(() => parseMileageClaims(settings[MILEAGE_DEPOSITS_KEY]), [settings])

  const [periodLabel, setPeriodLabel] = useState(`${monthPrefix} Mileage Claim`)
  const [claimedMiles, setClaimedMiles] = useState(monthReimb.totalReimbMiles.toFixed(1))
  const [expectedUsd, setExpectedUsd] = useState(monthReimb.totalPayoutUsd.toFixed(2))
  const [depDrafts, setDepDrafts] = useState<Record<string, string>>({})

  const pendingUsd = claims
    .filter((c) => c.status !== 'Deposited')
    .reduce((s, c) => s + c.expectedUsd, 0)
  const depositedActual = claims
    .filter((c) => c.status === 'Deposited')
    .reduce((s, c) => s + c.depositedUsd, 0)
  const depositedExpected = claims
    .filter((c) => c.status === 'Deposited')
    .reduce((s, c) => s + c.expectedUsd, 0)
  const unsubmittedUsd = Math.max(0, allReimb.totalPayoutUsd - (pendingUsd + depositedExpected))

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!periodLabel.trim()) return
    const created: MileageClaimWire = {
      id: crypto.randomUUID(),
      periodLabel: periodLabel.trim(),
      submittedDateIso: today,
      claimedMiles: parseFloat(claimedMiles) || 0,
      expectedUsd: parseFloat(expectedUsd) || 0,
      status: 'Submitted',
      depositedDateIso: '',
      depositedUsd: 0,
    }
    await onSaveSettings({
      [MILEAGE_DEPOSITS_KEY]: encodeMileageClaims([created, ...claims]),
    })
  }

  return (
    <CollapsibleV55Card
      title="Mileage Check Deposit Matcher"
      subtitle={`Pending: ${formatUsd(pendingUsd)} · Deposited: ${formatUsd(depositedActual)}`}
      badge={pendingUsd > 0 ? 'Pending Check' : 'Reconciled ✓'}
      defaultOpen={false}
    >
      <div className="p-3.5 rounded-2xl bg-[var(--surface-muted)] text-xs space-y-1">
        <div className="text-[11px] font-extrabold text-gold-600 dark:text-gold-400 uppercase flex items-center gap-1.5">
          <DollarSign className="w-3.5 h-3.5" />
          Submitted vs. Deposited ($0.76/mi · -6.9 mi RT)
        </div>
        <p className="font-bold text-[var(--ink-primary)]">
          Unsubmitted Ledger Balance: {formatUsd(unsubmittedUsd)} · Variance:{' '}
          {formatUsd(depositedActual - depositedExpected)}
        </p>
      </div>

      <div className="space-y-2">
        {claims.map((c) => {
          const variance = c.depositedUsd - c.expectedUsd
          return (
            <div key={c.id} className="p-3 rounded-2xl bg-[var(--surface-muted)] space-y-2 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-extrabold text-[var(--ink-primary)]">
                    {c.periodLabel} · {c.status.toUpperCase()}
                  </p>
                  <p className="text-[var(--ink-secondary)]">
                    Submitted {c.submittedDateIso} · {c.claimedMiles.toFixed(1)} mi → Expected{' '}
                    {formatUsd(c.expectedUsd)}
                  </p>
                  {c.status === 'Deposited' && (
                    <p
                      className={`font-bold ${
                        Math.abs(variance) < 0.05 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600'
                      }`}
                    >
                      Deposited {c.depositedDateIso}: {formatUsd(c.depositedUsd)} (Variance{' '}
                      {formatUsd(variance)})
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onSaveSettings({
                      [MILEAGE_DEPOSITS_KEY]: encodeMileageClaims(
                        claims.filter((x) => x.id !== c.id)
                      ),
                    })
                  }
                  className="p-1.5 text-[var(--ink-secondary)] hover:text-red-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              {c.status !== 'Deposited' && (
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="0.01"
                    value={depDrafts[c.id] ?? c.expectedUsd.toFixed(2)}
                    onChange={(e) => setDepDrafts((p) => ({ ...p, [c.id]: e.target.value }))}
                    className="w-32 px-2.5 py-1.5 rounded-xl surface-card border text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const depAmt = parseFloat(depDrafts[c.id] ?? '') || c.expectedUsd
                      onSaveSettings({
                        [MILEAGE_DEPOSITS_KEY]: encodeMileageClaims(
                          claims.map((x) =>
                            x.id === c.id
                              ? {
                                  ...x,
                                  status: 'Deposited',
                                  depositedDateIso: today,
                                  depositedUsd: depAmt,
                                }
                              : x
                          )
                        ),
                      })
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-forest-800 text-white text-xs font-bold"
                  >
                    <Check className="w-3.5 h-3.5 text-gold-400" />
                    Mark Deposited
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>

      <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 border-t border-[var(--border-subtle)]">
        <input
          value={periodLabel}
          onChange={(e) => setPeriodLabel(e.target.value)}
          placeholder="Claim Label"
          className="px-3 py-2 rounded-xl surface-card border text-xs sm:col-span-2"
        />
        <input
          type="number"
          step="0.1"
          value={claimedMiles}
          onChange={(e) => {
            setClaimedMiles(e.target.value)
            const mi = parseFloat(e.target.value)
            if (!Number.isNaN(mi)) {
              const rate = parseFloat(settings.reimbRatePerMile || '') || DEFAULT_RATE_PER_MILE
              setExpectedUsd((mi * rate).toFixed(2))
            }
          }}
          placeholder="Net Miles"
          className="px-3 py-2 rounded-xl surface-card border text-xs"
        />
        <div className="flex gap-2">
          <input
            type="number"
            step="0.01"
            value={expectedUsd}
            onChange={(e) => setExpectedUsd(e.target.value)}
            placeholder="Expected $"
            className="w-24 px-2.5 py-2 rounded-xl surface-card border text-xs"
          />
          <button
            type="submit"
            className="flex-1 px-3 py-2 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-bold"
          >
            Log
          </button>
        </div>
      </form>
    </CollapsibleV55Card>
  )
}

// ============================================================================
// 3. DRIVING: TRUE DUAL-KIA COST-PER-MILE & $0.76 MARGIN ANALYZER WEB CARD
// ============================================================================

const KIA_COST_ASSUMPTIONS_KEY = 'v55KiaCostAssumptions'

interface KiaCostWire {
  vehicleId: string
  monthlyIns: number
  annualRegInsp: number
  oilChangeUsd: number
  tireMaintPerMi: number
  fallbackMpg: number
  fallbackGas: number
}

function defaultKiaCost(vid: string): KiaCostWire {
  return vid.includes('2016')
    ? {
        vehicleId: vid,
        monthlyIns: 95,
        annualRegInsp: 135,
        oilChangeUsd: 68,
        tireMaintPerMi: 0.04,
        fallbackMpg: 28,
        fallbackGas: 3.19,
      }
    : {
        vehicleId: vid,
        monthlyIns: 118,
        annualRegInsp: 135,
        oilChangeUsd: 75,
        tireMaintPerMi: 0.035,
        fallbackMpg: 31,
        fallbackGas: 3.19,
      }
}

function parseKiaCosts(raw?: string): Record<string, KiaCostWire> {
  if (!raw || !raw.trim()) return {}
  const out: Record<string, KiaCostWire> = {}
  for (const row of raw.split(';;')) {
    const p = row.split('|')
    if (p.length >= 7 && p[0]) {
      const def = defaultKiaCost(p[0])
      out[p[0]] = {
        vehicleId: p[0],
        monthlyIns: parseFloat(p[1]) || def.monthlyIns,
        annualRegInsp: parseFloat(p[2]) || def.annualRegInsp,
        oilChangeUsd: parseFloat(p[3]) || def.oilChangeUsd,
        tireMaintPerMi: parseFloat(p[4]) || def.tireMaintPerMi,
        fallbackMpg: Math.max(10, parseFloat(p[5]) || def.fallbackMpg),
        fallbackGas: Math.max(1, parseFloat(p[6]) || def.fallbackGas),
      }
    }
  }
  return out
}

function encodeKiaCosts(map: Record<string, KiaCostWire>): string {
  return Object.values(map)
    .map((a) =>
      [
        cleanV55Token(a.vehicleId),
        a.monthlyIns.toFixed(2),
        a.annualRegInsp.toFixed(2),
        a.oilChangeUsd.toFixed(2),
        a.tireMaintPerMi.toFixed(3),
        a.fallbackMpg.toFixed(1),
        a.fallbackGas.toFixed(2),
      ].join('|')
    )
    .join(';;')
}

export function DualKiaTrueCostAnalyzerWebCard({
  vehicles,
  shifts,
  activeVehicleId,
  settings,
  onSaveSettings,
}: {
  vehicles: Vehicle[]
  shifts: Shift[]
  activeVehicleId: string
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const ratePerMile = parseFloat(settings.reimbRatePerMile || '') || DEFAULT_RATE_PER_MILE
  const costMap = useMemo(() => parseKiaCosts(settings[KIA_COST_ASSUMPTIONS_KEY]), [settings])
  const compMap = useMemo(() => parseKiaCompliance(settings.v53PaKiaCompliance), [settings])

  const breakdowns = useMemo(() => {
    const today = todayIso()
    const winStart = addDaysIso(today, -27)
    return vehicles.map((v) => {
      const cfg = costMap[v.id] || defaultKiaCost(v.id)
      const miles28d = shifts
        .filter((s) => s.vehicle_id === v.id && s.date >= winStart && s.date <= today)
        .reduce((acc, s) => acc + s.round_trip_miles, 0)
      const weekly = Math.max(
        50,
        compMap[v.id]?.weeklyMiles ||
          (miles28d >= 40 ? Math.ceil(miles28d / 4) : v.id.includes('2016') ? 140 : 310)
      )
      const annualMi = weekly * 52
      const fuelPerMi = cfg.fallbackGas / cfg.fallbackMpg
      const oilPerMi = cfg.oilChangeUsd / Math.max(2500, v.oil_interval_miles)
      const fixedPerMi = (cfg.monthlyIns * 12 + cfg.annualRegInsp) / annualMi
      const variablePerMi = fuelPerMi + oilPerMi + cfg.tireMaintPerMi
      const allInPerMi = variablePerMi + fixedPerMi
      return {
        v,
        cfg,
        annualMi,
        fuelPerMi,
        oilPerMi,
        fixedPerMi,
        variablePerMi,
        allInPerMi,
        netVariable: ratePerMile - variablePerMi,
        netAllIn: ratePerMile - allInPerMi,
      }
    })
  }, [vehicles, shifts, costMap, compMap, ratePerMile])

  const activeB = breakdowns.find((b) => b.v.id === activeVehicleId) || breakdowns[0]
  const [sfMonthly, setSfMonthly] = useState(String(activeB?.cfg.monthlyIns ?? 118))
  const [regInspYr, setRegInspYr] = useState(String(activeB?.cfg.annualRegInsp ?? 135))
  const [oilUsd, setOilUsd] = useState(String(activeB?.cfg.oilChangeUsd ?? 75))

  return (
    <CollapsibleV55Card
      title="True Dual-Kia Cost-Per-Mile & $0.76 Margin Analyzer"
      subtitle={
        activeB
          ? `Variable $${activeB.variablePerMi.toFixed(2)}/mi · All-In $${activeB.allInPerMi.toFixed(2)}/mi → +$${activeB.netVariable.toFixed(2)}/mi marginal`
          : 'Fuel + Grease/Oil + Tires + State Farm + PA Reg/Insp'
      }
      badge={activeB ? `+$${activeB.netVariable.toFixed(2)}/mi` : 'Dual-Kia'}
      defaultOpen={false}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {breakdowns.map((b) => {
          const isSel = b.v.id === activeVehicleId
          return (
            <div
              key={b.v.id}
              className={`rounded-2xl p-4 space-y-1.5 text-xs ${
                isSel ? 'bg-forest-900 text-white' : 'surface-muted'
              }`}
            >
              <p className={`font-extrabold ${isSel ? 'text-gold-300' : ''}`}>
                {b.v.name} (~{b.cfg.fallbackMpg} MPG · ~{b.annualMi.toLocaleString()} mi/yr)
              </p>
              <p className={isSel ? 'text-forest-100/90' : 'text-[var(--ink-secondary)]'}>
                Fuel ${b.fuelPerMi.toFixed(3)} + Grease/Oil ${b.oilPerMi.toFixed(3)} + Tires $
                {b.cfg.tireMaintPerMi.toFixed(3)} = ${b.variablePerMi.toFixed(3)}/mi variable
              </p>
              <p className={isSel ? 'text-forest-100/90' : 'text-[var(--ink-secondary)]'}>
                Fixed State Farm + PA Reg/Insp: ${b.fixedPerMi.toFixed(3)}/mi → All-In: $
                {b.allInPerMi.toFixed(3)}/mi
              </p>
              <p className={`font-bold ${isSel ? 'text-gold-300' : 'text-forest-700 dark:text-gold-400'}`}>
                Vs ${ratePerMile.toFixed(2)}/mi Reimb: +${b.netVariable.toFixed(3)}/mi marginal (+$
                {b.netAllIn.toFixed(3)}/mi all-in)
              </p>
            </div>
          )
        })}
      </div>

      {activeB && (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end pt-2 border-t border-[var(--border-subtle)]">
          <label className="text-xs font-semibold space-y-1">
            <span>State Farm $/mo</span>
            <input
              type="number"
              step="0.01"
              value={sfMonthly}
              onChange={(e) => setSfMonthly(e.target.value)}
              className="w-full px-3 py-2 rounded-xl surface-card border text-xs"
            />
          </label>
          <label className="text-xs font-semibold space-y-1">
            <span>PA Reg + Insp $/yr</span>
            <input
              type="number"
              step="0.01"
              value={regInspYr}
              onChange={(e) => setRegInspYr(e.target.value)}
              className="w-full px-3 py-2 rounded-xl surface-card border text-xs"
            />
          </label>
          <label className="text-xs font-semibold space-y-1">
            <span>Grease &amp; Oil $</span>
            <input
              type="number"
              step="0.01"
              value={oilUsd}
              onChange={(e) => setOilUsd(e.target.value)}
              className="w-full px-3 py-2 rounded-xl surface-card border text-xs"
            />
          </label>
          <button
            type="button"
            onClick={() => {
              const next = {
                ...costMap,
                [activeB.v.id]: {
                  ...activeB.cfg,
                  monthlyIns: parseFloat(sfMonthly) || activeB.cfg.monthlyIns,
                  annualRegInsp: parseFloat(regInspYr) || activeB.cfg.annualRegInsp,
                  oilChangeUsd: parseFloat(oilUsd) || activeB.cfg.oilChangeUsd,
                },
              }
              void onSaveSettings({ [KIA_COST_ASSUMPTIONS_KEY]: encodeKiaCosts(next) })
            }}
            className="px-4 py-2.5 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
          >
            Save Cost Inputs
          </button>
        </div>
      )}
    </CollapsibleV55Card>
  )
}

// ============================================================================
// 4. FAMILY: KIDS' SPORTS, BAND & SCOUTING DUES / FUNDRAISER TRACKER WEB CARD
// ============================================================================

const KIDS_DUES_KEY = 'v55KidsDuesLedger'
const DUES_PROGRAMS = ['Scouting', 'Softball', 'Marching Band', 'Baseball', 'BICYFL Football']

export interface KidDuesWire {
  id: string
  kidKey: string
  programTag: string
  title: string
  dueDateIso: string
  grossFeeUsd: number
  fundraiserCreditUsd: number
  amountPaidUsd: number
}

export function parseKidsDues(raw?: string): KidDuesWire[] {
  if (!raw || !raw.trim()) return []
  return raw
    .split(';;')
    .map((r) => r.split('|'))
    .filter((p) => p.length >= 8 && p[3])
    .map((p) => ({
      id: p[0] || crypto.randomUUID(),
      kidKey: p[1] || 'aubree',
      programTag: p[2] || 'Scouting',
      title: p[3],
      dueDateIso: p[4] || '',
      grossFeeUsd: parseFloat(p[5] || '0') || 0,
      fundraiserCreditUsd: parseFloat(p[6] || '0') || 0,
      amountPaidUsd: parseFloat(p[7] || '0') || 0,
    }))
}

function encodeKidsDues(items: KidDuesWire[]): string {
  return items
    .map((d) =>
      [
        cleanV55Token(d.id),
        cleanV55Token(d.kidKey),
        cleanV55Token(d.programTag),
        cleanV55Token(d.title),
        cleanV55Token(d.dueDateIso),
        d.grossFeeUsd.toFixed(2),
        d.fundraiserCreditUsd.toFixed(2),
        d.amountPaidUsd.toFixed(2),
      ].join('|')
    )
    .join(';;')
}

export function KidsDuesAndFundraiserWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const items = useMemo(() => parseKidsDues(settings[KIDS_DUES_KEY]), [settings])
  const openTotal = items.reduce(
    (sum, i) => sum + Math.max(0, i.grossFeeUsd - i.fundraiserCreditUsd - i.amountPaidUsd),
    0
  )

  const [kidKey, setKidKey] = useState<'aubree' | 'chase'>('aubree')
  const [programTag, setProgramTag] = useState(DUES_PROGRAMS[0])
  const [title, setTitle] = useState('')
  const [dueDate, setDueDate] = useState(addDaysIso(todayIso(), 14))
  const [grossFee, setGrossFee] = useState('')
  const [fundraiser, setFundraiser] = useState('0')
  const [paid, setPaid] = useState('0')

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    const created: KidDuesWire = {
      id: crypto.randomUUID(),
      kidKey,
      programTag,
      title: title.trim(),
      dueDateIso: dueDate,
      grossFeeUsd: parseFloat(grossFee) || 0,
      fundraiserCreditUsd: parseFloat(fundraiser) || 0,
      amountPaidUsd: parseFloat(paid) || 0,
    }
    await onSaveSettings({ [KIDS_DUES_KEY]: encodeKidsDues([created, ...items]) })
    setTitle('')
    setGrossFee('')
  }

  return (
    <CollapsibleV55Card
      title="Kids' Sports, Band & Scouting Dues / Fundraisers"
      subtitle="Aubree & Chase registration fees, camp dues & fundraiser credits (Synced with Alyssa)"
      badge={openTotal > 0 ? `${formatUsd(openTotal)} Due` : 'All Clear ✓'}
      defaultOpen={false}
    >
      {items.length === 0 ? (
        <p className="text-xs text-[var(--ink-secondary)]">
          Track Aubree&apos;s Scouting / Softball / Marching Band dues and Chase&apos;s Scouting / Baseball / BICYFL fees alongside popcorn, hoagie, or booster fundraiser credits.
        </p>
      ) : (
        <div className="space-y-2">
          {items.map((item) => {
            const rem = Math.max(0, item.grossFeeUsd - item.fundraiserCreditUsd - item.amountPaidUsd)
            return (
              <div
                key={item.id}
                className="p-3 rounded-2xl bg-[var(--surface-muted)] flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="text-[10px] font-extrabold text-gold-600 dark:text-gold-400 uppercase">
                    {item.kidKey === 'chase' ? 'CHASE' : 'AUBREE'} · {item.programTag}
                    {item.dueDateIso ? ` · Due ${item.dueDateIso}` : ''}
                  </div>
                  <p className="font-bold text-[var(--ink-primary)]">{item.title}</p>
                  <p className="text-[var(--ink-secondary)]">
                    Fee {formatUsd(item.grossFeeUsd)} − Fundraiser{' '}
                    {formatUsd(item.fundraiserCreditUsd)} − Paid {formatUsd(item.amountPaidUsd)} ={' '}
                    <span className="font-bold text-[var(--ink-primary)]">{formatUsd(rem)} left</span>
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {rem > 0.009 && (
                    <button
                      type="button"
                      onClick={() =>
                        onSaveSettings({
                          [KIDS_DUES_KEY]: encodeKidsDues(
                            items.map((x) =>
                              x.id === item.id
                                ? {
                                    ...x,
                                    amountPaidUsd: Math.max(
                                      0,
                                      x.grossFeeUsd - x.fundraiserCreditUsd
                                    ),
                                  }
                                : x
                            )
                          ),
                        })
                      }
                      className="px-2.5 py-1 rounded-full bg-forest-800 text-white text-[11px] font-bold"
                    >
                      Paid ✓
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onSaveSettings({
                        [KIDS_DUES_KEY]: encodeKidsDues(items.filter((x) => x.id !== item.id)),
                      })
                    }
                    className="p-1.5 text-[var(--ink-secondary)] hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <form onSubmit={handleAdd} className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <select
            value={kidKey}
            onChange={(e) => setKidKey(e.target.value as 'aubree' | 'chase')}
            className="px-3 py-2 rounded-xl surface-card border text-xs font-bold"
          >
            <option value="aubree">Aubree</option>
            <option value="chase">Chase</option>
          </select>
          <select
            value={programTag}
            onChange={(e) => setProgramTag(e.target.value)}
            className="px-3 py-2 rounded-xl surface-card border text-xs"
          >
            {DUES_PROGRAMS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Dues / Camp / Uniform item"
            className="px-3 py-2 rounded-xl surface-card border text-xs"
          />
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="px-3 py-2 rounded-xl surface-card border text-xs"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <input
            type="number"
            step="0.01"
            value={grossFee}
            onChange={(e) => setGrossFee(e.target.value)}
            placeholder="Total Fee $"
            className="px-3 py-2 rounded-xl surface-card border text-xs"
          />
          <input
            type="number"
            step="0.01"
            value={fundraiser}
            onChange={(e) => setFundraiser(e.target.value)}
            placeholder="Fundraiser Credit $"
            className="px-3 py-2 rounded-xl surface-card border text-xs"
          />
          <input
            type="number"
            step="0.01"
            value={paid}
            onChange={(e) => setPaid(e.target.value)}
            placeholder="Paid $"
            className="px-3 py-2 rounded-xl surface-card border text-xs"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-bold"
          >
            <Plus className="w-3.5 h-3.5 text-gold-400" />
            Save Dues Item
          </button>
        </div>
      </form>
    </CollapsibleV55Card>
  )
}

// ============================================================================
// 5. SCOUTING: VOLUNTEER RECEIPT & $0.14/MI TAX VAULT WEB CARD
// ============================================================================

const SCOUTING_RECEIPTS_KEY = 'v55ScoutingReceipts'
const RECEIPT_CATS = [
  'Merit Badge Supplies',
  'Campout & Unit Support',
  'Commissioner & Roundtable',
  'Uniform & Training',
]

interface ScoutingReceiptWire {
  id: string
  dateIso: string
  category: string
  vendor: string
  amountUsd: number
  notes: string
}

function parseScoutingReceipts(raw?: string): ScoutingReceiptWire[] {
  if (!raw || !raw.trim()) return []
  return raw
    .split(';;')
    .map((r) => r.split('|'))
    .filter((p) => p.length >= 6 && p[3])
    .map((p) => ({
      id: p[0] || crypto.randomUUID(),
      dateIso: p[1],
      category: p[2] || 'Merit Badge Supplies',
      vendor: p[3],
      amountUsd: parseFloat(p[4] || '0') || 0,
      notes: p[5] || '',
    }))
}

function encodeScoutingReceipts(items: ScoutingReceiptWire[]): string {
  return items
    .map((r) =>
      [
        cleanV55Token(r.id),
        cleanV55Token(r.dateIso),
        cleanV55Token(r.category),
        cleanV55Token(r.vendor),
        r.amountUsd.toFixed(2),
        cleanV55Token(r.notes),
      ].join('|')
    )
    .join(';;')
}

export function ScoutingVolunteerReceiptVaultWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const today = todayIso()
  const year = today.slice(0, 4)
  const receipts = useMemo(() => parseScoutingReceipts(settings[SCOUTING_RECEIPTS_KEY]), [settings])

  const charitableMiles = useMemo(() => {
    try {
      const arr = JSON.parse(settings.scoutingTaxTripsJson || '[]')
      if (!Array.isArray(arr)) return 0
      return arr
        .filter((t) => String(t.dateIso || '').startsWith(`${year}-`))
        .reduce((s, t) => s + (Number(t.roundTripMiles) || 0), 0)
    } catch {
      return 0
    }
  }, [settings.scoutingTaxTripsJson, year])

  const receiptsYtd = receipts
    .filter((r) => r.dateIso.startsWith(`${year}-`))
    .reduce((s, r) => s + r.amountUsd, 0)
  const combinedUsd = receiptsYtd + charitableMiles * 0.14

  const [rDate, setRDate] = useState(today)
  const [rCat, setRCat] = useState(RECEIPT_CATS[0])
  const [rVendor, setRVendor] = useState('')
  const [rAmt, setRAmt] = useState('')
  const [rNotes, setRNotes] = useState('')
  const [copied, setCopied] = useState(false)

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    const amt = parseFloat(rAmt)
    if (!rVendor.trim() || !amt || amt <= 0) return
    const created: ScoutingReceiptWire = {
      id: crypto.randomUUID(),
      dateIso: rDate || today,
      category: rCat,
      vendor: rVendor.trim(),
      amountUsd: amt,
      notes: rNotes.trim(),
    }
    await onSaveSettings({
      [SCOUTING_RECEIPTS_KEY]: encodeScoutingReceipts([created, ...receipts]),
    })
    setRVendor('')
    setRAmt('')
    setRNotes('')
  }

  return (
    <CollapsibleV55Card
      title="Scouting Volunteer Receipt & $0.14/mi Tax Vault"
      subtitle={`${year} Charitable Mileage (${charitableMiles.toFixed(1)} mi) + Out-of-Pocket Receipts`}
      badge={formatUsd(combinedUsd)}
      defaultOpen={false}
    >
      <div className="p-3.5 rounded-2xl bg-[var(--surface-muted)] text-xs space-y-1">
        <div className="text-[11px] font-extrabold text-gold-600 dark:text-gold-400 uppercase flex items-center gap-1.5">
          <Receipt className="w-3.5 h-3.5" />
          {year} IRS Volunteer Out-of-Pocket Summary
        </div>
        <p className="font-bold text-[var(--ink-primary)]">
          Receipts: {formatUsd(receiptsYtd)} + Mileage ({charitableMiles.toFixed(1)} mi @ $0.14):{' '}
          {formatUsd(charitableMiles * 0.14)} = {formatUsd(combinedUsd)}
        </p>
      </div>

      {receipts.length > 0 && (
        <div className="space-y-2">
          {receipts.map((r) => (
            <div
              key={r.id}
              className="p-3 rounded-2xl bg-[var(--surface-muted)] flex items-center justify-between gap-3 text-xs"
            >
              <div>
                <div className="text-[10px] font-extrabold text-gold-600 dark:text-gold-400 uppercase">
                  {r.dateIso} · {r.category}
                </div>
                <p className="font-bold text-[var(--ink-primary)]">
                  {r.vendor} — {formatUsd(r.amountUsd)}
                </p>
                {r.notes && <p className="text-[var(--ink-secondary)]">{r.notes}</p>}
              </div>
              <button
                type="button"
                onClick={() =>
                  onSaveSettings({
                    [SCOUTING_RECEIPTS_KEY]: encodeScoutingReceipts(
                      receipts.filter((x) => x.id !== r.id)
                    ),
                  })
                }
                className="p-1.5 text-[var(--ink-secondary)] hover:text-red-600"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={() => {
          const lines = [
            `SCOUTING AMERICA VOLUNTEER TAX DEDUCTION SUMMARY (${year})`,
            `Charitable Mileage: ${charitableMiles.toFixed(1)} mi @ $0.14/mi = ${formatUsd(charitableMiles * 0.14)}`,
            `Unreimbursed Volunteer Receipts: ${formatUsd(receiptsYtd)}`,
            `COMBINED VOLUNTEER DEDUCTION: ${formatUsd(combinedUsd)}`,
            ...receipts
              .filter((r) => r.dateIso.startsWith(`${year}-`))
              .map((r) => `• ${r.dateIso} | ${r.category} | ${r.vendor} | ${formatUsd(r.amountUsd)}`),
          ].join('\n')
          navigator.clipboard?.writeText(lines)
          setCopied(true)
          setTimeout(() => setCopied(false), 1800)
        }}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full surface-card border text-xs font-bold"
      >
        {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
        {copied ? 'Copied Tax Summary!' : `Copy ${year} Tax Summary`}
      </button>

      <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-2 border-t border-[var(--border-subtle)]">
        <input
          type="date"
          value={rDate}
          onChange={(e) => setRDate(e.target.value)}
          className="px-2.5 py-2 rounded-xl surface-card border text-xs"
        />
        <select
          value={rCat}
          onChange={(e) => setRCat(e.target.value)}
          className="px-2.5 py-2 rounded-xl surface-card border text-xs"
        >
          {RECEIPT_CATS.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <input
          value={rVendor}
          onChange={(e) => setRVendor(e.target.value)}
          placeholder="Supply / Scout Shop item"
          className="px-2.5 py-2 rounded-xl surface-card border text-xs"
        />
        <input
          value={rNotes}
          onChange={(e) => setRNotes(e.target.value)}
          placeholder="Purpose note"
          className="px-2.5 py-2 rounded-xl surface-card border text-xs"
        />
        <div className="flex gap-1.5">
          <input
            type="number"
            step="0.01"
            value={rAmt}
            onChange={(e) => setRAmt(e.target.value)}
            placeholder="$"
            className="w-20 px-2.5 py-2 rounded-xl surface-card border text-xs"
          />
          <button
            type="submit"
            className="flex-1 px-3 py-2 rounded-xl bg-forest-800 text-white text-xs font-bold"
          >
            Add
          </button>
        </div>
      </form>
    </CollapsibleV55Card>
  )
}

// ============================================================================
// 6. TODAY & PAY: BIWEEKLY PAYDAY, KIDS' DUES & STATE FARM / PA RADAR WEB CARD
// ============================================================================

const PAYDAY_ANCHOR_KEY = 'v55PaydayAnchorIso'

export function BiweeklyPaydayAndRenewalRadarWebCard({
  vehicles,
  settings,
  onSaveSettings,
}: {
  vehicles: Vehicle[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const today = todayIso()
  const anchorIso = (settings[PAYDAY_ANCHOR_KEY] || '2026-12-18').trim() || '2026-12-18'

  const markers = useMemo(() => {
    const todayDate = parseLocalDate(today)
    const todayMs = todayDate.getTime()
    const anchorDate = parseLocalDate(anchorIso)
    const out: { dateIso: string; daysLeft: number; kind: string; title: string; detail: string }[] = []

    const diffDays = Math.round((todayMs - anchorDate.getTime()) / 86400000)
    const kStart = Math.floor(diffDays / 14) - 1
    for (let k = kStart; k <= kStart + 8; k++) {
      const pIso = addDaysIso(anchorIso, k * 14)
      const dLeft = Math.round((parseLocalDate(pIso).getTime() - todayMs) / 86400000)
      if (dLeft >= 0 && dLeft <= 65) {
        out.push({
          dateIso: pIso,
          daysLeft: dLeft,
          kind: 'PAYDAY',
          title: 'Dermatology Partners Biweekly Payday',
          detail: 'Verify hours ($21.96/hr) & mileage deposit ($0.76/mi)',
        })
      }
    }

    for (const d of parseKidsDues(settings[KIDS_DUES_KEY])) {
      const rem = Math.max(0, d.grossFeeUsd - d.fundraiserCreditUsd - d.amountPaidUsd)
      if (rem > 0.009 && d.dueDateIso) {
        const dLeft = Math.round((parseLocalDate(d.dueDateIso).getTime() - todayMs) / 86400000)
        if (dLeft >= -7 && dLeft <= 65) {
          out.push({
            dateIso: d.dueDateIso,
            daysLeft: dLeft,
            kind: 'KIDS DUES',
            title: `${d.kidKey === 'chase' ? 'Chase' : 'Aubree'} · ${d.title} (${d.programTag})`,
            detail: `${formatUsd(rem)} remaining due`,
          })
        }
      }
    }

    const compMap = parseKiaCompliance(settings.v53PaKiaCompliance)
    for (const v of vehicles) {
      const is2023 = v.id === 'kia-2023'
      const cfg = compMap[v.id]
      const carrier = cfg?.insuranceCarrierCycle || (is2023 ? 'State Farm (Monthly)' : 'State Farm')
      const insEff = cfg?.insuranceEffectiveIso || (is2023 ? '2026-08-28' : '')
      const insExp = cfg?.insuranceSixMonthExpiresIso || (is2023 ? '2027-02-28' : '')
      const regExp = cfg?.regExpiresIso || (is2023 ? '2027-09-30' : '')
      const inspYm = cfg?.inspectionYm || (is2023 ? '2027-10' : v.inspection_due?.slice(0, 7) || '')

      if (carrier.toLowerCase().includes('monthly') && insEff) {
        const billDay = Number(insEff.slice(8, 10)) || 28
        for (let m = 0; m <= 2; m++) {
          const dt = new Date(todayDate.getFullYear(), todayDate.getMonth() + m, 1)
          const maxDay = new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate()
          dt.setDate(Math.min(billDay, maxDay))
          const bIso = toIsoDate(dt)
          const dLeft = Math.round((parseLocalDate(bIso).getTime() - todayMs) / 86400000)
          if (dLeft >= 0 && dLeft <= 65) {
            out.push({
              dateIso: bIso,
              daysLeft: dLeft,
              kind: 'STATE FARM',
              title: `${v.name} · State Farm Monthly Renewal`,
              detail: carrier,
            })
          }
        }
      }

      if (insExp) {
        const dLeft = Math.round((parseLocalDate(insExp).getTime() - todayMs) / 86400000)
        if (dLeft >= -7 && dLeft <= 120) {
          out.push({
            dateIso: insExp,
            daysLeft: dLeft,
            kind: 'STATE FARM 6-MO',
            title: `${v.name} · State Farm 6-Month Policy Expires`,
            detail: `Effective ${insEff} → Expires ${insExp}`,
          })
        }
      }

      if (regExp) {
        const dLeft = Math.round((parseLocalDate(regExp).getTime() - todayMs) / 86400000)
        if (dLeft >= -14 && dLeft <= 365) {
          out.push({
            dateIso: regExp,
            daysLeft: dLeft,
            kind: 'PA REGISTRATION',
            title: `${v.name} · PA Vehicle Registration Expires`,
            detail: `Valid ${cfg?.regValidFromIso || '2026-10-09'} → ${regExp}`,
          })
        }
      }

      if (/^20\d{2}-\d{2}$/.test(inspYm)) {
        const [yy, mm] = inspYm.split('-').map(Number)
        const endIso = toIsoDate(new Date(yy, mm, 0))
        const dLeft = Math.round((parseLocalDate(endIso).getTime() - todayMs) / 86400000)
        if (dLeft >= -14 && dLeft <= 365) {
          out.push({
            dateIso: endIso,
            daysLeft: dLeft,
            kind: 'PA INSPECTION',
            title: `${v.name} · PA Safety & Emissions Due (${inspYm})`,
            detail: `Due ${inspYm}`,
          })
        }
      }
    }

    out.sort((a, b) => a.dateIso.localeCompare(b.dateIso))
    return out
  }, [today, anchorIso, settings, vehicles])

  const nextPayday = markers.find((m) => m.kind === 'PAYDAY')

  return (
    <CollapsibleV55Card
      title="Biweekly Payday, Dues & State Farm / PA Radar"
      subtitle={
        nextPayday
          ? `Next Payday: ${nextPayday.dateIso} (in ${nextPayday.daysLeft}d)`
          : 'Biweekly Paydays, Kids Dues & PA Renewals'
      }
      badge={nextPayday ? `Payday ${nextPayday.daysLeft}d` : `${markers.length} Markers`}
      defaultOpen={false}
    >
      <div className="space-y-2">
        {markers.slice(0, 8).map((m, idx) => (
          <div
            key={`${m.dateIso}-${m.kind}-${idx}`}
            className="p-3 rounded-2xl bg-[var(--surface-muted)] flex items-center justify-between gap-3 text-xs"
          >
            <div>
              <div className="text-[10px] font-extrabold text-gold-600 dark:text-gold-400 uppercase flex items-center gap-1">
                <CalendarClock className="w-3 h-3" />
                {m.dateIso} · {m.kind}
              </div>
              <p className="font-bold text-[var(--ink-primary)]">{m.title}</p>
              <p className="text-[var(--ink-secondary)]">{m.detail}</p>
            </div>
            <span className="font-mono font-extrabold text-forest-700 dark:text-gold-400 shrink-0">
              {m.daysLeft === 0 ? 'TODAY' : m.daysLeft > 0 ? `In ${m.daysLeft}d` : `${-m.daysLeft}d ago`}
            </span>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-subtle)] text-xs">
        <span className="font-semibold text-[var(--ink-secondary)]">Any Known Payday Friday:</span>
        <input
          type="date"
          value={anchorIso}
          onChange={(e) => {
            if (e.target.value) {
              void onSaveSettings({ [PAYDAY_ANCHOR_KEY]: e.target.value })
            }
          }}
          className="px-3 py-1.5 rounded-xl surface-card border text-xs"
        />
      </div>
    </CollapsibleV55Card>
  )
}
