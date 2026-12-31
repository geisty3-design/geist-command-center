import React, { useMemo, useState } from 'react'
import {
  Award,
  BatteryCharging,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Compass,
  Copy,
  DollarSign,
  Home,
  Search,
} from 'lucide-react'
import type {
  BootstrapData,
  Clinic,
  CommissionerLog,
  CouncilEvent,
  Shift,
  TimeEntry,
} from '../types'
import { isCouncilEventInPurview } from '../utils/calendarPurview'
import {
  DEFAULT_DEDUCTION_MILES,
  DEFAULT_RATE_PER_MILE,
  computeReimbursableMiles,
  computeReimbursementDollars,
  mondayOfWeekIso,
  netWorkedSeconds,
  todayIso,
} from '../utils/date'

// ============================================================================
// GEIST COMMAND CENTER — WAVE 10 CAPSTONE (v6.2.0) WEB & IPHONE 15 PLUS SUITE
// 1:1 Google Drive JSON compatible with Android (`Version62FlagshipEngines.kt`):
//   1. PaycheckStubAndDepositReconcilerWebCard   (Work -> Pay & Miles)
//   2. ClinicOpeningAndClosingRoomTurnWebCard    (Work -> Clinic Floor, Zero PHI)
//   3. EagleCourtOfHonorAndBirthdayRunwayWebCard (Scouting -> Aubree & Chase)
//   4. FrontierCommissionerAnnualCharterRollupWebCard (Scouting -> Frontier)
//   5. DualKiaTireBatteryAndSeasonalHealthWebCard (Driving -> Kia Garage)
//   6. HouseholdEmergencyAndShutoffQuickWebCard  (Family -> Home & Binder, Synced)
//   7. MasterCommandSearchAndVaultCapsuleWebCard (Today & Anchor Journal)
// ============================================================================

function CollapsibleV62Card({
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
      {open && <div className="space-y-4 pt-2 border-t border-[var(--border-subtle)]">{children}</div>}
    </section>
  )
}

// ============================================================================
// 1. PAYCHECK STUB & BIWEEKLY DEPOSIT RECONCILER WEB CARD
// ============================================================================

interface PaycheckStubEntryWeb {
  id: string
  periodStartIso: string
  periodEndIso: string
  payDateIso: string
  actualGrossOnStubUsd: number
  actualNetDepositUsd: number
  actualMileageDepositUsd: number
  notes: string
}

interface PaycheckReconcilerStateWeb {
  estimatedWithholdingPct: number
  stubs: PaycheckStubEntryWeb[]
}

const PAYCHECK_STUB_KEY = 'v62PaycheckStubReconcilerJson'

function parsePaycheckReconciler(raw?: string): PaycheckReconcilerStateWeb {
  if (!raw) return { estimatedWithholdingPct: 22, stubs: [] }
  try {
    const p = JSON.parse(raw)
    return {
      estimatedWithholdingPct: Number(p.estimatedWithholdingPct ?? 22) || 22,
      stubs: Array.isArray(p.stubs) ? p.stubs : [],
    }
  } catch {
    return { estimatedWithholdingPct: 22, stubs: [] }
  }
}

export function PaycheckStubAndDepositReconcilerWebCard({
  settings,
  timeEntries,
  shifts,
  onSaveSettings,
}: {
  settings: Record<string, string>
  timeEntries: TimeEntry[]
  shifts: Shift[]
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const today = todayIso()
  const fourteenAgo = useMemo(() => {
    const d = new Date()
    d.setDate(d.getDate() - 13)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }, [])

  const recState = useMemo(
    () => parsePaycheckReconciler(settings[PAYCHECK_STUB_KEY]),
    [settings[PAYCHECK_STUB_KEY]]
  )

  const [startIso, setStartIso] = useState(fourteenAgo)
  const [endIso, setEndIso] = useState(today)
  const [stubGross, setStubGross] = useState('')
  const [stubNet, setStubNet] = useState('')
  const [stubMil, setStubMil] = useState('')
  const [copied, setCopied] = useState(false)

  const hourlyRate = Number(settings.hourlyPayRate || 21.96) || 21.96
  const otRate = Math.round(hourlyRate * 1.5 * 100) / 100
  const milRate = Number(settings.reimbRatePerMile || DEFAULT_RATE_PER_MILE) || DEFAULT_RATE_PER_MILE
  const deduct = Number(settings.reimbDeductionMiles || DEFAULT_DEDUCTION_MILES) || DEFAULT_DEDUCTION_MILES

  const savedStub = useMemo(
    () => recState.stubs.find((s) => s.periodStartIso === startIso && s.periodEndIso === endIso),
    [recState.stubs, startIso, endIso]
  )

  const calc = useMemo(() => {
    const byWeek: Record<string, number> = {}
    for (const te of timeEntries) {
      if (!te.clock_out_time && !te.clock_out_epoch_ms) continue
      if (te.date < startIso || te.date > endIso) continue
      const wk = mondayOfWeekIso(te.date)
      byWeek[wk] = (byWeek[wk] || 0) + netWorkedSeconds(te) / 3600
    }
    let reg = 0
    let ot = 0
    for (const hrs of Object.values(byWeek)) {
      reg += Math.min(40, hrs)
      ot += Math.max(0, hrs - 40)
    }
    reg = Math.round(reg * 100) / 100
    ot = Math.round(ot * 100) / 100

    let leaveHrs = 0
    try {
      const pl = JSON.parse(settings.paidLeaveEntriesJson || '[]')
      if (Array.isArray(pl)) {
        for (const e of pl) {
          if (e.dateIso >= startIso && e.dateIso <= endIso) leaveHrs += Number(e.hours || 0)
        }
      }
    } catch {
      // ignore
    }

    const expectedGross = Math.round(((reg + leaveHrs) * hourlyRate + ot * otRate) * 100) / 100
    const expectedNet =
      Math.round(expectedGross * (1 - recState.estimatedWithholdingPct / 100) * 100) / 100

    const windowShifts = shifts.filter((s) => s.date >= startIso && s.date <= endIso)
    const reimbMi =
      Math.round(
        windowShifts.reduce(
          (acc, s) => acc + computeReimbursableMiles(s.round_trip_miles, deduct, s.clinic_id),
          0
        ) * 10
      ) / 10
    const expectedReimb =
      Math.round(
        windowShifts.reduce(
          (acc, s) =>
            acc + computeReimbursementDollars(s.round_trip_miles, deduct, milRate, s.clinic_id),
          0
        ) * 100
      ) / 100

    const actGross = Number(stubGross) || savedStub?.actualGrossOnStubUsd || 0
    const actNet = Number(stubNet) || savedStub?.actualNetDepositUsd || 0
    const actMil = Number(stubMil) || savedStub?.actualMileageDepositUsd || 0
    const hasAny = actGross > 0 || actNet > 0 || actMil > 0
    const grossDiff = actGross > 0 ? Math.round((actGross - expectedGross) * 100) / 100 : 0
    const milDiff = hasAny ? Math.round((actMil - expectedReimb) * 100) / 100 : 0

    const status = !hasAny
      ? 'Pending Stub'
      : actGross > 0 && grossDiff < -5
        ? 'Short Gross Alert'
        : expectedReimb > 0 && milDiff < -1
          ? 'Unpaid Mileage Alert'
          : 'Matched'

    return {
      reg,
      ot,
      leaveHrs,
      expectedGross,
      expectedNet,
      reimbMi,
      expectedReimb,
      actGross,
      actNet,
      actMil,
      grossDiff,
      status,
    }
  }, [
    timeEntries,
    shifts,
    startIso,
    endIso,
    hourlyRate,
    otRate,
    milRate,
    deduct,
    recState.estimatedWithholdingPct,
    stubGross,
    stubNet,
    stubMil,
    savedStub,
    settings.paidLeaveEntriesJson,
  ])

  const handleSave = async () => {
    const entry: PaycheckStubEntryWeb = {
      id: savedStub?.id || `stub-${Date.now()}`,
      periodStartIso: startIso,
      periodEndIso: endIso,
      payDateIso: endIso,
      actualGrossOnStubUsd: calc.actGross,
      actualNetDepositUsd: calc.actNet,
      actualMileageDepositUsd: calc.actMil,
      notes: '',
    }
    const next: PaycheckReconcilerStateWeb = {
      ...recState,
      stubs: [
        entry,
        ...recState.stubs.filter(
          (s) => !(s.periodStartIso === startIso && s.periodEndIso === endIso)
        ),
      ],
    }
    await onSaveSettings({ [PAYCHECK_STUB_KEY]: JSON.stringify(next) })
  }

  return (
    <CollapsibleV62Card
      title="Paycheck Stub & Deposit Reconciler"
      subtitle="Audits FLSA gross wages ($21.96/hr + $32.94/hr OT) & $0.76/mi travel payouts against your stub"
      badge={calc.status}
      icon={<DollarSign className="w-5 h-5" />}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="text-xs space-y-1">
          <span className="font-semibold text-[var(--ink-secondary)]">Period Start</span>
          <input
            type="date"
            value={startIso}
            onChange={(e) => setStartIso(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
          />
        </label>
        <label className="text-xs space-y-1">
          <span className="font-semibold text-[var(--ink-secondary)]">Period End</span>
          <input
            type="date"
            value={endIso}
            onChange={(e) => setEndIso(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
          />
        </label>
      </div>

      <div className="rounded-2xl surface-muted p-4 space-y-1 text-xs">
        <p className="text-sm font-extrabold text-[var(--ink-primary)]">
          Expected Gross: ${calc.expectedGross.toFixed(2)} &middot; Est Net: ${calc.expectedNet.toFixed(2)}
        </p>
        <p className="text-[var(--ink-secondary)]">
          Hours: {calc.reg.toFixed(2)}h Reg + {calc.ot.toFixed(2)}h OT + {calc.leaveHrs.toFixed(2)}h Paid Leave
        </p>
        <p className="font-semibold text-forest-700 dark:text-gold-300">
          Expected Travel Reimb: ${calc.expectedReimb.toFixed(2)} ({calc.reimbMi} reimb mi)
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <input
          type="number"
          step="0.01"
          placeholder="Stub Gross ($)"
          value={stubGross}
          onChange={(e) => setStubGross(e.target.value)}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
        />
        <input
          type="number"
          step="0.01"
          placeholder="Net Deposit ($)"
          value={stubNet}
          onChange={(e) => setStubNet(e.target.value)}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
        />
        <input
          type="number"
          step="0.01"
          placeholder="Mileage Paid ($)"
          value={stubMil}
          onChange={(e) => setStubMil(e.target.value)}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleSave}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-forest-800 text-white text-xs font-bold"
        >
          <Check className="w-3.5 h-3.5" /> Save Stub Audit
        </button>
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(
              `CCMA Pay Audit (${startIso}..${endIso}): ${calc.reg}h Reg + ${calc.ot}h OT | Expected Gross $${calc.expectedGross.toFixed(2)} vs Stub $${calc.actGross.toFixed(2)} | Reimb ${calc.reimbMi} mi ($${calc.expectedReimb.toFixed(2)}) | Status: ${calc.status}`
            )
            setCopied(true)
            setTimeout(() => setCopied(false), 1800)
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl surface-muted text-xs font-semibold"
        >
          <Copy className="w-3.5 h-3.5" /> {copied ? 'Copied!' : 'Copy Summary'}
        </button>
      </div>
    </CollapsibleV62Card>
  )
}

// ============================================================================
// 2. CLINIC OPENING & CLOSING ROOM-TURN CHECKLIST WEB CARD (ZERO PHI)
// ============================================================================

const ROOM_TURN_KEY = 'v62ClinicRoomTurnChecklistJson'

const ROOM_TURN_ITEMS = [
  { id: 'autoclave-power', phase: 'opening', title: 'Autoclave Distilled Water & Warmup', detail: 'Verify reservoir line & spore test log current' },
  { id: 'dewar-ln2-fill', phase: 'opening', title: 'LN2 Cryo Canisters Filled', detail: 'Top off rooming Cry-Ac canisters from main Dewar' },
  { id: 'lido-epi-stock', phase: 'opening', title: 'Lido w/ & w/o Epi + Bicarb Dated', detail: 'Verify multi-dose vial 28-day open date labels' },
  { id: 'biopsy-mohs-trays', phase: 'opening', title: 'Shave / Punch / Excision Trays Stocked', detail: "Formalin & Michel's media jars + 15c/3mm/4mm punches" },
  { id: 'sharps-capacity', phase: 'opening', title: 'Sharps & Biohazard < 3/4 Full', detail: 'Swap wall sharps box before morning rush if near line' },
  { id: 'ipad-ema-terminals', phase: 'opening', title: 'EMA iPads / Room Terminals Charged', detail: 'Check battery & pathology label printer roll' },
  { id: 'specimen-manifest-count', phase: 'closing', title: 'Specimen Jar Count = Manifest Log', detail: 'Zero-PHI count match between pathology pickup bag & log' },
  { id: 'dirty-instruments-ultrasonic', phase: 'closing', title: 'Instruments Soaked / Ultrasonic Run', detail: 'No hinged pickups or scissors left dry overnight' },
  { id: 'cryo-cannisters-vented', phase: 'closing', title: 'Cryo Sprayers Depressurized / Secured', detail: 'Return canisters & verify main Dewar cap seated' },
  { id: 'cautery-hyfrecator-off', phase: 'closing', title: 'Hyfrecator, Exam Lights & Scope Off', detail: 'Power down wall units & dock dermatoscopes' },
  { id: 'biohazard-red-bag', phase: 'closing', title: 'Room Trash & Laundry Reset', detail: 'Restock exam table paper rolls & gloves (S/M/L)' },
  { id: 'exam-chairs-lights-off', phase: 'closing', title: 'Doors Locked & Alarm / Exit Check', detail: 'Final sweep of procedure rooms & nurse station' },
] as const

export function ClinicOpeningAndClosingRoomTurnWebCard({
  clinics,
  settings,
  onSaveSettings,
}: {
  clinics: Clinic[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const today = todayIso()
  const state = useMemo(() => {
    try {
      const p = JSON.parse(settings[ROOM_TURN_KEY] || '{}')
      const sameDay = p.activeDateIso === today
      return {
        activeClinicId: String(p.activeClinicId || 'douglassville'),
        activeDateIso: today,
        openingDonePipe: sameDay ? String(p.openingDonePipe || '') : '',
        closingDonePipe: sameDay ? String(p.closingDonePipe || '') : '',
        officeQuirkNote: String(p.officeQuirkNote || ''),
      }
    } catch {
      return {
        activeClinicId: 'douglassville',
        activeDateIso: today,
        openingDonePipe: '',
        closingDonePipe: '',
        officeQuirkNote: '',
      }
    }
  }, [settings[ROOM_TURN_KEY], today])

  const [phase, setPhase] = useState<'opening' | 'closing'>('opening')
  const [quirkDraft, setQuirkDraft] = useState(state.officeQuirkNote)

  const openDone = state.openingDonePipe.split('|').filter(Boolean)
  const closeDone = state.closingDonePipe.split('|').filter(Boolean)
  const pct = Math.round(((openDone.length + closeDone.length) / ROOM_TURN_ITEMS.length) * 100)
  const clinicName = clinics.find((c) => c.id === state.activeClinicId)?.name || state.activeClinicId

  const toggle = async (id: string, p: 'opening' | 'closing') => {
    const set = new Set((p === 'closing' ? closeDone : openDone).filter(Boolean))
    if (set.has(id)) set.delete(id)
    else set.add(id)
    const pipe = Array.from(set).sort().join('|')
    const next = p === 'closing' ? { ...state, closingDonePipe: pipe } : { ...state, openingDonePipe: pipe }
    await onSaveSettings({ [ROOM_TURN_KEY]: JSON.stringify(next) })
  }

  return (
    <CollapsibleV62Card
      title="Opening & Closing Room-Turn Checklist"
      subtitle={`Zero-PHI setup & end-of-day room closeout (${clinicName})`}
      badge={`${pct}% Ready`}
      icon={<ClipboardCheck className="w-5 h-5" />}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <select
          value={state.activeClinicId}
          onChange={(e) =>
            onSaveSettings({
              [ROOM_TURN_KEY]: JSON.stringify({ ...state, activeClinicId: e.target.value }),
            })
          }
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-1.5 text-xs"
        >
          {clinics.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <div className="inline-flex rounded-xl bg-[var(--surface-muted)] p-1 text-xs">
          <button
            type="button"
            onClick={() => setPhase('opening')}
            className={`px-3 py-1 rounded-lg font-semibold ${
              phase === 'opening' ? 'bg-forest-800 text-white' : ''
            }`}
          >
            Morning Open ({openDone.length}/6)
          </button>
          <button
            type="button"
            onClick={() => setPhase('closing')}
            className={`px-3 py-1 rounded-lg font-semibold ${
              phase === 'closing' ? 'bg-forest-800 text-white' : ''
            }`}
          >
            End-of-Day Close ({closeDone.length}/6)
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {ROOM_TURN_ITEMS.filter((i) => i.phase === phase).map((item) => {
          const checked = (phase === 'closing' ? closeDone : openDone).includes(item.id)
          return (
            <label
              key={item.id}
              className="flex items-start gap-2.5 p-2.5 rounded-xl surface-muted cursor-pointer text-xs"
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => toggle(item.id, phase)}
                className="mt-0.5"
              />
              <div>
                <div className="font-bold text-[var(--ink-primary)]">{item.title}</div>
                <div className="text-[var(--ink-secondary)]">{item.detail}</div>
              </div>
            </label>
          )
        })}
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          value={quirkDraft}
          onChange={(e) => setQuirkDraft(e.target.value)}
          placeholder="Office closeout quirk note (Zero PHI)"
          className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
        />
        <button
          type="button"
          onClick={() =>
            onSaveSettings({
              [ROOM_TURN_KEY]: JSON.stringify({ ...state, officeQuirkNote: quirkDraft }),
            })
          }
          className="px-3.5 py-2 rounded-xl bg-forest-800 text-white text-xs font-bold"
        >
          Save
        </button>
      </div>
    </CollapsibleV62Card>
  )
}

// ============================================================================
// 3. EAGLE COURT OF HONOR & 18TH-BIRTHDAY RUNWAY WEB CARD
// ============================================================================

const EAGLE_RUNWAY_KEY = 'v62EagleRunwayAndCohJson'

const COH_STEPS = [
  ['national-cert-verify', 'National Eagle Application (#512-728) Verified by Hawk Mountain #528'],
  ['eagle-kit-hmc528', 'Eagle Presentation Kit & Parent/Mentor Pins Picked Up'],
  ['venue-reserve', 'Court of Honor Venue & Date Reserved'],
  ['invitations-sent', 'Family, Troop Key 3 & Frontier Dignitary Invitations Sent'],
  ['eagle-charge-script', 'Eagle Charge, Trail to Eagle Speaker & Honor Guard Assigned'],
  ['mentor-pins-ready', "Scout's Mentor Pin & Parent Pin Remarks Prepared"],
  ['refreshments-program', 'Printed Program, Display Table & Reception Ready'],
] as const

export function EagleCourtOfHonorAndBirthdayRunwayWebCard({
  settings,
  onSaveSettings,
  defaultYouth = 'aubree',
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
  defaultYouth?: 'aubree' | 'chase'
}) {
  const [youth, setYouth] = useState<'aubree' | 'chase'>(defaultYouth)
  const profiles = useMemo(() => {
    const base: Record<
      string,
      {
        youthKey: string
        birthDateIso: string
        targetBorDateIso: string
        cohVenue: string
        cohDonePipe: string
        notes: string
      }
    > = {
      aubree: {
        youthKey: 'aubree',
        birthDateIso: '',
        targetBorDateIso: '',
        cohVenue: 'Birdsboro / Troop Hall',
        cohDonePipe: '',
        notes: '',
      },
      chase: {
        youthKey: 'chase',
        birthDateIso: '',
        targetBorDateIso: '',
        cohVenue: 'Birdsboro / Troop Hall',
        cohDonePipe: '',
        notes: '',
      },
    }
    try {
      const p = JSON.parse(settings[EAGLE_RUNWAY_KEY] || '{}')
      const arr = Array.isArray(p.profiles) ? p.profiles : []
      for (const item of arr) {
        if (item?.youthKey === 'aubree' || item?.youthKey === 'chase') {
          base[item.youthKey] = { ...base[item.youthKey], ...item }
        }
      }
    } catch {
      // ignore
    }
    return base
  }, [settings[EAGLE_RUNWAY_KEY]])

  const cur = profiles[youth]
  const doneSet = new Set(cur.cohDonePipe.split('|').filter(Boolean))

  const earnedBadgesCount = useMemo(() => {
    try {
      const sb = JSON.parse(settings[`scoutbookPlus_${youth}_json`] || '{}')
      if (Array.isArray(sb.meritBadges)) {
        return sb.meritBadges.filter((b: { completed?: boolean; status?: string }) => b.completed || b.status === 'Completed').length
      }
    } catch {
      // ignore
    }
    return 0
  }, [settings, youth])

  const saveCur = async (patch: Partial<typeof cur>) => {
    const nextProfiles = { ...profiles, [youth]: { ...cur, ...patch } }
    await onSaveSettings({
      [EAGLE_RUNWAY_KEY]: JSON.stringify({
        profiles: [nextProfiles.aubree, nextProfiles.chase],
      }),
    })
  }

  const eighteenthIso = useMemo(() => {
    if (!cur.birthDateIso) return ''
    const [y, m, d] = cur.birthDateIso.split('-').map(Number)
    if (!y || !m || !d) return ''
    return `${y + 18}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  }, [cur.birthDateIso])

  const rem21 = Math.max(0, 21 - earnedBadgesCount)

  return (
    <CollapsibleV62Card
      title="Eagle Runway & Court of Honor Planner"
      subtitle="18th-birthday / BOR pace calculator & Court of Honor checklist"
      badge={`${earnedBadgesCount}/21 MB`}
      icon={<Award className="w-5 h-5" />}
    >
      <div className="inline-flex rounded-xl bg-[var(--surface-muted)] p-1 text-xs">
        {(['aubree', 'chase'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setYouth(k)}
            className={`px-3 py-1 rounded-lg font-bold capitalize ${
              youth === k ? 'bg-forest-800 text-white' : ''
            }`}
          >
            {k}
          </button>
        ))}
      </div>

      <div className="rounded-2xl surface-muted p-3.5 text-xs space-y-1">
        <p className="font-extrabold text-[var(--ink-primary)]">
          {rem21 === 0
            ? 'All 21 Merit Badges Met — Ready for Eagle BOR & Court of Honor!'
            : `${rem21} Merit Badge(s) remaining to 21`}
        </p>
        {eighteenthIso && (
          <p className="text-[var(--ink-secondary)]">18th Birthday Cutoff: {eighteenthIso}</p>
        )}
        <p className="text-[var(--ink-secondary)]">
          Court of Honor Checklist: {doneSet.size}/{COH_STEPS.length} complete &middot; Venue: {cur.cohVenue}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
        <label className="space-y-1">
          <span className="font-semibold text-[var(--ink-secondary)]">Birth Date</span>
          <input
            type="date"
            value={cur.birthDateIso}
            onChange={(e) => saveCur({ birthDateIso: e.target.value })}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-1.5"
          />
        </label>
        <label className="space-y-1">
          <span className="font-semibold text-[var(--ink-secondary)]">Target Eagle BOR</span>
          <input
            type="date"
            value={cur.targetBorDateIso}
            onChange={(e) => saveCur({ targetBorDateIso: e.target.value })}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-1.5"
          />
        </label>
        <label className="space-y-1">
          <span className="font-semibold text-[var(--ink-secondary)]">Court of Honor Venue</span>
          <input
            type="text"
            value={cur.cohVenue}
            onChange={(e) => saveCur({ cohVenue: e.target.value })}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-1.5"
          />
        </label>
      </div>

      <div className="space-y-1.5">
        {COH_STEPS.map(([id, label]) => {
          const checked = doneSet.has(id)
          return (
            <label key={id} className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={checked}
                onChange={() => {
                  const next = new Set(doneSet)
                  if (next.has(id)) next.delete(id)
                  else next.add(id)
                  saveCur({ cohDonePipe: Array.from(next).sort().join('|') })
                }}
              />
              <span>{label}</span>
            </label>
          )
        })}
      </div>
    </CollapsibleV62Card>
  )
}

// ============================================================================
// 4. FRONTIER COMMISSIONER ANNUAL CHARTER & VISIT ROLLUP WEB CARD
// ============================================================================

const FRONTIER_ROLLUP_KEY = 'v62FrontierAnnualCharterRollupJson'

export function FrontierCommissionerAnnualCharterRollupWebCard({
  settings,
  commissionerLogs,
  councilEvents,
  onSaveSettings,
}: {
  settings: Record<string, string>
  commissionerLogs: CommissionerLog[]
  councilEvents: CouncilEvent[]
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const fState = useMemo(() => {
    try {
      const p = JSON.parse(settings[FRONTIER_ROLLUP_KEY] || '{}')
      return {
        selectedYear: Number(p.selectedYear || 2026) || 2026,
        assignedUnitsCsv: String(p.assignedUnitsCsv || 'Troop 595, Pack 595'),
        recharterCompletedUnitsPipe: String(p.recharterCompletedUnitsPipe || ''),
        annualCommissionerNotes: String(
          p.annualCommissionerNotes ||
            'Frontier District · Hawk Mountain Council #528 Annual Commissioner Service Summary'
        ),
      }
    } catch {
      return {
        selectedYear: 2026,
        assignedUnitsCsv: 'Troop 595, Pack 595',
        recharterCompletedUnitsPipe: '',
        annualCommissionerNotes:
          'Frontier District · Hawk Mountain Council #528 Annual Commissioner Service Summary',
      }
    }
  }, [settings[FRONTIER_ROLLUP_KEY]])

  const [unitsDraft, setUnitsDraft] = useState(fState.assignedUnitsCsv)
  const [copied, setCopied] = useState(false)

  const prefix = `${fState.selectedYear}-`
  const yrLogs = commissionerLogs.filter((l) => l.contact_date.startsWith(prefix))
  const yrEvents = councilEvents.filter(
    (e) => e.date.startsWith(prefix) && isCouncilEventInPurview(e)
  )
  const assigned = fState.assignedUnitsCsv
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean)
  const doneSet = new Set(fState.recharterCompletedUnitsPipe.split('|').filter(Boolean))

  const saveF = async (patch: Partial<typeof fState>) => {
    await onSaveSettings({ [FRONTIER_ROLLUP_KEY]: JSON.stringify({ ...fState, ...patch }) })
  }

  return (
    <CollapsibleV62Card
      title="Frontier Annual Charter & Commissioner Rollup"
      subtitle="Hawk Mountain Council #528 · Frontier District unit visits & recharter readiness"
      badge={`${doneSet.size}/${assigned.length || 1} Rechartered`}
      icon={<Compass className="w-5 h-5" />}
    >
      <div className="flex gap-2 text-xs">
        {[2026, 2027].map((yr) => (
          <button
            key={yr}
            type="button"
            onClick={() => saveF({ selectedYear: yr })}
            className={`px-3 py-1 rounded-xl font-bold ${
              fState.selectedYear === yr ? 'bg-forest-800 text-white' : 'surface-muted'
            }`}
          >
            {yr} Service Year
          </button>
        ))}
      </div>

      <div className="rounded-2xl surface-muted p-3.5 text-xs space-y-1">
        <p className="font-extrabold text-[var(--ink-primary)]">
          {yrLogs.length} Unit Touchpoint(s) &middot; {yrEvents.length} Purview Event(s)
        </p>
        <p className="text-[var(--ink-secondary)]">
          Strong Units: {yrLogs.filter((l) => l.health_status === 'Strong').length} &middot; Needs Attention:{' '}
          {yrLogs.filter((l) => l.health_status.includes('Attention')).length}
        </p>
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          value={unitsDraft}
          onChange={(e) => setUnitsDraft(e.target.value)}
          placeholder="Assigned Frontier Units (comma-separated)"
          className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
        />
        <button
          type="button"
          onClick={() => saveF({ assignedUnitsCsv: unitsDraft })}
          className="px-3.5 py-2 rounded-xl bg-forest-800 text-white text-xs font-bold"
        >
          Save
        </button>
      </div>

      <div className="space-y-1.5">
        {assigned.map((u) => {
          const checked = doneSet.has(u)
          return (
            <label key={u} className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={checked}
                onChange={() => {
                  const next = new Set(doneSet)
                  if (next.has(u)) next.delete(u)
                  else next.add(u)
                  saveF({ recharterCompletedUnitsPipe: Array.from(next).sort().join('|') })
                }}
              />
              <span className="font-semibold">{u} — Annual Charter Renewal Complete</span>
            </label>
          )
        })}
      </div>

      <button
        type="button"
        onClick={() => {
          navigator.clipboard?.writeText(
            `Frontier District · Hawk Mountain Council #528 (${fState.selectedYear} Rollup): ${yrLogs.length} unit visits, ${doneSet.size}/${assigned.length} units rechartered, ${yrEvents.length} purview schedule events.`
          )
          setCopied(true)
          setTimeout(() => setCopied(false), 1800)
        }}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl surface-muted text-xs font-semibold"
      >
        <Copy className="w-3.5 h-3.5" /> {copied ? 'Copied!' : 'Copy Frontier District Annual Summary'}
      </button>
    </CollapsibleV62Card>
  )
}

// ============================================================================
// 5. DUAL-KIA TIRE TREAD & 12V BATTERY HEALTH WEB CARD
// ============================================================================

const KIA_TIRE_BATT_KEY = 'v62DualKiaTireBatteryJson'

export function DualKiaTireBatteryAndSeasonalHealthWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const [vid, setVid] = useState<'kia-2023' | 'kia-2016'>('kia-2023')
  const specs = useMemo(() => {
    const base: Record<
      string,
      {
        vehicleId: string
        treadFront32nds: number
        treadRear32nds: number
        batteryInstallYm: string
        batteryRestingVolts: number
        washerFluidMode: string
        wiperBladesStatus: string
        notes: string
      }
    > = {
      'kia-2023': {
        vehicleId: 'kia-2023',
        treadFront32nds: 8,
        treadRear32nds: 8,
        batteryInstallYm: '2023-03',
        batteryRestingVolts: 12.6,
        washerFluidMode: 'Winter -20°F De-Icer',
        wiperBladesStatus: 'Clear / Streak-Free',
        notes: '',
      },
      'kia-2016': {
        vehicleId: 'kia-2016',
        treadFront32nds: 7,
        treadRear32nds: 7,
        batteryInstallYm: '2024-09',
        batteryRestingVolts: 12.5,
        washerFluidMode: 'Winter -20°F De-Icer',
        wiperBladesStatus: 'Clear / Streak-Free',
        notes: '',
      },
    }
    try {
      const p = JSON.parse(settings[KIA_TIRE_BATT_KEY] || '{}')
      for (const item of p.vehicles || []) {
        if (item?.vehicleId === 'kia-2023' || item?.vehicleId === 'kia-2016') {
          base[item.vehicleId] = { ...base[item.vehicleId], ...item }
        }
      }
    } catch {
      // ignore
    }
    return base
  }, [settings[KIA_TIRE_BATT_KEY]])

  const cur = specs[vid]
  const minTread = Math.min(cur.treadFront32nds, cur.treadRear32nds)
  const treadStatus =
    minTread <= 2
      ? 'PA Fail Risk (< 3/32")'
      : minTread <= 4
        ? 'Caution · Replace Before Snow'
        : 'PA Pass · Winter Ready'
  const estMiles = Math.max(0, minTread - 2) * 3500

  const saveCur = async (patch: Partial<typeof cur>) => {
    const next = { ...specs, [vid]: { ...cur, ...patch } }
    await onSaveSettings({
      [KIA_TIRE_BATT_KEY]: JSON.stringify({ vehicles: [next['kia-2023'], next['kia-2016']] }),
    })
  }

  return (
    <CollapsibleV62Card
      title="Dual-Kia Tire Tread & 12V Battery Health"
      subtitle="PA inspection 32nds tread depth, winter grip & 12V cold-crank readiness"
      badge={`${minTread}/32" · ${cur.batteryRestingVolts}V`}
      icon={<BatteryCharging className="w-5 h-5" />}
    >
      <div className="inline-flex rounded-xl bg-[var(--surface-muted)] p-1 text-xs">
        <button
          type="button"
          onClick={() => setVid('kia-2023')}
          className={`px-3 py-1 rounded-lg font-bold ${vid === 'kia-2023' ? 'bg-forest-800 text-white' : ''}`}
        >
          My 2023 Kia Soul
        </button>
        <button
          type="button"
          onClick={() => setVid('kia-2016')}
          className={`px-3 py-1 rounded-lg font-bold ${vid === 'kia-2016' ? 'bg-forest-800 text-white' : ''}`}
        >
          Alyssa 2016 Kia Soul
        </button>
      </div>

      <div className="rounded-2xl surface-muted p-3.5 text-xs space-y-1">
        <p className="font-extrabold text-[var(--ink-primary)]">
          {treadStatus} &middot; ~{estMiles.toLocaleString()} tire mi above PA 2/32&quot; min
        </p>
        <p className="text-[var(--ink-secondary)]">
          12V Installed: {cur.batteryInstallYm} ({cur.batteryRestingVolts}V) &middot; Fluid: {cur.washerFluidMode}
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
        <label className="space-y-1">
          <span className="font-semibold">Front (/32&quot;)</span>
          <input
            type="number"
            min={1}
            max={12}
            value={cur.treadFront32nds}
            onChange={(e) => saveCur({ treadFront32nds: Math.min(12, Math.max(1, Number(e.target.value) || 1)) })}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-1.5"
          />
        </label>
        <label className="space-y-1">
          <span className="font-semibold">Rear (/32&quot;)</span>
          <input
            type="number"
            min={1}
            max={12}
            value={cur.treadRear32nds}
            onChange={(e) => saveCur({ treadRear32nds: Math.min(12, Math.max(1, Number(e.target.value) || 1)) })}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-1.5"
          />
        </label>
        <label className="space-y-1">
          <span className="font-semibold">12V Install (YYYY-MM)</span>
          <input
            type="month"
            value={cur.batteryInstallYm}
            onChange={(e) => saveCur({ batteryInstallYm: e.target.value })}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-1.5"
          />
        </label>
        <label className="space-y-1">
          <span className="font-semibold">Resting Volts</span>
          <input
            type="number"
            step="0.1"
            value={cur.batteryRestingVolts}
            onChange={(e) => saveCur({ batteryRestingVolts: Number(e.target.value) || 12.6 })}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-1.5"
          />
        </label>
      </div>
    </CollapsibleV62Card>
  )
}

// ============================================================================
// 6. HOUSEHOLD 19508 EMERGENCY & UTILITY SHUTOFF QUICK-CARD (CO-CAPTAIN SYNCED)
// ============================================================================

export const HOUSEHOLD_EMERGENCY_SHUTOFF_KEY = 'v62HouseholdEmergencyShutoffJson'

const STORM_ITEMS = [
  ['flashlights-charged', 'Headlamps, Lanterns & Power Banks Charged'],
  ['sump-backup-ok', 'Basement / Sump & Gutters Clear Before Heavy Rain/Ice'],
  ['kia-gas-half-tank', '2023 & 2016 Kia Souls >= 1/2 Tank Before Winter Storm'],
  ['water-jugs-stocked', 'Drinking Water & Easy Pantry Meals Stocked'],
  ['med-cooler-packs', 'Ice Packs Frozen & Home First-Aid Kit Stocked'],
  ['donna-checkin-call', 'Check In on Mom (Donna) Before / After Severe Weather'],
] as const

export function HouseholdEmergencyAndShutoffQuickWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const hState = useMemo(() => {
    const def = {
      mainWaterShutoffLoc: 'Basement front wall (quarter-turn ball valve)',
      electricalPanelLoc: 'Basement utility wall — 200A main breaker at top',
      hvacAndFilterSpec: 'Emergency switch at stairs · 16x25x1 pleated filter',
      internetRouterNote: 'Modem + Wi-Fi router power strip (unplug 30s to reset)',
      localEmergencyContacts: 'Birdsboro / Berks Non-Emergency · Alyssa Co-Captain · Mom (Donna)',
      donnaAndDannyQuickNote: 'Donna local errand check-in · Danny (SC) weekly call',
      stormReadyDonePipe: 'flashlights-charged|kia-gas-half-tank',
    }
    try {
      return { ...def, ...JSON.parse(settings[HOUSEHOLD_EMERGENCY_SHUTOFF_KEY] || '{}') }
    } catch {
      return def
    }
  }, [settings[HOUSEHOLD_EMERGENCY_SHUTOFF_KEY]])

  const [water, setWater] = useState(hState.mainWaterShutoffLoc)
  const [breaker, setBreaker] = useState(hState.electricalPanelLoc)
  const [hvac, setHvac] = useState(hState.hvacAndFilterSpec)
  const [contacts, setContacts] = useState(hState.localEmergencyContacts)
  const doneSet = new Set(String(hState.stormReadyDonePipe || '').split('|').filter(Boolean))

  const saveH = async (patch: Partial<typeof hState>) => {
    await onSaveSettings({
      [HOUSEHOLD_EMERGENCY_SHUTOFF_KEY]: JSON.stringify({ ...hState, ...patch }),
    })
  }

  return (
    <CollapsibleV62Card
      title="19508 Emergency & Utility Shutoff Quick-Card"
      subtitle="Offline family shutoff locations & storm readiness (synced with Alyssa)"
      badge={`${doneSet.size}/${STORM_ITEMS.length} Storm Ready`}
      icon={<Home className="w-5 h-5" />}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
        <label className="space-y-1">
          <span className="font-semibold text-[var(--ink-secondary)]">Main Water Shutoff</span>
          <input
            type="text"
            value={water}
            onChange={(e) => setWater(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2"
          />
        </label>
        <label className="space-y-1">
          <span className="font-semibold text-[var(--ink-secondary)]">Electrical Breaker Panel</span>
          <input
            type="text"
            value={breaker}
            onChange={(e) => setBreaker(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2"
          />
        </label>
        <label className="space-y-1">
          <span className="font-semibold text-[var(--ink-secondary)]">HVAC &amp; Filter Size</span>
          <input
            type="text"
            value={hvac}
            onChange={(e) => setHvac(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2"
          />
        </label>
        <label className="space-y-1">
          <span className="font-semibold text-[var(--ink-secondary)]">Quick Contacts (Zero PHI)</span>
          <input
            type="text"
            value={contacts}
            onChange={(e) => setContacts(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2"
          />
        </label>
      </div>

      <button
        type="button"
        onClick={() =>
          saveH({
            mainWaterShutoffLoc: water,
            electricalPanelLoc: breaker,
            hvacAndFilterSpec: hvac,
            localEmergencyContacts: contacts,
          })
        }
        className="px-4 py-2 rounded-xl bg-forest-800 text-white text-xs font-bold"
      >
        Save 19508 Utility Quick-Card
      </button>

      <div className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)]">
        {STORM_ITEMS.map(([id, label]) => {
          const checked = doneSet.has(id)
          return (
            <label key={id} className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={checked}
                onChange={() => {
                  const next = new Set(doneSet)
                  if (next.has(id)) next.delete(id)
                  else next.add(id)
                  saveH({ stormReadyDonePipe: Array.from(next).sort().join('|') })
                }}
              />
              <span>{label}</span>
            </label>
          )
        })}
      </div>
    </CollapsibleV62Card>
  )
}

// ============================================================================
// 7. MASTER GLOBAL COMMAND SEARCH & GEIST VAULT CAPSULE WEB CARD
// ============================================================================

export function MasterCommandSearchAndVaultCapsuleWebCard({
  data,
}: {
  data: BootstrapData
}) {
  const [query, setQuery] = useState('')
  const [year, setYear] = useState(new Date().getFullYear())
  const [copied, setCopied] = useState(false)

  const clinicMap = useMemo(
    () => Object.fromEntries(data.clinics.map((c) => [c.id, c])),
    [data.clinics]
  )
  const badgeMap = useMemo(
    () => Object.fromEntries(data.meritBadges.map((b) => [b.id, b])),
    [data.meritBadges]
  )

  const hits = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (q.length < 2) return []
    const out: { id: string; domain: string; title: string; subtitle: string }[] = []

    for (const c of data.clinics) {
      if (`${c.name} ${c.address} ${c.route_note}`.toLowerCase().includes(q)) {
        out.push({
          id: `c-${c.id}`,
          domain: 'Clinic',
          title: c.name,
          subtitle: `${c.one_way_miles} mi one-way · ${c.est_drive_minutes} min · ${c.address}`,
        })
      }
    }
    for (const pb of data.clinicPlaybooks || []) {
      const cName = clinicMap[pb.clinic_id]?.name || pb.clinic_id
      if (`${cName} ${pb.parking_note} ${pb.provider_prefs} ${pb.lunch_spot} ${pb.notes}`.toLowerCase().includes(q)) {
        out.push({
          id: `pb-${pb.clinic_id}`,
          domain: 'Playbook',
          title: `${cName} Playbook`,
          subtitle: [pb.provider_prefs, pb.parking_note, pb.lunch_spot].filter(Boolean).join(' · '),
        })
      }
    }
    for (const sh of data.shifts) {
      const cName = clinicMap[sh.clinic_id]?.name || sh.clinic_id
      if (`${cName} ${sh.date} ${sh.notes}`.toLowerCase().includes(q)) {
        out.push({
          id: `sh-${sh.id}`,
          domain: 'Shift',
          title: `Derm Partners — ${cName} (${sh.date})`,
          subtitle: `${sh.start_time}–${sh.end_time} · ${sh.round_trip_miles} mi RT`,
        })
      }
    }
    for (const mb of data.meritBadges) {
      if (`${mb.name} ${mb.category} ${mb.notes}`.toLowerCase().includes(q)) {
        out.push({
          id: `mb-${mb.id}`,
          domain: 'Merit Badge',
          title: `${mb.name}${mb.is_eagle ? ' (Eagle Req)' : ''}`,
          subtitle: `${mb.category} · ${mb.notes}`,
        })
      }
    }
    for (const sp of data.scoutProgress) {
      const bName = badgeMap[sp.badge_id]?.name || sp.badge_id
      if (`${sp.scout_name} ${sp.troop} ${bName} ${sp.notes}`.toLowerCase().includes(q)) {
        out.push({
          id: `sp-${sp.id}`,
          domain: 'Merit Badge',
          title: `${sp.scout_name} — ${bName} (${sp.status})`,
          subtitle: `${sp.troop} · ${sp.notes}`,
        })
      }
    }
    for (const ce of data.councilEvents.filter((e) => isCouncilEventInPurview(e))) {
      if (`${ce.title} ${ce.district} ${ce.location} ${ce.notes}`.toLowerCase().includes(q)) {
        out.push({
          id: `ce-${ce.id}`,
          domain: 'Frontier',
          title: `[${ce.district}] ${ce.title}`,
          subtitle: `${ce.date} · ${ce.location}`,
        })
      }
    }
    for (const sl of data.serviceLogs) {
      const kia = sl.vehicle_id === 'kia-2016' ? '2016 Kia Soul' : '2023 Kia Soul'
      if (`${kia} ${sl.service_type} ${sl.date} ${sl.notes}`.toLowerCase().includes(q)) {
        out.push({
          id: `sl-${sl.id}`,
          domain: 'Kia Garage',
          title: `${kia} — ${sl.service_type}`,
          subtitle: `${sl.date} @ ${sl.odometer} mi`,
        })
      }
    }
    for (const fi of data.familyItems) {
      if (`${fi.title} ${fi.lane} ${fi.subtag} ${fi.notes}`.toLowerCase().includes(q)) {
        out.push({
          id: `fi-${fi.id}`,
          domain: 'Family',
          title: `[${fi.lane.toUpperCase()}] ${fi.title}`,
          subtitle: `${fi.subtag} ${fi.due_date}`,
        })
      }
    }
    for (const je of data.journalEntries) {
      if (`${je.entry_date} ${je.prompt_1} ${je.prompt_2} ${je.prompt_3}`.toLowerCase().includes(q)) {
        out.push({
          id: `je-${je.id}`,
          domain: 'Journal',
          title: `Anchor ${je.mode} (${je.entry_date})`,
          subtitle: [je.prompt_1, je.prompt_2].filter(Boolean).join(' · '),
        })
      }
    }
    return out.slice(0, 15)
  }, [query, data, clinicMap, badgeMap])

  const capsule = useMemo(() => {
    const prefix = `${year}-`
    const deduct = Number(data.settings.reimbDeductionMiles || DEFAULT_DEDUCTION_MILES) || DEFAULT_DEDUCTION_MILES
    const rate = Number(data.settings.reimbRatePerMile || DEFAULT_RATE_PER_MILE) || DEFAULT_RATE_PER_MILE
    const yrShifts = data.shifts.filter((s) => s.date.startsWith(prefix))
    const totalMi = Math.round(yrShifts.reduce((a, s) => a + s.round_trip_miles, 0) * 10) / 10
    const reimbUsd =
      Math.round(
        yrShifts.reduce(
          (a, s) => a + computeReimbursementDollars(s.round_trip_miles, deduct, rate, s.clinic_id),
          0
        ) * 100
      ) / 100
    const clinicsCount = new Set(yrShifts.map((s) => s.clinic_id)).size
    const mbDone = data.scoutProgress.filter((p) => p.status === 'Completed').length
    const yrSessions = data.mbSessions.filter((s) => s.date.startsWith(prefix)).length
    const yrComm = (data.commissionerLogs || []).filter((l) => l.contact_date.startsWith(prefix)).length
    const yrPurview = data.councilEvents.filter(
      (e) => e.date.startsWith(prefix) && isCouncilEventInPurview(e)
    ).length
    const yrKia = data.serviceLogs.filter((s) => s.date.startsWith(prefix)).length
    const yrJournal = data.journalEntries.filter((j) => j.entry_date.startsWith(prefix)).length
    return {
      shifts: yrShifts.length,
      clinicsCount,
      totalMi,
      reimbUsd,
      mbDone,
      yrSessions,
      yrComm,
      yrPurview,
      yrKia,
      yrJournal,
    }
  }, [year, data])

  return (
    <CollapsibleV62Card
      title="Master Global Search & Geist Vault Capsule"
      subtitle="Instant offline search across all 8 modules + full-year capstone rollup"
      badge={`${capsule.shifts} Shifts · ${capsule.mbDone} MB`}
      icon={<Search className="w-5 h-5" />}
    >
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search 51 clinics, playbooks, shifts, badges, Frontier, Kia, family, journal..."
        className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3.5 py-2 text-xs"
      />

      {query.trim().length >= 2 && (
        <div className="space-y-2">
          <p className="text-[11px] font-extrabold uppercase text-forest-700 dark:text-gold-300">
            Matches ({hits.length})
          </p>
          {hits.length === 0 ? (
            <p className="text-xs text-[var(--ink-secondary)]">
              No offline records matched &ldquo;{query.trim()}&rdquo;.
            </p>
          ) : (
            hits.map((h) => (
              <div key={h.id} className="rounded-xl surface-muted p-2.5 text-xs space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-forest-800 text-white text-[10px] font-bold">
                    {h.domain}
                  </span>
                  <span className="font-bold text-[var(--ink-primary)]">{h.title}</span>
                </div>
                {h.subtitle && <p className="text-[var(--ink-secondary)]">{h.subtitle}</p>}
              </div>
            ))
          )}
        </div>
      )}

      <div className="pt-2 border-t border-[var(--border-subtle)] space-y-3">
        <div className="flex gap-2 text-xs">
          {[2026, 2027].map((yr) => (
            <button
              key={yr}
              type="button"
              onClick={() => setYear(yr)}
              className={`px-3 py-1 rounded-xl font-bold ${
                year === yr ? 'bg-forest-800 text-white' : 'surface-muted'
              }`}
            >
              {yr} Vault Capsule
            </button>
          ))}
        </div>

        <div className="rounded-2xl surface-muted p-3.5 text-xs space-y-1">
          <p className="font-extrabold text-[var(--ink-primary)]">
            {year} Geist Command Center Rollup
          </p>
          <p>
            Work: {capsule.shifts} shifts across {capsule.clinicsCount} clinics &middot; {capsule.totalMi} total mi &middot; ${capsule.reimbUsd.toFixed(2)} tax-free reimb
          </p>
          <p>
            Scouting: {capsule.mbDone} MB sign-offs &middot; {capsule.yrSessions} sessions &middot; {capsule.yrComm} Frontier visits &middot; {capsule.yrPurview} purview events
          </p>
          <p>
            Home &amp; Anchor: {capsule.yrKia} Kia Soul service logs &middot; {capsule.yrJournal} Anchor reflections
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(
              `Geist Command Center — ${year} Vault Capsule: ${capsule.shifts} shifts (${capsule.totalMi} mi, $${capsule.reimbUsd.toFixed(2)} reimb) | ${capsule.mbDone} MB sign-offs, ${capsule.yrComm} Frontier visits | ${capsule.yrKia} Kia logs, ${capsule.yrJournal} Anchor reflections.`
            )
            setCopied(true)
            setTimeout(() => setCopied(false), 1800)
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl surface-muted text-xs font-semibold"
        >
          <Copy className="w-3.5 h-3.5" /> {copied ? 'Copied!' : `Copy ${year} Geist Vault Summary`}
        </button>
      </div>
    </CollapsibleV62Card>
  )
}
