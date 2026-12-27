import React, { useMemo, useState } from 'react'
import {
  Activity,
  Building2,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  CreditCard,
  Edit3,
  Plus,
  ShieldCheck,
  Tent,
  Trash2,
} from 'lucide-react'
import type { Clinic, Shift, TimeEntry, Vehicle } from '../types'
import { todayIso } from '../utils/date'

// ============================================================================
// GEIST COMMAND CENTER — WAVE 5 (v5.7.0): TRAVEL CCMA CLINICAL MASTERY,
// DUAL-KIA LIFECYCLE, CAMPOUT GRUB/DUTY & FAMILY GEAR / BILLS SUITE
// 1:1 JSON schema compatible with Android (`Version57FlagshipEngines.kt`)!
// ============================================================================

function CollapsibleV57Card({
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
          <span className="p-1.5 rounded-full bg-[var(--surface-muted)]">
            {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </div>
      </div>
      {open && <div className="space-y-4 pt-1">{children}</div>}
    </section>
  )
}

// ============================================================================
// 1. [WORK -> SHIFTS PLANNERS] CLINIC ARRIVAL, SCRUBS & BUILDING ACCESS VAULT
// ============================================================================

export interface WebClinicArrivalEntry {
  clinicId: string
  scrubRule: string
  doorEntryNote: string
  parkingNote: string
  breakroomNote: string
  chartingWifiNote: string
  leadContactNote: string
}

const ARRIVAL_PRESETS: Record<string, WebClinicArrivalEntry> = {
  exeter: {
    clinicId: 'exeter',
    scrubRule: 'Navy / Forest Derm Scrubs + DP Badge',
    doorEntryNote: 'Home-cluster Berks office · staff rear door opens 7:15 AM',
    parkingNote: 'Rear staff parking lane behind medical commons ($0 home cluster)',
    breakroomNote: 'Full fridge, Keurig & microwave in rear staff lounge',
    chartingWifiNote: 'DP Staff Wi-Fi · ModMed rooming stations in hallway pod',
    leadContactNote: 'Exeter Lead MA / Charge Desk',
  },
  wyomissing: {
    clinicId: 'wyomissing',
    scrubRule: 'Navy / Black Scrubs + Closed-Toe Clinical Sneakers',
    doorEntryNote: 'Suite staff keypad entry · arrive 15m early on Mohs days',
    parkingNote: 'Outer perimeter staff spaces ($0 home cluster)',
    breakroomNote: 'Breakroom fridge + filtered water bottle filler',
    chartingWifiNote: 'DP Clinical Wi-Fi · dual Mohs + general derm pods',
    leadContactNote: 'Wyomissing Pod Lead',
  },
  'west-lawn': {
    clinicId: 'west-lawn',
    scrubRule: 'Navy / Charcoal Scrubs + Badge',
    doorEntryNote: 'Side staff door off medical plaza drive',
    parkingNote: 'Side lot employee spaces ($0 home cluster)',
    breakroomNote: 'Compact breakroom — fridge + microwave',
    chartingWifiNote: 'DP Staff Wi-Fi · hallway iPad docks',
    leadContactNote: 'West Lawn Front Desk Lead',
  },
  pottstown: {
    clinicId: 'pottstown',
    scrubRule: 'Navy / Pewter Scrubs + Warm Layer (AC runs cool)',
    doorEntryNote: 'Staff entrance on side of professional building',
    parkingNote: 'Open surface lot — outer row ($0 home cluster)',
    breakroomNote: 'Full fridge + microwave + toaster oven',
    chartingWifiNote: 'DP Staff Wi-Fi · verify biopsy label printer roll on arrival',
    leadContactNote: 'Pottstown Lead CCMA',
  },
  douglassville: {
    clinicId: 'douglassville',
    scrubRule: 'Navy / Charcoal Derm Scrubs',
    doorEntryNote: '5 min hop off Rt 422 from Birdsboro · side staff entry',
    parkingNote: 'Rear employee spots ($0 home cluster)',
    breakroomNote: 'Breakroom fridge & coffee station',
    chartingWifiNote: 'DP Staff Wi-Fi · check LN2 Dewar fill first thing',
    leadContactNote: 'Douglassville Charge MA',
  },
  kutztown: {
    clinicId: 'kutztown',
    scrubRule: 'Navy / Black Scrubs + DP Badge',
    doorEntryNote: 'Rt 222 N corridor · staff entry unlocks 7:30 AM ($0.76/mi reimbursable)',
    parkingNote: 'Side employee lot — plenty of open spaces',
    breakroomNote: 'Fridge + microwave · Weis/Sheetz 2 min away on Kutztown Rd',
    chartingWifiNote: 'DP Staff Wi-Fi · check path pickup bin before 3:30 PM',
    leadContactNote: 'Kutztown Office Lead',
  },
  lancaster: {
    clinicId: 'lancaster',
    scrubRule: 'Navy Scrubs + Lab Jacket Layer',
    doorEntryNote: 'Rt 222 S travel float · check in at staff pod ($0.76/mi reimbursable)',
    parkingNote: 'Designated staff lot — no garage fee',
    breakroomNote: 'Large breakroom with 2 fridges + microwave',
    chartingWifiNote: 'DP Staff Wi-Fi · high-volume biopsy & cryo pods',
    leadContactNote: 'Lancaster Clinical Lead',
  },
  lewisburg: {
    clinicId: 'lewisburg',
    scrubRule: 'Navy / Charcoal Scrubs + Travel Coffee Mug',
    doorEntryNote: 'I-80 / US-15 long-haul float · top reimbursement shift ($0.76/mi)',
    parkingNote: 'Medical plaza employee parking',
    breakroomNote: 'Full breakroom — pack cooler bag for drive home',
    chartingWifiNote: 'DP Staff Wi-Fi · confirm courier specimen pickup cutoff',
    leadContactNote: 'Lewisburg Office Manager',
  },
  hanover: {
    clinicId: 'hanover',
    scrubRule: 'Navy / Black Scrubs',
    doorEntryNote: 'US-30 W long-haul float · arrive 15m before first patient ($0.76/mi)',
    parkingNote: 'Surface lot staff row',
    breakroomNote: 'Fridge + microwave in staff kitchen',
    chartingWifiNote: 'DP Staff Wi-Fi · sync specimen log before end-of-day wrap',
    leadContactNote: 'Hanover Lead MA',
  },
}

function defaultArrival(clinicId: string): WebClinicArrivalEntry {
  return (
    ARRIVAL_PRESETS[clinicId] || {
      clinicId,
      scrubRule: 'Navy / Charcoal Derm Scrubs + Badge',
      doorEntryNote: 'Staff side entrance · check lead MA keypad note',
      parkingNote: 'Employee lot (rear/side rows · leave front row for patients)',
      breakroomNote: 'Fridge + microwave in staff breakroom',
      chartingWifiNote: 'EMA / ModMed iPad & rooming terminal',
      leadContactNote: 'Front Desk / Lead CCMA Pod',
    }
  )
}

export function ClinicArrivalAndScrubsVaultWebCard({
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
  const smartId = useMemo(() => {
    const up = [...shifts]
      .filter((s) => s.date >= today)
      .sort((a, b) => `${a.date}_${a.start_time}`.localeCompare(`${b.date}_${b.start_time}`))[0]
    return up?.clinic_id || clinics[0]?.id || 'exeter'
  }, [shifts, today, clinics])

  const [selectedId, setSelectedId] = useState(smartId)
  const vaultMap = useMemo(() => {
    const map: Record<string, WebClinicArrivalEntry> = { ...ARRIVAL_PRESETS }
    try {
      const arr = JSON.parse(settings.v57ClinicArrivalVaultJson || '[]')
      if (Array.isArray(arr)) {
        for (const item of arr) {
          if (item?.clinicId) {
            map[item.clinicId] = { ...defaultArrival(item.clinicId), ...item }
          }
        }
      }
    } catch {
      // keep presets
    }
    return map
  }, [settings.v57ClinicArrivalVaultJson])

  const entry = vaultMap[selectedId] || defaultArrival(selectedId)
  const clinicName = clinics.find((c) => c.id === selectedId)?.name || selectedId
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<WebClinicArrivalEntry>(entry)

  const openEditor = () => {
    setDraft(entry)
    setEditing((v) => !v)
  }

  return (
    <CollapsibleV57Card
      title="Clinic Arrival, Scrubs & Building Access Vault"
      subtitle="Staff door entry, parking row, scrubs, breakroom & charting setup across all 51 offices"
      badge={clinicName}
      icon={<Building2 className="w-4 h-4" />}
    >
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={selectedId}
          onChange={(e) => {
            setSelectedId(e.target.value)
            setEditing(false)
          }}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs font-bold"
        >
          {clinics.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={openEditor}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--surface-muted)] text-xs font-bold"
        >
          <Edit3 className="w-3.5 h-3.5" />
          {editing ? 'Close' : 'Edit Arrival Card'}
        </button>
      </div>

      <div className="rounded-2xl surface-muted p-4 grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
        <div><strong>👕 Scrubs / Dress:</strong> {entry.scrubRule}</div>
        <div><strong>🚪 Staff Door / Keypad:</strong> {entry.doorEntryNote}</div>
        <div><strong>🅿️ Staff Parking:</strong> {entry.parkingNote}</div>
        <div><strong>☕ Breakroom:</strong> {entry.breakroomNote}</div>
        <div><strong>💻 Wi-Fi &amp; Charting:</strong> {entry.chartingWifiNote}</div>
        <div><strong>🩺 Office Lead / Pod:</strong> {entry.leadContactNote}</div>
      </div>

      {editing && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            value={draft.scrubRule}
            onChange={(e) => setDraft({ ...draft, scrubRule: e.target.value })}
            placeholder="Scrubs / Dress Rule"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={draft.doorEntryNote}
            onChange={(e) => setDraft({ ...draft, doorEntryNote: e.target.value })}
            placeholder="Staff Door / Entry Note"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={draft.parkingNote}
            onChange={(e) => setDraft({ ...draft, parkingNote: e.target.value })}
            placeholder="Staff Parking Note"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={draft.breakroomNote}
            onChange={(e) => setDraft({ ...draft, breakroomNote: e.target.value })}
            placeholder="Breakroom Note"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={draft.chartingWifiNote}
            onChange={(e) => setDraft({ ...draft, chartingWifiNote: e.target.value })}
            placeholder="Wi-Fi & Charting Terminal"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={draft.leadContactNote}
            onChange={(e) => setDraft({ ...draft, leadContactNote: e.target.value })}
            placeholder="Lead CCMA / Front Desk"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
          />
          <div className="sm:col-span-2">
            <button
              type="button"
              onClick={async () => {
                const nextMap = { ...vaultMap, [selectedId]: { ...draft, clinicId: selectedId } }
                await onSaveSettings({
                  v57ClinicArrivalVaultJson: JSON.stringify(Object.values(nextMap)),
                })
                setEditing(false)
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
            >
              <Check className="w-3.5 h-3.5 text-gold-300" />
              Save {clinicName} Arrival Card
            </button>
          </div>
        </div>
      )}
    </CollapsibleV57Card>
  )
}

// ============================================================================
// 2. [WORK -> CLOCK & SHIFTS] ZERO-PHI DAILY PROCEDURE & SPECIMEN TALLY
// ============================================================================

export interface WebProcedureTallyRow {
  dateIso: string
  clinicId: string
  biopsies: number
  cryoAssists: number
  excisionsSutures: number
  mohsStages: number
  injectionsPatch: number
  pathologyJarsVerified: number
  notes: string
}

export function ClinicProcedureTallyWebCard({
  clinics,
  shifts,
  timeEntries,
  settings,
  onSaveSettings,
}: {
  clinics: Clinic[]
  shifts: Shift[]
  timeEntries: TimeEntry[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const today = todayIso()
  const [dateIso, setDateIso] = useState(today)
  const defaultClinic =
    timeEntries.find((e) => !e.clock_out_time)?.clinic_id ||
    shifts.find((s) => s.date === today)?.clinic_id ||
    clinics[0]?.id ||
    'exeter'
  const [clinicId, setClinicId] = useState(defaultClinic)
  const [copied, setCopied] = useState(false)
  const [exactDrafts, setExactDrafts] = useState<Record<string, string>>({})

  const rows: WebProcedureTallyRow[] = useMemo(() => {
    try {
      const parsed = JSON.parse(settings.v57ClinicProcedureTalliesJson || '[]')
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }, [settings.v57ClinicProcedureTalliesJson])

  const current: WebProcedureTallyRow = useMemo(
    () =>
      rows.find((r) => r.dateIso === dateIso && r.clinicId === clinicId) || {
        dateIso,
        clinicId,
        biopsies: 0,
        cryoAssists: 0,
        excisionsSutures: 0,
        mohsStages: 0,
        injectionsPatch: 0,
        pathologyJarsVerified: 0,
        notes: '',
      },
    [rows, dateIso, clinicId]
  )

  const rollup = useMemo(() => {
    const ym = today.slice(0, 7)
    const yr = today.slice(0, 4)
    const assistsOf = (r: WebProcedureTallyRow) =>
      (r.biopsies || 0) +
      (r.cryoAssists || 0) +
      (r.excisionsSutures || 0) +
      (r.mohsStages || 0) +
      (r.injectionsPatch || 0)
    const todayRows = rows.filter((r) => r.dateIso === today)
    const monthRows = rows.filter((r) => r.dateIso.startsWith(ym))
    const ytdRows = rows.filter((r) => r.dateIso.startsWith(yr))
    return {
      todayAssists: todayRows.reduce((s, r) => s + assistsOf(r), 0),
      monthAssists: monthRows.reduce((s, r) => s + assistsOf(r), 0),
      ytdAssists: ytdRows.reduce((s, r) => s + assistsOf(r), 0),
      ytdBiopsies: ytdRows.reduce((s, r) => s + (r.biopsies || 0), 0),
      ytdJars: ytdRows.reduce((s, r) => s + (r.pathologyJarsVerified || 0), 0),
      officesYtd: new Set(ytdRows.map((r) => r.clinicId)).size,
    }
  }, [rows, today])

  const updateField = async (
    field: keyof Omit<WebProcedureTallyRow, 'dateIso' | 'clinicId' | 'notes'>,
    delta: number,
    exact?: number
  ) => {
    const nextVal = Math.max(0, exact !== undefined ? exact : (current[field] || 0) + delta)
    const updated: WebProcedureTallyRow = { ...current, [field]: nextVal }
    const others = rows.filter((r) => !(r.dateIso === dateIso && r.clinicId === clinicId))
    await onSaveSettings({
      v57ClinicProcedureTalliesJson: JSON.stringify(
        [updated, ...others].sort((a, b) => b.dateIso.localeCompare(a.dateIso))
      ),
    })
  }

  const fields: {
    key: keyof Omit<WebProcedureTallyRow, 'dateIso' | 'clinicId' | 'notes'>
    label: string
  }[] = [
    { key: 'biopsies', label: 'Shave / Punch Biopsies' },
    { key: 'cryoAssists', label: 'Cryotherapy (LN2) Assists' },
    { key: 'excisionsSutures', label: 'Excisions & Suture Removals' },
    { key: 'mohsStages', label: 'Mohs Surgery Stages' },
    { key: 'injectionsPatch', label: 'Biologics / Kenalog / Patch' },
    { key: 'pathologyJarsVerified', label: 'Pathology Jars Double-Checked ✓' },
  ]

  return (
    <CollapsibleV57Card
      title="Zero-PHI Procedure & Specimen Tally"
      subtitle="Biopsies, LN2 cryo, excisions, Mohs & verified pathology jars for annual CCMA review"
      badge={`${rollup.todayAssists} Today · ${rollup.ytdAssists} YTD`}
      icon={<Activity className="w-4 h-4" />}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={dateIso}
            onChange={(e) => setDateIso(e.target.value)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
          />
          <select
            value={clinicId}
            onChange={(e) => setClinicId(e.target.value)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs font-bold"
          >
            {clinics.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <span className="text-xs font-mono font-bold text-forest-800 dark:text-gold-300">
          YTD Verified Jars: {rollup.ytdJars} · {rollup.officesYtd} Offices
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {fields.map((f) => {
          const val = current[f.key] || 0
          const draft = exactDrafts[f.key] ?? ''
          return (
            <div key={f.key} className="rounded-2xl surface-muted p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold">{f.label}</span>
                <span className="font-mono text-sm font-extrabold text-forest-800 dark:text-gold-300">
                  {val}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-1">
                  {([-1, 1, 5] as const).map((step) => (
                    <button
                      key={step}
                      type="button"
                      onClick={() => updateField(f.key, step)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-extrabold ${
                        step < 0
                          ? 'bg-red-500/12 text-red-700 dark:text-red-300'
                          : 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                      }`}
                    >
                      {step > 0 ? `+${step}` : step}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    value={draft}
                    onChange={(e) => setExactDrafts((p) => ({ ...p, [f.key]: e.target.value }))}
                    placeholder="Exact"
                    className="w-18 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-1 text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!draft.trim()) return
                      const n = Number.parseInt(draft, 10)
                      if (!Number.isNaN(n) && n >= 0) {
                        await updateField(f.key, 0, n)
                        setExactDrafts((p) => ({ ...p, [f.key]: '' }))
                      }
                    }}
                    className="px-2.5 py-1 rounded-lg bg-forest-800 text-white text-[11px] font-bold"
                  >
                    Set
                  </button>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      <button
        type="button"
        onClick={async () => {
          const summary = [
            `Travel CCMA Clinical Volume Summary (${today.slice(0, 4)} · Zero-PHI)`,
            `• Distinct Dermatology Partners Offices Supported: ${rollup.officesYtd}`,
            `• YTD Total Procedure Assists: ${rollup.ytdAssists} (${rollup.ytdBiopsies} Biopsies)`,
            `• YTD Pathology Specimen Jars Double-Checked & Verified: ${rollup.ytdJars}`,
            `• Current Month Assists: ${rollup.monthAssists}`,
          ].join('\n')
          await navigator.clipboard.writeText(summary)
          setCopied(true)
          setTimeout(() => setCopied(false), 2500)
        }}
        className="w-full py-2 px-4 rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--surface-muted)] text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
      >
        <Copy className="w-3.5 h-3.5" />
        {copied ? 'Copied Annual Review Clinical Summary!' : 'Copy Annual Review Clinical Volume Summary (Zero-PHI)'}
      </button>
    </CollapsibleV57Card>
  )
}

// ============================================================================
// 3. [DRIVING -> GARAGE & ODO] DUAL-KIA SEASONAL & WEAR-PART LIFECYCLE
// ============================================================================

const WINTER_ITEMS: [string, string][] = [
  ['washer_fluid', '-20°F De-Icer Washer Fluid Topped Off'],
  ['scraper_brush', 'Snow Brush & Ice Scraper in Hatch'],
  ['tire_psi', 'Cold Tire PSI Checked (33–35 PSI + Spare/Inflator)'],
  ['jump_pack', '12V Jump Pack / Cables Charged in Trunk'],
  ['blanket_kit', 'Emergency Blanket, Flashlight & First-Aid Kit'],
  ['reg_ins_card', 'Current PA Registration & State Farm Card in Glovebox'],
]

export function DualKiaSeasonalLifecycleWebCard({
  vehicles,
  activeVehicleId,
  settings,
  onSaveSettings,
}: {
  vehicles: Vehicle[]
  activeVehicleId: string
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const vehicle = vehicles.find((v) => v.id === activeVehicleId) || vehicles[0]
  if (!vehicle) return null
  const key = `v57KiaLifecycle_${vehicle.id}`
  const state = useMemo(() => {
    const def = {
      vehicleId: vehicle.id,
      treadDepth32nds: vehicle.id === 'kia-2016' ? 7 : 8,
      brakePadMm: vehicle.id === 'kia-2016' ? 6 : 7,
      batteryInstalledYm: vehicle.id === 'kia-2016' ? '2024-10' : '2023-08',
      wiperReplacedIso: '2026-05-01',
      cabinAirFilterOdo: Math.max(0, vehicle.odometer - 5000),
      engineAirFilterOdo: Math.max(0, vehicle.odometer - 8000),
      winterChecklistDonePipe: 'washer_fluid|reg_ins_card',
    }
    try {
      const o = JSON.parse(settings[key] || 'null')
      return o && typeof o === 'object' ? { ...def, ...o } : def
    } catch {
      return def
    }
  }, [settings, key, vehicle.id, vehicle.odometer])

  const save = async (patch: Partial<typeof state>) => {
    await onSaveSettings({ [key]: JSON.stringify({ ...state, ...patch }) })
  }

  const doneSet = new Set(
    String(state.winterChecklistDonePipe || '')
      .split('|')
      .filter(Boolean)
  )
  const treadBadge =
    state.treadDepth32nds <= 2
      ? 'PA FAIL RISK (≤2/32")'
      : state.treadDepth32nds <= 4
        ? 'WINTER WATCH'
        : 'HEALTHY'

  return (
    <CollapsibleV57Card
      title={`${vehicle.name} · Tires, Battery, Brakes & PA Winter Readiness`}
      subtitle='32nds tread depth (PA 2/32" legal floor), brake pad mm, 12V battery age & seasonal checklist'
      badge={`${state.treadDepth32nds}/32" · ${doneSet.size}/${WINTER_ITEMS.length} Winter`}
      icon={<Car className="w-4 h-4" />}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-2xl surface-muted p-3.5 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-extrabold uppercase text-[var(--ink-secondary)]">
              Tire Tread ({treadBadge})
            </div>
            <div className="text-xl font-extrabold font-mono">{state.treadDepth32nds}/32&quot;</div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => save({ treadDepth32nds: Math.max(1, state.treadDepth32nds - 1) })}
              className="px-2.5 py-1 rounded-xl bg-red-500/12 text-red-700 dark:text-red-300 font-mono text-xs font-bold"
            >
              -1
            </button>
            <button
              type="button"
              onClick={() => save({ treadDepth32nds: Math.min(12, state.treadDepth32nds + 1) })}
              className="px-2.5 py-1 rounded-xl bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 font-mono text-xs font-bold"
            >
              +1
            </button>
          </div>
        </div>

        <div className="rounded-2xl surface-muted p-3.5 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-extrabold uppercase text-[var(--ink-secondary)]">
              Brake Pads ({state.brakePadMm <= 3 ? 'SERVICE SOON' : 'HEALTHY'})
            </div>
            <div className="text-xl font-extrabold font-mono">{state.brakePadMm} mm</div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => save({ brakePadMm: Math.max(1, state.brakePadMm - 1) })}
              className="px-2.5 py-1 rounded-xl bg-red-500/12 text-red-700 dark:text-red-300 font-mono text-xs font-bold"
            >
              -1
            </button>
            <button
              type="button"
              onClick={() => save({ brakePadMm: Math.min(12, state.brakePadMm + 1) })}
              className="px-2.5 py-1 rounded-xl bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 font-mono text-xs font-bold"
            >
              +1
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
        <label className="rounded-2xl surface-muted p-3 block">
          <span className="text-[11px] text-[var(--ink-secondary)] block mb-1">12V Battery Installed (YYYY-MM)</span>
          <input
            type="month"
            value={state.batteryInstalledYm}
            onChange={(e) => save({ batteryInstalledYm: e.target.value })}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs font-mono"
          />
        </label>
        <label className="rounded-2xl surface-muted p-3 block">
          <span className="text-[11px] text-[var(--ink-secondary)] block mb-1">Wiper Blades Replaced</span>
          <input
            type="date"
            value={state.wiperReplacedIso}
            onChange={(e) => save({ wiperReplacedIso: e.target.value })}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs font-mono"
          />
        </label>
        <div className="rounded-2xl surface-muted p-3 flex flex-col justify-between">
          <span className="text-[11px] text-[var(--ink-secondary)]">
            Cabin Air Filter: {(vehicle.odometer - state.cabinAirFilterOdo).toLocaleString()} mi ago
          </span>
          <button
            type="button"
            onClick={() => save({ cabinAirFilterOdo: vehicle.odometer })}
            className="mt-1 px-3 py-1.5 rounded-xl bg-forest-800 text-white text-xs font-bold"
          >
            Reset @ {vehicle.odometer.toLocaleString()} mi
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {WINTER_ITEMS.map(([k, label]) => {
          const checked = doneSet.has(k)
          return (
            <label
              key={k}
              className="flex items-center gap-2.5 rounded-xl surface-muted px-3 py-2 text-xs cursor-pointer"
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => {
                  const next = new Set(doneSet)
                  if (next.has(k)) next.delete(k)
                  else next.add(k)
                  void save({ winterChecklistDonePipe: Array.from(next).join('|') })
                }}
              />
              <span className={checked ? 'line-through text-[var(--ink-secondary)]' : 'font-semibold'}>
                {label}
              </span>
            </label>
          )
        })}
      </div>
    </CollapsibleV57Card>
  )
}

// ============================================================================
// 4. [SCOUTING -> OUTDOOR] CAMPOUT DUTY ROSTER & PATROL GRUB PLANNER
// ============================================================================

export function CampoutDutyAndGrubPlannerWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const plans = useMemo(() => {
    const def = [
      {
        id: 'campgrub-default',
        eventName: 'Hawk Mountain Weekend Campout',
        campground: 'Hawk Mountain Scout Reservation (HMSR)',
        weekendDateIso: todayIso(),
        headcount: 8,
        totalGrubBudgetUsd: 120,
        fridayCrackerBarrel: 'Cheese, crackers, pepperoni & hot cocoa',
        saturdayBreakfast: 'Pancakes, sausage links & fruit',
        saturdayLunch: 'Trail subs, chips, apples & trail mix',
        saturdayDinner: 'Dutch-oven chili, cornbread & cobbler',
        sundayBreakfast: 'Oatmeal packets, bagels & camp breakdown',
        headCook: 'Patrol Cook Rotation',
        cleanupCrew: '3-Bucket Wash Crew (Hot Wash / Rinse / Sanitize)',
        waterAndFiremn: "Firem'n Chit & Water Jug Crew",
        groceryItemsPipe:
          'Ground beef / turkey||Chili beans & diced tomatoes||Cornbread mix||Pancake mix & syrup||Sub rolls & deli meat||Apples & trail mix',
        packedGroceryPipe: '',
      },
    ]
    try {
      const arr = JSON.parse(settings.v57CampoutGrubPlansJson || 'null')
      return Array.isArray(arr) && arr.length > 0 ? arr : def
    } catch {
      return def
    }
  }, [settings.v57CampoutGrubPlansJson])

  const plan = plans[0]
  const perScout = Math.round((Math.max(0, plan.totalGrubBudgetUsd) / Math.max(1, plan.headcount)) * 100) / 100
  const items = String(plan.groceryItemsPipe || '')
    .split('||')
    .map((s) => s.trim())
    .filter(Boolean)
  const packed = new Set(
    String(plan.packedGroceryPipe || '')
      .split('||')
      .map((s) => s.trim())
      .filter(Boolean)
  )
  const [newItem, setNewItem] = useState('')
  const [budgetDraft, setBudgetDraft] = useState('')
  const [copied, setCopied] = useState(false)

  const savePlan = async (patch: Partial<typeof plan>) => {
    const next = [{ ...plan, ...patch }, ...plans.slice(1)]
    await onSaveSettings({ v57CampoutGrubPlansJson: JSON.stringify(next) })
  }

  return (
    <CollapsibleV57Card
      title="Campout Duty Roster & Patrol Grub Planner"
      subtitle="HMSR / Kittatinny #5 weekend menu, 3-bucket duty crew & per-Scout grub budget"
      badge={`$${perScout.toFixed(2)}/Scout`}
      icon={<Tent className="w-4 h-4" />}
    >
      <div className="rounded-2xl bg-forest-900 text-white p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm sm:text-base font-extrabold">{plan.eventName}</div>
          <div className="text-xs text-gold-300">{plan.campground}</div>
          <div className="text-xs text-forest-100/90 mt-1">
            {plan.headcount} Campers · Total Budget ${Number(plan.totalGrubBudgetUsd).toFixed(2)} &rarr;{' '}
            <strong>${perScout.toFixed(2)} per person</strong>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => savePlan({ headcount: Math.max(1, plan.headcount - 1) })}
            className="px-2.5 py-1 rounded-lg bg-white/15 text-xs font-mono font-bold"
          >
            -1 Camper
          </button>
          <button
            type="button"
            onClick={() => savePlan({ headcount: plan.headcount + 1 })}
            className="px-2.5 py-1 rounded-lg bg-white/15 text-xs font-mono font-bold"
          >
            +1 Camper
          </button>
          <button
            type="button"
            onClick={() => savePlan({ totalGrubBudgetUsd: Math.max(0, plan.totalGrubBudgetUsd - 10) })}
            className="px-2.5 py-1 rounded-lg bg-white/15 text-xs font-mono font-bold"
          >
            -$10
          </button>
          <button
            type="button"
            onClick={() => savePlan({ totalGrubBudgetUsd: plan.totalGrubBudgetUsd + 10 })}
            className="px-2.5 py-1 rounded-lg bg-gold-500 text-forest-950 text-xs font-mono font-extrabold"
          >
            +$10
          </button>
          <input
            type="number"
            min={0}
            value={budgetDraft}
            onChange={(e) => setBudgetDraft(e.target.value)}
            placeholder="Exact $"
            className="w-20 rounded-lg bg-black/35 border border-white/20 px-2 py-1 text-xs font-mono text-white"
          />
          <button
            type="button"
            onClick={async () => {
              const n = Number(budgetDraft)
              if (!Number.isNaN(n) && n >= 0 && budgetDraft.trim()) {
                await savePlan({ totalGrubBudgetUsd: n })
                setBudgetDraft('')
              }
            }}
            className="px-2.5 py-1 rounded-lg bg-gold-500 text-forest-950 text-xs font-extrabold"
          >
            Set
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
        <input
          type="text"
          value={plan.saturdayBreakfast}
          onChange={(e) => savePlan({ saturdayBreakfast: e.target.value })}
          placeholder="Saturday Breakfast"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2"
        />
        <input
          type="text"
          value={plan.saturdayLunch}
          onChange={(e) => savePlan({ saturdayLunch: e.target.value })}
          placeholder="Saturday Lunch"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2"
        />
        <input
          type="text"
          value={plan.saturdayDinner}
          onChange={(e) => savePlan({ saturdayDinner: e.target.value })}
          placeholder="Saturday Dinner"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2"
        />
        <input
          type="text"
          value={plan.headCook}
          onChange={(e) => savePlan({ headCook: e.target.value })}
          placeholder="Head Cook Assignment"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        {items.map((item) => {
          const isDone = packed.has(item)
          return (
            <label key={item} className="flex items-center gap-2 rounded-xl surface-muted px-3 py-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={isDone}
                onChange={() => {
                  const next = new Set(packed)
                  if (next.has(item)) next.delete(item)
                  else next.add(item)
                  void savePlan({ packedGroceryPipe: Array.from(next).join('||') })
                }}
              />
              <span className={isDone ? 'line-through text-[var(--ink-secondary)]' : 'font-semibold'}>
                {item}
              </span>
            </label>
          )
        })}
      </div>

      <div className="flex items-center gap-2">
        <input
          type="text"
          value={newItem}
          onChange={(e) => setNewItem(e.target.value)}
          placeholder="Add campout grub item..."
          className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
        />
        <button
          type="button"
          onClick={async () => {
            const clean = newItem.replace(/\|\|/g, ' ').trim()
            if (!clean) return
            await savePlan({ groceryItemsPipe: Array.from(new Set([...items, clean])).join('||') })
            setNewItem('')
          }}
          className="px-3.5 py-2 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
        >
          + Add Grub
        </button>
        <button
          type="button"
          onClick={async () => {
            const txt = `⚜️ ${plan.eventName} (${plan.campground})\n${plan.headcount} Campers · $${Number(plan.totalGrubBudgetUsd).toFixed(2)} ($${perScout.toFixed(2)}/person)\nSat Breakfast: ${plan.saturdayBreakfast}\nSat Lunch: ${plan.saturdayLunch}\nSat Dinner: ${plan.saturdayDinner}\nCook: ${plan.headCook} · Cleanup: ${plan.cleanupCrew}`
            await navigator.clipboard.writeText(txt)
            setCopied(true)
            setTimeout(() => setCopied(false), 2500)
          }}
          className="px-3.5 py-2 rounded-xl bg-gold-500 text-forest-950 text-xs font-extrabold"
        >
          {copied ? 'Copied!' : 'Copy Sheet'}
        </button>
      </div>
    </CollapsibleV57Card>
  )
}

// ============================================================================
// 5. [FAMILY -> SPORTS] AUBREE & CHASE GEAR BAG, JERSEY & BAND READINESS
// ============================================================================

const DEFAULT_WEB_LOCKERS = [
  {
    id: 'aubree-softball',
    childKey: 'aubree',
    bagTitle: 'Aubree · Fastpitch Softball Game Bag',
    jerseyOrUniformLabel: 'Home/Away Jersey + Belt & Softball Pants',
    shoeOrCleatSize: 'Softball Cleats + Turf Sneakers',
    equipmentSpecNote: 'Fielding Glove, Batting Helmet w/ Mask, Bat & Batting Gloves',
    itemsPipe:
      'Game Jersey & Softball Pants||Cleats & Team Socks||Glove & Batting Helmet||Bat & Batting Gloves||Filled Water Jug & Hair Ties',
    packedItemsPipe: '',
  },
  {
    id: 'aubree-band',
    childKey: 'aubree',
    bagTitle: 'Aubree · Marching Band Performance Kit',
    jerseyOrUniformLabel: 'Band Uniform, Shako/Plume & Gauntlets',
    shoeOrCleatSize: 'Black Marching Shoes + Tall Black Socks',
    equipmentSpecNote: 'Instrument, Lyre, Flip Folder & Show Music',
    itemsPipe:
      'Instrument & Mouthpiece/Reeds||Flip Folder & Lyre||Black Marching Shoes & Tall Black Socks||Band Show Shirt & Garment Bag||Water Bottle for Stands',
    packedItemsPipe: '',
  },
  {
    id: 'chase-baseball',
    childKey: 'chase',
    bagTitle: 'Chase · Baseball Game & Practice Bag',
    jerseyOrUniformLabel: 'Team Jersey, Hat, Belt & Baseball Pants',
    shoeOrCleatSize: 'Molded Baseball Cleats',
    equipmentSpecNote: 'Glove, USA Bat, Helmet & Protective Cup',
    itemsPipe:
      'Game Jersey, Hat & Baseball Pants||Baseball Cleats & Belt||Fielding Glove & Batting Helmet||Bat & Batting Gloves||Water Jug & Sunflower/Snack',
    packedItemsPipe: '',
  },
  {
    id: 'chase-football',
    childKey: 'chase',
    bagTitle: 'Chase & Chad · Youth Football & BICYFL Sideline Kit',
    jerseyOrUniformLabel: 'Game/Practice Jersey + Integrated Pads',
    shoeOrCleatSize: 'Football Cleats + Mouthguard (plus Backup Mouthguard)',
    equipmentSpecNote: "Helmet, Shoulder Pads + Chad's BICYFL Scorebook/Clipboard",
    itemsPipe:
      'Helmet & Chinstrap||Shoulder Pads & Padded Pants||2 Mouthguards & Cleats||Water Bottle||BICYFL Scorekeeping Clipboard & Extra Pens',
    packedItemsPipe: '',
  },
]

export function YouthGearAndUniformReadinessWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const lockers = useMemo(() => {
    try {
      const arr = JSON.parse(settings.v57YouthGearLockersJson || 'null')
      return Array.isArray(arr) && arr.length > 0 ? arr : DEFAULT_WEB_LOCKERS
    } catch {
      return DEFAULT_WEB_LOCKERS
    }
  }, [settings.v57YouthGearLockersJson])

  const [selectedId, setSelectedId] = useState(lockers[0].id)
  const active = lockers.find((l) => l.id === selectedId) || lockers[0]
  const items = String(active.itemsPipe || '')
    .split('||')
    .map((s) => s.trim())
    .filter(Boolean)
  const packed = new Set(
    String(active.packedItemsPipe || '')
      .split('||')
      .map((s) => s.trim())
      .filter(Boolean)
  )
  const [newItem, setNewItem] = useState('')

  const saveActive = async (patch: Partial<typeof active>) => {
    const next = lockers.map((l) => (l.id === active.id ? { ...active, ...patch } : l))
    await onSaveSettings({ v57YouthGearLockersJson: JSON.stringify(next) })
  }

  return (
    <CollapsibleV57Card
      title="Aubree & Chase Gear Bag, Jersey & Band Readiness"
      subtitle="Pre-game & marching band equipment checklist + uniform/cleat size reference"
      badge={`${items.filter((i) => packed.has(i)).length}/${items.length} Packed`}
      icon={<ShieldCheck className="w-4 h-4" />}
    >
      <div className="flex flex-wrap gap-1.5">
        {lockers.map((l) => (
          <button
            key={l.id}
            type="button"
            onClick={() => setSelectedId(l.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
              l.id === active.id
                ? 'bg-forest-800 text-white'
                : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
            }`}
          >
            {l.bagTitle}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
        <input
          type="text"
          value={active.jerseyOrUniformLabel}
          onChange={(e) => saveActive({ jerseyOrUniformLabel: e.target.value })}
          placeholder="Jersey # / Uniform Size"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2"
        />
        <input
          type="text"
          value={active.shoeOrCleatSize}
          onChange={(e) => saveActive({ shoeOrCleatSize: e.target.value })}
          placeholder="Cleat / Marching Shoe Size"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2"
        />
        <input
          type="text"
          value={active.equipmentSpecNote}
          onChange={(e) => saveActive({ equipmentSpecNote: e.target.value })}
          placeholder="Glove / Bat / Instrument Spec"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        {items.map((item) => {
          const isPacked = packed.has(item)
          return (
            <label key={item} className="flex items-center gap-2 rounded-xl surface-muted px-3 py-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={isPacked}
                onChange={() => {
                  const next = new Set(packed)
                  if (next.has(item)) next.delete(item)
                  else next.add(item)
                  void saveActive({ packedItemsPipe: Array.from(next).join('||') })
                }}
              />
              <span className={isPacked ? 'line-through text-[var(--ink-secondary)]' : 'font-semibold'}>
                {item}
              </span>
            </label>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={newItem}
          onChange={(e) => setNewItem(e.target.value)}
          placeholder="Add bag item..."
          className="flex-1 min-w-[180px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
        />
        <button
          type="button"
          onClick={async () => {
            const clean = newItem.replace(/\|\|/g, ' ').trim()
            if (!clean) return
            await saveActive({ itemsPipe: Array.from(new Set([...items, clean])).join('||') })
            setNewItem('')
          }}
          className="px-3 py-1.5 rounded-xl bg-gold-500 text-forest-950 text-xs font-extrabold"
        >
          + Add
        </button>
        <button
          type="button"
          onClick={() => saveActive({ packedItemsPipe: items.join('||') })}
          className="px-3 py-1.5 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
        >
          Pack All ✓
        </button>
        <button
          type="button"
          onClick={() => saveActive({ packedItemsPipe: '' })}
          className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-bold"
        >
          Reset for Next Game
        </button>
      </div>
    </CollapsibleV57Card>
  )
}

// ============================================================================
// 6. [FAMILY -> MEALS & DUES / TODAY] HOUSEHOLD RECURRING BILLS & AUTOPAY
// ============================================================================

const DEFAULT_WEB_BILLS = [
  {
    id: 'bill-state-farm',
    title: 'State Farm Auto Insurance (Dual Kia Soul Policy)',
    category: 'Auto & Insurance',
    amountUsd: 185,
    dueDayOfMonth: 28,
    isAutoPay: true,
    lastPaidYm: '',
    notes: 'Monthly billing · 6-Mo Policy Term 8/28/2026 → 2/28/2027',
  },
  {
    id: 'bill-electric',
    title: 'Electric & Home Heating / Utility',
    category: 'Utilities & Home',
    amountUsd: 165,
    dueDayOfMonth: 12,
    isAutoPay: true,
    lastPaidYm: '',
    notes: 'Birdsboro 19508 monthly utility cycle',
  },
  {
    id: 'bill-internet-mobile',
    title: 'Home Fiber/Cable Internet & Family Mobile',
    category: 'Internet & Mobile',
    amountUsd: 145,
    dueDayOfMonth: 18,
    isAutoPay: true,
    lastPaidYm: '',
    notes: 'Pixel + Alyssa iPhone 15 Plus & home Wi-Fi',
  },
  {
    id: 'bill-activities',
    title: "Kids' Band, Sports & Scouting Monthly Reserve",
    category: 'Family & Youth',
    amountUsd: 75,
    dueDayOfMonth: 5,
    isAutoPay: false,
    lastPaidYm: '',
    notes: 'Aubree & Chase tournament / campout reserve',
  },
]

export function HouseholdBillsAndAutopayWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const ym = todayIso().slice(0, 7)
  const bills = useMemo(() => {
    try {
      const arr = JSON.parse(settings.v57HouseholdBillsJson || 'null')
      return Array.isArray(arr) && arr.length > 0 ? arr : DEFAULT_WEB_BILLS
    } catch {
      return DEFAULT_WEB_BILLS
    }
  }, [settings.v57HouseholdBillsJson])

  const total = bills.reduce((s, b) => s + (Number(b.amountUsd) || 0), 0)
  const paid = bills
    .filter((b) => b.lastPaidYm === ym)
    .reduce((s, b) => s + (Number(b.amountUsd) || 0), 0)
  const remaining = Math.max(0, total - paid)

  const [newTitle, setNewTitle] = useState('')
  const [newAmt, setNewAmt] = useState('')
  const [newDay, setNewDay] = useState('15')

  const saveBills = async (next: typeof bills) => {
    await onSaveSettings({
      v57HouseholdBillsJson: JSON.stringify(
        [...next].sort((a, b) => (a.dueDayOfMonth || 15) - (b.dueDayOfMonth || 15))
      ),
    })
  }

  return (
    <CollapsibleV57Card
      title="Household Recurring Bills & Auto-Pay Calendar"
      subtitle="State Farm monthly policy, utilities & family bills aligned with biweekly paydays"
      badge={`$${remaining.toFixed(0)} Left (${ym})`}
      icon={<CreditCard className="w-4 h-4" />}
    >
      <div className="rounded-2xl bg-forest-900 text-white p-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-[11px] font-extrabold uppercase text-gold-300">Monthly Total · {ym}</div>
          <div className="text-xl font-extrabold font-mono">${total.toFixed(2)}/mo</div>
        </div>
        <div className="text-xs text-forest-100/90">
          Paid: <strong>${paid.toFixed(2)}</strong> · Remaining: <strong>${remaining.toFixed(2)}</strong>
        </div>
      </div>

      <div className="space-y-2">
        {bills.map((b) => {
          const isPaid = b.lastPaidYm === ym
          return (
            <div
              key={b.id}
              className="rounded-2xl surface-muted p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div>
                <div className={`font-extrabold ${isPaid ? 'line-through text-[var(--ink-secondary)]' : ''}`}>
                  {b.title}
                </div>
                <div className="text-[11px] text-[var(--ink-secondary)]">
                  Due Day {b.dueDayOfMonth} · {b.isAutoPay ? 'Auto-Pay' : 'Manual'}
                  {b.notes ? ` · ${b.notes}` : ''}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono font-extrabold text-sm mr-1">
                  ${Number(b.amountUsd).toFixed(2)}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    saveBills(
                      bills.map((x) =>
                        x.id === b.id ? { ...x, amountUsd: Math.max(0, Number(x.amountUsd) - 5) } : x
                      )
                    )
                  }
                  className="px-2 py-0.5 rounded-lg bg-red-500/12 text-red-700 dark:text-red-300 font-mono font-bold"
                >
                  -$5
                </button>
                <button
                  type="button"
                  onClick={() =>
                    saveBills(
                      bills.map((x) =>
                        x.id === b.id ? { ...x, amountUsd: Number(x.amountUsd) + 5 } : x
                      )
                    )
                  }
                  className="px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 font-mono font-bold"
                >
                  +$5
                </button>
                <button
                  type="button"
                  onClick={() =>
                    saveBills(
                      bills.map((x) =>
                        x.id === b.id ? { ...x, lastPaidYm: isPaid ? '' : ym } : x
                      )
                    )
                  }
                  className={`px-2.5 py-1 rounded-lg font-extrabold ${
                    isPaid ? 'bg-emerald-700 text-white' : 'bg-forest-800 text-white'
                  }`}
                >
                  {isPaid ? 'Paid ✓' : 'Mark Paid'}
                </button>
                <button
                  type="button"
                  onClick={() => saveBills(bills.filter((x) => x.id !== b.id))}
                  className="p-1 text-[var(--ink-secondary)] hover:text-red-500"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )
        })}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Add recurring bill..."
          className="sm:col-span-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
        />
        <input
          type="number"
          min={0}
          value={newAmt}
          onChange={(e) => setNewAmt(e.target.value)}
          placeholder="Amount $"
          className="sm:col-span-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs font-mono"
        />
        <input
          type="number"
          min={1}
          max={31}
          value={newDay}
          onChange={(e) => setNewDay(e.target.value)}
          placeholder="Due Day"
          className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs font-mono"
        />
        <button
          type="button"
          onClick={async () => {
            const amt = Number(newAmt) || 0
            if (!newTitle.trim() || amt <= 0) return
            await saveBills([
              ...bills,
              {
                id: `bill-${Date.now()}`,
                title: newTitle.trim(),
                category: 'Household',
                amountUsd: amt,
                dueDayOfMonth: Math.min(31, Math.max(1, Number(newDay) || 15)),
                isAutoPay: true,
                lastPaidYm: '',
                notes: '',
              },
            ])
            setNewTitle('')
            setNewAmt('')
          }}
          className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-gold-500 text-forest-950 text-xs font-extrabold"
        >
          <Plus className="w-3.5 h-3.5" /> Add Bill
        </button>
      </div>
    </CollapsibleV57Card>
  )
}
