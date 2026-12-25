import { useMemo, useState } from 'react'
import {
  CalendarPlus,
  CheckCircle2,
  Circle,
  Heart,
  PhoneCall,
  Plus,
  Trash2,
  Calendar,
  ClipboardList,
  Shield,
  Users,
  Sparkles,
} from 'lucide-react'
import type { BootstrapData, FamilyItem, FamilyLane } from '../types'
import { formatDisplayDate, todayIso } from '../utils/date'
import { BicyflAndDiamondSidelineCard, CollapsibleSection } from './FieldPowerPackWidgets'
import {
  AlyssaCoCaptainBanner,
  HouseholdFridgeBinderSection,
  YouthAdvancementCard,
} from './FamilyPortabilityWidgets'
import {
  CorridorAndDannyWebDeck,
  CourtOfHonorPhotographicWebWall,
  FrostedPill,
  PhotographicWebHero,
} from './Wave4PhotographicSuite'
import {
  AubreeEagleBinderWebCard,
  OutdoorActivityWebCard,
} from './Wave6ScoutingProSuite'
import {
  ChaseScoutingRankWebCard,
  SidelineSeasonGameVaultWebCard,
} from './Wave10ProSuite'
import { ScoutbookPlusYouthWebCard } from './ScoutbookPlusYouthSuite'
import { CubScoutAdventuresAndEagle512728WebCard } from './Version4FlagshipSuite'
import { AlyssaIphone15PlusCoCaptainCard } from './AlyssaIphone15PlusAndWebGpsSuite'
import {
  CoCaptainTwoWaySyncAndShortcutsWebCard,
  CorridorOnTheWayHomeErrandRadarWebCard,
  DailyGamePlanSmsAndStandByWebCard,
} from './Version42CoCaptainSuite'
import {
  EagleProjectWorkbookAndThreePartBlueCardWebCard,
  SeasonScheduleImporterAndCarpoolSolverWebCard,
  ZeroTapCoCaptainCloudRoomWebCard,
} from './Version50FlagshipSuite'
import {
  EveningClinicToSidelineHandoffWebCard,
  ScoutMedComplianceAndCampoutWebCard,
} from './Wave7FlagshipSuite'
import {
  type FamilyProfileSpec,
  AUBREE_STAR_TO_EAGLE_MILESTONES,
  CHASE_TRAIL_TO_FIRST_CLASS_MILESTONES,
  FAMILY_PROFILES,
  toggleDoneMilestoneId,
} from '../utils/familyPortability'

interface FamilyHubModuleProps {
  items: FamilyItem[]
  settings: Record<string, string>
  bootstrapData?: BootstrapData
  activeProfile?: FamilyProfileSpec
  onOpenGarage?: () => void
  onApplyCoCaptainSync?: (rawPayload: string) => Promise<string>
  hasDriveAccount?: boolean
  syncingCloudRoom?: boolean
  onSyncCloudRoomNow?: () => Promise<void>
  syncedGeistKeys?: Set<string>
  onSyncItemToGoogle?: (item: FamilyItem) => void
  onCreateItem: (payload: {
    lane: FamilyLane
    item_type: FamilyItem['item_type']
    title: string
    subtag: string
    due_date: string
    notes: string
  }) => Promise<void>
  onToggleItem: (item: FamilyItem) => Promise<void>
  onDeleteItem: (id: string) => Promise<void>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}

interface LaneMeta {
  id: FamilyLane
  title: string
  subtitle: string
  badgeBg: string
  headerAccent: string
  defaultSubtags: string[]
}

const LANES: LaneMeta[] = [
  {
    id: 'alyssa',
    title: 'Alyssa & Shared Family',
    subtitle: 'Shared plans, date nights & home rhythm',
    badgeBg: 'bg-forest-100 text-forest-800 dark:bg-forest-800/60 dark:text-forest-100',
    headerAccent: 'border-t-4 border-t-forest-700',
    defaultSubtags: ['Shared Plan', 'Household', 'Date Night', 'Calendar'],
  },
  {
    id: 'aubree',
    title: 'Aubree',
    subtitle: 'Star Scout advancement, softball & marching band',
    badgeBg: 'bg-gold-100 text-gold-700 dark:bg-gold-700/30 dark:text-gold-300',
    headerAccent: 'border-t-4 border-t-gold-500',
    defaultSubtags: ['Star Scout', 'Softball', 'Marching Band'],
  },
  {
    id: 'chase',
    title: 'Chase',
    subtitle: 'Scout rank advancement, baseball & football',
    badgeBg: 'bg-teal-100 text-teal-800 dark:bg-teal-900/50 dark:text-teal-200',
    headerAccent: 'border-t-4 border-t-teal-600',
    defaultSubtags: ['Scout Rank', 'Baseball', 'Football'],
  },
  {
    id: 'donna',
    title: 'Mom (Donna)',
    subtitle: 'Household support tasks & errands',
    badgeBg: 'bg-orange-100 text-orange-800 dark:bg-orange-900/45 dark:text-orange-200',
    headerAccent: 'border-t-4 border-t-orange-600',
    defaultSubtags: ['Errands', 'Household Support', 'Check-In'],
  },
  {
    id: 'danny',
    title: 'Danny (South Carolina)',
    subtitle: 'Brother catch-up reminders & call notes',
    badgeBg: 'bg-sky-100 text-sky-800 dark:bg-sky-900/45 dark:text-sky-200',
    headerAccent: 'border-t-4 border-t-sky-600',
    defaultSubtags: ['Catch-Up', 'Call', 'Visit'],
  },
  {
    id: 'football',
    title: 'Youth Football & BICYFL',
    subtitle: 'Coaching notes & BICYFL scorekeeping schedule',
    badgeBg: 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-200',
    headerAccent: 'border-t-4 border-t-slate-600',
    defaultSubtags: ['BICYFL Scorekeeping', 'Youth Football', 'Practice Plan'],
  },
]

export function FamilyHubModule({
  items,
  settings,
  bootstrapData,
  activeProfile = FAMILY_PROFILES[0],
  onOpenGarage,
  onApplyCoCaptainSync,
  hasDriveAccount = false,
  syncingCloudRoom = false,
  onSyncCloudRoomNow,
  syncedGeistKeys,
  onSyncItemToGoogle,
  onCreateItem,
  onToggleItem,
  onDeleteItem,
  onSaveSettings,
}: FamilyHubModuleProps) {
  const [activeLaneFilter, setActiveLaneFilter] = useState<'all' | FamilyLane>(() =>
    activeProfile.id === 'aubree'
      ? 'aubree'
      : activeProfile.id === 'chase'
        ? 'chase'
        : 'all'
  )
  const [newLane, setNewLane] = useState<FamilyLane>('alyssa')
  const [newType, setNewType] = useState<FamilyItem['item_type']>('task')
  const [newTitle, setNewTitle] = useState('')
  const [newSubtag, setNewSubtag] = useState('Shared Plan')
  const [newDate, setNewDate] = useState('')
  const [newNotes, setNewNotes] = useState('')

  const dannyLastContact = settings.dannyLastContact || ''
  const dannyCadence = Number(settings.dannyCadenceDays || 7)
  const [dannyNoteDraft, setDannyNoteDraft] = useState(settings.dannyNotes || '')

  const visibleLanes = useMemo(
    () => (activeLaneFilter === 'all' ? LANES : LANES.filter((l) => l.id === activeLaneFilter)),
    [activeLaneFilter]
  )

  const handleLaneChangeForForm = (lane: FamilyLane) => {
    setNewLane(lane)
    const meta = LANES.find((l) => l.id === lane)
    if (meta) setNewSubtag(meta.defaultSubtags[0])
  }

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim()) return
    await onCreateItem({
      lane: newLane,
      item_type: newType,
      title: newTitle.trim(),
      subtag: newSubtag,
      due_date: newDate,
      notes: newNotes.trim(),
    })
    setNewTitle('')
    setNewNotes('')
    setNewDate('')
  }

  const handleLogDannyCatchup = async () => {
    await onSaveSettings({
      dannyLastContact: todayIso(),
      dannyNotes: dannyNoteDraft,
    })
  }

  const [showAddForm, setShowAddForm] = useState(false)

  const selectedLaneMeta = LANES.find((l) => l.id === newLane) || LANES[0]

  return (
    <div className="space-y-8">
      {/* Photographic Twilight Stadium Hero */}
      <PhotographicWebHero photoSrc="./media/photo_family_stadium.jpg" minHeightClass="min-h-[195px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <FrostedPill>
            {activeProfile.id === 'you'
              ? 'HOME BASE · SCOUTING · SIDELINES'
              : activeProfile.badgeTitle.toUpperCase()}
          </FrostedPill>
          <FrostedPill gold={false}>
            {items.filter((i) => !i.completed).length} Open
          </FrostedPill>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-2xl sm:text-4xl font-extrabold">Family Hub</h1>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-gold-500 hover:bg-gold-400 text-forest-950 text-xs font-extrabold shadow"
          >
            <Plus className="w-4 h-4" />
            Add Item
          </button>
        </div>
      </PhotographicWebHero>

      {/* v4.1.0: Alyssa's iPhone 15 Plus Co-Captain Hub + 1-Tap Share Link & Apple Calendar (.ics) */}
      <AlyssaIphone15PlusCoCaptainCard
        activeProfileId={activeProfile.id}
        familyItems={items}
        settings={settings}
        onActivateAlyssaMode={async () => {
          await onSaveSettings({
            activeFamilyProfile: 'alyssa',
            activeVehicleId: 'kia-2016',
          })
        }}
      />

      {/* v5.0.0: Zero-Tap Automatic Cloud Room Sync (Pixel <--> Alyssa iPhone 15 Plus) */}
      {onSyncCloudRoomNow && (activeProfile.id === 'you' || activeProfile.id === 'alyssa') && (
        <ZeroTapCoCaptainCloudRoomWebCard
          settings={settings}
          hasDriveAccount={hasDriveAccount}
          syncingCloudRoom={syncingCloudRoom}
          onSaveSettings={onSaveSettings}
          onSyncCloudRoomNow={onSyncCloudRoomNow}
        />
      )}

      {/* v5.0.0: Family Season Schedule Importer & "Who's Driving Which Kid?" Conflict Solver */}
      {bootstrapData && (activeProfile.id === 'you' || activeProfile.id === 'alyssa') && (
        <SeasonScheduleImporterAndCarpoolSolverWebCard
          items={items}
          shifts={bootstrapData.shifts}
          clinics={bootstrapData.clinics}
          settings={settings}
          onCreateItem={onCreateItem}
          onSaveSettings={onSaveSettings}
        />
      )}

      {/* v4.2.0: Pixel <-> Alyssa iPhone 15 Plus 2-Way Co-Captain Sync + Apple Shortcuts Kia Bridge */}
      {bootstrapData && onApplyCoCaptainSync && (activeProfile.id === 'you' || activeProfile.id === 'alyssa') && (
        <CoCaptainTwoWaySyncAndShortcutsWebCard
          data={bootstrapData}
          activeProfileId={activeProfile.id}
          onApplyCoCaptainSync={onApplyCoCaptainSync}
        />
      )}

      {/* v4.2.0: 1-Tap Text Today's Game Plan + iPhone MagSafe StandBy Nightstand Mode */}
      {bootstrapData && (activeProfile.id === 'you' || activeProfile.id === 'alyssa') && (
        <DailyGamePlanSmsAndStandByWebCard data={bootstrapData} />
      )}

      {/* v5.0.0: Eagle Scout Service Project Workbook & Printable 3-Part Blue Card Studio */}
      {bootstrapData && (
        <EagleProjectWorkbookAndThreePartBlueCardWebCard
          meritBadges={bootstrapData.meritBadges}
          scoutProgress={bootstrapData.scoutProgress}
          settings={settings}
          defaultScoutKey={activeProfile.id === 'chase' ? 'chase' : 'aubree'}
          showBlueCardStudio={activeProfile.id === 'you'}
          onSaveSettings={onSaveSettings}
        />
      )}

      {/* v4.2.0: Corridor-Smart On-the-Way-Home Errand Radar */}
      {bootstrapData && (activeProfile.id === 'you' || activeProfile.id === 'alyssa') && (
        <CorridorOnTheWayHomeErrandRadarWebCard
          clinics={bootstrapData.clinics}
          shifts={bootstrapData.shifts}
          timeEntries={bootstrapData.timeEntries || []}
          familyItems={items}
          settings={settings}
          onSaveSettings={onSaveSettings}
          onToggleFamilyItem={onToggleItem}
        />
      )}

      {/* Alyssa Co-Captain Hero Card */}
      {activeProfile.id === 'alyssa' && bootstrapData && onOpenGarage && (
        <AlyssaCoCaptainBanner data={bootstrapData} onOpenGarage={onOpenGarage} />
      )}

      {/* Wave 4.2: Danny (South Carolina) Radial Ring + Mom (Donna) Route-422/222 Corridor Pairing */}
      {(activeProfile.id === 'you' || activeProfile.id === 'alyssa') && (
        <CorridorAndDannyWebDeck
          items={items}
          shifts={bootstrapData?.shifts || []}
          clinics={bootstrapData?.clinics || []}
          settings={settings}
          onToggleItem={onToggleItem}
          onLogDannyCatchup={handleLogDannyCatchup}
        />
      )}

      {/* Wave 4.3: Court-of-Honor & Eagle Trail Photographic Trophy Wall */}
      {bootstrapData && <CourtOfHonorPhotographicWebWall data={bootstrapData} />}

      {/* Wave 7.5: Clinic-to-Evening Sideline Handoff Radar */}
      {bootstrapData && (
        <EveningClinicToSidelineHandoffWebCard
          shifts={bootstrapData.shifts}
          clinics={bootstrapData.clinics}
          mbSessions={bootstrapData.mbSessions}
          councilEvents={bootstrapData.councilEvents}
          familyItems={items}
          alyssaPhone={settings.alyssaPhone || ''}
        />
      )}

      {/* Wave 7.1: Scout Med-Form (A/B/C), YPT Renewal Rings & Campout Loadout Deck */}
      <ScoutMedComplianceAndCampoutWebCard settings={settings} onSaveSettings={onSaveSettings} />

      {/* Wave 11 (v3.6.0): Full Scoutbook Plus Youth Advancement, 135+ Merit Badges, Rank Dates, POR & Camping Trips */}
      {(activeLaneFilter === 'all' ||
        activeLaneFilter === 'aubree' ||
        activeLaneFilter === 'chase' ||
        activeProfile.id === 'aubree' ||
        activeProfile.id === 'chase') && (
        <ScoutbookPlusYouthWebCard
          settings={settings}
          onSaveSettings={onSaveSettings}
          defaultScoutKey={
            activeLaneFilter === 'chase' || activeProfile.id === 'chase' ? 'chase' : 'aubree'
          }
        />
      )}

      {/* Wave 6 + v4.0.0 Live Two-Way Scoutbook Sync: Kids' 21-Badge Path to Eagle Readiness + Chase's Rank Board + Outdoor Locker */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {(activeLaneFilter === 'all' ||
          activeLaneFilter === 'aubree' ||
          activeLaneFilter === 'chase' ||
          activeProfile.id === 'aubree' ||
          activeProfile.id === 'chase') && (
          <AubreeEagleBinderWebCard
            settings={settings}
            onSaveSettings={onSaveSettings}
            defaultScoutKey={
              activeLaneFilter === 'chase' || activeProfile.id === 'chase' ? 'chase' : 'aubree'
            }
          />
        )}
        {(activeLaneFilter === 'all' ||
          activeLaneFilter === 'chase' ||
          activeProfile.id === 'chase') && (
          <ChaseScoutingRankWebCard settings={settings} onSaveSettings={onSaveSettings} />
        )}
        {(activeLaneFilter === 'all' ||
          activeLaneFilter === 'aubree' ||
          activeLaneFilter === 'chase' ||
          activeProfile.id === 'aubree' ||
          activeProfile.id === 'chase') && (
          <OutdoorActivityWebCard
            settings={settings}
            onSaveSettings={onSaveSettings}
            defaultScout={
              activeLaneFilter === 'chase' || activeProfile.id === 'chase' ? 'chase' : 'aubree'
            }
          />
        )}
      </div>

      {/* Version 4.0: Official Eagle Scout Application (Form 512-728) Verifier & Cub Scout Adventures Archive */}
      {(activeLaneFilter === 'all' ||
        activeLaneFilter === 'aubree' ||
        activeLaneFilter === 'chase' ||
        activeProfile.id === 'aubree' ||
        activeProfile.id === 'chase') && (
        <CubScoutAdventuresAndEagle512728WebCard
          settings={settings}
          onSaveSettings={onSaveSettings}
          defaultScoutKey={
            activeLaneFilter === 'chase' || activeProfile.id === 'chase' ? 'chase' : 'aubree'
          }
        />
      )}

      {/* Wave 10.5: BICYFL & Ballfield Season Game Vault + Shareable Family Recap Cards */}
      {(activeLaneFilter === 'all' ||
        activeLaneFilter === 'football' ||
        activeLaneFilter === 'chase' ||
        activeLaneFilter === 'aubree' ||
        activeProfile.id === 'chase' ||
        activeProfile.id === 'aubree') && (
        <SidelineSeasonGameVaultWebCard settings={settings} onSaveSettings={onSaveSettings} />
      )}

      {/* Lane Filter Bar + "+ Add Task / Plan" Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveLaneFilter('all')}
            className={`px-3.5 py-2 rounded-2xl text-xs font-medium transition-colors ${
              activeLaneFilter === 'all'
                ? 'bg-forest-800 text-white'
                : 'surface-card text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            All Lanes ({items.filter((i) => !i.completed).length} open)
          </button>
          {LANES.map((lane) => {
            const openCount = items.filter((i) => i.lane === lane.id && !i.completed).length
            return (
              <button
                key={lane.id}
                id={`lane-filter-${lane.id}`}
                type="button"
                onClick={() => setActiveLaneFilter(lane.id)}
                className={`px-3.5 py-2 rounded-2xl text-xs font-medium transition-colors ${
                  activeLaneFilter === lane.id
                    ? 'bg-forest-800 text-white'
                    : 'surface-card text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {lane.title.split(' ')[0]} ({openCount})
              </button>
            )
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-semibold transition-colors"
        >
          <Plus className="w-4 h-4 text-gold-300" />
          {showAddForm ? 'Close Quick-Add' : 'Add Family Plan / Task'}
        </button>
      </div>

      {/* Progressive-Disclosure Quick Add Entry Bar */}
      {showAddForm && (
        <form
          onSubmit={async (e) => {
            await handleAddItem(e)
            setShowAddForm(false)
          }}
          className="surface-card rounded-3xl p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-end"
        >
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-medium text-[var(--ink-secondary)] mb-1">Lane</label>
            <select
              id="family-add-lane"
              value={newLane}
              onChange={(e) => handleLaneChangeForForm(e.target.value as FamilyLane)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            >
              {LANES.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] font-medium text-[var(--ink-secondary)] mb-1">Category</label>
            <select
              value={newSubtag}
              onChange={(e) => setNewSubtag(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            >
              {selectedLaneMeta.defaultSubtags.map((tag) => (
                <option key={tag} value={tag}>
                  {tag}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] font-medium text-[var(--ink-secondary)] mb-1">Type</label>
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value as FamilyItem['item_type'])}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            >
              <option value="task">Checklist Task</option>
              <option value="schedule">Schedule Event</option>
              <option value="note">Coaching / Note</option>
            </select>
          </div>

          <div className="lg:col-span-3">
            <label className="block text-[11px] font-medium text-[var(--ink-secondary)] mb-1">Title</label>
            <input
              id="family-add-title"
              type="text"
              placeholder="Add plan, task, practice, or note..."
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              required
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] font-medium text-[var(--ink-secondary)] mb-1">Date (Optional)</label>
            <input
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
          </div>

          <div className="lg:col-span-1">
            <button
              id="family-add-submit"
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1 py-2 px-3 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-medium"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </div>

          <div className="sm:col-span-2 lg:col-span-12">
            <input
              type="text"
              placeholder="Optional details (gear to pack, advancement req #, errand specifics, BICYFL field notes...)"
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
          </div>
        </form>
      )}

      {/* Aubree Star -> Life -> Eagle Advancement Tracker */}
      {(activeProfile.id === 'aubree' || activeLaneFilter === 'aubree') && (
        <YouthAdvancementCard
          title="Aubree · Star → Life → Eagle Scout Tracker"
          subtitle="Scouting America Life Rank requirements & Eagle Service Project milestones"
          milestones={AUBREE_STAR_TO_EAGLE_MILESTONES}
          donePipe={settings.aubreeAdvancementDonePipe}
          onToggleMilestone={async (id) => {
            await onSaveSettings({
              aubreeAdvancementDonePipe: toggleDoneMilestoneId(
                settings.aubreeAdvancementDonePipe,
                id
              ),
            })
          }}
        />
      )}

      {/* Chase Trail-to-First-Class Scout Rank Tracker */}
      {(activeProfile.id === 'chase' || activeLaneFilter === 'chase') && (
        <YouthAdvancementCard
          title="Chase · Trail to First Class Scout Tracker"
          subtitle="Scouting America Scout, Tenderfoot, Second Class & First Class skills"
          milestones={CHASE_TRAIL_TO_FIRST_CLASS_MILESTONES}
          donePipe={settings.chaseAdvancementDonePipe}
          onToggleMilestone={async (id) => {
            await onSaveSettings({
              chaseAdvancementDonePipe: toggleDoneMilestoneId(
                settings.chaseAdvancementDonePipe,
                id
              ),
            })
          }}
        />
      )}

      {/* Spacious Color-Coded Lanes Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {visibleLanes.map((lane) => {
          const laneItems = items.filter((i) => i.lane === lane.id)
          const openItems = laneItems.filter((i) => !i.completed)
          const doneItems = laneItems.filter((i) => i.completed)

          return (
            <section
              key={lane.id}
              id={`family-lane-${lane.id}`}
              className={`surface-card rounded-3xl p-5 sm:p-6 flex flex-col gap-4 ${lane.headerAccent}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-[var(--ink-primary)] flex items-center gap-2">
                    {lane.id === 'alyssa' && <Heart className="w-4 h-4 text-forest-700 dark:text-gold-400" />}
                    {lane.id === 'aubree' && <Sparkles className="w-4 h-4 text-gold-600 dark:text-gold-400" />}
                    {lane.id === 'chase' && <Shield className="w-4 h-4 text-teal-600 dark:text-teal-400" />}
                    {lane.id === 'donna' && <Users className="w-4 h-4 text-orange-600 dark:text-orange-400" />}
                    {lane.id === 'danny' && <PhoneCall className="w-4 h-4 text-sky-600 dark:text-sky-400" />}
                    {lane.id === 'football' && <ClipboardList className="w-4 h-4 text-slate-600 dark:text-slate-300" />}
                    {lane.title}
                  </h2>
                  <p className="text-xs text-[var(--ink-secondary)] mt-1">{lane.subtitle}</p>
                </div>
                <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full shrink-0 ${lane.badgeBg}`}>
                  {openItems.length} active
                </span>
              </div>

              {/* Extra Danny Catch-Up Notes Box */}
              {lane.id === 'danny' && (
                <div className="rounded-2xl surface-muted p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-[var(--ink-secondary)]">
                    <span>
                      Last caught up:{' '}
                      <strong className="text-[var(--ink-primary)]">
                        {dannyLastContact ? formatDisplayDate(dannyLastContact) : 'Not set yet'}
                      </strong>
                    </span>
                    <span>Target: every {dannyCadence}d</span>
                  </div>
                  <textarea
                    rows={2}
                    value={dannyNoteDraft}
                    onChange={(e) => setDannyNoteDraft(e.target.value)}
                    onBlur={() => onSaveSettings({ dannyNotes: dannyNoteDraft })}
                    placeholder="Things to share with Danny next time you talk..."
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs resize-none"
                  />
                </div>
              )}

              {/* Lane Items */}
              <div className="space-y-2.5 flex-1">
                {laneItems.length === 0 ? (
                  <p className="text-xs text-[var(--ink-secondary)] italic py-4 text-center">
                    Nothing logged yet in this lane.
                  </p>
                ) : (
                  [...openItems, ...doneItems].map((item) => {
                    const isOnGCal = syncedGeistKeys?.has(`family:${item.id}`) ?? false
                    return (
                      <div
                        key={item.id}
                        className={`rounded-2xl p-3.5 border transition-all flex items-start gap-3 ${
                          item.completed
                            ? 'bg-[var(--surface-muted)]/60 border-transparent opacity-65'
                            : 'bg-[var(--surface-card)] border-[var(--border-subtle)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onToggleItem(item)}
                          className="mt-0.5 text-forest-700 dark:text-gold-400 shrink-0"
                          aria-label={item.completed ? 'Mark incomplete' : 'Mark complete'}
                        >
                          {item.completed ? (
                            <CheckCircle2 className="w-4 h-4" />
                          ) : (
                            <Circle className="w-4 h-4 text-[var(--ink-secondary)]" />
                          )}
                        </button>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {item.subtag && (
                              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${lane.badgeBg}`}>
                                {item.subtag}
                              </span>
                            )}
                            {item.due_date && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[var(--ink-secondary)]">
                                <Calendar className="w-2.5 h-2.5" />
                                {formatDisplayDate(item.due_date)}
                              </span>
                            )}
                            {isOnGCal && (
                              <span className="px-1.5 py-0.5 rounded-full bg-forest-800 text-white text-[10px] font-semibold">
                                On GCal
                              </span>
                            )}
                          </div>
                          <p
                            className={`text-xs sm:text-sm font-medium mt-1 leading-snug ${
                              item.completed ? 'line-through text-[var(--ink-secondary)]' : 'text-[var(--ink-primary)]'
                            }`}
                          >
                            {item.title}
                          </p>
                          {item.notes && (
                            <p className="text-xs text-[var(--ink-secondary)] mt-1 leading-relaxed">
                              {item.notes}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {item.due_date && onSyncItemToGoogle && (
                            <button
                              type="button"
                              onClick={() => onSyncItemToGoogle(item)}
                              className="p-1 text-forest-700 dark:text-gold-400 hover:bg-[var(--surface-muted)] rounded"
                              title="Add to Google Calendar"
                            >
                              <CalendarPlus className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onDeleteItem(item.id)}
                            className="p-1 text-[var(--ink-secondary)] hover:text-red-600 shrink-0"
                            title="Delete item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </section>
          )
        })}
      </div>

      {/* Secondary Collapsible Tools Below the 6 Family Lanes */}
      <BicyflAndDiamondSidelineCard onSaveToFamilyLane={onCreateItem} />

      <CollapsibleSection
        id="diamond-scorekeeper-launcher"
        title="Diamond Scorekeeper Companion App"
        subtitle="Offline field scorebook for Chase's baseball, Aubree's fastpitch softball & MLB/MiLB games"
        badge="Companion"
        defaultOpen={false}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-xs sm:text-sm text-[var(--ink-secondary)]">
            Full Pitch-by-Pitch, Quick At-Bat, Booth Scoreboard, pitch-rest alerts &amp; printable paper scorebook.
          </p>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <a
              id="open-diamond-pwa-btn"
              href="https://geisty3-design.github.io/diamond-scorekeeper/"
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-semibold transition-colors"
            >
              Launch Scorekeeper
            </a>
            <a
              id="download-diamond-apk-btn"
              href="https://github.com/geisty3-design/diamond-scorekeeper/releases/latest/download/DiamondScorekeeper-pixel10.apk"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-xl surface-card border text-xs font-medium text-[var(--ink-primary)] hover:border-forest-600 transition-colors"
            >
              Pixel APK
            </a>
          </div>
        </div>
      </CollapsibleSection>

      {/* Shared Household & Emergency "Fridge Door" Binder */}
      <HouseholdFridgeBinderSection settings={settings} onSaveSettings={onSaveSettings} />
    </div>
  )
}
