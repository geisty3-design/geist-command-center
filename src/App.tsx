import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpen,
  Calendar,
  CalendarDays,
  Car,
  Clock,
  Cloud,
  Compass,
  Database,
  Gamepad2,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  Search,
  Sun,
  Users,
} from 'lucide-react'
import { api } from './api'
import type { BootstrapData, CouncilEvent, FamilyItem, MbSession, Shift, TabId } from './types'
import { CommandCenterBriefing } from './components/CommandCenterBriefing'
import {
  FrontierCommissionerCard,
  GlobalCommandSearchModal,
  WeatherAndVoiceBriefingCard,
} from './components/FieldPowerPackWidgets'
import {
  FamilyPortabilityCenterModal,
  MomDonnaSimpleSupportView,
  PrivateVaultPinGateCard,
} from './components/FamilyPortabilityWidgets'
import {
  exportFamilySharedSyncObject,
  resolveFamilyProfile,
} from './utils/familyPortability'
import { UnifiedCalendarModule } from './components/UnifiedCalendarModule'
import { WeeklyRhythmModule } from './components/WeeklyRhythmModule'
import { TimeClockModule } from './components/TimeClockModule'
import { ClinicCommuteModule } from './components/ClinicCommuteModule'
import { FamilyHubModule } from './components/FamilyHubModule'
import { AnchorJournalModule } from './components/AnchorJournalModule'
import { DowntimeLockerModule } from './components/DowntimeLockerModule'
import { DowntimeSidebarWidget } from './components/DowntimeSidebarWidget'
import { GoogleHubModal } from './components/GoogleHubModal'
import { fetchLivePhillyTeams } from './utils/phillyLive'
import { runWebAutopilotCycle } from './utils/autopilot'
import {
  formatHhMmSs,
  isTimeEntryActive,
  isTimeEntryOnBreak,
  netWorkedSeconds,
} from './utils/date'
import {
  type ConnectedGoogleAccount,
  type WebGmailThreadItem,
  type WebGoogleCalendarEvent,
  type WebGoogleTaskItem,
  deleteCalendarEventBySyncKey,
  fetchMultiAccountCalendarEvents,
  fetchMultiAccountGmail,
  fetchMultiAccountTasks,
  isAccountTokenActive,
  loadSavedGoogleAccounts,
  syncAllSchedulesSmartAcrossAccounts,
  syncSingleCouncilEventToGoogle,
  syncSingleFamilyItemToGoogle,
  syncSingleMbSessionToGoogle,
  syncSingleShiftToGoogle,
  uploadFamilySharedSyncToDrive,
  uploadUniversalSyncToDrive,
} from './utils/googleMultiAccount'

const NAV_TABS: { id: TabId; label: string; shortLabel: string; icon: typeof CalendarDays }[] = [
  { id: 'rhythm', label: 'Command Center & Rhythm', shortLabel: 'HQ', icon: CalendarDays },
  { id: 'calendar', label: 'All-In-One Calendar', shortLabel: 'Calendar', icon: Calendar },
  { id: 'clock', label: 'Time Clock & Hours', shortLabel: 'Clock', icon: Clock },
  { id: 'commute', label: 'Clinic & Commute', shortLabel: 'Clinic', icon: Car },
  { id: 'family', label: 'Family & Sports Hub', shortLabel: 'Family', icon: Users },
  { id: 'journal', label: 'Anchor Journal', shortLabel: 'Journal', icon: BookOpen },
  { id: 'downtime', label: 'Downtime Locker', shortLabel: 'Locker', icon: Gamepad2 },
]

export default function App() {
  const [data, setData] = useState<BootstrapData | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<TabId>('rhythm')
  const [darkMode, setDarkMode] = useState(false)
  const [showSidebarWidget, setShowSidebarWidget] = useState(true)
  const [showSpotlightSearch, setShowSpotlightSearch] = useState(false)
  const [showFamilyPortabilityHub, setShowFamilyPortabilityHub] = useState(false)
  const [vaultUnlocked, setVaultUnlocked] = useState(false)
  const [phillySyncing, setPhillySyncing] = useState(false)
  const [phillySyncStatus, setPhillySyncStatus] = useState(
    'Offline cache ready — auto-syncs live ESPN scores when online'
  )

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setShowSpotlightSearch((v) => !v)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // Persistent Command Center Google Services State (stays live across all tabs!)
  const [showGoogleHub, setShowGoogleHub] = useState(false)
  const [googleAccounts, setGoogleAccounts] = useState<ConnectedGoogleAccount[]>(() =>
    loadSavedGoogleAccounts()
  )
  const [googleEvents, setGoogleEvents] = useState<WebGoogleCalendarEvent[]>([])
  const [googleTasks, setGoogleTasks] = useState<WebGoogleTaskItem[]>([])
  const [googleGmail, setGoogleGmail] = useState<WebGmailThreadItem[]>([])
  const [googleSyncing, setGoogleSyncing] = useState(false)
  const [autopilotRunning, setAutopilotRunning] = useState(false)
  const [googleStatus, setGoogleStatus] = useState<string>(() => {
    const initial = loadSavedGoogleAccounts()
    return initial.length > 0
      ? `${initial.length} Google account(s) linked — Hands-Free Calendar, Drive & Gmail sync ready`
      : 'Link your Google accounts to show real Google Calendar events & auto-add Merit Badges and Clinic Shifts'
  })

  const dataRef = useRef<BootstrapData | null>(null)
  dataRef.current = data
  const driveBackupTimerRef = useRef<number | null>(null)

  const scheduleAutoDriveBackup = useCallback(
    (latestData?: BootstrapData | null) => {
      const snap = latestData || dataRef.current
      if (!snap || snap.settings.autopilotSyncEnabled === 'false') return
      const defLower = (snap.settings.defaultGoogleAccountEmail || 'Geisty3@gmail.com').toLowerCase()
      const drivePool = googleAccounts.filter((a) => a.syncDrive && isAccountTokenActive(a))
      const driveAcc = drivePool.find((a) => a.email.toLowerCase() === defLower) || drivePool[0]
      if (!driveAcc) return
      if (driveBackupTimerRef.current) {
        window.clearTimeout(driveBackupTimerRef.current)
      }
      driveBackupTimerRef.current = window.setTimeout(async () => {
        try {
          const prof = resolveFamilyProfile(snap.settings.activeFamilyProfile)
          if (prof.isVaultOwner) {
            await uploadUniversalSyncToDrive(driveAcc, snap)
          }
          if (snap.settings.familySharedSyncEnabled !== 'false') {
            await uploadFamilySharedSyncToDrive(driveAcc, exportFamilySharedSyncObject(snap))
          }
          const stamp = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
          setGoogleStatus(`Auto-saved backup to ${driveAcc.email} Google Drive at ${stamp}`)
        } catch {
          // silent background retry next cycle
        }
      }, 3500)
    },
    [googleAccounts]
  )

  const syncedGeistKeys = useMemo(() => {
    const s = new Set<string>()
    googleEvents.forEach((ev) => {
      if (ev.geistSyncKey) s.add(ev.geistSyncKey)
    })
    return s
  }, [googleEvents])

  const executeAutopilotPass = useCallback(
    async (evList: WebGoogleCalendarEvent[], mailList: WebGmailThreadItem[]) => {
      const current = dataRef.current
      if (!current) return
      setAutopilotRunning(true)
      try {
        const res = await runWebAutopilotCycle(current, evList, mailList)
        if (res.changed && res.refreshedData) {
          setData(res.refreshedData)
          scheduleAutoDriveBackup(res.refreshedData)
        }
      } finally {
        setAutopilotRunning(false)
      }
    },
    [scheduleAutoDriveBackup]
  )

  const refreshAllGoogleServices = useCallback(
    async (targetAccounts?: ConnectedGoogleAccount[]) => {
      const accs = targetAccounts || googleAccounts
      const hasOAuth = accs.some((a) => isAccountTokenActive(a))
      if (!hasOAuth) {
        if (accs.length === 0) {
          setGoogleEvents([])
          setGoogleTasks([])
          setGoogleGmail([])
          setGoogleStatus(
            'Link your Google accounts to show real Google Calendar events & auto-add Merit Badges and Clinic Shifts'
          )
        } else {
          setGoogleStatus(
            `${accs.length} Google account(s) linked — click +GCal on any item or sign in via OAuth for live calendar feed`
          )
        }
        await executeAutopilotPass([], [])
        return
      }

      setGoogleSyncing(true)
      try {
        const [evList, taskList, mailList] = await Promise.all([
          fetchMultiAccountCalendarEvents(accs),
          fetchMultiAccountTasks(accs),
          fetchMultiAccountGmail(accs),
        ])
        setGoogleEvents(evList)
        setGoogleTasks(taskList)
        setGoogleGmail(mailList)
        await executeAutopilotPass(evList, mailList)
        const stamp = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
        setGoogleStatus(
          `Synced ${evList.length} Google Calendar events & ${mailList.length} Gmail threads at ${stamp}`
        )
      } catch (err) {
        setGoogleStatus(err instanceof Error ? err.message : 'Google Workspace sync encountered an error.')
      } finally {
        setGoogleSyncing(false)
      }
    },
    [googleAccounts, executeAutopilotPass]
  )

  useEffect(() => {
    void refreshAllGoogleServices(googleAccounts)
    const onFocus = () => {
      void refreshAllGoogleServices()
    }
    const intervalId = window.setInterval(() => {
      if (dataRef.current?.settings.autopilotSyncEnabled !== 'false') {
        void refreshAllGoogleServices()
      }
    }, 5 * 60 * 1000)
    window.addEventListener('focus', onFocus)
    return () => {
      window.removeEventListener('focus', onFocus)
      window.clearInterval(intervalId)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const syncPhillyLive = useCallback(
    async (currentTeams?: BootstrapData['phillyTeams'], silent = false) => {
      const teamsToSync = currentTeams || data?.phillyTeams
      if (!teamsToSync || teamsToSync.length === 0) return
      setPhillySyncing(true)
      if (!silent) setPhillySyncStatus('Syncing live ESPN Philly scoreboard...')
      try {
        const { teams, syncedCount } = await fetchLivePhillyTeams(teamsToSync)
        if (syncedCount > 0) {
          await Promise.all(
            teams.map((t) =>
              api.updatePhillyTeam(t.id, {
                record: t.record,
                last_score: t.last_score,
                next_game: t.next_game,
              })
            )
          )
          setData((prev) => (prev ? { ...prev, phillyTeams: teams } : prev))
          const stamp = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
          setPhillySyncStatus(`Live ESPN scores synced at ${stamp}`)
        } else if (!silent) {
          setPhillySyncStatus('Offline or scoreboard unreachable — showing cached scores')
        }
      } catch {
        if (!silent) setPhillySyncStatus('Offline — showing cached scores')
      } finally {
        setPhillySyncing(false)
      }
    },
    [data?.phillyTeams]
  )

  useEffect(() => {
    let active = true
    api
      .bootstrap()
      .then(async (res) => {
        if (!active) return
        let initialData = res
        const urlProfile = new URLSearchParams(window.location.search).get('profile')
        if (urlProfile) {
          const matched = resolveFamilyProfile(urlProfile)
          const saved = await api.saveSettings({
            activeFamilyProfile: matched.id,
            ...(matched.id === 'alyssa' ? { activeVehicleId: 'kia-2016' } : {}),
          })
          initialData = { ...res, settings: saved.settings }
        }
        setData(initialData)
        dataRef.current = initialData
        setVaultUnlocked(!initialData.settings.vaultPin)
        const savedTheme = initialData.settings.theme || localStorage.getItem('geist-theme') || 'light'
        const isDark = savedTheme === 'dark'
        setDarkMode(isDark)
        document.documentElement.classList.toggle('dark', isDark)
        void syncPhillyLive(initialData.phillyTeams, true)
        const autoRes = await runWebAutopilotCycle(initialData, googleEvents, googleGmail)
        if (active && autoRes.changed && autoRes.refreshedData) {
          setData(autoRes.refreshedData)
        }
      })
      .catch((err) => {
        if (!active) return
        setLoadError(err instanceof Error ? err.message : 'Unable to connect to local store.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const toggleTheme = async () => {
    const nextDark = !darkMode
    setDarkMode(nextDark)
    document.documentElement.classList.toggle('dark', nextDark)
    localStorage.setItem('geist-theme', nextDark ? 'dark' : 'light')
    try {
      const res = await api.saveSettings({ theme: nextDark ? 'dark' : 'light' })
      setData((prev) => (prev ? { ...prev, settings: res.settings } : prev))
    } catch {
      // keep local preference even if request fails
    }
  }

  const autoSyncCalendar = data?.settings.autoSyncToGoogleCalendar !== 'false'

  const toggleAutoSyncCalendar = async () => {
    const nextVal = autoSyncCalendar ? 'false' : 'true'
    const res = await api.saveSettings({ autoSyncToGoogleCalendar: nextVal })
    setData((prev) => (prev ? { ...prev, settings: res.settings } : prev))
  }

  // Per-item 1-click Google Calendar sync (OAuth automatic API or pre-filled Google Calendar tab fallback!)
  const handleManualSyncMbSession = useCallback(
    async (session: MbSession) => {
      const badge = data?.meritBadges.find((b) => b.id === session.badge_id)
      const res = await syncSingleMbSessionToGoogle(googleAccounts, session, badge, true)
      if (res.syncedVia === 'oauth') {
        setGoogleStatus(`Added '${badge?.name || session.badge_id} — ${session.scout_name}' to ${res.accountEmail} Google Calendar!`)
        await refreshAllGoogleServices()
      } else if (res.syncedVia === 'template') {
        setGoogleStatus(`Opened Google Calendar pre-filled for '${badge?.name || session.badge_id} — ${session.scout_name}'`)
      }
    },
    [data?.meritBadges, googleAccounts, refreshAllGoogleServices]
  )

  const handleManualSyncShift = useCallback(
    async (shift: Shift) => {
      const clinic = data?.clinics.find((c) => c.id === shift.clinic_id)
      const res = await syncSingleShiftToGoogle(googleAccounts, shift, clinic, true)
      if (res.syncedVia === 'oauth') {
        setGoogleStatus(`Added ${clinic?.name || shift.clinic_id} shift to ${res.accountEmail} Google Calendar!`)
        await refreshAllGoogleServices()
      } else if (res.syncedVia === 'template') {
        setGoogleStatus(`Opened Google Calendar pre-filled for ${clinic?.name || shift.clinic_id} shift`)
      }
    },
    [data?.clinics, googleAccounts, refreshAllGoogleServices]
  )

  const handleManualSyncCouncilEvent = useCallback(
    async (event: CouncilEvent) => {
      const res = await syncSingleCouncilEventToGoogle(googleAccounts, event, true)
      if (res.syncedVia === 'oauth') {
        setGoogleStatus(`Added '${event.title}' to ${res.accountEmail} Google Calendar!`)
        await refreshAllGoogleServices()
      } else if (res.syncedVia === 'template') {
        setGoogleStatus(`Opened Google Calendar pre-filled for '${event.title}'`)
      }
    },
    [googleAccounts, refreshAllGoogleServices]
  )

  const handleManualSyncFamilyItem = useCallback(
    async (item: FamilyItem) => {
      const res = await syncSingleFamilyItemToGoogle(googleAccounts, item, true)
      if (res.syncedVia === 'oauth') {
        setGoogleStatus(`Added '${item.title}' to ${res.accountEmail} Google Calendar!`)
        await refreshAllGoogleServices()
      } else if (res.syncedVia === 'template') {
        setGoogleStatus(`Opened Google Calendar pre-filled for '${item.title}'`)
      }
    },
    [googleAccounts, refreshAllGoogleServices]
  )

  const handleSyncAllToGoogleCalendar = async () => {
    if (!data) return
    setGoogleSyncing(true)
    try {
      const count = await syncAllSchedulesSmartAcrossAccounts(googleAccounts, data)
      setGoogleStatus(
        `Synced ${count} Merit Badges, Frontier events, Clinic shifts & Family items to your Google Calendars!`
      )
      await refreshAllGoogleServices()
    } finally {
      setGoogleSyncing(false)
    }
  }

  const activeTimeEntry = useMemo(
    () => (data?.timeEntries || []).find((e) => isTimeEntryActive(e)) || null,
    [data?.timeEntries]
  )
  const [headerClockNowMs, setHeaderClockNowMs] = useState(() => Date.now())
  useEffect(() => {
    if (!activeTimeEntry) return
    setHeaderClockNowMs(Date.now())
    const timer = window.setInterval(() => setHeaderClockNowMs(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [activeTimeEntry])

  const activeProfile = useMemo(
    () => resolveFamilyProfile(data?.settings.activeFamilyProfile),
    [data?.settings.activeFamilyProfile]
  )
  const visibleNavTabs = useMemo(
    () =>
      NAV_TABS.filter((t) => activeProfile.allowedTabs.includes(t.id)).map((t) =>
        t.id === 'commute' && !activeProfile.isVaultOwner
          ? { ...t, label: 'Kia Soul Garage', shortLabel: 'Garage' }
          : t
      ),
    [activeProfile]
  )

  useEffect(() => {
    if (!activeProfile.allowedTabs.includes(activeTab)) {
      setActiveTab(activeProfile.allowedTabs[0] || 'family')
    }
  }, [activeProfile, activeTab])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="surface-card rounded-2xl px-6 py-5 flex items-center gap-3">
          <Compass className="w-5 h-5 text-forest-700 animate-spin" />
          <span className="text-sm font-medium">Loading Geist Command Center...</span>
        </div>
      </div>
    )
  }

  if (loadError || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="surface-card rounded-2xl p-6 max-w-md space-y-2 text-center">
          <h1 className="text-lg font-semibold">Unable to Load Local Database</h1>
          <p className="text-xs text-[var(--ink-secondary)]">{loadError}</p>
        </div>
      </div>
    )
  }

  const showRightSidebar =
    activeProfile.isVaultOwner && showSidebarWidget && activeTab !== 'downtime'

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--surface-card)]/95 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand Crest */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-forest-800 text-gold-400 flex items-center justify-center shadow-xs shrink-0">
              <Compass className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-display text-base sm:text-lg font-semibold text-[var(--ink-primary)] truncate">
                  Geist Command Center
                </span>
                <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-gold-100 text-gold-700 dark:bg-gold-700/25 dark:text-gold-300">
                  Eagle Patrol · Wood Badge · v2.2.0
                </span>
              </div>
              <p className="text-[11px] text-[var(--ink-secondary)] truncate hidden sm:block">
                {activeProfile.isVaultOwner
                  ? 'Birdsboro, PA · Frontier District · Travel CCMA · Family & Future-Phone Ready'
                  : activeProfile.badgeTitle}
              </p>
            </div>
          </div>

          {/* Right Utilities */}
          <div className="flex items-center gap-2">
            {activeProfile.isVaultOwner && activeTimeEntry && activeTab !== 'clock' && (
              <button
                id="header-active-clock-pill"
                type="button"
                onClick={() => setActiveTab('clock')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition-colors ${
                  isTimeEntryOnBreak(activeTimeEntry)
                    ? 'bg-gold-500 hover:bg-gold-400 text-forest-950'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>
                  {isTimeEntryOnBreak(activeTimeEntry) ? 'On Break' : 'Clocked In'} ·{' '}
                  {formatHhMmSs(netWorkedSeconds(activeTimeEntry, headerClockNowMs))}
                </span>
              </button>
            )}

            <button
              id="open-family-portability-btn"
              type="button"
              onClick={() => setShowFamilyPortabilityHub(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                activeProfile.id !== 'you'
                  ? 'bg-gold-500 hover:bg-gold-400 text-forest-950'
                  : 'border border-[var(--border-subtle)] text-[var(--ink-primary)] hover:bg-[var(--surface-muted)]'
              }`}
              title="Switch Family Profile, QR Beam to New Phone, Shared Family Sync & Private Vault"
            >
              <Users className="w-3.5 h-3.5" />
              <span>{activeProfile.shortLabel}</span>
            </button>

            {activeProfile.isVaultOwner && (
              <button
                id="open-spotlight-search-btn"
                type="button"
                onClick={() => setShowSpotlightSearch(true)}
                title="Command Spotlight Search (Ctrl+K / ⌘K)"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] transition-colors"
              >
                <Search className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Search</span>
                <span className="hidden lg:inline px-1.5 py-0.2 rounded bg-[var(--surface-muted)] font-mono text-[10px]">
                  ⌘K
                </span>
              </button>
            )}

            <button
              id="open-google-hub-btn"
              type="button"
              onClick={() => setShowGoogleHub(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-medium transition-colors"
            >
              <Cloud className="w-3.5 h-3.5 text-gold-300" />
              <span className="hidden sm:inline">Google Accounts</span>
              <span className="sm:hidden">Google</span>
              {googleAccounts.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-gold-500 text-forest-950 text-[10px] font-bold">
                  {googleAccounts.length}
                </span>
              )}
            </button>

            <span
              className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--surface-muted)] text-[11px] font-mono text-[var(--ink-secondary)]"
              title="Persisted locally via SQLite or standalone PWA storage"
            >
              <Database className="w-3.5 h-3.5 text-forest-700 dark:text-forest-400" />
              {api.isStandalonePwaMode() ? 'Offline PWA DB' : 'Local SQLite'}
            </span>

            {activeProfile.isVaultOwner && activeTab !== 'downtime' && (
              <button
                id="toggle-downtime-sidebar-btn"
                type="button"
                onClick={() => setShowSidebarWidget((v) => !v)}
                className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] transition-colors"
              >
                {showSidebarWidget ? (
                  <>
                    <PanelRightClose className="w-3.5 h-3.5" />
                    Hide Locker
                  </>
                ) : (
                  <>
                    <PanelRightOpen className="w-3.5 h-3.5" />
                    Downtime Locker
                  </>
                )}
              </button>
            )}

            <button
              id="theme-toggle-btn"
              type="button"
              onClick={toggleTheme}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-xl border border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] transition-colors"
            >
              {darkMode ? <Sun className="w-4 h-4 text-gold-400" /> : <Moon className="w-4 h-4 text-forest-800" />}
            </button>
          </div>
        </div>

        {/* Role-Filtered Navigation Bar */}
        {visibleNavTabs.length > 1 && (
          <nav
            aria-label="Primary Command Center Modules"
            className="border-t border-[var(--border-subtle)]/70 bg-[var(--surface-card)]"
          >
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 flex items-center gap-1 overflow-x-auto py-1.5">
              {visibleNavTabs.map((tab) => {
                const Icon = tab.icon
                const isActive = activeTab === tab.id
                return (
                  <button
                    key={tab.id}
                    id={`tab-${tab.id}`}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap transition-all ${
                      isActive
                        ? 'bg-forest-800 text-white shadow-xs'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${isActive ? 'text-gold-300' : ''}`} />
                    <span className="hidden sm:inline">{tab.label}</span>
                    <span className="sm:hidden">{tab.shortLabel}</span>
                  </button>
                )
              })}
            </div>
          </nav>
        )}
      </header>

      {/* Main Content + Collapsible Downtime Sidebar */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
        <div
          className={`grid grid-cols-1 gap-6 ${
            showRightSidebar ? 'xl:grid-cols-12' : ''
          }`}
        >
          <main className={showRightSidebar ? 'xl:col-span-9 min-w-0 space-y-6' : 'min-w-0 space-y-6'}>
            {activeProfile.id === 'donna' ? (
              <MomDonnaSimpleSupportView
                data={data}
                onCreateDonnaItem={async (payload) => {
                  const created = await api.createFamilyItem(payload)
                  setData((prev) =>
                    prev ? { ...prev, familyItems: [created, ...prev.familyItems] } : prev
                  )
                  scheduleAutoDriveBackup()
                }}
                onToggleItem={async (item) => {
                  const updated = await api.updateFamilyItem(item.id, { completed: !item.completed })
                  setData((prev) =>
                    prev
                      ? {
                          ...prev,
                          familyItems: prev.familyItems.map((f) => (f.id === item.id ? updated : f)),
                        }
                      : prev
                  )
                  scheduleAutoDriveBackup()
                }}
                onSaveSettings={async (patch) => {
                  const res = await api.saveSettings(patch)
                  setData((prev) => (prev ? { ...prev, settings: res.settings } : prev))
                  scheduleAutoDriveBackup()
                }}
              />
            ) : null}

            {activeProfile.id !== 'donna' && activeTab === 'rhythm' && (
              <>
                <CommandCenterBriefing
                  data={data}
                  googleAccounts={googleAccounts}
                  googleEvents={googleEvents}
                  googleTasks={googleTasks}
                  googleGmail={googleGmail}
                  googleSyncing={googleSyncing}
                  googleStatus={googleStatus}
                  autoSyncCalendar={autoSyncCalendar}
                  syncedGeistKeys={syncedGeistKeys}
                  onToggleAutoSync={toggleAutoSyncCalendar}
                  onRefreshGoogle={() => refreshAllGoogleServices()}
                  onSyncAllToGoogleCalendar={handleSyncAllToGoogleCalendar}
                  onOpenGoogleHub={() => setShowGoogleHub(true)}
                  onNavigateTab={(tab) => setActiveTab(tab)}
                  onSyncMbSession={handleManualSyncMbSession}
                  onSyncShift={handleManualSyncShift}
                  onSyncCouncilEvent={handleManualSyncCouncilEvent}
                  onSyncFamilyItem={handleManualSyncFamilyItem}
                />

                <WeatherAndVoiceBriefingCard data={data} googleEvents={googleEvents} />

                <WeeklyRhythmModule
                  guardrails={data.guardrails}
                  meritBadges={data.meritBadges}
                  scoutProgress={data.scoutProgress}
                  mbSessions={data.mbSessions}
                  councilEvents={data.councilEvents}
                  shifts={data.shifts}
                  clinics={data.clinics}
                  familyItems={data.familyItems}
                  googleEvents={googleEvents}
                  syncedGeistKeys={syncedGeistKeys}
                  autoSyncCalendar={autoSyncCalendar}
                  onOpenGoogleHub={() => setShowGoogleHub(true)}
                  onSyncMbSessionToGoogle={handleManualSyncMbSession}
                  onSyncCouncilEventToGoogle={handleManualSyncCouncilEvent}
                  onSyncShiftToGoogle={handleManualSyncShift}
                  onSyncFamilyItemToGoogle={handleManualSyncFamilyItem}
                  frontierFilterMode={data.settings.frontierFilterMode || 'dim'}
                  onChangeFrontierFilter={async (mode) => {
                    const res = await api.saveSettings({ frontierFilterMode: mode })
                    setData((prev) => (prev ? { ...prev, settings: res.settings } : prev))
                  }}
                  onCreateSession={async (payload) => {
                    const created = await api.createMbSession(payload)
                    setData((prev) =>
                      prev
                        ? {
                            ...prev,
                            mbSessions: [...prev.mbSessions, created].sort((a, b) =>
                              `${a.date}${a.start_time}`.localeCompare(`${b.date}${b.start_time}`)
                            ),
                          }
                        : prev
                    )
                    scheduleAutoDriveBackup()
                    if (autoSyncCalendar) {
                      const badge = data.meritBadges.find((b) => b.id === created.badge_id)
                      const syncRes = await syncSingleMbSessionToGoogle(googleAccounts, created, badge, false)
                      if (syncRes.syncedVia === 'oauth') {
                        setGoogleStatus(
                          `Booked & added '${badge?.name || created.badge_id} — ${created.scout_name}' to ${syncRes.accountEmail} Google Calendar!`
                        )
                        await refreshAllGoogleServices()
                      }
                    }
                  }}
                  onDeleteSession={async (id) => {
                    await api.deleteMbSession(id)
                    setData((prev) =>
                      prev ? { ...prev, mbSessions: prev.mbSessions.filter((s) => s.id !== id) } : prev
                    )
                    scheduleAutoDriveBackup()
                    if (await deleteCalendarEventBySyncKey(googleAccounts, `mb:${id}`)) {
                      await refreshAllGoogleServices()
                    }
                  }}
                  onCreateProgress={async (payload) => {
                    const created = await api.createScoutProgress(payload)
                    setData((prev) =>
                      prev ? { ...prev, scoutProgress: [created, ...prev.scoutProgress] } : prev
                    )
                    scheduleAutoDriveBackup()
                  }}
                  onUpdateProgress={async (id, payload) => {
                    const updated = await api.updateScoutProgress(id, payload)
                    setData((prev) =>
                      prev
                        ? {
                            ...prev,
                            scoutProgress: prev.scoutProgress.map((p) => (p.id === id ? updated : p)),
                          }
                        : prev
                    )
                    scheduleAutoDriveBackup()
                  }}
                  onDeleteProgress={async (id) => {
                    await api.deleteScoutProgress(id)
                    setData((prev) =>
                      prev
                        ? { ...prev, scoutProgress: prev.scoutProgress.filter((p) => p.id !== id) }
                        : prev
                    )
                    scheduleAutoDriveBackup()
                  }}
                  onCreateCouncilEvent={async (payload) => {
                    const created = await api.createCouncilEvent(payload)
                    setData((prev) =>
                      prev
                        ? {
                            ...prev,
                            councilEvents: [...prev.councilEvents, created].sort((a, b) =>
                              a.date.localeCompare(b.date)
                            ),
                          }
                        : prev
                    )
                    scheduleAutoDriveBackup()
                    if (autoSyncCalendar) {
                      const syncRes = await syncSingleCouncilEventToGoogle(googleAccounts, created, false)
                      if (syncRes.syncedVia === 'oauth') {
                        setGoogleStatus(`Added '${created.title}' to ${syncRes.accountEmail} Google Calendar!`)
                        await refreshAllGoogleServices()
                      }
                    }
                  }}
                  onDeleteCouncilEvent={async (id) => {
                    await api.deleteCouncilEvent(id)
                    setData((prev) =>
                      prev
                        ? { ...prev, councilEvents: prev.councilEvents.filter((e) => e.id !== id) }
                        : prev
                    )
                    scheduleAutoDriveBackup()
                    if (await deleteCalendarEventBySyncKey(googleAccounts, `council:${id}`)) {
                      await refreshAllGoogleServices()
                    }
                  }}
                />

                <FrontierCommissionerCard
                  logs={data.commissionerLogs || []}
                  onSaveLog={async (payload) => {
                    const saved = await api.saveCommissionerLog(payload)
                    setData((prev) => {
                      if (!prev) return prev
                      const next = [
                        saved,
                        ...(prev.commissionerLogs || []).filter((l) => l.id !== saved.id),
                      ].sort((a, b) => b.contact_date.localeCompare(a.contact_date))
                      const updated = { ...prev, commissionerLogs: next }
                      scheduleAutoDriveBackup(updated)
                      return updated
                    })
                  }}
                  onDeleteLog={async (id) => {
                    await api.deleteCommissionerLog(id)
                    setData((prev) => {
                      if (!prev) return prev
                      const updated = {
                        ...prev,
                        commissionerLogs: (prev.commissionerLogs || []).filter((l) => l.id !== id),
                      }
                      scheduleAutoDriveBackup(updated)
                      return updated
                    })
                  }}
                />
              </>
            )}

            {activeTab === 'calendar' && (
              <UnifiedCalendarModule
                data={data}
                googleEvents={googleEvents}
                autopilotRunning={autopilotRunning || googleSyncing}
                onRunAutopilotNow={() => refreshAllGoogleServices()}
                onSaveSettings={async (patch) => {
                  const res = await api.saveSettings(patch)
                  setData((prev) => (prev ? { ...prev, settings: res.settings } : prev))
                }}
                onOpenGoogleHub={() => setShowGoogleHub(true)}
                onCreateShift={async (payload) => {
                  const { shift, vehicles } = await api.createShift(payload)
                  setData((prev) =>
                    prev
                      ? {
                          ...prev,
                          shifts: [shift, ...prev.shifts].sort((a, b) => b.date.localeCompare(a.date)),
                          vehicles,
                        }
                      : prev
                  )
                  scheduleAutoDriveBackup()
                  if (autoSyncCalendar) {
                    const clinic = data.clinics.find((c) => c.id === shift.clinic_id)
                    await syncSingleShiftToGoogle(googleAccounts, shift, clinic, false)
                    await refreshAllGoogleServices()
                  }
                }}
                onCreateMbSession={async (payload) => {
                  const created = await api.createMbSession(payload)
                  setData((prev) =>
                    prev
                      ? {
                          ...prev,
                          mbSessions: [...prev.mbSessions, created].sort((a, b) =>
                            `${a.date}${a.start_time}`.localeCompare(`${b.date}${b.start_time}`)
                          ),
                        }
                      : prev
                  )
                  scheduleAutoDriveBackup()
                  if (autoSyncCalendar) {
                    const badge = data.meritBadges.find((b) => b.id === created.badge_id)
                    await syncSingleMbSessionToGoogle(googleAccounts, created, badge, false)
                    await refreshAllGoogleServices()
                  }
                }}
                onCreateCouncilEvent={async (payload) => {
                  const created = await api.createCouncilEvent(payload)
                  setData((prev) =>
                    prev
                      ? {
                          ...prev,
                          councilEvents: [...prev.councilEvents, created].sort((a, b) => a.date.localeCompare(b.date)),
                        }
                      : prev
                  )
                  scheduleAutoDriveBackup()
                  if (autoSyncCalendar) {
                    await syncSingleCouncilEventToGoogle(googleAccounts, created, false)
                    await refreshAllGoogleServices()
                  }
                }}
                onCreateFamilyItem={async (payload) => {
                  const created = await api.createFamilyItem(payload)
                  setData((prev) =>
                    prev ? { ...prev, familyItems: [created, ...prev.familyItems] } : prev
                  )
                  scheduleAutoDriveBackup()
                  if (autoSyncCalendar && created.due_date) {
                    await syncSingleFamilyItemToGoogle(googleAccounts, created, false)
                    await refreshAllGoogleServices()
                  }
                }}
                onToggleFamilyItem={async (item) => {
                  const updated = await api.updateFamilyItem(item.id, { completed: !item.completed })
                  setData((prev) =>
                    prev
                      ? {
                          ...prev,
                          familyItems: prev.familyItems.map((f) => (f.id === item.id ? updated : f)),
                        }
                      : prev
                  )
                  scheduleAutoDriveBackup()
                }}
              />
            )}

            {activeTab === 'clock' && (
              <TimeClockModule
                clinics={data.clinics}
                shifts={data.shifts}
                timeEntries={data.timeEntries || []}
                clinicPlaybooks={data.clinicPlaybooks || []}
                settings={data.settings}
                activeVehicleName={
                  data.vehicles.find((v) => v.id === (data.settings.activeVehicleId || 'kia-2023'))?.name ||
                  'My 2023 Kia Soul'
                }
                onSaveSettings={async (patch) => {
                  const res = await api.saveSettings(patch)
                  setData((prev) => (prev ? { ...prev, settings: res.settings } : prev))
                }}
                onSavePlaybook={async (clinicId, payload) => {
                  const saved = await api.saveClinicPlaybook(clinicId, payload)
                  setData((prev) => {
                    if (!prev) return prev
                    const next = [
                      saved,
                      ...(prev.clinicPlaybooks || []).filter((p) => p.clinic_id !== clinicId),
                    ]
                    const updated = { ...prev, clinicPlaybooks: next }
                    scheduleAutoDriveBackup(updated)
                    return updated
                  })
                }}
                onCreateTimeEntry={async (payload) => {
                  const created = await api.createTimeEntry(payload)
                  setData((prev) => {
                    if (!prev) return prev
                    const next = [created, ...(prev.timeEntries || []).filter((e) => e.id !== created.id)].sort(
                      (a, b) =>
                        b.date.localeCompare(a.date) ||
                        (b.clock_in_epoch_ms || 0) - (a.clock_in_epoch_ms || 0) ||
                        b.clock_in_time.localeCompare(a.clock_in_time)
                    )
                    const updated = { ...prev, timeEntries: next }
                    scheduleAutoDriveBackup(updated)
                    return updated
                  })
                  return created
                }}
                onUpdateTimeEntry={async (id, payload) => {
                  const saved = await api.updateTimeEntry(id, payload)
                  setData((prev) => {
                    if (!prev) return prev
                    const next = (prev.timeEntries || [])
                      .map((e) => (e.id === id ? saved : e))
                      .sort(
                        (a, b) =>
                          b.date.localeCompare(a.date) ||
                          (b.clock_in_epoch_ms || 0) - (a.clock_in_epoch_ms || 0) ||
                          b.clock_in_time.localeCompare(a.clock_in_time)
                      )
                    const updated = { ...prev, timeEntries: next }
                    scheduleAutoDriveBackup(updated)
                    return updated
                  })
                  return saved
                }}
                onDeleteTimeEntry={async (id) => {
                  await api.deleteTimeEntry(id)
                  setData((prev) => {
                    if (!prev) return prev
                    const updated = {
                      ...prev,
                      timeEntries: (prev.timeEntries || []).filter((e) => e.id !== id),
                    }
                    scheduleAutoDriveBackup(updated)
                    return updated
                  })
                }}
                onAutoApplyShiftMileageOnClockOut={async ({ date, clinic_id, start_time, end_time }) => {
                  const existingShift = data.shifts.find(
                    (s) => s.date === date && s.clinic_id === clinic_id
                  )
                  if (existingShift) {
                    if (!existingShift.mileage_applied) {
                      const { shift, vehicles } = await api.applyShiftMileage(existingShift.id)
                      setData((prev) =>
                        prev
                          ? {
                              ...prev,
                              shifts: prev.shifts.map((s) => (s.id === shift.id ? shift : s)),
                              vehicles,
                            }
                          : prev
                      )
                    }
                  } else {
                    const { shift, vehicles } = await api.createShift({
                      date,
                      clinic_id,
                      start_time,
                      end_time,
                      buffer_minutes: 15,
                      vehicle_id: data.settings.activeVehicleId || 'kia-2023',
                      apply_mileage: true,
                      notes: 'Auto-logged from Time Clock',
                    })
                    setData((prev) =>
                      prev
                        ? {
                            ...prev,
                            shifts: [shift, ...prev.shifts].sort((a, b) => b.date.localeCompare(a.date)),
                            vehicles,
                          }
                        : prev
                    )
                  }
                }}
              />
            )}

            {activeTab === 'commute' && (
              <ClinicCommuteModule
                clinics={data.clinics}
                shifts={data.shifts}
                vehicles={data.vehicles}
                serviceLogs={data.serviceLogs}
                activeVehicleId={data.settings.activeVehicleId || 'kia-2023'}
                clinicPlaybooks={data.clinicPlaybooks || []}
                credentials={data.credentials || []}
                settings={data.settings}
                onSaveSettings={async (patch) => {
                  const res = await api.saveSettings(patch)
                  setData((prev) => (prev ? { ...prev, settings: res.settings } : prev))
                }}
                onSavePlaybook={async (clinicId, payload) => {
                  const saved = await api.saveClinicPlaybook(clinicId, payload)
                  setData((prev) => {
                    if (!prev) return prev
                    const next = [
                      saved,
                      ...(prev.clinicPlaybooks || []).filter((p) => p.clinic_id !== clinicId),
                    ]
                    const updated = { ...prev, clinicPlaybooks: next }
                    scheduleAutoDriveBackup(updated)
                    return updated
                  })
                }}
                onSaveCredential={async (payload) => {
                  const saved = await api.saveCredential(payload)
                  setData((prev) => {
                    if (!prev) return prev
                    const list = prev.credentials || []
                    const exists = list.some((c) => c.id === saved.id)
                    const next = exists
                      ? list.map((c) => (c.id === saved.id ? saved : c))
                      : [...list, saved]
                    const updated = { ...prev, credentials: next }
                    scheduleAutoDriveBackup(updated)
                    return updated
                  })
                }}
                onDeleteCredential={async (id) => {
                  await api.deleteCredential(id)
                  setData((prev) => {
                    if (!prev) return prev
                    const updated = {
                      ...prev,
                      credentials: (prev.credentials || []).filter((c) => c.id !== id),
                    }
                    scheduleAutoDriveBackup(updated)
                    return updated
                  })
                }}
                syncedGeistKeys={syncedGeistKeys}
                onSyncShiftToGoogle={handleManualSyncShift}
                onSelectVehicle={async (vehicleId) => {
                  const res = await api.saveSettings({ activeVehicleId: vehicleId })
                  setData((prev) => (prev ? { ...prev, settings: res.settings } : prev))
                }}
                onCreateShift={async (payload) => {
                  const { shift, vehicles } = await api.createShift(payload)
                  setData((prev) =>
                    prev
                      ? {
                          ...prev,
                          shifts: [shift, ...prev.shifts].sort((a, b) =>
                            b.date.localeCompare(a.date)
                          ),
                          vehicles,
                        }
                      : prev
                  )
                  if (autoSyncCalendar) {
                    const clinic = data.clinics.find((c) => c.id === shift.clinic_id)
                    const syncRes = await syncSingleShiftToGoogle(googleAccounts, shift, clinic, false)
                    if (syncRes.syncedVia === 'oauth') {
                      setGoogleStatus(
                        `Logged & added ${clinic?.name || shift.clinic_id} shift to ${syncRes.accountEmail} Google Calendar!`
                      )
                      await refreshAllGoogleServices()
                    }
                  }
                }}
                onApplyShiftMileage={async (shiftId) => {
                  const { shift, vehicles } = await api.applyShiftMileage(shiftId)
                  setData((prev) =>
                    prev
                      ? {
                          ...prev,
                          shifts: prev.shifts.map((s) => (s.id === shiftId ? shift : s)),
                          vehicles,
                        }
                      : prev
                  )
                }}
                onDeleteShift={async (shiftId) => {
                  await api.deleteShift(shiftId)
                  setData((prev) =>
                    prev ? { ...prev, shifts: prev.shifts.filter((s) => s.id !== shiftId) } : prev
                  )
                  if (await deleteCalendarEventBySyncKey(googleAccounts, `shift:${shiftId}`)) {
                    await refreshAllGoogleServices()
                  }
                }}
                onUpdateVehicle={async (id, patch) => {
                  const updated = await api.updateVehicle(id, patch)
                  setData((prev) =>
                    prev
                      ? { ...prev, vehicles: prev.vehicles.map((v) => (v.id === id ? updated : v)) }
                      : prev
                  )
                }}
                onAddServiceLog={async (payload) => {
                  const { log, vehicles } = await api.addServiceLog(payload)
                  setData((prev) =>
                    prev
                      ? {
                          ...prev,
                          serviceLogs: [log, ...prev.serviceLogs],
                          vehicles,
                        }
                      : prev
                  )
                }}
              />
            )}

            {activeProfile.id !== 'donna' && activeTab === 'family' && (
              <FamilyHubModule
                items={data.familyItems}
                settings={data.settings}
                bootstrapData={data}
                activeProfile={activeProfile}
                onOpenGarage={async () => {
                  const res = await api.saveSettings({ activeVehicleId: 'kia-2016' })
                  setData((prev) => (prev ? { ...prev, settings: res.settings } : prev))
                  setActiveTab('commute')
                }}
                syncedGeistKeys={syncedGeistKeys}
                onSyncItemToGoogle={handleManualSyncFamilyItem}
                onCreateItem={async (payload) => {
                  const created = await api.createFamilyItem(payload)
                  setData((prev) =>
                    prev ? { ...prev, familyItems: [created, ...prev.familyItems] } : prev
                  )
                  scheduleAutoDriveBackup()
                  if (autoSyncCalendar && created.due_date) {
                    const syncRes = await syncSingleFamilyItemToGoogle(googleAccounts, created, false)
                    if (syncRes.syncedVia === 'oauth') {
                      setGoogleStatus(`Added '${created.title}' to ${syncRes.accountEmail} Google Calendar!`)
                      await refreshAllGoogleServices()
                    }
                  }
                }}
                onToggleItem={async (item) => {
                  const updated = await api.updateFamilyItem(item.id, {
                    completed: !item.completed,
                  })
                  setData((prev) =>
                    prev
                      ? {
                          ...prev,
                          familyItems: prev.familyItems.map((f) =>
                            f.id === item.id ? updated : f
                          ),
                        }
                      : prev
                  )
                  scheduleAutoDriveBackup()
                }}
                onDeleteItem={async (id) => {
                  await api.deleteFamilyItem(id)
                  setData((prev) =>
                    prev ? { ...prev, familyItems: prev.familyItems.filter((f) => f.id !== id) } : prev
                  )
                  scheduleAutoDriveBackup()
                  if (await deleteCalendarEventBySyncKey(googleAccounts, `family:${id}`)) {
                    await refreshAllGoogleServices()
                  }
                }}
                onSaveSettings={async (patch) => {
                  const res = await api.saveSettings(patch)
                  setData((prev) => (prev ? { ...prev, settings: res.settings } : prev))
                  scheduleAutoDriveBackup()
                }}
              />
            )}

            {activeProfile.id !== 'donna' && activeTab === 'journal' && (
              data.settings.vaultPin && !vaultUnlocked ? (
                <PrivateVaultPinGateCard
                  savedPin={data.settings.vaultPin}
                  onUnlocked={() => setVaultUnlocked(true)}
                />
              ) : (
                <AnchorJournalModule
                  entries={data.journalEntries}
                  onSaveEntry={async (payload) => {
                    const saved = await api.saveJournalEntry(payload)
                    setData((prev) => {
                      if (!prev) return prev
                      const exists = prev.journalEntries.some((e) => e.id === saved.id)
                      const nextEntries = exists
                        ? prev.journalEntries.map((e) => (e.id === saved.id ? saved : e))
                        : [saved, ...prev.journalEntries]
                      nextEntries.sort((a, b) => b.entry_date.localeCompare(a.entry_date))
                      return { ...prev, journalEntries: nextEntries }
                    })
                    scheduleAutoDriveBackup()
                  }}
                  onDeleteEntry={async (id) => {
                    await api.deleteJournalEntry(id)
                    setData((prev) =>
                      prev
                        ? {
                            ...prev,
                            journalEntries: prev.journalEntries.filter((e) => e.id !== id),
                          }
                        : prev
                    )
                    scheduleAutoDriveBackup()
                  }}
                />
              )
            )}

            {activeProfile.id !== 'donna' && activeTab === 'downtime' && (
              <DowntimeLockerModule
                games={data.downtimeGames}
                teams={data.phillyTeams}
                phillySyncStatus={phillySyncStatus}
                phillySyncing={phillySyncing}
                onRefreshPhillyLive={() => syncPhillyLive(undefined, false)}
                onSaveGame={async (id, patch) => {
                  const updated = await api.updateDowntimeGame(id, patch)
                  setData((prev) =>
                    prev
                      ? {
                          ...prev,
                          downtimeGames: prev.downtimeGames.map((g) => (g.id === id ? updated : g)),
                        }
                      : prev
                  )
                }}
                onSaveTeam={async (id, patch) => {
                  const updated = await api.updatePhillyTeam(id, patch)
                  setData((prev) =>
                    prev
                      ? {
                          ...prev,
                          phillyTeams: prev.phillyTeams.map((t) => (t.id === id ? updated : t)),
                        }
                      : prev
                  )
                }}
              />
            )}
          </main>

          {/* Persistent Lightweight Downtime Sidebar Widget on Desktop */}
          {showRightSidebar && (
            <div className="xl:col-span-3 hidden xl:block">
              <DowntimeSidebarWidget
                games={data.downtimeGames}
                teams={data.phillyTeams}
                onSaveGame={async (id, patch) => {
                  const updated = await api.updateDowntimeGame(id, patch)
                  setData((prev) =>
                    prev
                      ? {
                          ...prev,
                          downtimeGames: prev.downtimeGames.map((g) => (g.id === id ? updated : g)),
                        }
                      : prev
                  )
                }}
                onSaveTeam={async (id, patch) => {
                  const updated = await api.updatePhillyTeam(id, patch)
                  setData((prev) =>
                    prev
                      ? {
                          ...prev,
                          phillyTeams: prev.phillyTeams.map((t) => (t.id === id ? updated : t)),
                        }
                      : prev
                  )
                }}
                onOpenFullTab={() => setActiveTab('downtime')}
                onCollapse={() => setShowSidebarWidget(false)}
              />
            </div>
          )}
        </div>
      </div>

      {/* Grounded Footer */}
      <footer className="border-t border-[var(--border-subtle)] py-4 px-4 sm:px-6 text-xs text-[var(--ink-secondary)]">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>Geist Command Center v2.2.0 · Offline-First Family &amp; Future-Phone PWA</span>
          <span>Scouting America · Hawk Mountain Council · Frontier District</span>
        </div>
      </footer>

      {showFamilyPortabilityHub && (
        <FamilyPortabilityCenterModal
          data={data}
          googleAccounts={googleAccounts}
          activeProfile={activeProfile}
          vaultUnlocked={vaultUnlocked}
          onSelectProfile={async (prof) => {
            const res = await api.saveSettings({
              activeFamilyProfile: prof.id,
              ...(prof.id === 'alyssa' ? { activeVehicleId: 'kia-2016' } : {}),
            })
            setData((prev) => (prev ? { ...prev, settings: res.settings } : prev))
          }}
          onSetVaultUnlocked={setVaultUnlocked}
          onSaveSettings={async (patch) => {
            const res = await api.saveSettings(patch)
            setData((prev) => (prev ? { ...prev, settings: res.settings } : prev))
          }}
          onImportSyncPayload={async (incoming) => {
            const merged = await api.importUniversalSync(incoming)
            setData(merged)
          }}
          onClose={() => setShowFamilyPortabilityHub(false)}
        />
      )}

      {showSpotlightSearch && (
        <GlobalCommandSearchModal
          data={data}
          googleEvents={googleEvents}
          onNavigateTab={(tab) => setActiveTab(tab)}
          onClose={() => setShowSpotlightSearch(false)}
        />
      )}

      {showGoogleHub && (
        <GoogleHubModal
          data={data}
          accounts={googleAccounts}
          events={googleEvents}
          tasks={googleTasks}
          gmail={googleGmail}
          syncing={googleSyncing}
          statusMsg={googleStatus}
          autoSyncCalendar={autoSyncCalendar}
          onToggleAutoSyncCalendar={toggleAutoSyncCalendar}
          onSetStatusMsg={setGoogleStatus}
          onRefreshAllServices={refreshAllGoogleServices}
          onRemoveTaskLocal={(taskId) => setGoogleTasks((prev) => prev.filter((t) => t.id !== taskId))}
          onChangeAccounts={setGoogleAccounts}
          onImportTaskToFamily={async (payload) => {
            const created = await api.createFamilyItem({
              lane: payload.lane,
              item_type: 'task',
              title: payload.title,
              subtag: payload.subtag,
              due_date: payload.due_date,
              notes: payload.notes,
            })
            setData((prev) =>
              prev ? { ...prev, familyItems: [created, ...prev.familyItems] } : prev
            )
          }}
          onMergeSyncedData={async (incoming) => {
            const merged = await api.importUniversalSync(incoming)
            setData(merged)
          }}
          onClose={() => setShowGoogleHub(false)}
        />
      )}
    </div>
  )
}
