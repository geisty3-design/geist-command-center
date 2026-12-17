import { useMemo, useState } from 'react'
import {
  Award,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Filter,
  Lock,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  Users,
  Video,
  MapPin,
} from 'lucide-react'
import type { CouncilEvent, GuardrailRule, MbSession, MeritBadge, ScoutProgress } from '../types'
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
  }) => Promise<void>
  onUpdateProgress: (
    id: string,
    payload: Partial<Pick<ScoutProgress, 'status' | 'prereqs_done' | 'notes' | 'troop'>>
  ) => Promise<void>
  onDeleteProgress: (id: string) => Promise<void>
  onCreateCouncilEvent: (payload: Omit<CouncilEvent, 'id'>) => Promise<void>
  onDeleteCouncilEvent: (id: string) => Promise<void>
}

export function WeeklyRhythmModule({
  guardrails,
  meritBadges,
  scoutProgress,
  mbSessions,
  councilEvents,
  frontierFilterMode,
  onChangeFrontierFilter,
  onCreateSession,
  onDeleteSession,
  onCreateProgress,
  onUpdateProgress,
  onDeleteProgress,
  onCreateCouncilEvent,
  onDeleteCouncilEvent,
}: WeeklyRhythmModuleProps) {
  const [weekAnchor, setWeekAnchor] = useState<string>(todayIso())
  const weekDays = useMemo(() => getWeekDatesMonToSun(weekAnchor), [weekAnchor])

  // Booking form state — default to upcoming Monday in visible week
  const defaultMon = weekDays.find((d) => d.dow === 1)?.iso || todayIso()
  const [sessionDate, setSessionDate] = useState<string>(defaultMon)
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

  const handleAddScoutToBadge = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedBadge || !newScoutName.trim()) return
    await onCreateProgress({
      badge_id: selectedBadge.id,
      scout_name: newScoutName.trim(),
      troop: newScoutTroop.trim(),
      status: 'Counseling',
      prereqs_done: [],
      notes: newScoutNotes.trim(),
    })
    setNewScoutName('')
    setNewScoutNotes('')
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
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-gold-600 dark:text-gold-400">
            Scouting America · Hawk Mountain Council · Frontier District
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--ink-primary)] mt-0.5">
            Weekly Rhythm &amp; Merit Badge Scheduler
          </h1>
          <p className="text-sm text-[var(--ink-secondary)] mt-1">
            Protect Roundtable, Scouts night, rest, and family time while keeping all 18 Merit Badges organized.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            id="week-prev-btn"
            type="button"
            onClick={() => shiftWeek(-7)}
            className="p-2 rounded-lg surface-card hover:bg-[var(--surface-muted)] transition-colors"
            aria-label="Previous week"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            id="week-today-btn"
            type="button"
            onClick={() => setWeekAnchor(todayIso())}
            className="px-3 py-1.5 rounded-lg surface-card text-xs font-medium hover:bg-[var(--surface-muted)] transition-colors"
          >
            This Week
          </button>
          <button
            id="week-next-btn"
            type="button"
            onClick={() => shiftWeek(7)}
            className="p-2 rounded-lg surface-card hover:bg-[var(--surface-muted)] transition-colors"
            aria-label="Next week"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Section 1: Weekly Rhythm Guardrail Calendar */}
      <section aria-labelledby="weekly-rhythm-heading" className="surface-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-forest-700 dark:text-gold-400" />
            <h2 id="weekly-rhythm-heading" className="text-lg font-semibold">
              Protected Weekly Rhythm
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

        {/* 7-Day Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
          {weekDays.map((day) => {
            const rule = guardrails[day.dow]
            const isToday = day.iso === todayIso()
            const isSelected = day.iso === sessionDate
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
                className={`rounded-xl p-3 border text-left transition-all cursor-pointer flex flex-col justify-between min-h-[146px] ${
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

                  {/* Scheduled items on this date */}
                  <div className="mt-2.5 space-y-1.5">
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

        {/* Merit Badge Session Booking Form + Upcoming List */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-3 border-t border-[var(--border-subtle)]">
          <form onSubmit={handleBookSession} className="lg:col-span-7 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                Book Merit Badge Counseling Session
              </h3>
              <span className="text-xs text-[var(--ink-secondary)]">
                Selected: <strong className="text-[var(--ink-primary)]">{selectedDow >= 0 ? WEEKDAY_NAMES[selectedDow] : '—'}</strong>
              </span>
            </div>

            {/* Live guardrail indicator for chosen date */}
            {selectedGuardrail && (
              <div
                id="selected-day-guardrail-banner"
                className={`rounded-xl px-3.5 py-2.5 text-xs flex items-start gap-2.5 border ${
                  selectedGuardrail.allowed
                    ? 'bg-forest-50 border-forest-200 text-forest-800 dark:bg-forest-900/40 dark:border-forest-700 dark:text-forest-100'
                    : 'bg-amber-50 border-amber-300 text-amber-950 dark:bg-amber-950/40 dark:border-amber-700/60 dark:text-amber-200'
                }`}
              >
                {selectedGuardrail.allowed ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-forest-700 dark:text-forest-400" />
                ) : (
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
                )}
                <div>
                  <span className="font-semibold">{selectedGuardrail.label}: </span>
                  {selectedGuardrail.reason}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-forest-600"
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
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-forest-600"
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
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-forest-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-forest-600"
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
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-forest-600"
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
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-forest-600"
                >
                  <option value="Virtual">Virtual (Parent/Buddy CC’d)</option>
                  <option value="In-Person">In-Person (Two-Deep / Public)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-forest-600"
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
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-forest-600"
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
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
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
                  Schedule Merit Badge Session
                </>
              )}
            </button>
          </form>

          {/* Upcoming Booked Sessions */}
          <div className="lg:col-span-5 space-y-2.5">
            <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
              Scheduled Counseling Sessions ({mbSessions.length})
            </h3>
            {mbSessions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-5 text-center text-xs text-[var(--ink-secondary)]">
                No Merit Badge sessions scheduled yet. Pick a Monday, Tuesday, or Saturday to book one.
              </div>
            ) : (
              <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                {mbSessions.map((s) => (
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
                    <button
                      type="button"
                      onClick={() => onDeleteSession(s.id)}
                      title="Cancel session"
                      className="p-1.5 rounded-lg text-[var(--ink-secondary)] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Section 2: Hawk Mountain Council Event Filter */}
      <section aria-labelledby="council-events-heading" className="surface-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-gold-600 dark:text-gold-400" />
              <h2 id="council-events-heading" className="text-lg font-semibold">
                Hawk Mountain Council Events
              </h2>
            </div>
            <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
              Promotes Frontier District events for your Unit Commissioner &amp; Roundtable roles while quieting outside districts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
        <div className="space-y-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-forest-700 dark:text-gold-400">
            Active Focus — Frontier District ({frontierEvents.length})
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {frontierEvents.map((ev) => (
              <div
                key={ev.id}
                className="rounded-xl p-3.5 bg-forest-50/90 dark:bg-forest-900/45 border border-forest-200 dark:border-forest-700 flex flex-col justify-between gap-2"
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
            ))}
          </div>
        </div>

        {/* Outside Frontier District Events */}
        {otherCouncilEvents.length > 0 && (
          <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
            {frontierFilterMode === 'collapse' ? (
              <div>
                <button
                  id="expand-collapsed-council-btn"
                  type="button"
                  onClick={() => setShowCollapsedOthers((v) => !v)}
                  className="w-full flex items-center justify-between px-3.5 py-2 rounded-xl bg-[var(--surface-muted)] text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors"
                >
                  <span>
                    {otherCouncilEvents.length} outside-Frontier council events collapsed to keep your schedule clear
                  </span>
                  {showCollapsedOthers ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {showCollapsedOthers && (
                  <div className="mt-2 grid grid-cols-1 md:grid-cols-3 gap-2.5 opacity-70">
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
                  className={`grid grid-cols-1 md:grid-cols-3 gap-2.5 transition-opacity ${
                    frontierFilterMode === 'dim' ? 'opacity-50 hover:opacity-85' : 'opacity-100'
                  }`}
                >
                  {otherCouncilEvents.map((ev) => (
                    <div key={ev.id} className="rounded-xl p-3 surface-muted flex items-start justify-between gap-2">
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
      </section>

      {/* Section 3: 18 Pre-loaded Merit Badges & Scout Progress */}
      <section aria-labelledby="merit-badges-heading" className="surface-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-forest-700 dark:text-gold-400" />
              <h2 id="merit-badges-heading" className="text-lg font-semibold">
                My 18 Merit Badges &amp; Scout Progress
              </h2>
            </div>
            <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
              Select any badge to inspect prerequisites and track individual Scouts.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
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
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* 18-Badge Grid */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[520px] overflow-y-auto pr-1">
            {filteredBadges.map((b) => {
              const count = scoutProgress.filter((p) => p.badge_id === b.id).length
              const isSelected = selectedBadge?.id === b.id
              return (
                <button
                  key={b.id}
                  id={`badge-card-${b.id}`}
                  type="button"
                  onClick={() => setSelectedBadgeId(b.id)}
                  className={`text-left rounded-xl p-3 border transition-all ${
                    isSelected
                      ? 'bg-forest-800 text-white border-forest-800 shadow-sm'
                      : 'bg-[var(--surface-card)] border-[var(--border-subtle)] hover:border-forest-600'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold leading-snug">{b.name}</span>
                    {b.is_eagle && (
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md shrink-0 ${
                          isSelected
                            ? 'bg-gold-400 text-forest-950'
                            : 'bg-gold-100 text-gold-700 dark:bg-gold-700/30 dark:text-gold-300'
                        }`}
                      >
                        Eagle
                      </span>
                    )}
                  </div>
                  <div
                    className={`mt-1.5 flex items-center justify-between text-[11px] ${
                      isSelected ? 'text-forest-100/90' : 'text-[var(--ink-secondary)]'
                    }`}
                  >
                    <span>{b.category}</span>
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Users className="w-3 h-3" />
                      {count}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>

          {/* Selected Badge Prerequisites & Scout Tracker */}
          {selectedBadge && (
            <div className="lg:col-span-5 rounded-2xl surface-muted p-4 space-y-4">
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
                    {selectedBadgeScouts.map((sp) => (
                      <div
                        key={sp.id}
                        className="rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-3 space-y-2"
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
                              onChange={(e) =>
                                onUpdateProgress(sp.id, {
                                  status: e.target.value as ScoutProgress['status'],
                                })
                              }
                              className="text-[11px] rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2 py-1"
                            >
                              <option value="Counseling">Counseling</option>
                              <option value="Prereqs In Progress">Prereqs In Progress</option>
                              <option value="Blue Card Ready">Blue Card Ready</option>
                              <option value="Completed">Completed</option>
                            </select>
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
                      </div>
                    ))}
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
      </section>
    </div>
  )
}
