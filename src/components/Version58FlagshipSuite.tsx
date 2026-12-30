import React, { useMemo, useState } from 'react'
import {
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Compass,
  Copy,
  Edit3,
  Home,
  MapPin,
  Plus,
  ShieldCheck,
  Trash2,
  Trophy,
} from 'lucide-react'
import type { Clinic, Shift } from '../types'
import { todayIso } from '../utils/date'

// ============================================================================
// GEIST COMMAND CENTER — WAVE 6 (v5.8.0): CCMA CREDENTIAL & CEU VAULT,
// ZERO-PHI EXAM ROOM PAR & COURIER HANDOFF, SCOUTER TRAINING & WOOD BADGE KNOTS,
// BIRDSBORO + MOM (DONNA) HOME MAINTENANCE, KIDS' SEASON STATS & CORRIDOR STOPS
// 1:1 JSON schema compatible with Android (`Version58FlagshipEngines.kt`)!
// ============================================================================

function CollapsibleV58Card({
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

function diffDaysIso(fromIso: string, toIso: string): number | null {
  if (!fromIso || !toIso) return null
  const a = new Date(`${fromIso}T00:00:00`)
  const b = new Date(`${toIso}T00:00:00`)
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null
  return Math.round((b.getTime() - a.getTime()) / 86_400_000)
}

function addDaysIso(baseIso: string, days: number): string {
  const d = new Date(`${baseIso}T00:00:00`)
  if (Number.isNaN(d.getTime())) return baseIso
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

// ============================================================================
// 1. CCMA CREDENTIAL, BLS/CPR, CLEARANCES & CEU VAULT
// ============================================================================

interface CcmaCredentialItem {
  id: string
  title: string
  issuingBody: string
  credentialNumber: string
  effectiveDateIso: string
  expiresDateIso: string
  notes: string
}

interface CcmaCredentialVaultState {
  ceuEarned: number
  ceuGoal: number
  ceuCycleNotes: string
  credentials: CcmaCredentialItem[]
}

const DEFAULT_CREDENTIALS: CcmaCredentialItem[] = [
  {
    id: 'nha-ccma',
    title: 'NHA Certified Clinical Medical Assistant (CCMA)',
    issuingBody: 'National Healthcareer Association',
    credentialNumber: 'CCMA-Active',
    effectiveDateIso: '2025-06-01',
    expiresDateIso: '2027-05-31',
    notes: '2-year cycle · 10.0 continuing education credits',
  },
  {
    id: 'aha-bls',
    title: 'AHA BLS Healthcare Provider CPR & AED',
    issuingBody: 'American Heart Association',
    credentialNumber: 'BLS-Provider',
    effectiveDateIso: '2025-08-15',
    expiresDateIso: '2027-08-31',
    notes: 'Covers Dermatology Partners clinics + Scouting America First Aid/Lifesaving MBC',
  },
  {
    id: 'osha-hipaa',
    title: 'OSHA Bloodborne Pathogens & HIPAA Privacy Annual',
    issuingBody: 'Dermatology Partners Compliance',
    credentialNumber: 'DP-Annual',
    effectiveDateIso: '2026-03-10',
    expiresDateIso: '2027-03-10',
    notes: 'Annual clinical compliance module',
  },
  {
    id: 'pa-clearances',
    title: 'PA Child Abuse, PA State Police PATCH & FBI Clearances',
    issuingBody: 'Commonwealth of Pennsylvania',
    credentialNumber: 'PA-Volunteer/Youth',
    effectiveDateIso: '2024-09-01',
    expiresDateIso: '2029-09-01',
    notes: '60-month PA youth clearance cycle · Hawk Mountain Council #528 & BICYFL Youth Sports',
  },
]

export function CcmaCredentialAndCeuVaultWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const today = todayIso()
  const vault = useMemo<CcmaCredentialVaultState>(() => {
    try {
      const parsed = JSON.parse(settings.v58CcmaCredentialsJson || 'null')
      if (parsed && typeof parsed === 'object') {
        return {
          ceuEarned: Math.round((Number(parsed.ceuEarned) || 4.0) * 10) / 10,
          ceuGoal: Math.round((Number(parsed.ceuGoal) || 10.0) * 10) / 10,
          ceuCycleNotes:
            parsed.ceuCycleNotes || 'NHA CCMA 2-Year Recertification Cycle (10.0 CEUs required)',
          credentials:
            Array.isArray(parsed.credentials) && parsed.credentials.length > 0
              ? parsed.credentials
              : DEFAULT_CREDENTIALS,
        }
      }
    } catch {
      // fallback
    }
    return {
      ceuEarned: 4.0,
      ceuGoal: 10.0,
      ceuCycleNotes: 'NHA CCMA 2-Year Recertification Cycle (10.0 CEUs required)',
      credentials: DEFAULT_CREDENTIALS,
    }
  }, [settings.v58CcmaCredentialsJson])

  const [exactCeuDraft, setExactCeuDraft] = useState(String(vault.ceuEarned))
  const [editingItem, setEditingItem] = useState<CcmaCredentialItem | null>(null)
  const [copied, setCopied] = useState(false)

  const persist = async (next: CcmaCredentialVaultState) => {
    await onSaveSettings({ v58CcmaCredentialsJson: JSON.stringify(next) })
  }

  const audited = useMemo(
    () =>
      vault.credentials.map((item) => {
        const days = diffDaysIso(today, item.expiresDateIso)
        const statusBadge =
          days === null ? 'NO_EXPIRY' : days < 0 ? 'EXPIRED' : days <= 90 ? 'RENEW_90D' : 'ACTIVE'
        return { item, days, statusBadge }
      }),
    [today, vault.credentials]
  )

  const dueCount = audited.filter(
    (r) => r.statusBadge !== 'ACTIVE' && r.statusBadge !== 'NO_EXPIRY'
  ).length

  return (
    <CollapsibleV58Card
      title="CCMA, BLS/CPR & PA Clearances Vault"
      subtitle={`NHA CCMA CEU tracker (${vault.ceuEarned}/${vault.ceuGoal} CEUs) · BLS · OSHA/HIPAA · PA Youth Clearances`}
      badge={dueCount > 0 ? `${dueCount} due` : `${vault.ceuEarned}/${vault.ceuGoal} CEU`}
      icon={<ShieldCheck className="w-5 h-5" />}
    >
      <div className="rounded-2xl surface-muted p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-extrabold">NHA CCMA Recertification CEUs</div>
            <div className="text-[11px] text-[var(--ink-secondary)]">
              {vault.ceuEarned} / {vault.ceuGoal} credits earned
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                persist({
                  ...vault,
                  ceuEarned: Math.max(0, Math.round((vault.ceuEarned - 0.5) * 10) / 10),
                })
              }
              className="px-2.5 py-1 rounded-full border border-[var(--border-subtle)] text-xs font-bold"
            >
              -0.5
            </button>
            <button
              type="button"
              onClick={() =>
                persist({
                  ...vault,
                  ceuEarned: Math.round((vault.ceuEarned + 0.5) * 10) / 10,
                })
              }
              className="px-2.5 py-1 rounded-full bg-forest-800 text-white text-xs font-bold"
            >
              +0.5
            </button>
            <button
              type="button"
              onClick={() =>
                persist({
                  ...vault,
                  ceuEarned: Math.round((vault.ceuEarned + 1.0) * 10) / 10,
                })
              }
              className="px-2.5 py-1 rounded-full bg-gold-500 text-forest-950 text-xs font-extrabold"
            >
              +1.0
            </button>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="number"
            step="0.5"
            value={exactCeuDraft}
            onChange={(e) => setExactCeuDraft(e.target.value)}
            className="w-28 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1 text-xs"
          />
          <button
            type="button"
            onClick={() => {
              const n = Number(exactCeuDraft)
              if (!Number.isNaN(n)) {
                persist({ ...vault, ceuEarned: Math.max(0, Math.round(n * 10) / 10) })
              }
            }}
            className="px-3 py-1 rounded-xl border border-[var(--border-subtle)] text-xs font-bold"
          >
            Set Exact CEUs
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {audited.map(({ item, days, statusBadge }) => (
          <div key={item.id} className="rounded-2xl surface-muted p-3 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="font-extrabold">{item.title}</div>
                <div className="text-[11px] text-[var(--ink-secondary)]">
                  {item.issuingBody}
                  {item.expiresDateIso ? ` · Exp ${item.expiresDateIso}` : ''}
                  {days !== null ? ` (${days}d)` : ''}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                    statusBadge === 'EXPIRED'
                      ? 'bg-red-600 text-white'
                      : statusBadge === 'RENEW_90D'
                        ? 'bg-gold-500 text-forest-950'
                        : 'bg-forest-800 text-white'
                  }`}
                >
                  {statusBadge}
                </span>
                <button
                  type="button"
                  onClick={() => setEditingItem(editingItem?.id === item.id ? null : item)}
                  className="p-1 rounded-lg hover:bg-[var(--surface-card)]"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            {item.notes && <div className="text-[11px] text-[var(--ink-secondary)]">{item.notes}</div>}
            {editingItem?.id === item.id && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                <input
                  type="date"
                  value={editingItem.effectiveDateIso}
                  onChange={(e) => setEditingItem({ ...editingItem, effectiveDateIso: e.target.value })}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
                />
                <input
                  type="date"
                  value={editingItem.expiresDateIso}
                  onChange={(e) => setEditingItem({ ...editingItem, expiresDateIso: e.target.value })}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
                />
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={editingItem.credentialNumber}
                    onChange={(e) => setEditingItem({ ...editingItem, credentialNumber: e.target.value })}
                    placeholder="Credential ID"
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      await persist({
                        ...vault,
                        credentials: vault.credentials.map((c) =>
                          c.id === editingItem.id ? editingItem : c
                        ),
                      })
                      setEditingItem(null)
                    }}
                    className="px-3 py-1.5 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
                  >
                    Save
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={async () => {
          const lines = [
            `Chad Geist, CCMA — Clinical & Volunteer Credential Summary (${today})`,
            `CEU Progress: ${vault.ceuEarned} / ${vault.ceuGoal} CEUs`,
            ...audited.map(
              (r) =>
                `• ${r.item.title} (${r.item.issuingBody}) — Exp ${r.item.expiresDateIso || 'Active'} [${r.statusBadge}]`
            ),
          ].join('\n')
          await navigator.clipboard?.writeText(lines)
          setCopied(true)
          setTimeout(() => setCopied(false), 2000)
        }}
        className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full border border-[var(--border-subtle)] text-xs font-bold"
      >
        <Copy className="w-3.5 h-3.5" />
        {copied ? 'Copied Credential Summary!' : 'Copy Credential & CEU Verification Summary'}
      </button>
    </CollapsibleV58Card>
  )
}

// ============================================================================
// 2. ZERO-PHI EXAM ROOM PAR & PATHOLOGY COURIER CLOSEOUT
// ============================================================================

interface WebRoomParEntry {
  clinicId: string
  checkedParIdsPipe: string
  specimenBagCount: number
  jarsMatchRequisitions: boolean
  courierLockboxLatched: boolean
  instrumentsDispatched: boolean
  roomNotes: string
}

const MORNING_PAR_ITEMS: [string, string][] = [
  ['formalin_jars', '10% Formalin Biopsy Jars & Fresh Hazard Labels'],
  ['michels_dif', "Michel's Transport Medium Tubes (DIF) Checked"],
  ['punch_blades', '3mm / 4mm / 6mm Punch & DermaBlade / #15 Blades'],
  ['lido_epi', '1% & 2% Lidocaine (Plain + w/ Epi) & 30G Needles'],
  ['ln2_cryo', 'LN2 Cryo Flasks Topped Off & Tips Staged'],
  ['hemostasis', "Aluminum Chloride / Monsel's, Cautery Tips & Gauze"],
  ['sutures', '4-0 / 5-0 Ethilon, Prolene & Absorbable Suture Packs'],
  ['wound_care', 'Petrolatum Packets, Telfa, Spot Bandages & Gloves'],
]

export function DermRoomConsumablesAndSpecimenParWebCard({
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
  const smartClinicId = useMemo(() => {
    const upcoming = [...shifts]
      .filter((s) => s.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date))[0]
    return upcoming?.clinic_id || clinics[0]?.id || 'exeter'
  }, [clinics, shifts, today])

  const [selectedClinicId, setSelectedClinicId] = useState(smartClinicId)

  const allList = useMemo<WebRoomParEntry[]>(() => {
    try {
      const arr = JSON.parse(settings.v58ClinicRoomRestockJson || '[]')
      return Array.isArray(arr) ? arr : []
    } catch {
      return []
    }
  }, [settings.v58ClinicRoomRestockJson])

  const current: WebRoomParEntry = useMemo(
    () =>
      allList.find((e) => e.clinicId === selectedClinicId) || {
        clinicId: selectedClinicId,
        checkedParIdsPipe: '',
        specimenBagCount: 0,
        jarsMatchRequisitions: false,
        courierLockboxLatched: false,
        instrumentsDispatched: false,
        roomNotes: '',
      },
    [allList, selectedClinicId]
  )

  const checkedSet = useMemo(
    () => new Set((current.checkedParIdsPipe || '').split('||').filter(Boolean)),
    [current.checkedParIdsPipe]
  )

  const saveEntry = async (next: WebRoomParEntry) => {
    const exists = allList.some((e) => e.clinicId === next.clinicId)
    const updated = exists
      ? allList.map((e) => (e.clinicId === next.clinicId ? next : e))
      : [...allList, next]
    await onSaveSettings({ v58ClinicRoomRestockJson: JSON.stringify(updated) })
  }

  const clinicName = clinics.find((c) => c.id === selectedClinicId)?.name || selectedClinicId
  const courierDone =
    current.jarsMatchRequisitions && current.courierLockboxLatched && current.instrumentsDispatched

  return (
    <CollapsibleV58Card
      title="Exam Room Par & Path Courier Closeout"
      subtitle={`${clinicName} · Zero-PHI morning supply check (${checkedSet.size}/${MORNING_PAR_ITEMS.length}) & specimen lockbox sign-off`}
      badge={courierDone ? 'Closed ✓' : `${checkedSet.size}/${MORNING_PAR_ITEMS.length} Par`}
      icon={<ClipboardCheck className="w-5 h-5" />}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <select
          value={selectedClinicId}
          onChange={(e) => setSelectedClinicId(e.target.value)}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-1.5 text-xs font-bold"
        >
          {clinics.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              saveEntry({
                ...current,
                checkedParIdsPipe: MORNING_PAR_ITEMS.map(([k]) => k).join('||'),
              })
            }
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-forest-800 text-white text-xs font-bold"
          >
            <Check className="w-3.5 h-3.5 text-gold-300" />
            Stocked All ✓
          </button>
          <button
            type="button"
            onClick={() =>
              saveEntry({
                clinicId: selectedClinicId,
                checkedParIdsPipe: '',
                specimenBagCount: 0,
                jarsMatchRequisitions: false,
                courierLockboxLatched: false,
                instrumentsDispatched: false,
                roomNotes: current.roomNotes,
              })
            }
            className="px-3 py-1.5 rounded-full border border-[var(--border-subtle)] text-xs font-bold"
          >
            Reset Shift
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        {MORNING_PAR_ITEMS.map(([id, label]) => {
          const on = checkedSet.has(id)
          return (
            <label
              key={id}
              className="rounded-xl surface-muted px-3 py-2 flex items-center gap-2 text-xs cursor-pointer select-none"
            >
              <input
                type="checkbox"
                checked={on}
                onChange={() => {
                  const next = new Set(checkedSet)
                  if (on) next.delete(id)
                  else next.add(id)
                  saveEntry({ ...current, checkedParIdsPipe: Array.from(next).join('||') })
                }}
                className="rounded accent-forest-700"
              />
              <span className={on ? 'line-through text-[var(--ink-secondary)]' : ''}>{label}</span>
            </label>
          )
        })}
      </div>

      <div className="rounded-2xl surface-muted p-3.5 space-y-2 border-t border-[var(--border-subtle)]">
        <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
          <span>End-of-Day Pathology Courier Closeout (Zero-PHI)</span>
          <div className="flex items-center gap-1.5">
            <span>Bags: {current.specimenBagCount}</span>
            <button
              type="button"
              onClick={() =>
                saveEntry({
                  ...current,
                  specimenBagCount: Math.max(0, current.specimenBagCount - 1),
                })
              }
              className="px-2 py-0.5 rounded-full border border-[var(--border-subtle)]"
            >
              -1
            </button>
            <button
              type="button"
              onClick={() =>
                saveEntry({ ...current, specimenBagCount: current.specimenBagCount + 1 })
              }
              className="px-2.5 py-0.5 rounded-full bg-forest-800 text-white"
            >
              +1 Bag
            </button>
          </div>
        </div>
        {(
          [
            ['jarsMatchRequisitions', 'Jar Count Matches Requisition Count ✓'],
            ['courierLockboxLatched', 'Pathology Courier Lockbox Staged & Latched ✓'],
            ['instrumentsDispatched', 'Autoclave / Ultrasonic Instrument Soak Dispatched ✓'],
          ] as const
        ).map(([field, lbl]) => (
          <label key={field} className="flex items-center gap-2 text-xs cursor-pointer select-none">
            <input
              type="checkbox"
              checked={Boolean(current[field])}
              onChange={(e) => saveEntry({ ...current, [field]: e.target.checked })}
              className="rounded accent-forest-700"
            />
            <span className={current[field] ? 'font-bold' : ''}>{lbl}</span>
          </label>
        ))}
      </div>
    </CollapsibleV58Card>
  )
}

// ============================================================================
// 3. ADULT SCOUTER TRAINING, YPT & WOOD BADGE EAGLE PATROL VAULT
// ============================================================================

const TRAINING_MODULES: [string, string][] = [
  ['Y01', 'Youth Protection Training (Y01 · 2-Yr Mandatory)'],
  ['D20', 'Unit Commissioner Basic Training (D20)'],
  ['D76', 'Merit Badge Counselor Position-Specific (D76)'],
  ['BCS', 'Bachelor of Commissioner Science (BCS)'],
  ['MCS', 'Master of Commissioner Science (MCS)'],
  ['SSD_SA', 'Safe Swim Defense & Safety Afloat (Lifesaving MBC)'],
  ['IOLS_BALOO', 'Outdoor Leader Skills & Weather Hazards (WS81)'],
]

const SQUARE_KNOTS: [string, string][] = [
  ['scouters-training', "Scouter's Training Award (Green/White)"],
  ['arrowhead-honor', 'Commissioner Arrowhead Honor'],
  ['commissioners-key', "Commissioner's Key (3-Yr Tenure + Training)"],
  ['distinguished-comm', 'Distinguished Commissioner Award'],
  ['wood-badge-beads', 'Wood Badge 2-Bead Recognition (Eagle Patrol)'],
]

export function AdultScouterTrainingAndKnotVaultWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const today = todayIso()
  const scouter = useMemo(() => {
    const def = {
      bsaMemberId: 'Hawk Mtn #528 · Frontier',
      yptCompletedIso: '2025-09-15',
      yptExpiresIso: '2027-09-15',
      completedCourseCodesPipe: 'Y01||D20||D76',
      woodBadgePatrol: 'Eagle Patrol',
      woodBadgeCourseId: 'Hawk Mountain Council #528',
      woodBadgeTicketDonePipe: 'ticket-1||ticket-2',
      woodBadgeGoal1: '1. Serve Frontier District units with consistent monthly Commissioner visits',
      woodBadgeGoal2: '2. Counsel 18 Merit Badges on protected Mon/Tue/Sat schedule with YPT Two-Deep',
      woodBadgeGoal3: '3. Support Frontier District Wednesday Roundtable & new unit Key-3 onboarding',
      woodBadgeGoal4: '4. Mentor youth trail-to-Eagle & Kittatinny Lodge #5 OA outdoor participation',
      woodBadgeGoal5: '5. Build zero-double-entry Scoutbook Plus / IA 2.0 counselor & unit reporting',
      commissionerTenureMonths: 18,
      roundtablesAttended: 14,
      earnedKnotsPipe: 'scouters-training',
    }
    try {
      const parsed = JSON.parse(settings.v58ScouterTrainingVaultJson || 'null')
      return parsed && typeof parsed === 'object' ? { ...def, ...parsed } : def
    } catch {
      return def
    }
  }, [settings.v58ScouterTrainingVaultJson])

  const persist = async (next: typeof scouter) => {
    await onSaveSettings({ v58ScouterTrainingVaultJson: JSON.stringify(next) })
  }

  const togglePipe = (pipe: string, code: string) => {
    const set = new Set((pipe || '').split('||').filter(Boolean))
    if (set.has(code)) set.delete(code)
    else set.add(code)
    return Array.from(set).join('||')
  }

  const yptDays = diffDaysIso(today, scouter.yptExpiresIso) ?? 365
  const yptStatus = yptDays < 0 ? 'EXPIRED' : yptDays <= 60 ? 'RENEW_60D' : 'CURRENT'
  const coursesSet = new Set((scouter.completedCourseCodesPipe || '').split('||').filter(Boolean))
  const ticketsSet = new Set((scouter.woodBadgeTicketDonePipe || '').split('||').filter(Boolean))
  const knotsSet = new Set((scouter.earnedKnotsPipe || '').split('||').filter(Boolean))

  return (
    <CollapsibleV58Card
      title="Scouter Training, YPT & Wood Badge Vault"
      subtitle={`Hawk Mountain Council #528 · Frontier Commissioner · ${scouter.woodBadgePatrol} (${ticketsSet.size}/5 Ticket)`}
      badge={`YPT ${yptStatus}`}
      icon={<Award className="w-5 h-5" />}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
        <label className="rounded-xl surface-muted p-2.5 space-y-1">
          <span className="font-bold text-[var(--ink-secondary)]">YPT Completed Date</span>
          <input
            type="date"
            value={scouter.yptCompletedIso}
            onChange={(e) => {
              const v = e.target.value
              persist({
                ...scouter,
                yptCompletedIso: v,
                yptExpiresIso: v ? addDaysIso(v, 730) : scouter.yptExpiresIso,
              })
            }}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1 text-xs"
          />
        </label>
        <label className="rounded-xl surface-muted p-2.5 space-y-1">
          <span className="font-bold text-[var(--ink-secondary)]">
            YPT Expires ({yptDays}d remaining)
          </span>
          <input
            type="date"
            value={scouter.yptExpiresIso}
            onChange={(e) => persist({ ...scouter, yptExpiresIso: e.target.value })}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1 text-xs"
          />
        </label>
      </div>

      <div className="rounded-2xl surface-muted p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div className="flex items-center justify-between">
          <span className="font-extrabold">
            Commissioner Tenure: {scouter.commissionerTenureMonths}/36 mo
          </span>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() =>
                persist({
                  ...scouter,
                  commissionerTenureMonths: Math.max(0, scouter.commissionerTenureMonths - 1),
                })
              }
              className="px-2.5 py-0.5 rounded-full border border-[var(--border-subtle)] font-bold"
            >
              -1
            </button>
            <button
              type="button"
              onClick={() =>
                persist({
                  ...scouter,
                  commissionerTenureMonths: scouter.commissionerTenureMonths + 1,
                })
              }
              className="px-2.5 py-0.5 rounded-full bg-forest-800 text-white font-bold"
            >
              +1
            </button>
          </div>
        </div>
        <div className="flex items-center justify-between">
          <span className="font-extrabold">
            Frontier Roundtables: {scouter.roundtablesAttended}
          </span>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() =>
                persist({
                  ...scouter,
                  roundtablesAttended: Math.max(0, scouter.roundtablesAttended - 1),
                })
              }
              className="px-2.5 py-0.5 rounded-full border border-[var(--border-subtle)] font-bold"
            >
              -1
            </button>
            <button
              type="button"
              onClick={() =>
                persist({
                  ...scouter,
                  roundtablesAttended: scouter.roundtablesAttended + 1,
                })
              }
              className="px-2.5 py-0.5 rounded-full bg-forest-800 text-white font-bold"
            >
              +1
            </button>
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="text-xs font-extrabold">Adult Leader Training Modules</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {TRAINING_MODULES.map(([code, lbl]) => (
            <label
              key={code}
              className="rounded-xl surface-muted px-3 py-1.5 flex items-center gap-2 text-xs cursor-pointer"
            >
              <input
                type="checkbox"
                checked={coursesSet.has(code)}
                onChange={() =>
                  persist({
                    ...scouter,
                    completedCourseCodesPipe: togglePipe(scouter.completedCourseCodesPipe, code),
                  })
                }
                className="rounded accent-forest-700"
              />
              <span>{lbl}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="text-xs font-extrabold">
          Wood Badge · {scouter.woodBadgePatrol} 5-Goal Ticket ({ticketsSet.size}/5)
        </div>
        {(
          [
            ['ticket-1', scouter.woodBadgeGoal1],
            ['ticket-2', scouter.woodBadgeGoal2],
            ['ticket-3', scouter.woodBadgeGoal3],
            ['ticket-4', scouter.woodBadgeGoal4],
            ['ticket-5', scouter.woodBadgeGoal5],
          ] as const
        ).map(([tid, goal]) => (
          <label
            key={tid}
            className="rounded-xl surface-muted px-3 py-1.5 flex items-center gap-2 text-xs cursor-pointer"
          >
            <input
              type="checkbox"
              checked={ticketsSet.has(tid)}
              onChange={() =>
                persist({
                  ...scouter,
                  woodBadgeTicketDonePipe: togglePipe(scouter.woodBadgeTicketDonePipe, tid),
                })
              }
              className="rounded accent-forest-700"
            />
            <span className={ticketsSet.has(tid) ? 'line-through text-[var(--ink-secondary)]' : ''}>
              {goal}
            </span>
          </label>
        ))}
      </div>

      <div className="space-y-1.5">
        <div className="text-xs font-extrabold">Adult Square-Knot &amp; Key Awards</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {SQUARE_KNOTS.map(([kid, lbl]) => (
            <label
              key={kid}
              className="rounded-xl surface-muted px-3 py-1.5 flex items-center gap-2 text-xs cursor-pointer"
            >
              <input
                type="checkbox"
                checked={knotsSet.has(kid)}
                onChange={() =>
                  persist({
                    ...scouter,
                    earnedKnotsPipe: togglePipe(scouter.earnedKnotsPipe, kid),
                  })
                }
                className="rounded accent-forest-700"
              />
              <span className={knotsSet.has(kid) ? 'font-bold' : ''}>{lbl}</span>
            </label>
          ))}
        </div>
      </div>
    </CollapsibleV58Card>
  )
}

// ============================================================================
// 4. BIRDSBORO (19508) & MOM'S (DONNA) SEASONAL HOME MAINTENANCE VAULT
// ============================================================================

interface PropertyMaintTask {
  id: string
  propertyKey: 'home-19508' | 'donna-mom'
  title: string
  specNote: string
  intervalDays: number
  lastDoneIso: string
}

const DEFAULT_MAINT_TASKS: PropertyMaintTask[] = [
  {
    id: 'h-hvac',
    propertyKey: 'home-19508',
    title: 'HVAC Furnace / AC Air Filter Swap',
    specNote: 'Filter size: 16x25x1 MERV 8/11',
    intervalDays: 90,
    lastDoneIso: '2026-10-15',
  },
  {
    id: 'h-smoke',
    propertyKey: 'home-19508',
    title: 'Smoke & CO Detector Batteries + Test',
    specNote: 'Hallways, bedrooms & basement',
    intervalDays: 180,
    lastDoneIso: '2026-10-01',
  },
  {
    id: 'h-gutters',
    propertyKey: 'home-19508',
    title: 'Gutters, Downspouts & Exterior Hose Bibs',
    specNote: 'Clear fall leaves & verify winter shutoff',
    intervalDays: 180,
    lastDoneIso: '2026-11-08',
  },
  {
    id: 'h-dryer',
    propertyKey: 'home-19508',
    title: 'Dryer Exhaust Vent & Washer Drain Filter',
    specNote: 'Lint trap duct & exterior louver',
    intervalDays: 120,
    lastDoneIso: '2026-09-20',
  },
  {
    id: 'd-hvac',
    propertyKey: 'donna-mom',
    title: "Mom's (Donna) Furnace / Air Filter Check",
    specNote: 'Keep spare filter in utility closet',
    intervalDays: 90,
    lastDoneIso: '2026-10-12',
  },
  {
    id: 'd-smoke',
    propertyKey: 'donna-mom',
    title: "Mom's Smoke/CO Detectors & Porch Bulb Check",
    specNote: 'Test alarms + front/back entry lights',
    intervalDays: 180,
    lastDoneIso: '2026-10-12',
  },
  {
    id: 'd-seasonal',
    propertyKey: 'donna-mom',
    title: "Mom's Sidewalk Salt Bucket, Hose Bibs & Yard",
    specNote: 'Stage ice melt by porch & check handrails',
    intervalDays: 120,
    lastDoneIso: '2026-11-15',
  },
]

export function HomeAndDonnaMaintenanceVaultWebCard({
  settings,
  onSaveSettings,
  defaultPropertyKey = 'home-19508',
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
  defaultPropertyKey?: 'home-19508' | 'donna-mom'
}) {
  const today = todayIso()
  const [activeProp, setActiveProp] = useState<'home-19508' | 'donna-mom'>(defaultPropertyKey)
  const [newTitle, setNewTitle] = useState('')
  const [newSpec, setNewSpec] = useState('')

  const tasks = useMemo<PropertyMaintTask[]>(() => {
    try {
      const arr = JSON.parse(settings.v58HomeDonnaMaintJson || 'null')
      return Array.isArray(arr) && arr.length > 0 ? arr : DEFAULT_MAINT_TASKS
    } catch {
      return DEFAULT_MAINT_TASKS
    }
  }, [settings.v58HomeDonnaMaintJson])

  const persist = async (next: PropertyMaintTask[]) => {
    await onSaveSettings({ v58HomeDonnaMaintJson: JSON.stringify(next) })
  }

  const audited = useMemo(
    () =>
      tasks
        .filter((t) => t.propertyKey === activeProp)
        .map((t) => {
          const nextDueIso = addDaysIso(t.lastDoneIso || today, t.intervalDays)
          const rem = diffDaysIso(today, nextDueIso) ?? 0
          const statusBadge = rem < 0 ? 'OVERDUE' : rem <= 14 ? 'DUE_14D' : 'GOOD'
          return { task: t, nextDueIso, rem, statusBadge }
        })
        .sort((a, b) => a.rem - b.rem),
    [activeProp, tasks, today]
  )

  const dueCount = audited.filter((r) => r.statusBadge !== 'GOOD').length

  return (
    <CollapsibleV58Card
      title="Home & Mom's (Donna) Seasonal Maintenance"
      subtitle="HVAC filters, smoke/CO batteries, gutters, hose bibs & Donna's house upkeep"
      badge={dueCount > 0 ? `${dueCount} due` : 'All Good ✓'}
      icon={<Home className="w-5 h-5" />}
    >
      <div className="inline-flex p-1 rounded-xl bg-[var(--surface-muted)] text-xs">
        {(
          [
            ['home-19508', '🏠 Our House (19508)'],
            ['donna-mom', "💛 Mom's House (Donna)"],
          ] as const
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setActiveProp(k)}
            className={`px-3 py-1 rounded-lg font-bold ${
              activeProp === k ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      <div className="space-y-2">
        {audited.map(({ task, nextDueIso, rem, statusBadge }) => (
          <div key={task.id} className="rounded-2xl surface-muted p-3 space-y-2 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-extrabold">{task.title}</div>
                {task.specNote && (
                  <div className="text-[11px] text-[var(--ink-secondary)]">{task.specNote}</div>
                )}
                <div className="text-[11px] text-[var(--ink-secondary)]">
                  Last: {task.lastDoneIso} · Every {task.intervalDays}d · Next: {nextDueIso} ({rem}d)
                </div>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                  statusBadge === 'OVERDUE'
                    ? 'bg-red-600 text-white'
                    : statusBadge === 'DUE_14D'
                      ? 'bg-gold-500 text-forest-950'
                      : 'bg-forest-800 text-white'
                }`}
              >
                {statusBadge}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <input
                type="date"
                value={task.lastDoneIso}
                onChange={(e) =>
                  persist(
                    tasks.map((t) =>
                      t.id === task.id ? { ...t, lastDoneIso: e.target.value } : t
                    )
                  )
                }
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-1 text-xs"
              />
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    persist(
                      tasks.map((t) =>
                        t.id === task.id
                          ? { ...t, intervalDays: Math.max(14, t.intervalDays - 30) }
                          : t
                      )
                    )
                  }
                  className="px-2 py-0.5 rounded-full border border-[var(--border-subtle)] font-bold"
                >
                  -30d
                </button>
                <button
                  type="button"
                  onClick={() =>
                    persist(
                      tasks.map((t) =>
                        t.id === task.id
                          ? { ...t, intervalDays: Math.min(730, t.intervalDays + 30) }
                          : t
                      )
                    )
                  }
                  className="px-2 py-0.5 rounded-full border border-[var(--border-subtle)] font-bold"
                >
                  +30d
                </button>
                <button
                  type="button"
                  onClick={() =>
                    persist(
                      tasks.map((t) => (t.id === task.id ? { ...t, lastDoneIso: today } : t))
                    )
                  }
                  className="px-3 py-1 rounded-full bg-forest-800 text-white font-bold"
                >
                  Done Today ✓
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Add maintenance item..."
          className="flex-1 min-w-[160px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
        />
        <input
          type="text"
          value={newSpec}
          onChange={(e) => setNewSpec(e.target.value)}
          placeholder="Size / note..."
          className="w-40 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
        />
        <button
          type="button"
          onClick={async () => {
            if (!newTitle.trim()) return
            await persist([
              ...tasks,
              {
                id: `pm-${Date.now()}`,
                propertyKey: activeProp,
                title: newTitle.trim(),
                specNote: newSpec.trim(),
                intervalDays: 90,
                lastDoneIso: today,
              },
            ])
            setNewTitle('')
            setNewSpec('')
          }}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
        >
          <Plus className="w-3.5 h-3.5" />
          Add
        </button>
      </div>
    </CollapsibleV58Card>
  )
}

// ============================================================================
// 5. AUBREE & CHASE SEASON STATS & BAND/GAME HIGHLIGHTS
// ============================================================================

interface YouthSeasonTrack {
  id: string
  youthName: string
  activityTitle: string
  seasonLabel: string
  metric1Label: string
  metric1Value: number
  metric2Label: string
  metric2Value: number
  metric3Label: string
  metric3Value: number
  metric4Label: string
  metric4Value: number
  highlightNote: string
}

const DEFAULT_YOUTH_TRACKS: YouthSeasonTrack[] = [
  {
    id: 'aubree-softball',
    youthName: 'Aubree',
    activityTitle: 'Fastpitch Softball',
    seasonLabel: 'Spring / Summer Fastpitch',
    metric1Label: 'Games',
    metric1Value: 0,
    metric2Label: 'Hits',
    metric2Value: 0,
    metric3Label: 'RBIs',
    metric3Value: 0,
    metric4Label: 'Runs',
    metric4Value: 0,
    highlightNote: 'Game highlights & personal bests',
  },
  {
    id: 'aubree-band',
    youthName: 'Aubree',
    activityTitle: 'Marching Band',
    seasonLabel: 'Fall Field Show & Parades',
    metric1Label: 'Halftime Shows',
    metric1Value: 0,
    metric2Label: 'Competitions',
    metric2Value: 0,
    metric3Label: 'Parades',
    metric3Value: 0,
    metric4Label: 'Section Rehearsals',
    metric4Value: 0,
    highlightNote: 'Show music & competition placements',
  },
  {
    id: 'chase-baseball',
    youthName: 'Chase',
    activityTitle: 'Youth Baseball',
    seasonLabel: 'Spring / Fall Diamond',
    metric1Label: 'Games',
    metric1Value: 0,
    metric2Label: 'Hits',
    metric2Value: 0,
    metric3Label: 'RBIs',
    metric3Value: 0,
    metric4Label: 'Runs / Outs',
    metric4Value: 0,
    highlightNote: 'Plate appearances & defensive gems',
  },
  {
    id: 'chase-football',
    youthName: 'Chase',
    activityTitle: 'Youth Football & BICYFL',
    seasonLabel: 'Fall BICYFL Gridiron',
    metric1Label: 'Games',
    metric1Value: 0,
    metric2Label: 'Tackles / Blocks',
    metric2Value: 0,
    metric3Label: 'TDs / Big Plays',
    metric3Value: 0,
    metric4Label: 'Chad Booth Games',
    metric4Value: 0,
    highlightNote: 'Chase game notes + Chad BICYFL scorekeeping log',
  },
]

export function YouthSeasonHighlightAndStatsWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const tracks = useMemo<YouthSeasonTrack[]>(() => {
    try {
      const arr = JSON.parse(settings.v58YouthSeasonStatsJson || 'null')
      if (Array.isArray(arr) && arr.length > 0) {
        return DEFAULT_YOUTH_TRACKS.map((d) => arr.find((x: YouthSeasonTrack) => x.id === d.id) || d)
      }
    } catch {
      // fallback
    }
    return DEFAULT_YOUTH_TRACKS
  }, [settings.v58YouthSeasonStatsJson])

  const [activeId, setActiveId] = useState('aubree-softball')
  const current = tracks.find((t) => t.id === activeId) || tracks[0]
  const [noteDraft, setNoteDraft] = useState(current.highlightNote)
  const [copied, setCopied] = useState(false)

  const persist = async (next: YouthSeasonTrack[]) => {
    await onSaveSettings({ v58YouthSeasonStatsJson: JSON.stringify(next) })
  }

  const bump = (field: 'metric1Value' | 'metric2Value' | 'metric3Value' | 'metric4Value', delta: number) => {
    persist(
      tracks.map((t) =>
        t.id === current.id ? { ...t, [field]: Math.max(0, (t[field] || 0) + delta) } : t
      )
    )
  }

  return (
    <CollapsibleV58Card
      title="Aubree & Chase Season Stats & Highlights"
      subtitle="Softball, Marching Band, Baseball & Youth Football/BICYFL counters + 1-tap Tell Danny text"
      badge={`${current.youthName} · ${current.metric1Value}g`}
      icon={<Trophy className="w-5 h-5" />}
    >
      <div className="flex flex-wrap gap-1.5">
        {tracks.map((tr) => (
          <button
            key={tr.id}
            type="button"
            onClick={() => {
              setActiveId(tr.id)
              setNoteDraft(tr.highlightNote)
            }}
            className={`px-3 py-1.5 rounded-full text-xs font-bold ${
              activeId === tr.id
                ? 'bg-forest-800 text-white'
                : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
            }`}
          >
            {tr.youthName} · {tr.activityTitle}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {(
          [
            ['metric1Value', current.metric1Label, current.metric1Value],
            ['metric2Value', current.metric2Label, current.metric2Value],
            ['metric3Value', current.metric3Label, current.metric3Value],
            ['metric4Value', current.metric4Label, current.metric4Value],
          ] as const
        ).map(([field, lbl, val]) => (
          <div
            key={field}
            className="rounded-2xl surface-muted px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
          >
            <span className="font-extrabold">
              {lbl}: {val}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => bump(field, -1)}
                className="px-2.5 py-1 rounded-full border border-[var(--border-subtle)] font-bold"
              >
                -1
              </button>
              <button
                type="button"
                onClick={() => bump(field, 1)}
                className="px-2.5 py-1 rounded-full bg-forest-800 text-white font-bold"
              >
                +1
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2">
        <input
          type="text"
          value={noteDraft}
          onChange={(e) => setNoteDraft(e.target.value)}
          placeholder="Highlight note / show title..."
          className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
        />
        <button
          type="button"
          onClick={() =>
            persist(
              tracks.map((t) =>
                t.id === current.id ? { ...t, highlightNote: noteDraft.trim() } : t
              )
            )
          }
          className="px-3.5 py-1.5 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
        >
          Save
        </button>
      </div>

      <button
        type="button"
        onClick={async () => {
          const msg = `Hey Danny! Quick ${current.youthName} ${current.activityTitle} update (${current.seasonLabel}): ${current.metric1Label}: ${current.metric1Value}, ${current.metric2Label}: ${current.metric2Value}, ${current.metric3Label}: ${current.metric3Value}, ${current.metric4Label}: ${current.metric4Value}.${current.highlightNote ? ` Highlight: ${current.highlightNote}` : ''}`
          await navigator.clipboard?.writeText(msg)
          setCopied(true)
          setTimeout(() => setCopied(false), 2000)
        }}
        className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full border border-[var(--border-subtle)] text-xs font-bold"
      >
        <Copy className="w-3.5 h-3.5" />
        {copied ? 'Copied Update for Danny!' : 'Copy "Tell Danny in SC" Highlight Update'}
      </button>
    </CollapsibleV58Card>
  )
}

// ============================================================================
// 6. 51-CLINIC CORRIDOR PIT-STOP & EARLY-AM 24/7 FUEL DIRECTORY
// ============================================================================

interface CorridorPitStop {
  id: string
  corridorTag: string
  name: string
  townAndExit: string
  perksNote: string
  mapsQuery: string
  isFavorite: boolean
}

const DEFAULT_PIT_STOPS: CorridorPitStop[] = [
  {
    id: 'pit-422-doug',
    corridorTag: 'US-422',
    name: 'Wawa · Douglassville US-422',
    townAndExit: 'Douglassville, PA (5 min from 19508)',
    perksNote: 'Open 24/7 · Top-Tier gas, coffee & air pump before Pottstown / KOP / Exton runs',
    mapsQuery: 'Wawa Benjamin Franklin Hwy Douglassville PA',
    isFavorite: true,
  },
  {
    id: 'pit-222n-kutz',
    corridorTag: 'US-222 North',
    name: 'Sheetz · Kutztown / Maxatawny US-222',
    townAndExit: 'Kutztown, PA (US-222 N corridor)',
    perksNote: 'Open 24/7 · Fast restroom & fuel stop for Kutztown, Macungie & Schnecksville shifts',
    mapsQuery: 'Sheetz Kutztown PA 19530',
    isFavorite: true,
  },
  {
    id: 'pit-222s-ephrata',
    corridorTag: 'US-222 South',
    name: 'Sheetz · Ephrata / US-222 Exit',
    townAndExit: 'Ephrata, PA (Midpoint to Lancaster & Hanover)',
    perksNote: 'Open 24/7 · Easy on/off US-222 South for Lancaster & Hanover long-haul mornings',
    mapsQuery: 'Sheetz Ephrata PA',
    isFavorite: true,
  },
  {
    id: 'pit-15n-selinsgrove',
    corridorTag: 'US-15 / I-80',
    name: 'Sheetz · Selinsgrove US-11/15',
    townAndExit: 'Selinsgrove, PA (15 min south of Lewisburg)',
    perksNote: 'Open 24/7 · Ideal midpoint pit stop & cheap gas on Lewisburg float days',
    mapsQuery: 'Sheetz Selinsgrove PA',
    isFavorite: true,
  },
  {
    id: 'pit-61n-hmsr',
    corridorTag: 'PA-61 / HMSR',
    name: 'Sheetz · Schuylkill Haven PA-61',
    townAndExit: 'Schuylkill Haven, PA (12 min from Hawk Mountain Scout Reservation)',
    perksNote: 'Open 24/7 · Last ice, coffee & fuel stop before HMSR / Kittatinny Lodge #5 weekends',
    mapsQuery: 'Sheetz Schuylkill Haven PA',
    isFavorite: true,
  },
]

export function BerksCorridorFuelAndPitStopWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const stops = useMemo<CorridorPitStop[]>(() => {
    try {
      const arr = JSON.parse(settings.v58CorridorPitStopsJson || 'null')
      return Array.isArray(arr) && arr.length > 0 ? arr : DEFAULT_PIT_STOPS
    } catch {
      return DEFAULT_PIT_STOPS
    }
  }, [settings.v58CorridorPitStopsJson])

  const [filter, setFilter] = useState('ALL')
  const [newCorridor, setNewCorridor] = useState('US-422')
  const [newName, setNewName] = useState('')
  const [newTown, setNewTown] = useState('')

  const persist = async (next: CorridorPitStop[]) => {
    await onSaveSettings({ v58CorridorPitStopsJson: JSON.stringify(next) })
  }

  const corridors = ['ALL', 'US-422', 'US-222 North', 'US-222 South', 'US-15 / I-80', 'PA-61 / HMSR']
  const visible = filter === 'ALL' ? stops : stops.filter((s) => s.corridorTag === filter)

  return (
    <CollapsibleV58Card
      title="Early-AM Corridor Pit-Stops & 24/7 Fuel"
      subtitle="Trusted 5:30 AM Wawa & Sheetz stops along US-422, US-222 N/S, US-15 & PA-61 to HMSR"
      badge={`${stops.length} stops`}
      icon={<Compass className="w-5 h-5" />}
    >
      <div className="flex flex-wrap gap-1.5">
        {corridors.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setFilter(c)}
            className={`px-2.5 py-1 rounded-full text-xs font-bold ${
              filter === c
                ? 'bg-forest-800 text-white'
                : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="space-y-2">
        {visible.map((s) => (
          <div
            key={s.id}
            className="rounded-2xl surface-muted p-3 flex items-center justify-between gap-3 text-xs"
          >
            <div className="space-y-0.5">
              <div className="text-[10px] font-extrabold text-gold-600 dark:text-gold-400">
                {s.corridorTag}
              </div>
              <div className="font-extrabold">{s.name}</div>
              <div className="text-[11px] text-[var(--ink-secondary)]">{s.townAndExit}</div>
              {s.perksNote && <div className="text-[11px]">{s.perksNote}</div>}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.mapsQuery)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-forest-800 text-white text-[11px] font-bold"
              >
                <MapPin className="w-3.5 h-3.5 text-gold-300" />
                Route
              </a>
              {!DEFAULT_PIT_STOPS.some((d) => d.id === s.id) && (
                <button
                  type="button"
                  onClick={() => persist(stops.filter((x) => x.id !== s.id))}
                  className="p-1.5 text-[var(--ink-secondary)] hover:text-red-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <select
          value={newCorridor}
          onChange={(e) => setNewCorridor(e.target.value)}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs font-bold"
        >
          {corridors.slice(1).map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Add Pit Stop (e.g. Wawa Exton)..."
          className="flex-1 min-w-[160px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
        />
        <input
          type="text"
          value={newTown}
          onChange={(e) => setNewTown(e.target.value)}
          placeholder="Exit / Town..."
          className="w-36 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
        />
        <button
          type="button"
          onClick={async () => {
            if (!newName.trim()) return
            await persist([
              {
                id: `pit-${Date.now()}`,
                corridorTag: newCorridor,
                name: newName.trim(),
                townAndExit: newTown.trim(),
                perksNote: 'Custom 24/7 pit stop',
                mapsQuery: `${newName.trim()} ${newTown.trim()}`.trim(),
                isFavorite: true,
              },
              ...stops,
            ])
            setNewName('')
            setNewTown('')
          }}
          className="px-3.5 py-1.5 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
        >
          Pin
        </button>
      </div>
    </CollapsibleV58Card>
  )
}
