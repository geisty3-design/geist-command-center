import { useMemo, useState } from 'react'
import {
  Bell,
  Calendar,
  Car,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Plus,
  RefreshCw,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Users,
} from 'lucide-react'
import type { BootstrapData, FamilyItem, FamilyLane } from '../types'
import {
  DEFAULT_DEDUCTION_MILES,
  DEFAULT_RATE_PER_MILE,
  computeReimbursementDollars,
  formatTime12h,
  formatUsd,
  getDayOfWeek,
  isClinicReimbursable,
  todayIso,
} from '../utils/date'
import { isCouncilEventInPurview } from '../utils/calendarPurview'
import type { WebGoogleCalendarEvent } from '../utils/googleMultiAccount'

interface UnifiedCalendarModuleProps {
  data: BootstrapData
  googleEvents: WebGoogleCalendarEvent[]
  autopilotRunning: boolean
  onRunAutopilotNow: () => Promise<void>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
  onOpenGoogleHub: () => void
  onCreateShift: (payload: {
    date: string
    clinic_id: string
    start_time: string
    end_time: string
    buffer_minutes: number
    vehicle_id: string
    apply_mileage: boolean
    notes: string
  }) => Promise<void>
  onCreateMbSession: (payload: {
    date: string
    start_time: string
    end_time: string
    scout_name: string
    badge_id: string
    format: 'Virtual' | 'In-Person'
    location_or_link: string
    notes: string
  }) => Promise<void>
  onCreateCouncilEvent: (payload: {
    title: string
    date: string
    time: string
    location: string
    district: string
    role_tag: string
    notes: string
  }) => Promise<void>
  onCreateFamilyItem: (payload: {
    lane: FamilyLane
    item_type: 'task' | 'schedule' | 'note'
    title: string
    subtag: string
    due_date: string
    notes: string
  }) => Promise<void>
  onToggleFamilyItem: (item: FamilyItem) => Promise<void>
}

interface CalEntry {
  id: string
  sortKey: string
  timeText: string
  category: 'gcal' | 'clinic' | 'scouting' | 'family' | 'journal'
  badgeText: string
  dotClass: string
  barClass: string
  title: string
  subtitle: string
  externalUrl?: string
  familyRef?: FamilyItem
}

export function UnifiedCalendarModule({
  data,
  googleEvents,
  autopilotRunning,
  onRunAutopilotNow,
  onSaveSettings,
  onOpenGoogleHub,
  onCreateShift,
  onCreateMbSession,
  onCreateCouncilEvent,
  onCreateFamilyItem,
  onToggleFamilyItem,
}: UnifiedCalendarModuleProps) {
  const today = todayIso()
  const [monthCursor, setMonthCursor] = useState(() => {
    const [y, m] = today.split('-').map(Number)
    return { year: y, monthZero: m - 1 }
  })
  const [selectedIso, setSelectedIso] = useState<string>(today)
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'gcal' | 'clinic' | 'scouting' | 'family'>('all')
  const [showAutopilotPanel, setShowAutopilotPanel] = useState(false)
  const [quickAddType, setQuickAddType] = useState<'shift' | 'mb' | 'family' | 'frontier' | null>(null)
  const [quickStatus, setQuickStatus] = useState<string>('')

  // Quick-add form states
  const [qClinicId, setQClinicId] = useState(data.clinics[0]?.id || 'exeter')
  const [qStart, setQStart] = useState('08:00')
  const [qEnd, setQEnd] = useState('16:30')
  const [qScout, setQScout] = useState('')
  const [qBadgeId, setQBadgeId] = useState(data.meritBadges[0]?.id || 'first-aid')
  const [qFormat, setQFormat] = useState<'Virtual' | 'In-Person'>('Virtual')
  const [qLane, setQLane] = useState<FamilyLane>('alyssa')
  const [qTitle, setQTitle] = useState('')
  const [qNotes, setQNotes] = useState('')

  const deductionMiles =
    data.settings.reimbDeductionMiles !== undefined && !Number.isNaN(Number(data.settings.reimbDeductionMiles))
      ? Number(data.settings.reimbDeductionMiles)
      : DEFAULT_DEDUCTION_MILES
  const ratePerMile =
    data.settings.reimbRatePerMile !== undefined && !Number.isNaN(Number(data.settings.reimbRatePerMile))
      ? Number(data.settings.reimbRatePerMile)
      : DEFAULT_RATE_PER_MILE

  const clinicById = useMemo(
    () => Object.fromEntries(data.clinics.map((c) => [c.id, c])),
    [data.clinics]
  )
  const badgeById = useMemo(
    () => Object.fromEntries(data.meritBadges.map((b) => [b.id, b])),
    [data.meritBadges]
  )

  const itemsByDate = useMemo(() => {
    const map: Record<string, CalEntry[]> = {}
    const push = (iso: string, entry: CalEntry) => {
      if (categoryFilter !== 'all' && entry.category !== categoryFilter) return
      if (!map[iso]) map[iso] = []
      map[iso].push(entry)
    }

    const activeLocalKeys = new Set<string>([
      ...data.shifts.map((s) => `shift:${s.id}`),
      ...data.mbSessions.map((m) => `mb:${m.id}`),
      ...data.councilEvents.map((c) => `council:${c.id}`),
      ...data.familyItems.map((f) => `family:${f.id}`),
    ])

    // 1. Google Calendar Events (every event from every calendar; only skip in 'all' view if the exact local item is already rendered below)
    for (const ev of googleEvents) {
      if (categoryFilter !== 'gcal' && ev.geistSyncKey && activeLocalKeys.has(ev.geistSyncKey)) continue
      const d = new Date(ev.startMs)
      const hhmm = ev.allDay
        ? '00:00'
        : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
      push(ev.dateIso, {
        id: `gcal-${ev.id}`,
        sortKey: hhmm,
        timeText: ev.allDay ? 'All day' : ev.endTimeLabel ? `${ev.timeLabel}–${ev.endTimeLabel}` : ev.timeLabel,
        category: 'gcal',
        badgeText: `Google Cal · ${ev.calendarName}`,
        dotClass: 'bg-teal-600',
        barClass: 'bg-teal-600',
        title: ev.title,
        subtitle: [ev.accountEmail, ev.location].filter(Boolean).join(' · '),
        externalUrl: ev.htmlLink,
      })
    }

    // 2. Dermatology Partners Clinic Shifts
    for (const sh of data.shifts) {
      const c = clinicById[sh.clinic_id]
      const reimbLabel = isClinicReimbursable(sh.clinic_id)
        ? `Net Reimb ${formatUsd(computeReimbursementDollars(sh.round_trip_miles, deductionMiles, ratePerMile, sh.clinic_id))}`
        : '$0.00 Reimb (Home Office Rule)'
      push(sh.date, {
        id: `shift-${sh.id}`,
        sortKey: sh.start_time,
        timeText: `${formatTime12h(sh.start_time)}–${formatTime12h(sh.end_time)}`,
        category: 'clinic',
        badgeText: `Clinic · Leave ${formatTime12h(sh.leave_by)}`,
        dotClass: 'bg-sky-600',
        barClass: 'bg-sky-600',
        title: `Derm Partners — ${c?.name || sh.clinic_id}`,
        subtitle: `${sh.round_trip_miles} mi RT · ${reimbLabel} · ${
          sh.mileage_applied ? 'Mileage Applied' : 'Auto-Applies After Shift'
        }`,
      })
    }

    // 3. Merit Badge Counseling Sessions
    for (const s of data.mbSessions) {
      const b = badgeById[s.badge_id]
      push(s.date, {
        id: `mb-${s.id}`,
        sortKey: s.start_time,
        timeText: `${formatTime12h(s.start_time)}–${formatTime12h(s.end_time)}`,
        category: 'scouting',
        badgeText: `Merit Badge · ${s.format}`,
        dotClass: 'bg-forest-700',
        barClass: 'bg-forest-700',
        title: `${b?.name || s.badge_id} — ${s.scout_name}`,
        subtitle: [s.location_or_link, s.notes].filter(Boolean).join(' · '),
      })
    }

    // 4. Frontier District, Hawk Mountain Council & Added-By-Me Events (Strict Purview)
    for (const ev of data.councilEvents.filter((e) => isCouncilEventInPurview(e))) {
      const sTime = ev.time || '19:00'
      const scopeLabel =
        ev.district.toLowerCase() === 'hawk mountain'
          ? 'Hawk Mountain Council'
          : ev.district.toLowerCase() === 'frontier'
            ? 'Frontier District'
            : ev.district
      push(ev.date, {
        id: `council-${ev.id}`,
        sortKey: sTime,
        timeText: formatTime12h(sTime),
        category: 'scouting',
        badgeText: `${scopeLabel} · ${ev.role_tag || 'Council'}`,
        dotClass: 'bg-amber-600',
        barClass: 'bg-amber-600',
        title: ev.title,
        subtitle: [ev.location, ev.notes].filter(Boolean).join(' · '),
      })
    }

    // 5. Family, Sports & Support Hub Dated Items
    for (const fi of data.familyItems) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fi.due_date)) continue
      push(fi.due_date, {
        id: `fam-${fi.id}`,
        sortKey: '09:00',
        timeText: fi.completed ? 'Done' : 'Scheduled',
        category: 'family',
        badgeText: `${fi.lane.charAt(0).toUpperCase() + fi.lane.slice(1)} · ${fi.subtag || 'Family Hub'}`,
        dotClass: 'bg-violet-600',
        barClass: 'bg-violet-600',
        title: fi.title,
        subtitle: fi.notes,
        familyRef: fi,
      })
    }

    // 6. Anchor Journal Check-Ins
    if (categoryFilter === 'all') {
      const byDay: Record<string, Set<string>> = {}
      for (const j of data.journalEntries) {
        if (!byDay[j.entry_date]) byDay[j.entry_date] = new Set()
        byDay[j.entry_date].add(j.mode)
      }
      for (const [iso, modes] of Object.entries(byDay)) {
        const label =
          modes.has('morning') && modes.has('evening')
            ? 'Morning Anchor & Evening Reflection Logged'
            : modes.has('morning')
              ? 'Morning Anchor Logged'
              : 'Evening Reflection Logged'
        push(iso, {
          id: `journal-${iso}`,
          sortKey: '23:00',
          timeText: 'Anchor',
          category: 'journal',
          badgeText: 'Anchor Journal',
          dotClass: 'bg-emerald-600',
          barClass: 'bg-emerald-600',
          title: label,
          subtitle: `${modes.size} reflection${modes.size === 1 ? '' : 's'} saved`,
        })
      }
    }

    for (const list of Object.values(map)) {
      list.sort((a, b) => a.sortKey.localeCompare(b.sortKey))
    }
    return map
  }, [
    googleEvents,
    data.shifts,
    data.mbSessions,
    data.councilEvents,
    data.familyItems,
    data.journalEntries,
    clinicById,
    badgeById,
    categoryFilter,
    deductionMiles,
    ratePerMile,
  ])

  const weeks = useMemo(() => {
    const first = new Date(monthCursor.year, monthCursor.monthZero, 1)
    const daysInMonth = new Date(monthCursor.year, monthCursor.monthZero + 1, 0).getDate()
    const leading = first.getDay()
    const cells: (string | null)[] = []
    for (let i = 0; i < leading; i++) cells.push(null)
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${monthCursor.year}-${String(monthCursor.monthZero + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      cells.push(iso)
    }
    while (cells.length % 7 !== 0) cells.push(null)
    const rows: (string | null)[][] = []
    for (let i = 0; i < cells.length; i += 7) {
      rows.push(cells.slice(i, i + 7))
    }
    return rows
  }, [monthCursor])

  const monthTitle = new Date(monthCursor.year, monthCursor.monthZero, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  })

  const selectedDow = getDayOfWeek(selectedIso)
  const selectedRule = selectedDow >= 0 ? data.guardrails[selectedDow] : undefined
  const selectedItems = itemsByDate[selectedIso] || []

  const autopilotSyncOn = data.settings.autopilotSyncEnabled !== 'false'
  const autopilotImportOn = data.settings.autopilotImportEnabled !== 'false'
  const autopilotMileageOn = data.settings.autopilotMileageEnabled !== 'false'
  const autopilotNotifsOn = data.settings.autopilotNotificationsEnabled !== 'false'
  const autopilotRoutinesOn = data.settings.autopilotRoutinesEnabled !== 'false'

  const handleRequestBrowserNotifs = async () => {
    if (typeof Notification === 'undefined') return
    const perm = await Notification.requestPermission()
    if (perm === 'granted') {
      await onSaveSettings({ autopilotNotificationsEnabled: 'true' })
      setQuickStatus('Browser Leave-By commute & Anchor reminders enabled!')
    }
  }

  const handleQuickAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (quickAddType === 'shift') {
      await onCreateShift({
        date: selectedIso,
        clinic_id: qClinicId,
        start_time: qStart,
        end_time: qEnd,
        buffer_minutes: 15,
        vehicle_id: data.settings.activeVehicleId || 'kia-2023',
        apply_mileage: false,
        notes: qNotes,
      })
      setQuickStatus(`Added clinic shift on ${selectedIso} & synced automatically!`)
      setQuickAddType(null)
      setQNotes('')
    } else if (quickAddType === 'mb') {
      if (!selectedRule?.allowed) {
        setQuickStatus(selectedRule?.reason || 'Locked guardrail day.')
        return
      }
      if (!qScout.trim()) return
      await onCreateMbSession({
        date: selectedIso,
        start_time: qStart,
        end_time: qEnd,
        scout_name: qScout.trim(),
        badge_id: qBadgeId,
        format: qFormat,
        location_or_link: '',
        notes: qNotes,
      })
      setQuickStatus(`Booked ${qScout.trim()} on ${selectedIso} & synced automatically!`)
      setQuickAddType(null)
      setQScout('')
      setQNotes('')
    } else if (quickAddType === 'frontier') {
      if (!qTitle.trim()) return
      await onCreateCouncilEvent({
        title: qTitle.trim(),
        date: selectedIso,
        time: qStart,
        location: qNotes,
        district: 'Frontier',
        role_tag: 'Frontier District',
        notes: '',
      })
      setQuickStatus(`Added Frontier event on ${selectedIso}!`)
      setQuickAddType(null)
      setQTitle('')
      setQNotes('')
    } else if (quickAddType === 'family') {
      if (!qTitle.trim()) return
      await onCreateFamilyItem({
        lane: qLane,
        item_type: 'schedule',
        title: qTitle.trim(),
        subtag: 'Calendar',
        due_date: selectedIso,
        notes: qNotes,
      })
      setQuickStatus(`Added '${qTitle.trim()}' on ${selectedIso}!`)
      setQuickAddType(null)
      setQTitle('')
      setQNotes('')
    }
  }

  return (
    <div className="space-y-8">
      {/* Hands-Free Autopilot Banner */}
      <section className="rounded-3xl bg-forest-800 text-white p-6 sm:p-7 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-forest-700 flex items-center justify-center text-gold-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-gold-300">
                Hands-Free Command Autopilot
              </p>
              <h2 className="font-display text-lg sm:text-xl font-semibold">
                {data.settings.lastAutopilotRunLabel || 'Autopilot Active · Background Sync Ready'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onRunAutopilotNow()}
              disabled={autopilotRunning}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gold-500 hover:bg-gold-600 text-forest-950 text-xs font-bold"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${autopilotRunning ? 'animate-spin' : ''}`} />
              Run Autopilot Now
            </button>
            <button
              type="button"
              onClick={() => setShowAutopilotPanel((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-forest-700 hover:bg-forest-600 text-xs font-medium"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {showAutopilotPanel ? 'Hide Switches' : 'Autopilot Switches'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          {[
            ['Auto-Sync & Drive Backup', autopilotSyncOn],
            ['Auto-Import Calendar & Gmail', autopilotImportOn],
            ['Auto-Kia Mileage After Shift', autopilotMileageOn],
            ['Leave-By Commute Alerts', autopilotNotifsOn],
            ['Weekly Roundtable & Danny Routines', autopilotRoutinesOn],
          ].map(([lbl, active]) => (
            <span
              key={String(lbl)}
              className={`px-2.5 py-1 rounded-full font-medium ${
                active ? 'bg-gold-500/20 text-gold-300 border border-gold-400/30' : 'bg-white/10 text-white/60'
              }`}
            >
              {active ? '●' : '○'} {String(lbl)}
            </span>
          ))}
        </div>

        {data.settings.lastAutopilotLog && (
          <p className="text-xs text-forest-100 bg-forest-900/50 rounded-xl px-3.5 py-2">
            <strong>Recent automatic actions:</strong> {data.settings.lastAutopilotLog}
          </p>
        )}

        {showAutopilotPanel && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-white/15 text-xs">
            {[
              [
                'autopilotSyncEnabled',
                autopilotSyncOn,
                'Background Sync & Auto-Drive Backup',
                'Refreshes Calendar & Gmail automatically + saves Drive backup after edits',
              ],
              [
                'autopilotImportEnabled',
                autopilotImportOn,
                'Auto-Detect Shifts, Merit Badges & Family Events',
                'Scans your Google Calendar & Gmail to create shifts & Leave-By times automatically',
              ],
              [
                'autopilotMileageEnabled',
                autopilotMileageOn,
                'Auto-Apply Kia Soul Mileage When Shift Ends',
                'Adds 100% driven miles to odometer & tracks -6.9 mi reimbursement once a shift finishes',
              ],
              [
                'autopilotRoutinesEnabled',
                autopilotRoutinesOn,
                'Recurring Frontier Roundtable & Danny Catch-Up',
                'Auto-schedules Wednesday Roundtable & Danny (SC) reminders when due',
              ],
            ].map(([key, isOn, title, desc]) => (
              <label
                key={String(key)}
                className="flex items-start justify-between gap-3 rounded-xl bg-forest-900/45 p-3 cursor-pointer"
              >
                <div>
                  <p className="font-semibold text-white">{String(title)}</p>
                  <p className="text-[11px] text-forest-200">{String(desc)}</p>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(isOn)}
                  onChange={(e) => onSaveSettings({ [String(key)]: e.target.checked ? 'true' : 'false' })}
                  className="mt-1 accent-gold-500"
                />
              </label>
            ))}
            <div className="md:col-span-2 flex items-center justify-between rounded-xl bg-forest-900/45 p-3">
              <div>
                <p className="font-semibold text-white">Browser Leave-By Commute Alerts</p>
                <p className="text-[11px] text-forest-200">
                  Alerts 15 minutes before your Leave-By time from Birdsboro (19508)
                </p>
              </div>
              <button
                type="button"
                onClick={handleRequestBrowserNotifs}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gold-500 text-forest-950 font-semibold"
              >
                <Bell className="w-3.5 h-3.5" />
                Enable Alerts
              </button>
            </div>
          </div>
        )}
      </section>

      {/* All-In-One Master Calendar Grid + Selected Day Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 surface-card rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-forest-700 dark:text-gold-300">
                All-In-One Command Calendar
              </p>
              <h3 className="font-display text-xl font-semibold">{monthTitle}</h3>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setMonthCursor((c) =>
                    c.monthZero === 0 ? { year: c.year - 1, monthZero: 11 } : { year: c.year, monthZero: c.monthZero - 1 }
                  )
                }
                className="p-2 rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--surface-muted)]"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const [y, m] = today.split('-').map(Number)
                  setMonthCursor({ year: y, monthZero: m - 1 })
                  setSelectedIso(today)
                }}
                className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold hover:bg-[var(--surface-muted)]"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() =>
                  setMonthCursor((c) =>
                    c.monthZero === 11 ? { year: c.year + 1, monthZero: 0 } : { year: c.year, monthZero: c.monthZero + 1 }
                  )
                }
                className="p-2 rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--surface-muted)]"
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Category Filter Capsules */}
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', 'All Sources'],
                ['gcal', 'Google Calendar'],
                ['clinic', 'Clinic Shifts'],
                ['scouting', 'Scouting & MB'],
                ['family', 'Family & Sports'],
              ] as const
            ).map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                onClick={() => setCategoryFilter(id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  categoryFilter === id
                    ? 'bg-forest-800 text-white'
                    : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-[var(--ink-secondary)]">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, idx) => (
              <div key={d} className={idx === 1 || idx === 2 || idx === 6 ? 'text-forest-700 dark:text-gold-300' : ''}>
                {d}
              </div>
            ))}
          </div>

          {/* Calendar Month Grid */}
          <div className="space-y-1.5">
            {weeks.map((week, wIdx) => (
              <div key={wIdx} className="grid grid-cols-7 gap-1.5">
                {week.map((iso, cIdx) => {
                  if (!iso) {
                    return <div key={`blank-${cIdx}`} className="h-20 rounded-xl bg-transparent" />
                  }
                  const dayNum = Number(iso.slice(8, 10))
                  const dayEntries = itemsByDate[iso] || []
                  const isSelected = iso === selectedIso
                  const isToday = iso === today
                  const dow = getDayOfWeek(iso)
                  const mbOpen = dow === 1 || dow === 2 || dow === 6

                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => setSelectedIso(iso)}
                      className={`h-20 rounded-xl p-1.5 text-left flex flex-col justify-between transition-all border ${
                        isSelected
                          ? 'bg-forest-800 text-white border-forest-800 shadow-xs'
                          : isToday
                            ? 'bg-gold-500/15 border-gold-500 text-[var(--ink-primary)]'
                            : 'bg-[var(--surface-muted)]/65 border-[var(--border-subtle)]/60 hover:border-forest-700'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="text-xs font-bold">{dayNum}</span>
                        {mbOpen && (
                          <span
                            title="Open for Merit Badges"
                            className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-gold-400' : 'bg-forest-700'}`}
                          />
                        )}
                      </div>

                      <div className="space-y-0.5 overflow-hidden w-full">
                        {dayEntries.slice(0, 2).map((ent) => (
                          <div
                            key={ent.id}
                            className={`truncate text-[10px] px-1 rounded ${
                              isSelected ? 'bg-white/15 text-white' : 'bg-[var(--surface-card)] text-[var(--ink-primary)]'
                            }`}
                          >
                            <span className={`inline-block w-1.5 h-1.5 rounded-full mr-1 ${ent.dotClass}`} />
                            {ent.title}
                          </div>
                        ))}
                        {dayEntries.length > 2 && (
                          <div className={`text-[10px] font-mono ${isSelected ? 'text-gold-300' : 'text-[var(--ink-secondary)]'}`}>
                            +{dayEntries.length - 2} more
                          </div>
                        )}
                      </div>
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
        </section>

        {/* Selected Date Merged Timeline & 1-Click Quick-Add */}
        <section className="lg:col-span-5 surface-card rounded-2xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-mono text-forest-700 dark:text-gold-300">{selectedIso}</p>
              <h3 className="font-display text-lg font-semibold">
                {new Date(`${selectedIso}T12:00:00`).toLocaleDateString('en-US', {
                  weekday: 'long',
                  month: 'short',
                  day: 'numeric',
                })}
              </h3>
              {selectedRule && (
                <span
                  className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                    selectedRule.allowed
                      ? 'bg-forest-800 text-white'
                      : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
                  }`}
                >
                  {selectedRule.allowed ? `Open: ${selectedRule.label}` : `Locked: ${selectedRule.label}`}
                </span>
              )}
            </div>
            <span className="text-xs font-mono font-semibold text-[var(--ink-secondary)]">
              {selectedItems.length} item{selectedItems.length === 1 ? '' : 's'}
            </span>
          </div>

          {/* Direct 1-Click Add onto Selected Date */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setQStart('08:00')
                setQEnd('16:30')
                setQuickAddType(quickAddType === 'shift' ? null : 'shift')
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--surface-muted)] hover:bg-forest-800 hover:text-white text-xs font-semibold transition-colors"
            >
              <Car className="w-3.5 h-3.5" />+ Shift
            </button>
            <button
              type="button"
              onClick={() => {
                setQStart('18:30')
                setQEnd('19:30')
                setQuickAddType(quickAddType === 'mb' ? null : 'mb')
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--surface-muted)] hover:bg-forest-800 hover:text-white text-xs font-semibold transition-colors"
            >
              <Shield className="w-3.5 h-3.5" />
              {selectedRule?.allowed ? '+ Merit Badge' : 'MB Locked'}
            </button>
            <button
              type="button"
              onClick={() => setQuickAddType(quickAddType === 'family' ? null : 'family')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--surface-muted)] hover:bg-forest-800 hover:text-white text-xs font-semibold transition-colors"
            >
              <Users className="w-3.5 h-3.5" />+ Family
            </button>
            <button
              type="button"
              onClick={() => {
                setQStart('19:00')
                setQuickAddType(quickAddType === 'frontier' ? null : 'frontier')
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--surface-muted)] hover:bg-forest-800 hover:text-white text-xs font-semibold transition-colors"
            >
              <Calendar className="w-3.5 h-3.5" />+ Frontier
            </button>
          </div>

          {quickStatus && (
            <p className="text-xs bg-[var(--surface-muted)] rounded-xl px-3 py-2 text-[var(--ink-primary)] font-medium">
              {quickStatus}
            </p>
          )}

          {quickAddType && (
            <form onSubmit={handleQuickAddSubmit} className="rounded-xl surface-muted p-3.5 space-y-2.5 text-xs">
              {quickAddType === 'shift' && (
                <>
                  <select
                    value={qClinicId}
                    onChange={(e) => setQClinicId(e.target.value)}
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-2"
                  >
                    {data.clinics.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.one_way_miles * 2} mi RT)
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="time"
                      value={qStart}
                      onChange={(e) => setQStart(e.target.value)}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5"
                    />
                    <input
                      type="time"
                      value={qEnd}
                      onChange={(e) => setQEnd(e.target.value)}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5"
                    />
                  </div>
                </>
              )}

              {quickAddType === 'mb' && (
                <>
                  {!selectedRule?.allowed ? (
                    <p className="text-red-600 font-semibold">{selectedRule?.reason}</p>
                  ) : (
                    <>
                      <input
                        type="text"
                        placeholder="Scout Name"
                        value={qScout}
                        onChange={(e) => setQScout(e.target.value)}
                        className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5"
                      />
                      <select
                        value={qBadgeId}
                        onChange={(e) => setQBadgeId(e.target.value)}
                        className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5"
                      >
                        {data.meritBadges.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                      <div className="grid grid-cols-3 gap-2">
                        <select
                          value={qFormat}
                          onChange={(e) => setQFormat(e.target.value as 'Virtual' | 'In-Person')}
                          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-1.5"
                        >
                          <option value="Virtual">Virtual</option>
                          <option value="In-Person">In-Person</option>
                        </select>
                        <input
                          type="time"
                          value={qStart}
                          onChange={(e) => setQStart(e.target.value)}
                          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-1.5"
                        />
                        <input
                          type="time"
                          value={qEnd}
                          onChange={(e) => setQEnd(e.target.value)}
                          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-1.5"
                        />
                      </div>
                    </>
                  )}
                </>
              )}

              {quickAddType === 'family' && (
                <>
                  <select
                    value={qLane}
                    onChange={(e) => setQLane(e.target.value as FamilyLane)}
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5"
                  >
                    <option value="alyssa">Alyssa &amp; Shared Family</option>
                    <option value="aubree">Aubree (Scouting / Softball / Band)</option>
                    <option value="chase">Chase (Scouting / Baseball / Football)</option>
                    <option value="donna">Mom (Donna)</option>
                    <option value="danny">Danny (South Carolina)</option>
                    <option value="football">Youth Football &amp; BICYFL</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Event or task title"
                    value={qTitle}
                    onChange={(e) => setQTitle(e.target.value)}
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5"
                  />
                </>
              )}

              {quickAddType === 'frontier' && (
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="Frontier District Event Title"
                    value={qTitle}
                    onChange={(e) => setQTitle(e.target.value)}
                    className="col-span-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5"
                  />
                  <input
                    type="time"
                    value={qStart}
                    onChange={(e) => setQStart(e.target.value)}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-1.5"
                  />
                </div>
              )}

              {(quickAddType !== 'mb' || selectedRule?.allowed) && (
                <>
                  <input
                    type="text"
                    placeholder="Location or notes (optional)"
                    value={qNotes}
                    onChange={(e) => setQNotes(e.target.value)}
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5"
                  />
                  <button
                    type="submit"
                    className="w-full py-2 rounded-lg bg-forest-800 hover:bg-forest-700 text-white font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Save &amp; Auto-Sync ({selectedIso})
                  </button>
                </>
              )}
            </form>
          )}

          {/* Unified Day Agenda */}
          <div className="space-y-2.5 max-h-[480px] overflow-y-auto pr-1">
            {selectedItems.length === 0 ? (
              <div className="py-8 text-center space-y-2 text-xs text-[var(--ink-secondary)]">
                <p>No items scheduled on this date.</p>
                <button
                  type="button"
                  onClick={onOpenGoogleHub}
                  className="underline font-medium hover:text-[var(--ink-primary)]"
                >
                  Manage Linked Google Calendar Accounts
                </button>
              </div>
            ) : (
              selectedItems.map((item) => (
                <div key={item.id} className="rounded-xl surface-muted p-3 flex items-start gap-3 text-xs">
                  <div className={`w-1.5 self-stretch rounded-full shrink-0 ${item.barClass}`} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-bold text-forest-700 dark:text-gold-300">
                        {item.timeText}
                      </span>
                      <span className="text-[11px] text-[var(--ink-secondary)]">{item.badgeText}</span>
                    </div>
                    <p className="font-semibold text-[var(--ink-primary)] mt-0.5">{item.title}</p>
                    {item.subtitle && <p className="text-[var(--ink-secondary)] mt-0.5">{item.subtitle}</p>}
                  </div>
                  {item.familyRef && (
                    <input
                      type="checkbox"
                      checked={item.familyRef.completed}
                      onChange={() => onToggleFamilyItem(item.familyRef!)}
                      className="mt-1 accent-forest-800"
                    />
                  )}
                  {item.externalUrl && (
                    <a
                      href={item.externalUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="p-1 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
