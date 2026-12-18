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
import { daysBetween, formatDisplayDate, todayIso } from '../utils/date'
import { BicyflAndDiamondSidelineCard } from './FieldPowerPackWidgets'
import {
  AlyssaCoCaptainBanner,
  HouseholdFridgeBinderSection,
  YouthAdvancementCard,
} from './FamilyPortabilityWidgets'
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

  const dannyLastContact = settings.dannyLastContact || todayIso()
  const dannyCadence = Number(settings.dannyCadenceDays || 7)
  const [dannyNoteDraft, setDannyNoteDraft] = useState(settings.dannyNotes || '')
  const daysSinceDanny = daysBetween(dannyLastContact, todayIso())
  const dannyDue = daysSinceDanny >= dannyCadence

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

  const selectedLaneMeta = LANES.find((l) => l.id === newLane) || LANES[0]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-gold-600 dark:text-gold-400">
            {activeProfile.id === 'you'
              ? 'Home Base · Scouting · Youth Athletics · Family Support'
              : activeProfile.badgeTitle}
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--ink-primary)] mt-0.5">
            Family, Sports &amp; Support Hub
          </h1>
          <p className="text-sm text-[var(--ink-secondary)] mt-1">
            Color-coded schedule lanes and practical checklists for everyone counting on you this week.
          </p>
        </div>

        {/* Danny Catch-Up Quick Banner (Admin & Alyssa Co-Captain) */}
        {(activeProfile.id === 'you' || activeProfile.id === 'alyssa') && (
          <div
            id="danny-catchup-banner"
            className={`rounded-2xl px-4 py-3 border flex items-center gap-3 self-start sm:self-auto ${
              dannyDue
                ? 'bg-amber-50 border-amber-300 dark:bg-amber-950/40 dark:border-amber-700/60'
                : 'surface-card'
            }`}
          >
            <div className="p-2 rounded-xl bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-200">
              <PhoneCall className="w-4 h-4" />
            </div>
            <div className="text-xs">
              <p className="font-semibold text-[var(--ink-primary)]">
                Brother Danny (SC):{' '}
                <span className="font-mono">
                  {daysSinceDanny === 0 ? 'Caught up today' : `${daysSinceDanny}d since last call`}
                </span>
              </p>
              <p className="text-[var(--ink-secondary)]">
                {dannyDue
                  ? 'Good time to call or text him.'
                  : `Next check-in target in ${Math.max(0, dannyCadence - daysSinceDanny)}d.`}
              </p>
            </div>
            <button
              id="log-danny-catchup-btn"
              type="button"
              onClick={handleLogDannyCatchup}
              className="px-2.5 py-1.5 rounded-lg bg-forest-800 hover:bg-forest-700 text-white text-xs font-medium shrink-0"
            >
              Log Catch-Up
            </button>
          </div>
        )}
      </div>

      {/* Alyssa Co-Captain Hero Card */}
      {activeProfile.id === 'alyssa' && bootstrapData && onOpenGarage && (
        <AlyssaCoCaptainBanner data={bootstrapData} onOpenGarage={onOpenGarage} />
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

      {/* Built-in Offline BICYFL Football Scorekeeper & Chase/Aubree Sideline Counter */}
      <BicyflAndDiamondSidelineCard onSaveToFamilyLane={onCreateItem} />

      {/* Diamond Scorekeeper Connected App Banner */}
      <div
        id="diamond-scorekeeper-launcher"
        className="rounded-2xl p-4 border border-forest-200 dark:border-forest-700/70 bg-gradient-to-r from-forest-50 via-white to-gold-50/50 dark:from-forest-900/50 dark:via-slate-900 dark:to-amber-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-forest-800 text-gold-300 flex items-center justify-center shrink-0 shadow-sm">
            <svg
              className="w-6 h-6"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polygon points="12 3 21 12 12 21 3 12" />
              <circle cx="12" cy="12" r="2" />
            </svg>
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-[var(--ink-primary)]">
                Diamond Scorekeeper
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-gold-100 text-gold-700 dark:bg-gold-700/30 dark:text-gold-300">
                Baseball · Softball · MLB &amp; MiLB
              </span>
            </div>
            <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
              Offline field scorebook for Chase&apos;s baseball, Aubree&apos;s softball &amp; pro games — Pitch-by-Pitch, Quick At-Bat, Booth Scoreboard, pitch-rest alerts &amp; printable paper book.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            id="open-diamond-pwa-btn"
            href="https://geisty3-design.github.io/diamond-scorekeeper/"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-semibold transition-colors"
          >
            Launch Scorekeeper
          </a>
          <a
            id="download-diamond-apk-btn"
            href="https://github.com/geisty3-design/diamond-scorekeeper/releases/latest/download/DiamondScorekeeper-pixel10.apk"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-2 rounded-xl surface-card border text-xs font-medium text-[var(--ink-primary)] hover:border-forest-600 transition-colors"
          >
            Pixel APK
          </a>
        </div>
      </div>

      {/* Lane Filter Bar */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setActiveLaneFilter('all')}
          className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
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
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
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

      {/* Quick Add Entry Bar */}
      <form
        onSubmit={handleAddItem}
        className="surface-card rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end"
      >
        <div className="lg:col-span-2">
          <label className="block text-[11px] font-medium text-[var(--ink-secondary)] mb-1">Lane</label>
          <select
            id="family-add-lane"
            value={newLane}
            onChange={(e) => handleLaneChangeForForm(e.target.value as FamilyLane)}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-2 text-xs"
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
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-2 text-xs"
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
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-2 text-xs"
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
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
          />
        </div>

        <div className="lg:col-span-2">
          <label className="block text-[11px] font-medium text-[var(--ink-secondary)] mb-1">Date (Optional)</label>
          <input
            type="date"
            value={newDate}
            onChange={(e) => setNewDate(e.target.value)}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-2 text-xs"
          />
        </div>

        <div className="lg:col-span-1">
          <button
            id="family-add-submit"
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1 py-2 px-3 rounded-lg bg-forest-800 hover:bg-forest-700 text-white text-xs font-medium"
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
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
          />
        </div>
      </form>

      {/* Color-Coded Lanes Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {visibleLanes.map((lane) => {
          const laneItems = items.filter((i) => i.lane === lane.id)
          const openItems = laneItems.filter((i) => !i.completed)
          const doneItems = laneItems.filter((i) => i.completed)

          return (
            <section
              key={lane.id}
              id={`family-lane-${lane.id}`}
              className={`surface-card rounded-2xl p-4 flex flex-col gap-3 ${lane.headerAccent}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-[var(--ink-primary)] flex items-center gap-1.5">
                    {lane.id === 'alyssa' && <Heart className="w-4 h-4 text-forest-700 dark:text-gold-400" />}
                    {lane.id === 'aubree' && <Sparkles className="w-4 h-4 text-gold-600 dark:text-gold-400" />}
                    {lane.id === 'chase' && <Shield className="w-4 h-4 text-teal-600 dark:text-teal-400" />}
                    {lane.id === 'donna' && <Users className="w-4 h-4 text-orange-600 dark:text-orange-400" />}
                    {lane.id === 'danny' && <PhoneCall className="w-4 h-4 text-sky-600 dark:text-sky-400" />}
                    {lane.id === 'football' && <ClipboardList className="w-4 h-4 text-slate-600 dark:text-slate-300" />}
                    {lane.title}
                  </h2>
                  <p className="text-xs text-[var(--ink-secondary)] mt-0.5">{lane.subtitle}</p>
                </div>
                <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${lane.badgeBg}`}>
                  {openItems.length} active
                </span>
              </div>

              {/* Extra Danny Catch-Up Notes Box */}
              {lane.id === 'danny' && (
                <div className="rounded-xl surface-muted p-3 space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-[var(--ink-secondary)]">
                    <span>Last caught up: <strong className="text-[var(--ink-primary)]">{formatDisplayDate(dannyLastContact)}</strong></span>
                    <span>Target: every {dannyCadence}d</span>
                  </div>
                  <textarea
                    rows={2}
                    value={dannyNoteDraft}
                    onChange={(e) => setDannyNoteDraft(e.target.value)}
                    onBlur={() => onSaveSettings({ dannyNotes: dannyNoteDraft })}
                    placeholder="Things to share with Danny next time you talk..."
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs resize-none"
                  />
                </div>
              )}

              {/* Lane Items */}
              <div className="space-y-2 flex-1">
                {laneItems.length === 0 ? (
                  <p className="text-xs text-[var(--ink-secondary)] italic py-3 text-center">
                    Nothing logged yet in this lane.
                  </p>
                ) : (
                  [...openItems, ...doneItems].map((item) => {
                    const isOnGCal = syncedGeistKeys?.has(`family:${item.id}`) ?? false
                    return (
                    <div
                      key={item.id}
                      className={`rounded-xl p-2.5 border transition-all flex items-start gap-2.5 ${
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
                            <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${lane.badgeBg}`}>
                              {item.subtag}
                            </span>
                          )}
                          {item.due_date && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-mono text-[var(--ink-secondary)]">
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
                          className={`text-xs font-medium mt-1 leading-snug ${
                            item.completed ? 'line-through text-[var(--ink-secondary)]' : 'text-[var(--ink-primary)]'
                          }`}
                        >
                          {item.title}
                        </p>
                        {item.notes && (
                          <p className="text-[11px] text-[var(--ink-secondary)] mt-0.5 leading-relaxed">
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

      {/* Shared Household & Emergency "Fridge Door" Binder */}
      <HouseholdFridgeBinderSection settings={settings} onSaveSettings={onSaveSettings} />
    </div>
  )
}
