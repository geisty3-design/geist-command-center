import React, { useMemo, useState } from 'react'
import {
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  FileText,
  Fuel,
  Plane,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react'
import type { Clinic, JournalEntry, Shift, TimeEntry } from '../types'
import { netWorkedSeconds, todayIso } from '../utils/date'

// ============================================================================
// GEIST COMMAND CENTER — WAVE 9 (v6.1.0) WEB & ALYSSA IPHONE 15 PLUS SUITE
// 1:1 Google Drive JSON compatible with Android (`Version61FlagshipEngines.kt`):
//   1. YearEndTaxAndW2ReadinessWebCard       (Work -> Pay & Scouting -> Frontier)
//   2. DermAutoclaveSporeAndColdChainWebCard (Work -> Clock & Shifts Planners)
//   3. FrontierRoundtableProgramAndAgendaWebCard (Scouting -> Frontier -> Units)
//   4. YouthPositionOfResponsibilityTenureWebCard (Scouting -> Kids Binder/Eagle)
//   5. DualKiaFuelFillUpAndMpgLogWebCard     (Driving -> Costs)
//   6. FamilyTripAndWeekendGetawayPlannerWebCard (Family -> Home & Support)
//   7. WeeklyWinsAndGratitudeTimeCapsuleWebCard (Anchor Journal)
// ============================================================================

function CollapsibleV61Card({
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

const NON_REIMB_V61 = new Set(['pottstown', 'douglassville', 'exeter', 'wyomissing', 'west-lawn'])

// ============================================================================
// 1. YEAR-END TAX, W-2 & IRS CHARITABLE SCOUTING PACKET
// ============================================================================

const TAX_CHECKLIST_WEB = [
  ['w2-dp', 'Dermatology Partners W-2 Received & Box 1 Verified'],
  ['final-stub', 'Final December Paystub Matched Against Time Clock Hours'],
  ['mileage-export', 'Non-Taxable $0.76/mi Expense Reimbursement Ledger Archived'],
  ['scout-log', 'Hawk Mountain #528 Scouting Volunteer Miles ($0.14/mi) & Receipts Saved'],
  ['hsa-med', 'HSA / 1099-SA & Family Out-of-Pocket Medical Summary'],
  ['pa-eit', 'PA State & Berks County Local EIT (Berkheimer) Ready'],
  ['prop-19508', 'Birdsboro (19508) Property / School Tax & Mortgage 1098 Filed'],
] as const

export function YearEndTaxAndW2ReadinessWebCard({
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
  const [copied, setCopied] = useState(false)
  const taxState = useMemo(() => {
    const def = {
      selectedTaxYear: 2026,
      scoutingVolunteerMiles: 240,
      scoutingOutOfPocketReceiptsUsd: 145,
      w2Box1ReportedOverrideUsd: 0,
      checklistDonePipe: 'mileage-export|scout-log',
      cpaNotes: 'Birdsboro PA 19508 · Berks EIT + IRS Charitable Volunteer Mileage ($0.14/mi)',
    }
    try {
      const p = JSON.parse(settings.v61YearEndTaxVaultJson || 'null')
      return p ? { ...def, ...p } : def
    } catch {
      return def
    }
  }, [settings.v61YearEndTaxVaultJson])

  const hourlyRate = Number(settings.hourlyRateUsd || 21.96)
  const mileRate = Number(settings.reimbRatePerMile || 0.76)
  const deductMi = Number(settings.reimbDeductionMiles || 6.9)

  const rollup = useMemo(() => {
    const prefix = `${taxState.selectedTaxYear}-`
    const yrEntries = timeEntries.filter((e) => e.date.startsWith(prefix))
    const totalSec = yrEntries.reduce((acc, e) => acc + netWorkedSeconds(e), 0)
    const totalHrs = Math.round((totalSec / 3600) * 100) / 100
    const estWages = Math.round(totalHrs * hourlyRate * 100) / 100

    const yrShifts = shifts.filter((s) => s.date.startsWith(prefix) && s.mileage_applied)
    const carMi = Math.round(yrShifts.reduce((a, s) => a + s.round_trip_miles, 0) * 10) / 10
    const reimbMi =
      Math.round(
        yrShifts.reduce(
          (a, s) =>
            a + (NON_REIMB_V61.has(s.clinic_id) ? 0 : Math.max(0, s.round_trip_miles - deductMi)),
          0
        ) * 10
      ) / 10
    const reimbUsd = Math.round(reimbMi * mileRate * 100) / 100
    const scoutMiUsd = Math.round(taxState.scoutingVolunteerMiles * 0.14 * 100) / 100
    const scoutTotalUsd = Math.round((scoutMiUsd + Number(taxState.scoutingOutOfPocketReceiptsUsd || 0)) * 100) / 100

    return { totalHrs, estWages, carMi, reimbMi, reimbUsd, scoutMiUsd, scoutTotalUsd }
  }, [taxState, timeEntries, shifts, hourlyRate, mileRate, deductMi])

  const doneSet = new Set((taxState.checklistDonePipe || '').split('|').filter(Boolean))

  const persist = async (next: typeof taxState) => {
    await onSaveSettings({ v61YearEndTaxVaultJson: JSON.stringify(next) })
  }

  return (
    <CollapsibleV61Card
      title="Year-End Tax, W-2 & IRS Scouting Packet"
      subtitle={`${taxState.selectedTaxYear} W-2 wage check, non-taxable $0.76/mi clinic rollup & $0.14/mi Scouting charitable log`}
      badge={`${doneSet.size}/${TAX_CHECKLIST_WEB.length} ready`}
      icon={<FileText className="w-5 h-5" />}
    >
      <div className="flex gap-2">
        {[2025, 2026, 2027].map((yr) => (
          <button
            key={yr}
            type="button"
            onClick={() => persist({ ...taxState, selectedTaxYear: yr })}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold ${
              taxState.selectedTaxYear === yr
                ? 'bg-forest-800 text-gold-300'
                : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
            }`}
          >
            Tax Year {yr}
          </button>
        ))}
      </div>

      <div className="rounded-2xl bg-forest-900 text-white p-4 space-y-1.5">
        <div className="text-[11px] font-extrabold uppercase tracking-wider text-gold-300">
          {taxState.selectedTaxYear} Annual Pay, Mileage &amp; Charitable Rollup
        </div>
        <div className="text-sm font-extrabold">
          Est. W-2 Gross Wages: ${rollup.estWages.toFixed(2)} ({rollup.totalHrs.toFixed(2)}h clocked)
        </div>
        <div className="text-xs text-white/85">
          Tax-Free Clinic Mileage: ${rollup.reimbUsd.toFixed(2)} ({rollup.reimbMi} reimb mi /{' '}
          {rollup.carMi} car mi)
        </div>
        <div className="text-xs font-bold text-gold-300">
          IRS Scouting Volunteer Deduction: ${rollup.scoutTotalUsd.toFixed(2)} (
          {taxState.scoutingVolunteerMiles} mi @ $0.14 + $
          {Number(taxState.scoutingOutOfPocketReceiptsUsd).toFixed(2)} receipts)
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div>
          <label className="block text-[11px] font-bold text-[var(--ink-secondary)] mb-1">
            Scouting Volunteer Miles ($0.14/mi)
          </label>
          <input
            type="number"
            step="1"
            value={taxState.scoutingVolunteerMiles}
            onChange={(e) =>
              persist({ ...taxState, scoutingVolunteerMiles: Math.max(0, Number(e.target.value) || 0) })
            }
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-[var(--ink-secondary)] mb-1">
            Unreimbursed Scouting Receipts ($)
          </label>
          <input
            type="number"
            step="1"
            value={taxState.scoutingOutOfPocketReceiptsUsd}
            onChange={(e) =>
              persist({
                ...taxState,
                scoutingOutOfPocketReceiptsUsd: Math.max(0, Number(e.target.value) || 0),
              })
            }
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        {TAX_CHECKLIST_WEB.map(([id, label]) => {
          const checked = doneSet.has(id)
          return (
            <label key={id} className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={checked}
                onChange={() => {
                  const next = new Set(doneSet)
                  if (checked) next.delete(id)
                  else next.add(id)
                  persist({ ...taxState, checklistDonePipe: Array.from(next).join('|') })
                }}
              />
              <span className={checked ? 'line-through opacity-70' : ''}>{label}</span>
            </label>
          )
        })}
      </div>

      <button
        type="button"
        onClick={() => {
          const txt = `Geist Command Center · ${taxState.selectedTaxYear} Tax Packet\n• Clocked Hours: ${rollup.totalHrs}h -> Est. Gross Wages $${rollup.estWages.toFixed(2)}\n• Non-Taxable Clinic Mileage: ${rollup.reimbMi} reimb mi ($${rollup.reimbUsd.toFixed(2)})\n• IRS Scouting Volunteer Deduction: $${rollup.scoutTotalUsd.toFixed(2)} (${taxState.scoutingVolunteerMiles} mi @ $0.14 + $${Number(taxState.scoutingOutOfPocketReceiptsUsd).toFixed(2)} receipts)`
          navigator.clipboard?.writeText(txt)
          setCopied(true)
          setTimeout(() => setCopied(false), 1800)
        }}
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-forest-800 text-white text-xs font-bold"
      >
        {copied ? <Check className="w-3.5 h-3.5 text-gold-300" /> : <Copy className="w-3.5 h-3.5" />}
        {copied ? 'Copied Tax Packet' : `Copy ${taxState.selectedTaxYear} Tax & Mileage Packet`}
      </button>
    </CollapsibleV61Card>
  )
}

// ============================================================================
// 2. ZERO-PHI AUTOCLAVE SPORE & COLD-CHAIN LOG
// ============================================================================

export function DermAutoclaveSporeAndColdChainWebCard({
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
  const defaultCid = shifts.find((s) => s.date === today)?.clinic_id || 'exeter'
  const [clinicId, setClinicId] = useState(defaultCid)

  const arr = useMemo<any[]>(() => {
    try {
      const parsed = JSON.parse(settings.v61AutoclaveAndColdChainJson || 'null')
      if (Array.isArray(parsed)) return parsed
    } catch {
      // ignore
    }
    return []
  }, [settings.v61AutoclaveAndColdChainJson])

  const rec = arr.find((x) => x.clinicId === clinicId) || {
    clinicId,
    medFridgeTempF: 39.5,
    lastSporeTestIso: '2026-12-26',
    sporeResultStatus: 'PASS',
    lastEyewashFlushIso: '2026-12-26',
    sharpsUnderThreeQuarters: true,
    ln2DewarToppedOff: true,
  }

  const inRange = rec.medFridgeTempF >= 36 && rec.medFridgeTempF <= 46
  const clinicName = clinics.find((c) => c.id === clinicId)?.name || clinicId

  const saveRec = async (updated: typeof rec) => {
    const rest = arr.filter((x) => x.clinicId !== clinicId)
    await onSaveSettings({ v61AutoclaveAndColdChainJson: JSON.stringify([...rest, updated]) })
  }

  return (
    <CollapsibleV61Card
      title="Zero-PHI Autoclave Spore & Cold-Chain Log"
      subtitle={`${clinicName} · Med fridge ${rec.medFridgeTempF.toFixed(1)}°F (36–46°F) · Spore ${rec.lastSporeTestIso}`}
      badge={inRange && rec.sharpsUnderThreeQuarters ? 'Compliant ✓' : 'Check Due'}
      icon={<ShieldCheck className="w-5 h-5" />}
    >
      <select
        value={clinicId}
        onChange={(e) => setClinicId(e.target.value)}
        className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs font-semibold"
      >
        {clinics.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>

      <div className="rounded-2xl bg-[var(--surface-muted)] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-extrabold">
              Biologics / Med Fridge Temp: {rec.medFridgeTempF.toFixed(1)}°F
            </div>
            <div className="text-[11px] text-[var(--ink-secondary)]">
              {inRange ? 'In Safe Cold-Chain Range (36°F–46°F)' : '⚠️ OUT OF 36°F–46°F RANGE'}
            </div>
          </div>
          <div className="flex gap-1">
            {[-0.5, 0.5].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => saveRec({ ...rec, medFridgeTempF: Math.round((rec.medFridgeTempF + d) * 10) / 10 })}
                className="px-2.5 py-1 rounded-full border border-[var(--border-subtle)] text-xs font-bold"
              >
                {d > 0 ? '+0.5°' : '-0.5°'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
          <div className="text-xs">
            <strong>Weekly Autoclave Spore Test:</strong> {rec.sporeResultStatus} (Last:{' '}
            {rec.lastSporeTestIso})
          </div>
          <button
            type="button"
            onClick={() => saveRec({ ...rec, lastSporeTestIso: today, sporeResultStatus: 'PASS' })}
            className="px-3 py-1 rounded-full bg-forest-800 text-white text-xs font-bold"
          >
            Spore Pass Today ✓
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => saveRec({ ...rec, sharpsUnderThreeQuarters: !rec.sharpsUnderThreeQuarters })}
            className={`px-3 py-1 rounded-full text-xs font-bold ${
              rec.sharpsUnderThreeQuarters
                ? 'bg-emerald-700 text-white'
                : 'border border-[var(--border-subtle)]'
            }`}
          >
            Sharps &lt;3/4 Full ✓
          </button>
          <button
            type="button"
            onClick={() => saveRec({ ...rec, ln2DewarToppedOff: !rec.ln2DewarToppedOff })}
            className={`px-3 py-1 rounded-full text-xs font-bold ${
              rec.ln2DewarToppedOff
                ? 'bg-forest-800 text-gold-300'
                : 'border border-[var(--border-subtle)]'
            }`}
          >
            LN2 Dewar Ready ✓
          </button>
          <button
            type="button"
            onClick={() => saveRec({ ...rec, lastEyewashFlushIso: today })}
            className="px-3 py-1 rounded-full border border-[var(--border-subtle)] text-xs font-bold"
          >
            Eyewash Flushed ({rec.lastEyewashFlushIso})
          </button>
        </div>
      </div>
    </CollapsibleV61Card>
  )
}

// ============================================================================
// 3. WEDNESDAY FRONTIER DISTRICT ROUNDTABLE PLANNER
// ============================================================================

const ROUNDTABLE_STEPS_WEB = [
  ['opening-flag', '7:00 PM · Opening Flag, Oath, Law & Welcome New Unit Leaders'],
  ['safety-moment', '7:08 PM · Scouting Safety Moment & YPT Two-Deep Reminder'],
  ['big-rocks', '7:15 PM · Hawk Mountain #528 & Frontier District Big-Rock Dates'],
  ['oa-report', '7:25 PM · Kittatinny Lodge #5 Youth Chapter Update & Unit Elections'],
  ['breakouts', '7:35 PM · Cub Scout & Scouts BSA Program Breakouts'],
  ['commish-huddle', '8:15 PM · Unit Commissioner Huddle & Follow-Up Action Items'],
] as const

export function FrontierRoundtableProgramAndAgendaWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const rt = useMemo(() => {
    const def = {
      meetingMonthLabel: 'January 2027 · Frontier District Roundtable',
      safetyMomentTopic: 'Winter Cabin & Cold-Weather Tent Camping Safety (Guide to Safe Scouting)',
      bigRockAnnouncements:
        'Charter Renewal Sign-Offs · HMSR Early-Bird Camp Deposit · Kittatinny Lodge #5 Winter Banquet',
      scoutsBsaBreakoutTopic: 'Helping Star & Life Scouts Plan Spring Eagle Service Projects',
      cubScoutBreakoutTopic: 'Blue & Gold Banquet + Arrow of Light Crossover Coordination',
      unitsRepresentedCount: 14,
      commissionersPresentCount: 6,
      agendaDonePipe: 'opening-flag|safety-moment',
    }
    try {
      const p = JSON.parse(settings.v61FrontierRoundtableJson || 'null')
      return p ? { ...def, ...p } : def
    } catch {
      return def
    }
  }, [settings.v61FrontierRoundtableJson])

  const doneSet = new Set((rt.agendaDonePipe || '').split('|').filter(Boolean))
  const persist = async (next: typeof rt) => {
    await onSaveSettings({ v61FrontierRoundtableJson: JSON.stringify(next) })
  }

  return (
    <CollapsibleV61Card
      title="Wednesday Frontier Roundtable Planner"
      subtitle={`${rt.meetingMonthLabel} · ${rt.unitsRepresentedCount} units · Safety Moment & breakouts`}
      badge={`${rt.unitsRepresentedCount} units`}
      icon={<Compass className="w-5 h-5" />}
    >
      <div className="rounded-2xl bg-[var(--surface-muted)] p-4 space-y-2">
        <input
          type="text"
          value={rt.meetingMonthLabel}
          onChange={(e) => persist({ ...rt, meetingMonthLabel: e.target.value })}
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs font-extrabold"
        />
        <input
          type="text"
          value={rt.safetyMomentTopic}
          onChange={(e) => persist({ ...rt, safetyMomentTopic: e.target.value })}
          placeholder="Safety Moment Topic"
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1 text-xs"
        />
        <input
          type="text"
          value={rt.bigRockAnnouncements}
          onChange={(e) => persist({ ...rt, bigRockAnnouncements: e.target.value })}
          placeholder="Big-Rock Announcements"
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1 text-xs"
        />
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs font-bold">
          <div className="flex items-center gap-1.5">
            <span>Units Represented: {rt.unitsRepresentedCount}</span>
            <button
              type="button"
              onClick={() =>
                persist({ ...rt, unitsRepresentedCount: Math.max(0, rt.unitsRepresentedCount - 1) })
              }
              className="px-2 py-0.5 rounded border border-[var(--border-subtle)]"
            >
              -1
            </button>
            <button
              type="button"
              onClick={() =>
                persist({ ...rt, unitsRepresentedCount: rt.unitsRepresentedCount + 1 })
              }
              className="px-2 py-0.5 rounded border border-[var(--border-subtle)]"
            >
              +1
            </button>
          </div>
          <span>Commissioners: {rt.commissionersPresentCount}</span>
        </div>
      </div>

      <div className="space-y-1.5">
        {ROUNDTABLE_STEPS_WEB.map(([id, label]) => {
          const checked = doneSet.has(id)
          return (
            <label key={id} className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={checked}
                onChange={() => {
                  const next = new Set(doneSet)
                  if (checked) next.delete(id)
                  else next.add(id)
                  persist({ ...rt, agendaDonePipe: Array.from(next).join('|') })
                }}
              />
              <span className={checked ? 'line-through opacity-70' : ''}>{label}</span>
            </label>
          )
        })}
      </div>
    </CollapsibleV61Card>
  )
}

// ============================================================================
// 4. YOUTH POSITION OF RESPONSIBILITY (POR) TENURE CLOCK
// ============================================================================

const POR_POSITIONS_WEB = [
  'Patrol Leader',
  'Assistant Senior Patrol Leader',
  'Senior Patrol Leader',
  'Troop Guide',
  'Quartermaster',
  'Scribe',
  'Historian',
  'Librarian',
  'Instructor',
  'Chaplain Aide',
  'Den Chief',
  'Order of the Arrow Representative',
  'Outdoor Ethics Guide',
  'Bugler',
]

export function YouthPositionOfResponsibilityTenureWebCard({
  settings,
  onSaveSettings,
  defaultYouthId = 'aubree',
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
  defaultYouthId?: 'aubree' | 'chase'
}) {
  const today = todayIso()
  const records = useMemo<any[]>(() => {
    const def = [
      {
        youthId: 'aubree',
        youthName: 'Aubree',
        targetRank: 'Life Rank (6 Months)',
        requiredMonths: 6,
        positionTitle: 'Patrol Leader',
        startDateIso: '2026-09-01',
        priorCompletedDaysCredit: 0,
        pastTermsSummary: 'Star Rank POR Completed (4+ mo)',
      },
      {
        youthId: 'chase',
        youthName: 'Chase',
        targetRank: 'Star Rank (4 Months)',
        requiredMonths: 4,
        positionTitle: 'Quartermaster',
        startDateIso: '2026-11-01',
        priorCompletedDaysCredit: 0,
        pastTermsSummary: 'Youth troop leadership & patrol duties',
      },
    ]
    try {
      const arr = JSON.parse(settings.v61YouthPorTenureJson || 'null')
      if (Array.isArray(arr) && arr.length > 0) return arr
    } catch {
      // ignore
    }
    return def
  }, [settings.v61YouthPorTenureJson])

  const [youthId, setYouthId] = useState<'aubree' | 'chase'>(defaultYouthId)
  const active = records.find((r) => r.youthId === youthId) || records[0]

  const reqDays = active.requiredMonths <= 4 ? 122 : 183
  const startMs = new Date(`${active.startDateIso}T00:00:00`).getTime()
  const todayMs = new Date(`${today}T00:00:00`).getTime()
  const elapsed =
    Math.max(0, Math.round((todayMs - startMs) / 86_400_000)) +
    Number(active.priorCompletedDaysCredit || 0)
  const pct = Math.min(100, Math.max(0, Math.round((elapsed * 100) / reqDays)))
  const met = elapsed >= reqDays

  const updateActive = async (patch: Record<string, any>) => {
    const next = records.map((r) => (r.youthId === active.youthId ? { ...r, ...patch } : r))
    await onSaveSettings({ v61YouthPorTenureJson: JSON.stringify(next) })
  }

  return (
    <CollapsibleV61Card
      title="Position of Responsibility Tenure Clock"
      subtitle={`${active.youthName} (${active.positionTitle}) · ${elapsed}/${reqDays}d toward ${active.requiredMonths}-mo rank requirement`}
      badge={met ? 'Met ✓' : `${pct}%`}
      icon={<Award className="w-5 h-5" />}
    >
      <div className="flex gap-2">
        {records.map((r) => (
          <button
            key={r.youthId}
            type="button"
            onClick={() => setYouthId(r.youthId)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold ${
              r.youthId === active.youthId
                ? 'bg-forest-800 text-gold-300'
                : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
            }`}
          >
            {r.youthName} ({r.positionTitle})
          </button>
        ))}
      </div>

      <div className="rounded-2xl bg-[var(--surface-muted)] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-extrabold">
            {active.positionTitle} · {active.targetRank}
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-gold-500/20 text-[11px] font-extrabold">
            {met ? 'TENURE MET ✓' : `${Math.max(0, reqDays - elapsed)}d left`}
          </span>
        </div>

        <div className="w-full h-2.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
          <div className="h-full bg-forest-700 dark:bg-gold-400" style={{ width: `${pct}%` }} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <select
            value={active.positionTitle}
            onChange={(e) => updateActive({ positionTitle: e.target.value })}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs font-semibold"
          >
            {POR_POSITIONS_WEB.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            value={active.requiredMonths}
            onChange={(e) => {
              const m = Number(e.target.value)
              updateActive({
                requiredMonths: m,
                targetRank: m === 4 ? 'Star Rank (4 Months)' : 'Life / Eagle Rank (6 Months)',
              })
            }}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs font-semibold"
          >
            <option value={4}>Star (4 Months · 122d)</option>
            <option value={6}>Life / Eagle (6 Months · 183d)</option>
          </select>

          <input
            type="date"
            value={active.startDateIso}
            onChange={(e) => updateActive({ startDateIso: e.target.value })}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
          />
        </div>
      </div>
    </CollapsibleV61Card>
  )
}

// ============================================================================
// 5. DUAL-KIA PUMP FILL-UP, REAL MPG & $0.76/MI FUEL MARGIN
// ============================================================================

export function DualKiaFuelFillUpAndMpgLogWebCard({
  activeVehicleId = 'kia-2023',
  settings,
  onSaveSettings,
}: {
  activeVehicleId?: string
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const today = todayIso()
  const entries = useMemo<any[]>(() => {
    const def = [
      {
        id: 'fill-2023-2',
        vehicleId: 'kia-2023',
        dateIso: '2026-12-28',
        odometer: 32340,
        gallons: 10.4,
        pricePerGallonUsd: 3.29,
        stationLabel: 'Wawa · US-422 Douglassville',
      },
      {
        id: 'fill-2023-1',
        vehicleId: 'kia-2023',
        dateIso: '2026-12-20',
        odometer: 32007,
        gallons: 10.1,
        pricePerGallonUsd: 3.35,
        stationLabel: 'Sheetz · US-222 Kutztown',
      },
    ]
    try {
      const arr = JSON.parse(settings.v61DualKiaFuelLogJson || 'null')
      if (Array.isArray(arr) && arr.length > 0) return arr
    } catch {
      // ignore
    }
    return def
  }, [settings.v61DualKiaFuelLogJson])

  const [vid, setVid] = useState(activeVehicleId)
  const [odo, setOdo] = useState('32660')
  const [gal, setGal] = useState('10.2')
  const [ppg, setPpg] = useState('3.29')
  const [station, setStation] = useState('Wawa · Douglassville')

  const vehFills = [...entries]
    .filter((e) => e.vehicleId === vid)
    .sort((a, b) => a.odometer - b.odometer)
  const totalGal = vehFills.reduce((a, e) => a + Number(e.gallons || 0), 0)
  const totalSpend = vehFills.reduce(
    (a, e) => a + Number(e.gallons || 0) * Number(e.pricePerGallonUsd || 0),
    0
  )
  const avgMpg =
    vehFills.length >= 2
      ? Math.max(
          15,
          Math.round(
            ((vehFills[vehFills.length - 1].odometer - vehFills[0].odometer) /
              Math.max(
                0.1,
                vehFills.slice(1).reduce((a, e) => a + Number(e.gallons || 0), 0)
              )) *
              10
          ) / 10
        )
      : 31.0
  const avgPrice = totalGal > 0 ? totalSpend / totalGal : 3.3
  const fuelCostPerMi = Math.round((avgPrice / avgMpg) * 100) / 100
  const marginPerMi = Math.round((0.76 - fuelCostPerMi) * 100) / 100

  const saveEntries = async (next: any[]) => {
    await onSaveSettings({ v61DualKiaFuelLogJson: JSON.stringify(next) })
  }

  return (
    <CollapsibleV61Card
      title="Dual-Kia Pump Fill-Up, Real MPG & Fuel Margin"
      subtitle={`${avgMpg.toFixed(1)} MPG · Fuel $${fuelCostPerMi.toFixed(2)}/mi · Net +$${marginPerMi.toFixed(2)}/reimb mi`}
      badge={`${avgMpg.toFixed(1)} MPG`}
      icon={<Fuel className="w-5 h-5" />}
    >
      <div className="flex gap-2">
        {(
          [
            ['kia-2023', '2023 Kia Soul'],
            ['kia-2016', "Alyssa's 2016 Soul"],
          ] as const
        ).map(([id, lbl]) => (
          <button
            key={id}
            type="button"
            onClick={() => setVid(id)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold ${
              vid === id
                ? 'bg-forest-800 text-gold-300'
                : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      <div className="rounded-2xl bg-forest-900 text-white p-4 space-y-1">
        <div className="text-sm font-extrabold text-gold-300">
          Real-World Avg: {avgMpg.toFixed(1)} MPG · Fuel Cost ${fuelCostPerMi.toFixed(2)}/mi
        </div>
        <div className="text-xs">
          Net Margin over Fuel on $0.76/mi Float Shifts: +${marginPerMi.toFixed(2)}/mi · Logged
          Spend ${totalSpend.toFixed(2)}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        <input
          type="number"
          value={odo}
          onChange={(e) => setOdo(e.target.value)}
          placeholder="Odometer"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
        />
        <input
          type="number"
          step="0.1"
          value={gal}
          onChange={(e) => setGal(e.target.value)}
          placeholder="Gallons"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
        />
        <input
          type="number"
          step="0.01"
          value={ppg}
          onChange={(e) => setPpg(e.target.value)}
          placeholder="$/Gal"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
        />
        <input
          type="text"
          value={station}
          onChange={(e) => setStation(e.target.value)}
          placeholder="Station"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
        />
        <button
          type="button"
          onClick={() => {
            saveEntries([
              {
                id: `fill-${Date.now()}`,
                vehicleId: vid,
                dateIso: today,
                odometer: Number(odo) || 0,
                gallons: Number(gal) || 10,
                pricePerGallonUsd: Number(ppg) || 3.29,
                stationLabel: station.trim() || 'Wawa / Sheetz',
              },
              ...entries,
            ])
          }}
          className="px-3 py-1.5 rounded-xl bg-forest-800 text-white text-xs font-bold"
        >
          Log Fill
        </button>
      </div>
    </CollapsibleV61Card>
  )
}

// ============================================================================
// 6. FAMILY TRIP, DANNY SC VISIT & 19508 LOCKUP PLANNER
// ============================================================================

const LOCKUP_ITEMS_WEB = [
  ['donna-itinerary', 'Share Trip Dates, Hotel & Emergency Numbers with Mom (Donna)'],
  ['mail-packages', 'USPS Mail Hold or Neighbor / Donna Porch Package Check'],
  ['thermostat', 'Set Birdsboro (19508) Thermostat to Away Eco Mode'],
  ['trash-fridge', 'Empty Kitchen Trash, Dishwasher & Perishables'],
  ['unplug-locks', 'Unplug Counter Appliances, Lock Windows & Check Garage Door'],
  ['kia-ready', 'Kia Cold PSI (33 PSI), Washer Fluid & EZ-Pass Transponder Ready'],
] as const

export function FamilyTripAndWeekendGetawayPlannerWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const trip = useMemo(() => {
    const def = {
      tripPreset: 'DANNY_SC',
      tripTitle: 'Visit Brother Danny in South Carolina',
      departDateIso: '',
      returnDateIso: '',
      estimatedBudgetUsd: 650,
      homeLockupDonePipe: '',
      suitcaseDonePipe: '',
      itineraryNote: 'I-81 / I-77 or I-95 South · Share ETA with Danny & Mom (Donna)',
    }
    try {
      const p = JSON.parse(settings.v61FamilyGetawayJson || 'null')
      return p ? { ...def, ...p } : def
    } catch {
      return def
    }
  }, [settings.v61FamilyGetawayJson])

  const lockSet = new Set((trip.homeLockupDonePipe || '').split('|').filter(Boolean))
  const persist = async (next: typeof trip) => {
    await onSaveSettings({ v61FamilyGetawayJson: JSON.stringify(next) })
  }

  return (
    <CollapsibleV61Card
      title="Family Trip, Danny SC & 19508 Lockup Planner"
      subtitle={`${trip.tripTitle} · Birdsboro pre-departure house lockup & road-trip readiness`}
      badge={`${lockSet.size}/${LOCKUP_ITEMS_WEB.length} lockup`}
      icon={<Plane className="w-5 h-5" />}
    >
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['DANNY_SC', 'Danny SC Visit', 'Visit Brother Danny in South Carolina'],
            ['SHORE_BEACH', 'Shore / Beach', 'Family Shore / Beach Weekend'],
            ['TOURNAMENT', 'Sports / Band Hotel', 'Away Softball / Baseball / Band Weekend'],
          ] as const
        ).map(([code, lbl, title]) => (
          <button
            key={code}
            type="button"
            onClick={() => persist({ ...trip, tripPreset: code, tripTitle: title })}
            className={`px-3 py-1 rounded-full text-xs font-bold ${
              trip.tripPreset === code
                ? 'bg-forest-800 text-gold-300'
                : 'border border-[var(--border-subtle)]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <input
          type="date"
          value={trip.departDateIso}
          onChange={(e) => persist({ ...trip, departDateIso: e.target.value })}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
        />
        <input
          type="date"
          value={trip.returnDateIso}
          onChange={(e) => persist({ ...trip, returnDateIso: e.target.value })}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
        />
      </div>

      <div className="space-y-1.5">
        <div className="text-xs font-extrabold">Birdsboro (19508) Pre-Departure House Lockup</div>
        {LOCKUP_ITEMS_WEB.map(([id, label]) => {
          const checked = lockSet.has(id)
          return (
            <label key={id} className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={checked}
                onChange={() => {
                  const next = new Set(lockSet)
                  if (checked) next.delete(id)
                  else next.add(id)
                  persist({ ...trip, homeLockupDonePipe: Array.from(next).join('|') })
                }}
              />
              <span className={checked ? 'line-through opacity-70' : ''}>{label}</span>
            </label>
          )
        })}
      </div>
    </CollapsibleV61Card>
  )
}

// ============================================================================
// 7. WEEKLY WINS & GRATITUDE TIME CAPSULE
// ============================================================================

export function WeeklyWinsAndGratitudeTimeCapsuleWebCard({
  entries,
  settings,
  onSaveSettings,
}: {
  entries: JournalEntry[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const today = todayIso()
  const pins = useMemo<any[]>(() => {
    const def = [
      {
        id: 'win-seed-1',
        dateIso: '2026-12-27',
        categoryTag: 'Scouting',
        headline: 'Aubree & Chase Merit Badge & Eagle Trail milestones synced cleanly',
      },
      {
        id: 'win-seed-2',
        dateIso: '2026-12-28',
        categoryTag: 'Family',
        headline: 'Protected Sunday Family Day & caught up on the week ahead',
      },
    ]
    try {
      const arr = JSON.parse(settings.v61GratitudeCapsuleJson || 'null')
      if (Array.isArray(arr) && arr.length > 0) return arr
    } catch {
      // ignore
    }
    return def
  }, [settings.v61GratitudeCapsuleJson])

  const [cat, setCat] = useState('Family')
  const [headline, setHeadline] = useState('')

  const recentHighlights = useMemo(
    () =>
      [...entries]
        .sort((a, b) => b.entry_date.localeCompare(a.entry_date))
        .map((e) => {
          const txt = (e.prompt_1 || e.prompt_4 || '').trim()
          return txt ? `${e.entry_date} (${e.mode}): ${txt}` : ''
        })
        .filter(Boolean)
        .slice(0, 3),
    [entries]
  )

  const savePins = async (next: any[]) => {
    await onSaveSettings({ v61GratitudeCapsuleJson: JSON.stringify(next) })
  }

  return (
    <CollapsibleV61Card
      title="Weekly Wins & Gratitude Time Capsule"
      subtitle="Pin standout Family, Scouting & Clinic moments + recent Anchor Journal gratitude highlights"
      badge={`${pins.length} wins`}
      icon={<Sparkles className="w-5 h-5" />}
    >
      <div className="flex flex-wrap gap-2">
        {['Family', 'Scouting', 'Clinic', 'Personal'].map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            className={`px-3 py-1 rounded-full text-xs font-bold ${
              cat === c
                ? 'bg-forest-800 text-gold-300'
                : 'border border-[var(--border-subtle)]'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          value={headline}
          onChange={(e) => setHeadline(e.target.value)}
          placeholder="Pin a Family, Scout or Clinic Win..."
          className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
        />
        <button
          type="button"
          onClick={() => {
            if (!headline.trim()) return
            savePins([
              { id: `win-${Date.now()}`, dateIso: today, categoryTag: cat, headline: headline.trim() },
              ...pins,
            ])
            setHeadline('')
          }}
          className="px-4 py-1.5 rounded-xl bg-forest-800 text-white text-xs font-bold"
        >
          Pin Win
        </button>
      </div>

      <div className="space-y-2">
        {pins.map((p) => (
          <div
            key={p.id}
            className="rounded-2xl bg-[var(--surface-muted)] p-3 flex items-center justify-between gap-2"
          >
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-gold-600 dark:text-gold-400">
                {p.dateIso} · {p.categoryTag}
              </div>
              <div className="text-xs font-bold">{p.headline}</div>
            </div>
            <button
              type="button"
              onClick={() => savePins(pins.filter((x) => x.id !== p.id))}
              className="p-1 text-[var(--ink-secondary)] hover:text-red-600"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {recentHighlights.length > 0 && (
        <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1">
          <div className="text-xs font-extrabold">Recent Anchor Reflection Highlights</div>
          {recentHighlights.map((line, i) => (
            <div key={i} className="text-[11px] text-[var(--ink-secondary)]">
              • {line}
            </div>
          ))}
        </div>
      )}
    </CollapsibleV61Card>
  )
}
