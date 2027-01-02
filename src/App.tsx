import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpen,
  Camera,
  Car,
  Check,
  ChevronRight,
  Clock,
  Compass,
  Edit3,
  EyeOff,
  Gamepad2,
  Grid,
  Home,
  Image as ImageIcon,
  List,
  Moon,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Share2,
  Smartphone,
  Square,
  Sun,
  Trash2,
  UserCircle2,
  Users,
  X,
} from 'lucide-react'
import { api } from './api'
import type { BootstrapData, FamilyItem, FamilyLane, TimeEntry } from './types'
import {
  WebGpsRouteAndMileageCard,
} from './components/AlyssaIphone15PlusAndWebGpsSuite'
import {
  FamilyPortabilityCenterModal,
  MomDonnaSimpleSupportView,
} from './components/FamilyPortabilityWidgets'
import { GoogleHubModal } from './components/GoogleHubModal'
import { ScoutbookPlusYouthWebCard } from './components/ScoutbookPlusYouthSuite'
import { UnifiedCalendarModule } from './components/UnifiedCalendarModule'
import {
  buildCoCaptainPacketFromWeb,
  buildUniversalMergePatchFromCoCaptainPacket,
  decodeCoCaptainSyncPayload,
} from './components/Version42CoCaptainSuite'
import { isCouncilEventInPurview, isGoogleCalendarEventInPurview } from './utils/calendarPurview'
import {
  addMultiPhoto,
  compressImageFileToDataUri,
  counselorBlueCardPhotoKey,
  journalPhotoEntryKey,
  normalizeHomeBannerMode,
  parseKeyedPhotoMap,
  parseMultiPhotoGalleryMap,
  removeMultiPhotoAt,
  resolveHomeDayNightScene,
  resolvePs5PosterPalette,
  setKeyedPhoto,
  shareJournalEntryWithPhotosWeb,
} from './utils/cleanPhotos'
import {
  DEFAULT_HOURLY_RATE_USD,
  DEFAULT_RATE_PER_MILE,
  computeLeaveByLocal,
  computeReimbursableMiles,
  computeReimbursementDollars,
  decimalHours,
  formatHhMmSs,
  formatTime12h,
  formatUsd,
  isClinicReimbursable,
  isTimeEntryActive,
  isTimeEntryOnBreak,
  mondayOfWeekIso,
  netWorkedSeconds,
  parseDateAndHhMmToEpochMs,
  splitRegularAndOvertimeHours,
  todayIso,
} from './utils/date'
import {
  exportFamilySharedSyncObject,
  resolveFamilyProfile,
} from './utils/familyPortability'
import {
  type ConnectedGoogleAccount,
  type WebGmailThreadItem,
  type WebGoogleCalendarEvent,
  type WebGoogleTaskItem,
  downloadCoCaptainRoomFromDrive,
  fetchMultiAccountCalendarEvents,
  fetchMultiAccountGmail,
  fetchMultiAccountTasks,
  isAccountTokenActive,
  loadSavedGoogleAccounts,
  purgeAllGeistEventsFromWebGoogleCalendars,
  uploadCoCaptainRoomToDrive,
  uploadFamilySharedSyncToDrive,
  uploadUniversalSyncToDrive,
} from './utils/googleMultiAccount'

type CleanTab = 'home' | 'work' | 'scouting' | 'family' | 'more'

interface Ps5WebGame {
  id: string
  title: string
  playStatus: string
  currentObjectiveNote: string
  platinumEarned: boolean
}

const DEFAULT_PS5_GAMES: Ps5WebGame[] = [
  { id: 'ps-cfb-27', title: 'College Football 27', playStatus: 'Now Playing', currentObjectiveNote: 'Dynasty Mode', platinumEarned: false },
  { id: 'ps-madden-27', title: 'Madden 27', playStatus: 'Now Playing', currentObjectiveNote: 'Franchise Mode', platinumEarned: false },
  { id: 'ps-mlb-26', title: 'MLB The Show 26', playStatus: 'Now Playing', currentObjectiveNote: 'Phillies Franchise / RTTS', platinumEarned: false },
  { id: 'ps-sm-2', title: 'Marvel’s Spider-Man 2', playStatus: 'In Rotation', currentObjectiveNote: '', platinumEarned: false },
  { id: 'ps-sm-mm', title: 'Spider-Man: Miles Morales', playStatus: 'In Rotation', currentObjectiveNote: '', platinumEarned: false },
  { id: 'ps-sm-1', title: 'Marvel’s Spider-Man Remastered', playStatus: 'Completed', currentObjectiveNote: '', platinumEarned: false },
  { id: 'ps-hogwarts', title: 'Hogwarts Legacy', playStatus: 'In Rotation', currentObjectiveNote: '', platinumEarned: false },
  { id: 'ps-jedi-survivor', title: 'Star Wars Jedi: Survivor', playStatus: 'In Rotation', currentObjectiveNote: '', platinumEarned: false },
  { id: 'ps-jedi-fo', title: 'Star Wars Jedi: Fallen Order', playStatus: 'Completed', currentObjectiveNote: '', platinumEarned: false },
  { id: 'ps-jwe-3', title: 'Jurassic World Evolution 3', playStatus: 'Now Playing', currentObjectiveNote: '', platinumEarned: false },
  { id: 'ps-jwe-2', title: 'Jurassic World Evolution 2', playStatus: 'In Rotation', currentObjectiveNote: '', platinumEarned: false },
  { id: 'ps-jwe-1', title: 'Jurassic World Evolution', playStatus: 'Completed', currentObjectiveNote: '', platinumEarned: false },
  { id: 'ps-wd-2', title: 'Watch Dogs 2', playStatus: 'In Rotation', currentObjectiveNote: '', platinumEarned: false },
  { id: 'ps-wd-3', title: 'Watch Dogs: Legion', playStatus: 'Occasional', currentObjectiveNote: '', platinumEarned: false },
  { id: 'ps-nba2k', title: 'NBA 2K', playStatus: 'Occasional', currentObjectiveNote: '', platinumEarned: false },
  { id: 'ps-nhl', title: 'EA Sports NHL', playStatus: 'Occasional', currentObjectiveNote: '', platinumEarned: false },
]

const PS_STATUSES = ['Now Playing', 'In Rotation', 'Occasional', 'Backlog', 'Completed', 'Platinum 🏆']

const UNKNOWN_NAMES = new Set(['Mason K.', 'Landon R.', 'Nolan P.'])

function buildGreeting(): string {
  const now = new Date()
  const hr = now.getHours()
  const part = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening'
  const dayStr = now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
  return `${part} · ${dayStr}`
}

function parsePs5Library(raw?: string): Ps5WebGame[] {
  if (!raw) return DEFAULT_PS5_GAMES
  try {
    const parsed = JSON.parse(raw)
    const arr = Array.isArray(parsed) ? parsed : parsed?.games
    if (Array.isArray(arr) && arr.length > 0) {
      return arr.map((g: Partial<Ps5WebGame>, i: number) => ({
        id: g.id || `ps-${i}`,
        title: g.title || 'PS5 Game',
        playStatus: g.playStatus || 'Now Playing',
        currentObjectiveNote: g.currentObjectiveNote || '',
        platinumEarned: Boolean(g.platinumEarned),
      }))
    }
  } catch {
    // fallback
  }
  return DEFAULT_PS5_GAMES
}

interface KiaWebCompliance {
  inspectionDueYm: string
  regValidFromIso: string
  regExpiresIso: string
  insuranceCarrierCycle: string
  insuranceEffectiveIso: string
  insuranceSixMonthExpiresIso: string
  nextGreaseOilDueDateIso: string
}

function parseKia2023Compliance(raw?: string): KiaWebCompliance {
  const def: KiaWebCompliance = {
    inspectionDueYm: '2027-10',
    regValidFromIso: '2026-10-09',
    regExpiresIso: '2027-09-30',
    insuranceCarrierCycle: 'State Farm (Monthly)',
    insuranceEffectiveIso: '2026-08-28',
    insuranceSixMonthExpiresIso: '2027-02-28',
    nextGreaseOilDueDateIso: '',
  }
  if (!raw) return def
  const row = raw.split(';;').find((r) => r.startsWith('kia-2023|'))
  if (!row) return def
  const p = row.split('|')
  return {
    inspectionDueYm: p[1] || def.inspectionDueYm,
    regValidFromIso: p[4] || def.regValidFromIso,
    regExpiresIso: p[5] || def.regExpiresIso,
    insuranceCarrierCycle: p[6] || def.insuranceCarrierCycle,
    insuranceEffectiveIso: p[7] || def.insuranceEffectiveIso,
    insuranceSixMonthExpiresIso: p[8] || def.insuranceSixMonthExpiresIso,
    nextGreaseOilDueDateIso: p[9] || '',
  }
}

function encodeKia2023Compliance(c: KiaWebCompliance): string {
  const regYm = (c.regExpiresIso || '2027-09').slice(0, 7)
  return [
    'kia-2023',
    c.inspectionDueYm,
    regYm,
    '310',
    c.regValidFromIso,
    c.regExpiresIso,
    c.insuranceCarrierCycle,
    c.insuranceEffectiveIso,
    c.insuranceSixMonthExpiresIso,
    c.nextGreaseOilDueDateIso,
  ].join('|')
}

export default function App() {
  const [data, setData] = useState<BootstrapData | null>(null)
  const [loading, setLoading] = useState(true)
  const [darkMode, setDarkMode] = useState(false)

  const [tab, setTab] = useState<CleanTab>('home')
  const [workSection, setWorkSection] = useState<'clock' | 'pay' | 'gps'>('clock')
  const [scoutSection, setScoutSection] = useState<'kids' | 'counseling' | 'oa'>('kids')
  const [familySection, setFamilySection] = useState<'list' | 'calendar' | 'journal'>('list')
  const [moreSection, setMoreSection] = useState<'kia' | 'ps5' | 'settings'>('kia')

  const [showGoogleHub, setShowGoogleHub] = useState(false)
  const [showFamilySync, setShowFamilySync] = useState(false)
  const [vaultUnlocked, setVaultUnlocked] = useState(false)
  const [autoGpsCommand, setAutoGpsCommand] = useState<'start' | 'stop' | null>(null)

  const [googleAccounts, setGoogleAccounts] = useState<ConnectedGoogleAccount[]>(() => loadSavedGoogleAccounts())
  const [googleEvents, setGoogleEvents] = useState<WebGoogleCalendarEvent[]>([])
  const [googleTasks, setGoogleTasks] = useState<WebGoogleTaskItem[]>([])
  const [googleGmail, setGoogleGmail] = useState<WebGmailThreadItem[]>([])
  const [googleSyncing, setGoogleSyncing] = useState(false)
  const [googleStatus, setGoogleStatus] = useState('Ready to connect Geisty3@gmail.com')

  const [nowMs, setNowMs] = useState(() => Date.now())
  const dataRef = useRef<BootstrapData | null>(null)
  dataRef.current = data
  const driveBackupTimerRef = useRef<number | null>(null)

  // Live 1s ticker when clocked in
  const activeEntry = useMemo(
    () => data?.timeEntries.find((e) => isTimeEntryActive(e)) || null,
    [data?.timeEntries]
  )
  useEffect(() => {
    if (!activeEntry) return
    const id = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [activeEntry])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode)
  }, [darkMode])

  const syncCoCaptainCloudRoom = useCallback(
    async (targetAccounts?: ConnectedGoogleAccount[]) => {
      const current = dataRef.current
      if (!current) return
      const accs = targetAccounts || googleAccounts
      const defLower = (current.settings.defaultGoogleAccountEmail || 'Geisty3@gmail.com').toLowerCase()
      const drivePool = accs.filter((a) => a.syncDrive && isAccountTokenActive(a))
      const driveAcc = drivePool.find((a) => a.email.toLowerCase() === defLower) || drivePool[0]
      if (!driveAcc) return

      try {
        let workingData = current
        try {
          const remoteRaw = await downloadCoCaptainRoomFromDrive(driveAcc)
          const rawStr = typeof remoteRaw === 'string' ? remoteRaw : JSON.stringify(remoteRaw)
          const incomingPkt = decodeCoCaptainSyncPayload(rawStr)
          if (incomingPkt) {
            const { patch } = buildUniversalMergePatchFromCoCaptainPacket(workingData, incomingPkt)
            const merged = await api.importUniversalSync(patch)
            const savedSet = patch.settings ? await api.saveSettings(patch.settings) : null
            workingData = { ...merged, settings: savedSet ? savedSet.settings : merged.settings }
          }
        } catch {
          // first sync
        }
        const prof = resolveFamilyProfile(workingData.settings.activeFamilyProfile)
        const sender = prof.id === 'alyssa' ? 'alyssa-iphone15plus' : 'chad-web'
        const outgoingPkt = buildCoCaptainPacketFromWeb(workingData, sender, false)
        await uploadCoCaptainRoomToDrive(driveAcc, outgoingPkt)
        dataRef.current = workingData
        setData(workingData)
      } catch {
        // silent retry
      }
    },
    [googleAccounts]
  )

  const scheduleAutoDriveBackup = useCallback(
    (latest?: BootstrapData | null) => {
      const snap = latest || dataRef.current
      if (!snap || snap.settings.autopilotSyncEnabled === 'false') return
      const defLower = (snap.settings.defaultGoogleAccountEmail || 'Geisty3@gmail.com').toLowerCase()
      const drivePool = googleAccounts.filter((a) => a.syncDrive && isAccountTokenActive(a))
      const driveAcc = drivePool.find((a) => a.email.toLowerCase() === defLower) || drivePool[0]
      if (!driveAcc) return
      if (driveBackupTimerRef.current) window.clearTimeout(driveBackupTimerRef.current)
      driveBackupTimerRef.current = window.setTimeout(async () => {
        try {
          const prof = resolveFamilyProfile(snap.settings.activeFamilyProfile)
          if (prof.isVaultOwner) await uploadUniversalSyncToDrive(driveAcc, snap)
          await uploadFamilySharedSyncToDrive(driveAcc, exportFamilySharedSyncObject(snap))
          await syncCoCaptainCloudRoom()
        } catch {
          // silent
        }
      }, 3000)
    },
    [googleAccounts, syncCoCaptainCloudRoom]
  )

  const handleSaveSettings = useCallback(
    async (patch: Record<string, string>) => {
      const res = await api.saveSettings(patch)
      setData((prev) => {
        if (!prev) return prev
        const next = { ...prev, settings: res.settings }
        scheduleAutoDriveBackup(next)
        return next
      })
    },
    [scheduleAutoDriveBackup]
  )

  const refreshAllGoogleServices = useCallback(
    async (targetAccounts?: ConnectedGoogleAccount[]) => {
      const accs = targetAccounts || googleAccounts
      const hasOAuth = accs.some((a) => isAccountTokenActive(a))
      if (!hasOAuth) return
      setGoogleSyncing(true)
      try {
        if (dataRef.current?.settings.purgedAllGeistGCalEvents_v310 !== 'true') {
          await purgeAllGeistEventsFromWebGoogleCalendars(accs)
          const saved = await api.saveSettings({
            purgedAllGeistGCalEvents_v310: 'true',
            autoSyncToGoogleCalendar: 'false',
          })
          setData((prev) => (prev ? { ...prev, settings: saved.settings } : prev))
        }
        const [evList, taskList, mailList] = await Promise.all([
          fetchMultiAccountCalendarEvents(accs),
          fetchMultiAccountTasks(accs),
          fetchMultiAccountGmail(accs),
        ])
        setGoogleEvents(evList)
        setGoogleTasks(taskList)
        setGoogleGmail(mailList)
        await syncCoCaptainCloudRoom(accs)
        const stamp = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
        setGoogleStatus(`Synced at ${stamp}`)
      } catch (err) {
        setGoogleStatus(err instanceof Error ? err.message : 'Google sync error')
      } finally {
        setGoogleSyncing(false)
      }
    },
    [googleAccounts, syncCoCaptainCloudRoom]
  )

  useEffect(() => {
    void refreshAllGoogleServices(googleAccounts)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let mounted = true
    api
      .bootstrap()
      .then(async (res) => {
        if (!mounted) return
        let nextData = res
        setDarkMode(res.settings.theme === 'dark')

        const params = new URLSearchParams(window.location.search)
        const urlProfile = params.get('profile')
        const urlAutoGps = (params.get('autogps') || '').trim().toLowerCase()
        const urlSync = (params.get('cocaptain_sync') || '').trim()

        if (urlProfile) {
          const matched = resolveFamilyProfile(urlProfile)
          const saved = await api.saveSettings({
            activeFamilyProfile: matched.id,
            ...(matched.id === 'alyssa' ? { activeVehicleId: 'kia-2016' } : {}),
          })
          nextData = { ...nextData, settings: saved.settings }
          if (matched.id !== 'you') setTab('family')
        } else if (nextData.settings.activeFamilyProfile && nextData.settings.activeFamilyProfile !== 'you') {
          setTab('family')
        }

        if (urlSync) {
          const pkt = decodeCoCaptainSyncPayload(urlSync)
          if (pkt) {
            const { patch } = buildUniversalMergePatchFromCoCaptainPacket(nextData, pkt)
            const merged = await api.importUniversalSync(patch)
            const savedSet = patch.settings ? await api.saveSettings(patch.settings) : null
            nextData = { ...merged, settings: savedSet ? savedSet.settings : merged.settings }
          }
        }

        if (urlAutoGps === 'start' || urlAutoGps === 'stop') {
          setAutoGpsCommand(urlAutoGps)
          setTab('work')
          setWorkSection('gps')
        }

        setData(nextData)
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })
    return () => {
      mounted = false
    }
  }, [])

  // Local states for clean editors
  const [selectedClockClinic, setSelectedClockClinic] = useState('exeter')
  const [editingEntry, setEditingEntry] = useState<TimeEntry | null>(null)
  const [showAddEntry, setShowAddEntry] = useState(false)
  const [showAddShift, setShowAddShift] = useState(false)
  const [newFamilyText, setNewFamilyText] = useState('')
  const [familyFilter, setFamilyFilter] = useState<string>('all')
  const [journalMode, setJournalMode] = useState<'morning' | 'evening'>('evening')
  const [journalText, setJournalText] = useState('')
  const [showKiaEdit, setShowKiaEdit] = useState(false)
  const [showAddScout, setShowAddScout] = useState(false)
  const [psFilter, setPsFilter] = useState<'ALL' | 'PLAYING' | 'DONE'>('ALL')
  const [newGameTitle, setNewGameTitle] = useState('')
  const [showBannerCustomize, setShowBannerCustomize] = useState(false)
  const [editingPsGame, setEditingPsGame] = useState<Ps5WebGame | null>(null)
  const [quickRefreshing, setQuickRefreshing] = useState(false)
  const [newFamilyPhotoDraft, setNewFamilyPhotoDraft] = useState('')
  const [previewListPhotoItem, setPreviewListPhotoItem] = useState<{ id: string; title: string } | null>(null)
  const [expandedBlueCardScoutId, setExpandedBlueCardScoutId] = useState<string | null>(null)

  const today = todayIso()

  useEffect(() => {
    if (!data) return
    const existing = data.journalEntries.find((j) => j.entry_date === today && j.mode === journalMode)
    setJournalText(existing ? [existing.prompt_1, existing.prompt_2].filter(Boolean).join('\n\n') : '')
  }, [data?.journalEntries, journalMode, today]) // eslint-disable-line react-hooks/exhaustive-deps

  if (loading || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-[var(--ink-secondary)]">
        Loading Geist...
      </div>
    )
  }

  const activeProfile = resolveFamilyProfile(data.settings.activeFamilyProfile)
  const clinicMap = new Map(data.clinics.map((c) => [c.id, c]))
  const hourlyRate = Number(data.settings.hourlyPayRate || DEFAULT_HOURLY_RATE_USD) || DEFAULT_HOURLY_RATE_USD
  const mileRate = Number(data.settings.reimbRatePerMile || DEFAULT_RATE_PER_MILE) || DEFAULT_RATE_PER_MILE

  if (activeProfile.id === 'donna') {
    return (
      <div className="min-h-screen max-w-2xl mx-auto px-4 py-6">
        <MomDonnaSimpleSupportView
          data={data}
          onCreateDonnaItem={async (payload) => {
            const created = await api.createFamilyItem(payload)
            setData((p) => (p ? { ...p, familyItems: [created, ...p.familyItems] } : p))
          }}
          onToggleItem={async (item) => {
            const updated = await api.updateFamilyItem(item.id, { completed: !item.completed })
            setData((p) => (p ? { ...p, familyItems: p.familyItems.map((x) => (x.id === item.id ? updated : x)) } : p))
          }}
          onSaveSettings={handleSaveSettings}
        />
      </div>
    )
  }

  // Real weekly pay & 14-day mileage
  const weekMon = mondayOfWeekIso(today)
  const weekSec = data.timeEntries
    .filter((e) => e.date >= weekMon)
    .reduce((acc, e) => acc + netWorkedSeconds(e, nowMs), 0)
  const weekHrs = decimalHours(weekSec)
  const { regular: regHrs, overtime: otHrs } = splitRegularAndOvertimeHours(weekHrs)
  const weekGross = regHrs * hourlyRate + otHrs * hourlyRate * 1.5

  const twoWeeksIso = (() => {
    const d = new Date()
    d.setDate(d.getDate() - 13)
    return d.toISOString().slice(0, 10)
  })()
  const recentShifts = data.shifts.filter((s) => s.date >= twoWeeksIso)
  const biweekReimbUsd = recentShifts.reduce(
    (sum, s) => sum + computeReimbursementDollars(s.round_trip_miles, undefined, mileRate, s.clinic_id),
    0
  )
  const biweekReimbMi = recentShifts.reduce(
    (sum, s) => sum + computeReimbursableMiles(s.round_trip_miles, undefined, s.clinic_id),
    0
  )

  // Tomorrow's bedtime calculation
  const tomorrowIso = (() => {
    const d = new Date()
    d.setDate(d.getDate() + 1)
    return d.toISOString().slice(0, 10)
  })()
  const tomorrowShift = data.shifts.find((s) => s.date === tomorrowIso)
  const tomorrowClinic = tomorrowShift ? clinicMap.get(tomorrowShift.clinic_id) : undefined
  const bedtimeSummary = (() => {
    if (!tomorrowShift) {
      return { bedtime: '11:00 PM', detail: 'Tomorrow: No clinic scheduled · Target wake 7:00 AM' }
    }
    const leave24 = tomorrowShift.leave_by || computeLeaveByLocal(tomorrowShift.start_time, tomorrowClinic?.est_drive_minutes || 25, 15)
    const [lh, lm] = leave24.split(':').map(Number)
    const leaveTotalMin = (lh || 7) * 60 + (lm || 0)
    const wakeMin = (leaveTotalMin - 45 + 1440) % 1440
    const bedMin = (wakeMin - Math.round(7.5 * 60 + 15) + 1440) % 1440
    const fmt = (m: number) => {
      const hh = Math.floor(m / 60)
      const mm = m % 60
      return formatTime12h(`${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`)
    }
    return {
      bedtime: fmt(bedMin),
      detail: `Tomorrow: ${tomorrowClinic?.name || tomorrowShift.clinic_id} (${formatTime12h(tomorrowShift.start_time)}) · Leave ${formatTime12h(leave24)}`,
    }
  })()

  // Strict Calendar Purview for Today
  const todayShift = data.shifts.find((s) => s.date === today)
  const todayGoogleEvents = googleEvents.filter(
    (ev) =>
      ev.dateIso === today &&
      isGoogleCalendarEventInPurview({
        title: ev.title,
        location: ev.location,
        description: ev.calendarName || '',
        isAddedByUser: ev.addedByUser !== false,
        geistSyncKey: ev.geistSyncKey || '',
      })
  )
  const todaySessions = data.mbSessions.filter((s) => s.date === today && !UNKNOWN_NAMES.has(s.scout_name))
  const todayCouncil = data.councilEvents.filter((e) => e.date === today && isCouncilEventInPurview(e))
  const todayFamilyDue = data.familyItems.filter((f) => !f.completed && f.due_date === today)

  // Time clock actions
  const handleClockIn = async (clinicId: string) => {
    const now = new Date()
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
    const created = await api.createTimeEntry({
      date: today,
      clinic_id: clinicId,
      clock_in_time: hhmm,
      clock_out_time: '',
      clock_in_epoch_ms: now.getTime(),
      clock_out_epoch_ms: 0,
      break_minutes: 0,
      break_start_epoch_ms: 0,
      notes: '',
    })
    await handleSaveSettings({ lastClockClinicId: clinicId })
    setData((p) => (p ? { ...p, timeEntries: [created, ...p.timeEntries] } : p))
  }

  const handleToggleBreak = async (entry: TimeEntry) => {
    const now = Date.now()
    const patch = isTimeEntryOnBreak(entry)
      ? {
          break_minutes: entry.break_minutes + Math.max(1, Math.round((now - entry.break_start_epoch_ms) / 60000)),
          break_start_epoch_ms: 0,
        }
      : { break_start_epoch_ms: now }
    const updated = await api.updateTimeEntry(entry.id, patch)
    setData((p) => (p ? { ...p, timeEntries: p.timeEntries.map((x) => (x.id === entry.id ? updated : x)) } : p))
  }

  const handleClockOut = async (entry: TimeEntry) => {
    const now = new Date()
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
    const extraBreak = isTimeEntryOnBreak(entry)
      ? Math.max(1, Math.round((now.getTime() - entry.break_start_epoch_ms) / 60000))
      : 0
    const updated = await api.updateTimeEntry(entry.id, {
      clock_out_time: hhmm,
      clock_out_epoch_ms: now.getTime(),
      break_minutes: entry.break_minutes + extraBreak,
      break_start_epoch_ms: 0,
    })
    setData((p) => (p ? { ...p, timeEntries: p.timeEntries.map((x) => (x.id === entry.id ? updated : x)) } : p))
  }

  const visibleNavTabs: { id: CleanTab; label: string; icon: typeof Home }[] =
    activeProfile.id === 'alyssa'
      ? [
          { id: 'family', label: 'Family', icon: Users },
          { id: 'scouting', label: 'Scouting', icon: Compass },
          { id: 'more', label: 'Vehicles', icon: Car },
        ]
      : activeProfile.id === 'aubree' || activeProfile.id === 'chase'
        ? [
            { id: 'scouting', label: 'Scouting', icon: Compass },
            { id: 'family', label: 'Family', icon: Users },
          ]
        : [
            { id: 'home', label: 'Home', icon: Home },
            { id: 'work', label: 'Work', icon: Clock },
            { id: 'scouting', label: 'Scouting', icon: Compass },
            { id: 'family', label: 'Family', icon: Users },
            { id: 'more', label: 'More', icon: Grid },
          ]

  const psGames = parsePs5Library(data.settings.v66PlayStationLibraryJson)
  const kia2023 = data.vehicles.find((v) => v.id === 'kia-2023') || data.vehicles[0]
  const kia2016 = data.vehicles.find((v) => v.id === 'kia-2016')
  const kiaCompliance = parseKia2023Compliance(data.settings.v53PaKiaCompliance)
  const homeBannerMode = normalizeHomeBannerMode(data.settings.v91HomeBannerMode)
  const homeCustomPhoto = (data.settings.v91HomeCustomPhotoDataUri || '').trim()
  const homeScene = resolveHomeDayNightScene(new Date().getHours(), Boolean(todayShift || activeEntry))
  const vehiclePhotosMap = parseKeyedPhotoMap(data.settings.v91VehiclePhotosJson)
  const psCustomCoversMap = parseKeyedPhotoMap(data.settings.v91Ps5CustomCoversJson)
  const isPsPosterGrid = (data.settings.v91Ps5ViewMode || 'GRID').toUpperCase() !== 'LIST'
  const journalPhotosMap = parseMultiPhotoGalleryMap(data.settings.v92JournalPhotosJson)
  const blueCardPhotosMap = parseKeyedPhotoMap(data.settings.v92BlueCardPhotosJson)
  const shiftPhotosMap = parseKeyedPhotoMap(data.settings.v92ShiftPhotosJson)
  const sharedListPhotosMap = parseKeyedPhotoMap(data.settings.v92SharedListPhotosJson)
  const psPhotoModeGalleryMap = parseMultiPhotoGalleryMap(data.settings.v92Ps5PhotoModeGalleryJson)

  const handleQuickRefresh = async () => {
    setQuickRefreshing(true)
    try {
      const fresh = await api.bootstrap()
      setData(fresh)
      await refreshAllGoogleServices(googleAccounts)
    } finally {
      window.setTimeout(() => setQuickRefreshing(false), 350)
    }
  }

  const completedScoutDates: Record<string, string> = (() => {
    try {
      return data.settings.mbScoutCompletedDatesJson ? JSON.parse(data.settings.mbScoutCompletedDatesJson) : {}
    } catch {
      return {}
    }
  })()

  return (
    <div className="min-h-screen flex flex-col bg-[var(--surface-canvas)] text-[var(--ink-primary)] pb-24">
      {/* Clean Minimal Top Bar */}
      <header className="sticky top-0 z-30 backdrop-blur-md bg-[var(--surface-canvas)]/90 border-b border-[var(--border-subtle)] ios-safe-top">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setTab(visibleNavTabs[0].id)}
            className="text-left"
          >
            <h1 className="text-xl font-bold tracking-tight">
              {tab === 'home' ? 'Geist' : visibleNavTabs.find((t) => t.id === tab)?.label || 'Geist'}
            </h1>
            <p className="text-xs text-[var(--ink-secondary)]">
              {activeProfile.id === 'you' ? buildGreeting() : `${activeProfile.shortLabel} · ${buildGreeting()}`}
            </p>
          </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => void handleQuickRefresh()}
              className="p-2.5 rounded-full hover:bg-[var(--surface-muted)] text-[var(--ink-secondary)]"
              title="Refresh schedule & sync"
            >
              <RefreshCw className={`w-4 h-4 ${quickRefreshing || googleSyncing ? 'animate-spin text-blue-600' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => {
                const next = !darkMode
                setDarkMode(next)
                void handleSaveSettings({ theme: next ? 'dark' : 'light' })
              }}
              className="p-2.5 rounded-full hover:bg-[var(--surface-muted)] text-[var(--ink-secondary)]"
              title="Toggle Light / Dark"
            >
              {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => setShowFamilySync(true)}
              className="p-2.5 rounded-full hover:bg-[var(--surface-muted)] text-[var(--ink-secondary)]"
              title="Family Profiles & Alyssa Sync"
            >
              <Users className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setShowGoogleHub(true)}
              className={`p-2.5 rounded-full hover:bg-[var(--surface-muted)] ${
                googleAccounts.length > 0 ? 'text-blue-600 dark:text-blue-400' : 'text-[var(--ink-secondary)]'
              }`}
              title="Google Account (Geisty3@gmail.com)"
            >
              <UserCircle2 className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Stage — Calm, Spacious, Max-Width 2XL */}
      <main className="flex-1 w-full max-w-2xl mx-auto px-4 py-4 space-y-4">
        {/* ================================================================ */}
        {/* 1. HOME TAB                                                      */}
        {/* ================================================================ */}
        {tab === 'home' && (
          <>
            {/* Wave 16: Optional Subtle Rounded Day/Night Scenic or Custom Family Photo Banner */}
            {homeBannerMode !== 'HIDDEN' && (
              <section className="relative h-36 rounded-3xl overflow-hidden border border-[var(--border-subtle)] bg-[var(--surface-muted)]">
                <img
                  src={
                    homeBannerMode === 'CUSTOM_PHOTO' && homeCustomPhoto
                      ? homeCustomPhoto
                      : homeScene.mediaUrl
                  }
                  alt={homeBannerMode === 'CUSTOM_PHOTO' && homeCustomPhoto ? 'Family banner' : homeScene.caption}
                  className="w-full h-full object-cover transition-opacity duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/10" />
                <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
                  <div>
                    <p className="text-white text-sm font-bold drop-shadow-sm">
                      {homeBannerMode === 'CUSTOM_PHOTO' && homeCustomPhoto
                        ? 'Geist Family'
                        : homeScene.caption}
                    </p>
                    <p className="text-white/95 text-xs font-medium drop-shadow-sm">
                      {todayShift
                        ? `${clinicMap.get(todayShift.clinic_id)?.name || todayShift.clinic_id} · ${formatTime12h(todayShift.start_time)}`
                        : 'Birdsboro, PA'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowBannerCustomize((v) => !v)}
                    className="p-2 rounded-full bg-black/60 hover:bg-black/80 text-white backdrop-blur-xs transition-colors"
                    title="Customize or hide photo header"
                  >
                    <Camera className="w-4 h-4" />
                  </button>
                </div>
              </section>
            )}

            {showBannerCustomize && (
              <section className="surface-card rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold">Home Photo Header</p>
                  <button
                    type="button"
                    onClick={() => setShowBannerCustomize(false)}
                    className="text-xs text-blue-600 dark:text-blue-400 font-semibold"
                  >
                    Done
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSaveSettings({ v91HomeBannerMode: 'AUTO_DAY_NIGHT' })}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold ${
                      homeBannerMode === 'AUTO_DAY_NIGHT'
                        ? 'bg-blue-600 text-white'
                        : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    Day / Night Scenic
                  </button>
                  <label className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[var(--surface-muted)] hover:bg-blue-50 dark:hover:bg-blue-950/50 cursor-pointer inline-flex items-center gap-1.5">
                    <Camera className="w-3.5 h-3.5" />
                    Choose Family Photo
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0]
                        if (!file) return
                        const uri = await compressImageFileToDataUri(file, 960, 0.8)
                        await handleSaveSettings({
                          v91HomeCustomPhotoDataUri: uri,
                          v91HomeBannerMode: 'CUSTOM_PHOTO',
                        })
                        setShowBannerCustomize(false)
                        e.target.value = ''
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={async () => {
                      await handleSaveSettings({ v91HomeBannerMode: 'HIDDEN' })
                      setShowBannerCustomize(false)
                    }}
                    className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[var(--surface-muted)] text-[var(--ink-secondary)] inline-flex items-center gap-1.5"
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                    Hide Banner
                  </button>
                </div>
              </section>
            )}

            {/* Quick Time Clock Card with Smooth Animated State Transitions */}
            <section
              className={`rounded-3xl p-5 border transition-all duration-300 ease-out ${
                activeEntry
                  ? isTimeEntryOnBreak(activeEntry)
                    ? 'bg-amber-50/80 border-amber-200 dark:bg-amber-950/35 dark:border-amber-800'
                    : 'bg-blue-50 border-blue-200 dark:bg-blue-950/50 dark:border-blue-800'
                  : 'surface-card'
              }`}
            >
              {activeEntry ? (
                <div className="space-y-4 transition-all duration-300">
                  <div className="flex items-center justify-between">
                    <div>
                      <p
                        className={`text-xs font-semibold ${
                          isTimeEntryOnBreak(activeEntry)
                            ? 'text-amber-700 dark:text-amber-300'
                            : 'text-blue-700 dark:text-blue-300'
                        }`}
                      >
                        {isTimeEntryOnBreak(activeEntry) ? 'On Break' : 'Clocked In'} ·{' '}
                        {activeEntry.clinic_id === 'admin'
                          ? 'Admin / Training'
                          : clinicMap.get(activeEntry.clinic_id)?.name || activeEntry.clinic_id}
                      </p>
                      <p className="text-3xl font-bold font-mono mt-1 tracking-tight">
                        {formatHhMmSs(netWorkedSeconds(activeEntry, nowMs))}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setWorkSection('clock')
                        setTab('work')
                      }}
                      className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      History
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => void handleToggleBreak(activeEntry)}
                      className="py-3 px-4 rounded-full font-semibold text-sm bg-white/80 dark:bg-slate-800 border border-[var(--border-subtle)] flex items-center justify-center gap-2 transition-colors"
                    >
                      <Pause className="w-4 h-4" />
                      {isTimeEntryOnBreak(activeEntry) ? 'End Break' : 'Break'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleClockOut(activeEntry)}
                      className="py-3 px-4 rounded-full font-semibold text-sm bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center gap-2 transition-colors"
                    >
                      <Square className="w-4 h-4" />
                      Clock Out
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4 transition-all duration-300">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold">Time Clock</h2>
                      <p className="text-xs text-[var(--ink-secondary)]">
                        This week: {weekHrs.toFixed(2)}h · {formatUsd(weekGross)}
                      </p>
                    </div>
                    <select
                      value={selectedClockClinic}
                      onChange={(e) => setSelectedClockClinic(e.target.value)}
                      className="text-sm rounded-full px-3.5 py-2 bg-[var(--surface-muted)] border border-[var(--border-subtle)] font-medium max-w-[190px]"
                    >
                      <option value="admin">Admin / Training</option>
                      {data.clinics.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleClockIn(selectedClockClinic)}
                    className="w-full py-3.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                  >
                    <Play className="w-4 h-4" />
                    Clock In at{' '}
                    {selectedClockClinic === 'admin'
                      ? 'Admin / Training'
                      : clinicMap.get(selectedClockClinic)?.name || selectedClockClinic}
                  </button>
                </div>
              )}
            </section>

            {/* Today's Schedule & Tonight's Bedtime */}
            <section className="surface-card rounded-3xl p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold">Today</h2>
                <button
                  type="button"
                  onClick={() => {
                    setFamilySection('calendar')
                    setTab('family')
                  }}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Calendar
                </button>
              </div>

              {!todayShift &&
              todayGoogleEvents.length === 0 &&
              todaySessions.length === 0 &&
              todayCouncil.length === 0 &&
              todayFamilyDue.length === 0 ? (
                <p className="text-sm text-[var(--ink-secondary)]">Nothing scheduled for today.</p>
              ) : (
                <div className="space-y-2.5">
                  {todayShift && (
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-medium px-2.5 py-1 rounded-lg bg-[var(--surface-muted)]">
                        {formatTime12h(todayShift.start_time)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate">
                          Work · {clinicMap.get(todayShift.clinic_id)?.name || todayShift.clinic_id}
                        </p>
                      </div>
                    </div>
                  )}
                  {todaySessions.map((mb) => (
                    <div key={mb.id} className="flex items-center gap-3">
                      <span className="text-xs font-medium px-2.5 py-1 rounded-lg bg-[var(--surface-muted)]">
                        {formatTime12h(mb.start_time)}
                      </span>
                      <p className="text-sm font-medium truncate">Merit Badge · {mb.scout_name}</p>
                    </div>
                  ))}
                  {todayCouncil.map((ce) => (
                    <div key={ce.id} className="flex items-center gap-3">
                      <span className="text-xs font-medium px-2.5 py-1 rounded-lg bg-[var(--surface-muted)]">
                        {ce.time || 'Today'}
                      </span>
                      <p className="text-sm font-medium truncate">{ce.title}</p>
                    </div>
                  ))}
                  {todayGoogleEvents.slice(0, 5).map((ev) => (
                    <div key={ev.id} className="flex items-center gap-3">
                      <span className="text-xs font-medium px-2.5 py-1 rounded-lg bg-[var(--surface-muted)]">
                        {ev.allDay ? 'All day' : ev.timeLabel}
                      </span>
                      <p className="text-sm font-medium truncate">{ev.title}</p>
                    </div>
                  ))}
                  {todayFamilyDue.slice(0, 3).map((item) => (
                    <div key={item.id} className="flex items-center gap-3">
                      <span className="text-xs font-medium px-2.5 py-1 rounded-lg bg-[var(--surface-muted)]">
                        To-Do
                      </span>
                      <p className="text-sm font-medium truncate">{item.title}</p>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">Best Bedtime Tonight: {bedtimeSummary.bedtime}</p>
                  <p className="text-xs text-[var(--ink-secondary)]">{bedtimeSummary.detail}</p>
                </div>
              </div>
            </section>

            {/* Clean 2x3 Quick Launch Tiles */}
            <section className="grid grid-cols-2 gap-3">
              {[
                {
                  icon: Clock,
                  title: 'Shifts & Pay',
                  sub: '$21.96/hr · $0.76/mi',
                  go: () => {
                    setWorkSection('pay')
                    setTab('work')
                  },
                },
                {
                  icon: Compass,
                  title: "Kids' Scoutbook",
                  sub: 'Aubree & Chase',
                  go: () => {
                    setScoutSection('kids')
                    setTab('scouting')
                  },
                },
                {
                  icon: Car,
                  title: '2023 Kia Soul',
                  sub: 'Maintenance & GPS',
                  go: () => {
                    setMoreSection('kia')
                    setTab('more')
                  },
                },
                {
                  icon: Users,
                  title: 'Family List',
                  sub: 'Alyssa & Home',
                  go: () => {
                    setFamilySection('list')
                    setTab('family')
                  },
                },
                {
                  icon: BookOpen,
                  title: 'Journal',
                  sub: 'Pixel & Dreambeans',
                  go: () => {
                    setFamilySection('journal')
                    setTab('family')
                  },
                },
                {
                  icon: Gamepad2,
                  title: 'PlayStation',
                  sub: 'CFB 27, Madden & PS5',
                  go: () => {
                    setMoreSection('ps5')
                    setTab('more')
                  },
                },
              ].map((tile) => {
                const IconComp = tile.icon
                return (
                  <button
                    key={tile.title}
                    type="button"
                    onClick={tile.go}
                    className="surface-card rounded-2xl p-4 text-left flex items-center gap-3 hover:border-blue-400 transition-colors"
                  >
                    <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                      <IconComp className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{tile.title}</p>
                      <p className="text-xs text-[var(--ink-secondary)] truncate">{tile.sub}</p>
                    </div>
                  </button>
                )
              })}
            </section>
          </>
        )}

        {/* ================================================================ */}
        {/* 2. WORK TAB                                                      */}
        {/* ================================================================ */}
        {tab === 'work' && (
          <div className="space-y-4">
            <CleanSegmentBar
              options={[
                { id: 'clock', label: 'Clock & Shifts' },
                { id: 'pay', label: 'Pay & Mileage' },
                { id: 'gps', label: 'Auto GPS' },
              ]}
              value={workSection}
              onChange={(v) => setWorkSection(v as 'clock' | 'pay' | 'gps')}
            />

            {workSection === 'clock' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold">Previous Shifts</h2>
                  <button
                    type="button"
                    onClick={() => setShowAddEntry(true)}
                    className="px-3.5 py-2 rounded-full text-xs font-semibold bg-blue-600 text-white flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    Add Shift
                  </button>
                </div>

                {data.timeEntries.length === 0 ? (
                  <div className="surface-card rounded-2xl p-5 text-sm text-[var(--ink-secondary)]">
                    No shifts logged yet. Clock in on Home or tap Add Shift.
                  </div>
                ) : (
                  [...data.timeEntries]
                    .sort((a, b) => (b.date + b.clock_in_time).localeCompare(a.date + a.clock_in_time))
                    .map((entry) => {
                      const hrs = decimalHours(netWorkedSeconds(entry, nowMs))
                      const cName =
                        entry.clinic_id === 'admin'
                          ? 'Admin / Training'
                          : clinicMap.get(entry.clinic_id)?.name || entry.clinic_id
                      const hasShiftPhoto = Boolean(shiftPhotosMap[entry.id])
                      return (
                        <div
                          key={entry.id}
                          className="surface-card rounded-2xl p-4 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold flex items-center gap-1.5 flex-wrap">
                              <span>{entry.date} · {cName}</span>
                              {hasShiftPhoto && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-700 text-white text-[10px] font-bold">
                                  <Camera className="w-2.5 h-2.5" /> Photo
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-[var(--ink-secondary)]">
                              {formatTime12h(entry.clock_in_time)} –{' '}
                              {isTimeEntryActive(entry) ? 'Active' : formatTime12h(entry.clock_out_time)} ·{' '}
                              {entry.break_minutes}m break
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="text-right">
                              <p className="text-sm font-semibold">{hrs.toFixed(2)}h</p>
                              <p className="text-xs text-blue-600 dark:text-blue-400">
                                {formatUsd(hrs * hourlyRate)}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setEditingEntry(entry)}
                              className="p-2 rounded-full hover:bg-[var(--surface-muted)]"
                              title="Edit shift"
                            >
                              <Edit3 className="w-4 h-4 text-[var(--ink-secondary)]" />
                            </button>
                          </div>
                        </div>
                      )
                    })
                )}
              </div>
            )}

            {workSection === 'pay' && (
              <div className="space-y-4">
                <div className="surface-card rounded-3xl p-5 space-y-3">
                  <h2 className="text-base font-semibold">Pay &amp; Mileage</h2>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-2xl p-3.5 bg-[var(--surface-muted)]">
                      <p className="text-xs text-[var(--ink-secondary)]">This Week Pay</p>
                      <p className="text-xl font-bold mt-0.5">{formatUsd(weekGross)}</p>
                      <p className="text-xs text-[var(--ink-secondary)]">
                        {weekHrs.toFixed(2)}h @ ${hourlyRate.toFixed(2)}/hr
                      </p>
                    </div>
                    <div className="rounded-2xl p-3.5 bg-[var(--surface-muted)]">
                      <p className="text-xs text-[var(--ink-secondary)]">14-Day Mileage</p>
                      <p className="text-xl font-bold mt-0.5">{formatUsd(biweekReimbUsd)}</p>
                      <p className="text-xs text-[var(--ink-secondary)]">
                        {biweekReimbMi.toFixed(1)} mi @ ${mileRate.toFixed(2)}/mi
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-[var(--ink-secondary)]">
                    Pottstown, Douglassville, Exeter, Wyomissing &amp; West Lawn automatically calculate $0.00 mileage. All other clinics reimburse at $0.76/mi (-6.9 mi base deduction).
                  </p>
                </div>

                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold">Clinic Days &amp; Mileage</h2>
                  <button
                    type="button"
                    onClick={() => setShowAddShift(true)}
                    className="px-3.5 py-2 rounded-full text-xs font-semibold bg-blue-600 text-white flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    Add Clinic Day
                  </button>
                </div>

                {data.shifts.length === 0 ? (
                  <div className="surface-card rounded-2xl p-5 text-sm text-[var(--ink-secondary)]">
                    No clinic days added yet.
                  </div>
                ) : (
                  [...data.shifts]
                    .sort((a, b) => b.date.localeCompare(a.date))
                    .map((sh) => {
                      const eligible = isClinicReimbursable(sh.clinic_id)
                      const usd = computeReimbursementDollars(sh.round_trip_miles, undefined, mileRate, sh.clinic_id)
                      return (
                        <div
                          key={sh.id}
                          className="surface-card rounded-2xl p-4 flex items-center justify-between gap-3"
                        >
                          <div>
                            <p className="text-sm font-semibold">
                              {sh.date} · {clinicMap.get(sh.clinic_id)?.name || sh.clinic_id}
                            </p>
                            <p className="text-xs text-[var(--ink-secondary)]">
                              {formatTime12h(sh.start_time)} – {formatTime12h(sh.end_time)} · {sh.round_trip_miles} mi RT
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="text-right">
                              <p className="text-sm font-semibold text-blue-600 dark:text-blue-400">
                                {eligible ? formatUsd(usd) : '$0.00'}
                              </p>
                              <p className="text-[11px] text-[var(--ink-secondary)]">
                                {eligible ? 'Reimbursable' : 'Home rule'}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={async () => {
                                await api.deleteShift(sh.id)
                                setData((p) => (p ? { ...p, shifts: p.shifts.filter((x) => x.id !== sh.id) } : p))
                              }}
                              className="p-2 rounded-full hover:bg-[var(--surface-muted)]"
                            >
                              <Trash2 className="w-4 h-4 text-[var(--ink-secondary)]" />
                            </button>
                          </div>
                        </div>
                      )
                    })
                )}
              </div>
            )}

            {workSection === 'gps' && (
              <WebGpsRouteAndMileageCard
                clinics={data.clinics}
                vehicles={data.vehicles}
                activeVehicleId={data.settings.activeVehicleId || 'kia-2023'}
                settings={data.settings}
                autoGpsCommand={autoGpsCommand}
                onConsumeAutoGpsCommand={() => setAutoGpsCommand(null)}
                hasActiveClockPunch={Boolean(activeEntry)}
                onQuickClockInAtClinic={async (cid) => {
                  await handleClockIn(cid)
                }}
                onSaveSettings={handleSaveSettings}
                onAdjustVehicleOdometer={async (vid, deltaMiles) => {
                  const target = data.vehicles.find((v) => v.id === vid)
                  if (!target || target.odometer <= 0) return
                  const updated = await api.updateVehicle(vid, { odometer: target.odometer + deltaMiles })
                  setData((p) =>
                    p ? { ...p, vehicles: p.vehicles.map((v) => (v.id === vid ? updated : v)) } : p
                  )
                }}
              />
            )}
          </div>
        )}

        {/* ================================================================ */}
        {/* 3. SCOUTING TAB                                                  */}
        {/* ================================================================ */}
        {tab === 'scouting' && (
          <div className="space-y-4">
            <CleanSegmentBar
              options={
                activeProfile.id === 'you'
                  ? [
                      { id: 'kids', label: 'Aubree & Chase' },
                      { id: 'counseling', label: 'Counseling' },
                      { id: 'oa', label: 'OA & Events' },
                    ]
                  : [
                      { id: 'kids', label: 'Aubree & Chase' },
                      { id: 'oa', label: 'OA & Events' },
                    ]
              }
              value={scoutSection}
              onChange={(v) => setScoutSection(v as 'kids' | 'counseling' | 'oa')}
            />

            {scoutSection === 'kids' && (
              <ScoutbookPlusYouthWebCard
                settings={data.settings}
                onSaveSettings={handleSaveSettings}
                defaultScoutKey={activeProfile.id === 'chase' ? 'chase' : 'aubree'}
              />
            )}

            {scoutSection === 'counseling' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold">Merit Badge Scouts</h2>
                  <button
                    type="button"
                    onClick={() => setShowAddScout(true)}
                    className="px-3.5 py-2 rounded-full text-xs font-semibold bg-blue-600 text-white flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    Add Scout
                  </button>
                </div>

                {data.scoutProgress.filter((s) => !UNKNOWN_NAMES.has(s.scout_name)).length === 0 ? (
                  <div className="surface-card rounded-2xl p-5 text-sm text-[var(--ink-secondary)]">
                    No Scouts listed yet. Tap Add Scout to track a Merit Badge.
                  </div>
                ) : (
                  data.scoutProgress
                    .filter((s) => !UNKNOWN_NAMES.has(s.scout_name))
                    .map((sp) => {
                      const badge = data.meritBadges.find((b) => b.id === sp.badge_id)
                      const cDate = completedScoutDates[sp.id] || ''
                      const bcKey = counselorBlueCardPhotoKey(sp.id)
                      const bcPhoto = blueCardPhotosMap[bcKey]
                      const isExpanded = expandedBlueCardScoutId === sp.id
                      return (
                        <div key={sp.id} className="surface-card rounded-2xl p-4 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <p className="text-sm font-semibold flex items-center gap-1.5 flex-wrap">
                                <span>{sp.scout_name} · {badge?.name || sp.badge_id}</span>
                                {bcPhoto && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-700 text-white text-[10px] font-bold">
                                    <Camera className="w-2.5 h-2.5" /> Blue Card
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-[var(--ink-secondary)]">
                                {sp.troop ? `${sp.troop} · ` : ''}
                                {sp.status}
                                {cDate ? ` · Completed ${cDate}` : ''}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={async () => {
                                await api.deleteScoutProgress(sp.id)
                                setData((p) =>
                                  p ? { ...p, scoutProgress: p.scoutProgress.filter((x) => x.id !== sp.id) } : p
                                )
                              }}
                              className="p-2 rounded-full hover:bg-[var(--surface-muted)]"
                            >
                              <Trash2 className="w-4 h-4 text-[var(--ink-secondary)]" />
                            </button>
                          </div>
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2">
                              <label className="text-xs text-[var(--ink-secondary)]">Completed Date:</label>
                              <input
                                type="date"
                                value={cDate}
                                onChange={async (e) => {
                                  const val = e.target.value
                                  const nextMap = { ...completedScoutDates, [sp.id]: val }
                                  await handleSaveSettings({ mbScoutCompletedDatesJson: JSON.stringify(nextMap) })
                                  if (val && sp.status !== 'Completed') {
                                    const upd = await api.updateScoutProgress(sp.id, { status: 'Completed' })
                                    setData((p) =>
                                      p
                                        ? {
                                            ...p,
                                            scoutProgress: p.scoutProgress.map((x) => (x.id === sp.id ? upd : x)),
                                          }
                                        : p
                                    )
                                  }
                                }}
                                className="text-xs px-2.5 py-1 rounded-lg bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => setExpandedBlueCardScoutId(isExpanded ? null : sp.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-xs font-semibold"
                            >
                              <Camera className="w-3.5 h-3.5" />
                              {bcPhoto ? (isExpanded ? 'Hide Blue Card' : 'View Blue Card') : '3-Part Blue Card'}
                            </button>
                          </div>

                          {isExpanded && (
                            <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2.5">
                              <div className="flex items-center gap-2 flex-wrap">
                                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-blue-700 text-white text-xs font-bold cursor-pointer">
                                  <Camera className="w-3.5 h-3.5" />
                                  {bcPhoto ? 'Retake Blue Card' : 'Snap Blue Card'}
                                  <input
                                    type="file"
                                    accept="image/*"
                                    capture="environment"
                                    className="hidden"
                                    onChange={async (e) => {
                                      const file = e.target.files?.[0]
                                      if (!file) return
                                      const uri = await compressImageFileToDataUri(file, 960, 0.8)
                                      const nextJson = setKeyedPhoto(data.settings.v92BlueCardPhotosJson, bcKey, uri)
                                      await handleSaveSettings({ v92BlueCardPhotosJson: nextJson })
                                      e.target.value = ''
                                    }}
                                  />
                                </label>
                                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-xs font-semibold cursor-pointer">
                                  <ImageIcon className="w-3.5 h-3.5" />
                                  Gallery
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={async (e) => {
                                      const file = e.target.files?.[0]
                                      if (!file) return
                                      const uri = await compressImageFileToDataUri(file, 960, 0.8)
                                      const nextJson = setKeyedPhoto(data.settings.v92BlueCardPhotosJson, bcKey, uri)
                                      await handleSaveSettings({ v92BlueCardPhotosJson: nextJson })
                                      e.target.value = ''
                                    }}
                                  />
                                </label>
                                {bcPhoto && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const nextJson = setKeyedPhoto(data.settings.v92BlueCardPhotosJson, bcKey, '')
                                      await handleSaveSettings({ v92BlueCardPhotosJson: nextJson })
                                    }}
                                    className="text-xs font-semibold text-red-600 px-2 py-1"
                                  >
                                    Remove Photo
                                  </button>
                                )}
                              </div>
                              {bcPhoto && (
                                <img
                                  src={bcPhoto}
                                  alt="Signed 3-Part Blue Card"
                                  className="w-full max-h-60 object-contain rounded-xl border border-[var(--border-subtle)] bg-black/5"
                                />
                              )}
                            </div>
                          )}
                        </div>
                      )
                    })
                )}
              </div>
            )}

            {scoutSection === 'oa' && (
              <div className="space-y-4">
                <div className="surface-card rounded-3xl p-5 space-y-2">
                  <h2 className="text-base font-semibold">Kittatinny Lodge #5 (OA)</h2>
                  <p className="text-xs text-[var(--ink-secondary)]">
                    Hawk Mountain Council #528 · Frontier District
                  </p>
                </div>

                <div className="space-y-2">
                  <h3 className="text-sm font-semibold">Hawk Mountain &amp; Frontier Events</h3>
                  {data.councilEvents.filter(isCouncilEventInPurview).length === 0 ? (
                    <div className="surface-card rounded-2xl p-5 text-sm text-[var(--ink-secondary)]">
                      Synced Hawk Mountain &amp; Frontier events appear automatically on your Calendar.
                    </div>
                  ) : (
                    data.councilEvents.filter(isCouncilEventInPurview).map((ev) => (
                      <div key={ev.id} className="surface-card rounded-2xl p-4 flex items-center justify-between">
                        <div>
                          <p className="text-sm font-semibold">
                            {ev.date} · {ev.title}
                          </p>
                          <p className="text-xs text-[var(--ink-secondary)]">{ev.location}</p>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.deleteCouncilEvent(ev.id)
                            setData((p) =>
                              p ? { ...p, councilEvents: p.councilEvents.filter((x) => x.id !== ev.id) } : p
                            )
                          }}
                          className="p-2 rounded-full hover:bg-[var(--surface-muted)]"
                        >
                          <Trash2 className="w-4 h-4 text-[var(--ink-secondary)]" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================================================================ */}
        {/* 4. FAMILY TAB                                                    */}
        {/* ================================================================ */}
        {tab === 'family' && (
          <div className="space-y-4">
            <CleanSegmentBar
              options={[
                { id: 'list', label: 'Shared List' },
                { id: 'calendar', label: 'Calendar' },
                { id: 'journal', label: 'Journal' },
              ]}
              value={familySection}
              onChange={(v) => setFamilySection(v as 'list' | 'calendar' | 'journal')}
            />

            {familySection === 'list' && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {[
                    ['all', 'All'],
                    ['alyssa', 'Alyssa & Shared'],
                    ['aubree', 'Aubree'],
                    ['chase', 'Chase'],
                    ['donna', 'Mom (Donna)'],
                    ['danny', 'Danny'],
                  ].map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setFamilyFilter(id)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap ${
                        familyFilter === id
                          ? 'bg-blue-700 text-white'
                          : 'bg-[var(--surface-muted)] text-[var(--ink-primary)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="surface-card rounded-2xl p-4 space-y-3">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault()
                      if (!newFamilyText.trim()) return
                      const lane = (familyFilter === 'all' ? 'alyssa' : familyFilter) as FamilyLane
                      const created = await api.createFamilyItem({
                        lane,
                        item_type: 'task',
                        title: newFamilyText.trim(),
                        subtag: '',
                        due_date: '',
                        notes: '',
                      })
                      const draftPhoto = newFamilyPhotoDraft
                      setNewFamilyText('')
                      setNewFamilyPhotoDraft('')
                      setData((p) => {
                        if (!p) return p
                        const next = { ...p, familyItems: [created, ...p.familyItems] }
                        scheduleAutoDriveBackup(next)
                        return next
                      })
                      if (draftPhoto) {
                        const nextPhotos = setKeyedPhoto(data.settings.v92SharedListPhotosJson, created.id, draftPhoto)
                        await handleSaveSettings({ v92SharedListPhotosJson: nextPhotos })
                      }
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      value={newFamilyText}
                      onChange={(e) => setNewFamilyText(e.target.value)}
                      placeholder="Add shared item..."
                      className="flex-1 px-3.5 py-2.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-sm"
                    />
                    <label
                      className={`p-2.5 rounded-xl border border-[var(--border-subtle)] cursor-pointer ${
                        newFamilyPhotoDraft ? 'bg-blue-700 text-white' : 'bg-[var(--surface-muted)] text-[var(--ink-primary)]'
                      }`}
                      title="Attach product/filter photo so Chad or Alyssa grabs the exact item"
                    >
                      <Camera className="w-4 h-4" />
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0]
                          if (!file) return
                          const uri = await compressImageFileToDataUri(file, 720, 0.78)
                          setNewFamilyPhotoDraft(uri)
                          e.target.value = ''
                        }}
                      />
                    </label>
                    <button
                      type="submit"
                      className="px-4 py-2.5 rounded-xl bg-blue-700 text-white text-sm font-semibold"
                    >
                      Add
                    </button>
                  </form>
                  {newFamilyPhotoDraft && (
                    <div className="flex items-center gap-2.5">
                      <img
                        src={newFamilyPhotoDraft}
                        alt="Attached item preview"
                        className="w-12 h-12 rounded-xl object-cover border border-[var(--border-subtle)]"
                      />
                      <span className="text-xs text-[var(--ink-secondary)]">Photo ready to attach</span>
                      <button
                        type="button"
                        onClick={() => setNewFamilyPhotoDraft('')}
                        className="text-xs font-semibold text-red-600"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-xs text-[var(--ink-secondary)]">
                    <span>Syncs with Alyssa&apos;s iPhone 15 Plus (including item photos)</span>
                    <button
                      type="button"
                      onClick={() => setShowFamilySync(true)}
                      className="font-semibold text-blue-700 dark:text-blue-400 flex items-center gap-1"
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      Family Sync
                    </button>
                  </div>
                </div>

                {data.familyItems.filter((i) => familyFilter === 'all' || i.lane === familyFilter).length === 0 ? (
                  <div className="surface-card rounded-2xl p-5 text-sm text-[var(--ink-secondary)]">
                    No items in this list yet.
                  </div>
                ) : (
                  data.familyItems
                    .filter((i) => familyFilter === 'all' || i.lane === familyFilter)
                    .map((item) => {
                      const itemPhoto = sharedListPhotosMap[item.id]
                      return (
                      <div
                        key={item.id}
                        className="surface-card rounded-2xl px-4 py-3 flex items-center justify-between gap-3"
                      >
                        <label className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={item.completed}
                            onChange={async () => {
                              const upd = await api.updateFamilyItem(item.id, { completed: !item.completed })
                              setData((p) =>
                                p
                                  ? { ...p, familyItems: p.familyItems.map((x) => (x.id === item.id ? upd : x)) }
                                  : p
                              )
                            }}
                            className="w-4 h-4 rounded accent-blue-700"
                          />
                          <span
                            className={`text-sm truncate ${
                              item.completed ? 'line-through text-[var(--ink-secondary)]' : 'font-medium'
                            }`}
                          >
                            {item.title}
                          </span>
                        </label>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {itemPhoto ? (
                            <button
                              type="button"
                              onClick={() => setPreviewListPhotoItem({ id: item.id, title: item.title })}
                              className="w-10 h-10 rounded-xl overflow-hidden border border-[var(--border-subtle)]"
                              title="View item photo"
                            >
                              <img src={itemPhoto} alt={item.title} className="w-full h-full object-cover" />
                            </button>
                          ) : (
                            <label
                              className="p-1.5 rounded-full hover:bg-[var(--surface-muted)] cursor-pointer text-[var(--ink-secondary)]"
                              title="Add item photo"
                            >
                              <Camera className="w-4 h-4" />
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={async (e) => {
                                  const file = e.target.files?.[0]
                                  if (!file) return
                                  const uri = await compressImageFileToDataUri(file, 720, 0.78)
                                  const nextPhotos = setKeyedPhoto(data.settings.v92SharedListPhotosJson, item.id, uri)
                                  await handleSaveSettings({ v92SharedListPhotosJson: nextPhotos })
                                  e.target.value = ''
                                }}
                              />
                            </label>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              await api.deleteFamilyItem(item.id)
                              setData((p) =>
                                p ? { ...p, familyItems: p.familyItems.filter((x) => x.id !== item.id) } : p
                              )
                              if (itemPhoto) {
                                const nextPhotos = setKeyedPhoto(data.settings.v92SharedListPhotosJson, item.id, '')
                                await handleSaveSettings({ v92SharedListPhotosJson: nextPhotos })
                              }
                            }}
                            className="p-1.5 rounded-full hover:bg-[var(--surface-muted)]"
                          >
                            <Trash2 className="w-4 h-4 text-[var(--ink-secondary)]" />
                          </button>
                        </div>
                      </div>
                      )
                    })
                )}

                {previewListPhotoItem && sharedListPhotosMap[previewListPhotoItem.id] && (
                  <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
                    <div className="surface-card rounded-3xl p-5 w-full max-w-sm space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-base font-bold truncate">{previewListPhotoItem.title}</h3>
                        <button
                          type="button"
                          onClick={() => setPreviewListPhotoItem(null)}
                          className="p-1.5 rounded-full hover:bg-[var(--surface-muted)]"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <img
                        src={sharedListPhotosMap[previewListPhotoItem.id]}
                        alt={previewListPhotoItem.title}
                        className="w-full max-h-72 object-contain rounded-2xl border border-[var(--border-subtle)] bg-black/5"
                      />
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={async () => {
                            const nextPhotos = setKeyedPhoto(
                              data.settings.v92SharedListPhotosJson,
                              previewListPhotoItem.id,
                              ''
                            )
                            await handleSaveSettings({ v92SharedListPhotosJson: nextPhotos })
                            setPreviewListPhotoItem(null)
                          }}
                          className="text-xs font-semibold text-red-600"
                        >
                          Remove Photo
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewListPhotoItem(null)}
                          className="px-4 py-2 rounded-full bg-blue-700 text-white text-xs font-semibold"
                        >
                          Done
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {familySection === 'calendar' && (
              <UnifiedCalendarModule
                data={data}
                googleEvents={googleEvents}
                autopilotRunning={false}
                onRunAutopilotNow={async () => {}}
                onSaveSettings={handleSaveSettings}
                onOpenGoogleHub={() => setShowGoogleHub(true)}
                onCreateShift={async (payload) => {
                  const res = await api.createShift(payload)
                  setData((p) => (p ? { ...p, shifts: [res.shift, ...p.shifts], vehicles: res.vehicles } : p))
                }}
                onCreateMbSession={async (payload) => {
                  const created = await api.createMbSession(payload)
                  setData((p) => (p ? { ...p, mbSessions: [created, ...p.mbSessions] } : p))
                }}
                onCreateCouncilEvent={async (payload) => {
                  const created = await api.createCouncilEvent(payload)
                  setData((p) => (p ? { ...p, councilEvents: [created, ...p.councilEvents] } : p))
                }}
                onCreateFamilyItem={async (payload) => {
                  const created = await api.createFamilyItem(payload)
                  setData((p) => (p ? { ...p, familyItems: [created, ...p.familyItems] } : p))
                }}
                onToggleFamilyItem={async (item: FamilyItem) => {
                  const upd = await api.updateFamilyItem(item.id, { completed: !item.completed })
                  setData((p) =>
                    p ? { ...p, familyItems: p.familyItems.map((x) => (x.id === item.id ? upd : x)) } : p
                  )
                }}
              />
            )}

            {familySection === 'journal' && (() => {
              const activeJournalKey = journalPhotoEntryKey(today, journalMode)
              const activeJournalPhotos = journalPhotosMap[activeJournalKey] || []
              return (
              <div className="space-y-4">
                <div className="surface-card rounded-3xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-semibold">Journal &amp; Dreambeans</h2>
                    <div className="flex gap-1.5">
                      {(['morning', 'evening'] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setJournalMode(m)}
                          className={`px-3 py-1 rounded-full text-xs font-semibold capitalize ${
                            journalMode === m
                              ? 'bg-blue-700 text-white'
                              : 'bg-[var(--surface-muted)] text-[var(--ink-primary)]'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea
                    rows={5}
                    value={journalText}
                    onChange={(e) => setJournalText(e.target.value)}
                    placeholder={`Write ${journalMode} reflection for ${today}...`}
                    className="w-full p-3.5 rounded-2xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-sm"
                  />

                  {/* Wave 17: 1..3 Photo Memories attached to Morning or Evening Journal */}
                  {activeJournalPhotos.length > 0 && (
                    <div className="flex items-center gap-2.5 flex-wrap">
                      {activeJournalPhotos.map((uri, idx) => (
                        <div key={idx} className="relative w-20 h-20 rounded-2xl overflow-hidden border border-[var(--border-subtle)]">
                          <img src={uri} alt={`Memory ${idx + 1}`} className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={async () => {
                              const nextJson = removeMultiPhotoAt(
                                data.settings.v92JournalPhotosJson,
                                activeJournalKey,
                                idx
                              )
                              await handleSaveSettings({ v92JournalPhotosJson: nextJson })
                            }}
                            className="absolute top-1 right-1 p-1 rounded-full bg-black/70 text-white"
                            title="Remove photo"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {activeJournalPhotos.length < 3 && (
                    <div className="flex items-center gap-2 flex-wrap">
                      <label className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-xs font-semibold cursor-pointer">
                        <Camera className="w-3.5 h-3.5" />
                        Snap Photo
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0]
                            if (!file) return
                            const uri = await compressImageFileToDataUri(file, 960, 0.8)
                            const nextJson = addMultiPhoto(data.settings.v92JournalPhotosJson, activeJournalKey, uri, 3)
                            await handleSaveSettings({ v92JournalPhotosJson: nextJson })
                            e.target.value = ''
                          }}
                        />
                      </label>
                      <label className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-xs font-semibold cursor-pointer">
                        <ImageIcon className="w-3.5 h-3.5" />
                        Add Photo ({activeJournalPhotos.length}/3)
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0]
                            if (!file) return
                            const uri = await compressImageFileToDataUri(file, 960, 0.8)
                            const nextJson = addMultiPhoto(data.settings.v92JournalPhotosJson, activeJournalKey, uri, 3)
                            await handleSaveSettings({ v92JournalPhotosJson: nextJson })
                            e.target.value = ''
                          }}
                        />
                      </label>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={async () => {
                        const saved = await api.saveJournalEntry({
                          entry_date: today,
                          mode: journalMode,
                          prompt_1: journalText.trim(),
                          prompt_2: '',
                          prompt_3: '',
                          prompt_4: '',
                          prompt_5: '',
                        })
                        setData((p) => {
                          if (!p) return p
                          const others = p.journalEntries.filter(
                            (x) => !(x.entry_date === today && x.mode === journalMode)
                          )
                          return { ...p, journalEntries: [saved, ...others] }
                        })
                      }}
                      className="py-2.5 px-4 rounded-full bg-blue-700 text-white text-sm font-semibold flex items-center justify-center gap-2"
                    >
                      <Check className="w-4 h-4" />
                      Save Entry
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const text = `${journalMode === 'morning' ? 'Morning' : 'Evening'} Journal (${today})\n\n${journalText}`
                        await shareJournalEntryWithPhotosWeb(
                          `Journal · ${today}`,
                          text,
                          activeJournalPhotos
                        ).catch(() => {})
                      }}
                      className="py-2.5 px-4 rounded-full bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-sm font-semibold flex items-center justify-center gap-2"
                    >
                      <Share2 className="w-4 h-4" />
                      Pixel / Dreambeans
                    </button>
                  </div>
                </div>

                {data.journalEntries.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold">Recent Entries</h3>
                    {[...data.journalEntries]
                      .sort((a, b) => b.entry_date.localeCompare(a.entry_date))
                      .slice(0, 12)
                      .map((je) => {
                        const photos = journalPhotosMap[journalPhotoEntryKey(je.entry_date, je.mode)] || []
                        return (
                          <div
                            key={je.id}
                            className="surface-card rounded-2xl p-4 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold uppercase tracking-wide text-[var(--ink-secondary)]">
                                {je.entry_date} · {je.mode}
                                {photos.length > 0 ? ` · ${photos.length} photo${photos.length > 1 ? 's' : ''}` : ''}
                              </p>
                              <p className="text-sm mt-0.5 line-clamp-2">
                                {[je.prompt_1, je.prompt_2].filter(Boolean).join(' · ') || 'Photo memory'}
                              </p>
                            </div>
                            {photos[0] && (
                              <img
                                src={photos[0]}
                                alt="Journal memory"
                                className="w-12 h-12 rounded-xl object-cover shrink-0 border border-[var(--border-subtle)]"
                              />
                            )}
                          </div>
                        )
                      })}
                  </div>
                )}
              </div>
              )
            })()}
          </div>
        )}

        {/* ================================================================ */}
        {/* 5. MORE TAB — 2023 KIA SOUL | PLAYSTATION | ACCOUNT & SYNC       */}
        {/* ================================================================ */}
        {tab === 'more' && (
          <div className="space-y-4">
            <CleanSegmentBar
              options={
                activeProfile.id === 'alyssa'
                  ? [
                      { id: 'kia', label: 'Kia Garage' },
                      { id: 'settings', label: 'Sync & Account' },
                    ]
                  : [
                      { id: 'kia', label: '2023 Kia Soul' },
                      { id: 'ps5', label: 'PlayStation' },
                      { id: 'settings', label: 'Account & Sync' },
                    ]
              }
              value={moreSection}
              onChange={(v) => setMoreSection(v as 'kia' | 'ps5' | 'settings')}
            />

            {moreSection === 'kia' && kia2023 && (
              <div className="space-y-4">
                <div className="surface-card rounded-3xl p-5 space-y-4">
                  {/* Wave 16: Real 2023 Kia Soul Photo Header */}
                  <div className="relative h-40 rounded-2xl overflow-hidden bg-[var(--surface-muted)] border border-[var(--border-subtle)]">
                    <img
                      src={vehiclePhotosMap[kia2023.id] || './media/photo_kia_soul.jpg'}
                      alt={kia2023.name}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                    <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/55 hover:bg-black/75 text-white text-xs font-semibold backdrop-blur-xs cursor-pointer">
                        <Camera className="w-3.5 h-3.5" />
                        {vehiclePhotosMap[kia2023.id] ? 'Change Photo' : 'Add Car Photo'}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0]
                            if (!file) return
                            const uri = await compressImageFileToDataUri(file, 900, 0.8)
                            const nextJson = setKeyedPhoto(data.settings.v91VehiclePhotosJson, kia2023.id, uri)
                            await handleSaveSettings({ v91VehiclePhotosJson: nextJson })
                            e.target.value = ''
                          }}
                        />
                      </label>
                      {vehiclePhotosMap[kia2023.id] && (
                        <button
                          type="button"
                          onClick={async () => {
                            const nextJson = setKeyedPhoto(data.settings.v91VehiclePhotosJson, kia2023.id, '')
                            await handleSaveSettings({ v91VehiclePhotosJson: nextJson })
                          }}
                          className="px-2.5 py-1.5 rounded-full bg-black/55 hover:bg-black/75 text-white text-xs font-semibold backdrop-blur-xs"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-lg font-bold">{kia2023.name}</h2>
                      <p className="text-xs text-[var(--ink-secondary)]">
                        {kia2023.odometer > 0 ? `${kia2023.odometer.toLocaleString()} mi odometer` : 'Tap Edit to set odometer'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowKiaEdit(!showKiaEdit)}
                      className="px-3.5 py-2 rounded-full text-xs font-semibold bg-[var(--surface-muted)] border border-[var(--border-subtle)] flex items-center gap-1.5"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      {showKiaEdit ? 'Close' : 'Edit'}
                    </button>
                  </div>

                  <div className="space-y-2.5 text-sm border-t border-[var(--border-subtle)] pt-3">
                    <div>
                      <p className="text-xs text-[var(--ink-secondary)]">Next Grease &amp; Oil Change</p>
                      <p className="font-medium">
                        {(kia2023.last_oil_odometer + kia2023.oil_interval_miles).toLocaleString()} mi (every{' '}
                        {kia2023.oil_interval_miles.toLocaleString()} mi)
                        {kiaCompliance.nextGreaseOilDueDateIso ? ` · Due ${kiaCompliance.nextGreaseOilDueDateIso}` : ''}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-[var(--ink-secondary)]">PA Inspection &amp; Emissions</p>
                      <p className="font-medium">{kiaCompliance.inspectionDueYm}</p>
                    </div>
                    <div>
                      <p className="text-xs text-[var(--ink-secondary)]">PA Registration</p>
                      <p className="font-medium">
                        {kiaCompliance.regValidFromIso} to {kiaCompliance.regExpiresIso}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-[var(--ink-secondary)]">Insurance</p>
                      <p className="font-medium">
                        {kiaCompliance.insuranceCarrierCycle} · 6-Mo {kiaCompliance.insuranceEffectiveIso} to{' '}
                        {kiaCompliance.insuranceSixMonthExpiresIso}
                      </p>
                    </div>
                  </div>

                  {showKiaEdit && (
                    <KiaComplianceQuickEditor
                      odometer={kia2023.odometer}
                      nextOilOdo={kia2023.last_oil_odometer + kia2023.oil_interval_miles}
                      oilInterval={kia2023.oil_interval_miles}
                      compliance={kiaCompliance}
                      onSave={async (nextOdo, nextOilOdo, interval, nextComp) => {
                        const updVeh = await api.updateVehicle(kia2023.id, {
                          odometer: nextOdo,
                          oil_interval_miles: interval,
                          last_oil_odometer: Math.max(0, nextOilOdo - interval),
                          inspection_due: nextComp.inspectionDueYm,
                        })
                        await handleSaveSettings({
                          v53PaKiaCompliance: encodeKia2023Compliance(nextComp),
                        })
                        setData((p) =>
                          p ? { ...p, vehicles: p.vehicles.map((v) => (v.id === kia2023.id ? updVeh : v)) } : p
                        )
                        setShowKiaEdit(false)
                      }}
                    />
                  )}
                </div>

                {/* Alyssa's 2016 Kia Soul Card with Real Car Photo Support */}
                {kia2016 && (
                  <div className="surface-card rounded-3xl p-5 space-y-3">
                    {vehiclePhotosMap[kia2016.id] && (
                      <div className="relative h-36 rounded-2xl overflow-hidden bg-[var(--surface-muted)] border border-[var(--border-subtle)]">
                        <img
                          src={vehiclePhotosMap[kia2016.id]}
                          alt={kia2016.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold">{kia2016.name}</h3>
                        <p className="text-xs text-[var(--ink-secondary)]">
                          {kia2016.odometer > 0 ? `${kia2016.odometer.toLocaleString()} mi odometer` : 'Alyssa’s Kia Soul'}
                        </p>
                      </div>
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-xs font-semibold cursor-pointer">
                        <Camera className="w-3.5 h-3.5" />
                        {vehiclePhotosMap[kia2016.id] ? 'Change Photo' : 'Add Photo'}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0]
                            if (!file) return
                            const uri = await compressImageFileToDataUri(file, 900, 0.8)
                            const nextJson = setKeyedPhoto(data.settings.v91VehiclePhotosJson, kia2016.id, uri)
                            await handleSaveSettings({ v91VehiclePhotosJson: nextJson })
                            e.target.value = ''
                          }}
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            )}

            {moreSection === 'ps5' && (
              <div className="space-y-3">
                {/* CFB 27 & Madden 27 quick card */}
                <div className="surface-card rounded-3xl p-5 space-y-3">
                  <h2 className="text-base font-semibold">CFB 27 &amp; Madden 27</h2>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {data.downtimeGames.map((dg) => (
                      <div key={dg.id} className="rounded-2xl p-3.5 bg-[var(--surface-muted)] space-y-2">
                        <p className="text-sm font-semibold">{dg.title}</p>
                        <input
                          value={dg.team_name}
                          onChange={async (e) => {
                            const val = e.target.value
                            const upd = await api.updateDowntimeGame(dg.id, { team_name: val })
                            setData((p) =>
                              p ? { ...p, downtimeGames: p.downtimeGames.map((x) => (x.id === dg.id ? upd : x)) } : p
                            )
                          }}
                          className="w-full text-xs px-2.5 py-1.5 rounded-lg bg-[var(--surface-card)] border border-[var(--border-subtle)]"
                          placeholder="Team"
                        />
                        <div className="flex gap-2">
                          <input
                            value={dg.season_label}
                            onChange={async (e) => {
                              const upd = await api.updateDowntimeGame(dg.id, { season_label: e.target.value })
                              setData((p) =>
                                p ? { ...p, downtimeGames: p.downtimeGames.map((x) => (x.id === dg.id ? upd : x)) } : p
                              )
                            }}
                            className="flex-1 text-xs px-2.5 py-1.5 rounded-lg bg-[var(--surface-card)] border border-[var(--border-subtle)]"
                            placeholder="Season / Week"
                          />
                          <input
                            value={dg.record}
                            onChange={async (e) => {
                              const upd = await api.updateDowntimeGame(dg.id, { record: e.target.value })
                              setData((p) =>
                                p ? { ...p, downtimeGames: p.downtimeGames.map((x) => (x.id === dg.id ? upd : x)) } : p
                              )
                            }}
                            className="w-20 text-xs px-2.5 py-1.5 rounded-lg bg-[var(--surface-card)] border border-[var(--border-subtle)]"
                            placeholder="0-0"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex gap-1.5">
                    {(
                      [
                        ['ALL', `All (${psGames.length})`],
                        ['PLAYING', 'Playing'],
                        ['DONE', 'Completed'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setPsFilter(id)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold ${
                          psFilter === id
                            ? 'bg-blue-600 text-white'
                            : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {/* Wave 16: 2-Column Visual Poster Grid <-> List Toggle */}
                  <button
                    type="button"
                    onClick={() =>
                      void handleSaveSettings({ v91Ps5ViewMode: isPsPosterGrid ? 'LIST' : 'GRID' })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
                    title={isPsPosterGrid ? 'Switch to List View' : 'Switch to Cover Grid'}
                  >
                    {isPsPosterGrid ? <List className="w-3.5 h-3.5" /> : <Grid className="w-3.5 h-3.5" />}
                    {isPsPosterGrid ? 'List' : 'Covers'}
                  </button>
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault()
                    if (!newGameTitle.trim()) return
                    const next: Ps5WebGame[] = [
                      {
                        id: `ps-${Date.now()}`,
                        title: newGameTitle.trim(),
                        playStatus: 'Now Playing',
                        currentObjectiveNote: '',
                        platinumEarned: false,
                      },
                      ...psGames,
                    ]
                    setNewGameTitle('')
                    await handleSaveSettings({ v66PlayStationLibraryJson: JSON.stringify(next) })
                  }}
                  className="flex gap-2"
                >
                  <input
                    value={newGameTitle}
                    onChange={(e) => setNewGameTitle(e.target.value)}
                    placeholder="Add PlayStation game..."
                    className="flex-1 px-3.5 py-2 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] text-sm"
                  />
                  <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold">
                    Add
                  </button>
                </form>

                {(() => {
                  const filteredPs = psGames.filter((g) => {
                    if (psFilter === 'PLAYING') return g.playStatus === 'Now Playing' || g.playStatus === 'In Rotation'
                    if (psFilter === 'DONE') return g.playStatus.includes('Completed') || g.playStatus.includes('Platinum') || g.platinumEarned
                    return true
                  })

                  if (isPsPosterGrid) {
                    return (
                      <div className="grid grid-cols-2 gap-3">
                        {filteredPs.map((g) => {
                          const coverUri = psCustomCoversMap[g.id]
                          const shotCount = (psPhotoModeGalleryMap[g.id] || []).length
                          const pal = resolvePs5PosterPalette(g.id, g.title)
                          return (
                            <div
                              key={g.id}
                              onClick={() => setEditingPsGame(g)}
                              className="surface-card rounded-2xl overflow-hidden border border-[var(--border-subtle)] hover:border-blue-400 transition-colors cursor-pointer flex flex-col"
                            >
                              <div
                                className="relative h-28 w-full flex flex-col justify-between p-3 overflow-hidden"
                                style={
                                  coverUri
                                    ? undefined
                                    : { background: `linear-gradient(145deg, ${pal.topHex}, ${pal.bottomHex})` }
                                }
                              >
                                {coverUri ? (
                                  <>
                                    <img src={coverUri} alt={g.title} className="absolute inset-0 w-full h-full object-cover" />
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/15" />
                                  </>
                                ) : null}
                                <div className="relative flex items-center justify-between gap-1">
                                  <span
                                    className="text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-full bg-black/60 text-white backdrop-blur-xs"
                                  >
                                    {pal.shortBadge}
                                  </span>
                                  {g.platinumEarned && <span className="text-xs">🏆</span>}
                                </div>
                                {!coverUri && (
                                  <div
                                    className="relative text-2xl font-black tracking-tight"
                                    style={{ color: '#FFFFFF' }}
                                  >
                                    {pal.monogram}
                                  </div>
                                )}
                              </div>

                              <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                                <div>
                                  <p className="text-sm font-semibold leading-snug line-clamp-2">{g.title}</p>
                                  {g.currentObjectiveNote && (
                                    <p className="text-xs text-[var(--ink-secondary)] truncate mt-0.5">
                                      {g.currentObjectiveNote}
                                    </p>
                                  )}
                                </div>
                                <div className="flex items-center justify-between gap-1 pt-1">
                                  <button
                                    type="button"
                                    onClick={async (e) => {
                                      e.stopPropagation()
                                      const nextStatus =
                                        PS_STATUSES[(PS_STATUSES.indexOf(g.playStatus) + 1) % PS_STATUSES.length]
                                      const next = psGames.map((x) =>
                                        x.id === g.id ? { ...x, playStatus: nextStatus } : x
                                      )
                                      await handleSaveSettings({ v66PlayStationLibraryJson: JSON.stringify(next) })
                                    }}
                                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                                      g.playStatus === 'Now Playing'
                                        ? 'bg-blue-700 text-white'
                                        : 'bg-[var(--surface-muted)] text-[var(--ink-primary)]'
                                    }`}
                                  >
                                    {g.playStatus}
                                  </button>
                                  <span className="text-[11px] font-medium text-[var(--ink-secondary)]">
                                    {shotCount > 0 ? `${shotCount} shot${shotCount > 1 ? 's' : ''}` : 'Details'}
                                  </span>
                                </div>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )
                  }

                  return filteredPs.map((g) => (
                    <div
                      key={g.id}
                      onClick={() => setEditingPsGame(g)}
                      className="surface-card rounded-2xl p-4 flex items-center justify-between gap-3 cursor-pointer hover:border-blue-400 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {psCustomCoversMap[g.id] && (
                          <img
                            src={psCustomCoversMap[g.id]}
                            alt={g.title}
                            className="w-11 h-11 rounded-xl object-cover shrink-0 border border-[var(--border-subtle)]"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate">
                            {g.title} {g.platinumEarned ? '🏆' : ''}
                          </p>
                          {g.currentObjectiveNote && (
                            <p className="text-xs text-[var(--ink-secondary)] truncate">{g.currentObjectiveNote}</p>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={async (e) => {
                          e.stopPropagation()
                          const nextStatus =
                            PS_STATUSES[(PS_STATUSES.indexOf(g.playStatus) + 1) % PS_STATUSES.length]
                          const next = psGames.map((x) => (x.id === g.id ? { ...x, playStatus: nextStatus } : x))
                          await handleSaveSettings({ v66PlayStationLibraryJson: JSON.stringify(next) })
                        }}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 ${
                          g.playStatus === 'Now Playing'
                            ? 'bg-blue-700 text-white'
                            : 'bg-[var(--surface-muted)] text-[var(--ink-primary)]'
                        }`}
                      >
                        {g.playStatus}
                      </button>
                    </div>
                  ))
                })()}
              </div>
            )}

            {moreSection === 'settings' && (
              <div className="space-y-3">
                {/* Appearance · Home Photo Header */}
                <div className="surface-card rounded-2xl p-4 space-y-2.5">
                  <div>
                    <p className="text-sm font-semibold">Home Photo Header</p>
                    <p className="text-xs text-[var(--ink-secondary)]">
                      Subtle morning, daylight &amp; evening scenic photo or your own family photo on Home
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleSaveSettings({ v91HomeBannerMode: 'AUTO_DAY_NIGHT' })}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold ${
                        homeBannerMode === 'AUTO_DAY_NIGHT'
                          ? 'bg-blue-700 text-white'
                          : 'bg-[var(--surface-muted)] text-[var(--ink-primary)]'
                      }`}
                    >
                      Day / Night Scenic
                    </button>
                    <label
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
                        homeBannerMode === 'CUSTOM_PHOTO'
                          ? 'bg-blue-700 text-white'
                          : 'bg-[var(--surface-muted)] text-[var(--ink-primary)]'
                      }`}
                    >
                      <Camera className="w-3.5 h-3.5" />
                      Custom Family Photo
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0]
                          if (!file) return
                          const uri = await compressImageFileToDataUri(file, 960, 0.8)
                          await handleSaveSettings({
                            v91HomeCustomPhotoDataUri: uri,
                            v91HomeBannerMode: 'CUSTOM_PHOTO',
                          })
                          e.target.value = ''
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => void handleSaveSettings({ v91HomeBannerMode: 'HIDDEN' })}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold ${
                        homeBannerMode === 'HIDDEN'
                          ? 'bg-blue-700 text-white'
                          : 'bg-[var(--surface-muted)] text-[var(--ink-primary)]'
                      }`}
                    >
                      Hidden
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowGoogleHub(true)}
                  className="w-full surface-card rounded-2xl p-4 flex items-center justify-between text-left"
                >
                  <div>
                    <p className="text-sm font-semibold">
                      Google Account ({data.settings.defaultGoogleAccountEmail || 'Geisty3@gmail.com'})
                    </p>
                    <p className="text-xs text-[var(--ink-secondary)]">{googleStatus}</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[var(--ink-secondary)]" />
                </button>

                <button
                  type="button"
                  onClick={() => setShowFamilySync(true)}
                  className="w-full surface-card rounded-2xl p-4 flex items-center justify-between text-left"
                >
                  <div>
                    <p className="text-sm font-semibold">Alyssa&apos;s iPhone 15 Plus &amp; Family Sync</p>
                    <p className="text-xs text-[var(--ink-secondary)]">
                      Switch family profile, share link, or export/restore backup
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[var(--ink-secondary)]" />
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Clean Standard Bottom Navigation Bar */}
      {visibleNavTabs.length > 1 && (
        <nav className="fixed bottom-0 inset-x-0 z-30 bg-[var(--surface-card)]/95 backdrop-blur-md border-t border-[var(--border-subtle)] ios-safe-bottom">
          <div className="max-w-2xl mx-auto px-2 py-1.5 flex items-center justify-around">
            {visibleNavTabs.map((item) => {
              const IconComp = item.icon
              const active = tab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className="flex flex-col items-center gap-0.5 px-3 py-1 rounded-2xl min-w-[60px]"
                >
                  <div
                    className={`px-4 py-1 rounded-full transition-colors ${
                      active
                        ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200'
                        : 'text-[var(--ink-secondary)]'
                    }`}
                  >
                    <IconComp className="w-5 h-5" />
                  </div>
                  <span
                    className={`text-[11px] ${
                      active ? 'text-blue-800 dark:text-blue-200 font-bold' : 'text-[var(--ink-primary)] font-medium'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              )
            })}
          </div>
        </nav>
      )}

      {/* Clean Shift Edit / Add Modal */}
      {(showAddEntry || editingEntry) && (
        <TimeEntryModal
          existing={editingEntry}
          initialPhotoUri={editingEntry ? shiftPhotosMap[editingEntry.id] : undefined}
          clinics={data.clinics}
          defaultDate={today}
          onClose={() => {
            setShowAddEntry(false)
            setEditingEntry(null)
          }}
          onSave={async (payload, photoDataUri) => {
            let targetId = editingEntry?.id || ''
            if (editingEntry) {
              const upd = await api.updateTimeEntry(editingEntry.id, payload)
              targetId = upd.id
              setData((p) =>
                p ? { ...p, timeEntries: p.timeEntries.map((x) => (x.id === editingEntry.id ? upd : x)) } : p
              )
            } else {
              const created = await api.createTimeEntry(payload)
              targetId = created.id
              setData((p) => (p ? { ...p, timeEntries: [created, ...p.timeEntries] } : p))
            }
            if (targetId && photoDataUri !== undefined) {
              const nextShiftPhotos = setKeyedPhoto(data.settings.v92ShiftPhotosJson, targetId, photoDataUri)
              await handleSaveSettings({ v92ShiftPhotosJson: nextShiftPhotos })
            }
            setShowAddEntry(false)
            setEditingEntry(null)
          }}
          onDelete={
            editingEntry
              ? async () => {
                  const delId = editingEntry.id
                  await api.deleteTimeEntry(delId)
                  setData((p) =>
                    p ? { ...p, timeEntries: p.timeEntries.filter((x) => x.id !== delId) } : p
                  )
                  if (shiftPhotosMap[delId]) {
                    const nextShiftPhotos = setKeyedPhoto(data.settings.v92ShiftPhotosJson, delId, '')
                    await handleSaveSettings({ v92ShiftPhotosJson: nextShiftPhotos })
                  }
                  setEditingEntry(null)
                }
              : undefined
          }
        />
      )}

      {/* Add Clinic Day Modal */}
      {showAddShift && (
        <AddClinicDayModal
          clinics={data.clinics}
          defaultDate={today}
          onClose={() => setShowAddShift(false)}
          onSave={async (payload) => {
            const res = await api.createShift(payload)
            setData((p) => (p ? { ...p, shifts: [res.shift, ...p.shifts], vehicles: res.vehicles } : p))
            setShowAddShift(false)
          }}
        />
      )}

      {/* Add Merit Badge Scout Modal */}
      {showAddScout && (
        <AddScoutModal
          badges={data.meritBadges}
          onClose={() => setShowAddScout(false)}
          onSave={async (name, troop, badgeId) => {
            const created = await api.createScoutProgress({
              badge_id: badgeId,
              scout_name: name,
              troop,
              status: 'Counseling',
              prereqs_done: [],
              notes: '',
            })
            setData((p) => (p ? { ...p, scoutProgress: [created, ...p.scoutProgress] } : p))
            setShowAddScout(false)
          }}
        />
      )}

      {/* PlayStation Game Detail, Cover Art & Photo-Mode Gallery Modal */}
      {editingPsGame && (
        <Ps5GameDetailModal
          game={editingPsGame}
          customCoverUri={psCustomCoversMap[editingPsGame.id]}
          photoModeShots={psPhotoModeGalleryMap[editingPsGame.id] || []}
          onClose={() => setEditingPsGame(null)}
          onChangeCover={async (uri) => {
            const nextCovers = setKeyedPhoto(data.settings.v91Ps5CustomCoversJson, editingPsGame.id, uri)
            await handleSaveSettings({ v91Ps5CustomCoversJson: nextCovers })
          }}
          onAddPhotoModeShot={async (uri) => {
            const nextGallery = addMultiPhoto(data.settings.v92Ps5PhotoModeGalleryJson, editingPsGame.id, uri, 3)
            await handleSaveSettings({ v92Ps5PhotoModeGalleryJson: nextGallery })
          }}
          onRemovePhotoModeShot={async (idx) => {
            const nextGallery = removeMultiPhotoAt(data.settings.v92Ps5PhotoModeGalleryJson, editingPsGame.id, idx)
            await handleSaveSettings({ v92Ps5PhotoModeGalleryJson: nextGallery })
          }}
          onSave={async (updated) => {
            const next = psGames.map((x) => (x.id === updated.id ? updated : x))
            await handleSaveSettings({ v66PlayStationLibraryJson: JSON.stringify(next) })
            setEditingPsGame(null)
          }}
          onDelete={async () => {
            const next = psGames.filter((x) => x.id !== editingPsGame.id)
            const nextCovers = setKeyedPhoto(data.settings.v91Ps5CustomCoversJson, editingPsGame.id, '')
            await handleSaveSettings({
              v66PlayStationLibraryJson: JSON.stringify(next),
              v91Ps5CustomCoversJson: nextCovers,
            })
            setEditingPsGame(null)
          }}
        />
      )}

      {/* Google Account & Sync Hub */}
      {showGoogleHub && (
        <GoogleHubModal
          data={data}
          accounts={googleAccounts}
          events={googleEvents}
          tasks={googleTasks}
          gmail={googleGmail}
          syncing={googleSyncing}
          statusMsg={googleStatus}
          autoSyncCalendar={data.settings.autoSyncToGoogleCalendar === 'true'}
          onToggleAutoSyncCalendar={() =>
            void handleSaveSettings({
              autoSyncToGoogleCalendar: data.settings.autoSyncToGoogleCalendar === 'true' ? 'false' : 'true',
            })
          }
          onSetStatusMsg={setGoogleStatus}
          onRefreshAllServices={refreshAllGoogleServices}
          onRemoveTaskLocal={(tid) => setGoogleTasks((p) => p.filter((t) => t.id !== tid))}
          onChangeAccounts={setGoogleAccounts}
          onImportTaskToFamily={async (payload) => {
            const created = await api.createFamilyItem({ ...payload, item_type: 'task' })
            setData((p) => (p ? { ...p, familyItems: [created, ...p.familyItems] } : p))
          }}
          onMergeSyncedData={async (incoming) => {
            const merged = await api.importUniversalSync(incoming)
            setData(merged)
          }}
          onClose={() => setShowGoogleHub(false)}
        />
      )}

      {/* Family Profiles & Alyssa iPhone 15 Plus Sync Modal */}
      {showFamilySync && (
        <FamilyPortabilityCenterModal
          data={data}
          googleAccounts={googleAccounts}
          activeProfile={activeProfile}
          vaultUnlocked={vaultUnlocked}
          onSelectProfile={async (prof) => {
            await handleSaveSettings({
              activeFamilyProfile: prof.id,
              ...(prof.id === 'alyssa' ? { activeVehicleId: 'kia-2016' } : {}),
            })
            if (prof.id !== 'you') setTab('family')
          }}
          onSetVaultUnlocked={setVaultUnlocked}
          onSaveSettings={handleSaveSettings}
          onImportSyncPayload={async (incoming) => {
            const merged = await api.importUniversalSync(incoming)
            setData(merged)
          }}
          onClose={() => setShowFamilySync(false)}
        />
      )}
    </div>
  )
}

function CleanSegmentBar({
  options,
  value,
  onChange,
}: {
  options: { id: string; label: string }[]
  value: string
  onChange: (id: string) => void
}) {
  return (
    <div className="flex p-1 rounded-full bg-[var(--surface-muted)] border border-[var(--border-subtle)]">
      {options.map((opt) => {
        const active = opt.id === value
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`flex-1 py-2 px-3 rounded-full text-xs font-semibold transition-colors ${
              active
                ? 'bg-blue-700 text-white shadow-xs'
                : 'text-[var(--ink-primary)] hover:bg-[var(--surface-card)]/60'
            }`}
          >
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}

function KiaComplianceQuickEditor({
  odometer,
  nextOilOdo,
  oilInterval,
  compliance,
  onSave,
}: {
  odometer: number
  nextOilOdo: number
  oilInterval: number
  compliance: KiaWebCompliance
  onSave: (odo: number, nextOil: number, interval: number, comp: KiaWebCompliance) => Promise<void>
}) {
  const [odo, setOdo] = useState(String(odometer))
  const [nextOil, setNextOil] = useState(String(nextOilOdo))
  const [interval, setIntervalVal] = useState(String(oilInterval))
  const [oilDate, setOilDate] = useState(compliance.nextGreaseOilDueDateIso)
  const [insp, setInsp] = useState(compliance.inspectionDueYm)
  const [regFrom, setRegFrom] = useState(compliance.regValidFromIso)
  const [regTo, setRegTo] = useState(compliance.regExpiresIso)
  const [insCycle, setInsCycle] = useState(compliance.insuranceCarrierCycle)
  const [insFrom, setInsFrom] = useState(compliance.insuranceEffectiveIso)
  const [insTo, setInsTo] = useState(compliance.insuranceSixMonthExpiresIso)

  return (
    <div className="space-y-2.5 pt-3 border-t border-[var(--border-subtle)]">
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs">
          Odometer
          <input
            type="number"
            value={odo}
            onChange={(e) => setOdo(e.target.value)}
            className="mt-1 w-full px-3 py-2 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-sm"
          />
        </label>
        <label className="text-xs">
          Next Grease/Oil Miles
          <input
            type="number"
            value={nextOil}
            onChange={(e) => setNextOil(e.target.value)}
            className="mt-1 w-full px-3 py-2 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-sm"
          />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs">
          Oil Interval Miles
          <input
            type="number"
            value={interval}
            onChange={(e) => setIntervalVal(e.target.value)}
            className="mt-1 w-full px-3 py-2 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-sm"
          />
        </label>
        <label className="text-xs">
          Next Oil Due Date
          <input
            type="date"
            value={oilDate}
            onChange={(e) => setOilDate(e.target.value)}
            className="mt-1 w-full px-3 py-2 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-sm"
          />
        </label>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <label className="text-xs">
          Inspection (YYYY-MM)
          <input
            value={insp}
            onChange={(e) => setInsp(e.target.value)}
            className="mt-1 w-full px-3 py-2 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-sm"
          />
        </label>
        <label className="text-xs">
          Reg Valid From
          <input
            type="date"
            value={regFrom}
            onChange={(e) => setRegFrom(e.target.value)}
            className="mt-1 w-full px-3 py-2 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-sm"
          />
        </label>
        <label className="text-xs">
          Reg Expires
          <input
            type="date"
            value={regTo}
            onChange={(e) => setRegTo(e.target.value)}
            className="mt-1 w-full px-3 py-2 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-sm"
          />
        </label>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <label className="text-xs">
          Insurance
          <input
            value={insCycle}
            onChange={(e) => setInsCycle(e.target.value)}
            className="mt-1 w-full px-3 py-2 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-sm"
          />
        </label>
        <label className="text-xs">
          6-Mo Effective
          <input
            type="date"
            value={insFrom}
            onChange={(e) => setInsFrom(e.target.value)}
            className="mt-1 w-full px-3 py-2 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-sm"
          />
        </label>
        <label className="text-xs">
          6-Mo Expires
          <input
            type="date"
            value={insTo}
            onChange={(e) => setInsTo(e.target.value)}
            className="mt-1 w-full px-3 py-2 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-sm"
          />
        </label>
      </div>
      <button
        type="button"
        onClick={() =>
          void onSave(Number(odo) || 0, Number(nextOil) || 5000, Number(interval) || 5000, {
            inspectionDueYm: insp,
            regValidFromIso: regFrom,
            regExpiresIso: regTo,
            insuranceCarrierCycle: insCycle,
            insuranceEffectiveIso: insFrom,
            insuranceSixMonthExpiresIso: insTo,
            nextGreaseOilDueDateIso: oilDate,
          })
        }
        className="w-full py-2.5 rounded-full bg-blue-600 text-white text-sm font-semibold"
      >
        Save Vehicle Details
      </button>
    </div>
  )
}

function TimeEntryModal({
  existing,
  initialPhotoUri,
  clinics,
  defaultDate,
  onClose,
  onSave,
  onDelete,
}: {
  existing: TimeEntry | null
  initialPhotoUri?: string
  clinics: BootstrapData['clinics']
  defaultDate: string
  onClose: () => void
  onSave: (payload: Omit<TimeEntry, 'id'>, photoDataUri?: string) => Promise<void>
  onDelete?: () => Promise<void>
}) {
  const [date, setDate] = useState(existing?.date || defaultDate)
  const [clinicId, setClinicId] = useState(existing?.clinic_id || 'exeter')
  const [inTime, setInTime] = useState(existing?.clock_in_time || '08:00')
  const [outTime, setOutTime] = useState(existing?.clock_out_time || '17:00')
  const [breakMin, setBreakMin] = useState(String(existing?.break_minutes ?? 30))
  const [notes, setNotes] = useState(existing?.notes || '')
  const [photoUri, setPhotoUri] = useState<string | undefined>(initialPhotoUri)
  const [photoDirty, setPhotoDirty] = useState(false)

  return (
    <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4 overflow-y-auto">
      <div className="surface-card rounded-3xl p-6 w-full max-w-md space-y-4">
        <h3 className="text-lg font-bold">{existing ? 'Edit Shift' : 'Add Shift'}</h3>
        <div className="space-y-3">
          <select
            value={clinicId}
            onChange={(e) => setClinicId(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-sm"
          >
            <option value="admin">Admin / Training</option>
            {clinics.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="time"
              value={inTime}
              onChange={(e) => setInTime(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-sm"
            />
            <input
              type="time"
              value={outTime}
              onChange={(e) => setOutTime(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-sm"
            />
          </div>
          <input
            type="number"
            value={breakMin}
            onChange={(e) => setBreakMin(e.target.value)}
            placeholder="Break minutes"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-sm"
          />
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notes (optional)"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-sm"
          />

          {/* Wave 17: Optional Shift Photo Attachment (schedule screenshot / parking stub) */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                Shift Photo (Schedule / Parking Stub)
              </span>
              <div className="flex items-center gap-1.5">
                <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-xs font-semibold cursor-pointer">
                  <Camera className="w-3.5 h-3.5" />
                  {photoUri ? 'Change' : 'Attach Photo'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0]
                      if (!file) return
                      const uri = await compressImageFileToDataUri(file, 900, 0.8)
                      setPhotoUri(uri)
                      setPhotoDirty(true)
                      e.target.value = ''
                    }}
                  />
                </label>
                {photoUri && (
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoUri('')
                      setPhotoDirty(true)
                    }}
                    className="text-xs font-semibold text-red-600 px-1.5"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
            {photoUri && (
              <img
                src={photoUri}
                alt="Shift attachment"
                className="w-full max-h-44 object-contain rounded-xl border border-[var(--border-subtle)] bg-black/5"
              />
            )}
          </div>
        </div>
        <div className="flex items-center justify-between pt-2">
          {onDelete ? (
            <button type="button" onClick={() => void onDelete()} className="text-xs font-semibold text-red-600">
              Delete Shift
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-full text-sm">
              Cancel
            </button>
            <button
              type="button"
              onClick={() =>
                void onSave(
                  {
                    date,
                    clinic_id: clinicId,
                    clock_in_time: inTime,
                    clock_out_time: outTime,
                    clock_in_epoch_ms: parseDateAndHhMmToEpochMs(date, inTime),
                    clock_out_epoch_ms: outTime ? parseDateAndHhMmToEpochMs(date, outTime) : 0,
                    break_minutes: Number(breakMin) || 0,
                    break_start_epoch_ms: 0,
                    notes,
                  },
                  photoDirty ? photoUri || '' : undefined
                )
              }
              className="px-5 py-2 rounded-full bg-blue-700 text-white text-sm font-semibold"
            >
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function AddClinicDayModal({
  clinics,
  defaultDate,
  onClose,
  onSave,
}: {
  clinics: BootstrapData['clinics']
  defaultDate: string
  onClose: () => void
  onSave: (payload: {
    date: string
    clinic_id: string
    start_time: string
    end_time: string
    buffer_minutes: number
    vehicle_id: string
    apply_mileage: boolean
    notes: string
  }) => Promise<void>
}) {
  const [date, setDate] = useState(defaultDate)
  const [clinicId, setClinicId] = useState(clinics[0]?.id || 'exeter')
  const [start, setStart] = useState('07:45')
  const [end, setEnd] = useState('17:00')

  return (
    <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
      <div className="surface-card rounded-3xl p-6 w-full max-w-md space-y-4">
        <h3 className="text-lg font-bold">Add Clinic Day</h3>
        <div className="space-y-3">
          <select
            value={clinicId}
            onChange={(e) => setClinicId(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-sm"
          >
            {clinics.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.one_way_miles} mi)
              </option>
            ))}
          </select>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="time"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-sm"
            />
            <input
              type="time"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-sm"
            />
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-full text-sm">
            Cancel
          </button>
          <button
            type="button"
            onClick={() =>
              void onSave({
                date,
                clinic_id: clinicId,
                start_time: start,
                end_time: end,
                buffer_minutes: 15,
                vehicle_id: 'kia-2023',
                apply_mileage: true,
                notes: '',
              })
            }
            className="px-5 py-2 rounded-full bg-blue-700 text-white text-sm font-semibold"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  )
}

function AddScoutModal({
  badges,
  onClose,
  onSave,
}: {
  badges: BootstrapData['meritBadges']
  onClose: () => void
  onSave: (name: string, troop: string, badgeId: string) => Promise<void>
}) {
  const [name, setName] = useState('')
  const [troop, setTroop] = useState('')
  const [badgeId, setBadgeId] = useState(badges[0]?.id || 'first-aid')

  return (
    <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
      <div className="surface-card rounded-3xl p-6 w-full max-w-md space-y-4">
        <h3 className="text-lg font-bold">Add Merit Badge Scout</h3>
        <div className="space-y-3">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Scout Name"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-sm"
          />
          <input
            value={troop}
            onChange={(e) => setTroop(e.target.value)}
            placeholder="Troop (optional)"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-sm"
          />
          <select
            value={badgeId}
            onChange={(e) => setBadgeId(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-sm"
          >
            {badges.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-full text-sm">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => name.trim() && void onSave(name.trim(), troop.trim(), badgeId)}
            className="px-5 py-2 rounded-full bg-blue-700 text-white text-sm font-semibold"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  )
}

function Ps5GameDetailModal({
  game,
  customCoverUri,
  photoModeShots,
  onClose,
  onChangeCover,
  onAddPhotoModeShot,
  onRemovePhotoModeShot,
  onSave,
  onDelete,
}: {
  game: Ps5WebGame
  customCoverUri?: string
  photoModeShots: string[]
  onClose: () => void
  onChangeCover: (dataUri: string) => Promise<void>
  onAddPhotoModeShot: (dataUri: string) => Promise<void>
  onRemovePhotoModeShot: (index: number) => Promise<void>
  onSave: (updated: Ps5WebGame) => Promise<void>
  onDelete: () => Promise<void>
}) {
  const [title, setTitle] = useState(game.title)
  const [status, setStatus] = useState(game.playStatus)
  const [note, setNote] = useState(game.currentObjectiveNote)
  const [plat, setPlat] = useState(game.platinumEarned)
  const pal = resolvePs5PosterPalette(game.id, title)

  return (
    <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4 overflow-y-auto">
      <div className="surface-card rounded-3xl p-6 w-full max-w-md space-y-4">
        <div
          className="relative h-36 rounded-2xl overflow-hidden border border-[var(--border-subtle)] flex flex-col justify-between p-3.5"
          style={
            customCoverUri
              ? undefined
              : { background: `linear-gradient(145deg, ${pal.topHex}, ${pal.bottomHex})` }
          }
        >
          {customCoverUri && (
            <>
              <img src={customCoverUri} alt={title} className="absolute inset-0 w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/15" />
            </>
          )}
          <div className="relative flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-black/60 text-white backdrop-blur-xs">
              {pal.shortBadge}
            </span>
            <div className="flex items-center gap-1.5">
              <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/65 hover:bg-black/80 text-white text-xs font-semibold backdrop-blur-xs cursor-pointer">
                <Camera className="w-3.5 h-3.5" />
                {customCoverUri ? 'Change Cover' : 'Add Cover'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0]
                    if (!file) return
                    const uri = await compressImageFileToDataUri(file, 780, 0.8)
                    await onChangeCover(uri)
                    e.target.value = ''
                  }}
                />
              </label>
              {customCoverUri && (
                <button
                  type="button"
                  onClick={() => void onChangeCover('')}
                  className="px-2.5 py-1 rounded-full bg-black/65 hover:bg-black/80 text-white text-xs font-semibold"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
          {!customCoverUri && (
            <div className="relative text-3xl font-black text-white">
              {pal.monogram}
            </div>
          )}
        </div>

        <div className="space-y-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Game Title"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-sm font-semibold"
          />
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-sm"
          >
            {PS_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Current dynasty / franchise / story note..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-sm"
          />
          <label className="flex items-center gap-2.5 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={plat}
              onChange={(e) => setPlat(e.target.checked)}
              className="w-4 h-4 rounded accent-blue-700"
            />
            <span>Platinum Trophy Earned 🏆</span>
          </label>

          {/* Wave 17: PS5 Photo-Mode Gallery (1..3 favorite screenshots) */}
          <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                PS5 Photo-Mode Screenshots ({photoModeShots.length}/3)
              </span>
              {photoModeShots.length < 3 && (
                <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-xs font-semibold cursor-pointer">
                  <ImageIcon className="w-3.5 h-3.5" />
                  Add Shot
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0]
                      if (!file) return
                      const uri = await compressImageFileToDataUri(file, 960, 0.8)
                      await onAddPhotoModeShot(uri)
                      e.target.value = ''
                    }}
                  />
                </label>
              )}
            </div>
            {photoModeShots.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {photoModeShots.map((shot, idx) => (
                  <div
                    key={idx}
                    className="relative h-20 rounded-xl overflow-hidden border border-[var(--border-subtle)]"
                  >
                    <img src={shot} alt={`PS5 Shot ${idx + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => void onRemovePhotoModeShot(idx)}
                      className="absolute top-1 right-1 p-1 rounded-full bg-black/70 text-white"
                      title="Remove screenshot"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          <button type="button" onClick={() => void onDelete()} className="text-xs font-semibold text-red-600">
            Remove Game
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-full text-sm">
              Cancel
            </button>
            <button
              type="button"
              onClick={() =>
                title.trim() &&
                void onSave({
                  ...game,
                  title: title.trim(),
                  playStatus: status,
                  currentObjectiveNote: note.trim(),
                  platinumEarned: plat,
                })
              }
              className="px-5 py-2 rounded-full bg-blue-700 text-white text-sm font-semibold"
            >
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

