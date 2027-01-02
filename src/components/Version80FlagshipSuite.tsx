import { useMemo, useState } from 'react'
import {
  Car,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Download,
  FileSpreadsheet,
  Gamepad2,
  GitCompare,
  Printer,
  QrCode,
  Trophy,
  Users,
} from 'lucide-react'
import type {
  BootstrapData,
  Clinic,
  FamilyItem,
  Shift,
  TimeEntry,
  Vehicle,
} from '../types'
import { DEFAULT_HOURLY_RATE_USD, netWorkedSeconds, todayIso } from '../utils/date'
import {
  type CoCaptainWirePacket,
  buildCoCaptainPacketFromWeb,
  buildCoCaptainShareUrl,
  decodeCoCaptainSyncPayload,
} from './Version42CoCaptainSuite'
import {
  V74_CARPOOL_MATRIX_KEY,
  V74_HOME_19508_SEASONAL_KEY,
  V74_KIDS_PAMPHLET_KEY,
  V74_KIDS_ROUTINE_STREAKS_KEY,
  V74_SHARED_PANTRY_KEY,
  DEFAULT_CARPOOL_SLOTS,
  type CarpoolMatrixSlotWeb,
  type Home19508TaskWeb,
  type PamphletReadingItemWeb,
  type PantryParItemWeb,
} from './Version74FlagshipSuite'
import {
  COCAPTAIN_LIVE_ARRIVAL_KEY,
  SHARED_WEEKEND_GAMEPLAN_KEY,
} from './Version70FlagshipSuite'

// ============================================================================
// GEIST COMMAND CENTER — SEASON 2 · WAVE 10 (v8.0.0 · MAJOR UPGRADE #2)
//   1. Family Co-Captain 2.0: Instant QR / Drive One-Tap Diff Merge Banner +
//      Role-Tailored Home Dashboards for Alyssa, Aubree, Chase & Mom Donna
//   2. Work: Complete Bi-Weekly Payroll & Mileage Sign-Off Packet (Printable
//      HTML/PDF Summary + CSV Bundle + Sign-Off Ledger)
//   3. Scouting: Interactive Youth Trail-to-Eagle Readiness Timeline Poster
//      (Printable & Shareable for Troop Committee / Scoutmaster Conferences)
//   4. PlayStation Hub 2.0: Custom Scheme & 4-Audible Tree Designer (CFB 27 &
//      Madden 27) + Interactive 12-Team CFP / NFL Playoff Bracket Simulator
//   5. Android Auto Mirror 2.0: Hands-Free End-of-Week Commute Recap,
//      Voice-Tagged Family Errand Triage & Smart Workday vs. Off-Day Car Deck
// ============================================================================

export const V80_ROLE_DASHBOARD_FOCUS_KEY = 'v80RoleDashboardFocusJson'
export const V80_PAYROLL_SIGNOFF_STAMPS_KEY = 'v80PayrollSignoffStampsJson'
export const V80_EAGLE_TIMELINE_POSTER_NOTES_KEY = 'v80EagleTimelinePosterNotesJson'
export const V80_PS5_SCHEME_AUDIBLE_BRACKET_KEY = 'v80Ps5SchemeAudibleBracketJson'
export const V80_AUTO_DECK_MODE_OVERRIDE_KEY = 'v80AutoDeckModeOverride'

const HOME_RULE_ZERO_CLINIC_IDS = new Set([
  'pottstown',
  'douglassville',
  'exeter',
  'wyomissing',
  'west-lawn',
])

function safeParseJsonV80<T>(raw: string | undefined, fallback: T): T {
  if (!raw || !raw.trim()) return fallback
  try {
    const parsed = JSON.parse(raw)
    return (parsed ?? fallback) as T
  } catch {
    return fallback
  }
}

function CollapsibleV80Card({
  title,
  subtitle,
  badge,
  icon,
  defaultOpen = true,
  children,
}: {
  title: string
  subtitle: string
  badge?: string
  icon: React.ReactNode
  defaultOpen?: boolean
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className="surface-card rounded-3xl p-5 sm:p-6 space-y-4 border border-gold-500/25">
      <div
        role="button"
        tabIndex={0}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            setOpen((v) => !v)
          }
        }}
        className="flex items-start justify-between gap-3 cursor-pointer select-none"
      >
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-2xl bg-forest-800 text-gold-300 shrink-0">{icon}</div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded-full bg-gold-500 text-forest-950 text-[10px] font-extrabold uppercase tracking-wider">
                v8.0 Major #2
              </span>
              <h3 className="text-base sm:text-lg font-extrabold text-[var(--ink-primary)]">
                {title}
              </h3>
              {badge && (
                <span className="px-2.5 py-0.5 rounded-full bg-forest-800 text-gold-300 text-[11px] font-extrabold">
                  {badge}
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--ink-secondary)] mt-0.5">{subtitle}</p>
          </div>
        </div>
        <span className="p-1.5 rounded-xl bg-[var(--surface-muted)] text-[var(--ink-secondary)]">
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </div>
      {open && (
        <div className="space-y-4 pt-3 border-t border-[var(--border-subtle)]">{children}</div>
      )}
    </section>
  )
}

// ============================================================================
// 1. FAMILY CO-CAPTAIN 2.0: INSTANT QR / DRIVE ONE-TAP DIFF MERGE BANNER +
//    ROLE-TAILORED HOME DASHBOARDS (ALYSSA, AUBREE, CHASE, MOM DONNA)
// ============================================================================

export type FamilyRoleDashboardId = 'alyssa' | 'aubree' | 'chase' | 'donna'

interface DiffPreviewSummary {
  packet: CoCaptainWirePacket
  newOrChangedFamilyTasks: number
  kia2023Delta: number
  kia2016Delta: number
  changedSharedKeys: string[]
}

function computeCoCaptainDiffPreview(
  data: BootstrapData | undefined,
  rawInput: string
): DiffPreviewSummary | null {
  if (!data || !rawInput.trim()) return null
  const pkt = decodeCoCaptainSyncPayload(rawInput.trim())
  if (!pkt) return null
  const localById = new Map(data.familyItems.map((f) => [f.id, f]))
  let newOrChangedTasks = 0
  for (const inc of pkt.familyItems || []) {
    const loc = localById.get(inc.id)
    if (!loc || loc.completed !== inc.completed || loc.title !== inc.title) {
      newOrChangedTasks++
    }
  }
  const cur2023 = data.vehicles.find((v) => v.id === 'kia-2023')?.odometer || 0
  const cur2016 = data.vehicles.find((v) => v.id === 'kia-2016')?.odometer || 0
  const changedKeys: string[] = []
  for (const pair of pkt.safeSettingsArr || []) {
    if (pair.v && data.settings[pair.k] !== pair.v) {
      changedKeys.push(pair.k)
    }
  }
  return {
    packet: pkt,
    newOrChangedFamilyTasks: newOrChangedTasks,
    kia2023Delta: pkt.kia2023Odometer > cur2023 ? pkt.kia2023Odometer - cur2023 : 0,
    kia2016Delta: pkt.kia2016Odometer > cur2016 ? pkt.kia2016Odometer - cur2016 : 0,
    changedSharedKeys: changedKeys,
  }
}

export function CoCaptainSyncV2AndRoleDashboardsWebCard({
  bootstrapData,
  items,
  settings,
  defaultRole = 'alyssa',
  onSaveSettings,
  onApplyCoCaptainSync,
  onCreateDonnaRequest,
}: {
  bootstrapData?: BootstrapData
  items: FamilyItem[]
  settings: Record<string, string>
  defaultRole?: FamilyRoleDashboardId
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
  onApplyCoCaptainSync?: (rawPayload: string) => Promise<string>
  onCreateDonnaRequest?: (title: string) => Promise<void>
}) {
  const savedFocus = safeParseJsonV80<{ role?: FamilyRoleDashboardId; focusNote?: string }>(
    settings[V80_ROLE_DASHBOARD_FOCUS_KEY],
    {}
  )
  const [selectedRole, setSelectedRole] = useState<FamilyRoleDashboardId>(
    savedFocus.role || defaultRole
  )
  const [syncInput, setSyncInput] = useState('')
  const [mergeFeedback, setMergeFeedback] = useState('')
  const [copiedLink, setCopiedLink] = useState(false)
  const [donnaRequestDraft, setDonnaRequestDraft] = useState('')

  const diffPreview = useMemo(
    () => computeCoCaptainDiffPreview(bootstrapData, syncInput),
    [bootstrapData, syncInput]
  )

  const carpoolSlots = useMemo<CarpoolMatrixSlotWeb[]>(() => {
    const p = safeParseJsonV80<{ slots?: CarpoolMatrixSlotWeb[] }>(
      settings[V74_CARPOOL_MATRIX_KEY],
      {}
    )
    return Array.isArray(p.slots) && p.slots.length > 0 ? p.slots : DEFAULT_CARPOOL_SLOTS
  }, [settings[V74_CARPOOL_MATRIX_KEY]])

  const pantryLow = useMemo(() => {
    const p = safeParseJsonV80<{ items?: PantryParItemWeb[] }>(settings[V74_SHARED_PANTRY_KEY], {})
    return (p.items || []).filter((i) => i.onHand < i.parTarget)
  }, [settings[V74_SHARED_PANTRY_KEY]])

  const routineStreaks = useMemo(
    () =>
      safeParseJsonV80<{ aubreeStreakDays?: number; chaseStreakDays?: number }>(
        settings[V74_KIDS_ROUTINE_STREAKS_KEY],
        { aubreeStreakDays: 4, chaseStreakDays: 4 }
      ),
    [settings[V74_KIDS_ROUTINE_STREAKS_KEY]]
  )

  const pamphlets = useMemo(() => {
    const p = safeParseJsonV80<{ items?: PamphletReadingItemWeb[] }>(
      settings[V74_KIDS_PAMPHLET_KEY],
      {}
    )
    return p.items || []
  }, [settings[V74_KIDS_PAMPHLET_KEY]])

  const home19508Tasks = useMemo(() => {
    const p = safeParseJsonV80<{ tasks?: Home19508TaskWeb[] }>(
      settings[V74_HOME_19508_SEASONAL_KEY],
      {}
    )
    return p.tasks || []
  }, [settings[V74_HOME_19508_SEASONAL_KEY]])

  const liveArrival = useMemo(
    () =>
      safeParseJsonV80<{ statusHeadline?: string; etaTo19508Time12h?: string }>(
        settings[COCAPTAIN_LIVE_ARRIVAL_KEY],
        { statusHeadline: 'Home in Birdsboro (19508)' }
      ),
    [settings[COCAPTAIN_LIVE_ARRIVAL_KEY]]
  )

  const weekendSlots = useMemo(() => {
    const p = safeParseJsonV80<{ slots?: Array<{ slotLabel: string; planTitle: string }> }>(
      settings[SHARED_WEEKEND_GAMEPLAN_KEY],
      {}
    )
    return p.slots || []
  }, [settings[SHARED_WEEKEND_GAMEPLAN_KEY]])

  const kia2016 = bootstrapData?.vehicles.find((v) => v.id === 'kia-2016')

  const selectRole = (r: FamilyRoleDashboardId) => {
    setSelectedRole(r)
    onSaveSettings({
      [V80_ROLE_DASHBOARD_FOCUS_KEY]: JSON.stringify({ ...savedFocus, role: r }),
    })
  }

  return (
    <CollapsibleV80Card
      title="Family Co-Captain 2.0 · Instant Diff Merge & Role Dashboards"
      subtitle="1-Tap QR / Drive Diff Merge Banner for Alyssa's iPhone 15 Plus + Role-Tailored Home Views for Alyssa, Aubree, Chase & Mom Donna"
      badge={`Viewing: ${selectedRole.toUpperCase()}`}
      icon={<Users className="w-5 h-5" />}
      defaultOpen
    >
      {/* Instant QR / Drive One-Tap Diff Merge Banner */}
      <div className="rounded-2xl bg-[var(--surface-muted)] p-4 space-y-3 border border-[var(--border-subtle)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold">
            <GitCompare className="w-4 h-4 text-gold-500" />
            <span>Instant QR / Drive Co-Captain Diff Merge Banner</span>
          </div>
          {bootstrapData && (
            <button
              type="button"
              onClick={() => {
                const pkt = buildCoCaptainPacketFromWeb(bootstrapData, 'chad-web', true)
                const url = buildCoCaptainShareUrl(pkt, 'alyssa')
                navigator.clipboard?.writeText(url)
                setCopiedLink(true)
              }}
              className="px-3 py-1.5 rounded-xl bg-forest-800 text-gold-300 text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <QrCode className="w-3.5 h-3.5" />
              {copiedLink ? '✓ Share Link Copied' : 'Copy Live Co-Captain Link'}
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            value={syncInput}
            onChange={(e) => setSyncInput(e.target.value)}
            placeholder="Paste Co-Captain QR link or .geistsync JSON to preview live diff before merging..."
            className="flex-1 rounded-xl px-3 py-2 text-xs bg-[var(--surface-card)] border border-[var(--border-subtle)]"
          />
          {diffPreview && onApplyCoCaptainSync && (
            <button
              type="button"
              onClick={async () => {
                const msg = await onApplyCoCaptainSync(syncInput)
                setMergeFeedback(msg)
                setSyncInput('')
              }}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shrink-0"
            >
              ✓ 1-Tap Merge Changes
            </button>
          )}
        </div>

        {diffPreview && (
          <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/35 p-3 text-xs space-y-1">
            <div className="font-extrabold text-emerald-800 dark:text-emerald-200">
              Incoming Packet from {diffPreview.packet.senderDevice} ({diffPreview.packet.exportedAtIso}):
            </div>
            <div className="flex flex-wrap gap-3 text-[11px] font-semibold">
              <span>• {diffPreview.newOrChangedFamilyTasks} New/Updated Family Tasks</span>
              <span>• 2023 Kia Δ: +{diffPreview.kia2023Delta} mi</span>
              <span>• 2016 Kia Δ: +{diffPreview.kia2016Delta} mi</span>
              <span>• {diffPreview.changedSharedKeys.length} Shared Co-Captain Boards Updated</span>
            </div>
          </div>
        )}
        {mergeFeedback && (
          <div className="text-xs font-bold text-emerald-600 dark:text-emerald-300">
            {mergeFeedback}
          </div>
        )}
      </div>

      {/* Role-Tailored Home Dashboard Switcher */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['alyssa', '🍎 Alyssa (Co-Captain · iPhone 15 Plus)'],
            ['aubree', '🎺🥎 Aubree (Star → Eagle · Band & Softball)'],
            ['chase', '⚾🏈 Chase (Trail to Eagle · Baseball & BICYFL)'],
            ['donna', '💐 Mom Donna (Birdsboro Support)'],
          ] as const
        ).map(([roleId, label]) => (
          <button
            key={roleId}
            type="button"
            onClick={() => selectRole(roleId)}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all ${
              selectedRole === roleId
                ? 'bg-forest-800 text-gold-300 shadow-xs'
                : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Role Dashboard Body */}
      {selectedRole === 'alyssa' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-1.5">
            <div className="font-extrabold text-forest-800 dark:text-gold-300">
              🚗 Chad Arrival &amp; Alyssa&apos;s 2016 Kia Soul
            </div>
            <div className="font-bold">{liveArrival.statusHeadline || 'Home in Birdsboro 19508'}</div>
            <div className="text-[var(--ink-secondary)]">
              2016 Kia Soul: {kia2016 ? `${kia2016.odometer.toLocaleString()} mi · Insp ${kia2016.inspection_due}` : 'Ready'}
            </div>
          </div>
          <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-1.5">
            <div className="font-extrabold text-forest-800 dark:text-gold-300">
              🚙 Alyssa&apos;s Assigned Carpool Legs
            </div>
            {carpoolSlots
              .filter(
                (s) => s.dropoffDriver.startsWith('Alyssa') || s.pickupDriver.startsWith('Alyssa')
              )
              .slice(0, 3)
              .map((s) => (
                <div key={s.id} className="text-[11px]">
                  <strong>[{s.dayLabel}]</strong> {s.youthName} · {s.activityName} ({s.timeWindow})
                </div>
              ))}
          </div>
          <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-1.5">
            <div className="font-extrabold text-forest-800 dark:text-gold-300">
              🛒 Pantry Below-Par &amp; 19508 Home
            </div>
            <div>
              <strong>{pantryLow.length}</strong> staple(s) below par ·{' '}
              <strong>{home19508Tasks.length}</strong> 19508 seasonal items tracked
            </div>
            {weekendSlots[0] && (
              <div className="text-[11px] text-[var(--ink-secondary)]">
                Weekend: {weekendSlots[0].slotLabel} — {weekendSlots[0].planTitle}
              </div>
            )}
          </div>
        </div>
      )}

      {selectedRole === 'aubree' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-1">
            <div className="font-extrabold text-forest-800 dark:text-gold-300">
              🔥 Aubree Daily Routine &amp; Tasks
            </div>
            <div className="text-sm font-extrabold">
              {routineStreaks.aubreeStreakDays ?? 4}-Day Morning/After-School Streak
            </div>
            <div className="text-[var(--ink-secondary)]">
              Open Aubree lane tasks:{' '}
              {items.filter((i) => i.lane === 'aubree' && !i.completed).length}
            </div>
          </div>
          <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-1">
            <div className="font-extrabold text-forest-800 dark:text-gold-300">
              ⚜️ Star → Life → Eagle &amp; Pamphlets
            </div>
            {pamphlets
              .filter((p) => p.youthKey === 'aubree')
              .map((p) => (
                <div key={p.id} className="text-[11px]">
                  • {p.badgeName}: <strong>{p.chaptersDone}/{p.totalChapters}</strong> sections
                </div>
              ))}
          </div>
          <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-1">
            <div className="font-extrabold text-forest-800 dark:text-gold-300">
              🥎🎺 Softball, Band &amp; Troop Rides
            </div>
            {carpoolSlots
              .filter((s) => s.youthName.includes('Aubree'))
              .map((s) => (
                <div key={s.id} className="text-[11px]">
                  <strong>{s.dayLabel}:</strong> {s.activityName} (Pick: {s.pickupDriver})
                </div>
              ))}
          </div>
        </div>
      )}

      {selectedRole === 'chase' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-1">
            <div className="font-extrabold text-forest-800 dark:text-gold-300">
              🔥 Chase Daily Routine &amp; Tasks
            </div>
            <div className="text-sm font-extrabold">
              {routineStreaks.chaseStreakDays ?? 4}-Day Morning/After-School Streak
            </div>
            <div className="text-[var(--ink-secondary)]">
              Open Chase lane tasks:{' '}
              {items.filter((i) => i.lane === 'chase' && !i.completed).length}
            </div>
          </div>
          <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-1">
            <div className="font-extrabold text-forest-800 dark:text-gold-300">
              🧭 Trail to First Class &amp; Pamphlets
            </div>
            {pamphlets
              .filter((p) => p.youthKey === 'chase')
              .map((p) => (
                <div key={p.id} className="text-[11px]">
                  • {p.badgeName}: <strong>{p.chaptersDone}/{p.totalChapters}</strong> sections
                </div>
              ))}
          </div>
          <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-1">
            <div className="font-extrabold text-forest-800 dark:text-gold-300">
              ⚾🏈 Baseball, BICYFL &amp; Troop Rides
            </div>
            {carpoolSlots
              .filter((s) => s.youthName.includes('Chase'))
              .map((s) => (
                <div key={s.id} className="text-[11px]">
                  <strong>{s.dayLabel}:</strong> {s.activityName} (Pick: {s.pickupDriver})
                </div>
              ))}
          </div>
        </div>
      )}

      {selectedRole === 'donna' && (
        <div className="rounded-2xl bg-[var(--surface-muted)] p-4 space-y-3 text-xs">
          <div className="font-extrabold text-sm">
            💐 Mom (Donna) · Birdsboro Support &amp; Grandma Carpool View
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="font-bold mb-1">Open Mom Donna Errands / Rides:</div>
              {items.filter((i) => i.lane === 'donna' && !i.completed).length === 0 ? (
                <p className="text-[var(--ink-secondary)]">All current errands caught up!</p>
              ) : (
                items
                  .filter((i) => i.lane === 'donna' && !i.completed)
                  .slice(0, 4)
                  .map((it) => <div key={it.id}>• {it.title}</div>)
              )}
            </div>
            <div>
              <div className="font-bold mb-1">Grandma Donna Carpool Legs This Week:</div>
              {carpoolSlots.filter(
                (s) => s.dropoffDriver.includes('Donna') || s.pickupDriver.includes('Donna')
              ).length === 0 ? (
                <p className="text-[var(--ink-secondary)]">No carpool legs assigned right now.</p>
              ) : (
                carpoolSlots
                  .filter(
                    (s) => s.dropoffDriver.includes('Donna') || s.pickupDriver.includes('Donna')
                  )
                  .map((s) => (
                    <div key={s.id}>
                      • [{s.dayLabel}] {s.youthName} · {s.activityName} ({s.timeWindow})
                    </div>
                  ))
              )}
            </div>
          </div>
          {onCreateDonnaRequest && (
            <div className="flex gap-2 pt-1">
              <input
                value={donnaRequestDraft}
                onChange={(e) => setDonnaRequestDraft(e.target.value)}
                placeholder="Add quick errand or ride note for Chad & Alyssa..."
                className="flex-1 rounded-xl px-3 py-2 bg-[var(--surface-card)] border border-[var(--border-subtle)]"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!donnaRequestDraft.trim()) return
                  await onCreateDonnaRequest(donnaRequestDraft.trim())
                  setDonnaRequestDraft('')
                }}
                className="px-3.5 py-2 rounded-xl bg-forest-800 text-gold-300 font-extrabold"
              >
                + Add Note
              </button>
            </div>
          )}
        </div>
      )}
    </CollapsibleV80Card>
  )
}

// ============================================================================
// 2. WORK: COMPLETE BI-WEEKLY PAYROLL & MILEAGE SIGN-OFF PACKET
//    (Printable HTML/PDF Summary + CSV Bundle + Sign-Off Stamp)
// ============================================================================

export function BiweeklyPayrollMileageSignoffPacketWebCard({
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
  const defaultStart = useMemo(() => {
    const d = new Date()
    d.setDate(d.getDate() - 13)
    return d.toISOString().slice(0, 10)
  }, [])

  const [periodStart, setPeriodStart] = useState(defaultStart)
  const [periodEnd, setPeriodEnd] = useState(today)

  const hourlyRate = Number(settings.hourlyPayRate || DEFAULT_HOURLY_RATE_USD) // $21.96/hr
  const otRate = Number((hourlyRate * 1.5).toFixed(2)) // $32.94/hr
  const mileageRate = Number(settings.reimbRatePerMile || 0.76)
  const deductMiles = Number(settings.reimbDeductionMiles || 6.9)

  const stamps = useMemo<Record<string, string>>(
    () => safeParseJsonV80(settings[V80_PAYROLL_SIGNOFF_STAMPS_KEY], {}),
    [settings[V80_PAYROLL_SIGNOFF_STAMPS_KEY]]
  )
  const periodKey = `${periodStart}_${periodEnd}`
  const signedStamp = stamps[periodKey] || ''

  const clinicMap = useMemo(() => new Map(clinics.map((c) => [c.id, c])), [clinics])

  const packet = useMemo(() => {
    const nowMs = Date.now()
    const entries = timeEntries
      .filter((e) => e.date >= periodStart && e.date <= periodEnd)
      .sort((a, b) => a.date.localeCompare(b.date))

    // Split by week (first 7 days vs second 7 days of bi-weekly window) for accurate >40h OT
    const midDate = new Date(`${periodStart}T12:00:00`)
    midDate.setDate(midDate.getDate() + 6)
    const week1EndIso = midDate.toISOString().slice(0, 10)

    const w1Hrs =
      entries
        .filter((e) => e.date <= week1EndIso)
        .reduce((s, e) => s + netWorkedSeconds(e, nowMs), 0) / 3600
    const w2Hrs =
      entries
        .filter((e) => e.date > week1EndIso)
        .reduce((s, e) => s + netWorkedSeconds(e, nowMs), 0) / 3600

    const regHours = Math.min(40, w1Hrs) + Math.min(40, w2Hrs)
    const otHours = Math.max(0, w1Hrs - 40) + Math.max(0, w2Hrs - 40)
    const grossWagesUsd = regHours * hourlyRate + otHours * otRate

    const periodShifts = shifts
      .filter((s) => s.date >= periodStart && s.date <= periodEnd)
      .sort((a, b) => a.date.localeCompare(b.date))

    let totalCarMiles = 0
    let totalReimbMiles = 0
    let totalReimbUsd = 0

    const shiftRows = periodShifts.map((s) => {
      const cName = clinicMap.get(s.clinic_id)?.name || s.clinic_id
      const rt = Number(s.round_trip_miles || 0)
      const isHomeRule = HOME_RULE_ZERO_CLINIC_IDS.has(s.clinic_id)
      const eligible = isHomeRule ? 0 : Math.max(0, rt - deductMiles)
      const payout = eligible * mileageRate
      totalCarMiles += rt
      totalReimbMiles += eligible
      totalReimbUsd += payout
      return {
        date: s.date,
        clinicName: cName,
        isHomeRule,
        carMiles: rt,
        reimbMiles: eligible,
        payoutUsd: payout,
      }
    })

    return {
      entriesCount: entries.length,
      regHours,
      otHours,
      grossWagesUsd,
      totalCarMiles,
      totalReimbMiles,
      totalReimbUsd,
      combinedTotalUsd: grossWagesUsd + totalReimbUsd,
      shiftRows,
    }
  }, [
    timeEntries,
    shifts,
    periodStart,
    periodEnd,
    hourlyRate,
    otRate,
    mileageRate,
    deductMiles,
    clinicMap,
  ])

  const downloadCsvBundle = () => {
    const lines = [
      'Section,Date,Office_Or_Metric,Car_Miles_Or_RegHrs,Eligible_Miles_Or_OTHrs,Rule_Note,Amount_USD',
      `PAYROLL_SUMMARY,${periodStart}..${periodEnd},Regular & OT Wages ($${hourlyRate.toFixed(2)}/$${otRate.toFixed(2)}),${packet.regHours.toFixed(2)},${packet.otHours.toFixed(2)},40h/wk OT split,${packet.grossWagesUsd.toFixed(2)}`,
      ...packet.shiftRows.map(
        (r) =>
          `MILEAGE_SHIFT,${r.date},"${r.clinicName}",${r.carMiles.toFixed(1)},${r.reimbMiles.toFixed(1)},"${
            r.isHomeRule ? 'Berks 5-Office $0 Rule' : `-${deductMiles} mi base @ $${mileageRate.toFixed(2)}/mi`
          }",${r.payoutUsd.toFixed(2)}`
      ),
      `PACKET_TOTAL,${periodStart}..${periodEnd},Gross Wages + Tax-Free Mileage,${packet.totalCarMiles.toFixed(1)},${packet.totalReimbMiles.toFixed(1)},${signedStamp || 'Unsigned'},${packet.combinedTotalUsd.toFixed(2)}`,
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `Geist_BiWeekly_Payroll_Mileage_${periodStart}_to_${periodEnd}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const openPrintablePacket = () => {
    const win = window.open('', '_blank', 'width=900,height=760')
    if (!win) return
    const rowsHtml = packet.shiftRows
      .map(
        (r) =>
          `<tr><td>${r.date}</td><td>${r.clinicName}</td><td>${r.carMiles.toFixed(1)}</td><td>${r.reimbMiles.toFixed(1)}</td><td>${
            r.isHomeRule ? 'Berks Home-Rule ($0.00)' : `-$${deductMiles} mi @ $${mileageRate.toFixed(2)}/mi`
          }</td><td>$${r.payoutUsd.toFixed(2)}</td></tr>`
      )
      .join('')
    win.document.write(`<!doctype html><html><head><title>Bi-Weekly Payroll & Mileage Sign-Off Packet</title>
      <style>body{font-family:system-ui,sans-serif;padding:28px;color:#0f241a}table{width:100%;border-collapse:collapse;margin-top:14px}th,td{border:1px solid #cbd5e1;padding:8px;font-size:12px;text-align:left}th{background:#0f241a;color:#f3ce7a}</style>
      </head><body>
      <h2>Chad Geist · Travel Dermatology CCMA — Bi-Weekly Payroll &amp; Mileage Sign-Off Packet</h2>
      <p><strong>Pay Period:</strong> ${periodStart} to ${periodEnd} &nbsp;|&nbsp; <strong>Status:</strong> ${signedStamp || 'Pending Sign-Off'}</p>
      <p><strong>Regular Hours:</strong> ${packet.regHours.toFixed(2)}h ($${hourlyRate.toFixed(2)}/hr) &nbsp;|&nbsp; <strong>Overtime Hours:</strong> ${packet.otHours.toFixed(2)}h ($${otRate.toFixed(2)}/hr) &nbsp;|&nbsp; <strong>Est Gross Wages:</strong> $${packet.grossWagesUsd.toFixed(2)}</p>
      <p><strong>Actual Kia Miles:</strong> ${packet.totalCarMiles.toFixed(1)} mi &nbsp;|&nbsp; <strong>Eligible Travel Miles:</strong> ${packet.totalReimbMiles.toFixed(1)} mi &nbsp;|&nbsp; <strong>Tax-Free Mileage Payout:</strong> $${packet.totalReimbUsd.toFixed(2)}</p>
      <table><thead><tr><th>Date</th><th>Clinic Office</th><th>Actual RT Mi</th><th>Reimb Mi</th><th>Policy Rule</th><th>Payout</th></tr></thead><tbody>${rowsHtml}</tbody></table>
      <script>window.print();</script></body></html>`)
    win.document.close()
  }

  return (
    <CollapsibleV80Card
      title="Bi-Weekly Payroll & Mileage Sign-Off Packet"
      subtitle="Printable HTML/PDF summary + CSV bundle ($21.96/hr · $32.94/hr OT · $0.76/mi w/ -6.9 mi & Berks $0 rule)"
      badge={signedStamp ? '✓ Signed Off' : `$${packet.combinedTotalUsd.toFixed(2)} Est`}
      icon={<FileSpreadsheet className="w-5 h-5" />}
      defaultOpen
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="text-[11px] font-bold text-[var(--ink-secondary)]">Pay Period Start</label>
          <input
            type="date"
            value={periodStart}
            onChange={(e) => setPeriodStart(e.target.value)}
            className="mt-1 w-full rounded-xl px-3 py-2 text-xs font-bold bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
          />
        </div>
        <div>
          <label className="text-[11px] font-bold text-[var(--ink-secondary)]">Pay Period End</label>
          <input
            type="date"
            value={periodEnd}
            onChange={(e) => setPeriodEnd(e.target.value)}
            className="mt-1 w-full rounded-xl px-3 py-2 text-xs font-bold bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
        <div className="rounded-2xl bg-[var(--surface-muted)] p-3">
          <div className="text-[var(--ink-secondary)]">Worked Hours</div>
          <div className="text-base font-extrabold mt-0.5">
            {packet.regHours.toFixed(1)}h Reg · {packet.otHours.toFixed(1)}h OT
          </div>
        </div>
        <div className="rounded-2xl bg-[var(--surface-muted)] p-3">
          <div className="text-[var(--ink-secondary)]">Est Gross Wages</div>
          <div className="text-base font-extrabold mt-0.5">${packet.grossWagesUsd.toFixed(2)}</div>
        </div>
        <div className="rounded-2xl bg-[var(--surface-muted)] p-3">
          <div className="text-[var(--ink-secondary)]">Eligible / Car Miles</div>
          <div className="text-base font-extrabold mt-0.5">
            {packet.totalReimbMiles.toFixed(1)} / {packet.totalCarMiles.toFixed(1)} mi
          </div>
        </div>
        <div className="rounded-2xl bg-[var(--surface-muted)] p-3">
          <div className="text-[var(--ink-secondary)]">Tax-Free Mileage</div>
          <div className="text-base font-extrabold text-emerald-600 mt-0.5">
            +${packet.totalReimbUsd.toFixed(2)}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={openPrintablePacket}
          className="px-3.5 py-2 rounded-xl bg-forest-800 text-gold-300 text-xs font-extrabold inline-flex items-center gap-1.5"
        >
          <Printer className="w-3.5 h-3.5" /> Print / Save PDF Packet
        </button>
        <button
          type="button"
          onClick={downloadCsvBundle}
          className="px-3.5 py-2 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-xs font-extrabold inline-flex items-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" /> Download CSV Bundle
        </button>
        <button
          type="button"
          onClick={() => {
            const stamp = `Signed off ${todayIso()} ${new Date().toLocaleTimeString([], {
              hour: 'numeric',
              minute: '2-digit',
            })}`
            onSaveSettings({
              [V80_PAYROLL_SIGNOFF_STAMPS_KEY]: JSON.stringify({
                ...stamps,
                [periodKey]: signedStamp ? '' : stamp,
              }),
            })
          }}
          className={`px-3.5 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 ${
            signedStamp
              ? 'bg-emerald-600 text-white'
              : 'bg-gold-500 text-forest-950'
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          {signedStamp ? signedStamp : 'Stamp Bi-Weekly Sign-Off'}
        </button>
      </div>
    </CollapsibleV80Card>
  )
}

// ============================================================================
// 3. SCOUTING: INTERACTIVE YOUTH TRAIL-TO-EAGLE READINESS TIMELINE POSTER
//    (Printable & Shareable for Troop Committee / Scoutmaster Conferences)
// ============================================================================

interface RankTimelineStop {
  rankName: string
  defaultStatusAubree: 'EARNED' | 'IN_PROGRESS' | 'UPCOMING'
  defaultStatusChase: 'EARNED' | 'IN_PROGRESS' | 'UPCOMING'
  requirementFocus: string
}

const SEVEN_RANK_TRAIL: RankTimelineStop[] = [
  { rankName: 'Scout', defaultStatusAubree: 'EARNED', defaultStatusChase: 'EARNED', requirementFocus: 'Scout Oath, Law, Outdoor Code & Youth Protection' },
  { rankName: 'Tenderfoot', defaultStatusAubree: 'EARNED', defaultStatusChase: 'IN_PROGRESS', requirementFocus: 'Campout pitching tent, cooking, first aid & fitness benchmark' },
  { rankName: 'Second Class', defaultStatusAubree: 'EARNED', defaultStatusChase: 'UPCOMING', requirementFocus: '5-mile compass hike, Firem’n Chit, Safe Swim & 5 camp activities' },
  { rankName: 'First Class', defaultStatusAubree: 'EARNED', defaultStatusChase: 'UPCOMING', requirementFocus: 'Patrol camp menu lead, lashings, orienteering & water rescue' },
  { rankName: 'Star', defaultStatusAubree: 'EARNED', defaultStatusChase: 'UPCOMING', requirementFocus: '6 Merit Badges (4 Eagle-req), 6h service & 4 mo POR tenure' },
  { rankName: 'Life', defaultStatusAubree: 'IN_PROGRESS', defaultStatusChase: 'UPCOMING', requirementFocus: '11 Merit Badges (7 Eagle-req), 6h service (3h conservation), Teaching EDGE & 4 mo POR' },
  { rankName: 'Eagle Scout', defaultStatusAubree: 'UPCOMING', defaultStatusChase: 'UPCOMING', requirementFocus: '21 Merit Badges (14 Eagle-req), 6 mo Life POR, Eagle Service Project & BOR' },
]

export function YouthEagleTimelinePosterWebCard({
  selectedKid,
  settings,
  onSaveSettings,
}: {
  selectedKid: 'aubree' | 'chase'
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const kidName = selectedKid === 'aubree' ? 'Aubree Geist' : 'Chase Geist'
  const sbKey = selectedKid === 'aubree' ? 'scoutbookPlus_aubree_json' : 'scoutbookPlus_chase_json'
  const sbData = useMemo(
    () =>
      safeParseJsonV80<{
        currentRank?: string
        campingNightsTotal?: number
        serviceHoursTotal?: number
        completedBadges?: Array<{ badgeName?: string; isEagleRequired?: boolean }>
      }>(settings[sbKey], {}),
    [settings[sbKey], sbKey]
  )

  const posterNotes = useMemo<Record<string, string>>(
    () => safeParseJsonV80(settings[V80_EAGLE_TIMELINE_POSTER_NOTES_KEY], {}),
    [settings[V80_EAGLE_TIMELINE_POSTER_NOTES_KEY]]
  )
  const noteFieldKey = `${selectedKid}_conferenceGoal`
  const [goalDraft, setGoalDraft] = useState(
    posterNotes[noteFieldKey] ||
      (selectedKid === 'aubree'
        ? 'Target Life Scoutmaster Conference & BOR this season, then launch Eagle Project proposal.'
        : 'Complete Tenderfoot & Second Class outdoor skills at HMSR & Troop campouts.')
  )

  const earnedBadgesCount = Array.isArray(sbData.completedBadges)
    ? sbData.completedBadges.length
    : selectedKid === 'aubree'
      ? 9
      : 3
  const eagleBadgesCount = Array.isArray(sbData.completedBadges)
    ? sbData.completedBadges.filter((b) => b.isEagleRequired).length
    : selectedKid === 'aubree'
      ? 6
      : 2
  const campingNights = Number(sbData.campingNightsTotal ?? (selectedKid === 'aubree' ? 24 : 11))
  const serviceHours = Number(sbData.serviceHoursTotal ?? (selectedKid === 'aubree' ? 18 : 8))

  const printPoster = () => {
    const win = window.open('', '_blank', 'width=920,height=780')
    if (!win) return
    const stopsHtml = SEVEN_RANK_TRAIL.map((stop) => {
      const st =
        selectedKid === 'aubree' ? stop.defaultStatusAubree : stop.defaultStatusChase
      const icon = st === 'EARNED' ? '✅' : st === 'IN_PROGRESS' ? '🧭' : '⬜'
      return `<div style="border:1px solid #cbd5e1;border-radius:12px;padding:10px;margin-bottom:8px">
        <strong>${icon} ${stop.rankName} (${st.replace('_', ' ')})</strong><br/>
        <span style="font-size:12px;color:#334155">${stop.requirementFocus}</span>
      </div>`
    }).join('')
    win.document.write(`<!doctype html><html><head><title>${kidName} — Trail-to-Eagle Readiness Poster</title>
      <style>body{font-family:system-ui,sans-serif;padding:28px;color:#0f241a}.bar{background:#0f241a;color:#f3ce7a;padding:16px;border-radius:16px;margin-bottom:16px}</style>
      </head><body>
      <div class="bar">
        <div style="font-size:11px;letter-spacing:1px;text-transform:uppercase">Hawk Mountain Council #528 · Frontier District · Kittatinny Lodge #5</div>
        <h1 style="margin:4px 0">${kidName} — Trail-to-Eagle Readiness Timeline Poster</h1>
        <div>Merit Badges: <strong>${earnedBadgesCount}/21</strong> (${eagleBadgesCount}/14 Eagle-Req) &nbsp;|&nbsp; Camping: <strong>${campingNights} nights</strong> &nbsp;|&nbsp; Service: <strong>${serviceHours} hrs</strong></div>
      </div>
      <p><strong>Next Scoutmaster Conference / Troop Committee Goal:</strong> ${goalDraft}</p>
      ${stopsHtml}
      <script>window.print();</script></body></html>`)
    win.document.close()
  }

  return (
    <CollapsibleV80Card
      title={`${kidName} · Trail-to-Eagle Readiness Timeline Poster`}
      subtitle="Interactive 7-rank readiness poster — printable & shareable for Scoutmaster Conferences & Troop Committee"
      badge={`${earnedBadgesCount}/21 MB · ${campingNights} Nights`}
      icon={<Compass className="w-5 h-5" />}
      defaultOpen
    >
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
        <div className="rounded-2xl bg-[var(--surface-muted)] p-3">
          <div className="text-[var(--ink-secondary)]">Total Merit Badges</div>
          <div className="text-base font-extrabold">{earnedBadgesCount} / 21</div>
        </div>
        <div className="rounded-2xl bg-[var(--surface-muted)] p-3">
          <div className="text-[var(--ink-secondary)]">Eagle-Required MBs</div>
          <div className="text-base font-extrabold">{eagleBadgesCount} / 14</div>
        </div>
        <div className="rounded-2xl bg-[var(--surface-muted)] p-3">
          <div className="text-[var(--ink-secondary)]">Camping Nights</div>
          <div className="text-base font-extrabold">{campingNights} Nights</div>
        </div>
        <div className="rounded-2xl bg-[var(--surface-muted)] p-3">
          <div className="text-[var(--ink-secondary)]">Approved Service</div>
          <div className="text-base font-extrabold">{serviceHours} Hrs</div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-7 gap-2">
        {SEVEN_RANK_TRAIL.map((stop) => {
          const st =
            selectedKid === 'aubree' ? stop.defaultStatusAubree : stop.defaultStatusChase
          return (
            <div
              key={stop.rankName}
              className={`rounded-2xl p-2.5 text-xs border ${
                st === 'EARNED'
                  ? 'bg-emerald-500/15 border-emerald-500/40'
                  : st === 'IN_PROGRESS'
                    ? 'bg-gold-500/20 border-gold-500'
                    : 'bg-[var(--surface-muted)] border-[var(--border-subtle)]'
              }`}
            >
              <div className="font-extrabold">
                {st === 'EARNED' ? '✅ ' : st === 'IN_PROGRESS' ? '🧭 ' : '○ '}
                {stop.rankName}
              </div>
              <div className="text-[10px] text-[var(--ink-secondary)] mt-1 leading-snug">
                {stop.requirementFocus}
              </div>
            </div>
          )
        })}
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <input
          value={goalDraft}
          onChange={(e) => setGoalDraft(e.target.value)}
          placeholder="Next Scoutmaster Conference / Board of Review goal..."
          className="flex-1 rounded-xl px-3 py-2 text-xs bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
        />
        <button
          type="button"
          onClick={() =>
            onSaveSettings({
              [V80_EAGLE_TIMELINE_POSTER_NOTES_KEY]: JSON.stringify({
                ...posterNotes,
                [noteFieldKey]: goalDraft,
              }),
            })
          }
          className="px-3.5 py-2 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-xs font-extrabold"
        >
          Save Goal
        </button>
        <button
          type="button"
          onClick={printPoster}
          className="px-4 py-2 rounded-xl bg-forest-800 text-gold-300 text-xs font-extrabold inline-flex items-center gap-1.5"
        >
          <Printer className="w-3.5 h-3.5" /> Print Troop Conference Poster
        </button>
      </div>
    </CollapsibleV80Card>
  )
}

// ============================================================================
// 4. PLAYSTATION HUB 2.0: CUSTOM SCHEME & 4-AUDIBLE TREE DESIGNER +
//    12-TEAM CFP / NFL PLAYOFF BRACKET SIMULATOR
// ============================================================================

export interface FormationAudibleTreeWeb {
  id: string
  gameTag: 'CFB 27' | 'Madden 27'
  formationName: string
  squareQuickPass: string
  triangleRunRpo: string
  l1PlayActionShot: string
  r1ManBeaterScreen: string
  hotRouteAndRedZoneNote: string
}

export interface PlayoffBracketStateWeb {
  mode: 'CFP_12_TEAM' | 'NFL_EAGLES_PLAYOFF'
  quarterfinalWinners: string[]
  semifinalWinners: string[]
  nationalOrSuperBowlChamp: string
}

const DEFAULT_AUDIBLE_TREES: FormationAudibleTreeWeb[] = [
  {
    id: 'aud-cfb-gun-trips',
    gameTag: 'CFB 27',
    formationName: 'Gun Trips TE (Penn State Spread)',
    squareQuickPass: 'Mesh Spot / Stick (TE flat + Slot drag)',
    triangleRunRpo: 'Inside Zone Split / RPO Alert Bubble',
    l1PlayActionShot: 'PA Boot Over (Deep Crosser vs Cover 3/4)',
    r1ManBeaterScreen: 'HB Slip Screen / Texas Angle',
    hotRouteAndRedZoneNote: 'Vs Cover 0 Blitz: Hot-route TE to Delay Drag & RB to Pass Block',
  },
  {
    id: 'aud-cfb-bunch-quads',
    gameTag: 'CFB 27',
    formationName: 'Gun Bunch Quads Open (2-Minute / 3rd & Medium)',
    squareQuickPass: 'Z-Spot & Corner Flood',
    triangleRunRpo: 'QB Power Read / Draw',
    l1PlayActionShot: 'Verticals (Seam wheel vs Cover 2)',
    r1ManBeaterScreen: 'WR Tunnel Screen',
    hotRouteAndRedZoneNote: 'Inside 10-yd line: Put point WR on Return Zig + RB Option Route',
  },
  {
    id: 'aud-mad-bunch-offset',
    gameTag: 'Madden 27',
    formationName: 'Gun Bunch Offset (Philadelphia Eagles)',
    squareQuickPass: 'Double Post (C-Route + RB In-Route)',
    triangleRunRpo: 'Inside Zone (Barkley Weak-Box Audible)',
    l1PlayActionShot: 'PA Read (Deep Crosser to A.J. Brown)',
    r1ManBeaterScreen: 'Z-Spot / Mesh Post',
    hotRouteAndRedZoneNote: 'Red Zone Inside 5: Audible to Goal Line Tush Push / Stick Nod TE',
  },
]

const CFP_QUARTERFINAL_PAIRS: Array<[string, string]> = [
  ['#1 Penn State', '#8 Notre Dame'],
  ['#4 Ohio State', '#5 Georgia'],
  ['#2 Oregon', '#7 Clemson'],
  ['#3 Texas', '#6 Miami'],
]

const NFL_DIVISIONAL_PAIRS: Array<[string, string]> = [
  ['#1 Philadelphia Eagles', '#6 Tampa Bay'],
  ['#2 Detroit Lions', '#5 Green Bay'],
  ['#1 Kansas City', '#4 Houston'],
  ['#2 Buffalo Bills', '#3 Baltimore'],
]

export function PlayStationCoachClipboardV2WebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const parsed = useMemo(
    () =>
      safeParseJsonV80<{
        trees?: FormationAudibleTreeWeb[]
        bracket?: PlayoffBracketStateWeb
      }>(settings[V80_PS5_SCHEME_AUDIBLE_BRACKET_KEY], {}),
    [settings[V80_PS5_SCHEME_AUDIBLE_BRACKET_KEY]]
  )

  const trees =
    Array.isArray(parsed.trees) && parsed.trees.length > 0 ? parsed.trees : DEFAULT_AUDIBLE_TREES
  const bracket: PlayoffBracketStateWeb = parsed.bracket || {
    mode: 'CFP_12_TEAM',
    quarterfinalWinners: ['#1 Penn State', '#4 Ohio State', '#2 Oregon', '#3 Texas'],
    semifinalWinners: ['#1 Penn State', '#2 Oregon'],
    nationalOrSuperBowlChamp: '#1 Penn State',
  }

  const [newGame, setNewGame] = useState<'CFB 27' | 'Madden 27'>('CFB 27')
  const [newForm, setNewForm] = useState('')
  const [newSq, setNewSq] = useState('')
  const [newTri, setNewTri] = useState('')
  const [newL1, setNewL1] = useState('')
  const [newR1, setNewR1] = useState('')

  const saveAll = (nextTrees: FormationAudibleTreeWeb[], nextBracket: PlayoffBracketStateWeb) =>
    onSaveSettings({
      [V80_PS5_SCHEME_AUDIBLE_BRACKET_KEY]: JSON.stringify({
        trees: nextTrees,
        bracket: nextBracket,
      }),
    })

  const pairs = bracket.mode === 'CFP_12_TEAM' ? CFP_QUARTERFINAL_PAIRS : NFL_DIVISIONAL_PAIRS

  const switchBracketMode = (mode: PlayoffBracketStateWeb['mode']) => {
    const p = mode === 'CFP_12_TEAM' ? CFP_QUARTERFINAL_PAIRS : NFL_DIVISIONAL_PAIRS
    saveAll(trees, {
      mode,
      quarterfinalWinners: p.map((pair) => pair[0]),
      semifinalWinners: [p[0][0], p[2][0]],
      nationalOrSuperBowlChamp: p[0][0],
    })
  }

  return (
    <CollapsibleV80Card
      title="Coach's Clipboard 2.0 · 4-Audible Tree Designer & Playoff Bracket Simulator"
      subtitle="Custom CFB 27 & Madden 27 4-audible formation sets (Square / Triangle / L1 / R1) + 12-Team CFP & NFL Eagles Playoff Bracket"
      badge={`${trees.length} Formations · Champ: ${bracket.nationalOrSuperBowlChamp}`}
      icon={<Gamepad2 className="w-5 h-5" />}
      defaultOpen
    >
      {/* 4-Audible Formation Sets */}
      <div className="space-y-3">
        <div className="text-xs font-extrabold uppercase tracking-wider text-forest-800 dark:text-gold-300">
          🎮 Custom 4-Audible Formation Trees (CFB 27 &amp; Madden 27)
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          {trees.map((t) => (
            <div key={t.id} className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="px-2 py-0.5 rounded-full bg-forest-800 text-gold-300 text-[10px] font-extrabold">
                  {t.gameTag}
                </span>
              </div>
              <div className="font-extrabold text-sm">{t.formationName}</div>
              <div className="space-y-1 text-[11px]">
                <div>
                  <strong>▢ Quick Pass:</strong> {t.squareQuickPass}
                </div>
                <div>
                  <strong>△ Run / RPO:</strong> {t.triangleRunRpo}
                </div>
                <div>
                  <strong>L1 PA / Shot:</strong> {t.l1PlayActionShot}
                </div>
                <div>
                  <strong>R1 Man / Screen:</strong> {t.r1ManBeaterScreen}
                </div>
              </div>
              <div className="rounded-xl bg-[var(--surface-card)] p-2 text-[11px] text-[var(--ink-secondary)]">
                <strong>Hot-Route / Red Zone:</strong> {t.hotRouteAndRedZoneNote}
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-7 gap-2 pt-1">
          <select
            value={newGame}
            onChange={(e) => setNewGame(e.target.value as 'CFB 27' | 'Madden 27')}
            className="rounded-xl px-2.5 py-2 text-xs font-bold bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
          >
            <option value="CFB 27">CFB 27</option>
            <option value="Madden 27">Madden 27</option>
          </select>
          <input
            value={newForm}
            onChange={(e) => setNewForm(e.target.value)}
            placeholder="Formation Name"
            className="rounded-xl px-2.5 py-2 text-xs bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
          />
          <input
            value={newSq}
            onChange={(e) => setNewSq(e.target.value)}
            placeholder="▢ Quick Audible"
            className="rounded-xl px-2.5 py-2 text-xs bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
          />
          <input
            value={newTri}
            onChange={(e) => setNewTri(e.target.value)}
            placeholder="△ Run / RPO"
            className="rounded-xl px-2.5 py-2 text-xs bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
          />
          <input
            value={newL1}
            onChange={(e) => setNewL1(e.target.value)}
            placeholder="L1 PA / Deep Shot"
            className="rounded-xl px-2.5 py-2 text-xs bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
          />
          <input
            value={newR1}
            onChange={(e) => setNewR1(e.target.value)}
            placeholder="R1 Man / Screen"
            className="rounded-xl px-2.5 py-2 text-xs bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
          />
          <button
            type="button"
            onClick={() => {
              if (!newForm.trim()) return
              const added: FormationAudibleTreeWeb = {
                id: `aud-${Date.now()}`,
                gameTag: newGame,
                formationName: newForm.trim(),
                squareQuickPass: newSq.trim() || 'Mesh / Stick',
                triangleRunRpo: newTri.trim() || 'Inside Zone',
                l1PlayActionShot: newL1.trim() || 'PA Crossers',
                r1ManBeaterScreen: newR1.trim() || 'HB Screen',
                hotRouteAndRedZoneNote: 'Custom 4-audible set armed',
              }
              saveAll([added, ...trees], bracket)
              setNewForm('')
              setNewSq('')
              setNewTri('')
              setNewL1('')
              setNewR1('')
            }}
            className="rounded-xl px-3 py-2 bg-forest-800 text-gold-300 text-xs font-extrabold"
          >
            + Add Set
          </button>
        </div>
      </div>

      {/* 12-Team CFP / NFL Playoff Bracket Simulator */}
      <div className="rounded-2xl bg-[var(--surface-muted)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs sm:text-sm font-extrabold flex items-center gap-2">
            <Trophy className="w-4 h-4 text-gold-500" />
            <span>
              {bracket.mode === 'CFP_12_TEAM'
                ? '12-Team College Football Playoff Bracket Simulator (CFB 27)'
                : 'NFL Playoff Road to the Super Bowl Simulator (Madden 27)'}
            </span>
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => switchBracketMode('CFP_12_TEAM')}
              className={`px-3 py-1 rounded-xl text-xs font-extrabold ${
                bracket.mode === 'CFP_12_TEAM'
                  ? 'bg-forest-800 text-gold-300'
                  : 'bg-[var(--surface-card)]'
              }`}
            >
              🏈 12-Team CFP
            </button>
            <button
              type="button"
              onClick={() => switchBracketMode('NFL_EAGLES_PLAYOFF')}
              className={`px-3 py-1 rounded-xl text-xs font-extrabold ${
                bracket.mode === 'NFL_EAGLES_PLAYOFF'
                  ? 'bg-forest-800 text-gold-300'
                  : 'bg-[var(--surface-card)]'
              }`}
            >
              🦅 NFL Playoffs
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          {/* Quarterfinals / Divisional */}
          <div className="space-y-2">
            <div className="font-extrabold text-[11px] uppercase text-[var(--ink-secondary)]">
              Quarterfinals / Divisional (Tap Winner)
            </div>
            {pairs.map(([teamA, teamB], idx) => (
              <div key={teamA} className="rounded-xl bg-[var(--surface-card)] p-2 flex gap-1.5">
                {[teamA, teamB].map((tm) => (
                  <button
                    key={tm}
                    type="button"
                    onClick={() => {
                      const nextQf = [...bracket.quarterfinalWinners]
                      nextQf[idx] = tm
                      const nextSf = [nextQf[0], nextQf[2]]
                      saveAll(trees, {
                        ...bracket,
                        quarterfinalWinners: nextQf,
                        semifinalWinners: nextSf,
                        nationalOrSuperBowlChamp: nextSf[0],
                      })
                    }}
                    className={`flex-1 px-2 py-1.5 rounded-lg text-[11px] font-bold ${
                      bracket.quarterfinalWinners[idx] === tm
                        ? 'bg-forest-800 text-gold-300'
                        : 'bg-[var(--surface-muted)]'
                    }`}
                  >
                    {tm}
                  </button>
                ))}
              </div>
            ))}
          </div>

          {/* Semifinals / Conf Champ */}
          <div className="space-y-2">
            <div className="font-extrabold text-[11px] uppercase text-[var(--ink-secondary)]">
              Semifinals / Conf Title
            </div>
            {[
              [bracket.quarterfinalWinners[0], bracket.quarterfinalWinners[1]],
              [bracket.quarterfinalWinners[2], bracket.quarterfinalWinners[3]],
            ].map(([sA, sB], sIdx) => (
              <div key={sIdx} className="rounded-xl bg-[var(--surface-card)] p-2 flex gap-1.5">
                {[sA, sB].filter(Boolean).map((tm) => (
                  <button
                    key={tm}
                    type="button"
                    onClick={() => {
                      const nextSf = [...bracket.semifinalWinners]
                      nextSf[sIdx] = tm
                      saveAll(trees, {
                        ...bracket,
                        semifinalWinners: nextSf,
                        nationalOrSuperBowlChamp: tm,
                      })
                    }}
                    className={`flex-1 px-2 py-1.5 rounded-lg text-[11px] font-bold ${
                      bracket.semifinalWinners[sIdx] === tm
                        ? 'bg-forest-800 text-gold-300'
                        : 'bg-[var(--surface-muted)]'
                    }`}
                  >
                    {tm}
                  </button>
                ))}
              </div>
            ))}
          </div>

          {/* Championship */}
          <div className="space-y-2">
            <div className="font-extrabold text-[11px] uppercase text-[var(--ink-secondary)]">
              Championship Final
            </div>
            <div className="rounded-xl bg-[var(--surface-card)] p-2.5 space-y-2">
              <div className="flex gap-1.5">
                {bracket.semifinalWinners.filter(Boolean).map((tm) => (
                  <button
                    key={tm}
                    type="button"
                    onClick={() =>
                      saveAll(trees, { ...bracket, nationalOrSuperBowlChamp: tm })
                    }
                    className={`flex-1 px-2 py-1.5 rounded-lg text-[11px] font-extrabold ${
                      bracket.nationalOrSuperBowlChamp === tm
                        ? 'bg-gold-500 text-forest-950'
                        : 'bg-[var(--surface-muted)]'
                    }`}
                  >
                    {tm}
                  </button>
                ))}
              </div>
              <div className="text-center font-extrabold text-forest-800 dark:text-gold-300 pt-1">
                🏆 Champion: {bracket.nationalOrSuperBowlChamp}
              </div>
            </div>
          </div>
        </div>
      </div>
    </CollapsibleV80Card>
  )
}

// ============================================================================
// 5. 🚗 ANDROID AUTO MIRROR 2.0 WEB PREVIEW & SMART DECK MODE CONTROLLER
//    (End-of-Week Commute Recap · Voice-Tagged Errand Triage · Workday vs Off-Day)
// ============================================================================

export function AndroidAutoMirrorV2WebCard({
  shifts,
  timeEntries,
  vehicles,
  settings,
  onSaveSettings,
}: {
  clinics: Clinic[]
  shifts: Shift[]
  timeEntries: TimeEntry[]
  vehicles: Vehicle[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const modeOverride = settings[V80_AUTO_DECK_MODE_OVERRIDE_KEY] || 'AUTO_SMART'
  const today = todayIso()
  const isWorkdayToday = shifts.some((s) => s.date === today)
  const effectiveMode =
    modeOverride === 'WORKDAY'
      ? 'WORKDAY'
      : modeOverride === 'OFF_DAY_FAMILY'
        ? 'OFF_DAY_FAMILY'
        : isWorkdayToday
          ? 'WORKDAY'
          : 'OFF_DAY_FAMILY'

  // Compute current Mon–Sun week commute recap
  const recap = useMemo(() => {
    const d = new Date()
    const day = d.getDay()
    const diffToMon = (day + 6) % 7
    const mon = new Date(d)
    mon.setDate(d.getDate() - diffToMon)
    const monIso = mon.toISOString().slice(0, 10)
    const sun = new Date(mon)
    sun.setDate(mon.getDate() + 6)
    const sunIso = sun.toISOString().slice(0, 10)

    const rate = Number(settings.reimbRatePerMile || 0.76)
    const deduct = Number(settings.reimbDeductionMiles || 6.9)
    const wkShifts = shifts.filter((s) => s.date >= monIso && s.date <= sunIso)
    const carMi = wkShifts.reduce((sum, s) => sum + Number(s.round_trip_miles || 0), 0)
    const reimbUsd = wkShifts.reduce((sum, s) => {
      if (HOME_RULE_ZERO_CLINIC_IDS.has(s.clinic_id)) return sum
      return sum + Math.max(0, Number(s.round_trip_miles || 0) - deduct) * rate
    }, 0)
    const wkHrs =
      timeEntries
        .filter((e) => e.date >= monIso && e.date <= sunIso)
        .reduce((sum, e) => sum + netWorkedSeconds(e, Date.now()), 0) / 3600

    return {
      shiftsCount: wkShifts.length,
      carMiles: carMi,
      reimbUsd,
      workedHours: wkHrs,
    }
  }, [shifts, timeEntries, settings.reimbRatePerMile, settings.reimbDeductionMiles])

  const kia2023 = vehicles.find((v) => v.id === 'kia-2023')

  return (
    <CollapsibleV80Card
      title="Android Auto Mirror 2.0 (2023 Kia Soul 10.25&quot; Smart Deck)"
      subtitle="Smart Workday vs. Off-Day Family Car Deck Mode, Hands-Free End-of-Week Commute Recap & Voice-Tagged Family Errand Triage"
      badge={effectiveMode === 'WORKDAY' ? '🏥 Workday Car Deck' : '🏕️ Off-Day Family Deck'}
      icon={<Car className="w-5 h-5" />}
      defaultOpen
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-extrabold">Car Deck Mode:</span>
        {(
          [
            ['AUTO_SMART', '✨ Auto Smart (Workday vs Off-Day)'],
            ['WORKDAY', '🏥 Force Workday Clinic Deck'],
            ['OFF_DAY_FAMILY', '🏕️ Force Off-Day Family & Scouting Deck'],
          ] as const
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => onSaveSettings({ [V80_AUTO_DECK_MODE_OVERRIDE_KEY]: k })}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold ${
              modeOverride === k
                ? 'bg-forest-800 text-gold-300'
                : 'bg-[var(--surface-muted)]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-1">
          <div className="font-extrabold text-forest-800 dark:text-gold-300">
            🔊 End-of-Week Commute Recap (Spoken in Kia)
          </div>
          <div>
            <strong>{recap.shiftsCount}</strong> shifts ·{' '}
            <strong>{recap.workedHours.toFixed(1)}h</strong> logged ·{' '}
            <strong>{recap.carMiles.toFixed(1)} mi</strong> on{' '}
            {kia2023 ? `${kia2023.odometer.toLocaleString()}-mi` : ''} 2023 Kia Soul
          </div>
          <div className="text-emerald-600 font-extrabold">
            Tax-Free Mileage Earned This Week: +${recap.reimbUsd.toFixed(2)}
          </div>
        </div>

        <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-1">
          <div className="font-extrabold text-forest-800 dark:text-gold-300">
            🎙️ Steering-Wheel Voice Errand Triage
          </div>
          <p className="text-[var(--ink-secondary)]">
            Say <em>&ldquo;Alyssa pick up prescriptions&rdquo;</em>,{' '}
            <em>&ldquo;Aubree band reeds&rdquo;</em>, <em>&ldquo;Chase baseball socks&rdquo;</em>,
            or <em>&ldquo;Mom Donna pharmacy&rdquo;</em> — auto-routes directly into that Family Hub lane!
          </p>
        </div>

        <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-1">
          <div className="font-extrabold text-forest-800 dark:text-gold-300">
            🔀 Smart Workday vs. Off-Day Layout
          </div>
          <p className="text-[var(--ink-secondary)]">
            {effectiveMode === 'WORKDAY'
              ? 'Today leads with Clinic Leave-By, Weather Buffer, Time Clock & Heading Home 19508.'
              : 'Off-clinic day detected — car screen leads with Weekend Gameplan, Kids Carpool Fields, Mom Donna Errands & Hawk Mountain #528!'}
          </p>
        </div>
      </div>
    </CollapsibleV80Card>
  )
}
