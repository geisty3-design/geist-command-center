import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpen,
  Briefcase,
  Calendar,
  CalendarDays,
  Car,
  Clock,
  Cloud,
  Compass,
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
  isScheduledToWorkOnDateWeb,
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
import { FloatingUndoToast } from './components/VisualCraftCharts'
import { Wave2ProModal } from './components/Wave2ProModal'
import { WeekAheadReadinessBanner } from './components/Wave4PhotographicSuite'
import { FrontierUnitHealthWebCard } from './components/Wave6ScoutingProSuite'
import {
  BiweeklyPayAndMileageAuditWebCard,
  DEFAULT_REIMB_CUTOVER_ISO,
  FrontierScouterQrPassWebButton,
  REIMB_MODE_AUTO_FROM_HERE,
  ScoutMedComplianceAndCampoutWebCard,
  TabletopCounselingVisualAidsWebCard,
  encodePipeIds,
  parsePipeIds,
} from './components/Wave7FlagshipSuite'
import {
  ForgotClockOutGuardrailWebBanner,
  PartialBlueCardFollowUpWebCard,
  PaystubReconcilerWebCard,
  ScoutingVolunteerTaxMileageWebCard,
  SplitFloatDayWebCard,
  TodayClinicProviderQuickWebCard,
} from './components/Wave8ProSuite'
import {
  DreambeansQuickWebBar,
  parseDreambeansShelfJson,
} from './components/DreambeansJournalBridgeSuite'
import {
  AnnualCommandDossierWebCard,
  ClinicTrailStepAndFitnessWebCard,
  DermClinicalPocketWebCard,
  DriveHomeBrainDumpWebCard,
  PaidLeaveAndPtoWebCard,
} from './components/Wave10ProSuite'
import { KidsScoutingWebPanel } from './components/KidsScoutingWebPanel'
import {
  Clinic51CoverageAnalyticsWebCard,
  DualKiaGloveboxAndFuelMpgWebCard,
  NetPayForecasterAndExpensePacketWebCard,
  ThreeInOneOcrScannerWebCard,
  TimeMachineSnapshotAndFamilyBeamWebCard,
  V4AdaptiveCommandDeckAndAskWebCard,
} from './components/Version4FlagshipSuite'
import {
  Iphone15PlusBottomThumbBar,
  WebGpsRouteAndMileageCard,
} from './components/AlyssaIphone15PlusAndWebGpsSuite'
import {
  CorridorOnTheWayHomeErrandRadarWebCard,
  DailyGamePlanSmsAndStandByWebCard,
  GpsAutoClockAndShiftMileageLinkerWebCard,
  MeritBadgeSessionRunnerWebCard,
  PaWeatherLearnedLeaveByAndNavWebCard,
  buildCoCaptainPacketFromWeb,
  buildUniversalMergePatchFromCoCaptainPacket,
  decodeCoCaptainSyncPayload,
} from './components/Version42CoCaptainSuite'
import {
  EagleProjectWorkbookAndThreePartBlueCardWebCard,
  KiaDashCockpitAndParkedPinWebCard,
  MonthlyClinicRotationPainterWebCard,
  YearEndTaxPayrollScoutingCloseoutWebCard,
  buildBatchRotationShiftPayloads,
} from './components/Version50FlagshipSuite'
import {
  FloatShiftWorthItWebCard,
  PaTurnpikeFuelProfitAndCorridorWebCard,
  SundayWeekLockInWizardWebCard,
  YptSafePrerequisiteMessageWebCard,
} from './components/Version52FlagshipSuite'
import {
  FrontierUnitVisitAndRoundtableWebCard,
  PaInspectionAndMilestonePaceWebCard,
  ProviderTrayAndRoomingPrefsWebCard,
} from './components/Version53FlagshipSuite'
import {
  ClockOutWrapUpAndTomorrowPrepWebCard,
  FirstUnlockMorningBriefingWebCard,
  OffDayKiaDestinationsWebCard,
  PostSessionBlueCardSenderWebCard,
} from './components/Version54FlagshipSuite'
import {
  BiweeklyPaydayAndRenewalRadarWebCard,
  DualKiaTrueCostAnalyzerWebCard,
  MileageDepositMatcherWebCard,
  PayRateHistoryRaiseLedgerWebCard,
  ScoutingVolunteerReceiptVaultWebCard,
} from './components/Version55FlagshipSuite'
import {
  BadgeCounselorTeachingNotesWebCard,
  FrontierKey3AndCharterRenewalWebCard,
  MultiScoutWorkshopModeWebCard,
} from './components/Version56FlagshipSuite'
import {
  CampoutDutyAndGrubPlannerWebCard,
  ClinicArrivalAndScrubsVaultWebCard,
  ClinicProcedureTallyWebCard,
  DualKiaSeasonalLifecycleWebCard,
  HouseholdBillsAndAutopayWebCard,
} from './components/Version57FlagshipSuite'
import {
  AdultScouterTrainingAndKnotVaultWebCard,
  BerksCorridorFuelAndPitStopWebCard,
  CcmaCredentialAndCeuVaultWebCard,
  DermRoomConsumablesAndSpecimenParWebCard,
} from './components/Version58FlagshipSuite'
import {
  DowntimeTrophyAndWatchlistWebCard,
  DualKiaRoadsideAndTireKitWebCard,
  KittatinnyOaAndServiceHoursWebCard,
  NextDayOfficeBedtimePlannerWebCard,
  TravelClinicLunchAndBreakSpotWebCard,
} from './components/Version59FlagshipSuite'
import {
  BadgeCounselorGrabAndGoKitWebCard,
  HmsrSummerCampWeekPlannerWebCard,
  ShiftSwapAndFloatCoverageWebCard,
  WinterCorridorAdvisoryAndBufferWebCard,
  ZeroPhiMohsAndSurgicalStageWebCard,
} from './components/Version60FlagshipSuite'
import {
  DermAutoclaveSporeAndColdChainWebCard,
  DualKiaFuelFillUpAndMpgLogWebCard,
  FrontierRoundtableProgramAndAgendaWebCard,
  WeeklyWinsAndGratitudeTimeCapsuleWebCard,
  YearEndTaxAndW2ReadinessWebCard,
} from './components/Version61FlagshipSuite'
import {
  ClinicOpeningAndClosingRoomTurnWebCard,
  DualKiaTireBatteryAndSeasonalHealthWebCard,
  FrontierCommissionerAnnualCharterRollupWebCard,
  MasterCommandSearchAndVaultCapsuleWebCard,
  PaycheckStubAndDepositReconcilerWebCard,
} from './components/Version62FlagshipSuite'
import {
  AndroidAutoHeadUnitMirrorWebCard,
  BlueCardBatchSignOffAndYptDraftWebCard,
  MissedPunchAndSplitShiftFixerWebCard,
  ProviderFloatPreferenceMatrixWebCard,
  WeekdayCorridorBufferTunerWebCard,
} from './components/Version63FlagshipSuite'
import {
  AndroidAutoClinic51AndHopMirrorWebCard,
  DermSuturePunchExcisionTrayBuilderWebCard,
  FrontierSixtyDayCharterRadarWebCard,
  NinetyDayPaycheckAndOtForecasterWebCard,
  TurnpikeVsTollFreeComparatorWebCard,
} from './components/Version64FlagshipSuite'
import {
  AndroidAutoPhase3AudioAndVoiceInboxWebCard,
  DualKiaPartsAndTorqueGloveboxWebCard,
  LatePhillyGameSleepGuardWebCard,
  OutTheDoorMorningChecklistWebCard,
  ScrubsAndSneakerWearTrackerWebCard,
} from './components/Version65FlagshipSuite'
import {
  AndroidAutoParkedArrivalHandoffWebCard,
  KiaFactoryMilestonePredictorWebCard,
  MonthlyMileageAuditSheetWebCard,
  PlayStationHubWebSection,
  TopicalSteroidPotencyPocketWebCard,
} from './components/Version66FlagshipSuite'
import {
  AndroidAutoMirrorV1WebCard,
  SundayOneSwitchWeekAutoArmWebCard,
  VersionedBackupDiffRestoreWebCard,
} from './components/Version70FlagshipSuite'
import {
  AndroidAutoWaves6To9MirrorWebCard,
  AnnualMileagePaystubVarianceWebCard,
  BiopsyFormalinReconciliationWebCard,
  BlueCardPipelineAgingAlertWebCard,
  CommissionerVoiceToBulletFormatterWebCard,
  CorridorGasSpreadTopTierWebCard,
  DualKiaWiperCabinBulbCountdownWebCard,
  FloatClinicAccessQuickStripWebCard,
  HolidayPayAndOtOptimizerWebCard,
  KittatinnyLodge5PatchTradingWebCard,
  Ln2CryoAndRoomStockingWebCard,
  PaWinterSaltUndercarriageWebCard,
  QuickLunchBreakCountdownWebCard,
  TirePsiColdSnapDropCalculatorWebCard,
} from './components/Version74FlagshipSuite'
import {
  AndroidAutoMirrorV2WebCard,
  BiweeklyPayrollMileageSignoffPacketWebCard,
} from './components/Version80FlagshipSuite'
import {
  AndroidAutoWaves11To14MirrorWebCard,
  ClinicPotluckAndAppreciationWebCard,
  DualKiaTrunkGroceryLoadoutWebCard,
  FarClinicThermosMealPrepWebCard,
  FastCurbsidePickupTimerAndAnchorWebCard,
  MonthlyFuelVsReimbursementChartWebCard,
  PatchTestingRoomPrepWebCard,
  ShiftHydrationAndStandingRecoveryWebCard,
  SundayBackseatCleanoutAndGearResetWebCard,
} from './components/Version84FlagshipSuite'
import { fetchLivePhillyTeams } from './utils/phillyLive'
import { runWebAutopilotCycle } from './utils/autopilot'
import {
  formatHhMmSs,
  isTimeEntryActive,
  isTimeEntryOnBreak,
  netWorkedSeconds,
  parseDateAndHhMmToEpochMs,
  todayIso,
} from './utils/date'
import {
  type ConnectedGoogleAccount,
  type WebGmailThreadItem,
  type WebGoogleCalendarEvent,
  type WebGoogleTaskItem,
  deleteCalendarEventBySyncKey,
  downloadCoCaptainRoomFromDrive,
  fetchMultiAccountCalendarEvents,
  fetchMultiAccountGmail,
  fetchMultiAccountTasks,
  isAccountTokenActive,
  loadSavedGoogleAccounts,
  purgeAllGeistEventsFromWebGoogleCalendars,
  syncAllSchedulesSmartAcrossAccounts,
  syncSingleCouncilEventToGoogle,
  syncSingleFamilyItemToGoogle,
  syncSingleMbSessionToGoogle,
  syncSingleShiftToGoogle,
  uploadCoCaptainRoomToDrive,
  uploadFamilySharedSyncToDrive,
  uploadUniversalSyncToDrive,
} from './utils/googleMultiAccount'

function buildContextualGreeting(): string {
  const now = new Date()
  const hr = now.getHours()
  const part = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening'
  const dayStr = now.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
  return `${part} · ${dayStr}`
}

export default function App() {
  const [data, setData] = useState<BootstrapData | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<TabId>('rhythm')
  const [workSubTab, setWorkSubTab] = useState<'clock' | 'shifts' | 'pay'>('clock')
  const [scoutingSubTab, setScoutingSubTab] = useState<'badges' | 'kids' | 'frontier'>('badges')
  const [journalSubTab, setJournalSubTab] = useState<'journal' | 'locker'>('journal')
  const [showTodayExtraTools, setShowTodayExtraTools] = useState(false)
  const [showClockExtraTools, setShowClockExtraTools] = useState(false)
  const [shiftsSubView, setShiftsSubView] = useState<'schedule' | 'planners'>('schedule')
  const [paySubView, setPaySubView] = useState<'reimb' | 'raises_tax'>('reimb')
  const [drivingSubView, setDrivingSubView] = useState<'garage' | 'gps' | 'costs'>('garage')
  const [badgesSubView, setBadgesSubView] = useState<'badges' | 'workshops' | 'bluecards'>('badges')
  const [frontierSubView, setFrontierSubView] = useState<'units' | 'tax_meds'>('units')
  const [darkMode, setDarkMode] = useState(false)
  const [showSidebarWidget, setShowSidebarWidget] = useState(false)
  const [showSpotlightSearch, setShowSpotlightSearch] = useState(false)
  const [showFamilyPortabilityHub, setShowFamilyPortabilityHub] = useState(false)
  const [showWave2Modal, setShowWave2Modal] = useState(false)
  const [vaultUnlocked, setVaultUnlocked] = useState(false)
  const [autoGpsCommand, setAutoGpsCommand] = useState<'start' | 'stop' | null>(null)
  const [phillySyncing, setPhillySyncing] = useState(false)
  const [phillySyncStatus, setPhillySyncStatus] = useState(
    'Offline cache ready — auto-syncs live ESPN scores when online'
  )
  const [undoState, setUndoState] = useState<{
    message: string
    restore: () => Promise<void>
  } | null>(null)
  const undoTimerRef = useRef<number | null>(null)

  const queueUndo = useCallback((message: string, restore: () => Promise<void>) => {
    if (undoTimerRef.current) {
      window.clearTimeout(undoTimerRef.current)
    }
    setUndoState({ message, restore })
    undoTimerRef.current = window.setTimeout(() => {
      setUndoState(null)
    }, 6500)
  }, [])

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
  const [syncingCloudRoom, setSyncingCloudRoom] = useState(false)

  const syncCoCaptainCloudRoom = useCallback(
    async (targetAccounts?: ConnectedGoogleAccount[]) => {
      const current = dataRef.current
      if (!current) return
      const accs = targetAccounts || googleAccounts
      const defLower = (current.settings.defaultGoogleAccountEmail || 'Geisty3@gmail.com').toLowerCase()
      const drivePool = accs.filter((a) => a.syncDrive && isAccountTokenActive(a))
      const driveAcc = drivePool.find((a) => a.email.toLowerCase() === defLower) || drivePool[0]
      if (!driveAcc) return

      setSyncingCloudRoom(true)
      try {
        let workingData = current
        let mergeNote = 'Cloud Room pushed'
        try {
          const remoteRaw = await downloadCoCaptainRoomFromDrive(driveAcc)
          const rawStr = typeof remoteRaw === 'string' ? remoteRaw : JSON.stringify(remoteRaw)
          const incomingPkt = decodeCoCaptainSyncPayload(rawStr)
          if (incomingPkt) {
            const { patch, summary } = buildUniversalMergePatchFromCoCaptainPacket(
              workingData,
              incomingPkt
            )
            const merged = await api.importUniversalSync(patch)
            const savedSet = patch.settings ? await api.saveSettings(patch.settings) : null
            workingData = {
              ...merged,
              settings: savedSet ? savedSet.settings : merged.settings,
            }
            mergeNote = summary
          }
        } catch {
          // Room file not created yet on first sync — will create below
        }

        const prof = resolveFamilyProfile(workingData.settings.activeFamilyProfile)
        const sender = prof.id === 'alyssa' ? 'alyssa-iphone15plus' : 'chad-web'
        const outgoingPkt = buildCoCaptainPacketFromWeb(workingData, sender, false)
        await uploadCoCaptainRoomToDrive(driveAcc, outgoingPkt)

        const stamp = new Date().toLocaleTimeString('en-US', {
          hour: 'numeric',
          minute: '2-digit',
        })
        const statusLine = `Synced at ${stamp} · ${mergeNote}`
        const savedStatus = await api.saveSettings({ v50CoCaptainCloudStatus: statusLine })
        const finalState = { ...workingData, settings: savedStatus.settings }
        dataRef.current = finalState
        setData(finalState)
      } finally {
        setSyncingCloudRoom(false)
      }
    },
    [googleAccounts]
  )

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
          if (snap.settings.v50CoCaptainCloudAutoEnabled !== 'false') {
            await syncCoCaptainCloudRoom()
          }
          const stamp = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
          setGoogleStatus(`Auto-saved backup to ${driveAcc.email} Google Drive at ${stamp}`)
        } catch {
          // silent background retry next cycle
        }
      }, 3500)
    },
    [googleAccounts, syncCoCaptainCloudRoom]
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
        let removedCount = 0
        if (dataRef.current?.settings.purgedAllGeistGCalEvents_v310 !== 'true') {
          removedCount = await purgeAllGeistEventsFromWebGoogleCalendars(accs)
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
        await executeAutopilotPass(evList, mailList)
        if (dataRef.current?.settings.v50CoCaptainCloudAutoEnabled !== 'false') {
          await syncCoCaptainCloudRoom(accs)
        }
        const stamp = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
        setGoogleStatus(
          removedCount > 0
            ? `Removed ${removedCount} app-added event(s) from Google Calendar & refreshed ${evList.length} live events at ${stamp}`
            : `Synced ${evList.length} Google Calendar events & ${mailList.length} Gmail threads at ${stamp}`
        )
      } catch (err) {
        setGoogleStatus(err instanceof Error ? err.message : 'Google Workspace sync encountered an error.')
      } finally {
        setGoogleSyncing(false)
      }
    },
    [googleAccounts, executeAutopilotPass, syncCoCaptainCloudRoom]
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
        const params = new URLSearchParams(window.location.search)
        const urlProfile = params.get('profile')
        const urlVehicle = params.get('vehicle')
        const urlAutoGps = (params.get('autogps') || '').trim().toLowerCase()
        const urlCoCaptainSync = (params.get('cocaptain_sync') || '').trim()

        if (urlProfile) {
          const matched = resolveFamilyProfile(urlProfile)
          const saved = await api.saveSettings({
            activeFamilyProfile: matched.id,
            ...(urlVehicle
              ? { activeVehicleId: urlVehicle }
              : matched.id === 'alyssa'
                ? { activeVehicleId: 'kia-2016' }
                : {}),
          })
          initialData = { ...res, settings: saved.settings }
          if (matched.id === 'alyssa' || matched.id === 'aubree' || matched.id === 'chase') {
            setActiveTab('family')
          }
        } else if (initialData.settings.activeFamilyProfile === 'alyssa') {
          setActiveTab('family')
        }

        // v4.2.0: Auto-merge incoming Co-Captain Sync link (?cocaptain_sync=...) from Pixel or iPhone 15 Plus!
        if (urlCoCaptainSync) {
          const pkt = decodeCoCaptainSyncPayload(urlCoCaptainSync)
          if (pkt) {
            const { patch, summary } = buildUniversalMergePatchFromCoCaptainPacket(initialData, pkt)
            const merged = await api.importUniversalSync(patch)
            const savedSet = patch.settings ? await api.saveSettings(patch.settings) : null
            initialData = {
              ...merged,
              settings: savedSet ? savedSet.settings : merged.settings,
            }
            setGoogleStatus(`✓ ${summary}`)
          }
          window.history.replaceState({}, document.title, window.location.pathname)
        }

        // v4.2.0: Apple Shortcuts 2016 Kia Soul Bluetooth Auto-GPS trigger (?autogps=start|stop)
        if (urlAutoGps === 'start' || urlAutoGps === 'stop') {
          if (urlVehicle) {
            const savedVeh = await api.saveSettings({ activeVehicleId: urlVehicle })
            initialData = { ...initialData, settings: savedVeh.settings }
          }
          setActiveTab('commute')
          setAutoGpsCommand(urlAutoGps)
          window.history.replaceState({}, document.title, window.location.pathname)
        }

        const sharedTitle = (params.get('share_title') || '').trim()
        const sharedText = (params.get('share_text') || '').trim()
        const sharedUrl = (params.get('share_url') || '').trim()
        if (sharedTitle || sharedText || sharedUrl) {
          const bodyBlob = [sharedText, sharedUrl].filter(Boolean).join('\n').trim()
          const lowerBlob = `${sharedTitle}\n${bodyBlob}`.toLowerCase()
          const detectedSource = lowerBlob.includes('dreambeans')
            ? 'Dreambeans'
            : lowerBlob.includes('pixel journal')
            ? 'Pixel Journal'
            : 'Shared Note'
          const existingShelf = parseDreambeansShelfJson(initialData.settings.dreambeansShelfJson)
          const created = {
            id: `db-${Date.now()}`,
            dateIso: new Date().toISOString().slice(0, 10),
            title: sharedTitle || bodyBlob.split('\n')[0]?.slice(0, 80) || `${detectedSource} Idea`,
            body: bodyBlob,
            source: detectedSource,
            categoryTag: 'Anchor',
            promotedToAnchor: false,
            promotedToFamily: false,
          }
          const savedShare = await api.saveSettings({
            dreambeansShelfJson: JSON.stringify([created, ...existingShelf]),
          })
          initialData = { ...initialData, settings: savedShare.settings }
          setActiveTab('journal')
          window.history.replaceState({}, document.title, window.location.pathname)
        }
        if (initialData.settings.reimbV3CutoverDone !== 'true') {
          const legacyPipe = encodePipeIds(initialData.shifts.map((s) => s.id))
          const saved = await api.saveSettings({
            reimbLegacyPreV3IdsPipe: legacyPipe,
            reimbStartDateIso: initialData.settings.reimbStartDateIso || DEFAULT_REIMB_CUTOVER_ISO,
            reimbAutoMode: initialData.settings.reimbAutoMode || REIMB_MODE_AUTO_FROM_HERE,
            reimbV3CutoverDone: 'true',
          })
          initialData = { ...initialData, settings: saved.settings }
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

  const autoSyncCalendar = data?.settings.autoSyncToGoogleCalendar === 'true'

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

  const isWorkDayToday = useMemo(
    () =>
      isScheduledToWorkOnDateWeb(
        todayIso(),
        data?.shifts || [],
        data?.timeEntries || []
      ),
    [data?.shifts, data?.timeEntries]
  )

  const navigateToTab = useCallback(
    (next: TabId) => {
      if (next === 'clock') {
        setWorkSubTab('clock')
        setActiveTab('work')
        return
      }
      if (next === 'commute') {
        if (activeProfile.isVaultOwner && isWorkDayToday) {
          setWorkSubTab('shifts')
          setActiveTab('work')
        } else {
          setActiveTab('driving')
        }
        return
      }
      if (next === 'downtime') {
        setJournalSubTab('locker')
        setActiveTab('journal')
        return
      }
      setActiveTab(next)
    },
    [activeProfile.isVaultOwner, isWorkDayToday]
  )

  const visibleNavTabs = useMemo(() => {
    const workOrDrivingTab = isWorkDayToday
      ? { id: 'work' as TabId, label: 'Work', shortLabel: 'Work', icon: Briefcase }
      : { id: 'driving' as TabId, label: 'Driving', shortLabel: 'Driving', icon: Car }

    if (activeProfile.id === 'you') {
      return [
        { id: 'rhythm' as TabId, label: 'Today', shortLabel: 'Today', icon: CalendarDays },
        workOrDrivingTab,
        { id: 'scouting' as TabId, label: 'Scouting', shortLabel: 'Scouting', icon: Compass },
        { id: 'family' as TabId, label: 'Family', shortLabel: 'Family', icon: Users },
        { id: 'playstation' as TabId, label: 'PlayStation', shortLabel: 'PS5', icon: Gamepad2 },
        { id: 'journal' as TabId, label: 'Journal', shortLabel: 'Journal', icon: BookOpen },
      ]
    }
    if (activeProfile.id === 'alyssa') {
      return [
        { id: 'family' as TabId, label: 'Family', shortLabel: 'Family', icon: Users },
        { id: 'scouting' as TabId, label: 'Scouting', shortLabel: 'Scouting', icon: Compass },
        { id: 'driving' as TabId, label: 'Driving', shortLabel: 'Driving', icon: Car },
        { id: 'calendar' as TabId, label: 'Calendar', shortLabel: 'Calendar', icon: Calendar },
      ]
    }
    if (activeProfile.id === 'aubree' || activeProfile.id === 'chase') {
      return [
        { id: 'scouting' as TabId, label: 'Scouting', shortLabel: 'Scouting', icon: Compass },
        { id: 'family' as TabId, label: 'Family', shortLabel: 'Family', icon: Users },
        { id: 'calendar' as TabId, label: 'Calendar', shortLabel: 'Calendar', icon: Calendar },
      ]
    }
    return [{ id: 'family' as TabId, label: 'Family', shortLabel: 'Family', icon: Users }]
  }, [activeProfile.id, isWorkDayToday])

  useEffect(() => {
    if (activeProfile.id !== 'you') {
      setScoutingSubTab('kids')
    }
  }, [activeProfile.id])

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
    activeProfile.isVaultOwner &&
    showSidebarWidget &&
    activeTab !== 'downtime' &&
    !(activeTab === 'journal' && journalSubTab === 'locker')

  const isWorkActive = activeTab === 'work' || activeTab === 'clock'
  const isDrivingActive = activeTab === 'driving' || activeTab === 'commute'
  const isScoutingActive = activeTab === 'scouting'

  const saveSettingsAndBackup = async (patch: Record<string, string>) => {
    const res = await api.saveSettings(patch)
    setData((prev) => (prev ? { ...prev, settings: res.settings } : prev))
    scheduleAutoDriveBackup()
  }

  const renderSharedWeeklyRhythmModule = (
    mode: 'today_only' | 'scouting_badges' | 'scouting_frontier'
  ) => (
    <WeeklyRhythmModule
      displayMode={mode}
      guardrails={data.guardrails}
      meritBadges={data.meritBadges}
      scoutProgress={data.scoutProgress}
      mbSessions={data.mbSessions}
      councilEvents={data.councilEvents}
      settings={data.settings}
      onSaveSettings={saveSettingsAndBackup}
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
      onChangeFrontierFilter={async (filterMode) => {
        const res = await api.saveSettings({ frontierFilterMode: filterMode })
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
        const snapshot = data.mbSessions.find((s) => s.id === id)
        await api.deleteMbSession(id)
        setData((prev) =>
          prev ? { ...prev, mbSessions: prev.mbSessions.filter((s) => s.id !== id) } : prev
        )
        scheduleAutoDriveBackup()
        if (snapshot) {
          queueUndo(`Removed Merit Badge session (${snapshot.scout_name})`, async () => {
            const restored = await api.createMbSession({
              date: snapshot.date,
              start_time: snapshot.start_time,
              end_time: snapshot.end_time,
              scout_name: snapshot.scout_name,
              badge_id: snapshot.badge_id,
              format: snapshot.format,
              location_or_link: snapshot.location_or_link,
              notes: snapshot.notes,
            })
            setData((prev) =>
              prev
                ? {
                    ...prev,
                    mbSessions: [...prev.mbSessions, restored].sort((a, b) =>
                      `${a.date}${a.start_time}`.localeCompare(`${b.date}${b.start_time}`)
                    ),
                  }
                : prev
            )
          })
        }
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
        return created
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
        const snapshot = data.councilEvents.find((e) => e.id === id)
        await api.deleteCouncilEvent(id)
        setData((prev) =>
          prev
            ? { ...prev, councilEvents: prev.councilEvents.filter((e) => e.id !== id) }
            : prev
        )
        scheduleAutoDriveBackup()
        if (snapshot) {
          queueUndo(`Removed event '${snapshot.title}'`, async () => {
            const restored = await api.createCouncilEvent({
              title: snapshot.title,
              date: snapshot.date,
              time: snapshot.time,
              district: snapshot.district,
              role_tag: snapshot.role_tag,
              location: snapshot.location,
              notes: snapshot.notes,
            })
            setData((prev) =>
              prev
                ? {
                    ...prev,
                    councilEvents: [...prev.councilEvents, restored].sort((a, b) =>
                      a.date.localeCompare(b.date)
                    ),
                  }
                : prev
            )
          })
        }
        if (await deleteCalendarEventBySyncKey(googleAccounts, `council:${id}`)) {
          await refreshAllGoogleServices()
        }
      }}
    />
  )

  const renderSharedClinicCommuteModule = (
    filter: 'driving' | 'work_shifts' | 'work_pay'
  ) => (
    <ClinicCommuteModule
      sectionFilter={filter}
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
          const next = exists ? list.map((c) => (c.id === saved.id ? saved : c)) : [...list, saved]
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
        const fromHere = parsePipeIds(data.settings.reimbCreatedFromHereIdsPipe)
        fromHere.add(shift.id)
        const savedSet = await api.saveSettings({
          reimbCreatedFromHereIdsPipe: encodePipeIds(fromHere),
        })
        setData((prev) =>
          prev
            ? {
                ...prev,
                shifts: [shift, ...prev.shifts].sort((a, b) => b.date.localeCompare(a.date)),
                vehicles,
                settings: savedSet.settings,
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
      timeEntries={data.timeEntries || []}
      onUpdateShift={async (shiftId, payload) => {
        const { shift, vehicles } = await api.updateShift(shiftId, payload)
        setData((prev) => {
          if (!prev) return prev
          const updated = {
            ...prev,
            shifts: prev.shifts
              .map((s) => (s.id === shiftId ? shift : s))
              .sort((a, b) => b.date.localeCompare(a.date)),
            vehicles,
          }
          scheduleAutoDriveBackup(updated)
          return updated
        })
      }}
      onSyncTimeClockForShift={async ({
        oldDate,
        oldClinicId,
        date,
        clinic_id,
        start_time,
        end_time,
        break_minutes,
        notes,
      }) => {
        const existingPunch =
          (data.timeEntries || []).find(
            (e) => e.date === oldDate && e.clinic_id === oldClinicId
          ) ||
          (data.timeEntries || []).find((e) => e.date === date && e.clinic_id === clinic_id)
        const inEpoch = parseDateAndHhMmToEpochMs(date, start_time)
        let outEpoch = parseDateAndHhMmToEpochMs(date, end_time)
        if (outEpoch > 0 && outEpoch < inEpoch) outEpoch += 24 * 3600_000
        if (existingPunch) {
          const saved = await api.updateTimeEntry(existingPunch.id, {
            date,
            clinic_id,
            clock_in_time: start_time,
            clock_out_time: end_time,
            clock_in_epoch_ms: inEpoch,
            clock_out_epoch_ms: outEpoch,
            notes: notes || existingPunch.notes,
          })
          setData((prev) =>
            prev
              ? {
                  ...prev,
                  timeEntries: (prev.timeEntries || []).map((e) =>
                    e.id === saved.id ? saved : e
                  ),
                }
              : prev
          )
        } else {
          const created = await api.createTimeEntry({
            date,
            clinic_id,
            clock_in_time: start_time,
            clock_out_time: end_time,
            clock_in_epoch_ms: inEpoch,
            clock_out_epoch_ms: outEpoch,
            break_minutes,
            break_start_epoch_ms: 0,
            notes,
          })
          setData((prev) =>
            prev
              ? {
                  ...prev,
                  timeEntries: [created, ...(prev.timeEntries || [])].sort((a, b) =>
                    b.date.localeCompare(a.date)
                  ),
                }
              : prev
          )
        }
      }}
      onDeleteShift={async (shiftId) => {
        const snapshot = data.shifts.find((s) => s.id === shiftId)
        const delRes = await api.deleteShift(shiftId)
        setData((prev) =>
          prev
            ? {
                ...prev,
                shifts: prev.shifts.filter((s) => s.id !== shiftId),
                vehicles: delRes.vehicles || prev.vehicles,
              }
            : prev
        )
        if (snapshot) {
          queueUndo(`Removed clinic shift (${snapshot.date})`, async () => {
            const { shift, vehicles } = await api.createShift({
              date: snapshot.date,
              clinic_id: snapshot.clinic_id,
              start_time: snapshot.start_time,
              end_time: snapshot.end_time,
              buffer_minutes: snapshot.buffer_minutes,
              vehicle_id: snapshot.vehicle_id,
              apply_mileage: false,
              notes: snapshot.notes,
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
          })
        }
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
  )

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Bar (with iPhone 15 Plus Dynamic Island Safe-Area Top Clearance) */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--surface-card)]/95 backdrop-blur-md ios-safe-top">
        <div className="max-w-[1380px] mx-auto px-5 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          {/* Brand Crest */}
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-forest-800 text-gold-400 flex items-center justify-center shadow-xs shrink-0">
              <Compass className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <span className="font-display text-base sm:text-lg font-semibold text-[var(--ink-primary)] truncate">
                  Geist Command Center
                </span>
                <span className="hidden md:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-forest-50 text-forest-800 dark:bg-forest-800/60 dark:text-gold-300">
                  {buildContextualGreeting()}
                </span>
              </div>
              <p className="text-xs text-[var(--ink-secondary)] truncate hidden sm:block mt-0.5">
                {activeProfile.isVaultOwner
                  ? 'Birdsboro, PA · Frontier District · Travel CCMA'
                  : activeProfile.badgeTitle}
              </p>
            </div>
          </div>

          {/* Right Utilities — Clean & Uncluttered */}
          <div className="flex items-center gap-2.5">
            {activeProfile.isVaultOwner && activeTimeEntry && !isWorkActive && (
              <button
                id="header-active-clock-pill"
                type="button"
                onClick={() => {
                  setWorkSubTab('clock')
                  setActiveTab('work')
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs tabular-nums font-bold transition-colors ${
                  isTimeEntryOnBreak(activeTimeEntry)
                    ? 'bg-gold-500 hover:bg-gold-400 text-forest-950'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>
                  {isTimeEntryOnBreak(activeTimeEntry) ? 'Break' : '●'}{' '}
                  {(data.clinics.find((c) => c.id === activeTimeEntry.clinic_id)?.name ||
                    activeTimeEntry.clinic_id)}{' '}
                  · {formatHhMmSs(netWorkedSeconds(activeTimeEntry, headerClockNowMs))}
                </span>
              </button>
            )}

            <button
              id="open-family-portability-btn"
              type="button"
              onClick={() => setShowFamilyPortabilityHub(true)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-semibold transition-colors ${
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
              <>
                <button
                  id="open-wave2-tools-btn"
                  type="button"
                  onClick={() => setShowWave2Modal(true)}
                  title="Kia Hop-In Briefing, Schedule Scanner & Blue-Card / Mileage PDFs"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] transition-colors"
                >
                  <Car className="w-3.5 h-3.5 text-forest-700 dark:text-gold-300" />
                  <span className="hidden md:inline">Kia &amp; PDFs</span>
                </button>
                <button
                  id="open-spotlight-search-btn"
                  type="button"
                  onClick={() => setShowSpotlightSearch(true)}
                  title="Command Spotlight Search (Ctrl+K / ⌘K)"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] transition-colors"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Search</span>
                  <span className="hidden lg:inline px-1.5 py-0.2 rounded bg-[var(--surface-muted)] font-mono text-[10px]">
                    ⌘K
                  </span>
                </button>
              </>
            )}

            <button
              id="open-google-hub-btn"
              type="button"
              onClick={() => setShowGoogleHub(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-medium transition-colors"
            >
              <Cloud className="w-3.5 h-3.5 text-gold-300" />
              <span className="hidden sm:inline">Google</span>
              {googleAccounts.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-gold-500 text-forest-950 text-[10px] font-bold">
                  {googleAccounts.length}
                </span>
              )}
            </button>

            {activeProfile.isVaultOwner && (
              <button
                id="toggle-downtime-locker-btn"
                type="button"
                onClick={() => {
                  setJournalSubTab('locker')
                  setActiveTab('journal')
                }}
                title="Downtime Locker & Philly Sports"
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl border text-xs font-medium transition-colors ${
                  activeTab === 'downtime' || (activeTab === 'journal' && journalSubTab === 'locker')
                    ? 'bg-forest-800 border-forest-800 text-white'
                    : 'border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)]'
                }`}
              >
                <Gamepad2
                  className={`w-3.5 h-3.5 ${
                    activeTab === 'downtime' || (activeTab === 'journal' && journalSubTab === 'locker')
                      ? 'text-gold-300'
                      : ''
                  }`}
                />
                <span className="hidden lg:inline">Locker</span>
              </button>
            )}

            {activeProfile.isVaultOwner && (
              <button
                id="toggle-downtime-sidebar-btn"
                type="button"
                onClick={() => setShowSidebarWidget((v) => !v)}
                className="hidden xl:inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] transition-colors"
              >
                {showSidebarWidget ? (
                  <>
                    <PanelRightClose className="w-3.5 h-3.5" />
                    Hide Sidebar
                  </>
                ) : (
                  <>
                    <PanelRightOpen className="w-3.5 h-3.5" />
                    Sidebar
                  </>
                )}
              </button>
            )}

            <button
              id="theme-toggle-btn"
              type="button"
              onClick={toggleTheme}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2.5 rounded-2xl border border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] transition-colors"
            >
              {darkMode ? <Sun className="w-4 h-4 text-gold-400" /> : <Moon className="w-4 h-4 text-forest-800" />}
            </button>
          </div>
        </div>

        {/* Streamlined 5-Section Organization Navigation Bar (Work on workdays, Driving on off-days!) */}
        {visibleNavTabs.length > 1 && (
          <nav
            aria-label="Primary Command Center Modules"
            className="border-t border-[var(--border-subtle)]/70 bg-[var(--surface-card)]"
          >
            <div className="max-w-[1380px] mx-auto px-5 sm:px-8 flex items-center gap-2 overflow-x-auto py-2.5">
              {visibleNavTabs.map((tab) => {
                const isWorkOrDrivingSlot = tab.id === 'work' || tab.id === 'driving'
                const isActive =
                  activeTab === tab.id ||
                  (tab.id === 'rhythm' && activeTab === 'calendar') ||
                  (tab.id === 'journal' && activeTab === 'downtime') ||
                  (isWorkOrDrivingSlot && (isWorkActive || isDrivingActive))
                const DisplayIcon =
                  isWorkOrDrivingSlot && isWorkActive
                    ? Briefcase
                    : isWorkOrDrivingSlot && isDrivingActive
                      ? Car
                      : tab.icon
                const displayLabel =
                  isWorkOrDrivingSlot && isWorkActive
                    ? 'Work'
                    : isWorkOrDrivingSlot && isDrivingActive
                      ? 'Driving'
                      : tab.label
                return (
                  <button
                    key={tab.id}
                    id={`tab-${tab.id}`}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all ${
                      isActive
                        ? 'bg-forest-800 text-white shadow-xs'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-muted)]'
                    }`}
                  >
                    <DisplayIcon className={`w-4 h-4 ${isActive ? 'text-gold-300' : ''}`} />
                    <span>{displayLabel}</span>
                  </button>
                )
              })}
            </div>
          </nav>
        )}
      </header>

      {/* Main Content + Optional Collapsible Downtime Sidebar */}
      <div className="flex-1 max-w-[1380px] w-full mx-auto px-5 sm:px-8 py-8 sm:py-10">
        <div
          className={`grid grid-cols-1 gap-8 ${
            showRightSidebar ? 'xl:grid-cols-12' : ''
          }`}
        >
          <main className={showRightSidebar ? 'xl:col-span-9 min-w-0 space-y-8 sm:space-y-9' : 'min-w-0 space-y-8 sm:space-y-9'}>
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
                onSaveSettings={saveSettingsAndBackup}
              />
            ) : null}

            {/* ============================================================== */}
            {/* 1. CLEAN TODAY & WEEKLY RHYTHM SECTION                         */}
            {/* ============================================================== */}
            {activeProfile.id !== 'donna' && (activeTab === 'rhythm' || activeTab === 'calendar') && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex p-1 rounded-2xl surface-card">
                  {activeProfile.id === 'you' && (
                    <button
                      id="subtab-today-rhythm"
                      type="button"
                      onClick={() => setActiveTab('rhythm')}
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                        activeTab === 'rhythm'
                          ? 'bg-forest-800 text-white shadow-xs'
                          : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      <CalendarDays className={`w-4 h-4 ${activeTab === 'rhythm' ? 'text-gold-300' : ''}`} />
                      Today &amp; Rhythm
                    </button>
                  )}
                  <button
                    id="subtab-all-calendars"
                    type="button"
                    onClick={() => setActiveTab('calendar')}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                      activeTab === 'calendar'
                        ? 'bg-forest-800 text-white shadow-xs'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    <Calendar className={`w-4 h-4 ${activeTab === 'calendar' ? 'text-gold-300' : ''}`} />
                    All Calendars
                  </button>
                </div>
              </div>
            )}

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
                  onNavigateTab={navigateToTab}
                  onSyncMbSession={handleManualSyncMbSession}
                  onSyncShift={handleManualSyncShift}
                  onSyncCouncilEvent={handleManualSyncCouncilEvent}
                  onSyncFamilyItem={handleManualSyncFamilyItem}
                />

                {renderSharedWeeklyRhythmModule('today_only')}

                <FirstUnlockMorningBriefingWebCard
                  clinics={data.clinics}
                  shifts={data.shifts}
                  vehicles={data.vehicles}
                  activeVehicleId={data.settings.activeVehicleId || 'kia-2023'}
                  mbSessions={data.mbSessions}
                  meritBadges={data.meritBadges}
                  familyItems={data.familyItems}
                  journalEntries={data.journalEntries}
                  settings={data.settings}
                  onSaveSettings={saveSettingsAndBackup}
                  onOpenJournal={() => setActiveTab('journal')}
                />

                <div>
                  <button
                    type="button"
                    onClick={() => setShowTodayExtraTools((v) => !v)}
                    className="w-full py-2.5 px-4 rounded-2xl surface-card border border-[var(--border-subtle)] text-xs font-extrabold text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] transition-colors"
                  >
                    {showTodayExtraTools
                      ? 'Hide Extra Planning, Payday & Voice Tools'
                      : 'Show Planning, Payday & Voice Tools (9)'}
                  </button>
                </div>

                {showTodayExtraTools && (
                  <div className="space-y-6">
                    <V4AdaptiveCommandDeckAndAskWebCard
                      data={data}
                      onSaveSettings={saveSettingsAndBackup}
                      onNavigateTab={navigateToTab}
                    />

                    <DailyGamePlanSmsAndStandByWebCard data={data} />

                    <WeekAheadReadinessBanner
                      data={data}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <SundayOneSwitchWeekAutoArmWebCard
                      data={data}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <VersionedBackupDiffRestoreWebCard
                      data={data}
                      onSaveSettings={saveSettingsAndBackup}
                      onReplacedBootstrapData={(merged) => {
                        setData(merged)
                        scheduleAutoDriveBackup(merged)
                      }}
                    />

                    <SundayWeekLockInWizardWebCard
                      data={data}
                      onBatchSaveWeekShifts={async (painted, removedDates) => {
                        let nextShifts = [...data.shifts]
                        let latestVehicles = data.vehicles
                        const fromHere = parsePipeIds(data.settings.reimbCreatedFromHereIdsPipe)
                        for (const remDate of removedDates) {
                          const matches = nextShifts.filter((s) => s.date === remDate)
                          for (const m of matches) {
                            await api.deleteShift(m.id)
                          }
                          nextShifts = nextShifts.filter((s) => s.date !== remDate)
                        }
                        for (const [iso, cid] of Object.entries(painted)) {
                          const existing = nextShifts.find((s) => s.date === iso)
                          if (existing) {
                            const { shift, vehicles } = await api.updateShift(existing.id, {
                              date: iso,
                              clinic_id: cid,
                              start_time: existing.start_time || '08:00',
                              end_time: existing.end_time || '16:30',
                              buffer_minutes: existing.buffer_minutes ?? 15,
                              vehicle_id:
                                existing.vehicle_id || data.settings.activeVehicleId || 'kia-2023',
                              mileage_applied: existing.mileage_applied,
                              notes: existing.notes || 'Week Lock-In Wizard',
                            })
                            fromHere.add(shift.id)
                            nextShifts = nextShifts.map((s) => (s.id === shift.id ? shift : s))
                            latestVehicles = vehicles
                          } else {
                            const { shift, vehicles } = await api.createShift({
                              date: iso,
                              clinic_id: cid,
                              start_time: '08:00',
                              end_time: '16:30',
                              buffer_minutes: 15,
                              vehicle_id: data.settings.activeVehicleId || 'kia-2023',
                              apply_mileage: false,
                              notes: 'Week Lock-In Wizard',
                            })
                            fromHere.add(shift.id)
                            nextShifts.push(shift)
                            latestVehicles = vehicles
                          }
                        }
                        const savedSet = await api.saveSettings({
                          reimbCreatedFromHereIdsPipe: encodePipeIds(fromHere),
                        })
                        nextShifts.sort((a, b) => b.date.localeCompare(a.date))
                        const updated = {
                          ...data,
                          shifts: nextShifts,
                          vehicles: latestVehicles,
                          settings: savedSet.settings,
                        }
                        setData(updated)
                        scheduleAutoDriveBackup(updated)
                      }}
                    />

                    <BiweeklyPaydayAndRenewalRadarWebCard
                      vehicles={data.vehicles}
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <HouseholdBillsAndAutopayWebCard
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <MasterCommandSearchAndVaultCapsuleWebCard data={data} />

                    <WeatherAndVoiceBriefingCard data={data} googleEvents={googleEvents} />

                    <DriveHomeBrainDumpWebCard
                      data={data}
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
                      onCreateFamilyItem={async (payload) => {
                        const created = await api.createFamilyItem(payload)
                        setData((prev) =>
                          prev ? { ...prev, familyItems: [created, ...prev.familyItems] } : prev
                        )
                        scheduleAutoDriveBackup()
                      }}
                      onSaveJournalEntry={async (payload) => {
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
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <DreambeansQuickWebBar
                      onJumpToJournal={() => {
                        setJournalSubTab('journal')
                        setActiveTab('journal')
                      }}
                    />

                    <TimeMachineSnapshotAndFamilyBeamWebCard
                      data={data}
                      onRestoreBackup={async (incoming) => {
                        const merged = await api.importUniversalSync(incoming)
                        setData(merged)
                      }}
                    />
                  </div>
                )}
              </>
            )}

            {activeProfile.id !== 'donna' && activeTab === 'calendar' && (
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

            {/* ============================================================== */}
            {/* 2. DEDICATED WORK SECTION (DERMATOLOGY PARTNERS)               */}
            {/* ============================================================== */}
            {activeProfile.isVaultOwner && isWorkActive && (
              <div className="space-y-7">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex p-1 rounded-2xl surface-card flex-wrap gap-1">
                    {(
                      [
                        ['clock', 'Clock & Hours'],
                        ['shifts', 'Shifts & 51 Clinics'],
                        ['pay', 'Pay & Tax'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setWorkSubTab(key)}
                        className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                          workSubTab === key
                            ? 'bg-forest-800 text-white shadow-xs'
                            : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveTab('driving')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl surface-card text-xs font-bold text-forest-800 dark:text-gold-300 hover:bg-[var(--surface-muted)]"
                  >
                    <Car className="w-3.5 h-3.5" />
                    Driving &amp; Kia →
                  </button>
                </div>

                {workSubTab === 'clock' && (
                  <div className="space-y-6">
                    <ForgotClockOutGuardrailWebBanner
                      timeEntries={data.timeEntries || []}
                      shifts={data.shifts}
                      clinics={data.clinics}
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                      onBackdateClockOut={async (entry, endTime24, breakMinutes) => {
                        const inEpoch =
                          entry.clock_in_epoch_ms ||
                          parseDateAndHhMmToEpochMs(entry.date, entry.clock_in_time || '08:00')
                        let outEpoch = parseDateAndHhMmToEpochMs(entry.date, endTime24)
                        if (outEpoch <= inEpoch) outEpoch += 24 * 3600_000
                        const saved = await api.updateTimeEntry(entry.id, {
                          clock_out_time: endTime24,
                          clock_out_epoch_ms: outEpoch,
                          break_minutes: Math.max(0, breakMinutes),
                          break_start_epoch_ms: 0,
                        })
                        setData((prev) =>
                          prev
                            ? {
                                ...prev,
                                timeEntries: (prev.timeEntries || []).map((e) =>
                                  e.id === entry.id ? saved : e
                                ),
                              }
                            : prev
                        )
                        scheduleAutoDriveBackup()
                      }}
                    />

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
                          const next = [
                            created,
                            ...(prev.timeEntries || []).filter((e) => e.id !== created.id),
                          ].sort(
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
                        const snapshot = (data.timeEntries || []).find((e) => e.id === id)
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
                        if (snapshot) {
                          queueUndo(`Removed timesheet entry (${snapshot.date})`, async () => {
                            const restored = await api.createTimeEntry(snapshot)
                            setData((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    timeEntries: [
                                      restored,
                                      ...(prev.timeEntries || []).filter((e) => e.id !== restored.id),
                                    ].sort((a, b) => b.date.localeCompare(a.date)),
                                  }
                                : prev
                            )
                          })
                        }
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
                          const fromHere = parsePipeIds(data.settings.reimbCreatedFromHereIdsPipe)
                          fromHere.add(shift.id)
                          const savedSet = await api.saveSettings({
                            reimbCreatedFromHereIdsPipe: encodePipeIds(fromHere),
                          })
                          setData((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  shifts: [shift, ...prev.shifts].sort((a, b) => b.date.localeCompare(a.date)),
                                  vehicles,
                                  settings: savedSet.settings,
                                }
                              : prev
                          )
                        }
                      }}
                    />

                    <QuickLunchBreakCountdownWebCard
                      timeEntries={data.timeEntries || []}
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <ShiftHydrationAndStandingRecoveryWebCard
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <div>
                      <button
                        type="button"
                        onClick={() => setShowClockExtraTools((v) => !v)}
                        className="w-full py-2.5 px-4 rounded-2xl surface-card border border-[var(--border-subtle)] text-xs font-extrabold text-[var(--ink-primary)] hover:bg-[var(--surface-muted)] transition-colors"
                      >
                        {showClockExtraTools
                          ? 'Hide GPS Auto-Clock & Clinic Provider Prep'
                          : 'Show GPS Auto-Clock & Clinic Provider Prep'}
                      </button>
                    </div>

                    {showClockExtraTools && (
                      <div className="space-y-6">
                        <GpsAutoClockAndShiftMileageLinkerWebCard
                          clinics={data.clinics}
                          timeEntries={data.timeEntries || []}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <TodayClinicProviderQuickWebCard
                          clinics={data.clinics}
                          shifts={data.shifts}
                          timeEntries={data.timeEntries || []}
                          clinicPlaybooks={data.clinicPlaybooks || []}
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
                        />

                        <ClinicArrivalAndScrubsVaultWebCard
                          clinics={data.clinics}
                          shifts={data.shifts}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <ClinicProcedureTallyWebCard
                          clinics={data.clinics}
                          shifts={data.shifts}
                          timeEntries={data.timeEntries || []}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <DermRoomConsumablesAndSpecimenParWebCard
                          clinics={data.clinics}
                          shifts={data.shifts}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <NextDayOfficeBedtimePlannerWebCard
                          clinics={data.clinics}
                          shifts={data.shifts}
                          mbSessions={data.mbSessions}
                          councilEvents={data.councilEvents}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <TravelClinicLunchAndBreakSpotWebCard
                          clinics={data.clinics}
                          shifts={data.shifts}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <ZeroPhiMohsAndSurgicalStageWebCard
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <DermAutoclaveSporeAndColdChainWebCard
                          clinics={data.clinics}
                          shifts={data.shifts}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />
                      </div>
                    )}
                  </div>
                )}

                {workSubTab === 'shifts' && (
                  <div className="space-y-6">
                    <div className="inline-flex p-1 rounded-2xl surface-card flex-wrap gap-1">
                      {(
                        [
                          ['schedule', 'Schedule & Shifts'],
                          ['planners', 'Planners,Tray & OCR'],
                        ] as const
                      ).map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setShiftsSubView(key)}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                            shiftsSubView === key
                              ? 'bg-forest-800 text-white shadow-xs'
                              : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    {shiftsSubView === 'schedule' && (
                      <div className="space-y-6">
                        {renderSharedClinicCommuteModule('work_shifts')}
                        <FloatClinicAccessQuickStripWebCard
                          clinics={data.clinics}
                          shifts={data.shifts}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />
                      </div>
                    )}

                    {shiftsSubView === 'planners' && (
                      <div className="space-y-6">
                        <FarClinicThermosMealPrepWebCard
                          clinics={data.clinics}
                          shifts={data.shifts}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <PatchTestingRoomPrepWebCard
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <ClinicPotluckAndAppreciationWebCard
                          clinics={data.clinics}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <BiopsyFormalinReconciliationWebCard
                          clinics={data.clinics}
                          shifts={data.shifts}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <Ln2CryoAndRoomStockingWebCard
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <FloatClinicAccessQuickStripWebCard
                          clinics={data.clinics}
                          shifts={data.shifts}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <MonthlyClinicRotationPainterWebCard
                          clinics={data.clinics}
                          shifts={data.shifts}
                          settings={data.settings}
                          activeVehicleId={data.settings.activeVehicleId || 'kia-2023'}
                          onBatchCommitMonth={async (yearMonth, painted, vehicleId) => {
                            const existingMonth = data.shifts.filter((s) => s.date.startsWith(yearMonth))
                            for (const old of existingMonth) {
                              if (!painted[old.date]) {
                                await api.deleteShift(old.id)
                              }
                            }
                            const payloads = buildBatchRotationShiftPayloads(
                              yearMonth,
                              painted,
                              data.clinics,
                              vehicleId
                            )
                            const fromHere = parsePipeIds(data.settings.reimbCreatedFromHereIdsPipe)
                            const nextShifts = data.shifts.filter((s) => !s.date.startsWith(yearMonth))
                            let latestVehicles = data.vehicles
                            for (const p of payloads) {
                              const prev = existingMonth.find((s) => s.date === p.date)
                              if (prev) {
                                const { shift, vehicles } = await api.updateShift(prev.id, {
                                  date: p.date,
                                  clinic_id: p.clinic_id,
                                  start_time: prev.start_time || p.start_time,
                                  end_time: prev.end_time || p.end_time,
                                  buffer_minutes: prev.buffer_minutes ?? p.buffer_minutes,
                                  vehicle_id: prev.vehicle_id || p.vehicle_id,
                                  mileage_applied: prev.mileage_applied,
                                  notes: prev.notes || p.notes,
                                })
                                fromHere.add(shift.id)
                                nextShifts.push(shift)
                                latestVehicles = vehicles
                              } else {
                                const { shift, vehicles } = await api.createShift(p)
                                fromHere.add(shift.id)
                                nextShifts.push(shift)
                                latestVehicles = vehicles
                              }
                            }
                            const savedSet = await api.saveSettings({
                              reimbCreatedFromHereIdsPipe: encodePipeIds(fromHere),
                            })
                            nextShifts.sort((a, b) => b.date.localeCompare(a.date))
                            const updated = {
                              ...data,
                              shifts: nextShifts,
                              vehicles: latestVehicles,
                              settings: savedSet.settings,
                            }
                            setData(updated)
                            scheduleAutoDriveBackup(updated)
                            return payloads.length
                          }}
                        />

                        <SplitFloatDayWebCard
                          clinics={data.clinics}
                          settings={data.settings}
                          activeVehicleId={data.settings.activeVehicleId || 'kia-2023'}
                          onCreateSplitShift={async (payload) => {
                            const { shift, vehicles } = await api.createShift(payload)
                            const fromHere = parsePipeIds(data.settings.reimbCreatedFromHereIdsPipe)
                            fromHere.add(shift.id)
                            const savedSet = await api.saveSettings({
                              reimbCreatedFromHereIdsPipe: encodePipeIds(fromHere),
                            })
                            setData((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    shifts: [shift, ...prev.shifts].sort((a, b) =>
                                      b.date.localeCompare(a.date)
                                    ),
                                    vehicles,
                                    settings: savedSet.settings,
                                  }
                                : prev
                            )
                            scheduleAutoDriveBackup()
                          }}
                        />

                        <ThreeInOneOcrScannerWebCard
                          clinics={data.clinics}
                          settings={data.settings}
                          activeVehicleId={data.settings.activeVehicleId || 'kia-2023'}
                          onCreateShift={async (payload) => {
                            const { shift, vehicles } = await api.createShift(payload)
                            const fromHere = parsePipeIds(data.settings.reimbCreatedFromHereIdsPipe)
                            fromHere.add(shift.id)
                            const savedSet = await api.saveSettings({
                              reimbCreatedFromHereIdsPipe: encodePipeIds(fromHere),
                            })
                            setData((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    shifts: [shift, ...prev.shifts].sort((a, b) =>
                                      b.date.localeCompare(a.date)
                                    ),
                                    vehicles,
                                    settings: savedSet.settings,
                                  }
                                : prev
                            )
                            scheduleAutoDriveBackup()
                          }}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <OutTheDoorMorningChecklistWebCard
                          clinics={data.clinics}
                          shifts={data.shifts}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <ScrubsAndSneakerWearTrackerWebCard
                          timeEntries={data.timeEntries || []}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <TopicalSteroidPotencyPocketWebCard />

                        <DermSuturePunchExcisionTrayBuilderWebCard
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <ProviderFloatPreferenceMatrixWebCard
                          clinics={data.clinics}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <ProviderTrayAndRoomingPrefsWebCard
                          clinics={data.clinics}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <ClockOutWrapUpAndTomorrowPrepWebCard
                          clinics={data.clinics}
                          shifts={data.shifts}
                          timeEntries={data.timeEntries || []}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <FloatShiftWorthItWebCard
                          clinics={data.clinics}
                          timeEntries={data.timeEntries || []}
                          settings={data.settings}
                        />

                        <Clinic51CoverageAnalyticsWebCard
                          clinics={data.clinics}
                          shifts={data.shifts}
                          timeEntries={data.timeEntries || []}
                        />

                        <DermClinicalPocketWebCard
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <ClinicArrivalAndScrubsVaultWebCard
                          clinics={data.clinics}
                          shifts={data.shifts}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <ClinicProcedureTallyWebCard
                          clinics={data.clinics}
                          shifts={data.shifts}
                          timeEntries={data.timeEntries || []}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <DermRoomConsumablesAndSpecimenParWebCard
                          clinics={data.clinics}
                          shifts={data.shifts}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <CcmaCredentialAndCeuVaultWebCard
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <NextDayOfficeBedtimePlannerWebCard
                          clinics={data.clinics}
                          shifts={data.shifts}
                          mbSessions={data.mbSessions}
                          councilEvents={data.councilEvents}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <TravelClinicLunchAndBreakSpotWebCard
                          clinics={data.clinics}
                          shifts={data.shifts}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <ShiftSwapAndFloatCoverageWebCard
                          clinics={data.clinics}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <ZeroPhiMohsAndSurgicalStageWebCard
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <DermAutoclaveSporeAndColdChainWebCard
                          clinics={data.clinics}
                          shifts={data.shifts}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <ClinicOpeningAndClosingRoomTurnWebCard
                          clinics={data.clinics}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />
                      </div>
                    )}
                  </div>
                )}

                {workSubTab === 'pay' && (
                  <div className="space-y-6">
                    <div className="inline-flex p-1 rounded-2xl surface-card flex-wrap gap-1">
                      {(
                        [
                          ['reimb', 'Mileage & Paystubs'],
                          ['raises_tax', 'Raises, PTO & Tax'],
                        ] as const
                      ).map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setPaySubView(key)}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                            paySubView === key
                              ? 'bg-forest-800 text-white shadow-xs'
                              : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    {paySubView === 'reimb' ? (
                      <div className="space-y-6">
                        <BiweeklyPayrollMileageSignoffPacketWebCard
                          clinics={data.clinics}
                          shifts={data.shifts}
                          timeEntries={data.timeEntries || []}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        {renderSharedClinicCommuteModule('work_pay')}

                        <AnnualMileagePaystubVarianceWebCard
                          shifts={data.shifts}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <MonthlyMileageAuditSheetWebCard
                          shifts={data.shifts}
                          clinics={data.clinics}
                          settings={data.settings}
                        />

                        <NinetyDayPaycheckAndOtForecasterWebCard
                          shifts={data.shifts}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <MissedPunchAndSplitShiftFixerWebCard
                          clinics={data.clinics}
                          timeEntries={data.timeEntries || []}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <PaycheckStubAndDepositReconcilerWebCard
                          timeEntries={data.timeEntries || []}
                          shifts={data.shifts}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <PaystubReconcilerWebCard
                          timeEntries={data.timeEntries || []}
                          shifts={data.shifts}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <BiweeklyPayAndMileageAuditWebCard
                          timeEntries={data.timeEntries || []}
                          shifts={data.shifts}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <MileageDepositMatcherWebCard
                          shifts={data.shifts}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />
                      </div>
                    ) : (
                      <div className="space-y-6">
                        <HolidayPayAndOtOptimizerWebCard
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <PayRateHistoryRaiseLedgerWebCard
                          timeEntries={data.timeEntries || []}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <YearEndTaxAndW2ReadinessWebCard
                          timeEntries={data.timeEntries || []}
                          shifts={data.shifts}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <CcmaCredentialAndCeuVaultWebCard
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <PaidLeaveAndPtoWebCard
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <BiweeklyPaydayAndRenewalRadarWebCard
                          vehicles={data.vehicles}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <FloatShiftWorthItWebCard
                          clinics={data.clinics}
                          timeEntries={data.timeEntries || []}
                          settings={data.settings}
                        />

                        <NetPayForecasterAndExpensePacketWebCard
                          timeEntries={data.timeEntries || []}
                          shifts={data.shifts}
                          clinics={data.clinics}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <YearEndTaxPayrollScoutingCloseoutWebCard
                          shifts={data.shifts}
                          timeEntries={data.timeEntries || []}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <AnnualCommandDossierWebCard data={data} />
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ============================================================== */}
            {/* 3. DEDICATED DRIVING SECTION (AUTO-PROMOTED ON NON-WORK DAYS!) */}
            {/* ============================================================== */}
            {activeProfile.id !== 'donna' && isDrivingActive && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex p-1 rounded-2xl surface-card flex-wrap gap-1">
                    {(
                      [
                        ['garage', 'Garage & Odo'],
                        ['gps', 'GPS & Routes'],
                        ['costs', 'Cost & Tolls'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setDrivingSubView(key)}
                        className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                          drivingSubView === key
                            ? 'bg-forest-800 text-white shadow-xs'
                            : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {activeProfile.isVaultOwner && (
                    <button
                      type="button"
                      onClick={() => {
                        setWorkSubTab('shifts')
                        setActiveTab('work')
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl surface-card text-xs font-bold text-forest-800 dark:text-gold-300 hover:bg-[var(--surface-muted)]"
                    >
                      <Briefcase className="w-3.5 h-3.5" />
                      Work &amp; Shifts →
                    </button>
                  )}
                </div>

                {drivingSubView === 'garage' && (
                  <div className="space-y-6">
                    {renderSharedClinicCommuteModule('driving')}

                    <DualKiaTrunkGroceryLoadoutWebCard
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <SundayBackseatCleanoutAndGearResetWebCard
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <PaWinterSaltUndercarriageWebCard
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <DualKiaWiperCabinBulbCountdownWebCard
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <TirePsiColdSnapDropCalculatorWebCard
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <PaInspectionAndMilestonePaceWebCard
                      vehicles={data.vehicles}
                      shifts={data.shifts}
                      activeVehicleId={data.settings.activeVehicleId || 'kia-2023'}
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                      onUpdateVehicle={async (id, patch) => {
                        const updated = await api.updateVehicle(id, patch)
                        setData((prev) =>
                          prev
                            ? { ...prev, vehicles: prev.vehicles.map((v) => (v.id === id ? updated : v)) }
                            : prev
                        )
                        scheduleAutoDriveBackup()
                      }}
                    />

                    <DualKiaSeasonalLifecycleWebCard
                      vehicles={data.vehicles}
                      activeVehicleId={data.settings.activeVehicleId || 'kia-2023'}
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <DualKiaPartsAndTorqueGloveboxWebCard
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <KiaFactoryMilestonePredictorWebCard
                      vehicles={data.vehicles}
                      activeVehicleId={data.settings.activeVehicleId || 'kia-2023'}
                    />

                    <DualKiaGloveboxAndFuelMpgWebCard
                      vehicles={data.vehicles}
                      activeVehicleId={data.settings.activeVehicleId || 'kia-2023'}
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <DualKiaRoadsideAndTireKitWebCard
                      activeVehicleId={data.settings.activeVehicleId || 'kia-2023'}
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />
                  </div>
                )}

                {drivingSubView === 'gps' && (
                  <div className="space-y-6">
                    <KiaDashCockpitAndParkedPinWebCard
                      clinics={data.clinics}
                      shifts={data.shifts}
                      familyItems={data.familyItems}
                      settings={data.settings}
                      activeVehicleId={data.settings.activeVehicleId || 'kia-2023'}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <WebGpsRouteAndMileageCard
                      clinics={data.clinics}
                      vehicles={data.vehicles}
                      activeVehicleId={data.settings.activeVehicleId || 'kia-2023'}
                      settings={data.settings}
                      autoGpsCommand={autoGpsCommand}
                      onConsumeAutoGpsCommand={() => setAutoGpsCommand(null)}
                      hasActiveClockPunch={(data.timeEntries || []).some((e) => isTimeEntryActive(e))}
                      onQuickClockInAtClinic={async (clinicId, gpsMiles) => {
                        const now = new Date()
                        const hh = String(now.getHours()).padStart(2, '0')
                        const mm = String(now.getMinutes()).padStart(2, '0')
                        const created = await api.createTimeEntry({
                          date: now.toISOString().slice(0, 10),
                          clinic_id: clinicId,
                          clock_in_time: `${hh}:${mm}`,
                          clock_out_time: '',
                          clock_in_epoch_ms: now.getTime(),
                          clock_out_epoch_ms: 0,
                          break_minutes: 0,
                          break_start_epoch_ms: 0,
                          notes: `Auto-linked GPS arrival (${gpsMiles.toFixed(2)} mi)`,
                        })
                        setData((prev) =>
                          prev
                            ? { ...prev, timeEntries: [created, ...(prev.timeEntries || [])] }
                            : prev
                        )
                        scheduleAutoDriveBackup()
                      }}
                      onSaveSettings={saveSettingsAndBackup}
                      onAdjustVehicleOdometer={async (vehicleId, deltaMiles) => {
                        const veh = data.vehicles.find((v) => v.id === vehicleId)
                        if (!veh) return
                        const nextOdo = Math.max(0, veh.odometer + deltaMiles)
                        const savedVeh = await api.updateVehicle(vehicleId, { odometer: nextOdo })
                        setData((prev) =>
                          prev
                            ? {
                                ...prev,
                                vehicles: prev.vehicles.map((v) => (v.id === vehicleId ? savedVeh : v)),
                              }
                            : prev
                        )
                        scheduleAutoDriveBackup()
                      }}
                    />

                    <PaWeatherLearnedLeaveByAndNavWebCard
                      clinics={data.clinics}
                      shifts={data.shifts}
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <CorridorOnTheWayHomeErrandRadarWebCard
                      clinics={data.clinics}
                      shifts={data.shifts}
                      timeEntries={data.timeEntries || []}
                      familyItems={data.familyItems}
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <OffDayKiaDestinationsWebCard
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <BerksCorridorFuelAndPitStopWebCard
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <WinterCorridorAdvisoryAndBufferWebCard
                      clinics={data.clinics}
                      shifts={data.shifts}
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <FastCurbsidePickupTimerAndAnchorWebCard
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />
                  </div>
                )}

                {drivingSubView === 'costs' && (
                  <div className="space-y-6">
                    <AndroidAutoWaves11To14MirrorWebCard settings={data.settings} />

                    <MonthlyFuelVsReimbursementChartWebCard
                      shifts={data.shifts}
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <AndroidAutoMirrorV2WebCard
                      clinics={data.clinics}
                      shifts={data.shifts}
                      timeEntries={data.timeEntries || []}
                      vehicles={data.vehicles}
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <AndroidAutoWaves6To9MirrorWebCard
                      clinics={data.clinics}
                      shifts={data.shifts}
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <CorridorGasSpreadTopTierWebCard
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <AndroidAutoMirrorV1WebCard
                      clinics={data.clinics}
                      shifts={data.shifts}
                      timeEntries={data.timeEntries || []}
                      vehicles={data.vehicles}
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <AndroidAutoParkedArrivalHandoffWebCard
                      clinics={data.clinics}
                      shifts={data.shifts}
                      timeEntries={data.timeEntries || []}
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <AndroidAutoHeadUnitMirrorWebCard
                      clinics={data.clinics}
                      shifts={data.shifts}
                      timeEntries={data.timeEntries || []}
                      vehicles={data.vehicles}
                      councilEvents={data.councilEvents}
                      settings={data.settings}
                    />

                    <AndroidAutoClinic51AndHopMirrorWebCard
                      clinics={data.clinics}
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <AndroidAutoPhase3AudioAndVoiceInboxWebCard
                      clinics={data.clinics}
                      shifts={data.shifts}
                      vehicles={data.vehicles}
                      councilEvents={data.councilEvents}
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                      onPromoteToFamilyHub={async (lane, title, notes) => {
                        const created = await api.createFamilyItem({
                          lane,
                          item_type: 'task',
                          title,
                          subtag: 'Car Voice Inbox',
                          due_date: todayIso(),
                          notes,
                        })
                        setData((prev) =>
                          prev ? { ...prev, familyItems: [created, ...prev.familyItems] } : prev
                        )
                        scheduleAutoDriveBackup()
                      }}
                    />

                    <TurnpikeVsTollFreeComparatorWebCard
                      clinics={data.clinics}
                      settings={data.settings}
                    />

                    <WeekdayCorridorBufferTunerWebCard
                      clinics={data.clinics}
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <DualKiaFuelFillUpAndMpgLogWebCard
                      activeVehicleId={data.settings.activeVehicleId || 'kia-2023'}
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <DualKiaTireBatteryAndSeasonalHealthWebCard
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <PaTurnpikeFuelProfitAndCorridorWebCard
                      shifts={data.shifts}
                      settings={data.settings}
                      activeVehicleId={data.settings.activeVehicleId || 'kia-2023'}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <DualKiaTrueCostAnalyzerWebCard
                      vehicles={data.vehicles}
                      shifts={data.shifts}
                      activeVehicleId={data.settings.activeVehicleId || 'kia-2023'}
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />
                  </div>
                )}
              </div>
            )}

            {/* ============================================================== */}
            {/* 4. DEDICATED SCOUTING SECTION (CHAD + AUBREE & CHASE)          */}
            {/* ============================================================== */}
            {activeProfile.id !== 'donna' && isScoutingActive && (
              <div className="space-y-7">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex p-1 rounded-2xl surface-card flex-wrap gap-1">
                    {(activeProfile.id === 'you'
                      ? ([
                          ['badges', '18 Merit Badges'],
                          ['kids', "Kids' Scouting (Aubree & Chase)"],
                          ['frontier', 'Frontier & Council'],
                        ] as const)
                      : ([
                          ['kids', "Kids' Scouting (Aubree & Chase)"],
                          ['badges', '18 Merit Badges'],
                          ['frontier', 'Frontier & Council'],
                        ] as const)
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setScoutingSubTab(key)}
                        className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                          scoutingSubTab === key
                            ? 'bg-forest-800 text-white shadow-xs'
                            : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {scoutingSubTab === 'badges' && (
                  <div className="space-y-6">
                    <div className="inline-flex p-1 rounded-2xl surface-card flex-wrap gap-1">
                      {(
                        [
                          ['badges', 'Badges & Booking'],
                          ['workshops', 'Workshops & Guides'],
                          ['bluecards', 'Blue Cards & YPT'],
                        ] as const
                      ).map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setBadgesSubView(key)}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                            badgesSubView === key
                              ? 'bg-forest-800 text-white shadow-xs'
                              : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    {badgesSubView === 'badges' && renderSharedWeeklyRhythmModule('scouting_badges')}

                    {badgesSubView === 'workshops' && (
                      <div className="space-y-6">
                        <MultiScoutWorkshopModeWebCard
                          meritBadges={data.meritBadges}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                          onPushToTrackedScout={async (payload) => {
                            const created = await api.createScoutProgress(payload)
                            setData((prev) =>
                              prev
                                ? { ...prev, scoutProgress: [created, ...prev.scoutProgress] }
                                : prev
                            )
                            scheduleAutoDriveBackup()
                          }}
                        />

                        <BadgeCounselorTeachingNotesWebCard
                          meritBadges={data.meritBadges}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <BadgeCounselorGrabAndGoKitWebCard
                          meritBadges={data.meritBadges}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <AdultScouterTrainingAndKnotVaultWebCard
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <MeritBadgeSessionRunnerWebCard
                          meritBadges={data.meritBadges}
                          scoutProgress={data.scoutProgress}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                          onCreateOrUpdateScoutProgress={async (payload) => {
                            if (payload.existingId) {
                              const saved = await api.updateScoutProgress(payload.existingId, {
                                status: payload.status,
                                prereqs_done: payload.prereqs_done,
                                notes: payload.notes,
                                troop: payload.troop,
                              })
                              setData((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      scoutProgress: prev.scoutProgress.map((s) =>
                                        s.id === saved.id ? saved : s
                                      ),
                                    }
                                  : prev
                              )
                            } else {
                              const created = await api.createScoutProgress({
                                badge_id: payload.badge_id,
                                scout_name: payload.scout_name,
                                troop: payload.troop,
                                status: payload.status,
                                prereqs_done: payload.prereqs_done,
                                notes: payload.notes,
                              })
                              setData((prev) =>
                                prev
                                  ? { ...prev, scoutProgress: [created, ...prev.scoutProgress] }
                                  : prev
                              )
                            }
                            scheduleAutoDriveBackup()
                          }}
                        />

                        <TabletopCounselingVisualAidsWebCard />

                        <ClinicTrailStepAndFitnessWebCard
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />
                      </div>
                    )}

                    {badgesSubView === 'bluecards' && (
                      <div className="space-y-6">
                        <BlueCardPipelineAgingAlertWebCard
                          meritBadges={data.meritBadges}
                          scoutProgress={data.scoutProgress}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <PartialBlueCardFollowUpWebCard
                          meritBadges={data.meritBadges}
                          scoutProgress={data.scoutProgress}
                          mbSessions={data.mbSessions}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                          onTouchScoutToday={async (scout) => {
                            const updated = await api.updateScoutProgress(scout.id, { notes: scout.notes })
                            setData((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    scoutProgress: prev.scoutProgress.map((p) =>
                                      p.id === scout.id ? updated : p
                                    ),
                                  }
                                : prev
                            )
                            scheduleAutoDriveBackup()
                          }}
                        />

                        <EagleProjectWorkbookAndThreePartBlueCardWebCard
                          meritBadges={data.meritBadges}
                          scoutProgress={data.scoutProgress}
                          settings={data.settings}
                          showBlueCardStudio={true}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <PostSessionBlueCardSenderWebCard
                          meritBadges={data.meritBadges}
                          mbSessions={data.mbSessions}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <BlueCardBatchSignOffAndYptDraftWebCard
                          meritBadges={data.meritBadges}
                          scoutProgress={data.scoutProgress}
                        />

                        <YptSafePrerequisiteMessageWebCard meritBadges={data.meritBadges} />
                      </div>
                    )}
                  </div>
                )}

                {scoutingSubTab === 'kids' && (
                  <KidsScoutingWebPanel
                    data={data}
                    activeProfile={activeProfile}
                    onSaveSettings={saveSettingsAndBackup}
                  />
                )}

                {scoutingSubTab === 'frontier' && (
                  <div className="space-y-6">
                    <div className="inline-flex p-1 rounded-2xl surface-card flex-wrap gap-1">
                      {(
                        [
                          ['units', 'Events & Units'],
                          ['tax_meds', 'Tax, Meds & Pass'],
                        ] as const
                      ).map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setFrontierSubView(key)}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                            frontierSubView === key
                              ? 'bg-forest-800 text-white shadow-xs'
                              : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    {frontierSubView === 'units' ? (
                      <div className="space-y-6">
                        {renderSharedWeeklyRhythmModule('scouting_frontier')}

                        <CommissionerVoiceToBulletFormatterWebCard
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <KittatinnyLodge5PatchTradingWebCard
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <FrontierSixtyDayCharterRadarWebCard
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <FrontierKey3AndCharterRenewalWebCard
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <FrontierUnitVisitAndRoundtableWebCard
                          commissionerLogs={data.commissionerLogs || []}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                          onLogUnitVisitToday={async (unitName) => {
                            const saved = await api.saveCommissionerLog({
                              unit_name: unitName,
                              contact_date: todayIso(),
                              touchpoint_type: 'Unit Visit',
                              health_status: 'Strong',
                              notes: 'Logged 1-tap unit visit from Frontier Rotation Planner',
                            })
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
                                commissionerLogs: (prev.commissionerLogs || []).filter(
                                  (l) => l.id !== id
                                ),
                              }
                              scheduleAutoDriveBackup(updated)
                              return updated
                            })
                          }}
                        />

                        <FrontierUnitHealthWebCard
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <CampoutDutyAndGrubPlannerWebCard
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <AdultScouterTrainingAndKnotVaultWebCard
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <KittatinnyOaAndServiceHoursWebCard
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <HmsrSummerCampWeekPlannerWebCard
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <FrontierRoundtableProgramAndAgendaWebCard
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <FrontierCommissionerAnnualCharterRollupWebCard
                          settings={data.settings}
                          commissionerLogs={data.commissionerLogs || []}
                          councilEvents={data.councilEvents}
                          onSaveSettings={saveSettingsAndBackup}
                        />
                      </div>
                    ) : (
                      <div className="space-y-6">
                        <div className="flex items-center justify-between gap-3 flex-wrap rounded-2xl surface-card border border-[var(--border-subtle)] px-4 py-3">
                          <div>
                            <div className="text-xs font-extrabold">Roundtable &amp; Camporee Pass</div>
                            <div className="text-[11px] text-[var(--ink-secondary)]">
                              Instant scannable QR card with your 18 Merit Badges &amp; Mon / Tue / Sat availability
                            </div>
                          </div>
                          <FrontierScouterQrPassWebButton
                            meritBadges={data.meritBadges}
                            email={data.settings.defaultGoogleAccountEmail || 'Geisty3@gmail.com'}
                          />
                        </div>

                        <ScoutMedComplianceAndCampoutWebCard
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <ScoutingVolunteerTaxMileageWebCard
                          settings={data.settings}
                          vehicles={data.vehicles}
                          activeVehicleId={data.settings.activeVehicleId || 'kia-2023'}
                          onSaveSettings={saveSettingsAndBackup}
                          onAdjustVehicleOdometer={async (vehicleId, deltaMiles) => {
                            const veh = data.vehicles.find((v) => v.id === vehicleId)
                            if (!veh) return
                            const nextOdo = Math.max(0, veh.odometer + deltaMiles)
                            const savedVeh = await api.updateVehicle(vehicleId, { odometer: nextOdo })
                            setData((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    vehicles: prev.vehicles.map((v) =>
                                      v.id === vehicleId ? savedVeh : v
                                    ),
                                  }
                                : prev
                            )
                            scheduleAutoDriveBackup()
                          }}
                        />

                        <ScoutingVolunteerReceiptVaultWebCard
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />

                        <YearEndTaxAndW2ReadinessWebCard
                          timeEntries={data.timeEntries || []}
                          shifts={data.shifts}
                          settings={data.settings}
                          onSaveSettings={saveSettingsAndBackup}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ============================================================== */}
            {/* 5. PURE FAMILY & HOME SECTION                                  */}
            {/* ============================================================== */}
            {activeProfile.id !== 'donna' && activeTab === 'family' && (
              <FamilyHubModule
                items={data.familyItems}
                settings={data.settings}
                bootstrapData={data}
                activeProfile={activeProfile}
                onOpenGarage={async () => {
                  const res = await api.saveSettings({ activeVehicleId: 'kia-2016' })
                  setData((prev) => (prev ? { ...prev, settings: res.settings } : prev))
                  setActiveTab('driving')
                }}
                onOpenScouting={() => {
                  setScoutingSubTab('kids')
                  setActiveTab('scouting')
                }}
                hasDriveAccount={googleAccounts.some((a) => a.syncDrive && isAccountTokenActive(a))}
                syncingCloudRoom={syncingCloudRoom}
                onSyncCloudRoomNow={() => syncCoCaptainCloudRoom()}
                onApplyCoCaptainSync={async (rawPayload) => {
                  const pkt = decodeCoCaptainSyncPayload(rawPayload)
                  if (!pkt) {
                    return 'Could not parse Co-Captain Sync link or .geistsync file.'
                  }
                  const { patch, summary } = buildUniversalMergePatchFromCoCaptainPacket(data, pkt)
                  const merged = await api.importUniversalSync(patch)
                  const savedSet = patch.settings ? await api.saveSettings(patch.settings) : null
                  const nextState = {
                    ...merged,
                    settings: savedSet ? savedSet.settings : merged.settings,
                  }
                  setData(nextState)
                  scheduleAutoDriveBackup(nextState)
                  return `✓ ${summary}`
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
                  const snapshot = data.familyItems.find((f) => f.id === id)
                  await api.deleteFamilyItem(id)
                  setData((prev) =>
                    prev ? { ...prev, familyItems: prev.familyItems.filter((f) => f.id !== id) } : prev
                  )
                  scheduleAutoDriveBackup()
                  if (snapshot) {
                    queueUndo(`Removed '${snapshot.title}'`, async () => {
                      const restored = await api.createFamilyItem({
                        lane: snapshot.lane,
                        item_type: snapshot.item_type,
                        title: snapshot.title,
                        subtag: snapshot.subtag,
                        due_date: snapshot.due_date,
                        notes: snapshot.notes,
                      })
                      setData((prev) =>
                        prev ? { ...prev, familyItems: [restored, ...prev.familyItems] } : prev
                      )
                    })
                  }
                  if (await deleteCalendarEventBySyncKey(googleAccounts, `family:${id}`)) {
                    await refreshAllGoogleServices()
                  }
                }}
                onSaveSettings={saveSettingsAndBackup}
              />
            )}

            {/* ============================================================== */}
            {/* 5B. DEDICATED PLAYSTATION HUB SECTION (16 PS5 GAMES + CFB/MADDEN) */}
            {/* ============================================================== */}
            {activeProfile.isVaultOwner && activeTab === 'playstation' && (
              <PlayStationHubWebSection
                games={data.downtimeGames}
                shifts={data.shifts}
                clinics={data.clinics}
                settings={data.settings}
                onSaveSettings={saveSettingsAndBackup}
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
                  scheduleAutoDriveBackup()
                }}
              />
            )}

            {/* ============================================================== */}
            {/* 6. JOURNAL & PHILLY SPORTS SECTION                             */}
            {/* ============================================================== */}
            {activeProfile.id !== 'donna' && (activeTab === 'journal' || activeTab === 'downtime') && (
              <div className="space-y-6">
                <div className="inline-flex p-1 rounded-2xl surface-card flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setJournalSubTab('journal')
                      setActiveTab('journal')
                    }}
                    className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                      activeTab === 'journal' && journalSubTab === 'journal'
                        ? 'bg-forest-800 text-white shadow-xs'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    Anchor &amp; DreamBeans
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setJournalSubTab('locker')
                      setActiveTab('journal')
                    }}
                    className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                      activeTab === 'downtime' || journalSubTab === 'locker'
                        ? 'bg-forest-800 text-white shadow-xs'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    Philly Sports
                  </button>
                </div>

                {activeTab === 'downtime' || journalSubTab === 'locker' ? (
                  <div className="space-y-6">
                    <DowntimeLockerModule
                      teams={data.phillyTeams}
                      phillySyncStatus={phillySyncStatus}
                      phillySyncing={phillySyncing}
                      onRefreshPhillyLive={() => syncPhillyLive(undefined, false)}
                      onOpenPlayStationHub={() => navigateToTab('playstation')}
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

                    <DowntimeTrophyAndWatchlistWebCard
                      clinics={data.clinics}
                      shifts={data.shifts}
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <LatePhillyGameSleepGuardWebCard
                      phillyTeams={data.phillyTeams}
                      shifts={data.shifts}
                      clinics={data.clinics}
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />
                  </div>
                ) : data.settings.vaultPin && !vaultUnlocked ? (
                  <PrivateVaultPinGateCard
                    savedPin={data.settings.vaultPin}
                    onUnlocked={() => setVaultUnlocked(true)}
                  />
                ) : (
                  <div className="space-y-6">
                    <AnchorJournalModule
                      entries={data.journalEntries}
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                      onCreateFamilyItem={async (payload) => {
                        const created = await api.createFamilyItem(payload)
                        setData((prev) =>
                          prev ? { ...prev, familyItems: [created, ...prev.familyItems] } : prev
                        )
                        scheduleAutoDriveBackup()
                      }}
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
                        const snapshot = data.journalEntries.find((e) => e.id === id)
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
                        if (snapshot) {
                          queueUndo(`Removed ${snapshot.mode} reflection (${snapshot.entry_date})`, async () => {
                            const restored = await api.saveJournalEntry({
                              entry_date: snapshot.entry_date,
                              mode: snapshot.mode,
                              prompt_1: snapshot.prompt_1,
                              prompt_2: snapshot.prompt_2,
                              prompt_3: snapshot.prompt_3,
                              prompt_4: snapshot.prompt_4,
                              prompt_5: snapshot.prompt_5,
                            })
                            setData((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    journalEntries: [restored, ...prev.journalEntries].sort((a, b) =>
                                      b.entry_date.localeCompare(a.entry_date)
                                    ),
                                  }
                                : prev
                            )
                          })
                        }
                      }}
                    />

                    <NextDayOfficeBedtimePlannerWebCard
                      clinics={data.clinics}
                      shifts={data.shifts}
                      mbSessions={data.mbSessions}
                      councilEvents={data.councilEvents}
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <WeeklyWinsAndGratitudeTimeCapsuleWebCard
                      entries={data.journalEntries}
                      settings={data.settings}
                      onSaveSettings={saveSettingsAndBackup}
                    />

                    <MasterCommandSearchAndVaultCapsuleWebCard data={data} />
                  </div>
                )}
              </div>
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
                onOpenFullTab={() => navigateToTab('downtime')}
                onOpenPlayStationTab={() => navigateToTab('playstation')}
                onCollapse={() => setShowSidebarWidget(false)}
              />
            </div>
          )}
        </div>
      </div>

      {/* Grounded Footer (padded above floating iPhone 15 Plus thumb bar on mobile) */}
      <footer className="border-t border-[var(--border-subtle)] pt-4 pb-24 md:pb-4 px-5 sm:px-8 text-xs text-[var(--ink-secondary)]">
        <div className="max-w-[1380px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>Geist Command Center · Birdsboro, PA · Offline-First Personal &amp; Family Suite</span>
          <span>Scouting America · Hawk Mountain Council · Frontier District</span>
        </div>
      </footer>

      {visibleNavTabs.length > 1 && (
        <Iphone15PlusBottomThumbBar
          tabs={visibleNavTabs}
          activeTab={activeTab}
          onSelectTab={navigateToTab}
        />
      )}

      {undoState && (
        <FloatingUndoToast
          message={undoState.message}
          onUndo={() => {
            const fn = undoState.restore
            setUndoState(null)
            void fn()
          }}
          onDismiss={() => setUndoState(null)}
        />
      )}

      {showWave2Modal && (
        <Wave2ProModal
          data={data}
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
          }}
          onCreateFamilyItem={async (payload) => {
            const created = await api.createFamilyItem(payload)
            setData((prev) =>
              prev ? { ...prev, familyItems: [created, ...prev.familyItems] } : prev
            )
            scheduleAutoDriveBackup()
          }}
          onClose={() => setShowWave2Modal(false)}
        />
      )}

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
          onNavigateTab={(tab) => {
            if (tab === 'work') {
              setWorkSubTab('shifts')
            }
            navigateToTab(tab)
          }}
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
