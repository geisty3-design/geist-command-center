import { useMemo } from 'react'
import {
  BookOpen,
  Calendar,
  Car,
  CheckCircle2,
  Cloud,
  RefreshCw,
  Users,
} from 'lucide-react'
import type {
  BootstrapData,
  CouncilEvent,
  FamilyItem,
  MbSession,
  Shift,
  TabId,
} from '../types'
import {
  type ConnectedGoogleAccount,
  type WebGmailThreadItem,
  type WebGoogleCalendarEvent,
  type WebGoogleTaskItem,
  isAccountTokenActive,
  isEventAlreadyOnWebGoogleCalendar,
} from '../utils/googleMultiAccount'
import {
  computeJournalStreaks,
  daysBetween,
  formatDisplayDate,
  formatTime12h,
  getDayOfWeek,
  todayIso,
} from '../utils/date'

interface CommandCenterBriefingProps {
  data: BootstrapData
  googleAccounts: ConnectedGoogleAccount[]
  googleEvents: WebGoogleCalendarEvent[]
  googleTasks: WebGoogleTaskItem[]
  googleGmail: WebGmailThreadItem[]
  googleSyncing: boolean
  googleStatus: string
  autoSyncCalendar: boolean
  syncedGeistKeys: Set<string>
  onToggleAutoSync: () => void
  onRefreshGoogle: () => void
  onSyncAllToGoogleCalendar: () => void
  onOpenGoogleHub: () => void
  onNavigateTab: (tab: TabId) => void
  onSyncMbSession: (session: MbSession) => void
  onSyncShift: (shift: Shift) => void
  onSyncCouncilEvent: (event: CouncilEvent) => void
  onSyncFamilyItem: (item: FamilyItem) => void
}

interface BriefingAgendaItem {
  key: string
  sortKey: string
  timeText: string
  category: string
  title: string
  subtitle: string
  pillText: string
  isSynced: boolean
  onSyncClick?: () => void
  externalUrl?: string
}

export function CommandCenterBriefing({
  data,
  googleAccounts,
  googleEvents,
  googleTasks: _googleTasks,
  googleGmail: _googleGmail,
  googleSyncing,
  googleStatus,
  autoSyncCalendar,
  syncedGeistKeys,
  onToggleAutoSync,
  onRefreshGoogle,
  onSyncAllToGoogleCalendar,
  onOpenGoogleHub,
  onNavigateTab,
  onSyncMbSession,
  onSyncShift,
  onSyncCouncilEvent,
  onSyncFamilyItem,
}: CommandCenterBriefingProps) {
  const today = todayIso()
  const todayDow = getDayOfWeek(today)
  const todayRule = todayDow >= 0 ? data.guardrails[todayDow] : undefined
  const activeOAuthCount = googleAccounts.filter((a) => isAccountTokenActive(a)).length

  const badgeById = useMemo(
    () => Object.fromEntries(data.meritBadges.map((b) => [b.id, b])),
    [data.meritBadges]
  )
  const clinicById = useMemo(
    () => Object.fromEntries(data.clinics.map((c) => [c.id, c])),
    [data.clinics]
  )

  // Merge Today's real Google Calendar events + Clinic Shifts + Merit Badges + Frontier Events + Family items
  const todayAgenda = useMemo(() => {
    const rows: BriefingAgendaItem[] = []
    const activeLocalKeys = new Set<string>([
      ...data.shifts.map((s) => `shift:${s.id}`),
      ...data.mbSessions.map((m) => `mb:${m.id}`),
      ...data.councilEvents.map((c) => `council:${c.id}`),
      ...data.familyItems.map((f) => `family:${f.id}`),
    ])

    googleEvents
      .filter((ev) => {
        if (ev.dateIso !== today) return false
        if (ev.geistSyncKey && activeLocalKeys.has(ev.geistSyncKey)) return false
        const single = [ev]
        const dupShift = data.shifts.some(
          (sh) =>
            sh.date === today &&
            isEventAlreadyOnWebGoogleCalendar(single, {
              dateIso: sh.date,
              candidateTitle: `Derm Partners Shift — ${clinicById[sh.clinic_id]?.name || sh.clinic_id}`,
              clinicName: clinicById[sh.clinic_id]?.name,
              clinicAddress: clinicById[sh.clinic_id]?.address,
            })
        )
        if (dupShift) return false
        const dupMb = data.mbSessions.some(
          (s) =>
            s.date === today &&
            isEventAlreadyOnWebGoogleCalendar(single, {
              dateIso: s.date,
              candidateTitle: `${badgeById[s.badge_id]?.name || s.badge_id} — ${s.scout_name}`,
              badgeName: badgeById[s.badge_id]?.name,
            })
        )
        if (dupMb) return false
        const dupCouncil = data.councilEvents.some(
          (c) =>
            c.date === today &&
            isEventAlreadyOnWebGoogleCalendar(single, {
              dateIso: c.date,
              candidateTitle: c.title,
            })
        )
        if (dupCouncil) return false
        const dupFamily = data.familyItems.some(
          (f) =>
            !f.completed &&
            f.due_date === today &&
            isEventAlreadyOnWebGoogleCalendar(single, {
              dateIso: f.due_date,
              candidateTitle: f.title,
            })
        )
        return !dupFamily
      })
      .forEach((ev) => {
        const d = new Date(ev.startMs)
        const hhmm = ev.allDay
          ? '00:00'
          : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
        rows.push({
          key: `gcal-${ev.id}`,
          sortKey: `${hhmm}|0|${ev.title}`,
          timeText: ev.allDay
            ? 'All day'
            : ev.endTimeLabel
              ? `${ev.timeLabel} – ${ev.endTimeLabel}`
              : ev.timeLabel,
          category: 'Google Calendar',
          title: ev.title,
          subtitle: ev.location,
          pillText: `${ev.calendarName} · ${ev.accountEmail.split('@')[0]}`,
          isSynced: true,
          externalUrl: ev.htmlLink,
        })
      })

    const deduct = Number(data.settings.reimbDeductionMiles ?? 6.9) || 6.9
    const rate = Number(data.settings.reimbRatePerMile ?? 0.76) || 0.76

    data.shifts
      .filter((sh) => sh.date === today)
      .forEach((sh) => {
        const clinic = clinicById[sh.clinic_id]
        const cName = clinic?.name || sh.clinic_id
        const synced =
          syncedGeistKeys.has(`shift:${sh.id}`) ||
          isEventAlreadyOnWebGoogleCalendar(googleEvents, {
            dateIso: sh.date,
            candidateTitle: `Derm Partners Shift — ${cName}`,
            syncKey: `shift:${sh.id}`,
            candidateNotes: sh.notes,
            clinicName: cName,
            clinicAddress: clinic?.address,
          })
        const reimbMi = Math.max(0, Math.round((sh.round_trip_miles - deduct) * 10) / 10)
        const payout = `$${(reimbMi * rate).toFixed(2)}`
        rows.push({
          key: `shift-${sh.id}`,
          sortKey: `${sh.start_time}|1|${cName}`,
          timeText: `${formatTime12h(sh.start_time)} – ${formatTime12h(sh.end_time)}`,
          category: 'Clinic Shift',
          title: `Derm Partners — ${cName}`,
          subtitle: `Leave 19508 by ${formatTime12h(sh.leave_by)} · Car ${sh.round_trip_miles} mi · Reimb ${reimbMi} mi (${payout})`,
          pillText: synced ? 'On Google Cal' : '+ Google Cal',
          isSynced: synced,
          onSyncClick: synced ? undefined : () => onSyncShift(sh),
        })
      })

    data.mbSessions
      .filter((s) => s.date === today)
      .forEach((s) => {
        const bName = badgeById[s.badge_id]?.name || s.badge_id
        const synced =
          syncedGeistKeys.has(`mb:${s.id}`) ||
          isEventAlreadyOnWebGoogleCalendar(googleEvents, {
            dateIso: s.date,
            candidateTitle: `MB Counseling: ${bName} — ${s.scout_name} (${s.format})`,
            syncKey: `mb:${s.id}`,
            candidateNotes: s.notes,
            badgeName: bName,
          })
        rows.push({
          key: `mb-${s.id}`,
          sortKey: `${s.start_time}|2|${bName}`,
          timeText: `${formatTime12h(s.start_time)} – ${formatTime12h(s.end_time || '19:30')}`,
          category: 'Merit Badge',
          title: `${bName} — ${s.scout_name} (${s.format})`,
          subtitle: [s.location_or_link, s.notes].filter(Boolean).join(' · '),
          pillText: synced ? 'On Google Cal' : '+ Google Cal',
          isSynced: synced,
          onSyncClick: synced ? undefined : () => onSyncMbSession(s),
        })
      })

    data.councilEvents
      .filter((ev) => ev.date === today)
      .forEach((ev) => {
        const synced =
          syncedGeistKeys.has(`council:${ev.id}`) ||
          isEventAlreadyOnWebGoogleCalendar(googleEvents, {
            dateIso: ev.date,
            candidateTitle: `[${ev.district}] ${ev.title}`,
            syncKey: `council:${ev.id}`,
            candidateNotes: ev.notes,
          })
        rows.push({
          key: `council-${ev.id}`,
          sortKey: `${ev.time || '19:00'}|3|${ev.title}`,
          timeText: formatTime12h(ev.time || '19:00'),
          category: `${ev.district} District`,
          title: ev.title,
          subtitle: [ev.role_tag, ev.location].filter(Boolean).join(' · '),
          pillText: synced ? 'On Google Cal' : '+ Google Cal',
          isSynced: synced,
          onSyncClick: synced ? undefined : () => onSyncCouncilEvent(ev),
        })
      })

    data.familyItems
      .filter((fi) => !fi.completed && fi.due_date === today)
      .forEach((fi) => {
        const synced =
          syncedGeistKeys.has(`family:${fi.id}`) ||
          isEventAlreadyOnWebGoogleCalendar(googleEvents, {
            dateIso: fi.due_date,
            candidateTitle: `[${fi.lane}] ${fi.title}`,
            syncKey: `family:${fi.id}`,
            candidateNotes: fi.notes,
          })
        rows.push({
          key: `family-${fi.id}`,
          sortKey: `09:00|4|${fi.title}`,
          timeText: 'Today',
          category: `Family (${fi.lane})`,
          title: fi.title,
          subtitle: fi.subtag,
          pillText: synced ? 'On Google Cal' : '+ Google Cal',
          isSynced: synced,
          onSyncClick: synced ? undefined : () => onSyncFamilyItem(fi),
        })
      })

    return rows.sort((a, b) => a.sortKey.localeCompare(b.sortKey))
  }, [
    today,
    googleEvents,
    data.shifts,
    data.mbSessions,
    data.councilEvents,
    data.familyItems,
    clinicById,
    badgeById,
    syncedGeistKeys,
    onSyncShift,
    onSyncMbSession,
    onSyncCouncilEvent,
    onSyncFamilyItem,
  ])

  const nextShift = useMemo(() => {
    return [...data.shifts]
      .filter((s) => s.date >= today)
      .sort((a, b) => `${a.date}${a.start_time}`.localeCompare(`${b.date}${b.start_time}`))[0]
  }, [data.shifts, today])

  const activeVehicleId = data.settings.activeVehicleId || 'kia-2023'
  const activeVehicle = data.vehicles.find((v) => v.id === activeVehicleId) || data.vehicles[0]
  const oilLeft = activeVehicle
    ? activeVehicle.oil_interval_miles - Math.max(0, activeVehicle.odometer - activeVehicle.last_oil_odometer)
    : 0

  const openFamilyCount = data.familyItems.filter((f) => !f.completed).length
  const dannyLast = data.settings.dannyLastContact || today
  const dannyCadence = Number(data.settings.dannyCadenceDays || 7)
  const daysSinceDanny = Math.max(0, daysBetween(dannyLast, today))

  const streaks = useMemo(() => computeJournalStreaks(data.journalEntries), [data.journalEntries])
  const morningDone = data.journalEntries.some((e) => e.entry_date === today && e.mode === 'morning')
  const eveningDone = data.journalEntries.some((e) => e.entry_date === today && e.mode === 'evening')

  return (
    <section
      id="command-center-hq-briefing"
      aria-label="Command Center HQ Today Briefing"
      className="relative overflow-hidden rounded-3xl bg-[#07140E] text-white border border-white/15 p-6 sm:p-8 shadow-lg"
    >
      <img
        src="./media/photo_hawk_mountain.jpg"
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover object-center select-none pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-[#07130E]/38 via-[#0A1B14]/70 to-[#07140E]/94"
      />
      <div className="relative z-10 space-y-6">
      {/* Top Header & Google Calendar Sync Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center px-3 py-1 rounded-full backdrop-blur-md bg-black/45 border border-white/20 text-[11px] font-bold uppercase tracking-wider text-gold-300">
            Birdsboro · {formatDisplayDate(today)}
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold mt-2">
            {todayRule?.label || 'Today'}
          </h2>
          <span className="sr-only">{googleStatus}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleAutoSync}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
              autoSyncCalendar
                ? 'bg-gold-500 text-forest-950 hover:bg-gold-400'
                : 'backdrop-blur-md bg-black/45 border border-white/20 text-white hover:bg-black/65'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Auto-Sync GCal: {autoSyncCalendar ? 'ON' : 'OFF'}
          </button>

          {activeOAuthCount > 0 ? (
            <>
              <button
                type="button"
                onClick={onSyncAllToGoogleCalendar}
                disabled={googleSyncing}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full backdrop-blur-md bg-black/45 border border-white/20 hover:bg-black/65 text-gold-300 text-xs font-bold transition-colors"
              >
                <Calendar className="w-3.5 h-3.5" />
                Sync Now
              </button>
              <button
                type="button"
                onClick={onRefreshGoogle}
                disabled={googleSyncing}
                className="p-2 rounded-full backdrop-blur-md bg-black/45 border border-white/20 hover:bg-black/65 text-gold-300"
                title="Refresh Google Calendar, Tasks & Gmail"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${googleSyncing ? 'animate-spin' : ''}`} />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenGoogleHub}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full backdrop-blur-md bg-black/45 hover:bg-black/65 text-gold-300 border border-gold-400/50 text-xs font-bold transition-colors"
            >
              <Cloud className="w-3.5 h-3.5" />
              Connect Google
            </button>
          )}
        </div>
      </div>

      {/* Today's Unified Schedule Feed */}
      <div className="rounded-2xl backdrop-blur-md bg-black/45 border border-white/15 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-gold-300">
            Today · {todayAgenda.length} Events
          </span>
          <span className="text-[11px] text-forest-100/80 tabular-nums">
            {googleEvents.length > 0
              ? `${googleEvents.length} GCal synced`
              : 'Local + GCal'}
          </span>
        </div>

        {todayAgenda.length === 0 ? (
          <p className="text-xs text-forest-100/85">
            Clear schedule today
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {todayAgenda.map((item) => (
              <div
                key={item.key}
                className="rounded-xl bg-white/10 px-3 py-2.5 flex items-center justify-between gap-2.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <span className="font-mono font-semibold text-gold-300">{item.timeText}</span>
                    <span className="text-forest-100/75">· {item.category}</span>
                  </div>
                  <p className="text-xs sm:text-sm font-semibold truncate mt-0.5">{item.title}</p>
                  {item.subtitle && (
                    <p className="text-[11px] text-forest-100/80 truncate">{item.subtitle}</p>
                  )}
                </div>
                {item.onSyncClick ? (
                  <button
                    type="button"
                    onClick={item.onSyncClick}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 transition-colors ${
                      item.isSynced
                        ? 'bg-emerald-700/80 text-white hover:bg-emerald-600'
                        : 'bg-gold-500 text-forest-950 hover:bg-gold-400'
                    }`}
                  >
                    {item.pillText}
                  </button>
                ) : item.externalUrl ? (
                  <a
                    href={item.externalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-2.5 py-1 rounded-full bg-sky-600/80 hover:bg-sky-500 text-white text-[11px] font-semibold shrink-0"
                  >
                    {item.pillText}
                  </a>
                ) : (
                  <span className="px-2.5 py-1 rounded-full bg-sky-600/80 text-white text-[11px] font-semibold shrink-0">
                    {item.pillText}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4 Organization Section Quick-Jump Cards (Day-Aware Work vs. Driving + Scouting + Family + Journal) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {(() => {
          const isWorkDayToday =
            data.shifts.some((s) => s.date === today) ||
            (data.timeEntries || []).some(
              (e) =>
                (!e.clock_out_time && (!e.clock_out_epoch_ms || e.clock_out_epoch_ms <= 0)) ||
                e.date === today
            )
          return (
            <button
              type="button"
              onClick={() => onNavigateTab(isWorkDayToday ? 'work' : 'driving')}
              className="text-left rounded-xl bg-white/10 hover:bg-white/15 p-3 transition-colors space-y-1"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-gold-300">
                <Car className="w-3.5 h-3.5" />
                {isWorkDayToday ? 'Work · Derm Partners' : 'Off-Day Driving & Kia'}
              </div>
              <p className="text-xs font-semibold truncate">
                {isWorkDayToday && nextShift
                  ? `${clinicById[nextShift.clinic_id]?.name || nextShift.clinic_id} (Leave ${formatTime12h(nextShift.leave_by)})`
                  : `${activeVehicle?.name || '2023 Kia Soul'} · Dual-Kia Garage`}
              </p>
              <p className="text-[11px] text-forest-100/80 truncate">
                {isWorkDayToday
                  ? `Clock, 51 Clinics & Pay · Oil ${oilLeft.toLocaleString()} mi`
                  : `No work shift today · Oil ${oilLeft.toLocaleString()} mi left`}
              </p>
            </button>
          )
        })()}

        <button
          type="button"
          onClick={() => onNavigateTab('scouting')}
          className="text-left rounded-xl bg-white/10 hover:bg-white/15 p-3 transition-colors space-y-1"
        >
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-gold-300">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Scouting &amp; Kids&apos; Trail
          </div>
          <p className="text-xs font-semibold truncate">
            {data.meritBadges.length} Merit Badges · Aubree &amp; Chase
          </p>
          <p className="text-[11px] text-forest-100/80 truncate">
            Scoutbook Plus · Blue Cards · Frontier District
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('family')}
          className="text-left rounded-xl bg-white/10 hover:bg-white/15 p-3 transition-colors space-y-1"
        >
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-gold-300">
            <Users className="w-3.5 h-3.5" />
            Family &amp; Home Hub
          </div>
          <p className="text-xs font-semibold truncate">
            {openFamilyCount} Family Plans Open
          </p>
          <p className="text-[11px] text-forest-100/80 truncate">
            {daysSinceDanny >= dannyCadence
              ? `Brother Danny (SC): Call due (${daysSinceDanny}d)`
              : `Alyssa · Sports · Mom & Danny (${daysSinceDanny}d)`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('journal')}
          className="text-left rounded-xl bg-white/10 hover:bg-white/15 p-3 transition-colors space-y-1"
        >
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-gold-300">
            <BookOpen className="w-3.5 h-3.5" />
            Journal &amp; Locker
          </div>
          <p className="text-xs font-semibold">
            {streaks.currentStreak}d Active Streak
          </p>
          <p className="text-[11px] text-forest-100/80">
            Morning {morningDone ? '✓' : '○'} · Evening {eveningDone ? '✓' : '○'} · Philly &amp; CFB
          </p>
        </button>
      </div>
      </div>
    </section>
  )
}
