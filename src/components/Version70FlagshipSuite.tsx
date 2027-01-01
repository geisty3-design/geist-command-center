import { useMemo, useState } from 'react'
import {
  ArchiveRestore,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Edit3,
  Home,
  LayoutGrid,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Upload,
} from 'lucide-react'
import type { BootstrapData, Clinic, Shift, TimeEntry, Vehicle } from '../types'
import { offlineStore } from '../offlineStore'
import {
  formatHhMmSs,
  formatTime12h,
  isClinicReimbursable,
  isTimeEntryActive,
  isTimeEntryOnBreak,
  netWorkedSeconds,
  todayIso,
} from '../utils/date'

// ============================================================================
// GEIST COMMAND CENTER — SEASON 2 · WAVE 5 (v7.0.0 · MAJOR UPGRADE #1) WEB SUITE
// ============================================================================

export const COCAPTAIN_LIVE_ARRIVAL_KEY = 'v70CoCaptainLiveArrivalJson'
export const SHARED_WEEKEND_GAMEPLAN_KEY = 'v70SharedWeekendGameplanJson'
export const SUNDAY_WEEK_AUTO_ARM_KEY = 'v70SundayWeekAutoArmJson'
export const BACKUP_CHECKPOINTS_META_KEY = 'v70BackupCheckpointsMetaJson'
export const PLAYSTATION_CAREER_STUDIO_KEY = 'v70PlayStationCareerStudioJson'

function CollapsibleV70Card({
  title,
  subtitle,
  badge,
  icon,
  defaultOpen = false,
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
    <section className="surface-card rounded-3xl p-5 sm:p-6 space-y-4">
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
              <h3 className="text-base sm:text-lg font-extrabold text-[var(--ink-primary)]">
                {title}
              </h3>
              {badge && (
                <span className="px-2.5 py-0.5 rounded-full bg-gold-500/20 text-forest-900 dark:text-gold-300 text-[11px] font-extrabold">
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
      {open && <div className="space-y-4 pt-2 border-t border-[var(--border-subtle)]">{children}</div>}
    </section>
  )
}

// ============================================================================
// 1. FAMILY CO-CAPTAIN LIVE ARRIVAL BAR & SHARED WEEKEND GAMEPLAN CARD
//    (Prominently mounted on Alyssa's iPhone 15 Plus & Chad's Family Hub)
// ============================================================================

export interface CoCaptainLiveArrivalWeb {
  statusCode: 'AT_CLINIC' | 'HEADING_HOME_19508' | 'CORRIDOR_STOP' | 'HOME_AT_19508' | string
  statusHeadline: string
  originOfficeName: string
  departedTime12h: string
  etaTo19508Time12h: string
  driveMinutes: number
  corridorStopNote: string
  updatedDateIso: string
  smsReadyBody: string
}

export interface SharedWeekendSlotWeb {
  slotId: string
  slotLabel: string
  planTitle: string
  driverOrLead: string
  categoryTag: string
  readyChecked: boolean
}

const DEFAULT_WEEKEND_SLOTS: SharedWeekendSlotWeb[] = [
  {
    slotId: 'sat-am',
    slotLabel: 'Sat Morning',
    planTitle: 'Youth Sideline / Band / Campout Departure & Coffee',
    driverOrLead: 'Chad & Alyssa',
    categoryTag: 'Sports & Band',
    readyChecked: false,
  },
  {
    slotId: 'sat-pm',
    slotLabel: 'Sat Afternoon',
    planTitle: 'Aubree Softball / Chase Baseball-BICYFL & Grocery Run',
    driverOrLead: 'Whole Family',
    categoryTag: 'Sports & Band',
    readyChecked: false,
  },
  {
    slotId: 'sat-eve',
    slotLabel: 'Sat Evening',
    planTitle: 'Family Dinner + PS5 Couch H2H / Philly Game Night',
    driverOrLead: 'Whole Family',
    categoryTag: 'PS5 & Recharge',
    readyChecked: false,
  },
  {
    slotId: 'sun-am',
    slotLabel: 'Sun Morning',
    planTitle: 'Slow Breakfast, 19508 Reset & Check In on Mom (Donna)',
    driverOrLead: 'Chad (2023 Kia)',
    categoryTag: 'Mom Donna & Home',
    readyChecked: false,
  },
  {
    slotId: 'sun-pm',
    slotLabel: 'Sun Afternoon',
    planTitle: 'Aubree & Chase Scoutbook / BOR Prep + Meal & Scrubs Prep',
    driverOrLead: 'Chad & Alyssa',
    categoryTag: 'Scouting #528',
    readyChecked: false,
  },
  {
    slotId: 'sun-eve',
    slotLabel: 'Sun Evening',
    planTitle: 'Flip 1-Switch Week Auto-Arm & Early Monday Clinic Wind-Down',
    driverOrLead: 'Chad & Alyssa',
    categoryTag: 'Mom Donna & Home',
    readyChecked: false,
  },
]

export function buildHeadingHomeDispatchWeb(
  today: string,
  clinic: Clinic | undefined,
  corridorStopNote: string
): CoCaptainLiveArrivalWeb {
  const officeName = clinic?.name || 'Clinic'
  const baseDrive = Math.max(5, clinic?.est_drive_minutes || 25)
  const extraMin = corridorStopNote.trim() ? 12 : 0
  const totalMin = baseDrive + extraMin
  const now = new Date()
  const eta = new Date(now.getTime() + totalMin * 60_000)
  const dep12 = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  const eta12 = eta.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  const hasStop = Boolean(corridorStopNote.trim())
  const statusCode = hasStop ? 'CORRIDOR_STOP' : 'HEADING_HOME_19508'
  const statusHeadline = hasStop
    ? `🚗 Heading 19508 via Stop · ETA ~${eta12}`
    : `🚗 Heading Home from ${officeName} · ETA ~${eta12}`
  const stopClause = hasStop ? ` Quick stop on corridor: ${corridorStopNote.trim()}.` : ''
  const smsReadyBody = `Hey Alyssa! Just wrapped up at Dermatology Partners ${officeName} (${dep12}) — heading home to 19508 now!${stopClause} ETA ~${eta12} (~${totalMin}m).`
  return {
    statusCode,
    statusHeadline,
    originOfficeName: officeName,
    departedTime12h: dep12,
    etaTo19508Time12h: eta12,
    driveMinutes: totalMin,
    corridorStopNote: corridorStopNote.trim(),
    updatedDateIso: today,
    smsReadyBody,
  }
}

export function CoCaptainLiveArrivalAndWeekendWebCard({
  clinics,
  shifts,
  timeEntries,
  settings,
  isVaultOwner,
  onSaveSettings,
}: {
  clinics: Clinic[]
  shifts: Shift[]
  timeEntries: TimeEntry[]
  settings: Record<string, string>
  isVaultOwner: boolean
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const today = todayIso()
  const arrival = useMemo<CoCaptainLiveArrivalWeb>(() => {
    try {
      const p = JSON.parse(settings[COCAPTAIN_LIVE_ARRIVAL_KEY] || 'null')
      if (p && p.statusHeadline) return p
    } catch {
      // ignore
    }
    return {
      statusCode: 'HOME_AT_19508',
      statusHeadline: '🏠 Home in Birdsboro (19508)',
      originOfficeName: 'Birdsboro',
      departedTime12h: '',
      etaTo19508Time12h: '',
      driveMinutes: 0,
      corridorStopNote: '',
      updatedDateIso: '',
      smsReadyBody: '',
    }
  }, [settings[COCAPTAIN_LIVE_ARRIVAL_KEY]])

  const slots = useMemo<SharedWeekendSlotWeb[]>(() => {
    try {
      const p = JSON.parse(settings[SHARED_WEEKEND_GAMEPLAN_KEY] || 'null')
      const arr = Array.isArray(p?.slots) ? p.slots : Array.isArray(p) ? p : null
      if (arr && arr.length > 0) return arr
    } catch {
      // ignore
    }
    return DEFAULT_WEEKEND_SLOTS
  }, [settings[SHARED_WEEKEND_GAMEPLAN_KEY]])

  const activeClinicId =
    timeEntries.find((e) => isTimeEntryActive(e))?.clinic_id ||
    shifts.find((s) => s.date === today)?.clinic_id ||
    'exeter'

  const [selectedClinicId, setSelectedClinicId] = useState(activeClinicId)
  const [stopNoteDraft, setStopNoteDraft] = useState(arrival.corridorStopNote || '')
  const [editingSlotId, setEditingSlotId] = useState<string | null>(null)
  const [slotPlanDraft, setSlotPlanDraft] = useState('')
  const [slotDriverDraft, setSlotDriverDraft] = useState('Chad & Alyssa')
  const [showWeekendGrid, setShowWeekendGrid] = useState(false)

  const saveArrival = async (next: CoCaptainLiveArrivalWeb) => {
    await onSaveSettings({ [COCAPTAIN_LIVE_ARRIVAL_KEY]: JSON.stringify(next) })
  }

  const saveSlots = async (next: SharedWeekendSlotWeb[]) => {
    await onSaveSettings({ [SHARED_WEEKEND_GAMEPLAN_KEY]: JSON.stringify({ slots: next }) })
  }

  const enRoute =
    arrival.statusCode === 'HEADING_HOME_19508' || arrival.statusCode === 'CORRIDOR_STOP'

  return (
    <section className="surface-card rounded-3xl p-5 sm:p-6 space-y-4 border border-gold-500/25">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-gold-600 dark:text-gold-400">
          v7.0 CO-CAPTAIN LIVE ARRIVAL BAR · 2-WAY IPHONE 15 PLUS &amp; PIXEL SYNC
        </span>
        {arrival.etaTo19508Time12h && (
          <span className="px-3 py-1 rounded-full bg-gold-500 text-forest-950 text-xs font-extrabold">
            ETA ~{arrival.etaTo19508Time12h}
          </span>
        )}
      </div>

      <div
        className={`rounded-2xl p-4 space-y-1.5 ${
          enRoute
            ? 'bg-gradient-to-r from-forest-900 to-emerald-900 text-white'
            : 'bg-[var(--surface-muted)]'
        }`}
      >
        <div className="text-base sm:text-lg font-extrabold">{arrival.statusHeadline}</div>
        {arrival.corridorStopNote && (
          <div className={`text-xs font-bold ${enRoute ? 'text-gold-300' : 'text-forest-700'}`}>
            Corridor Stop: {arrival.corridorStopNote}
          </div>
        )}
        {arrival.updatedDateIso && (
          <div className={`text-[11px] ${enRoute ? 'text-emerald-100/85' : 'text-[var(--ink-secondary)]'}`}>
            Updated {arrival.updatedDateIso}
            {arrival.departedTime12h ? ` · Left ${arrival.originOfficeName} at ${arrival.departedTime12h}` : ''}
          </div>
        )}
      </div>

      {isVaultOwner && (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <select
            value={selectedClinicId}
            onChange={(e) => setSelectedClinicId(e.target.value)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
          >
            {clinics.map((c) => (
              <option key={c.id} value={c.id}>
                From: {c.name} (~{c.est_drive_minutes}m)
              </option>
            ))}
          </select>
          <input
            type="text"
            value={stopNoteDraft}
            onChange={(e) => setStopNoteDraft(e.target.value)}
            placeholder="Optional stop (Mom Donna RX / Grocery)"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
          />
          <button
            type="button"
            onClick={() => {
              const clinic = clinics.find((c) => c.id === selectedClinicId)
              saveArrival(buildHeadingHomeDispatchWeb(today, clinic, stopNoteDraft))
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-extrabold"
          >
            <Car className="w-3.5 h-3.5" />
            Heading Home 19508
          </button>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() =>
                saveArrival({
                  statusCode: 'HOME_AT_19508',
                  statusHeadline: '🏠 Home Safe in Birdsboro (19508)',
                  originOfficeName: 'Birdsboro',
                  departedTime12h: '',
                  etaTo19508Time12h: '',
                  driveMinutes: 0,
                  corridorStopNote: '',
                  updatedDateIso: today,
                  smsReadyBody: '',
                })
              }
              className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-xs font-bold"
            >
              <Home className="w-3.5 h-3.5" />
              Home
            </button>
            {arrival.smsReadyBody && (
              <a
                href={`sms:?&body=${encodeURIComponent(arrival.smsReadyBody)}`}
                className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl bg-gold-500 text-forest-950 text-xs font-extrabold"
              >
                <Send className="w-3.5 h-3.5" />
                SMS
              </a>
            )}
          </div>
        </div>
      )}

      <div className="pt-2 border-t border-[var(--border-subtle)]">
        <button
          type="button"
          onClick={() => setShowWeekendGrid((v) => !v)}
          className="w-full flex items-center justify-between text-left py-1"
        >
          <span className="text-xs sm:text-sm font-extrabold">
            📅 Shared Sat &amp; Sun Weekend Gameplan ({slots.filter((s) => s.readyChecked).length}/
            {slots.length} Ready)
          </span>
          <span className="text-xs font-bold text-forest-700 dark:text-gold-300">
            {showWeekendGrid ? 'Hide ▲' : 'Open Weekend Grid ▼'}
          </span>
        </button>

        {showWeekendGrid && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
            {slots.map((slot) => (
              <div key={slot.slotId} className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={slot.readyChecked}
                      onChange={(e) =>
                        saveSlots(
                          slots.map((x) =>
                            x.slotId === slot.slotId ? { ...x, readyChecked: e.target.checked } : x
                          )
                        )
                      }
                      className="mt-0.5"
                    />
                    <div>
                      <div className="text-[11px] font-extrabold text-gold-600 dark:text-gold-400">
                        {slot.slotLabel} · {slot.driverOrLead}
                      </div>
                      <div className="text-xs font-bold">{slot.planTitle}</div>
                    </div>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      if (editingSlotId === slot.slotId) {
                        setEditingSlotId(null)
                      } else {
                        setEditingSlotId(slot.slotId)
                        setSlotPlanDraft(slot.planTitle)
                        setSlotDriverDraft(slot.driverOrLead)
                      }
                    }}
                    className="p-1 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {editingSlotId === slot.slotId && (
                  <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                    <input
                      type="text"
                      value={slotPlanDraft}
                      onChange={(e) => setSlotPlanDraft(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
                    />
                    <div className="flex items-center gap-2">
                      <select
                        value={slotDriverDraft}
                        onChange={(e) => setSlotDriverDraft(e.target.value)}
                        className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
                      >
                        <option value="Chad & Alyssa">Chad &amp; Alyssa</option>
                        <option value="Chad (2023 Kia)">Chad (2023 Kia)</option>
                        <option value="Alyssa (2016 Kia)">Alyssa (2016 Kia)</option>
                        <option value="Whole Family">Whole Family</option>
                      </select>
                      <button
                        type="button"
                        onClick={async () => {
                          await saveSlots(
                            slots.map((x) =>
                              x.slotId === slot.slotId
                                ? {
                                    ...x,
                                    planTitle: slotPlanDraft.trim(),
                                    driverOrLead: slotDriverDraft,
                                  }
                                : x
                            )
                          )
                          setEditingSlotId(null)
                        }}
                        className="px-3 py-1.5 rounded-lg bg-forest-800 text-white text-xs font-bold"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

// ============================================================================
// 2. AUTOPILOT — SUNDAY NIGHT 1-SWITCH WEEK AUTO-ARM CARD
// ============================================================================

export function SundayOneSwitchWeekAutoArmWebCard({
  data,
  onSaveSettings,
}: {
  data: BootstrapData
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const today = todayIso()
  const summary = useMemo(() => {
    const [y, m, d] = today.split('-').map(Number)
    const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1))
    const dow = dt.getUTCDay() // 0 Sun..6 Sat
    const offsetToMonday = dow === 0 ? 1 : dow >= 5 ? 8 - dow : 1 - dow
    const monday = new Date(dt.getTime() + offsetToMonday * 86_400_000)
    const mondayIso = monday.toISOString().slice(0, 10)
    const sundayIso = new Date(monday.getTime() + 6 * 86_400_000).toISOString().slice(0, 10)

    let isArmed = false
    try {
      const p = JSON.parse(data.settings[SUNDAY_WEEK_AUTO_ARM_KEY] || 'null')
      isArmed = p?.armedMondayIso === mondayIso && Boolean(p?.isArmed)
    } catch {
      // ignore
    }

    const rate = Number(data.settings.mileageRate || '0.76') || 0.76
    const deduct = Number(data.settings.mileageDeduction || '6.9') || 6.9
    const clinicMap = new Map(data.clinics.map((c) => [c.id, c]))

    let shiftCnt = 0
    let totalCarMi = 0
    let totalReimbUsd = 0
    let purviewScoutCnt = 0

    const dayRows: Array<{
      dateIso: string
      dayLabel: string
      workLine: string
      bedtimeLabel: string
      scoutingNote: string
    }> = []

    for (let i = 0; i < 7; i++) {
      const cur = new Date(monday.getTime() + i * 86_400_000)
      const iso = cur.toISOString().slice(0, 10)
      const dayLabel = cur.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      })
      const sh = data.shifts.find((s) => s.date === iso)
      const clinic = sh ? clinicMap.get(sh.clinic_id) : undefined

      // Compute prior night best bedtime from shift start & clinic drive time
      let bedtimeLabel = '10:30 PM'
      if (sh) {
        const [shH, shM] = (sh.start_time || '08:00').split(':').map(Number)
        const startMin = (shH || 8) * 60 + (shM || 0)
        const drive = clinic?.est_drive_minutes || 25
        const wakeMin = startMin - drive - (sh.buffer_minutes || 15) - 45
        let bedMin = wakeMin - 465 // 7.5h sleep + 15m fall-asleep
        while (bedMin < 0) bedMin += 1440
        const bH = Math.floor(bedMin / 60) % 24
        const bM = bedMin % 60
        bedtimeLabel = formatTime12h(
          `${String(bH).padStart(2, '0')}:${String(bM).padStart(2, '0')}`
        )
      }

      const dayMbs = data.mbSessions.filter((ms) => ms.date === iso)
      const dayCouncil = data.councilEvents.filter((ev) => {
        if (ev.date !== iso) return false
        const blob = `${ev.title} ${ev.district} ${ev.location} ${ev.notes}`.toLowerCase()
        return blob.includes('hawk mountain') || blob.includes('frontier')
      })
      purviewScoutCnt += dayMbs.length + dayCouncil.length
      const scoutingNote = [
        ...dayMbs.map((x) => `MBC: ${x.scout_name}`),
        ...dayCouncil.map((x) => `${x.district}: ${x.title}`),
      ].join(' · ')

      if (sh) {
        shiftCnt++
        totalCarMi += sh.round_trip_miles
        if (isClinicReimbursable(sh.clinic_id)) {
          totalReimbUsd += Math.max(0, sh.round_trip_miles - deduct) * rate
        }
        dayRows.push({
          dateIso: iso,
          dayLabel,
          workLine: `Work @ ${clinic?.name || sh.clinic_id} (Leave ${formatTime12h(sh.leave_by)})`,
          bedtimeLabel,
          scoutingNote,
        })
      } else {
        dayRows.push({
          dateIso: iso,
          dayLabel,
          workLine: 'Off-Day Family & Kia Mode',
          bedtimeLabel,
          scoutingNote,
        })
      }
    }

    return {
      mondayIso,
      sundayIso,
      isArmed,
      shiftCnt,
      totalCarMi: Math.round(totalCarMi * 10) / 10,
      totalReimbUsd: Math.round(totalReimbUsd * 100) / 100,
      purviewScoutCnt,
      dayRows,
    }
  }, [today, data])

  return (
    <CollapsibleV70Card
      title="Sunday 1-Switch Week Auto-Arm (v7.0 Autopilot)"
      subtitle={`Week of ${summary.mondayIso} · ${summary.shiftCnt} shifts · $${summary.totalReimbUsd.toFixed(2)} tax-free reimb · Nightly office bedtimes`}
      badge={summary.isArmed ? 'ARMED ✓' : 'Arm Week'}
      icon={<Sparkles className="w-5 h-5" />}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-[var(--ink-secondary)]">
          <strong className="text-[var(--ink-primary)]">
            {summary.mondayIso} → {summary.sundayIso}
          </strong>{' '}
          · {summary.totalCarMi} car mi · {summary.purviewScoutCnt} Hawk Mtn / Frontier items
        </div>
        <button
          type="button"
          onClick={() =>
            onSaveSettings({
              [SUNDAY_WEEK_AUTO_ARM_KEY]: JSON.stringify({
                armedMondayIso: summary.mondayIso,
                isArmed: !summary.isArmed,
                armedTimestampLabel: new Date().toLocaleTimeString('en-US', {
                  hour: 'numeric',
                  minute: '2-digit',
                }),
              }),
            })
          }
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold ${
            summary.isArmed
              ? 'bg-emerald-700 text-white'
              : 'bg-forest-800 hover:bg-forest-700 text-white'
          }`}
        >
          <Check className="w-3.5 h-3.5" />
          {summary.isArmed ? 'Week Armed ✓' : 'Arm Full Week Now'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {summary.dayRows.map((r) => (
          <div key={r.dateIso} className="rounded-2xl bg-[var(--surface-muted)] p-3 space-y-1 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-extrabold">{r.dayLabel}</span>
              <span className="text-[11px] font-bold text-forest-700 dark:text-gold-300">
                Prior Bed: {r.bedtimeLabel}
              </span>
            </div>
            <div>{r.workLine}</div>
            {r.scoutingNote && (
              <div className="text-[11px] font-bold text-gold-600 dark:text-gold-400">
                ⚜️ {r.scoutingNote}
              </div>
            )}
          </div>
        ))}
      </div>
    </CollapsibleV70Card>
  )
}

// ============================================================================
// 3. DATA SAFETY — VERSIONED .GEISTBACKUP DIFF & SELECTIVE RESTORE STUDIO
// ============================================================================

type BackupSectionWebId =
  | 'WORK'
  | 'SCOUTING'
  | 'FAMILY'
  | 'DRIVING'
  | 'PLAYSTATION'
  | 'JOURNAL_PHILLY'

function classifySettingKeyWeb(key: string): BackupSectionWebId {
  const k = key.toLowerCase()
  if (
    k.includes('playstation') ||
    k.includes('cfb') ||
    k.includes('madden') ||
    k.includes('dynasty') ||
    k === 'v59downtimetrophywatchjson'
  ) {
    return 'PLAYSTATION'
  }
  if (
    k.includes('scout') ||
    k.includes('eagle') ||
    k.includes('kittatinny') ||
    k.includes('bor') ||
    k.includes('hmsr') ||
    k.includes('frontier') ||
    k.includes('mbc') ||
    k.includes('aubreeadvancement') ||
    k.includes('chaseadvancement') ||
    k.includes('campout')
  ) {
    return 'SCOUTING'
  }
  if (
    k.includes('kia') ||
    k.includes('vehicle') ||
    k.includes('parked') ||
    k.includes('turnpike') ||
    k.includes('fuel') ||
    k.includes('androidauto') ||
    k.includes('corridorbuffer')
  ) {
    return 'DRIVING'
  }
  if (
    k.includes('family') ||
    k.includes('alyssa') ||
    k.includes('donna') ||
    k.includes('danny') ||
    k.includes('household') ||
    k.includes('dinner') ||
    k.includes('grocery') ||
    k.includes('bicyfl') ||
    k.includes('school') ||
    k.includes('carpool') ||
    k.includes('cocaptain') ||
    k.includes('weekendgameplan') ||
    k.includes('giftvault')
  ) {
    return 'FAMILY'
  }
  if (k.includes('journal') || k.includes('philly') || k.includes('bedtime')) {
    return 'JOURNAL_PHILLY'
  }
  return 'WORK'
}

export function VersionedBackupDiffRestoreWebCard({
  data,
  onSaveSettings,
  onReplacedBootstrapData,
}: {
  data: BootstrapData
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
  onReplacedBootstrapData: (next: BootstrapData) => void
}) {
  const today = todayIso()
  const [checkpointLabel, setCheckpointLabel] = useState('v7.0 Milestone Snapshot')
  const [loadedBackupObj, setLoadedBackupObj] = useState<Partial<BootstrapData> | null>(null)
  const [selectedSections, setSelectedSections] = useState<BackupSectionWebId[]>([
    'WORK',
    'SCOUTING',
    'FAMILY',
    'DRIVING',
    'PLAYSTATION',
    'JOURNAL_PHILLY',
  ])
  const [statusMsg, setStatusMsg] = useState('')

  const checkpoints = useMemo(() => {
    try {
      const p = JSON.parse(data.settings[BACKUP_CHECKPOINTS_META_KEY] || 'null')
      if (Array.isArray(p?.checkpoints)) return p.checkpoints
    } catch {
      // ignore
    }
    return [] as Array<{ id: string; label: string; createdDateIso: string }>
  }, [data.settings[BACKUP_CHECKPOINTS_META_KEY]])

  const downloadSnapshot = async () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `GeistCommand_${today}_v7.0.0.geistbackup.json`
    a.click()
    URL.revokeObjectURL(url)
    const nextMeta = [
      {
        id: `cp-${Date.now()}`,
        label: checkpointLabel.trim() || 'Snapshot',
        createdDateIso: today,
        versionTag: 'v7.0.0',
        totalRecordsCount: data.shifts.length + data.familyItems.length + data.timeEntries.length,
      },
      ...checkpoints,
    ].slice(0, 8)
    await onSaveSettings({
      [BACKUP_CHECKPOINTS_META_KEY]: JSON.stringify({ checkpoints: nextMeta }),
    })
    setStatusMsg('Downloaded versioned .geistbackup.json snapshot!')
  }

  const diffRows = useMemo(() => {
    if (!loadedBackupObj) return []
    const bSetKeys = Object.keys(loadedBackupObj.settings || {})
    const lSetKeys = Object.keys(data.settings || {})

    const countSec = (
      id: BackupSectionWebId,
      title: string,
      bCount: number,
      lCount: number,
      detail: string
    ) => ({
      id,
      title,
      bCount,
      lCount,
      delta: bCount - lCount,
      detail,
    })

    return [
      countSec(
        'WORK',
        'Work, Time Clock & 51-Clinic Playbooks',
        (loadedBackupObj.shifts?.length || 0) +
          (loadedBackupObj.timeEntries?.length || 0) +
          (loadedBackupObj.clinicPlaybooks?.length || 0) +
          (loadedBackupObj.credentials?.length || 0),
        data.shifts.length +
          (data.timeEntries?.length || 0) +
          (data.clinicPlaybooks?.length || 0) +
          (data.credentials?.length || 0),
        `${loadedBackupObj.shifts?.length || 0} shifts · ${loadedBackupObj.timeEntries?.length || 0} punches`
      ),
      countSec(
        'SCOUTING',
        'Scouting #528, Youth Eagle & Kittatinny Lodge #5',
        (loadedBackupObj.mbSessions?.length || 0) +
          (loadedBackupObj.scoutProgress?.length || 0) +
          (loadedBackupObj.councilEvents?.length || 0) +
          bSetKeys.filter((k) => classifySettingKeyWeb(k) === 'SCOUTING').length,
        data.mbSessions.length +
          data.scoutProgress.length +
          data.councilEvents.length +
          lSetKeys.filter((k) => classifySettingKeyWeb(k) === 'SCOUTING').length,
        `${loadedBackupObj.scoutProgress?.length || 0} blue cards · ${loadedBackupObj.councilEvents?.length || 0} council`
      ),
      countSec(
        'FAMILY',
        'Family Hub, Alyssa Co-Captain & Mom Donna',
        (loadedBackupObj.familyItems?.length || 0) +
          bSetKeys.filter((k) => classifySettingKeyWeb(k) === 'FAMILY').length,
        data.familyItems.length +
          lSetKeys.filter((k) => classifySettingKeyWeb(k) === 'FAMILY').length,
        `${loadedBackupObj.familyItems?.length || 0} family items & shared vaults`
      ),
      countSec(
        'DRIVING',
        'Driving, Dual-Kia Odometers & Android Auto',
        (loadedBackupObj.vehicles?.length || 0) +
          (loadedBackupObj.serviceLogs?.length || 0) +
          bSetKeys.filter((k) => classifySettingKeyWeb(k) === 'DRIVING').length,
        data.vehicles.length +
          data.serviceLogs.length +
          lSetKeys.filter((k) => classifySettingKeyWeb(k) === 'DRIVING').length,
        `${loadedBackupObj.vehicles?.length || 0} Kia Souls · ${loadedBackupObj.serviceLogs?.length || 0} service logs`
      ),
      countSec(
        'PLAYSTATION',
        'PlayStation 16-Game Hub, Career & CFB/Madden 27',
        (loadedBackupObj.downtimeGames?.length || 0) +
          bSetKeys.filter((k) => classifySettingKeyWeb(k) === 'PLAYSTATION').length,
        data.downtimeGames.length +
          lSetKeys.filter((k) => classifySettingKeyWeb(k) === 'PLAYSTATION').length,
        `${loadedBackupObj.downtimeGames?.length || 0} dynasties + PS5 shelf & careers`
      ),
      countSec(
        'JOURNAL_PHILLY',
        'Anchor Journal & Philly Sports Hub',
        (loadedBackupObj.journalEntries?.length || 0) + (loadedBackupObj.phillyTeams?.length || 0),
        data.journalEntries.length + data.phillyTeams.length,
        `${loadedBackupObj.journalEntries?.length || 0} reflections · ${loadedBackupObj.phillyTeams?.length || 0} Philly teams`
      ),
    ]
  }, [loadedBackupObj, data])

  const executeSelectiveRestore = () => {
    if (!loadedBackupObj || selectedSections.length === 0) return
    const secSet = new Set(selectedSections)
    const filteredSettings: Record<string, string> = {}
    for (const [k, v] of Object.entries(loadedBackupObj.settings || {})) {
      if (secSet.has(classifySettingKeyWeb(k))) {
        filteredSettings[k] = String(v)
      }
    }
    const payload: Partial<BootstrapData> = {
      settings: filteredSettings,
      shifts: secSet.has('WORK') ? loadedBackupObj.shifts : undefined,
      timeEntries: secSet.has('WORK') ? loadedBackupObj.timeEntries : undefined,
      clinicPlaybooks: secSet.has('WORK') ? loadedBackupObj.clinicPlaybooks : undefined,
      credentials: secSet.has('WORK') ? loadedBackupObj.credentials : undefined,
      mbSessions: secSet.has('SCOUTING') ? loadedBackupObj.mbSessions : undefined,
      scoutProgress: secSet.has('SCOUTING') ? loadedBackupObj.scoutProgress : undefined,
      councilEvents: secSet.has('SCOUTING') ? loadedBackupObj.councilEvents : undefined,
      commissionerLogs: secSet.has('SCOUTING') ? loadedBackupObj.commissionerLogs : undefined,
      familyItems: secSet.has('FAMILY') ? loadedBackupObj.familyItems : undefined,
      vehicles: secSet.has('DRIVING') ? loadedBackupObj.vehicles : undefined,
      serviceLogs: secSet.has('DRIVING') ? loadedBackupObj.serviceLogs : undefined,
      downtimeGames: secSet.has('PLAYSTATION') ? loadedBackupObj.downtimeGames : undefined,
      journalEntries: secSet.has('JOURNAL_PHILLY') ? loadedBackupObj.journalEntries : undefined,
      phillyTeams: secSet.has('JOURNAL_PHILLY') ? loadedBackupObj.phillyTeams : undefined,
    }
    const merged = offlineStore.mergeUniversalSync(payload)
    onReplacedBootstrapData(merged)
    setStatusMsg(`Selectively restored ${selectedSections.length} chosen section(s)!`)
  }

  return (
    <CollapsibleV70Card
      title="Versioned .geistbackup Diff & Selective Restore Studio"
      subtitle="Save milestone snapshots, preview side-by-side 6-section diffs & restore ONLY selected modules"
      badge={`${checkpoints.length} saved`}
      icon={<ArchiveRestore className="w-5 h-5" />}
    >
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={checkpointLabel}
          onChange={(e) => setCheckpointLabel(e.target.value)}
          placeholder="Snapshot label..."
          className="flex-1 min-w-[180px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
        />
        <button
          type="button"
          onClick={downloadSnapshot}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
        >
          <Download className="w-3.5 h-3.5" />
          Save .geistbackup
        </button>
        <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-xs font-extrabold cursor-pointer">
          <Upload className="w-3.5 h-3.5" />
          Load Backup for Diff
          <input
            type="file"
            accept=".json,.geistbackup"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (!file) return
              file.text().then((txt) => {
                try {
                  const parsed = JSON.parse(txt)
                  setLoadedBackupObj(parsed)
                  setStatusMsg('Loaded backup file — select sections below to restore!')
                } catch {
                  setStatusMsg('Invalid .geistbackup JSON file.')
                }
              })
            }}
          />
        </label>
      </div>

      {diffRows.length > 0 && (
        <div className="space-y-2.5 pt-2 border-t border-[var(--border-subtle)]">
          <div className="text-xs font-extrabold">
            Choose Sections to Restore ({selectedSections.length}/6 Checked):
          </div>
          {diffRows.map((row) => {
            const checked = selectedSections.includes(row.id)
            return (
              <label
                key={row.id}
                className="rounded-2xl bg-[var(--surface-muted)] p-3 flex items-center justify-between gap-2 cursor-pointer text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      setSelectedSections((prev) =>
                        e.target.checked ? [...prev, row.id] : prev.filter((x) => x !== row.id)
                      )
                    }
                  />
                  <div>
                    <div className="font-extrabold">{row.title}</div>
                    <div className="text-[11px] text-[var(--ink-secondary)]">{row.detail}</div>
                  </div>
                </div>
                <span className="font-mono font-extrabold">
                  File {row.bCount} vs Live {row.lCount} ({row.delta >= 0 ? `+${row.delta}` : row.delta})
                </span>
              </label>
            )
          })}
          <button
            type="button"
            onClick={executeSelectiveRestore}
            className="w-full py-2.5 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-extrabold"
          >
            Restore {selectedSections.length} Selected Section(s) Now
          </button>
        </div>
      )}

      {statusMsg && <div className="text-xs font-bold text-forest-700 dark:text-gold-300">{statusMsg}</div>}
    </CollapsibleV70Card>
  )
}

// ============================================================================
// 4. PLAYSTATION HUB — CAREER MODE STUDIO (CFB 27 RTG, MADDEN 27 SUPERSTAR, MLB 26 RTTS)
// ============================================================================

export interface PlayStationCareerSlotWeb {
  id: string
  gameTag: string
  modeTitle: string
  playerAndPosition: string
  teamOrOrg: string
  ovrRating: number
  trustOrCallUpPct: number
  tierOrLevelLabel: string
  seasonStatLine: string
  abilitiesAndPerksNote: string
  highlightMomentsCount: number
}

const DEFAULT_PS5_CAREERS: PlayStationCareerSlotWeb[] = [
  {
    id: 'rtg-cfb27',
    gameTag: 'CFB 27',
    modeTitle: 'Road to Glory',
    playerAndPosition: 'QB1 · Field General',
    teamOrOrg: 'Penn State Nittany Lions',
    ovrRating: 84,
    trustOrCallUpPct: 88,
    tierOrLevelLabel: 'QB1 Starter · Big Ten Heisman Watch · 3.7 GPA',
    seasonStatLine: '28 Pass TD · 6 Rush TD · 3,140 Yds',
    abilitiesAndPerksNote: 'Dot! + Field General + Platinum NIL Brand Tier',
    highlightMomentsCount: 6,
  },
  {
    id: 'superstar-madden27',
    gameTag: 'Madden 27',
    modeTitle: 'Superstar · The League',
    playerAndPosition: 'QB / Franchise Playmaker',
    teamOrOrg: 'Philadelphia Eagles',
    ovrRating: 86,
    trustOrCallUpPct: 90,
    tierOrLevelLabel: 'Coach Grade A · NFC Pro Bowl Track',
    seasonStatLine: '31 TD · 5 INT · 108.4 Rating',
    abilitiesAndPerksNote: 'Pass Lead Elite + Gunslinger X-Factor',
    highlightMomentsCount: 5,
  },
  {
    id: 'rtts-mlb26',
    gameTag: 'MLB The Show 26',
    modeTitle: 'Road to the Show (RTTS)',
    playerAndPosition: 'SS · Power / Contact Slugger',
    teamOrOrg: 'Phillies Org (Reading AA -> Lehigh AAA -> MLB Philly)',
    ovrRating: 82,
    trustOrCallUpPct: 85,
    tierOrLevelLabel: 'Citizens Bank Park Call-Up Window',
    seasonStatLine: '.318 AVG · 24 HR · 74 RBI · .962 OPS',
    abilitiesAndPerksNote: 'Diamond Bat + Clutch Perk + Pinpoint Arm',
    highlightMomentsCount: 8,
  },
]

export function PlayStationCareerStudioWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const careers = useMemo<PlayStationCareerSlotWeb[]>(() => {
    try {
      const p = JSON.parse(settings[PLAYSTATION_CAREER_STUDIO_KEY] || 'null')
      const arr = Array.isArray(p?.careers) ? p.careers : Array.isArray(p) ? p : null
      if (arr && arr.length > 0) return arr
    } catch {
      // ignore
    }
    return DEFAULT_PS5_CAREERS
  }, [settings[PLAYSTATION_CAREER_STUDIO_KEY]])

  const [editingId, setEditingId] = useState<string | null>(null)
  const [tierDraft, setTierDraft] = useState('')
  const [statDraft, setStatDraft] = useState('')
  const [perksDraft, setPerksDraft] = useState('')

  const [newGame, setNewGame] = useState('CFB 27')
  const [newPos, setNewPos] = useState('')
  const [newTeam, setNewTeam] = useState('')

  const saveCareers = async (next: PlayStationCareerSlotWeb[]) => {
    await onSaveSettings({ [PLAYSTATION_CAREER_STUDIO_KEY]: JSON.stringify({ careers: next }) })
  }

  return (
    <div className="space-y-5">
      <div className="surface-card rounded-3xl p-6 space-y-1.5">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-gold-600 dark:text-gold-400">
          v7.0 MAJOR UPGRADE · PLAYSTATION CAREER STUDIO
        </span>
        <h2 className="text-xl font-extrabold text-[var(--ink-primary)]">
          Road to Glory · Superstar · Road to the Show (RTTS)
        </h2>
        <p className="text-xs text-[var(--ink-secondary)]">
          Track player OVR progression, Coach Trust / MLB Call-Up readiness, NIL &amp; X-Factor
          builds, and season stat lines across CFB 27, Madden 27, MLB The Show 26, NBA 2K &amp; NHL.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {careers.map((slot) => {
          const isEditing = editingId === slot.id
          return (
            <div key={slot.id} className="surface-card rounded-3xl p-5 space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-300">
                    {slot.gameTag} · {slot.modeTitle}
                  </span>
                  <h3 className="text-base font-extrabold">{slot.playerAndPosition}</h3>
                  <div className="text-xs text-[var(--ink-secondary)]">{slot.teamOrOrg}</div>
                  <div className="text-xs font-bold text-forest-700 dark:text-gold-300 mt-0.5">
                    {slot.tierOrLevelLabel}
                  </div>
                </div>
                <span className="px-3 py-1.5 rounded-2xl bg-forest-800 text-gold-300 font-mono text-sm font-extrabold shrink-0">
                  {slot.ovrRating} OVR
                </span>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span>
                    {slot.gameTag.includes('MLB') ? 'Call-Up Readiness' : 'Coach Trust'}:{' '}
                    {slot.trustOrCallUpPct}%
                  </span>
                  <span className="text-gold-600 dark:text-gold-400">
                    ⭐ {slot.highlightMomentsCount} Moments
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-600 to-emerald-500"
                    style={{ width: `${Math.max(0, Math.min(100, slot.trustOrCallUpPct))}%` }}
                  />
                </div>
              </div>

              <div className="rounded-2xl bg-[var(--surface-muted)] p-3 space-y-1">
                <div className="text-xs font-mono font-extrabold">{slot.seasonStatLine}</div>
                {slot.abilitiesAndPerksNote && (
                  <div className="text-[11px] text-[var(--ink-secondary)]">
                    Build: {slot.abilitiesAndPerksNote}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    saveCareers(
                      careers.map((x) =>
                        x.id === slot.id ? { ...x, ovrRating: Math.min(99, x.ovrRating + 1) } : x
                      )
                    )
                  }
                  className="px-3 py-1.5 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
                >
                  +1 OVR
                </button>
                <button
                  type="button"
                  onClick={() =>
                    saveCareers(
                      careers.map((x) =>
                        x.id === slot.id
                          ? { ...x, trustOrCallUpPct: Math.min(100, x.trustOrCallUpPct + 5) }
                          : x
                      )
                    )
                  }
                  className="px-2.5 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-bold"
                >
                  +5% Trust
                </button>
                <button
                  type="button"
                  onClick={() =>
                    saveCareers(
                      careers.map((x) =>
                        x.id === slot.id
                          ? { ...x, highlightMomentsCount: x.highlightMomentsCount + 1 }
                          : x
                      )
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-bold"
                >
                  <Star className="w-3 h-3 text-gold-500" />
                  +1
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (isEditing) {
                      setEditingId(null)
                    } else {
                      setEditingId(slot.id)
                      setTierDraft(slot.tierOrLevelLabel)
                      setStatDraft(slot.seasonStatLine)
                      setPerksDraft(slot.abilitiesAndPerksNote)
                    }
                  }}
                  className="px-2.5 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-bold"
                >
                  {isEditing ? 'Close' : 'Edit'}
                </button>
              </div>

              {isEditing && (
                <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                  <input
                    type="text"
                    value={tierDraft}
                    onChange={(e) => setTierDraft(e.target.value)}
                    placeholder="Starter / NIL / Call-Up tier"
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={statDraft}
                    onChange={(e) => setStatDraft(e.target.value)}
                    placeholder="Season Stat Line"
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs font-mono"
                  />
                  <input
                    type="text"
                    value={perksDraft}
                    onChange={(e) => setPerksDraft(e.target.value)}
                    placeholder="Equipped Abilities / Perks"
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      await saveCareers(
                        careers.map((x) =>
                          x.id === slot.id
                            ? {
                                ...x,
                                tierOrLevelLabel: tierDraft.trim(),
                                seasonStatLine: statDraft.trim(),
                                abilitiesAndPerksNote: perksDraft.trim(),
                              }
                            : x
                        )
                      )
                      setEditingId(null)
                    }}
                    className="w-full py-1.5 rounded-lg bg-forest-800 text-white text-xs font-extrabold"
                  >
                    Save Career Stats
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Add Career Slot */}
      <div className="surface-card rounded-3xl p-5 space-y-3">
        <div className="text-xs font-extrabold uppercase tracking-wider text-gold-600 dark:text-gold-400">
          + Add Another Career Player (RTG / Superstar / RTTS / MyCAREER / Be A Pro)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <select
            value={newGame}
            onChange={(e) => setNewGame(e.target.value)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
          >
            <option value="CFB 27">CFB 27 (Road to Glory)</option>
            <option value="Madden 27">Madden 27 (Superstar)</option>
            <option value="MLB The Show 26">MLB The Show 26 (RTTS)</option>
            <option value="NBA 2K">NBA 2K (MyCAREER)</option>
            <option value="EA Sports NHL">EA Sports NHL (Be A Pro)</option>
          </select>
          <input
            type="text"
            value={newPos}
            onChange={(e) => setNewPos(e.target.value)}
            placeholder="Position & Archetype (e.g. HB · Elusive)"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={newTeam}
            onChange={(e) => setNewTeam(e.target.value)}
            placeholder="School / Pro Team"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
          />
          <button
            type="button"
            onClick={async () => {
              if (!newPos.trim()) return
              const mode = newGame.includes('CFB')
                ? 'Road to Glory'
                : newGame.includes('Madden')
                  ? 'Superstar'
                  : newGame.includes('MLB')
                    ? 'Road to the Show (RTTS)'
                    : newGame.includes('NBA')
                      ? 'MyCAREER'
                      : 'Be A Pro'
              await saveCareers([
                {
                  id: `career-${Date.now()}`,
                  gameTag: newGame,
                  modeTitle: mode,
                  playerAndPosition: newPos.trim(),
                  teamOrOrg: newTeam.trim() || 'Year 1 Campaign',
                  ovrRating: 75,
                  trustOrCallUpPct: 50,
                  tierOrLevelLabel: 'Rookie Season',
                  seasonStatLine: 'Season underway',
                  abilitiesAndPerksNote: '',
                  highlightMomentsCount: 0,
                },
                ...careers,
              ])
              setNewPos('')
              setNewTeam('')
            }}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Career
          </button>
        </div>
      </div>
    </div>
  )
}

// ============================================================================
// 5. ANDROID AUTO MIRROR 1.0 + PIXEL HOME-SCREEN WIDGETS 2.0 PREVIEW CARD
// ============================================================================

export function AndroidAutoMirrorV1WebCard({
  clinics,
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
  const today = todayIso()
  const activeEntry = timeEntries.find((e) => isTimeEntryActive(e))
  const todayShift = shifts.find((s) => s.date === today)
  const activeClinic = clinics.find(
    (c) => c.id === (activeEntry?.clinic_id || todayShift?.clinic_id || 'exeter')
  )
  const kia = vehicles.find((v) => v.id === (settings.activeVehicleId || 'kia-2023')) || vehicles[0]

  const liveCarTitle = activeEntry
    ? `${isTimeEntryOnBreak(activeEntry) ? '⏸ On Break' : '● Shift Live'} · ${activeClinic?.name || activeEntry.clinic_id} (${formatHhMmSs(netWorkedSeconds(activeEntry))})`
    : todayShift
      ? `Work Today · ${activeClinic?.name || todayShift.clinic_id} (Leave ${formatTime12h(todayShift.leave_by)})`
      : `2023 Kia Soul · ${(kia?.odometer || 0).toLocaleString()} mi · Off-Day Family Mode`

  return (
    <CollapsibleV70Card
      title='Android Auto Mirror 1.0 · Live Shift Bar & "Home 19508" Dispatch'
      subtitle='2023 Kia Soul 10.25" MediaBrowserServiceCompat 1.0 (<uses name="media" /> sideload-safe) · 30s live shift timer + 3-button Coolwalk bar + Pixel 4×1/4×2 widgets'
      badge="Auto 1.0 · v7.0"
      icon={<LayoutGrid className="w-5 h-5" />}
    >
      <div className="rounded-2xl bg-slate-950 text-white p-4 space-y-2.5 border border-emerald-500/30">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-300">
            2023 KIA SOUL 10.25&quot; COOLWALK NOW-PLAYING BAR (30s LIVE TICKER)
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] text-gold-300 font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            Auto Mirror 1.0
          </span>
        </div>
        <div className="text-sm font-extrabold">{liveCarTitle}</div>
        <div className="flex flex-wrap gap-2 pt-1">
          {['⏰ Clock In/Out', '🗺️ Route Maps', '🏠 Home 19508'].map((btn) => (
            <span
              key={btn}
              className="px-3 py-1 rounded-full bg-forest-800/80 border border-gold-400/30 text-xs font-bold text-gold-200"
            >
              {btn}
            </span>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={() =>
          onSaveSettings({
            [COCAPTAIN_LIVE_ARRIVAL_KEY]: JSON.stringify(
              buildHeadingHomeDispatchWeb(today, activeClinic, '')
            ),
          })
        }
        className="w-full py-2.5 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-extrabold"
      >
        🏠 Dispatch &quot;Heading Home to 19508&quot; Live ETA to Alyssa Co-Captain Bar
      </button>
    </CollapsibleV70Card>
  )
}
