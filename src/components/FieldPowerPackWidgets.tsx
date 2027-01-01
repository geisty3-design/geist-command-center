import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  Check,
  ChevronDown,
  ChevronUp,
  Cloud,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  LocateFixed,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Square,
  Trash2,
  Trophy,
  Volume2,
  X,
} from 'lucide-react'
import type {
  BootstrapData,
  Clinic,
  ClinicPlaybook,
  CommissionerLog,
  CredentialItem,
  MeritBadge,
  ScoutProgress,
  Shift,
  TabId,
  TimeEntry,
} from '../types'
import {
  ClinicPhotoAttachmentWebStrip,
  ShareScoreboardCardButton,
  shareOrDownloadScoreboardBroadcastPng,
} from './Wave5VisualSuite'
import { summarizeReimbursementScope } from './Wave7FlagshipSuite'
import {
  DEFAULT_CHAD_PS5_LIBRARY,
  PLAYSTATION_LIBRARY_KEY,
  type PlayStationGameEntryWeb,
} from './Version66FlagshipSuite'
import {
  DEFAULT_DEDUCTION_MILES,
  DEFAULT_RATE_PER_MILE,
  formatTime12h,
  formatUsd,
  getDayOfWeek,
  isClinicReimbursable,
  isTimeEntryActive,
  todayIso,
} from '../utils/date'
import type { WebGoogleCalendarEvent } from '../utils/googleMultiAccount'
import {
  ARRIVAL_RADIUS_MILES,
  DEPARTURE_RADIUS_MILES,
  type CommuteWeatherReport,
  type NearbyClinicMatch,
  buildMileageExpenseCsv,
  buildTimesheetCsv,
  buildYptBlueCardMessage,
  downloadCsvFile,
  estimateGrossPay,
  evaluateCredentialExpiration,
  fetchCommuteWeather,
  findNearestClinic,
} from '../utils/fieldPowerPack'

// ============================================================================
// 0. REUSABLE PROGRESSIVE-DISCLOSURE COLLAPSIBLE SECTION CARD
// ============================================================================

export function CollapsibleSection({
  id,
  title,
  subtitle,
  badge,
  icon,
  defaultOpen = false,
  className = '',
  children,
}: {
  id?: string
  title: string
  subtitle?: string
  badge?: string
  icon?: ReactNode
  defaultOpen?: boolean
  className?: string
  children: ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section id={id} className={`surface-card rounded-3xl overflow-hidden transition-shadow ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full text-left px-6 py-5 flex items-center justify-between gap-4 hover:bg-[var(--surface-muted)]/55 transition-colors"
      >
        <div className="flex items-center gap-3.5 min-w-0">
          {icon && (
            <div className="w-10 h-10 rounded-2xl bg-[var(--surface-muted)] flex items-center justify-center shrink-0">
              {icon}
            </div>
          )}
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-semibold text-[var(--ink-primary)] truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs sm:text-sm text-[var(--ink-secondary)] mt-0.5 truncate">
                {subtitle}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          {badge && (
            <span className="px-2.5 py-1 rounded-full bg-gold-100 text-forest-950 dark:bg-gold-500/25 dark:text-gold-300 text-xs font-semibold">
              {badge}
            </span>
          )}
          <span className="w-8 h-8 rounded-full bg-[var(--surface-muted)] flex items-center justify-center text-[var(--ink-secondary)]">
            {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </div>
      </button>

      {open && (
        <div className="px-6 pb-6 pt-4 border-t border-[var(--border-subtle)]/70 space-y-4">
          {children}
        </div>
      )}
    </section>
  )
}

// ============================================================================
// 1. GLOBAL COMMAND SPOTLIGHT SEARCH MODAL (Ctrl+K / ⌘K)
// ============================================================================

export function GlobalCommandSearchModal({
  data,
  googleEvents,
  onNavigateTab,
  onClose,
}: {
  data: BootstrapData
  googleEvents: WebGoogleCalendarEvent[]
  onNavigateTab: (tab: TabId) => void
  onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const playbookMap = useMemo(
    () => Object.fromEntries((data.clinicPlaybooks || []).map((p) => [p.clinic_id, p])),
    [data.clinicPlaybooks]
  )

  const hits = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return []
    const out: { category: string; title: string; subtitle: string; tab: TabId }[] = []

    for (const c of data.clinics) {
      const pb = playbookMap[c.id]
      const blob = `${c.name} ${c.address} ${c.route_note} ${pb?.door_codes || ''} ${pb?.lunch_spot || ''} ${pb?.provider_prefs || ''}`.toLowerCase()
      if (blob.includes(q)) {
        out.push({
          category: 'Clinic Directory',
          title: c.name,
          subtitle: `${(c.one_way_miles * 2).toFixed(1)} mi RT · ${
            isClinicReimbursable(c.id) ? 'Eligible Reimb' : '$0.00 Home Office'
          }${pb ? ' · Has Site Playbook' : ''}`,
          tab: 'work',
        })
      }
    }

    for (const b of data.meritBadges) {
      if (`${b.name} ${b.category} ${b.notes}`.toLowerCase().includes(q)) {
        out.push({
          category: b.is_eagle ? 'Eagle Merit Badge' : 'Merit Badge',
          title: b.name,
          subtitle: b.category,
          tab: 'scouting',
        })
      }
    }

    for (const ev of googleEvents) {
      if (`${ev.title} ${ev.calendarName} ${ev.location}`.toLowerCase().includes(q)) {
        out.push({
          category: 'Google Calendar',
          title: ev.title,
          subtitle: `${ev.dateIso} · ${ev.timeLabel} · ${ev.calendarName}`,
          tab: 'calendar',
        })
      }
    }

    for (const f of data.familyItems) {
      if (`${f.title} ${f.lane} ${f.subtag} ${f.notes}`.toLowerCase().includes(q)) {
        out.push({
          category: `Family Hub (${f.lane})`,
          title: f.title,
          subtitle: `${f.due_date || 'Anytime'} · ${f.subtag}`,
          tab: 'family',
        })
      }
    }

    for (const cr of data.credentials || []) {
      if (`${cr.title} ${cr.category} ${cr.notes}`.toLowerCase().includes(q)) {
        out.push({
          category: 'Credential Vault',
          title: cr.title,
          subtitle: `Exp: ${cr.expiration_date || 'Not set'}`,
          tab: 'work',
        })
      }
    }

    for (const j of data.journalEntries) {
      const blob = `${j.entry_date} ${j.prompt_1} ${j.prompt_2} ${j.prompt_3} ${j.prompt_4} ${j.prompt_5}`.toLowerCase()
      if (blob.includes(q)) {
        out.push({
          category: 'Anchor Journal',
          title: `${j.entry_date} (${j.mode})`,
          subtitle: (j.prompt_1 || j.prompt_2).slice(0, 80),
          tab: 'journal',
        })
      }
    }

    let ps5Games: PlayStationGameEntryWeb[] = DEFAULT_CHAD_PS5_LIBRARY
    try {
      const parsed = JSON.parse(data.settings?.[PLAYSTATION_LIBRARY_KEY] || 'null')
      const arr = Array.isArray(parsed?.games) ? parsed.games : Array.isArray(parsed) ? parsed : null
      if (arr && arr.length > 0) ps5Games = arr
    } catch {
      // fallback to defaults
    }
    for (const g of ps5Games) {
      const blob = `${g.title} ${g.franchiseTag} ${g.playStatus} ${g.modeOrStatBadge} ${g.currentObjectiveNote}`.toLowerCase()
      if (blob.includes(q) || 'playstation ps5'.includes(q)) {
        out.push({
          category: `PlayStation · ${g.playStatus}`,
          title: `🎮 ${g.title}`,
          subtitle: `${g.completionPct}% · ${(g.modeOrStatBadge || g.currentObjectiveNote).slice(0, 70)}`,
          tab: 'playstation',
        })
      }
    }

    return out.slice(0, 25)
  }, [query, data, googleEvents, playbookMap])

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-start justify-center p-4 pt-16">
      <div className="surface-card rounded-2xl w-full max-w-2xl p-4 sm:p-5 shadow-xl space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 text-forest-700 dark:text-gold-400" />
            <h2 className="text-base font-semibold">Command Spotlight Search</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <input
          type="text"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search 51 clinics, door codes, Merit Badges, Google Calendar, family, journal..."
          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-forest-600"
        />

        <div className="max-h-80 overflow-y-auto space-y-2 pr-1">
          {!query.trim() ? (
            <p className="text-xs text-[var(--ink-secondary)] py-3">
              Tip: Press <kbd className="px-1.5 py-0.5 rounded bg-[var(--surface-muted)] font-mono">Ctrl+K</kbd> /{' '}
              <kbd className="px-1.5 py-0.5 rounded bg-[var(--surface-muted)] font-mono">⌘K</kbd> anytime to jump to any clinic, badge, calendar event, or note.
            </p>
          ) : hits.length === 0 ? (
            <p className="text-xs text-[var(--ink-secondary)] py-3">No matches for &ldquo;{query}&rdquo;.</p>
          ) : (
            hits.map((h, i) => (
              <button
                key={`${h.category}-${h.title}-${i}`}
                type="button"
                onClick={() => {
                  onNavigateTab(h.tab)
                  onClose()
                }}
                className="w-full text-left rounded-xl surface-muted hover:bg-forest-50 dark:hover:bg-forest-900/40 p-3 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[var(--ink-primary)]">{h.title}</span>
                  <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-gold-100 text-forest-950 dark:bg-gold-500/25 dark:text-gold-300">
                    {h.category}
                  </span>
                </div>
                {h.subtitle && (
                  <p className="text-xs text-[var(--ink-secondary)] mt-0.5 truncate">{h.subtitle}</p>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  )
}

// ============================================================================
// 2. BIRDSBORO COMMUTE WEATHER & HANDS-FREE VOICE BRIEFING (HQ Tab)
// ============================================================================

export function WeatherAndVoiceBriefingCard({
  data,
  googleEvents,
}: {
  data: BootstrapData
  googleEvents: WebGoogleCalendarEvent[]
}) {
  const today = todayIso()
  const todayDow = getDayOfWeek(today)
  const guardrail = todayDow >= 0 ? data.guardrails[todayDow] : undefined
  const todayShift = useMemo(() => data.shifts.find((s) => s.date === today), [data.shifts, today])
  const nextShift = useMemo(
    () => data.shifts.filter((s) => s.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0],
    [data.shifts, today]
  )
  const activePunch = useMemo(
    () => (data.timeEntries || []).find((e) => isTimeEntryActive(e)),
    [data.timeEntries]
  )
  const clinicMap = useMemo(
    () => Object.fromEntries(data.clinics.map((c) => [c.id, c])),
    [data.clinics]
  )

  const targetClinicId = activePunch?.clinic_id || todayShift?.clinic_id || nextShift?.clinic_id
  const targetClinicName = targetClinicId ? clinicMap[targetClinicId]?.name || targetClinicId : undefined

  const [weather, setWeather] = useState<CommuteWeatherReport | null>(null)
  const [loadingWx, setLoadingWx] = useState(false)
  const [speaking, setSpeaking] = useState(false)

  const loadWeather = async () => {
    setLoadingWx(true)
    try {
      const rep = await fetchCommuteWeather(targetClinicId, targetClinicName)
      if (rep) setWeather(rep)
    } finally {
      setLoadingWx(false)
    }
  }

  useEffect(() => {
    void loadWeather()
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetClinicId])

  const handleToggleVoice = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    if (speaking) {
      window.speechSynthesis.cancel()
      setSpeaking(false)
      return
    }
    const shiftText = todayShift
      ? `You are scheduled at Dermatology Partners ${clinicMap[todayShift.clinic_id]?.name || todayShift.clinic_id} from ${formatTime12h(todayShift.start_time)} to ${formatTime12h(todayShift.end_time)}. Leave Birdsboro by ${formatTime12h(todayShift.leave_by)}.`
      : 'No clinic shift is logged for today.'
    const wxText = weather
      ? `Birdsboro weather is ${weather.homeWeather.tempFahrenheit} degrees with ${weather.homeWeather.conditionLabel}.${
          weather.clinicWeather
            ? ` At ${weather.clinicWeather.locationLabel}, ${weather.clinicWeather.tempFahrenheit} degrees and ${weather.clinicWeather.conditionLabel}.`
            : ''
        } ${weather.advisoryText}`
      : ''
    const calCount = googleEvents.filter((e) => e.dateIso === today).length
    const script = `Good day. Today is ${today}. Weekly Rhythm status: ${guardrail?.label || 'Active'}. ${shiftText} ${wxText} You have ${calCount} Google Calendar event${calCount === 1 ? '' : 's'} today.`

    const utter = new SpeechSynthesisUtterance(script)
    utter.onend = () => setSpeaking(false)
    utter.onerror = () => setSpeaking(false)
    setSpeaking(true)
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(utter)
  }

  return (
    <CollapsibleSection
      title="Birdsboro Commute Weather & Audio Briefing"
      subtitle={
        weather
          ? `Birdsboro ${weather.homeWeather.tempFahrenheit}°F (${weather.homeWeather.conditionLabel}) · Hands-free voice briefing`
          : 'Live 19508 forecast & hands-free voice briefing'
      }
      badge={speaking ? 'Speaking' : weather ? `${weather.homeWeather.tempFahrenheit}°F` : 'Audio'}
      icon={<Cloud className="w-5 h-5 text-forest-700 dark:text-gold-400" />}
      defaultOpen={false}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[var(--ink-secondary)]">
          {weather ? `Updated ${weather.fetchedAtLabel} · Live road buffer check` : 'Checking free Open-Meteo commute conditions...'}
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadWeather}
            disabled={loadingWx}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-medium hover:bg-[var(--surface-muted)]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingWx ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleToggleVoice}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
              speaking
                ? 'bg-red-600 hover:bg-red-700 text-white'
                : 'bg-forest-800 hover:bg-forest-700 text-white'
            }`}
          >
            {speaking ? <Square className="w-3.5 h-3.5 fill-current" /> : <Volume2 className="w-3.5 h-3.5 text-gold-300" />}
            {speaking ? 'Stop Briefing' : 'Read Audio Briefing'}
          </button>
        </div>
      </div>

      {weather && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl surface-muted p-4">
            <p className="text-[11px] uppercase tracking-wider font-semibold text-[var(--ink-secondary)]">
              Birdsboro (19508)
            </p>
            <p className="text-base font-bold mt-1">
              {weather.homeWeather.tempFahrenheit}°F · {weather.homeWeather.conditionLabel}
            </p>
            <p className="text-xs text-[var(--ink-secondary)] mt-0.5">Wind {weather.homeWeather.windMph} mph</p>
          </div>
          {weather.clinicWeather && (
            <div className="rounded-2xl surface-muted p-4">
              <p className="text-[11px] uppercase tracking-wider font-semibold text-[var(--ink-secondary)]">
                {weather.clinicWeather.locationLabel}
              </p>
              <p className="text-base font-bold mt-1">
                {weather.clinicWeather.tempFahrenheit}°F · {weather.clinicWeather.conditionLabel}
              </p>
              <p className="text-xs text-[var(--ink-secondary)] mt-0.5">Wind {weather.clinicWeather.windMph} mph</p>
            </div>
          )}
          <div
            className={`rounded-2xl p-4 ${
              weather.recommendedExtraBufferMinutes > 0
                ? 'bg-gold-100 dark:bg-gold-500/20 border border-gold-400'
                : 'surface-muted'
            }`}
          >
            <p className="text-[11px] uppercase tracking-wider font-semibold text-[var(--ink-secondary)]">
              Commute Buffer Guidance
            </p>
            <p className="text-xs font-medium text-[var(--ink-primary)] mt-1">{weather.advisoryText}</p>
          </div>
        </div>
      )}
    </CollapsibleSection>
  )
}

// ============================================================================
// 3. GPS CLINIC ARRIVAL / DEPARTURE RADAR (Time Clock Tab)
// ============================================================================

export function GpsClinicRadarBanner({
  clinics,
  activeEntry,
  onClockInClinic,
  onClockOutActive,
}: {
  clinics: Clinic[]
  activeEntry: TimeEntry | null
  onClockInClinic: (clinicId: string) => void
  onClockOutActive: () => void
}) {
  const [match, setMatch] = useState<NearbyClinicMatch | null>(null)
  const [status, setStatus] = useState('')

  const handleCheckGps = () => {
    if (!navigator.geolocation) {
      setStatus('Geolocation is not supported in this browser.')
      return
    }
    setStatus('Checking GPS against 51 Dermatology Partners locations...')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nearest = findNearestClinic(pos.coords.latitude, pos.coords.longitude, clinics)
        setMatch(nearest)
        setStatus('')
      },
      () => {
        setStatus('Location permission declined — you can still select any clinic manually.')
      },
      { enableHighAccuracy: true, timeout: 8000 }
    )
  }

  const arrivedNear = match && match.distanceMiles <= ARRIVAL_RADIUS_MILES
  const departedActive =
    activeEntry &&
    activeEntry.clinic_id !== 'admin' &&
    match &&
    (match.clinicId !== activeEntry.clinic_id || match.distanceMiles >= DEPARTURE_RADIUS_MILES)

  return (
    <section className="surface-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        <LocateFixed className="w-4 h-4 text-forest-700 dark:text-gold-400 shrink-0" />
        <div>
          <h3 className="text-sm font-semibold">GPS Clinic Arrival / Departure Radar</h3>
          <p className="text-xs text-[var(--ink-secondary)]">
            {status ||
              (match
                ? `Nearest office: ${match.clinicName} (${match.distanceMiles.toFixed(2)} mi away)`
                : '1-tap on-device proximity check across all 51 PA/DE/MD clinics (100% private)')}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {!activeEntry && arrivedNear && match && (
          <button
            type="button"
            onClick={() => onClockInClinic(match.clinicId)}
            className="px-3.5 py-1.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-forest-950 text-xs font-bold"
          >
            Arrived at {match.clinicName} — Clock In Now
          </button>
        )}
        {departedActive && (
          <button
            type="button"
            onClick={onClockOutActive}
            className="px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
          >
            Departed Clinic — Clock Out &amp; Log Miles
          </button>
        )}
        <button
          type="button"
          onClick={handleCheckGps}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold hover:bg-[var(--surface-muted)]"
        >
          <LocateFixed className="w-3.5 h-3.5" />
          Check Nearby Clinic
        </button>
      </div>
    </section>
  )
}

// ============================================================================
// 4. CLINIC SITE PLAYBOOK & NIGHT-BEFORE SHIFT PACK CHECKLIST
// ============================================================================

const DEFAULT_GEAR = [
  'Scrubs & Jacket',
  'DP ID Badge',
  'Stethoscope / Penlight',
  'Phone Charger',
  'Packed Lunch & Water',
]

export function ClinicSitePlaybookAndGearCard({
  clinic,
  playbook,
  settings,
  onSavePlaybook,
  onSaveSettings,
}: {
  clinic?: Clinic
  playbook?: ClinicPlaybook
  settings: Record<string, string>
  onSavePlaybook: (clinicId: string, payload: Omit<ClinicPlaybook, 'clinic_id' | 'updated_at_ms'>) => Promise<void>
  onSaveSettings?: (patch: Record<string, string>) => Promise<void>
}) {
  const [editing, setEditing] = useState(false)
  const [doorCodes, setDoorCodes] = useState(playbook?.door_codes || '')
  const [parkingNote, setParkingNote] = useState(playbook?.parking_note || '')
  const [providerPrefs, setProviderPrefs] = useState(playbook?.provider_prefs || '')
  const [wifiInfo, setWifiInfo] = useState(playbook?.wifi_info || '')
  const [lunchSpot, setLunchSpot] = useState(playbook?.lunch_spot || '')
  const [notes, setNotes] = useState(playbook?.notes || '')

  useEffect(() => {
    setDoorCodes(playbook?.door_codes || '')
    setParkingNote(playbook?.parking_note || '')
    setProviderPrefs(playbook?.provider_prefs || '')
    setWifiInfo(playbook?.wifi_info || '')
    setLunchSpot(playbook?.lunch_spot || '')
    setNotes(playbook?.notes || '')
  }, [clinic?.id, playbook])

  if (!clinic) return null

  const hasContent = Boolean(
    playbook &&
      (playbook.door_codes ||
        playbook.parking_note ||
        playbook.provider_prefs ||
        playbook.wifi_info ||
        playbook.lunch_spot ||
        playbook.notes)
  )

  const checkedSet = new Set(
    (settings.shiftPackReadyPipe || '').split('||').filter(Boolean)
  )

  const toggleGear = async (item: string) => {
    if (!onSaveSettings) return
    const next = new Set(checkedSet)
    if (next.has(item)) next.delete(item)
    else next.add(item)
    await onSaveSettings({ shiftPackReadyPipe: Array.from(next).join('||') })
  }

  return (
    <CollapsibleSection
      title={`Site Playbook · ${clinic.name}`}
      subtitle={`Door/restroom codes, staff parking, provider prefs & shift pack (${checkedSet.size}/${DEFAULT_GEAR.length})`}
      badge={hasContent ? 'Notes Saved' : `Pack ${checkedSet.size}/${DEFAULT_GEAR.length}`}
      icon={<Edit3 className="w-4 h-4 text-forest-700 dark:text-gold-400" />}
      defaultOpen={false}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[var(--ink-secondary)]">
          Door/restroom codes, staff parking, provider setup preferences &amp; nearby lunch notes
        </p>
        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold hover:bg-[var(--surface-muted)]"
        >
          <Edit3 className="w-3.5 h-3.5" />
          {editing ? 'Close Editor' : hasContent ? 'Edit Playbook' : 'Add Site Notes'}
        </button>
      </div>

      {editing ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            await onSavePlaybook(clinic.id, {
              door_codes: doorCodes,
              parking_note: parkingNote,
              provider_prefs: providerPrefs,
              wifi_info: wifiInfo,
              lunch_spot: lunchSpot,
              notes,
            })
            setEditing(false)
          }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
        >
          <input
            type="text"
            value={doorCodes}
            onChange={(e) => setDoorCodes(e.target.value)}
            placeholder="Door / Alarm / Restroom Codes"
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={parkingNote}
            onChange={(e) => setParkingNote(e.target.value)}
            placeholder="Staff Parking / Entrance"
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={providerPrefs}
            onChange={(e) => setProviderPrefs(e.target.value)}
            placeholder="Provider / Mohs Rooming Preferences"
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={wifiInfo}
            onChange={(e) => setWifiInfo(e.target.value)}
            placeholder="Wi-Fi Network / Password"
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={lunchSpot}
            onChange={(e) => setLunchSpot(e.target.value)}
            placeholder="Best Nearby Lunch / Coffee Spot"
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Other building notes"
              className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-lg bg-forest-800 hover:bg-forest-700 text-white text-xs font-semibold"
            >
              Save
            </button>
          </div>
        </form>
      ) : hasContent && playbook ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {playbook.door_codes && (
            <div className="rounded-xl surface-muted p-3">
              <span className="font-semibold text-[var(--ink-secondary)]">Codes: </span>
              <span className="font-mono font-bold">{playbook.door_codes}</span>
            </div>
          )}
          {playbook.parking_note && (
            <div className="rounded-xl surface-muted p-3">
              <span className="font-semibold text-[var(--ink-secondary)]">Parking: </span>
              <span>{playbook.parking_note}</span>
            </div>
          )}
          {playbook.provider_prefs && (
            <div className="rounded-xl surface-muted p-3">
              <span className="font-semibold text-[var(--ink-secondary)]">Providers: </span>
              <span>{playbook.provider_prefs}</span>
            </div>
          )}
          {playbook.wifi_info && (
            <div className="rounded-xl surface-muted p-3">
              <span className="font-semibold text-[var(--ink-secondary)]">Wi-Fi: </span>
              <span className="font-mono">{playbook.wifi_info}</span>
            </div>
          )}
          {playbook.lunch_spot && (
            <div className="rounded-xl surface-muted p-3">
              <span className="font-semibold text-[var(--ink-secondary)]">Lunch: </span>
              <span>{playbook.lunch_spot}</span>
            </div>
          )}
          {playbook.notes && (
            <div className="rounded-xl surface-muted p-3">
              <span className="font-semibold text-[var(--ink-secondary)]">Notes: </span>
              <span>{playbook.notes}</span>
            </div>
          )}
        </div>
      ) : (
        <p className="text-xs text-[var(--ink-secondary)]">
          No site notes saved for {clinic.name} yet — click Add Site Notes to store door codes, parking, or provider setup quirks so they appear automatically whenever you clock in here.
        </p>
      )}

      {onSaveSettings && (
        <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold mr-1">
              Shift Pack ({checkedSet.size}/{DEFAULT_GEAR.length}):
            </span>
            {DEFAULT_GEAR.map((g) => {
              const done = checkedSet.has(g)
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => toggleGear(g)}
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                    done
                      ? 'bg-forest-800 text-white'
                      : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {done && <Check className="w-3 h-3 text-gold-300" />}
                  {g}
                </button>
              )
            })}
          </div>
          {checkedSet.size > 0 && (
            <button
              type="button"
              onClick={() => onSaveSettings({ shiftPackReadyPipe: '' })}
              className="text-xs text-[var(--ink-secondary)] hover:underline"
            >
              Reset Pack
            </button>
          )}
        </div>
      )}

      <ClinicPhotoAttachmentWebStrip clinicId={clinic.id} clinicName={clinic.name} />
    </CollapsibleSection>
  )
}

// ============================================================================
// 5. CREDENTIALS, YPT & CEU RENEWAL VAULT (Clinic Tab)
// ============================================================================

export function CredentialsAndCeuVaultCard({
  credentials,
  onSaveCredential,
  onDeleteCredential,
}: {
  credentials: CredentialItem[]
  onSaveCredential: (payload: Omit<CredentialItem, 'id'> & { id?: string }) => Promise<void>
  onDeleteCredential: (id: string) => Promise<void>
}) {
  const [editing, setEditing] = useState<CredentialItem | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<'Clinical' | 'Scouting'>('Clinical')
  const [credNum, setCredNum] = useState('')
  const [expDate, setExpDate] = useState('')
  const [ceuEarned, setCeuEarned] = useState(0)
  const [ceuTarget, setCeuTarget] = useState(0)
  const [refUrl, setRefUrl] = useState('')
  const [notes, setNotes] = useState('')

  const openEditor = (item?: CredentialItem) => {
    setEditing(item || null)
    setTitle(item?.title || '')
    setCategory(item?.category || 'Clinical')
    setCredNum(item?.credential_number || '')
    setExpDate(item?.expiration_date || '')
    setCeuEarned(item?.ceu_earned || 0)
    setCeuTarget(item?.ceu_target || 0)
    setRefUrl(item?.reference_url || '')
    setNotes(item?.notes || '')
    setShowForm(true)
  }

  return (
    <CollapsibleSection
      title="CCMA, BLS & Scouting YPT Renewal Vault"
      subtitle="Certification expirations, Youth Protection countdowns & continuing education (CEU) credits"
      badge={`${credentials.length} tracked`}
      icon={<Shield className="w-4 h-4 text-forest-700 dark:text-gold-400" />}
      defaultOpen={false}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[var(--ink-secondary)]">
          Track renewal dates, member IDs, and CEU progress
        </p>
        <button
          type="button"
          onClick={() => openEditor()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-semibold"
        >
          <Plus className="w-3.5 h-3.5 text-gold-300" />
          Add Credential
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (!title.trim()) return
            await onSaveCredential({
              id: editing?.id,
              title,
              category,
              credential_number: credNum,
              expiration_date: expDate,
              ceu_earned: Number(ceuEarned) || 0,
              ceu_target: Number(ceuTarget) || 0,
              reference_url: refUrl,
              notes,
            })
            setShowForm(false)
          }}
          className="rounded-xl surface-muted p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
        >
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Credential Title"
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as 'Clinical' | 'Scouting')}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
          >
            <option value="Clinical">Clinical / CCMA</option>
            <option value="Scouting">Scouting America</option>
          </select>
          <input
            type="date"
            value={expDate}
            onChange={(e) => setExpDate(e.target.value)}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
          />
          <input
            type="text"
            value={credNum}
            onChange={(e) => setCredNum(e.target.value)}
            placeholder="Cert / Member ID (optional)"
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
          />
          <input
            type="number"
            step="0.5"
            min="0"
            value={ceuEarned}
            onChange={(e) => setCeuEarned(Number(e.target.value))}
            placeholder="CEUs Earned"
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs font-mono"
          />
          <input
            type="number"
            step="0.5"
            min="0"
            value={ceuTarget}
            onChange={(e) => setCeuTarget(Number(e.target.value))}
            placeholder="CEU Target"
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs font-mono"
          />
          <input
            type="url"
            value={refUrl}
            onChange={(e) => setRefUrl(e.target.value)}
            placeholder="Drive Card Link (optional)"
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 py-1.5 px-3 rounded-lg bg-forest-800 text-white text-xs font-semibold"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="py-1.5 px-2.5 rounded-lg border border-[var(--border-subtle)] text-xs"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {credentials.map((cred) => {
          const ev = evaluateCredentialExpiration(cred.expiration_date)
          const pillStyle =
            ev.status === 'valid'
              ? 'bg-emerald-500 text-forest-950'
              : ev.status === 'due_soon'
                ? 'bg-gold-500 text-forest-950'
                : ev.status === 'expired'
                  ? 'bg-red-600 text-white'
                  : 'bg-[var(--surface-card)] text-[var(--ink-secondary)]'
          const pct =
            cred.ceu_target > 0
              ? Math.min(100, Math.round((cred.ceu_earned / cred.ceu_target) * 100))
              : 0

          return (
            <div key={cred.id} className="rounded-2xl surface-muted p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-sm font-semibold text-[var(--ink-primary)]">{cred.title}</span>
                  <p className="text-[11px] font-mono text-[var(--ink-secondary)]">
                    {cred.category}
                    {cred.credential_number ? ` · #${cred.credential_number}` : ''}
                    {cred.expiration_date ? ` · Exp ${cred.expiration_date}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${pillStyle}`}>
                    {ev.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => openEditor(cred)}
                    className="p-1 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                    title="Edit credential"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteCredential(cred.id)}
                    className="p-1 text-[var(--ink-secondary)] hover:text-red-600"
                    title="Delete credential"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {cred.ceu_target > 0 && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono">
                      CEUs: {cred.ceu_earned.toFixed(1)} / {cred.ceu_target.toFixed(1)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onSaveCredential({
                          ...cred,
                          ceu_earned: Number((cred.ceu_earned + 1).toFixed(1)),
                        })
                      }
                      className="text-forest-700 dark:text-gold-300 font-semibold hover:underline"
                    >
                      +1.0 CEU
                    </button>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--surface-card)] overflow-hidden">
                    <div className="h-full rounded-full bg-forest-700" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              )}

              {cred.reference_url && (
                <a
                  href={cred.reference_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-forest-700 dark:text-gold-300 hover:underline"
                >
                  Open Card / Certificate
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          )
        })}
      </div>
    </CollapsibleSection>
  )
}

// ============================================================================
// 6. PAYCHECK & MILEAGE AUDIT + 1-TAP CSV EXPORT (Time Clock Tab)
// ============================================================================

export function PaycheckAndCsvExportCard({
  scopedEntries,
  scopedRegularHours,
  scopedOvertimeHours,
  shifts,
  clinics,
  settings,
  scopeStartIso,
  scopeEndIso,
  onSaveSettings,
}: {
  scopedEntries: TimeEntry[]
  scopedRegularHours: number
  scopedOvertimeHours: number
  shifts: Shift[]
  clinics: Clinic[]
  settings: Record<string, string>
  scopeStartIso?: string
  scopeEndIso?: string
  onSaveSettings?: (patch: Record<string, string>) => Promise<void>
}) {
  const clinicMap = useMemo(
    () => Object.fromEntries(clinics.map((c) => [c.id, c])),
    [clinics]
  )
  const clinicLabel = (cid: string) =>
    cid === 'admin' ? 'Admin / Training' : clinicMap[cid]?.name || cid

  const savedRate = Number(settings.ccmaHourlyRateUsd || settings.hourlyPayRate || 21.96) || 21.96
  const savedMult = Number(settings.overtimeMultiplier || 1.5)
  const [editingRate, setEditingRate] = useState(false)
  const [rateDraft, setRateDraft] = useState(savedRate.toFixed(2))
  const [multDraft, setMultDraft] = useState(String(savedMult || 1.5))

  const deductionMiles =
    settings.reimbDeductionMiles !== undefined && !Number.isNaN(Number(settings.reimbDeductionMiles))
      ? Number(settings.reimbDeductionMiles)
      : DEFAULT_DEDUCTION_MILES
  const mileageRate =
    settings.reimbRatePerMile !== undefined && !Number.isNaN(Number(settings.reimbRatePerMile))
      ? Number(settings.reimbRatePerMile)
      : DEFAULT_RATE_PER_MILE

  const matchingShifts = useMemo(
    () =>
      shifts.filter((s) => {
        if (scopeStartIso && s.date < scopeStartIso) return false
        if (scopeEndIso && s.date > scopeEndIso) return false
        return true
      }),
    [shifts, scopeStartIso, scopeEndIso]
  )

  const reimbDollars = useMemo(
    () =>
      summarizeReimbursementScope(shifts, settings, (d) => {
        if (scopeStartIso && d < scopeStartIso) return false
        if (scopeEndIso && d > scopeEndIso) return false
        return true
      }).totalPayoutUsd,
    [shifts, settings, scopeStartIso, scopeEndIso]
  )

  const wages = estimateGrossPay(scopedRegularHours, scopedOvertimeHours, savedRate, savedMult)

  return (
    <CollapsibleSection
      title="Paycheck Audit & CSV Exports"
      subtitle={`Rate ${formatUsd(savedRate)}/hr · OT ${savedMult}x + ${formatUsd(mileageRate)}/mi Mileage Reimb`}
      badge={formatUsd(wages.totalPay + reimbDollars)}
      icon={<Download className="w-4 h-4 text-forest-700 dark:text-gold-400" />}
      defaultOpen={false}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[var(--ink-secondary)]">
          Private on-device wage estimator and spreadsheet exports
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {onSaveSettings && (
            <button
              type="button"
              onClick={() => setEditingRate((v) => !v)}
              className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold hover:bg-[var(--surface-muted)]"
            >
              Edit $/hr
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              downloadCsvFile(
                `geist-timesheet-${todayIso()}.csv`,
                buildTimesheetCsv(scopedEntries, clinicLabel)
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5 text-gold-300" />
            Timesheet CSV
          </button>
          <button
            type="button"
            onClick={() =>
              downloadCsvFile(
                `geist-mileage-${todayIso()}.csv`,
                buildMileageExpenseCsv(matchingShifts, clinicLabel, deductionMiles, mileageRate)
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gold-500 hover:bg-gold-600 text-forest-950 text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            Mileage CSV
          </button>
        </div>
      </div>

      {editingRate && onSaveSettings && (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            const nextRate = String(Number(rateDraft) || 21.96)
            await onSaveSettings({
              ccmaHourlyRateUsd: nextRate,
              hourlyPayRate: nextRate,
              overtimeMultiplier: String(Number(multDraft) || 1.5),
            })
            setEditingRate(false)
          }}
          className="flex flex-wrap items-end gap-3 rounded-xl surface-muted p-3.5"
        >
          <div>
            <label className="block text-xs text-[var(--ink-secondary)] mb-1">Hourly Rate ($/hr)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={rateDraft}
              onChange={(e) => setRateDraft(e.target.value)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--ink-secondary)] mb-1">OT Multiplier</label>
            <input
              type="number"
              step="0.1"
              min="1"
              value={multDraft}
              onChange={(e) => setMultDraft(e.target.value)}
              className="w-24 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs font-mono"
            />
          </div>
          <button
            type="submit"
            className="px-3.5 py-1.5 rounded-lg bg-forest-800 text-white text-xs font-semibold"
          >
            Save Rate
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {savedRate > 0 && (
          <div className="rounded-2xl surface-muted p-4">
            <p className="text-[11px] uppercase tracking-wider font-semibold text-[var(--ink-secondary)]">
              Est. Gross Wages
            </p>
            <p className="text-xl font-mono font-bold mt-1">{formatUsd(wages.totalPay)}</p>
            <p className="text-xs text-[var(--ink-secondary)]">
              Reg {formatUsd(wages.regularPay)} + OT {formatUsd(wages.overtimePay)}
            </p>
          </div>
        )}
        <div className="rounded-2xl surface-muted p-4">
          <p className="text-[11px] uppercase tracking-wider font-semibold text-[var(--ink-secondary)]">
            Period Mileage Reimbursement
          </p>
          <p className="text-xl font-mono font-bold mt-1">{formatUsd(reimbDollars)}</p>
          <p className="text-xs text-[var(--ink-secondary)]">
            {matchingShifts.length} shift(s) · 5 home offices $0.00
          </p>
        </div>
        {savedRate > 0 && (
          <div className="rounded-2xl bg-forest-800 text-white p-4">
            <p className="text-[11px] uppercase tracking-wider font-semibold text-gold-300">
              Combined Gross + Mileage
            </p>
            <p className="text-xl font-mono font-bold mt-1">
              {formatUsd(wages.totalPay + reimbDollars)}
            </p>
            <p className="text-xs text-forest-100/80">Audit estimate before tax withholding</p>
          </div>
        )}
      </div>
    </CollapsibleSection>
  )
}

// ============================================================================
// 7. YPT BLUE CARD MESSAGE BUTTON & FRONTIER COMMISSIONER LOG (HQ Tab)
// ============================================================================

export function CopyYptBlueCardButton({
  progress,
  badge,
}: {
  progress: ScoutProgress
  badge: MeritBadge
}) {
  const [copied, setCopied] = useState(false)
  const handleCopy = async () => {
    const msg = buildYptBlueCardMessage({
      scoutName: progress.scout_name,
      troop: progress.troop,
      badge,
      donePrereqs: progress.prereqs_done || [],
      statusLabel: progress.status,
    })
    await navigator.clipboard.writeText(msg)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 3000)
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--surface-muted)] text-xs font-medium"
    >
      {copied ? <Check className="w-3.5 h-3.5 text-forest-700" /> : <Copy className="w-3.5 h-3.5" />}
      {copied ? 'Copied YPT Parent/Scout Update!' : 'Copy YPT Progress Update'}
    </button>
  )
}

export function FrontierCommissionerCard({
  logs,
  onSaveLog,
  onDeleteLog,
}: {
  logs: CommissionerLog[]
  onSaveLog: (payload: Omit<CommissionerLog, 'id'>) => Promise<void>
  onDeleteLog: (id: string) => Promise<void>
}) {
  const [showAdd, setShowAdd] = useState(false)
  const [unitName, setUnitName] = useState('')
  const [contactDate, setContactDate] = useState(todayIso())
  const [touchType, setTouchType] = useState('Unit Visit')
  const [health, setHealth] = useState('Strong')
  const [notes, setNotes] = useState('')

  return (
    <CollapsibleSection
      title="Frontier District Unit Commissioner Log"
      subtitle="Hawk Mountain Council unit visits, health check-ins & Wednesday Roundtable follow-ups"
      badge={`${logs.length} logs`}
      icon={<Shield className="w-4 h-4 text-gold-600 dark:text-gold-400" />}
      defaultOpen={false}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[var(--ink-secondary)]">
          Frontier District unit touchpoints &amp; Key-3 notes
        </p>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-semibold"
        >
          <Plus className="w-3.5 h-3.5 text-gold-300" />
          Log Unit Touchpoint
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (!unitName.trim()) return
            await onSaveLog({
              unit_name: unitName,
              contact_date: contactDate,
              touchpoint_type: touchType,
              health_status: health,
              notes,
            })
            setUnitName('')
            setNotes('')
            setShowAdd(false)
          }}
          className="rounded-xl surface-muted p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
        >
          <input
            type="text"
            required
            value={unitName}
            onChange={(e) => setUnitName(e.target.value)}
            placeholder="Unit (e.g. Troop / Pack)"
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
          />
          <input
            type="date"
            value={contactDate}
            onChange={(e) => setContactDate(e.target.value)}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
          />
          <select
            value={touchType}
            onChange={(e) => setTouchType(e.target.value)}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
          >
            <option value="Unit Visit">Unit Visit</option>
            <option value="Roundtable">Roundtable Check-In</option>
            <option value="Charter / Key-3">Charter / Key-3</option>
            <option value="Advancement / Eagle">Advancement / Eagle</option>
          </select>
          <select
            value={health}
            onChange={(e) => setHealth(e.target.value)}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
          >
            <option value="Strong">Strong</option>
            <option value="Needs Follow-Up">Needs Follow-Up</option>
            <option value="Charter Renewal">Charter Renewal</option>
          </select>
          <div className="flex gap-2">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes"
              className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-forest-800 text-white text-xs font-semibold"
            >
              Save
            </button>
          </div>
        </form>
      )}

      {logs.length === 0 ? (
        <p className="text-xs text-[var(--ink-secondary)]">
          No Frontier District unit touchpoints logged yet — click Log Unit Touchpoint after a unit visit, Key-3 call, or Roundtable.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {logs.map((l) => (
            <div key={l.id} className="rounded-2xl surface-muted p-4 flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold">{l.unit_name}</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gold-500 text-forest-950">
                    {l.health_status}
                  </span>
                </div>
                <p className="text-[11px] font-mono text-[var(--ink-secondary)]">
                  {l.contact_date} · {l.touchpoint_type}
                </p>
                {l.notes && <p className="text-xs mt-1">{l.notes}</p>}
              </div>
              <button
                type="button"
                onClick={() => onDeleteLog(l.id)}
                className="p-1 text-[var(--ink-secondary)] hover:text-red-600"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </CollapsibleSection>
  )
}

// ============================================================================
// 8. OFFLINE BICYFL SCOREKEEPER & CHASE/AUBREE DIAMOND COUNTER (Family Hub)
// ============================================================================

export function BicyflAndDiamondSidelineCard({
  onSaveToFamilyLane,
}: {
  onSaveToFamilyLane: (payload: {
    lane: 'football' | 'chase' | 'aubree'
    item_type: 'note'
    title: string
    subtag: string
    due_date: string
    notes: string
  }) => Promise<void>
}) {
  const [mode, setMode] = useState<'bicyfl' | 'diamond'>('bicyfl')
  const [homeTeam, setHomeTeam] = useState('Home')
  const [awayTeam, setAwayTeam] = useState('Visitor')
  const [homeScore, setHomeScore] = useState(0)
  const [awayScore, setAwayScore] = useState(0)
  const [periodIdx, setPeriodIdx] = useState(0)
  const periods = ['Q1', 'Q2', 'Q3', 'Q4', 'OT']
  const [down, setDown] = useState(1)
  const [homeTo, setHomeTo] = useState(3)
  const [awayTo, setAwayTo] = useState(3)
  const [note, setNote] = useState('')
  const [savedBanner, setSavedBanner] = useState('')

  // Diamond (Chase Baseball / Aubree Softball)
  const [playerLane, setPlayerLane] = useState<'chase' | 'aubree'>('chase')
  const [inning, setInning] = useState(1)
  const [pitches, setPitches] = useState(0)
  const [balls, setBalls] = useState(0)
  const [strikes, setStrikes] = useState(0)
  const [outs, setOuts] = useState(0)
  const [ourRuns, setOurRuns] = useState(0)
  const [oppRuns, setOppRuns] = useState(0)

  return (
    <CollapsibleSection
      title="Offline Sideline Scoreboard & Pitch Counter"
      subtitle="BICYFL football scorekeeping + Chase baseball & Aubree softball sideline counter"
      badge="Scorekeeper"
      icon={<Trophy className="w-4 h-4 text-gold-600 dark:text-gold-400" />}
      defaultOpen={false}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ShareScoreboardCardButton
          onClick={() => {
            if (mode === 'bicyfl') {
              void shareOrDownloadScoreboardBroadcastPng({
                sportTitle: 'BICYFL Youth Football',
                periodLabel: periods[periodIdx],
                leftTeam: homeTeam || 'Home',
                leftScore: homeScore,
                rightTeam: awayTeam || 'Visitor',
                rightScore: awayScore,
                telemetryLine: `Down ${down}  ·  Timeouts: ${homeTeam} ${homeTo} / ${awayTeam} ${awayTo}`,
                highlightNote: note,
              })
            } else {
              void shareOrDownloadScoreboardBroadcastPng({
                sportTitle:
                  playerLane === 'aubree'
                    ? 'Aubree · Fastpitch Softball'
                    : 'Chase · Youth Baseball',
                periodLabel: `Inning ${inning}`,
                leftTeam: 'Home',
                leftScore: ourRuns,
                rightTeam: 'Opponent',
                rightScore: oppRuns,
                telemetryLine: `Count ${balls}-${strikes}  ·  ${outs} Out(s)  ·  Pitches: ${pitches}`,
                highlightNote: note,
              })
            }
          }}
        />
        <div className="inline-flex p-1 rounded-xl bg-[var(--surface-muted)] text-xs">
          <button
            type="button"
            onClick={() => setMode('bicyfl')}
            className={`px-3 py-1 rounded-lg font-semibold ${
              mode === 'bicyfl' ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
            }`}
          >
            BICYFL Football
          </button>
          <button
            type="button"
            onClick={() => setMode('diamond')}
            className={`px-3 py-1 rounded-lg font-semibold ${
              mode === 'diamond' ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
            }`}
          >
            Softball / Baseball
          </button>
        </div>
      </div>

      {mode === 'bicyfl' ? (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl surface-muted p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={homeTeam}
                  onChange={(e) => setHomeTeam(e.target.value)}
                  className="font-semibold text-sm bg-transparent border-b border-[var(--border-subtle)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setHomeTo((t) => (t > 0 ? t - 1 : 3))}
                  className="text-[11px] font-mono px-2 py-0.5 rounded bg-[var(--surface-card)]"
                >
                  TO: {homeTo}
                </button>
              </div>
              <div className="text-3xl font-mono font-bold">{homeScore}</div>
              <div className="flex flex-wrap gap-1.5">
                {[6, 1, 2, 3, -1].map((pts) => (
                  <button
                    key={pts}
                    type="button"
                    onClick={() => setHomeScore((s) => Math.max(0, s + pts))}
                    className="px-2.5 py-1 rounded-lg bg-forest-800 text-white text-xs font-mono font-semibold"
                  >
                    {pts > 0 ? `+${pts}` : pts}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl surface-muted p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={awayTeam}
                  onChange={(e) => setAwayTeam(e.target.value)}
                  className="font-semibold text-sm bg-transparent border-b border-[var(--border-subtle)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setAwayTo((t) => (t > 0 ? t - 1 : 3))}
                  className="text-[11px] font-mono px-2 py-0.5 rounded bg-[var(--surface-card)]"
                >
                  TO: {awayTo}
                </button>
              </div>
              <div className="text-3xl font-mono font-bold">{awayScore}</div>
              <div className="flex flex-wrap gap-1.5">
                {[6, 1, 2, 3, -1].map((pts) => (
                  <button
                    key={pts}
                    type="button"
                    onClick={() => setAwayScore((s) => Math.max(0, s + pts))}
                    className="px-2.5 py-1 rounded-lg bg-gold-500 text-forest-950 text-xs font-mono font-bold"
                  >
                    {pts > 0 ? `+${pts}` : pts}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPeriodIdx((i) => (i + 1) % periods.length)}
              className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-mono font-semibold"
            >
              Quarter: {periods[periodIdx]}
            </button>
            <button
              type="button"
              onClick={() => setDown((d) => (d >= 4 ? 1 : d + 1))}
              className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-mono font-semibold"
            >
              Down: {down}
            </button>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="BICYFL game / coaching note..."
              className="flex-1 min-w-[180px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={async () => {
                await onSaveToFamilyLane({
                  lane: 'football',
                  item_type: 'note',
                  title: `BICYFL Recap: ${homeTeam} ${homeScore} – ${awayTeam} ${awayScore} (${periods[periodIdx]})`,
                  subtag: 'BICYFL Scorekeeping',
                  due_date: todayIso(),
                  notes: note,
                })
                setSavedBanner('Saved BICYFL game recap to Youth Football lane!')
              }}
              className="px-3.5 py-1.5 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-semibold"
            >
              Save BICYFL Recap
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPlayerLane('chase')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                playerLane === 'chase' ? 'bg-forest-800 text-white' : 'surface-muted'
              }`}
            >
              Chase (Baseball)
            </button>
            <button
              type="button"
              onClick={() => setPlayerLane('aubree')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                playerLane === 'aubree' ? 'bg-forest-800 text-white' : 'surface-muted'
              }`}
            >
              Aubree (Softball)
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl surface-muted p-4 space-y-2">
              <p className="text-xs font-mono font-semibold">
                Inning {inning} · Us {ourRuns} – {oppRuns} Opp
              </p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setOurRuns((r) => r + 1)}
                  className="px-2.5 py-1 rounded-lg bg-forest-800 text-white text-xs font-semibold"
                >
                  +1 Us
                </button>
                <button
                  type="button"
                  onClick={() => setOppRuns((r) => r + 1)}
                  className="px-2.5 py-1 rounded-lg bg-gold-500 text-forest-950 text-xs font-bold"
                >
                  +1 Opp
                </button>
                <button
                  type="button"
                  onClick={() => setInning((i) => i + 1)}
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] text-xs font-semibold"
                >
                  Next Inning
                </button>
              </div>
            </div>

            <div className="rounded-2xl surface-muted p-4 space-y-2">
              <p className="text-xs font-mono font-semibold">
                Pitches: {pitches} · B {balls} / S {strikes} / O {outs}
              </p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setPitches((p) => p + 1)
                    setBalls((b) => (b >= 3 ? 0 : b + 1))
                  }}
                  className="px-2.5 py-1 rounded-lg bg-forest-800 text-white text-xs font-semibold"
                >
                  + Ball
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPitches((p) => p + 1)
                    if (strikes >= 2) {
                      setStrikes(0)
                      setBalls(0)
                      setOuts((o) => (o >= 2 ? 0 : o + 1))
                    } else {
                      setStrikes((s) => s + 1)
                    }
                  }}
                  className="px-2.5 py-1 rounded-lg bg-gold-500 text-forest-950 text-xs font-bold"
                >
                  + Strike
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInning(1)
                    setPitches(0)
                    setBalls(0)
                    setStrikes(0)
                    setOuts(0)
                    setOurRuns(0)
                    setOppRuns(0)
                  }}
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] text-xs"
                >
                  Reset
                </button>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={async () => {
              const sport = playerLane === 'aubree' ? 'Softball' : 'Baseball'
              await onSaveToFamilyLane({
                lane: playerLane,
                item_type: 'note',
                title: `${sport} Game: Us ${ourRuns} – ${oppRuns} (Inn ${inning} · ${pitches} pitches)`,
                subtag: sport,
                due_date: todayIso(),
                notes: note,
              })
              setSavedBanner(`Saved ${sport} game log to ${playerLane === 'aubree' ? 'Aubree' : 'Chase'} lane!`)
            }}
            className="px-3.5 py-1.5 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-semibold"
          >
            Save Game Log
          </button>
        </div>
      )}

      {savedBanner && (
        <p className="text-xs font-semibold text-forest-700 dark:text-gold-300">{savedBanner}</p>
      )}
    </CollapsibleSection>
  )
}
