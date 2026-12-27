import { useMemo, useState } from 'react'
import {
  Award,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Edit3,
  Filter,
  Lock,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  Video,
  MapPin,
  X,
} from 'lucide-react'
import type {
  Clinic,
  CouncilEvent,
  FamilyItem,
  GuardrailRule,
  MbSession,
  MeritBadge,
  ScoutProgress,
  Shift,
} from '../types'
import type { WebGoogleCalendarEvent } from '../utils/googleMultiAccount'
import { CollapsibleSection, CopyYptBlueCardButton } from './FieldPowerPackWidgets'
import { VisualMeritBadgeWebMedallion } from './Wave4PhotographicSuite'
import {
  MERIT_BADGE_REQ_CATALOG,
  ScoutbookPlusWebExportBar,
  ScoutProWebMatrixAndYptStrip,
} from './Wave6ScoutingProSuite'
import {
  formatDisplayDate,
  formatTime12h,
  getDayOfWeek,
  getWeekDatesMonToSun,
  parseLocalDate,
  toIsoDate,
  todayIso,
  WEEKDAY_NAMES,
} from '../utils/date'

interface WeeklyRhythmModuleProps {
  guardrails: Record<number, GuardrailRule>
  meritBadges: MeritBadge[]
  scoutProgress: ScoutProgress[]
  mbSessions: MbSession[]
  councilEvents: CouncilEvent[]
  settings?: Record<string, string>
  onSaveSettings?: (patch: Record<string, string>) => Promise<void>
  shifts?: Shift[]
  clinics?: Clinic[]
  familyItems?: FamilyItem[]
  googleEvents?: WebGoogleCalendarEvent[]
  syncedGeistKeys?: Set<string>
  autoSyncCalendar?: boolean
  onOpenGoogleHub?: () => void
  onSyncMbSessionToGoogle?: (session: MbSession) => void
  onSyncCouncilEventToGoogle?: (event: CouncilEvent) => void
  onSyncShiftToGoogle?: (shift: Shift) => void
  onSyncFamilyItemToGoogle?: (item: FamilyItem) => void
  frontierFilterMode: string
  onChangeFrontierFilter: (mode: 'dim' | 'collapse' | 'all') => Promise<void>
  onCreateSession: (payload: {
    date: string
    start_time: string
    end_time: string
    scout_name: string
    badge_id: string
    format: 'Virtual' | 'In-Person'
    location_or_link: string
    notes: string
  }) => Promise<void>
  onDeleteSession: (id: string) => Promise<void>
  onCreateProgress: (payload: {
    badge_id: string
    scout_name: string
    troop: string
    status: ScoutProgress['status']
    prereqs_done: string[]
    notes: string
  }) => Promise<ScoutProgress | void>
  onUpdateProgress: (
    id: string,
    payload: Partial<Pick<ScoutProgress, 'scout_name' | 'status' | 'prereqs_done' | 'notes' | 'troop'>>
  ) => Promise<void>
  onDeleteProgress: (id: string) => Promise<void>
  onCreateCouncilEvent: (payload: Omit<CouncilEvent, 'id'>) => Promise<void>
  onDeleteCouncilEvent: (id: string) => Promise<void>
  displayMode?: 'today_only' | 'scouting_badges' | 'scouting_frontier'
}

export function WeeklyRhythmModule({
  guardrails,
  meritBadges,
  scoutProgress,
  mbSessions,
  councilEvents,
  settings = {},
  onSaveSettings = async () => {},
  shifts = [],
  clinics = [],
  familyItems = [],
  googleEvents = [],
  syncedGeistKeys = new Set<string>(),
  autoSyncCalendar = true,
  onOpenGoogleHub,
  onSyncMbSessionToGoogle,
  onSyncCouncilEventToGoogle,
  onSyncShiftToGoogle,
  onSyncFamilyItemToGoogle,
  frontierFilterMode,
  onChangeFrontierFilter,
  onCreateSession,
  onDeleteSession,
  onCreateProgress,
  onUpdateProgress,
  onDeleteProgress,
  onCreateCouncilEvent,
  onDeleteCouncilEvent,
  displayMode = 'today_only',
}: WeeklyRhythmModuleProps) {
  const showTodayRhythm = displayMode === 'today_only'
  const showScoutingBadges = displayMode === 'scouting_badges'
  const showScoutingFrontier = displayMode === 'scouting_frontier'
  const [weekAnchor, setWeekAnchor] = useState<string>(todayIso())
  const weekDays = useMemo(() => getWeekDatesMonToSun(weekAnchor), [weekAnchor])

  // Default to Today so the user immediately sees Today's real Google Calendar & guardrails
  const [sessionDate, setSessionDate] = useState<string>(todayIso())
  const [startTime, setStartTime] = useState<string>('18:30')
  const [endTime, setEndTime] = useState<string>('19:30')
  const [scoutName, setScoutName] = useState<string>('')
  const [badgeId, setBadgeId] = useState<string>(meritBadges[0]?.id || 'first-aid')
  const [format, setFormat] = useState<'Virtual' | 'In-Person'>('Virtual')
  const [locationOrLink, setLocationOrLink] = useState<string>('')
  const [sessionNotes, setSessionNotes] = useState<string>('')
  const [bookingFeedback, setBookingFeedback] = useState<{
    type: 'blocked' | 'success' | 'error'
    title: string
    message: string
  } | null>(null)
  const [submittingSession, setSubmittingSession] = useState(false)

  // Merit Badge Catalog & Tracker state
  const [badgeSearch, setBadgeSearch] = useState('')
  const [badgeFilter, setBadgeFilter] = useState<'all' | 'eagle' | 'elective' | 'active'>('all')
  const [selectedBadgeId, setSelectedBadgeId] = useState<string>(meritBadges[0]?.id || 'first-aid')
  const [newScoutName, setNewScoutName] = useState('')
  const [newScoutTroop, setNewScoutTroop] = useState('Troop 595')
  const [newScoutNotes, setNewScoutNotes] = useState('')
  const [newScoutCompletedDate, setNewScoutCompletedDate] = useState('')
  const [showCounselorCompletedLedger, setShowCounselorCompletedLedger] = useState(false)
  const [editingCounseledScout, setEditingCounseledScout] = useState<ScoutProgress | null>(null)
  const [editScoutNameDraft, setEditScoutNameDraft] = useState('')
  const [editScoutTroopDraft, setEditScoutTroopDraft] = useState('')
  const [editScoutStatusDraft, setEditScoutStatusDraft] = useState<ScoutProgress['status']>('Counseling')
  const [editScoutDateDraft, setEditScoutDateDraft] = useState('')
  const [editScoutNotesDraft, setEditScoutNotesDraft] = useState('')
  const [editStampAllReqs, setEditStampAllReqs] = useState(false)

  // Hawk Mountain Council Event state
  const [showCollapsedOthers, setShowCollapsedOthers] = useState(false)
  const [showAddEventForm, setShowAddEventForm] = useState(false)
  const [evTitle, setEvTitle] = useState('')
  const [evDate, setEvDate] = useState(todayIso())
  const [evTime, setEvTime] = useState('19:00')
  const [evLocation, setEvLocation] = useState('')
  const [evDistrict, setEvDistrict] = useState('Frontier')
  const [evRoleTag, setEvRoleTag] = useState('Unit Commissioner')
  const [evNotes, setEvNotes] = useState('')

  const selectedDow = getDayOfWeek(sessionDate)
  const selectedGuardrail = selectedDow >= 0 ? guardrails[selectedDow] : null

  const badgeById = useMemo(
    () => Object.fromEntries(meritBadges.map((b) => [b.id, b])),
    [meritBadges]
  )
  const clinicById = useMemo(
    () => Object.fromEntries(clinics.map((c) => [c.id, c])),
    [clinics]
  )
  const externalGoogleEvents = useMemo(() => {
    const activeLocalKeys = new Set<string>([
      ...shifts.map((s) => `shift:${s.id}`),
      ...mbSessions.map((m) => `mb:${m.id}`),
      ...councilEvents.map((c) => `council:${c.id}`),
      ...familyItems.map((f) => `family:${f.id}`),
    ])
    return googleEvents.filter((ev) => !ev.geistSyncKey || !activeLocalKeys.has(ev.geistSyncKey))
  }, [googleEvents, shifts, mbSessions, councilEvents, familyItems])

  const selectedDayAgenda = useMemo(() => {
    const items: {
      key: string
      sortKey: string
      timeLabel: string
      kind: string
      title: string
      subtitle: string
      badgeText: string
      colorClass: string
      isSynced: boolean
      onSync?: () => void
    }[] = []

    externalGoogleEvents
      .filter((ev) => ev.dateIso === sessionDate)
      .forEach((ev) => {
        const d = new Date(ev.startMs)
        const hhmm = ev.allDay
          ? '00:00'
          : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
        items.push({
          key: `gcal-${ev.id}`,
          sortKey: `${hhmm}|0|${ev.title}`,
          timeLabel: ev.allDay
            ? 'All day'
            : ev.endTimeLabel
              ? `${ev.timeLabel}–${ev.endTimeLabel}`
              : ev.timeLabel,
          kind: 'Google Calendar',
          title: ev.title,
          subtitle: ev.location,
          badgeText: `${ev.calendarName} · ${ev.accountEmail.split('@')[0]}`,
          colorClass: 'border-sky-400/60 bg-sky-50/70 dark:bg-sky-950/35',
          isSynced: true,
        })
      })

    shifts
      .filter((sh) => sh.date === sessionDate)
      .forEach((sh) => {
        const cName = clinicById[sh.clinic_id]?.name || sh.clinic_id
        const synced = syncedGeistKeys.has(`shift:${sh.id}`)
        items.push({
          key: `shift-${sh.id}`,
          sortKey: `${sh.start_time}|1|${cName}`,
          timeLabel: `${formatTime12h(sh.start_time)}–${formatTime12h(sh.end_time)}`,
          kind: 'Clinic Shift',
          title: `Derm Partners — ${cName}`,
          subtitle: `Leave 19508 by ${formatTime12h(sh.leave_by)} (${sh.round_trip_miles} mi RT)`,
          badgeText: synced ? 'On GCal' : '+ GCal',
          colorClass: 'border-forest-300 dark:border-forest-700 bg-forest-50/60 dark:bg-forest-900/35',
          isSynced: synced,
          onSync: onSyncShiftToGoogle ? () => onSyncShiftToGoogle(sh) : undefined,
        })
      })

    mbSessions
      .filter((s) => s.date === sessionDate)
      .forEach((s) => {
        const bName = badgeById[s.badge_id]?.name || s.badge_id
        const synced = syncedGeistKeys.has(`mb:${s.id}`)
        items.push({
          key: `mb-${s.id}`,
          sortKey: `${s.start_time}|2|${bName}`,
          timeLabel: `${formatTime12h(s.start_time)}–${formatTime12h(s.end_time || '19:30')}`,
          kind: 'Merit Badge',
          title: `${bName} — ${s.scout_name} (${s.format})`,
          subtitle: [s.location_or_link, s.notes].filter(Boolean).join(' · '),
          badgeText: synced ? 'On GCal' : '+ GCal',
          colorClass: 'border-gold-400/60 bg-gold-50/60 dark:bg-gold-900/20',
          isSynced: synced,
          onSync: onSyncMbSessionToGoogle ? () => onSyncMbSessionToGoogle(s) : undefined,
        })
      })

    councilEvents
      .filter((ev) => ev.date === sessionDate)
      .forEach((ev) => {
        const synced = syncedGeistKeys.has(`council:${ev.id}`)
        items.push({
          key: `council-${ev.id}`,
          sortKey: `${ev.time || '19:00'}|3|${ev.title}`,
          timeLabel: formatTime12h(ev.time || '19:00'),
          kind: `${ev.district} District`,
          title: ev.title,
          subtitle: [ev.role_tag, ev.location].filter(Boolean).join(' · '),
          badgeText: synced ? 'On GCal' : '+ GCal',
          colorClass: 'border-amber-300 dark:border-amber-700/60 bg-amber-50/50 dark:bg-amber-950/25',
          isSynced: synced,
          onSync: onSyncCouncilEventToGoogle ? () => onSyncCouncilEventToGoogle(ev) : undefined,
        })
      })

    familyItems
      .filter((fi) => !fi.completed && fi.due_date === sessionDate)
      .forEach((fi) => {
        const synced = syncedGeistKeys.has(`family:${fi.id}`)
        items.push({
          key: `family-${fi.id}`,
          sortKey: `09:00|4|${fi.title}`,
          timeLabel: 'Due',
          kind: `Family (${fi.lane})`,
          title: fi.title,
          subtitle: fi.subtag,
          badgeText: synced ? 'On GCal' : '+ GCal',
          colorClass: 'border-teal-300 dark:border-teal-700/60 bg-teal-50/50 dark:bg-teal-950/25',
          isSynced: synced,
          onSync: onSyncFamilyItemToGoogle ? () => onSyncFamilyItemToGoogle(fi) : undefined,
        })
      })

    return items.sort((a, b) => a.sortKey.localeCompare(b.sortKey))
  }, [
    sessionDate,
    externalGoogleEvents,
    shifts,
    mbSessions,
    councilEvents,
    familyItems,
    clinicById,
    badgeById,
    syncedGeistKeys,
    onSyncShiftToGoogle,
    onSyncMbSessionToGoogle,
    onSyncCouncilEventToGoogle,
    onSyncFamilyItemToGoogle,
  ])

  const overlappingGoogleEvent = useMemo(() => {
    const parseMin = (hhmm: string) => {
      const [h, m] = hhmm.split(':').map(Number)
      return Number.isNaN(h) ? null : h * 60 + (Number.isNaN(m) ? 0 : m)
    }
    const reqS = parseMin(startTime)
    const reqE = parseMin(endTime || '19:30')
    if (reqS === null || reqE === null) return undefined
    return externalGoogleEvents
      .filter((ev) => ev.dateIso === sessionDate && !ev.allDay)
      .find((ev) => {
        const sDate = new Date(ev.startMs)
        const eDate = new Date(ev.endMs || ev.startMs + 3600_000)
        const evS = sDate.getHours() * 60 + sDate.getMinutes()
        const evE = eDate.getHours() * 60 + eDate.getMinutes()
        return evS < reqE && evE > reqS
      })
  }, [sessionDate, startTime, endTime, externalGoogleEvents])

  const shiftWeek = (deltaDays: number) => {
    const d = parseLocalDate(weekAnchor)
    d.setDate(d.getDate() + deltaDays)
    setWeekAnchor(toIsoDate(d))
  }

  const handleBookSession = async (e: React.FormEvent) => {
    e.preventDefault()
    setBookingFeedback(null)

    // Client + Server double enforcement so blocked days show clear feedback immediately
    if (selectedGuardrail && !selectedGuardrail.allowed) {
      try {
        // Also ping server so API-level guardrail is exercised
        await onCreateSession({
          date: sessionDate,
          start_time: startTime,
          end_time: endTime,
          scout_name: scoutName.trim() || 'Scout',
          badge_id: badgeId,
          format,
          location_or_link: locationOrLink,
          notes: sessionNotes,
        })
      } catch (err) {
        const message = err instanceof Error ? err.message : selectedGuardrail.reason
        setBookingFeedback({
          type: 'blocked',
          title: `Booking Blocked — ${selectedGuardrail.label}`,
          message,
        })
        return
      }
    }

    if (!scoutName.trim()) {
      setBookingFeedback({
        type: 'error',
        title: 'Scout Name Required',
        message: 'Enter the Scout’s name before scheduling a Merit Badge counseling session.',
      })
      return
    }

    setSubmittingSession(true)
    try {
      await onCreateSession({
        date: sessionDate,
        start_time: startTime,
        end_time: endTime,
        scout_name: scoutName.trim(),
        badge_id: badgeId,
        format,
        location_or_link: locationOrLink,
        notes: sessionNotes,
      })
      setBookingFeedback({
        type: 'success',
        title: 'Merit Badge Session Scheduled',
        message: `Booked ${scoutName.trim()} for ${badgeById[badgeId]?.name || 'Merit Badge'} on ${formatDisplayDate(sessionDate)} at ${formatTime12h(startTime)}.`,
      })
      setScoutName('')
      setLocationOrLink('')
      setSessionNotes('')
    } catch (err) {
      const errorObj = err as Error & { blocked?: boolean; guardrail?: string }
      setBookingFeedback({
        type: errorObj.blocked ? 'blocked' : 'error',
        title: errorObj.blocked
          ? `Booking Blocked — ${errorObj.guardrail || 'Protected Day'}`
          : 'Unable to Schedule',
        message: errorObj.message,
      })
    } finally {
      setSubmittingSession(false)
    }
  }

  const filteredBadges = useMemo(() => {
    return meritBadges.filter((b) => {
      const matchesSearch =
        b.name.toLowerCase().includes(badgeSearch.toLowerCase()) ||
        b.category.toLowerCase().includes(badgeSearch.toLowerCase())
      if (!matchesSearch) return false
      if (badgeFilter === 'eagle') return b.is_eagle
      if (badgeFilter === 'elective') return !b.is_eagle
      if (badgeFilter === 'active') return scoutProgress.some((p) => p.badge_id === b.id)
      return true
    })
  }, [meritBadges, badgeSearch, badgeFilter, scoutProgress])

  const selectedBadge = meritBadges.find((b) => b.id === selectedBadgeId) || meritBadges[0]
  const selectedBadgeScouts = scoutProgress.filter((p) => p.badge_id === selectedBadge?.id)

  const counselorCompletedDates = useMemo<Record<string, string>>(() => {
    try {
      const parsed = JSON.parse(settings.mbScoutCompletedDatesJson || '{}')
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {}
    } catch {
      return {}
    }
  }, [settings.mbScoutCompletedDatesJson])

  const setScoutCompletedDate = async (
    sp: ScoutProgress,
    completedDateIso: string,
    markCompletedIfDated = true
  ) => {
    const clean = completedDateIso.trim()
    const nextMap = { ...counselorCompletedDates }
    if (!clean) {
      delete nextMap[sp.id]
    } else {
      nextMap[sp.id] = clean
    }
    await onSaveSettings({ mbScoutCompletedDatesJson: JSON.stringify(nextMap) })
    if (clean && markCompletedIfDated && sp.status !== 'Completed') {
      await onUpdateProgress(sp.id, { status: 'Completed' })
    }
  }

  const openEditCounseledScout = (sp: ScoutProgress) => {
    setEditingCounseledScout(sp)
    setEditScoutNameDraft(sp.scout_name)
    setEditScoutTroopDraft(sp.troop)
    setEditScoutStatusDraft(sp.status)
    setEditScoutDateDraft(counselorCompletedDates[sp.id] || '')
    setEditScoutNotesDraft(sp.notes)
    setEditStampAllReqs(false)
  }

  const saveEditedCounseledScout = async () => {
    if (!editingCounseledScout) return
    const sp = editingCounseledScout
    const cleanDate = editScoutDateDraft.trim()
    const effectiveStatus: ScoutProgress['status'] =
      cleanDate && editScoutStatusDraft !== 'Completed' && sp.status !== 'Completed'
        ? 'Completed'
        : editScoutStatusDraft

    await onUpdateProgress(sp.id, {
      scout_name: editScoutNameDraft.trim() || sp.scout_name,
      troop: editScoutTroopDraft.trim(),
      status: effectiveStatus,
      notes: editScoutNotesDraft.trim(),
    })

    const nextDates = { ...counselorCompletedDates }
    if (!cleanDate) {
      delete nextDates[sp.id]
    } else {
      nextDates[sp.id] = cleanDate
    }

    const patch: Record<string, string> = {
      mbScoutCompletedDatesJson: JSON.stringify(nextDates),
    }

    if (editStampAllReqs && cleanDate) {
      let signoffs: Record<string, Record<string, string>> = {}
      try {
        signoffs = JSON.parse(settings.mbReqSignoffsJson || '{}') || {}
      } catch {
        signoffs = {}
      }
      const reqList = MERIT_BADGE_REQ_CATALOG[sp.badge_id] || []
      const nextScoutReqs: Record<string, string> = { ...(signoffs[sp.id] || {}) }
      reqList.forEach((r) => {
        nextScoutReqs[r.code] = cleanDate
      })
      patch.mbReqSignoffsJson = JSON.stringify({
        ...signoffs,
        [sp.id]: nextScoutReqs,
      })
    }

    await onSaveSettings(patch)
    setEditingCounseledScout(null)
  }

  const handleAddScoutToBadge = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedBadge || !newScoutName.trim()) return
    const cleanDate = newScoutCompletedDate.trim()
    const created = await onCreateProgress({
      badge_id: selectedBadge.id,
      scout_name: newScoutName.trim(),
      troop: newScoutTroop.trim(),
      status: cleanDate ? 'Completed' : 'Counseling',
      prereqs_done: [],
      notes: newScoutNotes.trim(),
    })
    if (cleanDate && created && created.id) {
      const nextMap = { ...counselorCompletedDates, [created.id]: cleanDate }
      await onSaveSettings({ mbScoutCompletedDatesJson: JSON.stringify(nextMap) })
    }
    setNewScoutName('')
    setNewScoutNotes('')
    setNewScoutCompletedDate('')
  }

  const togglePrereq = async (progress: ScoutProgress, prereq: string) => {
    const exists = progress.prereqs_done.includes(prereq)
    const next = exists
      ? progress.prereqs_done.filter((p) => p !== prereq)
      : [...progress.prereqs_done, prereq]
    await onUpdateProgress(progress.id, { prereqs_done: next })
  }

  // Council events split into Frontier vs Other
  const frontierEvents = useMemo(
    () => councilEvents.filter((e) => e.district.toLowerCase().includes('frontier')),
    [councilEvents]
  )
  const otherCouncilEvents = useMemo(
    () => councilEvents.filter((e) => !e.district.toLowerCase().includes('frontier')),
    [councilEvents]
  )

  const handleAddCouncilEvent = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!evTitle.trim()) return
    await onCreateCouncilEvent({
      title: evTitle.trim(),
      date: evDate,
      time: evTime,
      location: evLocation.trim(),
      district: evDistrict,
      role_tag: evRoleTag.trim(),
      notes: evNotes.trim(),
    })
    setEvTitle('')
    setEvLocation('')
    setEvNotes('')
    setShowAddEventForm(false)
  }

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-gold-600 dark:text-gold-400">
            {showTodayRhythm
              ? 'Birdsboro, PA · Daily & Weekly Rhythm'
              : 'Scouting America · Hawk Mountain Council · Frontier District'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--ink-primary)] mt-1">
            {showTodayRhythm
              ? 'Protected Weekly Rhythm'
              : showScoutingFrontier
                ? 'Frontier District & Council Hub'
                : '18 Merit Badges & Counseling Scheduler'}
          </h1>
          <p className="text-sm text-[var(--ink-secondary)] mt-1.5">
            {showTodayRhythm
              ? 'Your 7-day guardrail calendar across Google Calendar, work shifts, family plans, and evening locks.'
              : showScoutingFrontier
                ? 'Promotes Frontier District Roundtable & Unit Commissioner events while quieting outside council clutter.'
                : 'Enforce Mon / Tue / Sat counseling guardrails, track prerequisites, and manage all 18 Merit Badges.'}
          </p>
        </div>
        {(showTodayRhythm || showScoutingBadges) && (
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              id="week-prev-btn"
              type="button"
              onClick={() => shiftWeek(-7)}
              className="p-2.5 rounded-xl surface-card hover:bg-[var(--surface-muted)] transition-colors"
              aria-label="Previous week"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              id="week-today-btn"
              type="button"
              onClick={() => setWeekAnchor(todayIso())}
              className="px-3.5 py-2 rounded-xl surface-card text-xs font-medium hover:bg-[var(--surface-muted)] transition-colors"
            >
              This Week
            </button>
            <button
              id="week-next-btn"
              type="button"
              onClick={() => shiftWeek(7)}
              className="p-2.5 rounded-xl surface-card hover:bg-[var(--surface-muted)] transition-colors"
              aria-label="Next week"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Section 1: Weekly Rhythm Guardrail Calendar */}
      {(showTodayRhythm || showScoutingBadges) && (
      <section aria-labelledby="weekly-rhythm-heading" className="surface-card rounded-3xl p-6 sm:p-7 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-forest-700 dark:text-gold-400" />
            <h2 id="weekly-rhythm-heading" className="text-lg font-semibold">
              {showScoutingBadges ? 'Merit Badge Guardrail Calendar' : '7-Day Weekly Rhythm'}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-forest-100 text-forest-800 dark:bg-forest-800/50 dark:text-forest-100 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Mon · Tue · Sat: MB Open
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gold-100 text-gold-700 dark:bg-gold-700/25 dark:text-gold-300 font-medium">
              <Lock className="w-3.5 h-3.5" />
              Wed · Thu · Fri · Sun: Locked
            </span>
          </div>
        </div>

        {/* 7-Day Grid — Merges Google Calendar Events + Clinic Shifts + Merit Badges + Frontier Events */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
          {weekDays.map((day) => {
            const rule = guardrails[day.dow]
            const isToday = day.iso === todayIso()
            const isSelected = day.iso === sessionDate
            const dayGoogle = externalGoogleEvents.filter((ev) => ev.dateIso === day.iso)
            const dayShifts = shifts.filter((sh) => sh.date === day.iso)
            const daySessions = mbSessions.filter((s) => s.date === day.iso)
            const dayEvents = councilEvents.filter((e) => e.date === day.iso)

            return (
              <div
                key={day.iso}
                id={`calendar-day-${day.label.toLowerCase()}`}
                onClick={() => {
                  setSessionDate(day.iso)
                  setBookingFeedback(null)
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    setSessionDate(day.iso)
                    setBookingFeedback(null)
                  }
                }}
                className={`rounded-xl p-3 border text-left transition-all cursor-pointer flex flex-col justify-between min-h-[158px] ${
                  rule?.allowed
                    ? 'bg-[var(--surface-card)] border-[var(--border-subtle)] hover:border-forest-600'
                    : 'bg-[var(--surface-muted)]/90 border-[var(--border-subtle)]/90 hover:border-gold-500/70'
                } ${isSelected ? 'ring-2 ring-forest-700 dark:ring-gold-400' : ''}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-secondary)]">
                      {day.label}
                    </span>
                    <span
                      className={`text-xs font-mono px-1.5 py-0.5 rounded-md ${
                        isToday
                          ? 'bg-forest-800 text-white font-semibold'
                          : 'text-[var(--ink-secondary)]'
                      }`}
                    >
                      {day.dayNum}
                    </span>
                  </div>

                  {/* Guardrail status chip */}
                  <div className="mt-2">
                    {rule?.allowed ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md bg-forest-100 text-forest-800 dark:bg-forest-800/60 dark:text-forest-100">
                        <CheckCircle2 className="w-3 h-3 shrink-0" />
                        MB Open
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md bg-amber-100/90 text-amber-900 dark:bg-amber-900/35 dark:text-amber-200">
                        <Lock className="w-3 h-3 shrink-0" />
                        {rule?.shortLabel}
                      </span>
                    )}
                  </div>

                  {/* Scheduled items on this date (Google Calendar + Clinic Shifts + MBs + Council) */}
                  <div className="mt-2.5 space-y-1.5">
                    {dayGoogle.slice(0, 3).map((ev) => (
                      <div
                        key={ev.id}
                        className="rounded-lg bg-sky-600 text-white px-2 py-1 text-[11px] leading-tight"
                        title={`${ev.title} (${ev.calendarName} · ${ev.accountEmail})`}
                      >
                        <div className="font-semibold truncate">{ev.title}</div>
                        <div className="text-sky-100/90 truncate text-[10px]">
                          {ev.timeLabel} · {ev.accountEmail.split('@')[0]}
                        </div>
                      </div>
                    ))}
                    {dayGoogle.length > 3 && (
                      <div className="text-[10px] font-semibold text-sky-700 dark:text-sky-300 px-1">
                        +{dayGoogle.length - 3} more Google Cal
                      </div>
                    )}
                    {dayShifts.map((sh) => (
                      <div
                        key={sh.id}
                        className="rounded-lg bg-emerald-800 text-white px-2 py-1 text-[11px] leading-tight"
                      >
                        <div className="font-semibold truncate">
                          Shift: {clinicById[sh.clinic_id]?.name || sh.clinic_id}
                        </div>
                        <div className="text-emerald-100/90 truncate text-[10px]">
                          Leave {formatTime12h(sh.leave_by)}
                        </div>
                      </div>
                    ))}
                    {daySessions.map((s) => (
                      <div
                        key={s.id}
                        className="rounded-lg bg-forest-800 text-white px-2 py-1.5 text-[11px] leading-tight"
                      >
                        <div className="font-semibold truncate">{badgeById[s.badge_id]?.name || s.badge_id}</div>
                        <div className="text-forest-100/90 truncate">
                          {s.scout_name} · {formatTime12h(s.start_time)}
                        </div>
                      </div>
                    ))}
                    {dayEvents.map((ev) => {
                      const isFrontier = ev.district.toLowerCase().includes('frontier')
                      if (!isFrontier && frontierFilterMode === 'collapse') return null
                      return (
                        <div
                          key={ev.id}
                          className={`rounded-lg px-2 py-1.5 text-[11px] leading-tight ${
                            isFrontier
                              ? 'bg-gold-100 text-forest-950 dark:bg-gold-600/25 dark:text-gold-200 border border-gold-300 dark:border-gold-600/40'
                              : frontierFilterMode === 'dim'
                                ? 'bg-[var(--surface-card)]/60 text-[var(--ink-secondary)] opacity-55'
                                : 'bg-[var(--surface-card)] text-[var(--ink-primary)] border border-[var(--border-subtle)]'
                          }`}
                        >
                          <div className="font-semibold truncate">{ev.title}</div>
                          <div className="text-[10px] opacity-80">{ev.district}</div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                <p className="text-[10px] text-[var(--ink-secondary)] mt-2 pt-1.5 border-t border-[var(--border-subtle)]/60 leading-snug">
                  {rule?.label}
                </p>
              </div>
            )
          })}
        </div>

        {/* Selected Day Unified Live Schedule (What is ACTUALLY in your Google Calendar + Geist) */}
        <div className="rounded-xl surface-muted p-3.5 space-y-2.5 border border-[var(--border-subtle)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--ink-primary)]">
              On Your Calendar — {formatDisplayDate(sessionDate)} ({selectedDayAgenda.length})
            </span>
            {googleEvents.length === 0 && onOpenGoogleHub && (
              <button
                type="button"
                onClick={onOpenGoogleHub}
                className="text-xs font-semibold text-forest-700 dark:text-gold-400 hover:underline"
              >
                + Connect Google Calendar Feed
              </button>
            )}
          </div>

          {selectedDayAgenda.length === 0 ? (
            <p className="text-xs text-[var(--ink-secondary)]">
              No Google Calendar events, Clinic shifts, or Merit Badges scheduled on {formatDisplayDate(sessionDate)}.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {selectedDayAgenda.map((row) => (
                <div
                  key={row.key}
                  className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-xs ${row.colorClass}`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px]">
                      <span className="font-mono font-semibold">{row.timeLabel}</span>
                      <span className="text-[var(--ink-secondary)]">· {row.kind}</span>
                    </div>
                    <p className="font-semibold text-[var(--ink-primary)] truncate mt-0.5">{row.title}</p>
                    {row.subtitle && (
                      <p className="text-[11px] text-[var(--ink-secondary)] truncate">{row.subtitle}</p>
                    )}
                  </div>
                  {row.onSync ? (
                    <button
                      type="button"
                      onClick={row.onSync}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 ${
                        row.isSynced
                          ? 'bg-forest-800 text-white'
                          : 'bg-gold-500 hover:bg-gold-600 text-forest-950'
                      }`}
                    >
                      {row.badgeText}
                    </button>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full bg-sky-600 text-white text-[10px] font-semibold shrink-0">
                      {row.badgeText}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Merit Badge Session Booking Drawer + Upcoming List (ONLY inside Scouting -> 18 Badges!) */}
        {showScoutingBadges && (
        <div className="pt-4 border-t border-[var(--border-subtle)] space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Live guardrail indicator for chosen date */}
            {selectedGuardrail && (
              <div
                id="selected-day-guardrail-banner"
                className={`rounded-2xl px-4 py-2.5 text-xs flex items-center gap-2.5 border ${
                  selectedGuardrail.allowed
                    ? 'bg-forest-50 border-forest-200 text-forest-800 dark:bg-forest-900/40 dark:border-forest-700 dark:text-forest-100'
                    : 'bg-amber-50 border-amber-300 text-amber-950 dark:bg-amber-950/40 dark:border-amber-700/60 dark:text-amber-200'
                }`}
              >
                {selectedGuardrail.allowed ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-forest-700 dark:text-forest-400" />
                ) : (
                  <ShieldAlert className="w-4 h-4 shrink-0 text-amber-700 dark:text-amber-400" />
                )}
                <div>
                  <span className="font-semibold">{selectedGuardrail.label}: </span>
                  {selectedGuardrail.reason}
                </div>
              </div>
            )}

            <details className="w-full group" open>
              <summary
                className={`list-none cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-semibold transition-colors ${
                  selectedGuardrail && !selectedGuardrail.allowed
                    ? 'bg-amber-700 hover:bg-amber-800 text-white'
                    : 'bg-forest-800 hover:bg-forest-700 text-white'
                }`}
              >
                {selectedGuardrail && !selectedGuardrail.allowed ? (
                  <>
                    <Lock className="w-4 h-4" />
                    Test Guardrail ({selectedGuardrail.shortLabel})
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4 text-gold-300" />
                    Book Merit Badge Session
                  </>
                )}
              </summary>

              <form onSubmit={handleBookSession} className="mt-4 rounded-2xl surface-muted p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                    Book Merit Badge Counseling Session
                  </h3>
                  <span className="text-xs text-[var(--ink-secondary)]">
                    Selected: <strong className="text-[var(--ink-primary)]">{selectedDow >= 0 ? WEEKDAY_NAMES[selectedDow] : '—'}</strong>
                    {autoSyncCalendar ? ' · Auto-syncs GCal' : ''}
                  </span>
                </div>

                {selectedGuardrail?.allowed && overlappingGoogleEvent && (
                  <div className="rounded-xl px-3.5 py-2.5 text-xs border bg-amber-50 border-amber-300 text-amber-950 dark:bg-amber-950/40 dark:border-amber-700/60 dark:text-amber-200">
                    <strong>Google Calendar Overlap:</strong> Conflicts with{' '}
                    <em>{overlappingGoogleEvent.title}</em> ({overlappingGoogleEvent.timeLabel} on{' '}
                    {overlappingGoogleEvent.accountEmail}).
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label htmlFor="mb-session-date" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                      Date
                    </label>
                    <input
                      id="mb-session-date"
                      type="date"
                      value={sessionDate}
                      onChange={(e) => {
                        setSessionDate(e.target.value)
                        setBookingFeedback(null)
                      }}
                      required
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-forest-600"
                    />
                  </div>
                  <div>
                    <label htmlFor="mb-session-start" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                      Start Time
                    </label>
                    <input
                      id="mb-session-start"
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      required
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-forest-600"
                    />
                  </div>
                  <div>
                    <label htmlFor="mb-session-end" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                      End Time
                    </label>
                    <input
                      id="mb-session-end"
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-forest-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label htmlFor="mb-scout-name" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                      Scout Name
                    </label>
                    <input
                      id="mb-scout-name"
                      type="text"
                      placeholder="e.g. Ethan M."
                      value={scoutName}
                      onChange={(e) => setScoutName(e.target.value)}
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-forest-600"
                    />
                  </div>
                  <div>
                    <label htmlFor="mb-badge-select" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                      Merit Badge
                    </label>
                    <select
                      id="mb-badge-select"
                      value={badgeId}
                      onChange={(e) => setBadgeId(e.target.value)}
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-forest-600"
                    >
                      {meritBadges.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} {b.is_eagle ? '(Eagle)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="mb-format-select" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                      Session Format
                    </label>
                    <select
                      id="mb-format-select"
                      value={format}
                      onChange={(e) => setFormat(e.target.value as 'Virtual' | 'In-Person')}
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-forest-600"
                    >
                      <option value="Virtual">Virtual (Parent/Buddy CC’d)</option>
                      <option value="In-Person">In-Person (Two-Deep / Public)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="mb-location" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                      Location or Meeting Link
                    </label>
                    <input
                      id="mb-location"
                      type="text"
                      placeholder="Zoom link or Birdsboro meeting room"
                      value={locationOrLink}
                      onChange={(e) => setLocationOrLink(e.target.value)}
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-forest-600"
                    />
                  </div>
                  <div>
                    <label htmlFor="mb-notes" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                      Prerequisite Focus
                    </label>
                    <input
                      id="mb-notes"
                      type="text"
                      placeholder="e.g. Check Req 5a kit & blue card"
                      value={sessionNotes}
                      onChange={(e) => setSessionNotes(e.target.value)}
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-forest-600"
                    />
                  </div>
                </div>

                {bookingFeedback && (
                  <div
                    id="guardrail-booking-feedback"
                    role="alert"
                    className={`rounded-xl px-4 py-3 text-sm border flex items-start gap-2.5 ${
                      bookingFeedback.type === 'blocked'
                        ? 'bg-red-50 border-red-300 text-red-900 dark:bg-red-950/45 dark:border-red-800 dark:text-red-200'
                        : bookingFeedback.type === 'success'
                          ? 'bg-forest-50 border-forest-300 text-forest-900 dark:bg-forest-900/45 dark:border-forest-700 dark:text-forest-100'
                          : 'bg-amber-50 border-amber-300 text-amber-900 dark:bg-amber-950/45 dark:border-amber-800 dark:text-amber-200'
                    }`}
                  >
                    {bookingFeedback.type === 'blocked' ? (
                      <Lock className="w-4 h-4 shrink-0 mt-0.5" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <p className="font-semibold">{bookingFeedback.title}</p>
                      <p className="text-xs mt-0.5 opacity-95">{bookingFeedback.message}</p>
                    </div>
                  </div>
                )}

                <button
                  id="mb-book-submit-btn"
                  type="submit"
                  disabled={submittingSession}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    selectedGuardrail && !selectedGuardrail.allowed
                      ? 'bg-amber-700 hover:bg-amber-800 text-white'
                      : 'bg-forest-800 hover:bg-forest-700 text-white'
                  }`}
                >
                  {selectedGuardrail && !selectedGuardrail.allowed ? (
                    <>
                      <Lock className="w-4 h-4" />
                      Attempt Booking (Locked Day)
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      {autoSyncCalendar ? 'Schedule & Sync to Google Calendar' : 'Schedule Merit Badge Session'}
                    </>
                  )}
                </button>
              </form>
            </details>
          </div>

          {/* Upcoming Booked Sessions */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
              Scheduled Counseling Sessions ({mbSessions.length})
            </h3>
            {mbSessions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-5 text-center text-xs text-[var(--ink-secondary)]">
                No Merit Badge sessions scheduled yet. Pick a Monday, Tuesday, or Saturday to book one.
              </div>
            ) : (
              <div className="space-y-2 max-h-[330px] overflow-y-auto pr-1">
                {mbSessions.map((s) => {
                  const isOnGCal = syncedGeistKeys.has(`mb:${s.id}`)
                  return (
                  <div
                    key={s.id}
                    className="rounded-xl surface-muted p-3 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-[var(--ink-primary)]">
                          {badgeById[s.badge_id]?.name || s.badge_id}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-forest-100 text-forest-800 dark:bg-forest-800/60 dark:text-forest-100">
                          {s.format === 'Virtual' ? <Video className="w-3 h-3" /> : <MapPin className="w-3 h-3" />}
                          {s.format}
                        </span>
                        {isOnGCal && (
                          <span className="px-2 py-0.5 rounded-full bg-forest-800 text-white text-[10px] font-semibold">
                            On GCal
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--ink-secondary)] mt-1">
                        <strong className="text-[var(--ink-primary)]">{s.scout_name}</strong> ·{' '}
                        {formatDisplayDate(s.date)} at {formatTime12h(s.start_time)}
                      </p>
                      {s.location_or_link && (
                        <p className="text-[11px] text-[var(--ink-secondary)] mt-0.5 truncate">
                          {s.location_or_link}
                        </p>
                      )}
                      {s.notes && (
                        <p className="text-[11px] text-[var(--ink-secondary)] mt-0.5 italic">
                          {s.notes}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {onSyncMbSessionToGoogle && (
                        <button
                          type="button"
                          onClick={() => onSyncMbSessionToGoogle(s)}
                          title={isOnGCal ? 'Update on Google Calendar' : 'Add to Google Calendar'}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                            isOnGCal
                              ? 'bg-forest-100 text-forest-800 dark:bg-forest-800/60 dark:text-forest-100'
                              : 'bg-gold-500 hover:bg-gold-600 text-forest-950'
                          }`}
                        >
                          <CalendarPlus className="w-3 h-3" />
                          {isOnGCal ? 'GCal' : '+GCal'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteSession(s.id)}
                        title="Cancel session"
                        className="p-1.5 rounded-lg text-[var(--ink-secondary)] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
        )}
      </section>
      )}

      {/* Section 2: Hawk Mountain Council Event Filter (ONLY inside Scouting -> Frontier & Council!) */}
      {showScoutingFrontier && (
      <CollapsibleSection
        id="council-events-section"
        title="Hawk Mountain Council Events"
        subtitle="Promotes Frontier District events for your Unit Commissioner & Roundtable roles while quieting outside districts"
        badge={`${frontierEvents.length} Frontier`}
        icon={<Compass className="w-4 h-4 text-gold-600 dark:text-gold-400" />}
        defaultOpen={true}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--surface-muted)] text-xs">
            <Filter className="w-3.5 h-3.5 ml-1.5 text-[var(--ink-secondary)]" />
            <button
              id="council-filter-dim"
              type="button"
              onClick={() => onChangeFrontierFilter('dim')}
              className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                frontierFilterMode === 'dim'
                  ? 'bg-forest-800 text-white'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Dim Non-Frontier
            </button>
            <button
              id="council-filter-collapse"
              type="button"
              onClick={() => onChangeFrontierFilter('collapse')}
              className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                frontierFilterMode === 'collapse'
                  ? 'bg-forest-800 text-white'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Collapse Others
            </button>
            <button
              id="council-filter-all"
              type="button"
              onClick={() => onChangeFrontierFilter('all')}
              className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                frontierFilterMode === 'all'
                  ? 'bg-forest-800 text-white'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Show All
            </button>
          </div>
          <button
            id="add-council-event-toggle"
            type="button"
            onClick={() => setShowAddEventForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gold-500 hover:bg-gold-600 text-forest-950 text-xs font-semibold transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Event
          </button>
        </div>

        {showAddEventForm && (
          <form
            onSubmit={handleAddCouncilEvent}
            className="rounded-xl surface-muted p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
          >
            <input
              type="text"
              placeholder="Event title"
              value={evTitle}
              onChange={(e) => setEvTitle(e.target.value)}
              required
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs sm:col-span-2"
            />
            <input
              type="date"
              value={evDate}
              onChange={(e) => setEvDate(e.target.value)}
              required
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
            <input
              type="time"
              value={evTime}
              onChange={(e) => setEvTime(e.target.value)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
            <input
              type="text"
              placeholder="Location"
              value={evLocation}
              onChange={(e) => setEvLocation(e.target.value)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
            <select
              value={evDistrict}
              onChange={(e) => setEvDistrict(e.target.value)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            >
              <option value="Frontier">Frontier (Promoted)</option>
              <option value="Cacoosing">Cacoosing</option>
              <option value="Appalachian">Appalachian</option>
              <option value="Blue Mountain">Blue Mountain</option>
              <option value="Council-Wide">Council-Wide</option>
            </select>
            <input
              type="text"
              placeholder="Role tag (e.g. Unit Commissioner)"
              value={evRoleTag}
              onChange={(e) => setEvRoleTag(e.target.value)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="rounded-lg bg-forest-800 hover:bg-forest-700 text-white px-3 py-2 text-xs font-medium"
            >
              Save Event
            </button>
          </form>
        )}

        {/* Promoted Frontier District Events */}
        <div className="space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-forest-700 dark:text-gold-400">
            Active Focus — Frontier District ({frontierEvents.length})
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {frontierEvents.map((ev) => {
              const isOnGCal = syncedGeistKeys.has(`council:${ev.id}`)
              return (
                <div
                  key={ev.id}
                  className="rounded-2xl p-4 bg-forest-50/90 dark:bg-forest-900/45 border border-forest-200 dark:border-forest-700 flex flex-col justify-between gap-2.5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-gold-500 text-forest-950">
                          Frontier
                        </span>
                        {ev.role_tag && (
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-forest-800 text-white dark:bg-forest-700">
                            {ev.role_tag}
                          </span>
                        )}
                        {isOnGCal && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-700 text-white">
                            On GCal
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        {onSyncCouncilEventToGoogle && (
                          <button
                            type="button"
                            onClick={() => onSyncCouncilEventToGoogle(ev)}
                            className="text-forest-800 dark:text-gold-300 hover:bg-forest-100 dark:hover:bg-forest-800 p-1 rounded"
                            title="Add to Google Calendar"
                          >
                            <CalendarPlus className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteCouncilEvent(ev.id)}
                          className="text-[var(--ink-secondary)] hover:text-red-600 p-1"
                          title="Remove event"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <h3 className="text-sm font-semibold text-[var(--ink-primary)] mt-2">{ev.title}</h3>
                    <p className="text-xs text-[var(--ink-secondary)] mt-1">
                      {formatDisplayDate(ev.date)} {ev.time ? `· ${formatTime12h(ev.time)}` : ''}
                    </p>
                    {ev.location && (
                      <p className="text-xs text-[var(--ink-secondary)]">{ev.location}</p>
                    )}
                  </div>
                  {ev.notes && (
                    <p className="text-xs text-[var(--ink-secondary)] pt-2 border-t border-forest-200/70 dark:border-forest-700/60">
                      {ev.notes}
                    </p>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {/* Outside Frontier District Events */}
        {otherCouncilEvents.length > 0 && (
          <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2.5">
            {frontierFilterMode === 'collapse' ? (
              <div>
                <button
                  id="expand-collapsed-council-btn"
                  type="button"
                  onClick={() => setShowCollapsedOthers((v) => !v)}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[var(--surface-muted)] text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors"
                >
                  <span>
                    {otherCouncilEvents.length} outside-Frontier council events collapsed to keep your schedule clear
                  </span>
                  {showCollapsedOthers ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {showCollapsedOthers && (
                  <div className="mt-2.5 grid grid-cols-1 md:grid-cols-3 gap-3 opacity-70">
                    {otherCouncilEvents.map((ev) => (
                      <div key={ev.id} className="rounded-xl p-3 surface-muted text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-[var(--ink-secondary)]">{ev.district}</span>
                          <span>{formatDisplayDate(ev.date)}</span>
                        </div>
                        <p className="font-semibold text-[var(--ink-primary)] mt-1">{ev.title}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                  Other Council Districts ({otherCouncilEvents.length})
                </p>
                <div
                  className={`grid grid-cols-1 md:grid-cols-3 gap-3 transition-opacity ${
                    frontierFilterMode === 'dim' ? 'opacity-50 hover:opacity-85' : 'opacity-100'
                  }`}
                >
                  {otherCouncilEvents.map((ev) => (
                    <div key={ev.id} className="rounded-xl p-3.5 surface-muted flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--ink-secondary)]">
                          {ev.district}
                        </span>
                        <h4 className="text-xs font-semibold text-[var(--ink-primary)] mt-0.5">{ev.title}</h4>
                        <p className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
                          {formatDisplayDate(ev.date)} · {ev.location}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteCouncilEvent(ev.id)}
                        className="text-[var(--ink-secondary)] hover:text-red-600 p-1"
                        title="Remove event"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </CollapsibleSection>
      )}

      {/* Section 3: 18 Pre-loaded Merit Badges & Scout Progress (ONLY inside Scouting -> 18 Badges!) */}
      {showScoutingBadges && (
      <CollapsibleSection
        id="merit-badges-section"
        title="18 Merit Badges"
        badge={`${scoutProgress.length} Scouts`}
        icon={<Award className="w-4 h-4 text-forest-700 dark:text-gold-400" />}
        defaultOpen={true}
      >
        <ScoutbookPlusWebExportBar
          meritBadges={meritBadges}
          scoutProgress={scoutProgress}
          settings={settings}
        />

        {scoutProgress.length > 0 && (
          <div className="rounded-2xl surface-muted border border-[var(--border-subtle)] p-3.5 space-y-2.5 mb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-extrabold text-[var(--ink-primary)]">
                  Scouts I&apos;ve Counseled · Completion Dates (
                  {
                    scoutProgress.filter(
                      (p) => p.status === 'Completed' || Boolean(counselorCompletedDates[p.id])
                    ).length
                  }{' '}
                  completed / {scoutProgress.length} total)
                </div>
                <div className="text-[11px] text-[var(--ink-secondary)]">
                  View and edit when you completed any Merit Badge with a Scout across all 18 badges
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCounselorCompletedLedger((v) => !v)}
                className="px-3 py-1 rounded-full bg-forest-800 text-gold-300 text-[11px] font-extrabold"
              >
                {showCounselorCompletedLedger ? 'Hide Dates' : 'Edit Completion Dates'}
              </button>
            </div>

            {showCounselorCompletedLedger && (
              <div className="space-y-1.5 pt-1">
                {[...scoutProgress]
                  .sort((a, b) =>
                    (counselorCompletedDates[b.id] || '').localeCompare(
                      counselorCompletedDates[a.id] || ''
                    )
                  )
                  .map((sp) => {
                    const bObj = badgeById[sp.badge_id]
                    const cDate = counselorCompletedDates[sp.id] || ''
                    return (
                      <div
                        key={`ledger-${sp.id}`}
                        className="rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <div className="font-bold">
                            {sp.scout_name} {sp.troop ? `(${sp.troop})` : ''}
                          </div>
                          <div className="text-[11px] text-[var(--ink-secondary)]">
                            {bObj?.name || sp.badge_id} · {sp.status}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="date"
                            value={cDate}
                            onChange={(e) => setScoutCompletedDate(sp, e.target.value)}
                            aria-label={`Completed date for ${sp.scout_name}`}
                            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2 py-1 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => openEditCounseledScout(sp)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-forest-800 text-white text-[11px] font-bold"
                          >
                            <Edit3 className="w-3 h-3" />
                            Edit
                          </button>
                        </div>
                      </div>
                    )
                  })}
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-secondary)]" />
            <input
              id="badge-search-input"
              type="text"
              placeholder="Filter 18 badges..."
              value={badgeSearch}
              onChange={(e) => setBadgeSearch(e.target.value)}
              className="pl-8 pr-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-xs focus:outline-none focus:ring-2 focus:ring-forest-600"
            />
          </div>
          <div className="inline-flex p-1 rounded-xl bg-[var(--surface-muted)] text-xs">
            {(
              [
                ['all', `All (${meritBadges.length})`],
                ['eagle', 'Eagle (6)'],
                ['elective', 'Elective (12)'],
                ['active', 'Active'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setBadgeFilter(key)}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                  badgeFilter === key
                    ? 'bg-forest-800 text-white'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* 18-Badge Embroidered Patch Medallion Grid */}
          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[540px] overflow-y-auto pr-1">
            {filteredBadges.map((b) => {
              const count = scoutProgress.filter((p) => p.badge_id === b.id).length
              const isSelected = selectedBadge?.id === b.id
              return (
                <VisualMeritBadgeWebMedallion
                  key={b.id}
                  badge={b}
                  scoutCount={count}
                  selected={isSelected}
                  onClick={() => setSelectedBadgeId(b.id)}
                />
              )
            })}
          </div>

          {/* Selected Badge Prerequisites & Scout Tracker */}
          {selectedBadge && (
            <div className="lg:col-span-5 rounded-2xl surface-muted p-5 space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-[var(--ink-primary)]">
                    {selectedBadge.name}
                  </h3>
                  {selectedBadge.is_eagle && (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-gold-500 text-forest-950">
                      Eagle-Required
                    </span>
                  )}
                </div>
                <p className="text-xs text-[var(--ink-secondary)] mt-1">{selectedBadge.notes}</p>
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)] mb-1.5">
                  Key Prerequisites
                </p>
                <ul className="space-y-1 text-xs text-[var(--ink-primary)]">
                  {selectedBadge.prerequisites.map((pr) => (
                    <li key={pr} className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-gold-500 mt-1.5 shrink-0" />
                      <span>{pr}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Active Scouts for this badge */}
              <div className="space-y-2.5 pt-2 border-t border-[var(--border-subtle)]">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                  Tracked Scouts ({selectedBadgeScouts.length})
                </p>

                {selectedBadgeScouts.length === 0 ? (
                  <p className="text-xs text-[var(--ink-secondary)] italic">
                    No Scouts currently logged on {selectedBadge.name}. Add one below.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {selectedBadgeScouts.map((sp) => {
                      const spCompletedDate = counselorCompletedDates[sp.id] || ''
                      return (
                        <div
                          key={sp.id}
                          className="rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-3.5 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <span className="text-sm font-semibold">{sp.scout_name}</span>
                              {sp.troop && (
                                <span className="text-xs text-[var(--ink-secondary)] ml-1.5">
                                  ({sp.troop})
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5">
                              <select
                                value={sp.status}
                                onChange={async (e) => {
                                  const nextStatus = e.target.value as ScoutProgress['status']
                                  await onUpdateProgress(sp.id, { status: nextStatus })
                                  if (nextStatus === 'Completed' && !counselorCompletedDates[sp.id]) {
                                    await setScoutCompletedDate(sp, todayIso(), false)
                                  }
                                }}
                                className="text-[11px] rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2 py-1"
                              >
                                <option value="Counseling">Counseling</option>
                                <option value="Prereqs In Progress">Prereqs In Progress</option>
                                <option value="Blue Card Ready">Blue Card Ready</option>
                                <option value="Completed">Completed</option>
                              </select>
                              <button
                                type="button"
                                onClick={() => openEditCounseledScout(sp)}
                                className="p-1 text-[var(--ink-secondary)] hover:text-forest-700 dark:hover:text-gold-400"
                                title="Edit Scout & Completed Date"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteProgress(sp.id)}
                                className="p-1 text-[var(--ink-secondary)] hover:text-red-600"
                                title="Remove Scout record"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Direct Completed Date Picker right on every Scout card! */}
                          <div className="rounded-lg bg-[var(--surface-muted)] px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-[var(--ink-secondary)]">
                              Date Completed with Scout:
                            </span>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="date"
                                value={spCompletedDate}
                                onChange={(e) => setScoutCompletedDate(sp, e.target.value)}
                                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-0.5 text-xs"
                              />
                              {spCompletedDate && (
                                <button
                                  type="button"
                                  onClick={() => setScoutCompletedDate(sp, '', false)}
                                  className="text-[11px] text-[var(--ink-secondary)] hover:text-red-600 px-1"
                                  title="Clear completed date"
                                >
                                  Clear
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Prerequisite Checkboxes */}
                          <div className="space-y-1">
                            {selectedBadge.prerequisites.map((pr) => {
                              const checked = sp.prereqs_done.includes(pr)
                              return (
                                <label
                                  key={pr}
                                  className="flex items-start gap-2 text-xs cursor-pointer select-none"
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => togglePrereq(sp, pr)}
                                    className="mt-0.5 rounded accent-forest-700"
                                  />
                                  <span
                                    className={
                                      checked
                                        ? 'line-through text-[var(--ink-secondary)]'
                                        : 'text-[var(--ink-primary)]'
                                    }
                                  >
                                    {pr}
                                  </span>
                                </label>
                              )
                            })}
                          </div>
                          {sp.notes && (
                            <p className="text-[11px] text-[var(--ink-secondary)] italic">{sp.notes}</p>
                          )}
                          <ScoutProWebMatrixAndYptStrip
                            badge={selectedBadge}
                            progress={sp}
                            settings={settings}
                            onSaveSettings={onSaveSettings}
                            onMarkReady={() => onUpdateProgress(sp.id, { status: 'Blue Card Ready' })}
                          />
                          <div className="pt-1">
                            <CopyYptBlueCardButton progress={sp} badge={selectedBadge} />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}

                {/* Quick Add Scout form */}
                <form onSubmit={handleAddScoutToBadge} className="space-y-2 pt-2">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Add Scout name..."
                      value={newScoutName}
                      onChange={(e) => setNewScoutName(e.target.value)}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Troop #"
                      value={newScoutTroop}
                      onChange={(e) => setNewScoutTroop(e.target.value)}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-[11px] font-semibold text-[var(--ink-secondary)] shrink-0">
                      Completed Date (opt.):
                    </span>
                    <input
                      type="date"
                      value={newScoutCompletedDate}
                      onChange={(e) => setNewScoutCompletedDate(e.target.value)}
                      className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1 text-xs"
                    />
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Notes (blue card, prereq status...)"
                      value={newScoutNotes}
                      onChange={(e) => setNewScoutNotes(e.target.value)}
                      className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-lg bg-forest-800 hover:bg-forest-700 text-white text-xs font-medium shrink-0"
                    >
                      Track Scout
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      </CollapsibleSection>
      )}

      {editingCounseledScout && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-extrabold">
                Edit Scout &amp; Completion Date ·{' '}
                {badgeById[editingCounseledScout.badge_id]?.name || editingCounseledScout.badge_id}
              </h4>
              <button type="button" onClick={() => setEditingCounseledScout(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1 text-[11px] font-bold">
                <span className="text-[var(--ink-secondary)]">Scout Name</span>
                <input
                  type="text"
                  value={editScoutNameDraft}
                  onChange={(e) => setEditScoutNameDraft(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2.5 py-1.5 text-xs"
                />
              </label>
              <label className="space-y-1 text-[11px] font-bold">
                <span className="text-[var(--ink-secondary)]">Troop / Unit</span>
                <input
                  type="text"
                  value={editScoutTroopDraft}
                  onChange={(e) => setEditScoutTroopDraft(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2.5 py-1.5 text-xs"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1 text-[11px] font-bold">
                <span className="text-[var(--ink-secondary)]">Status</span>
                <select
                  value={editScoutStatusDraft}
                  onChange={(e) => {
                    const st = e.target.value as ScoutProgress['status']
                    setEditScoutStatusDraft(st)
                    if (st === 'Completed' && !editScoutDateDraft) {
                      setEditScoutDateDraft(todayIso())
                    }
                  }}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2.5 py-1.5 text-xs font-bold"
                >
                  <option value="Counseling">Counseling</option>
                  <option value="Prereqs In Progress">Prereqs In Progress</option>
                  <option value="Blue Card Ready">Blue Card Ready</option>
                  <option value="Completed">Completed</option>
                </select>
              </label>
              <label className="space-y-1 text-[11px] font-bold">
                <span className="text-[var(--ink-secondary)]">Date Completed with Scout</span>
                <input
                  type="date"
                  value={editScoutDateDraft}
                  onChange={(e) => {
                    setEditScoutDateDraft(e.target.value)
                    if (e.target.value) setEditScoutStatusDraft('Completed')
                  }}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2.5 py-1.5 text-xs"
                />
              </label>
            </div>

            {editScoutDateDraft && (
              <label className="flex items-center gap-2 text-xs cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={editStampAllReqs}
                  onChange={(e) => setEditStampAllReqs(e.target.checked)}
                  className="rounded accent-forest-700"
                />
                <span>
                  Also stamp all{' '}
                  {badgeById[editingCounseledScout.badge_id]?.name || 'badge'} requirements with{' '}
                  {editScoutDateDraft}
                </span>
              </label>
            )}

            <label className="block space-y-1 text-[11px] font-bold">
              <span className="text-[var(--ink-secondary)]">Counselor / Blue Card Notes</span>
              <input
                type="text"
                value={editScoutNotesDraft}
                onChange={(e) => setEditScoutNotesDraft(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2.5 py-1.5 text-xs font-normal"
              />
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingCounseledScout(null)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveEditedCounseledScout}
                className="px-4 py-1.5 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
              >
                Save Scout &amp; Date
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
