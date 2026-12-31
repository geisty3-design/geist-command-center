import React, { useMemo, useState } from 'react'
import {
  AlertTriangle,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Navigation,
  Pin,
  Plus,
  ShieldCheck,
  Stethoscope,
  Trash2,
  Volume2,
} from 'lucide-react'
import type {
  Clinic,
  CouncilEvent,
  MeritBadge,
  ScoutProgress,
  Shift,
  TimeEntry,
  Vehicle,
} from '../types'
import { isCouncilEventInPurview } from '../utils/calendarPurview'
import {
  DEFAULT_DEDUCTION_MILES,
  DEFAULT_RATE_PER_MILE,
  WEEKDAY_NAMES,
  computeLeaveByLocal,
  computeReimbursementDollars,
  formatTime12h,
  getDayOfWeek,
  isTimeEntryActive,
  isTimeEntryOnBreak,
  todayIso,
} from '../utils/date'

// ============================================================================
// GEIST COMMAND CENTER — SEASON 2 WAVE 1 (v6.3.0) WEB & IPHONE 15 PLUS SUITE
// 1:1 Google Drive JSON compatible with Android (`Version63FlagshipEngines.kt`):
//   1. MissedPunchAndSplitShiftFixerWebCard    (Work -> Timecard & Pay)
//   2. WeekdayCorridorBufferTunerWebCard       (Driving -> Corridor)
//   3. ProviderFloatPreferenceMatrixWebCard    (Work -> Clinic Floor, Zero PHI)
//   4. BlueCardBatchSignOffAndYptDraftWebCard  (Scouting -> Blue Cards)
//   5. FamilyFridgeCoCaptainPinboardWebCard    (Family -> Home & Sync, Synced)
//   6. AndroidAutoHeadUnitMirrorWebCard        (Driving -> 2023 Kia Soul Mirror)
// ============================================================================

export const INTER_OFFICE_TRANSFER_LOG_KEY = 'v63InterOfficeTransferLogJson'
export const WEEKDAY_LEAVE_BUFFER_KEY = 'v63WeekdayLeaveBufferJson'
export const PROVIDER_FLOAT_MATRIX_KEY = 'v63ProviderFloatMatrixJson'
export const FAMILY_FRIDGE_PINBOARD_KEY = 'v63FamilyFridgePinboardJson'

function CollapsibleV63Card({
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
// 1. MISSED-PUNCH & SPLIT-SHIFT INTER-OFFICE TRANSFER WEB CARD
// ============================================================================

export interface InterOfficeTransferEntryWeb {
  id: string
  dateIso: string
  fromClinicId: string
  toClinicId: string
  transferMiles: number
  notes: string
}

function parseTransfersJson(raw?: string): InterOfficeTransferEntryWeb[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.transfers) ? parsed.transfers : []
    return arr
      .filter((t: any) => t && t.fromClinicId && t.toClinicId && Number(t.transferMiles) > 0)
      .map((t: any) => ({
        id: String(t.id || `hop-${Date.now()}`),
        dateIso: String(t.dateIso || todayIso()),
        fromClinicId: String(t.fromClinicId),
        toClinicId: String(t.toClinicId),
        transferMiles: Math.round(Number(t.transferMiles) * 10) / 10,
        notes: String(t.notes || ''),
      }))
      .sort((a: InterOfficeTransferEntryWeb, b: InterOfficeTransferEntryWeb) =>
        b.dateIso.localeCompare(a.dateIso)
      )
  } catch {
    return []
  }
}

function estimateInterOfficeMilesWeb(fromClinic?: Clinic, toClinic?: Clinic): number {
  if (!fromClinic || !toClinic) return 12.0
  if (fromClinic.id === toClinic.id) return 0.0
  const diff = Math.abs(fromClinic.one_way_miles - toClinic.one_way_miles)
  return Math.round(Math.max(4.5, diff + 6.0) * 10) / 10
}

export function MissedPunchAndSplitShiftFixerWebCard({
  clinics,
  timeEntries,
  settings,
  onSaveSettings,
}: {
  clinics: Clinic[]
  timeEntries: TimeEntry[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const today = todayIso()
  const clinicMap = useMemo(() => new Map(clinics.map((c) => [c.id, c])), [clinics])
  const rate = Number(settings.reimbRatePerMile) || DEFAULT_RATE_PER_MILE

  const staleAlerts = useMemo(() => {
    const nowMs = Date.now()
    return timeEntries
      .filter((te) => isTimeEntryActive(te))
      .map((te) => {
        const elapsedHrs =
          te.clock_in_epoch_ms > 0 && nowMs > te.clock_in_epoch_ms
            ? Math.round(((nowMs - te.clock_in_epoch_ms) / 3_600_000) * 10) / 10
            : 0
        if (te.date < today) {
          return {
            id: te.id,
            date: te.date,
            clinicId: te.clinic_id,
            reason: `Unclosed punch from previous day (${te.date} in @ ${te.clock_in_time})`,
          }
        }
        if (elapsedHrs >= 13.5) {
          return {
            id: te.id,
            date: te.date,
            clinicId: te.clinic_id,
            reason: `Open punch running ${elapsedHrs}h — verify clock-out time`,
          }
        }
        return null
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
  }, [timeEntries, today])

  const transfers = useMemo(
    () => parseTransfersJson(settings[INTER_OFFICE_TRANSFER_LOG_KEY]),
    [settings]
  )

  const [hopDate, setHopDate] = useState(today)
  const [fromId, setFromId] = useState('exeter')
  const [toId, setToId] = useState('wyomissing')
  const [milesOverride, setMilesOverride] = useState('')
  const [hopNotes, setHopNotes] = useState('')

  const autoMiles = useMemo(
    () => estimateInterOfficeMilesWeb(clinicMap.get(fromId), clinicMap.get(toId)),
    [clinicMap, fromId, toId]
  )
  const effectiveMiles = milesOverride !== '' ? Number(milesOverride) || 0 : autoMiles

  const totalTransferUsd = useMemo(
    () =>
      transfers.reduce(
        (acc, t) => acc + Math.round(Math.max(0, t.transferMiles) * rate * 100) / 100,
        0
      ),
    [transfers, rate]
  )

  const handleAddHop = async () => {
    if (!fromId || !toId || fromId === toId || effectiveMiles <= 0) return
    const next: InterOfficeTransferEntryWeb[] = [
      {
        id: `hop-${Date.now()}`,
        dateIso: hopDate || today,
        fromClinicId: fromId,
        toClinicId: toId,
        transferMiles: Math.round(effectiveMiles * 10) / 10,
        notes: hopNotes.trim(),
      },
      ...transfers,
    ].sort((a, b) => b.dateIso.localeCompare(a.dateIso))
    await onSaveSettings({
      [INTER_OFFICE_TRANSFER_LOG_KEY]: JSON.stringify({ transfers: next }),
    })
    setMilesOverride('')
    setHopNotes('')
  }

  const handleDeleteHop = async (id: string) => {
    const next = transfers.filter((t) => t.id !== id)
    await onSaveSettings({
      [INTER_OFFICE_TRANSFER_LOG_KEY]: JSON.stringify({ transfers: next }),
    })
  }

  return (
    <CollapsibleV63Card
      title="Missed-Punch & Split-Shift Transfer Fixer"
      subtitle="Stale punch guard + 100% reimbursable $0.76/mi clinic-to-clinic hops (no -6.9 mi deduct)"
      badge={staleAlerts.length > 0 ? `${staleAlerts.length} Open Punch` : `$${totalTransferUsd.toFixed(2)}`}
      badgeAlert={staleAlerts.length > 0}
      icon={<Clock className="w-5 h-5" />}
      defaultOpen={staleAlerts.length > 0}
    >
      {staleAlerts.length === 0 ? (
        <div className="rounded-2xl bg-emerald-950/15 border border-emerald-700/25 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
          ✓ No stale or unclosed timecard punches detected.
        </div>
      ) : (
        <div className="space-y-2">
          {staleAlerts.map((a) => (
            <div
              key={a.id}
              className="rounded-2xl bg-amber-500/15 border border-amber-500/40 p-3 flex items-start gap-2.5 text-xs"
            >
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-extrabold text-[var(--ink-primary)]">
                  {clinicMap.get(a.clinicId)?.name || a.clinicId}
                </p>
                <p className="text-[var(--ink-secondary)]">{a.reason}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-extrabold text-[var(--ink-primary)]">
            Log Same-Day Clinic-to-Clinic Hop (100% @ ${rate.toFixed(2)}/mi · $0 deduction)
          </p>
          <span className="text-xs font-mono font-bold text-forest-800 dark:text-gold-300">
            +${(Math.max(0, effectiveMiles) * rate).toFixed(2)}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <input
            type="date"
            value={hopDate}
            onChange={(e) => setHopDate(e.target.value)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
          />
          <select
            value={fromId}
            onChange={(e) => {
              setFromId(e.target.value)
              setMilesOverride('')
            }}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
          >
            {clinics.map((c) => (
              <option key={c.id} value={c.id}>
                From: {c.name}
              </option>
            ))}
          </select>
          <select
            value={toId}
            onChange={(e) => {
              setToId(e.target.value)
              setMilesOverride('')
            }}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
          >
            {clinics.map((c) => (
              <option key={c.id} value={c.id}>
                To: {c.name}
              </option>
            ))}
          </select>
          <input
            type="number"
            step="0.1"
            value={milesOverride !== '' ? milesOverride : String(autoMiles)}
            onChange={(e) => setMilesOverride(e.target.value)}
            placeholder="Hop miles"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs font-mono"
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={hopNotes}
            onChange={(e) => setHopNotes(e.target.value)}
            placeholder="Optional split-shift note (e.g., AM Exeter → PM Wyomissing coverage)"
            className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
          />
          <button
            type="button"
            onClick={handleAddHop}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-forest-800 text-white text-xs font-extrabold hover:bg-forest-700"
          >
            <Plus className="w-3.5 h-3.5" />
            Log Clinic Hop
          </button>
        </div>
      </div>

      {transfers.length > 0 && (
        <div className="space-y-2">
          {transfers.slice(0, 8).map((t) => {
            const hopUsd = Math.round(t.transferMiles * rate * 100) / 100
            return (
              <div
                key={t.id}
                className="rounded-2xl border border-[var(--border-subtle)] px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-bold text-[var(--ink-primary)] truncate">
                    {t.dateIso} · {clinicMap.get(t.fromClinicId)?.name || t.fromClinicId} →{' '}
                    {clinicMap.get(t.toClinicId)?.name || t.toClinicId}
                  </p>
                  <p className="text-[var(--ink-secondary)] truncate">
                    {t.transferMiles.toFixed(1)} mi @ ${rate.toFixed(2)}/mi = ${hopUsd.toFixed(2)}
                    {t.notes ? ` · ${t.notes}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteHop(t.id)}
                  className="p-1.5 text-[var(--ink-secondary)] hover:text-red-600 shrink-0"
                  title="Remove hop"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )
          })}
        </div>
      )}
    </CollapsibleV63Card>
  )
}

// ============================================================================
// 2. LIVE LEAVE-BY BUFFER TUNER BY DAY-OF-WEEK WEB CARD
// ============================================================================

export interface WeekdayBufferProfileWeb {
  monExtraMin: number
  tueExtraMin: number
  wedExtraMin: number
  thuExtraMin: number
  friExtraMin: number
  satExtraMin: number
  sunExtraMin: number
  corridorNote: string
}

const DEFAULT_BUFFER_PROFILE: WeekdayBufferProfileWeb = {
  monExtraMin: 8,
  tueExtraMin: 5,
  wedExtraMin: 5,
  thuExtraMin: 6,
  friExtraMin: 10,
  satExtraMin: 0,
  sunExtraMin: 0,
  corridorNote: 'Mon US-422 E morning rush (+8m) · Fri US-222 S / PA Turnpike (+10m)',
}

export function parseWeekdayBufferProfileWeb(raw?: string): WeekdayBufferProfileWeb {
  if (!raw) return DEFAULT_BUFFER_PROFILE
  try {
    const p = JSON.parse(raw)
    const clamp = (v: unknown, def: number) =>
      Math.max(0, Math.min(45, Number.isFinite(Number(v)) ? Math.round(Number(v)) : def))
    return {
      monExtraMin: clamp(p.monExtraMin, DEFAULT_BUFFER_PROFILE.monExtraMin),
      tueExtraMin: clamp(p.tueExtraMin, DEFAULT_BUFFER_PROFILE.tueExtraMin),
      wedExtraMin: clamp(p.wedExtraMin, DEFAULT_BUFFER_PROFILE.wedExtraMin),
      thuExtraMin: clamp(p.thuExtraMin, DEFAULT_BUFFER_PROFILE.thuExtraMin),
      friExtraMin: clamp(p.friExtraMin, DEFAULT_BUFFER_PROFILE.friExtraMin),
      satExtraMin: clamp(p.satExtraMin, DEFAULT_BUFFER_PROFILE.satExtraMin),
      sunExtraMin: clamp(p.sunExtraMin, DEFAULT_BUFFER_PROFILE.sunExtraMin),
      corridorNote: String(p.corridorNote || DEFAULT_BUFFER_PROFILE.corridorNote),
    }
  } catch {
    return DEFAULT_BUFFER_PROFILE
  }
}

export function extraMinutesForDowWeb(profile: WeekdayBufferProfileWeb, dow0Sun: number): number {
  switch (dow0Sun) {
    case 1:
      return profile.monExtraMin
    case 2:
      return profile.tueExtraMin
    case 3:
      return profile.wedExtraMin
    case 4:
      return profile.thuExtraMin
    case 5:
      return profile.friExtraMin
    case 6:
      return profile.satExtraMin
    default:
      return profile.sunExtraMin
  }
}

export function WeekdayCorridorBufferTunerWebCard({
  clinics,
  settings,
  onSaveSettings,
}: {
  clinics: Clinic[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const profile = useMemo(
    () => parseWeekdayBufferProfileWeb(settings[WEEKDAY_LEAVE_BUFFER_KEY]),
    [settings]
  )
  const today = todayIso()
  const dow = getDayOfWeek(today)
  const dowLabel = dow >= 0 ? WEEKDAY_NAMES[dow] : 'Today'
  const todayExtra = extraMinutesForDowWeb(profile, dow < 0 ? 1 : dow)
  const kop = clinics.find((c) => c.id === 'king-of-prussia') || clinics[0]
  const driveMin = kop?.est_drive_minutes ?? 36
  const stdLeave = computeLeaveByLocal('08:00', driveMin, 15)
  const tunedLeave = computeLeaveByLocal('08:00', driveMin, 15 + todayExtra)

  const updateDay = async (field: keyof WeekdayBufferProfileWeb, delta: number) => {
    const cur = Number(profile[field]) || 0
    const next: WeekdayBufferProfileWeb = {
      ...profile,
      [field]: Math.max(0, Math.min(45, cur + delta)),
    }
    await onSaveSettings({ [WEEKDAY_LEAVE_BUFFER_KEY]: JSON.stringify(next) })
  }

  const rows: { label: string; field: keyof WeekdayBufferProfileWeb; val: number }[] = [
    { label: 'Monday (US-422 E Morning Rush)', field: 'monExtraMin', val: profile.monExtraMin },
    { label: 'Tuesday', field: 'tueExtraMin', val: profile.tueExtraMin },
    { label: 'Wednesday', field: 'wedExtraMin', val: profile.wedExtraMin },
    { label: 'Thursday', field: 'thuExtraMin', val: profile.thuExtraMin },
    { label: 'Friday (US-222 S / PA Turnpike)', field: 'friExtraMin', val: profile.friExtraMin },
  ]

  return (
    <CollapsibleV63Card
      title="Weekday Leave-By Corridor Buffer Tuner"
      subtitle="Auto-adjusts 19508 departure buffers by day of week (synced to Android Auto Mirror)"
      badge={`${dowLabel} +${todayExtra}m`}
      icon={<Navigation className="w-5 h-5" />}
    >
      <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 text-xs">
        <p className="font-extrabold text-[var(--ink-primary)]">
          {dowLabel} 8:00 AM {kop?.name || 'King of Prussia'} Preview: Leave 19508 by{' '}
          <span className="text-forest-800 dark:text-gold-300">{formatTime12h(tunedLeave)}</span>{' '}
          (vs {formatTime12h(stdLeave)} standard)
        </p>
        <p className="text-[var(--ink-secondary)] mt-0.5">{profile.corridorNote}</p>
      </div>

      <div className="space-y-2">
        {rows.map((r) => (
          <div
            key={r.field}
            className="flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] px-3.5 py-2 text-xs"
          >
            <span className="font-semibold text-[var(--ink-primary)]">{r.label}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => updateDay(r.field, -2)}
                className="w-7 h-7 rounded-lg surface-card border border-[var(--border-subtle)] font-extrabold"
              >
                -
              </button>
              <span className="w-12 text-center font-mono font-extrabold text-forest-800 dark:text-gold-300">
                +{r.val}m
              </span>
              <button
                type="button"
                onClick={() => updateDay(r.field, 2)}
                className="w-7 h-7 rounded-lg surface-card border border-[var(--border-subtle)] font-extrabold"
              >
                +
              </button>
            </div>
          </div>
        ))}
      </div>
    </CollapsibleV63Card>
  )
}

// ============================================================================
// 3. PROVIDER SCHEDULE & FLOAT PREFERENCE MATRIX WEB CARD (100% ZERO PHI)
// ============================================================================

export interface ProviderFloatProfileWeb {
  id: string
  providerTitle: string
  primaryClinicId: string
  biopsyAndTrayPace: string
  cryoAndLidoPref: string
  emaFlowNote: string
}

const DEFAULT_PROVIDER_PROFILES: ProviderFloatProfileWeb[] = [
  {
    id: 'prov-gen-derm',
    providerTitle: 'General Derm Fast-Track Template',
    primaryClinicId: 'douglassville',
    biopsyAndTrayPace: 'Shave 15c blade + aluminum chloride · Punch 4mm w/ 4-0 nylon',
    cryoAndLidoPref: '1% Lido w/ Epi buffered · Cry-Ac fine B-tip ready',
    emaFlowNote: 'Pre-stage pathology jars & consent iPad before entering room',
  },
  {
    id: 'prov-surgical-exc',
    providerTitle: 'Surgical / Excision Float Template',
    primaryClinicId: 'exeter',
    biopsyAndTrayPace: 'Standard surgical pack + 3-0/4-0 absorbable deep & 5-0 top',
    cryoAndLidoPref: '2% Lido w/ Epi drawn & dated · Hyfrecator grounding checked',
    emaFlowNote: 'Confirm dressing pressure-pack supplies & post-op care sheet printed',
  },
]

function parseProviderProfilesWeb(raw?: string): ProviderFloatProfileWeb[] {
  if (!raw) return DEFAULT_PROVIDER_PROFILES
  try {
    const parsed = JSON.parse(raw)
    const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.providers) ? parsed.providers : []
    const clean = arr
      .filter((p: any) => p && String(p.providerTitle || '').trim())
      .map((p: any) => ({
        id: String(p.id || `prov-${Date.now()}`),
        providerTitle: String(p.providerTitle).trim(),
        primaryClinicId: String(p.primaryClinicId || 'douglassville'),
        biopsyAndTrayPace: String(p.biopsyAndTrayPace || ''),
        cryoAndLidoPref: String(p.cryoAndLidoPref || ''),
        emaFlowNote: String(p.emaFlowNote || ''),
      }))
    return clean.length > 0 ? clean : DEFAULT_PROVIDER_PROFILES
  } catch {
    return DEFAULT_PROVIDER_PROFILES
  }
}

export function ProviderFloatPreferenceMatrixWebCard({
  clinics,
  settings,
  onSaveSettings,
}: {
  clinics: Clinic[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const profiles = useMemo(
    () => parseProviderProfilesWeb(settings[PROVIDER_FLOAT_MATRIX_KEY]),
    [settings]
  )
  const clinicMap = useMemo(() => new Map(clinics.map((c) => [c.id, c])), [clinics])

  const [provTitle, setProvTitle] = useState('')
  const [clinicId, setClinicId] = useState('exeter')
  const [trayNote, setTrayNote] = useState('')
  const [lidoNote, setLidoNote] = useState('')
  const [flowNote, setFlowNote] = useState('')

  const handleAdd = async () => {
    if (!provTitle.trim()) return
    const created: ProviderFloatProfileWeb = {
      id: `prov-${Date.now()}`,
      providerTitle: provTitle.trim(),
      primaryClinicId: clinicId,
      biopsyAndTrayPace: trayNote.trim(),
      cryoAndLidoPref: lidoNote.trim(),
      emaFlowNote: flowNote.trim(),
    }
    const next = [created, ...profiles.filter((p) => p.id !== created.id)]
    await onSaveSettings({ [PROVIDER_FLOAT_MATRIX_KEY]: JSON.stringify({ providers: next }) })
    setProvTitle('')
    setTrayNote('')
    setLidoNote('')
    setFlowNote('')
  }

  const handleRemove = async (id: string) => {
    const next = profiles.filter((p) => p.id !== id)
    await onSaveSettings({ [PROVIDER_FLOAT_MATRIX_KEY]: JSON.stringify({ providers: next }) })
  }

  return (
    <CollapsibleV63Card
      title="Provider Float & Rooming Preference Matrix"
      subtitle="100% Zero-PHI provider biopsy/cryo pacing & tray setups across offices"
      badge={`${profiles.length} Profiles`}
      icon={<Stethoscope className="w-5 h-5" />}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {profiles.map((p) => (
          <div
            key={p.id}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/60 p-3.5 space-y-1.5 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-2 py-0.5 rounded-full bg-forest-800 text-white text-[10px] font-bold shrink-0">
                  {(clinicMap.get(p.primaryClinicId)?.name || p.primaryClinicId).split(' (')[0]}
                </span>
                <span className="font-extrabold text-[var(--ink-primary)] truncate">
                  {p.providerTitle}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleRemove(p.id)}
                className="text-[var(--ink-secondary)] hover:text-red-600 p-1"
                title="Delete template"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
            {p.biopsyAndTrayPace && (
              <p className="text-[var(--ink-primary)]">
                <span className="font-bold">Trays:</span> {p.biopsyAndTrayPace}
              </p>
            )}
            {p.cryoAndLidoPref && (
              <p className="text-[var(--ink-primary)]">
                <span className="font-bold">Lido/Cryo:</span> {p.cryoAndLidoPref}
              </p>
            )}
            {p.emaFlowNote && <p className="text-[var(--ink-secondary)]">Flow: {p.emaFlowNote}</p>}
          </div>
        ))}
      </div>

      <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-2.5">
        <p className="text-xs font-extrabold text-[var(--ink-primary)]">
          Add Provider / Float Setup Template (Zero Patient PHI)
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            type="text"
            value={provTitle}
            onChange={(e) => setProvTitle(e.target.value)}
            placeholder="Provider or Float Role (Zero PHI)"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
          />
          <select
            value={clinicId}
            onChange={(e) => setClinicId(e.target.value)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
          >
            {clinics.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={trayNote}
            onChange={(e) => setTrayNote(e.target.value)}
            placeholder="Biopsy / Suture / Tray Pacing"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={lidoNote}
            onChange={(e) => setLidoNote(e.target.value)}
            placeholder="Lido / Epi & Cryo Preference"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
          />
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={flowNote}
            onChange={(e) => setFlowNote(e.target.value)}
            placeholder="EMA / Path Jar / Consent Rooming Flow"
            className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
          />
          <button
            type="button"
            onClick={handleAdd}
            className="px-4 py-2 rounded-xl bg-forest-800 text-white text-xs font-extrabold hover:bg-forest-700"
          >
            Save Template
          </button>
        </div>
      </div>
    </CollapsibleV63Card>
  )
}

// ============================================================================
// 4. BLUE CARD BATCH SIGN-OFF & YPT TROOP LEADER DRAFT WEB CARD
// ============================================================================

export function BlueCardBatchSignOffAndYptDraftWebCard({
  meritBadges,
  scoutProgress,
}: {
  meritBadges: MeritBadge[]
  scoutProgress: ScoutProgress[]
}) {
  const [selectedBadgeId, setSelectedBadgeId] = useState(meritBadges[0]?.id || 'first-aid')
  const [troopDraft, setTroopDraft] = useState('Troop 595')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [copied, setCopied] = useState(false)

  const badge = meritBadges.find((b) => b.id === selectedBadgeId) || meritBadges[0]
  const matchingScouts = useMemo(
    () => scoutProgress.filter((s) => s.badge_id === selectedBadgeId),
    [scoutProgress, selectedBadgeId]
  )

  const activeScouts = useMemo(
    () =>
      selectedIds.length === 0
        ? matchingScouts
        : matchingScouts.filter((s) => selectedIds.includes(s.id)),
    [matchingScouts, selectedIds]
  )

  const draftText = useMemo(() => {
    const dateStr = todayIso()
    const badgeName = badge?.name || 'First Aid'
    const cleanTroop = troopDraft.trim() || 'Troop'
    const lines = [
      `Subject: [${cleanTroop}] ${badgeName} Merit Badge Blue Card Sign-Off (${dateStr})`,
      '',
      'YPT Two-Deep Adult Notice: Per Scouting America Youth Protection guidelines, please keep a parent/guardian or second registered adult leader copied on all Scout correspondence.',
      '',
      'Hello Scoutmaster & Advancement Chair,',
      '',
      `Here is the ${badgeName} Merit Badge counseling summary from ${dateStr}:`,
    ]
    if (activeScouts.length === 0) {
      lines.push('• (Select or add Scouts to include in batch sign-off)')
    } else {
      for (const s of activeScouts) {
        const tag =
          s.status === 'Completed' || s.status === 'Blue Card Ready'
            ? 'COMPLETED (Blue Card Ready)'
            : `PARTIAL (${s.prereqs_done.length} req(s) logged)`
        lines.push(`• ${s.scout_name} (${s.troop || cleanTroop}) — ${tag}`)
      }
    }
    lines.push(
      '',
      'Ready for Scoutbook Plus / Internet Advancement 2.0 entry and physical/digital Blue Card signature.',
      '',
      'Yours in Scouting,',
      'Chad Geist',
      'Merit Badge Counselor & Unit Commissioner · Frontier District · Hawk Mountain Council #528'
    )
    return lines.join('\n')
  }, [badge, troopDraft, activeScouts])

  const toggleScout = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  return (
    <CollapsibleV63Card
      title="Blue Card Batch Sign-Off & YPT Troop Draft"
      subtitle="1-tap Two-Deep YPT advancement email/text for Scoutmasters & Advancement Chairs"
      badge={`${activeScouts.length} Scout(s)`}
      icon={<ShieldCheck className="w-5 h-5" />}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <select
          value={selectedBadgeId}
          onChange={(e) => {
            setSelectedBadgeId(e.target.value)
            setSelectedIds([])
          }}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs font-semibold"
        >
          {meritBadges.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name} {b.is_eagle ? '★ Eagle' : ''}
            </option>
          ))}
        </select>
        <input
          type="text"
          value={troopDraft}
          onChange={(e) => setTroopDraft(e.target.value)}
          placeholder="Target Troop (e.g. Troop 595)"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
        />
      </div>

      {matchingScouts.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {matchingScouts.map((s) => {
            const active = selectedIds.length === 0 || selectedIds.includes(s.id)
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => toggleScout(s.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-forest-800 text-white border-forest-800'
                    : 'surface-card border-[var(--border-subtle)] text-[var(--ink-secondary)]'
                }`}
              >
                {s.scout_name} ({s.status})
              </button>
            )
          })}
        </div>
      )}

      <pre className="rounded-2xl bg-[var(--surface-muted)] p-3.5 text-xs whitespace-pre-wrap font-sans text-[var(--ink-primary)] border border-[var(--border-subtle)]">
        {draftText}
      </pre>

      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard?.writeText(draftText)
          setCopied(true)
          setTimeout(() => setCopied(false), 1800)
        }}
        className="inline-flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-forest-800 text-white text-xs font-extrabold hover:bg-forest-700"
      >
        {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
        {copied ? 'Copied YPT Batch Summary!' : 'Copy YPT-Safe Troop Leader Summary'}
      </button>
    </CollapsibleV63Card>
  )
}

// ============================================================================
// 5. WEEKLY FAMILY FRIDGE & CO-CAPTAIN PINBOARD WEB CARD (2-WAY SYNCED)
// ============================================================================

export interface FamilyFridgePinboardWeb {
  kia2023Driver: string
  kia2016Driver: string
  dinnerPlanNote: string
  kidsPickupOwner: string
  pin1: string
  pin2: string
  pin3: string
  updatedDateIso: string
}

const DEFAULT_FRIDGE_PINBOARD: FamilyFridgePinboardWeb = {
  kia2023Driver: 'Chad (Travel Clinic)',
  kia2016Driver: 'Alyssa (Home / Kids)',
  dinnerPlanNote: 'Quick weeknight dinner @ 19508',
  kidsPickupOwner: 'Alyssa afternoon / Chad evening handoff',
  pin1: "Confirm this week's clinic & sports pickups",
  pin2: 'Check Aubree & Chase gear / band bags',
  pin3: 'Quick check-in call with Mom (Donna)',
  updatedDateIso: '',
}

function parseFridgePinboardWeb(raw?: string): FamilyFridgePinboardWeb {
  if (!raw) return DEFAULT_FRIDGE_PINBOARD
  try {
    const p = JSON.parse(raw)
    return {
      kia2023Driver: String(p.kia2023Driver ?? DEFAULT_FRIDGE_PINBOARD.kia2023Driver),
      kia2016Driver: String(p.kia2016Driver ?? DEFAULT_FRIDGE_PINBOARD.kia2016Driver),
      dinnerPlanNote: String(p.dinnerPlanNote ?? DEFAULT_FRIDGE_PINBOARD.dinnerPlanNote),
      kidsPickupOwner: String(p.kidsPickupOwner ?? DEFAULT_FRIDGE_PINBOARD.kidsPickupOwner),
      pin1: String(p.pin1 ?? DEFAULT_FRIDGE_PINBOARD.pin1),
      pin2: String(p.pin2 ?? DEFAULT_FRIDGE_PINBOARD.pin2),
      pin3: String(p.pin3 ?? DEFAULT_FRIDGE_PINBOARD.pin3),
      updatedDateIso: String(p.updatedDateIso ?? ''),
    }
  } catch {
    return DEFAULT_FRIDGE_PINBOARD
  }
}

export function FamilyFridgeCoCaptainPinboardWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const saved = useMemo(
    () => parseFridgePinboardWeb(settings[FAMILY_FRIDGE_PINBOARD_KEY]),
    [settings]
  )
  const [form, setForm] = useState<FamilyFridgePinboardWeb>(saved)
  const [justSaved, setJustSaved] = useState(false)

  const handleSave = async () => {
    const next: FamilyFridgePinboardWeb = {
      ...form,
      updatedDateIso: todayIso(),
    }
    await onSaveSettings({
      [FAMILY_FRIDGE_PINBOARD_KEY]: JSON.stringify(next),
    })
    setJustSaved(true)
    setTimeout(() => setJustSaved(false), 1800)
  }

  return (
    <CollapsibleV63Card
      title="Weekly Family Fridge & Co-Captain Pinboard"
      subtitle="Top-3 pinned priorities, Dual-Kia swap & dinner/pickup owner (synced with Alyssa)"
      badge="Co-Captain Live"
      icon={<Pin className="w-5 h-5" />}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
        <label className="space-y-1">
          <span className="font-bold text-[var(--ink-secondary)]">2023 Kia Soul Today</span>
          <input
            type="text"
            value={form.kia2023Driver}
            onChange={(e) => setForm({ ...form, kia2023Driver: e.target.value })}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2"
          />
        </label>
        <label className="space-y-1">
          <span className="font-bold text-[var(--ink-secondary)]">2016 Kia Soul Today</span>
          <input
            type="text"
            value={form.kia2016Driver}
            onChange={(e) => setForm({ ...form, kia2016Driver: e.target.value })}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2"
          />
        </label>
        <label className="space-y-1">
          <span className="font-bold text-[var(--ink-secondary)]">Tonight&apos;s Dinner @ 19508</span>
          <input
            type="text"
            value={form.dinnerPlanNote}
            onChange={(e) => setForm({ ...form, dinnerPlanNote: e.target.value })}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2"
          />
        </label>
        <label className="space-y-1">
          <span className="font-bold text-[var(--ink-secondary)]">Kids / Sports Pickup Handoff</span>
          <input
            type="text"
            value={form.kidsPickupOwner}
            onChange={(e) => setForm({ ...form, kidsPickupOwner: e.target.value })}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2"
          />
        </label>
      </div>

      <div className="space-y-2 text-xs">
        {(['pin1', 'pin2', 'pin3'] as const).map((k, idx) => (
          <input
            key={k}
            type="text"
            value={form[k]}
            onChange={(e) => setForm({ ...form, [k]: e.target.value })}
            placeholder={`Fridge Pin #${idx + 1}`}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2"
          />
        ))}
      </div>

      <button
        type="button"
        onClick={handleSave}
        className="inline-flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-forest-800 text-white text-xs font-extrabold hover:bg-forest-700"
      >
        <Check className="w-4 h-4" />
        {justSaved ? 'Pinned to Family Fridge & Alyssa Co-Captain!' : 'Pin to Family Fridge & Alyssa Co-Captain'}
      </button>
    </CollapsibleV63Card>
  )
}

// ============================================================================
// 6. ANDROID AUTO MIRROR (PHASE 1) — 2023 KIA SOUL HEAD-UNIT MIRROR WEB CARD
// ============================================================================

export function AndroidAutoHeadUnitMirrorWebCard({
  clinics,
  shifts,
  timeEntries,
  vehicles,
  councilEvents,
  settings,
}: {
  clinics: Clinic[]
  shifts: Shift[]
  timeEntries: TimeEntry[]
  vehicles: Vehicle[]
  councilEvents: CouncilEvent[]
  settings: Record<string, string>
}) {
  const today = todayIso()
  const snap = useMemo(() => {
    const clinicMap = new Map(clinics.map((c) => [c.id, c]))
    const todayShift = shifts.find((s) => s.date === today)
    const activePunch = timeEntries.find((te) => isTimeEntryActive(te))
    const bufProfile = parseWeekdayBufferProfileWeb(settings[WEEKDAY_LEAVE_BUFFER_KEY])

    const kia =
      vehicles.find((v) => v.id === (settings.activeVehicleId || 'kia-2023')) || vehicles[0]
    const oilLeft = kia
      ? Math.max(0, kia.oil_interval_miles - (kia.odometer - kia.last_oil_odometer))
      : 5000
    const kiaStatusLine = kia
      ? `${kia.name} · ${kia.odometer.toLocaleString()} mi · Oil ${oilLeft.toLocaleString()} mi left`
      : '2023 Kia Soul · Ready for Android Auto'

    const nextPurview = councilEvents
      .filter((e) => e.date >= today && isCouncilEventInPurview(e))
      .sort((a, b) => a.date.localeCompare(b.date))[0]
    const purviewNextLine = nextPurview
      ? `[${nextPurview.district}] ${nextPurview.title} (${nextPurview.date})`
      : 'Frontier & Hawk Mountain #528 Purview Clear'

    const clockStatusLine = activePunch
      ? isTimeEntryOnBreak(activePunch)
        ? `⏸ On Break · ${clinicMap.get(activePunch.clinic_id)?.name || activePunch.clinic_id}`
        : `● Clocked In · ${clinicMap.get(activePunch.clinic_id)?.name || activePunch.clinic_id} (since ${formatTime12h(activePunch.clock_in_time)})`
      : "Off Clock · Tap 'Clock In' on Arrival"

    if (todayShift) {
      const clinic = clinicMap.get(todayShift.clinic_id)
      const cName = clinic?.name || todayShift.clinic_id
      const driveMin = clinic?.est_drive_minutes ?? 25
      const dow = getDayOfWeek(today)
      const dowLabel = dow >= 0 ? WEEKDAY_NAMES[dow] : 'Weekday'
      const extra = extraMinutesForDowWeb(bufProfile, dow < 0 ? 1 : dow)
      const tuned24 = computeLeaveByLocal(
        todayShift.start_time,
        driveMin,
        (todayShift.buffer_minutes ?? 15) + extra
      )
      const tuned12 = formatTime12h(tuned24)
      const deduct = Number(settings.reimbDeductionMiles) || DEFAULT_DEDUCTION_MILES
      const rate = Number(settings.reimbRatePerMile) || DEFAULT_RATE_PER_MILE
      const reimbUsd = computeReimbursementDollars(
        todayShift.round_trip_miles,
        deduct,
        rate,
        todayShift.clinic_id
      )
      return {
        headUnitTitle: 'Geist Auto · 2023 Kia Soul 10.25"',
        primaryDestinationTitle: `Today: Derm Partners — ${cName}`,
        primarySubtitle: `Leave 19508 by ${tuned12} (+${extra}m ${dowLabel} buffer) · ~${driveMin}m · Reimb $${reimbUsd.toFixed(2)}`,
        navigationQuery: clinic?.address || `Dermatology Partners ${cName}`,
        tunedLeaveBy12h: tuned12,
        clockStatusLine,
        kiaStatusLine,
        purviewNextLine,
      }
    }

    return {
      headUnitTitle: 'Geist Auto · 2023 Kia Soul 10.25"',
      primaryDestinationTitle: 'Off-Day Kia Mode · Birdsboro (19508)',
      primarySubtitle: 'Off Clinic · 1-Tap Camps, Ballfields & Home Routing',
      navigationQuery: nextPurview?.location || 'Birdsboro, PA 19508',
      tunedLeaveBy12h: 'Flexible',
      clockStatusLine,
      kiaStatusLine,
      purviewNextLine,
    }
  }, [clinics, shifts, timeEntries, vehicles, councilEvents, settings, today])

  const speakBriefing = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
      const u = new SpeechSynthesisUtterance(
        `${snap.primaryDestinationTitle}. ${snap.primarySubtitle}. ${snap.purviewNextLine}.`
      )
      window.speechSynthesis.speak(u)
    }
  }

  return (
    <CollapsibleV63Card
      title="Android Auto Mirror · 2023 Kia Soul Screen"
      subtitle="Live CarAppService head-unit mirror with weekday Leave-By buffer & 1-tap routing"
      badge="CarAppService Ready"
      icon={<Car className="w-5 h-5" />}
      defaultOpen={true}
    >
      <div className="rounded-3xl bg-[#0A1612] text-white p-5 space-y-3 border border-emerald-900/60 shadow-inner">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 text-gold-300 font-extrabold text-xs tracking-wide">
            <Car className="w-4 h-4" />
            <span>{snap.headUnitTitle}</span>
          </div>
          <span className="px-3 py-1 rounded-full bg-[#183829] text-[#F3CE7A] text-xs font-extrabold">
            Leave {snap.tunedLeaveBy12h}
          </span>
        </div>

        <div>
          <h4 className="text-base sm:text-lg font-extrabold text-white">
            {snap.primaryDestinationTitle}
          </h4>
          <p className="text-xs text-[#D5E6DC] mt-0.5">{snap.primarySubtitle}</p>
        </div>

        <div className="border-t border-white/15 pt-2.5 space-y-1 text-xs">
          <p className="text-emerald-300 font-bold">{snap.clockStatusLine}</p>
          <p className="text-[#D5E6DC]">{snap.kiaStatusLine}</p>
          <p className="text-amber-200 text-[11px]">Purview: {snap.purviewNextLine}</p>
        </div>

        <div className="flex flex-wrap gap-2.5 pt-1">
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(snap.navigationQuery)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl bg-forest-700 hover:bg-forest-600 text-white text-xs font-extrabold transition-colors"
          >
            <Navigation className="w-4 h-4" />
            Route Now on Maps
          </a>
          <button
            type="button"
            onClick={speakBriefing}
            className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-2xl border border-gold-400/50 text-gold-300 hover:bg-white/5 text-xs font-extrabold transition-colors"
          >
            <Volume2 className="w-4 h-4" />
            Speak
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-1.5 text-xs border border-[var(--border-subtle)]">
        <p className="font-extrabold text-[var(--ink-primary)]">
          2023 Kia Soul 4-Tab Car Deck (v6.3.2 MediaBrowserServiceCompat)
        </p>
        <p className="text-[var(--ink-secondary)]">
          v6.3.2 uses Android Auto&apos;s official <span className="font-bold text-[var(--ink-primary)]">MediaBrowserServiceCompat</span> engine (<span className="font-semibold">Today &amp; Clock · 7-Day &amp; Clinics · Scouting #528 · Kia &amp; Family</span>), which Google Play Services allows for GitHub APKs when <span className="font-bold text-[var(--ink-primary)]">Unknown sources</span> is checked:
        </p>
        <ol className="list-decimal list-inside space-y-1 text-[var(--ink-primary)]">
          <li>
            On your Pixel: open <span className="font-semibold">Settings → Connected devices → Connection preferences → Android Auto</span>, tap <span className="font-semibold">Version</span> 10× → <span className="font-semibold">⋮ → Developer settings</span> → check <span className="font-semibold">Unknown sources</span>.
          </li>
          <li>
            In <span className="font-semibold">Geist Command Center (v6.3.2)</span>, tap <span className="font-semibold">2. Force-Rescan Android Auto</span> → tap <span className="font-semibold">Force stop</span> once so Android Auto rescans immediately.
          </li>
          <li>
            Reopen <span className="font-semibold">Android Auto → Customize launcher</span> → confirm <span className="font-semibold">Geist Command Center</span> is checked, then connect to your 2023 Kia Soul!
          </li>
        </ol>
      </div>
    </CollapsibleV63Card>
  )
}
