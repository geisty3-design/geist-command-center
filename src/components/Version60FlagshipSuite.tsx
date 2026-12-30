import React, { useMemo, useState } from 'react'
import {
  Activity,
  Briefcase,
  ChevronDown,
  ChevronUp,
  CloudSnow,
  Compass,
  Edit3,
  ExternalLink,
  Music,
  PackageCheck,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import type { Clinic, MeritBadge, Shift } from '../types'
import { todayIso } from '../utils/date'

// ============================================================================
// GEIST COMMAND CENTER — WAVE 8 (v6.0.0 MILESTONE RELEASE) WEB & IPHONE SUITE
// 1:1 Google Drive JSON compatible with Android (`Version60FlagshipEngines.kt`):
//   1. ShiftSwapAndFloatCoverageWebCard     (Work -> Shifts -> Planners)
//   2. ZeroPhiMohsAndSurgicalStageWebCard   (Work -> Clock & Shifts Planners)
//   3. HmsrSummerCampWeekPlannerWebCard     (Scouting -> Kids Outdoor & Frontier)
//   4. BadgeCounselorGrabAndGoKitWebCard    (Scouting -> 18 Badges -> Workshops)
//   5. WinterCorridorAdvisoryAndBufferWebCard (Driving -> GPS, Trips & Stops)
//   6. MarchingBandAndFamilySizeVaultWebCard (Family -> Sports & Home)
// ============================================================================

function CollapsibleV60Card({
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

const NON_REIMB_IDS = new Set(['pottstown', 'douglassville', 'exeter', 'wyomissing', 'west-lawn'])

function parseHhMmV60(raw: string, fallbackMin: number): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec((raw || '').trim())
  if (!m) return fallbackMin
  return ((Number(m[1]) * 60 + Number(m[2])) % 1440 + 1440) % 1440
}

function minTo12hV60(min: number): string {
  const norm = ((Math.round(min) % 1440) + 1440) % 1440
  const hh24 = Math.floor(norm / 60)
  const mm = norm % 60
  const sfx = hh24 >= 12 ? 'PM' : 'AM'
  const hh12 = hh24 % 12 === 0 ? 12 : hh24 % 12
  return `${hh12}:${String(mm).padStart(2, '0')} ${sfx}`
}

// ============================================================================
// 1. SHIFT SWAPS, FLOAT COVERAGE & CLINIC LEAD DIRECTORY
// ============================================================================

interface ShiftSwapWebEntry {
  id: string
  dateIso: string
  clinicId: string
  clinicName: string
  coworkerName: string
  coverageKind: 'EXTRA_FLOAT' | 'SWAP_COVERED' | 'SWAP_OWED'
  shiftHours: number
  isOvertime: boolean
  tradeSettled: boolean
  notes: string
}

interface ClinicLeadWebContact {
  clinicId: string
  leadOrCoordinatorName: string
  deskOrTextHint: string
  floatTip: string
}

const DEFAULT_LEADS_V60: ClinicLeadWebContact[] = [
  {
    clinicId: 'exeter',
    leadOrCoordinatorName: 'Exeter Lead MA',
    deskOrTextHint: 'Front Pod / Back Nurse Station',
    floatTip: 'Home corridor · $0.00 mileage reimb',
  },
  {
    clinicId: 'wyomissing',
    leadOrCoordinatorName: 'Wyomissing Lead MA',
    deskOrTextHint: 'Main Clinical Pod',
    floatTip: 'Home corridor · $0.00 mileage reimb',
  },
  {
    clinicId: 'lancaster',
    leadOrCoordinatorName: 'Lancaster Lead MA',
    deskOrTextHint: 'Surgical / Medical Pod',
    floatTip: 'Reimbursable US-222 S float ($0.76/mi after 6.9 mi)',
  },
  {
    clinicId: 'lewisburg',
    leadOrCoordinatorName: 'Lewisburg Lead MA',
    deskOrTextHint: 'North Clinical Station',
    floatTip: 'High-mileage US-15 N float · confirm early arrival',
  },
]

export function ShiftSwapAndFloatCoverageWebCard({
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
      const p = JSON.parse(settings.v60ShiftSwapDirectoryJson || 'null')
      if (p) {
        return {
          swaps: Array.isArray(p.swaps) ? (p.swaps as ShiftSwapWebEntry[]) : [],
          contacts:
            Array.isArray(p.contacts) && p.contacts.length > 0
              ? (p.contacts as ClinicLeadWebContact[])
              : DEFAULT_LEADS_V60,
        }
      }
    } catch {
      // ignore
    }
    return { swaps: [] as ShiftSwapWebEntry[], contacts: DEFAULT_LEADS_V60 }
  }, [settings.v60ShiftSwapDirectoryJson])

  const hourlyRate = Number(settings.hourlyRateUsd || 21.96)
  const mileRate = Number(settings.reimbRatePerMile || 0.76)
  const deductMiles = Number(settings.reimbDeductionMiles || 6.9)

  const [tab, setTab] = useState<'swaps' | 'leads'>('swaps')
  const [clinicId, setClinicId] = useState('lancaster')
  const [dateIso, setDateIso] = useState(today)
  const [coworker, setCoworker] = useState('')
  const [kind, setKind] = useState<ShiftSwapWebEntry['coverageKind']>('EXTRA_FLOAT')
  const [hours, setHours] = useState('8.0')
  const [isOt, setIsOt] = useState(false)

  const [leadName, setLeadName] = useState('')
  const [leadHint, setLeadHint] = useState('')

  const persist = async (next: typeof state) => {
    await onSaveSettings({ v60ShiftSwapDirectoryJson: JSON.stringify(next) })
  }

  const openCount = state.swaps.filter((s) => !s.tradeSettled).length
  const clinicMap = new Map(clinics.map((c) => [c.id, c]))

  return (
    <CollapsibleV60Card
      title="Shift Swaps, Float Coverage & Lead Directory"
      subtitle="Log float coverage ($21.96/hr + $0.76/mi), trade-backs & per-office Lead MA contacts"
      badge={openCount > 0 ? `${openCount} open` : `${state.swaps.length} logged`}
      icon={<Briefcase className="w-5 h-5" />}
    >
      <div className="flex gap-2">
        {(
          [
            ['swaps', 'Float & Swaps'],
            ['leads', 'Clinic Lead Contacts'],
          ] as const
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold ${
              tab === k
                ? 'bg-forest-800 text-gold-300'
                : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      <select
        value={clinicId}
        onChange={(e) => setClinicId(e.target.value)}
        className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs font-semibold"
      >
        {clinics.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name} ({c.one_way_miles} mi one-way)
          </option>
        ))}
      </select>

      {tab === 'swaps' ? (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input
              type="date"
              value={dateIso}
              onChange={(e) => setDateIso(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              value={coworker}
              onChange={(e) => setCoworker(e.target.value)}
              placeholder="Coworker / Team"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
            />
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as ShiftSwapWebEntry['coverageKind'])}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
            >
              <option value="EXTRA_FLOAT">Extra Float (+Pay)</option>
              <option value="SWAP_COVERED">Covered Coworker (Owed)</option>
              <option value="SWAP_OWED">Coworker Covered Me</option>
            </select>
            <div className="flex items-center gap-2">
              <input
                type="number"
                step="0.5"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                className="w-16 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-1.5 text-xs"
              />
              {kind === 'EXTRA_FLOAT' && (
                <label className="flex items-center gap-1 text-xs font-bold">
                  <input type="checkbox" checked={isOt} onChange={(e) => setIsOt(e.target.checked)} />
                  OT
                </label>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const cName = clinicMap.get(clinicId)?.name || clinicId
              const entry: ShiftSwapWebEntry = {
                id: `swap-${Date.now()}`,
                dateIso: dateIso || today,
                clinicId,
                clinicName: cName,
                coworkerName: coworker.trim() || 'Clinic Team',
                coverageKind: kind,
                shiftHours: Math.max(1, Number(hours) || 8),
                isOvertime: isOt,
                tradeSettled: kind === 'EXTRA_FLOAT',
                notes: '',
              }
              persist({ ...state, swaps: [entry, ...state.swaps] })
              setCoworker('')
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-forest-800 text-white text-xs font-bold"
          >
            <Plus className="w-3.5 h-3.5" />
            Log Float / Shift Swap
          </button>

          <div className="space-y-2">
            {state.swaps.map((s) => {
              const rt = (clinicMap.get(s.clinicId)?.one_way_miles ?? 12) * 2
              const reimb = NON_REIMB_IDS.has(s.clinicId)
                ? 0
                : Math.max(0, rt - deductMiles) * mileRate
              const wage =
                s.coverageKind === 'EXTRA_FLOAT'
                  ? s.shiftHours * hourlyRate * (s.isOvertime ? 1.5 : 1)
                  : 0
              return (
                <div
                  key={s.id}
                  className="rounded-2xl bg-[var(--surface-muted)] p-3 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-xs font-extrabold">
                      {s.dateIso} · {s.clinicName} ({s.coworkerName})
                    </div>
                    <div className="text-[11px] text-[var(--ink-secondary)]">
                      {s.coverageKind} · {s.shiftHours}h · Est. ${(wage + reimb).toFixed(2)} (Reimb $
                      {reimb.toFixed(2)})
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        persist({
                          ...state,
                          swaps: state.swaps.map((x) =>
                            x.id === s.id ? { ...x, tradeSettled: !x.tradeSettled } : x
                          ),
                        })
                      }
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                        s.tradeSettled
                          ? 'bg-emerald-700 text-white'
                          : 'border border-[var(--border-subtle)]'
                      }`}
                    >
                      {s.tradeSettled ? 'Settled ✓' : 'Open'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        persist({ ...state, swaps: state.swaps.filter((x) => x.id !== s.id) })
                      }
                      className="p-1 text-[var(--ink-secondary)] hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {(() => {
            const hit = state.contacts.find((c) => c.clinicId === clinicId)
            const cName = clinicMap.get(clinicId)?.name || clinicId
            return (
              <>
                {hit && (
                  <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-1">
                    <div className="text-xs font-extrabold">
                      {cName} · {hit.leadOrCoordinatorName}
                    </div>
                    <div className="text-xs">Pod / Station: {hit.deskOrTextHint}</div>
                    {hit.floatTip && (
                      <div className="text-[11px] text-[var(--ink-secondary)]">{hit.floatTip}</div>
                    )}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={leadName}
                    onChange={(e) => setLeadName(e.target.value)}
                    placeholder={`${cName} Lead MA / Coordinator`}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={leadHint}
                    onChange={(e) => setLeadHint(e.target.value)}
                    placeholder="Pod / Station / Float Check-In"
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!leadName.trim()) return
                    const updated: ClinicLeadWebContact = {
                      clinicId,
                      leadOrCoordinatorName: leadName.trim(),
                      deskOrTextHint: leadHint.trim() || 'Clinical Pod',
                      floatTip: '',
                    }
                    const rest = state.contacts.filter((c) => c.clinicId !== clinicId)
                    persist({ ...state, contacts: [...rest, updated] })
                    setLeadName('')
                    setLeadHint('')
                  }}
                  className="px-3.5 py-1.5 rounded-full bg-forest-800 text-white text-xs font-bold"
                >
                  Save {cName} Lead Note
                </button>
              </>
            )
          })()}
        </div>
      )}
    </CollapsibleV60Card>
  )
}

// ============================================================================
// 2. ZERO-PHI MOHS & SURGICAL TRAY FLOW
// ============================================================================

export function ZeroPhiMohsAndSurgicalStageWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const today = todayIso()
  const surg = useMemo(() => {
    const def = {
      dateIso: today,
      clinicId: 'exeter',
      stageOneLayers: 0,
      stageTwoPlusLayers: 0,
      closuresAndRepairs: 0,
      standardExcisions: 0,
      sterilePacksReadyPar: 10,
      packsAutoclavedToday: 0,
      pressureDressingsApplied: 0,
    }
    try {
      const p = JSON.parse(settings.v60MohsSurgicalStageJson || 'null')
      return p ? { ...def, ...p } : def
    } catch {
      return def
    }
  }, [settings.v60MohsSurgicalStageJson, today])

  const traysUsed =
    surg.stageOneLayers +
    surg.stageTwoPlusLayers +
    surg.closuresAndRepairs +
    surg.standardExcisions
  const packsLeft = Math.max(0, surg.sterilePacksReadyPar + surg.packsAutoclavedToday - traysUsed)
  const needsAutoclave = packsLeft <= 2 && traysUsed > 0

  const persist = async (next: typeof surg) => {
    await onSaveSettings({ v60MohsSurgicalStageJson: JSON.stringify(next) })
  }

  return (
    <CollapsibleV60Card
      title="Zero-PHI Mohs & Surgical Tray Flow"
      subtitle="Stage I/II+ layers, closures, excisions & live sterile instrument pack par"
      badge={needsAutoclave ? 'Autoclave!' : `${packsLeft} packs left`}
      icon={<Activity className="w-5 h-5" />}
    >
      {needsAutoclave && (
        <div className="rounded-2xl bg-forest-900 text-gold-300 p-3 text-xs font-bold">
          ⚠️ Sterile Pack Alert: Only {packsLeft} sterile packs remaining against {traysUsed}{' '}
          stages/closures — start autoclave turnaround!
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {(
          [
            ['stageOneLayers', 'Mohs Stage I Layers'],
            ['stageTwoPlusLayers', 'Mohs Stage II+ Layers'],
            ['closuresAndRepairs', 'Closures / Flaps / Grafts'],
            ['standardExcisions', 'Standard Surgical Excisions'],
            ['pressureDressingsApplied', 'Pressure Dressings Applied'],
            ['sterilePacksReadyPar', 'Morning Sterile Packs Par'],
            ['packsAutoclavedToday', 'Packs Autoclaved Mid-Day'],
          ] as const
        ).map(([field, label]) => (
          <div
            key={field}
            className="rounded-2xl bg-[var(--surface-muted)] p-3 flex items-center justify-between gap-2"
          >
            <span className="text-xs font-bold">{label}</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  persist({
                    ...surg,
                    [field]: Math.max(field === 'sterilePacksReadyPar' ? 1 : 0, surg[field] - 1),
                  })
                }
                className="px-2 py-0.5 rounded border border-[var(--border-subtle)] text-xs font-bold"
              >
                -
              </button>
              <span className="w-6 text-center text-xs font-extrabold tabular-nums">
                {surg[field]}
              </span>
              <button
                type="button"
                onClick={() => persist({ ...surg, [field]: surg[field] + 1 })}
                className="px-2 py-0.5 rounded border border-[var(--border-subtle)] text-xs font-bold"
              >
                +
              </button>
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() =>
          persist({
            ...surg,
            dateIso: today,
            stageOneLayers: 0,
            stageTwoPlusLayers: 0,
            closuresAndRepairs: 0,
            standardExcisions: 0,
            packsAutoclavedToday: 0,
            pressureDressingsApplied: 0,
          })
        }
        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[var(--border-subtle)] text-xs font-bold"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        Reset for New Surgical Day
      </button>
    </CollapsibleV60Card>
  )
}

// ============================================================================
// 3. HMSR SUMMER CAMP WEEK PLANNER
// ============================================================================

const CAMP_READY_WEB = [
  ['med-abc', 'BSA Health Forms Parts A, B & C Signed (Youth & Adult)'],
  ['swim-gear', 'Swim Suit, Towel & Water Shoes for Sunday Swim Check'],
  ['oa-sash', 'Kittatinny Lodge #5 OA Sash Packed for Call-Out / Social'],
  ['class-a', 'Full Field Uniform (Class A) for Evening Retreat & Campfires'],
  ['rain-boots', 'Rain Jacket, Broken-In Hiking Boots & Extra Socks'],
  ['prereqs', 'Merit Badge Prerequisites Printed / Signed Before Monday 9 AM'],
] as const

export function HmsrSummerCampWeekPlannerWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const camp = useMemo(() => {
    const def = {
      campWeekLabel: 'HMSR Summer Camp · Hawk Mountain #528',
      campsiteName: 'Hawk Mountain Campsite',
      chadSwimClassification: 'Swimmer',
      chadLeaderDutyNote: 'Two-Deep Adult Coverage · Kittatinny Lodge #5 OA Call-Out',
      youthSchedules: [
        {
          youthId: 'aubree',
          youthName: 'Aubree',
          swimClassification: 'Swimmer',
          block9am: 'Environmental Science / Eagle Required',
          block10am: 'Lifesaving / Aquatics',
          block11am: 'Cooking / Trail to Eagle',
          block2pm: 'Astronomy / Nature Lodge',
          block3pm: 'Archery / Shooting Sports',
          block4pmOpen: 'Open Aquatics / Handicraft',
          tradingPostBudgetUsd: 65,
          tradingPostSpentUsd: 0,
        },
        {
          youthId: 'chase',
          youthName: 'Chase',
          swimClassification: 'Swimmer',
          block9am: 'Trail to First Class Outdoor Skills',
          block10am: 'Swimming Merit Badge',
          block11am: 'First Aid / Scoutcraft',
          block2pm: 'Space Exploration / STEM',
          block3pm: 'Rifle / Archery Range',
          block4pmOpen: 'GaGa Pit / Open Boating',
          tradingPostBudgetUsd: 65,
          tradingPostSpentUsd: 0,
        },
      ],
      campChecklistDonePipe: 'med-abc|swim-gear',
    }
    try {
      const p = JSON.parse(settings.v60HmsrSummerCampJson || 'null')
      if (p && Array.isArray(p.youthSchedules) && p.youthSchedules.length > 0) return { ...def, ...p }
    } catch {
      // ignore
    }
    return def
  }, [settings.v60HmsrSummerCampJson])

  const [youthId, setYouthId] = useState<'aubree' | 'chase'>('aubree')
  const active = camp.youthSchedules.find((y: any) => y.youthId === youthId) || camp.youthSchedules[0]
  const doneSet = new Set((camp.campChecklistDonePipe || '').split('|').filter(Boolean))

  const persist = async (next: typeof camp) => {
    await onSaveSettings({ v60HmsrSummerCampJson: JSON.stringify(next) })
  }

  return (
    <CollapsibleV60Card
      title="HMSR Summer Camp Week Planner"
      subtitle={`${camp.campsiteName} · Aubree & Chase daily MB blocks, Swim Checks & Kittatinny #5 Call-Out`}
      badge={`${doneSet.size}/${CAMP_READY_WEB.length} ready`}
      icon={<Compass className="w-5 h-5" />}
    >
      <div className="flex gap-2">
        {camp.youthSchedules.map((y: any) => (
          <button
            key={y.youthId}
            type="button"
            onClick={() => setYouthId(y.youthId)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold ${
              y.youthId === active.youthId
                ? 'bg-forest-800 text-gold-300'
                : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
            }`}
          >
            {y.youthName} ({y.swimClassification})
          </button>
        ))}
      </div>

      <div className="rounded-2xl bg-[var(--surface-muted)] p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-extrabold">{active.youthName} · Daily HMSR Program Blocks</div>
          <div className="flex gap-1">
            {['Swimmer', 'Beginner', 'Learner'].map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() =>
                  persist({
                    ...camp,
                    youthSchedules: camp.youthSchedules.map((y: any) =>
                      y.youthId === active.youthId ? { ...y, swimClassification: lvl } : y
                    ),
                  })
                }
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                  active.swimClassification === lvl
                    ? 'bg-forest-800 text-white'
                    : 'border border-[var(--border-subtle)]'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        {(
          [
            ['block9am', '9:00 AM'],
            ['block10am', '10:00 AM'],
            ['block11am', '11:00 AM'],
            ['block2pm', '2:00 PM'],
            ['block3pm', '3:00 PM'],
            ['block4pmOpen', '4:00 PM'],
          ] as const
        ).map(([field, slot]) => (
          <div key={field} className="flex items-center gap-2 text-xs">
            <span className="w-16 font-extrabold text-gold-600 dark:text-gold-400 shrink-0">{slot}</span>
            <input
              type="text"
              value={active[field] || ''}
              onChange={(e) =>
                persist({
                  ...camp,
                  youthSchedules: camp.youthSchedules.map((y: any) =>
                    y.youthId === active.youthId ? { ...y, [field]: e.target.value } : y
                  ),
                })
              }
              className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1 text-xs"
            />
          </div>
        ))}

        <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)] text-xs font-bold">
          <span>
            Trading Post: ${Number(active.tradingPostSpentUsd).toFixed(0)} / $
            {Number(active.tradingPostBudgetUsd).toFixed(0)}
          </span>
          <div className="flex gap-1">
            {[-5, 5].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() =>
                  persist({
                    ...camp,
                    youthSchedules: camp.youthSchedules.map((y: any) =>
                      y.youthId === active.youthId
                        ? { ...y, tradingPostSpentUsd: Math.max(0, y.tradingPostSpentUsd + d) }
                        : y
                    ),
                  })
                }
                className="px-2.5 py-0.5 rounded border border-[var(--border-subtle)]"
              >
                {d > 0 ? '+$5' : '-$5'}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        {CAMP_READY_WEB.map(([id, label]) => {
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
                  persist({ ...camp, campChecklistDonePipe: Array.from(next).join('|') })
                }}
              />
              <span className={checked ? 'line-through opacity-70' : ''}>{label}</span>
            </label>
          )
        })}
      </div>
    </CollapsibleV60Card>
  )
}

// ============================================================================
// 4. 18-BADGE COUNSELOR GRAB-AND-GO DEMO TOTE
// ============================================================================

const DEFAULT_BADGE_GEAR_WEB: Record<string, string[]> = {
  'first-aid': [
    'Personal First Aid Kit Sample & Exam Gloves',
    'SAM Splint, Triangular Bandages & Roller Gauze',
    'EpiPen Trainer & Tourniquet / Hemostatic Demo',
    'AED Trainer Reference Cards & Blue Cards',
  ],
  'emergency-preparedness': [
    '72-Hour Family Go-Bag Demo Tote',
    'NOAA Weather Radio, Headlamp & Whistle',
    'Emergency Contact / ICS Chart Handouts',
  ],
  lifesaving: [
    'Rescue Throw Bag & Ring Buoy Line',
    'Reach-Throw-Row-Go Scenario Cards',
    'Dry Towel, Whistle & Aquatics Safety Checklist',
  ],
  'healthcare-professions': [
    'Stethoscope, BP Cuff & Pulse Oximeter (Demo)',
    'CCMA / MD / PA / NP / RN Career Scope Matrix',
    'HIPAA & Sterile Technique Talking Points',
  ],
  astronomy: [
    'Red-Beam Night Flashlight & Planisphere Star Wheel',
    'Binoculars / Telescope Finder Chart',
    'Light Pollution & Constellation Sketch Sheets',
  ],
  'space-exploration': [
    'Estes Model Rocket Demo, Engines & Igniters',
    'Launch Pad / Recovery Wadding Safety Checklist',
    'NASA / Artemis Mission Patch Design Templates',
  ],
  geocaching: [
    'Handheld GPS / Compass & Practice Micro/Ammo Caches',
    'Travel Bug Sample, Logbook Strips & Leave No Trace Card',
  ],
}

export function BadgeCounselorGrabAndGoKitWebCard({
  meritBadges,
  settings,
  onSaveSettings,
}: {
  meritBadges: MeritBadge[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const [badgeId, setBadgeId] = useState('first-aid')
  const savedArr = useMemo<any[]>(() => {
    try {
      const arr = JSON.parse(settings.v60BadgeCounselorKitJson || 'null')
      if (Array.isArray(arr)) return arr
    } catch {
      // ignore
    }
    return []
  }, [settings.v60BadgeCounselorKitJson])

  const hit = savedArr.find((x) => x.badgeId === badgeId)
  const gearItems: string[] = hit?.gearPipe
    ? hit.gearPipe.split('||').filter(Boolean)
    : DEFAULT_BADGE_GEAR_WEB[badgeId] || [
        'Current Scouting America Merit Badge Pamphlet & Workbook',
        'Blue Cards, Pens & Two-Deep Adult Sign-In Sheet',
      ]
  const packedSet = new Set<string>(hit?.packedPipe ? hit.packedPipe.split('||').filter(Boolean) : [])

  const saveBadge = async (nextGear: string[], nextPacked: string[]) => {
    const rest = savedArr.filter((x) => x.badgeId !== badgeId)
    await onSaveSettings({
      v60BadgeCounselorKitJson: JSON.stringify([
        ...rest,
        { badgeId, gearPipe: nextGear.join('||'), packedPipe: nextPacked.join('||') },
      ]),
    })
  }

  return (
    <CollapsibleV60Card
      title="18-Badge Grab-and-Go Demo Tote"
      subtitle="Pack physical teaching props, workbooks & Blue Cards for Mon / Tue / Sat sessions"
      badge={`${packedSet.size}/${gearItems.length} packed`}
      icon={<PackageCheck className="w-5 h-5" />}
    >
      <select
        value={badgeId}
        onChange={(e) => setBadgeId(e.target.value)}
        className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs font-semibold"
      >
        {meritBadges.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        ))}
      </select>

      <div className="space-y-1.5">
        {gearItems.map((item) => {
          const packed = packedSet.has(item)
          return (
            <label key={item} className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={packed}
                onChange={() => {
                  const next = new Set(packedSet)
                  if (packed) next.delete(item)
                  else next.add(item)
                  saveBadge(gearItems, Array.from(next))
                }}
              />
              <span className={packed ? 'line-through opacity-70' : ''}>{item}</span>
            </label>
          )
        })}
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => saveBadge(gearItems, gearItems)}
          className="px-3.5 py-1.5 rounded-full bg-forest-800 text-white text-xs font-bold"
        >
          Pack All ✓
        </button>
        <button
          type="button"
          onClick={() => saveBadge(gearItems, [])}
          className="px-3.5 py-1.5 rounded-full border border-[var(--border-subtle)] text-xs font-bold"
        >
          Unpack / Reset
        </button>
      </div>
    </CollapsibleV60Card>
  )
}

// ============================================================================
// 5. WINTER WEATHER & PENNDOT CORRIDOR BUFFER
// ============================================================================

export function WinterCorridorAdvisoryAndBufferWebCard({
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
  const winter = useMemo(() => {
    const def = {
      conditionCode: 'CLEAR',
      activeCorridor: 'US-422',
      deIceKiaMinutes: 0,
      corridorNote: '',
    }
    try {
      const p = JSON.parse(settings.v60WinterCorridorAdvisoryJson || 'null')
      return p ? { ...def, ...p } : def
    } catch {
      return def
    }
  }, [settings.v60WinterCorridorAdvisoryJson])

  const defaultCid = shifts.find((s) => s.date >= today)?.clinic_id || 'lancaster'
  const [clinicId, setClinicId] = useState(defaultCid)
  const clinic = clinics.find((c) => c.id === clinicId) || clinics[0]
  const baseDrive = clinic?.est_drive_minutes ?? 30

  const meta =
    winter.conditionCode === 'RAIN_FOG'
      ? { pct: 0.12, flat: 10, label: 'Rain / Ridge Fog' }
      : winter.conditionCode === 'SNOW_ICE'
        ? { pct: 0.25, flat: 20, label: 'Snow / Wintry Mix' }
        : winter.conditionCode === 'PENNDOT_45MPH'
          ? { pct: 0.35, flat: 25, label: 'PennDOT 45 MPH Restriction' }
          : { pct: 0, flat: 0, label: 'Clear Corridor' }

  const addedMin = Math.round(baseDrive * meta.pct) + meta.flat + Number(winter.deIceKiaMinutes || 0)
  const safeDrive = baseDrive + addedMin
  const startMin = parseHhMmV60('08:00', 480)
  const leaveMin = startMin - (safeDrive + 15)
  const wakeMin = leaveMin - 45
  const bedMin = wakeMin - (7.5 * 60 + 15)

  const persist = async (next: typeof winter) => {
    await onSaveSettings({ v60WinterCorridorAdvisoryJson: JSON.stringify(next) })
  }

  return (
    <CollapsibleV60Card
      title="Winter Weather & PennDOT Corridor Buffer"
      subtitle={`${clinic?.name || clinicId} (${winter.activeCorridor}) · Safe Leave ${minTo12hV60(leaveMin)} · Bed ${minTo12hV60(bedMin)}`}
      badge={addedMin > 0 ? `+${addedMin}m buffer` : 'Clear'}
      icon={<CloudSnow className="w-5 h-5" />}
    >
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['CLEAR', 'Clear (+0m)'],
            ['RAIN_FOG', 'Rain / Fog (+10m + 12%)'],
            ['SNOW_ICE', 'Snow / Ice (+20m + 25%)'],
            ['PENNDOT_45MPH', 'PennDOT 45 MPH (+25m + 35%)'],
          ] as const
        ).map(([code, lbl]) => (
          <button
            key={code}
            type="button"
            onClick={() => persist({ ...winter, conditionCode: code })}
            className={`px-3 py-1 rounded-full text-xs font-bold ${
              winter.conditionCode === code
                ? 'bg-forest-800 text-gold-300'
                : 'border border-[var(--border-subtle)]'
            }`}
          >
            {lbl}
          </button>
        ))}
        <button
          type="button"
          onClick={() =>
            persist({ ...winter, deIceKiaMinutes: winter.deIceKiaMinutes > 0 ? 0 : 10 })
          }
          className={`px-3 py-1 rounded-full text-xs font-bold ${
            winter.deIceKiaMinutes > 0
              ? 'bg-sky-700 text-white'
              : 'border border-[var(--border-subtle)]'
          }`}
        >
          🧊 +10m Kia De-Ice
        </button>
      </div>

      <select
        value={clinicId}
        onChange={(e) => setClinicId(e.target.value)}
        className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs font-semibold"
      >
        {clinics.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name} ({c.est_drive_minutes}m base drive)
          </option>
        ))}
      </select>

      <div className="rounded-2xl bg-forest-900 text-white p-4 space-y-1">
        <div className="text-[11px] font-extrabold uppercase tracking-wider text-gold-300">
          {meta.label} · {clinic?.name} ({safeDrive}m safe drive)
        </div>
        <div className="text-sm font-extrabold">
          Leave 19508 by {minTo12hV60(leaveMin)} · Wake {minTo12hV60(wakeMin)} · Bed{' '}
          {minTo12hV60(bedMin)}
        </div>
        <div className="text-[11px] text-white/75">
          Base drive {baseDrive}m + Weather/De-Ice buffer +{addedMin}m
        </div>
      </div>

      <a
        href="https://www.511pa.com/"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[var(--border-subtle)] text-xs font-bold"
      >
        <ExternalLink className="w-3.5 h-3.5" />
        Open 511PA Live PennDOT Corridor Conditions
      </a>
    </CollapsibleV60Card>
  )
}

// ============================================================================
// 6. AUBREE MARCHING BAND HUB & FAMILY SIZES / GIFT VAULT
// ============================================================================

const BAND_UNIFORM_WEB = [
  ['shako-plume', 'Shako Box & Uniform Garment Bag'],
  ['gauntlets-gloves', 'Clean Marching Gloves (+ Spare Pair) & Gauntlets'],
  ['dinkles', 'Polished Dinkles Marching Shoes'],
  ['black-socks', 'Calf-Length Plain Black Socks (No Logos)'],
  ['show-shirt', 'Band Show Shirt & Compression Shorts Underneath'],
  ['instrument-lyre', 'Instrument, Extra Reeds/Valve Oil, Flip Folder & Lyre'],
  ['water-jug', 'Labeled Insulated 1/2-Gallon Band Water Jug'],
] as const

export function MarchingBandAndFamilySizeVaultWebCard({
  settings,
  onSaveSettings,
  defaultTab = 'band',
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
  defaultTab?: 'band' | 'sizes'
}) {
  const vault = useMemo(() => {
    const def = {
      showTitle: 'Aubree Marching Band · Field Show & Halftime',
      nextEventVenue: 'Friday Halftime / Cavalcade Competition',
      callTime12h: '5:15 PM',
      uniformCheckedPipe: 'dinkles|black-socks',
      latestScoreOrPlacement: '',
      familySizes: [
        {
          personId: 'alyssa',
          personName: 'Alyssa',
          shirtSize: "Women's M",
          pantsOrShortsSize: 'M / 8',
          shoeOrCleatSize: "Women's 8",
          gloveOrHatSpec: '',
          giftIdeasNote: 'Date night spots, cozy hoodies & travel tumbler ideas',
        },
        {
          personId: 'aubree',
          personName: 'Aubree',
          shirtSize: 'Youth XL / Adult S',
          pantsOrShortsSize: 'Adult S',
          shoeOrCleatSize: "Women's 7.5 (Softball Cleat 8)",
          gloveOrHatSpec: '12" Fastpitch Glove',
          giftIdeasNote: 'Softball batting gloves, band merch & Scout camp gear',
        },
        {
          personId: 'chase',
          personName: 'Chase',
          shirtSize: 'Youth L',
          pantsOrShortsSize: 'Youth L',
          shoeOrCleatSize: 'Youth 5.5 (Cleat 6)',
          gloveOrHatSpec: '11.5" Infield Glove · Youth M Football Gloves',
          giftIdeasNote: 'Baseball gear, Phillies/Eagles hoodie & Scout headlamp',
        },
        {
          personId: 'donna',
          personName: 'Mom (Donna)',
          shirtSize: "Women's L",
          pantsOrShortsSize: 'L',
          shoeOrCleatSize: "Women's 8.5",
          gloveOrHatSpec: '',
          giftIdeasNote: 'Favorite snacks, framed grandkids photos & porch items',
        },
        {
          personId: 'danny',
          personName: 'Danny (SC)',
          shirtSize: "Men's XL",
          pantsOrShortsSize: '36x32',
          shoeOrCleatSize: "Men's 11",
          gloveOrHatSpec: 'Fitted / Snapback Hat',
          giftIdeasNote: 'Philly sports care package & birthday ideas',
        },
      ],
    }
    try {
      const p = JSON.parse(settings.v60BandAndFamilySizesJson || 'null')
      if (p && Array.isArray(p.familySizes) && p.familySizes.length > 0) return { ...def, ...p }
    } catch {
      // ignore
    }
    return def
  }, [settings.v60BandAndFamilySizesJson])

  const [tab, setTab] = useState<'band' | 'sizes'>(defaultTab)
  const [personId, setPersonId] = useState('aubree')
  const [editingSize, setEditingSize] = useState(false)
  const activePerson =
    vault.familySizes.find((p: any) => p.personId === personId) || vault.familySizes[0]
  const checkedSet = new Set((vault.uniformCheckedPipe || '').split('|').filter(Boolean))

  const persist = async (next: typeof vault) => {
    await onSaveSettings({ v60BandAndFamilySizesJson: JSON.stringify(next) })
  }

  return (
    <CollapsibleV60Card
      title={
        defaultTab === 'sizes'
          ? 'Family Sizes, Cleat Specs & Gift Vault'
          : 'Aubree Marching Band & Family Sizes Hub'
      }
      subtitle={`Halftime/competition uniform check (${checkedSet.size}/${BAND_UNIFORM_WEB.length}) + Family clothing/cleat & gift vault`}
      badge={tab === 'band' ? `Call ${vault.callTime12h}` : '5 profiles'}
      icon={<Music className="w-5 h-5" />}
    >
      <div className="flex gap-2">
        {(
          [
            ['band', 'Aubree Marching Band'],
            ['sizes', 'Sizes & Gift Vault'],
          ] as const
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold ${
              tab === k
                ? 'bg-forest-800 text-gold-300'
                : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {tab === 'band' ? (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={vault.nextEventVenue}
              onChange={(e) => persist({ ...vault, nextEventVenue: e.target.value })}
              placeholder="Stadium / Competition Venue"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs font-semibold"
            />
            <input
              type="text"
              value={vault.callTime12h}
              onChange={(e) => persist({ ...vault, callTime12h: e.target.value })}
              placeholder="Call Time (e.g. 5:15 PM)"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs font-semibold"
            />
          </div>
          <div className="space-y-1.5">
            {BAND_UNIFORM_WEB.map(([id, label]) => {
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
                      persist({ ...vault, uniformCheckedPipe: Array.from(next).join('|') })
                    }}
                  />
                  <span className={checked ? 'line-through opacity-70' : ''}>{label}</span>
                </label>
              )
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {vault.familySizes.map((p: any) => (
              <button
                key={p.personId}
                type="button"
                onClick={() => {
                  setPersonId(p.personId)
                  setEditingSize(false)
                }}
                className={`px-3 py-1 rounded-full text-xs font-bold ${
                  p.personId === activePerson.personId
                    ? 'bg-forest-800 text-white'
                    : 'border border-[var(--border-subtle)]'
                }`}
              >
                {p.personName}
              </button>
            ))}
          </div>

          <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold">{activePerson.personName}</span>
              <button
                type="button"
                onClick={() => setEditingSize((v) => !v)}
                className="p-1 rounded border border-[var(--border-subtle)]"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="text-xs">
              Shirt: <strong>{activePerson.shirtSize}</strong> · Pants/Shorts:{' '}
              <strong>{activePerson.pantsOrShortsSize}</strong>
            </div>
            <div className="text-xs">
              Shoes / Cleats: <strong>{activePerson.shoeOrCleatSize}</strong>
            </div>
            {activePerson.giftIdeasNote && (
              <div className="text-[11px] text-[var(--ink-secondary)]">
                Gift Ideas: {activePerson.giftIdeasNote}
              </div>
            )}

            {editingSize && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                {(
                  [
                    ['shirtSize', 'Shirt Size'],
                    ['pantsOrShortsSize', 'Pants/Shorts Size'],
                    ['shoeOrCleatSize', 'Shoe / Cleat Size'],
                    ['giftIdeasNote', 'Gift Ideas'],
                  ] as const
                ).map(([field, ph]) => (
                  <input
                    key={field}
                    type="text"
                    value={activePerson[field] || ''}
                    onChange={(e) =>
                      persist({
                        ...vault,
                        familySizes: vault.familySizes.map((x: any) =>
                          x.personId === activePerson.personId
                            ? { ...x, [field]: e.target.value }
                            : x
                        ),
                      })
                    }
                    placeholder={ph}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1 text-xs"
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </CollapsibleV60Card>
  )
}
