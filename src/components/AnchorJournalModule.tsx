import { useEffect, useMemo, useState } from 'react'
import {
  BookOpen,
  Check,
  Flame,
  Moon,
  Mic,
  Save,
  Search,
  Sun,
  Trash2,
  Calendar,
} from 'lucide-react'
import type { FamilyLane, JournalEntry } from '../types'
import { computeJournalStreaks, formatDisplayDate, todayIso } from '../utils/date'
import { ThirtyDayAnchorHeatmap } from './VisualCraftCharts'
import {
  FrostedPill,
  PhotographicWebHero,
  VoiceToJournalWebModal,
} from './Wave4PhotographicSuite'
import {
  DreambeansAndPixelJournalWebCard,
  formatAnchorForPixelJournalWeb,
} from './DreambeansJournalBridgeSuite'
import { WeeklyJournalRollupWebCard } from './Version53FlagshipSuite'

export const MORNING_PROMPTS = [
  'What am I grateful for today?',
  'What do I want to accomplish today?',
  'How do I want to feel today?',
  'What can I do today to take care of myself?',
  'What am I looking forward to today?',
] as const

export const EVENING_PROMPTS = [
  'What went well today?',
  'What challenged me today, and what did I learn from it?',
  'What do I need to let go of from today?',
  'What am I grateful for today?',
  'What can I do differently tomorrow to improve my day?',
] as const

interface AnchorJournalModuleProps {
  entries: JournalEntry[]
  settings?: Record<string, string>
  onSaveSettings?: (patch: Record<string, string>) => Promise<void>
  onCreateFamilyItem?: (payload: {
    lane: FamilyLane
    item_type: 'task' | 'schedule' | 'note'
    title: string
    subtag: string
    due_date: string
    notes: string
  }) => Promise<void>
  onSaveEntry: (payload: {
    entry_date: string
    mode: 'morning' | 'evening'
    prompt_1: string
    prompt_2: string
    prompt_3: string
    prompt_4: string
    prompt_5: string
  }) => Promise<void>
  onDeleteEntry: (id: string) => Promise<void>
}

export function AnchorJournalModule({
  entries,
  settings = {},
  onSaveSettings,
  onCreateFamilyItem,
  onSaveEntry,
  onDeleteEntry,
}: AnchorJournalModuleProps) {
  const [selectedDate, setSelectedDate] = useState<string>(todayIso())
  const [mode, setMode] = useState<'morning' | 'evening'>('morning')
  const [answers, setAnswers] = useState<[string, string, string, string, string]>(['', '', '', '', ''])
  const [saving, setSaving] = useState(false)
  const [savedToast, setSavedToast] = useState(false)

  const [searchQuery, setSearchQuery] = useState('')
  const [archiveModeFilter, setArchiveModeFilter] = useState<'all' | 'morning' | 'evening'>('all')
  const [showVoiceModal, setShowVoiceModal] = useState(false)

  const existingEntry = useMemo(
    () => entries.find((e) => e.entry_date === selectedDate && e.mode === mode),
    [entries, selectedDate, mode]
  )

  useEffect(() => {
    if (existingEntry) {
      setAnswers([
        existingEntry.prompt_1,
        existingEntry.prompt_2,
        existingEntry.prompt_3,
        existingEntry.prompt_4,
        existingEntry.prompt_5,
      ])
    } else {
      setAnswers(['', '', '', '', ''])
    }
  }, [existingEntry, selectedDate, mode])

  const streaks = useMemo(() => computeJournalStreaks(entries), [entries])
  const prompts = mode === 'morning' ? MORNING_PROMPTS : EVENING_PROMPTS

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return entries.filter((e) => {
      if (archiveModeFilter !== 'all' && e.mode !== archiveModeFilter) return false
      if (!q) return true
      const combined = [
        e.entry_date,
        e.mode,
        e.prompt_1,
        e.prompt_2,
        e.prompt_3,
        e.prompt_4,
        e.prompt_5,
      ]
        .join(' ')
        .toLowerCase()
      return combined.includes(q)
    })
  }, [entries, searchQuery, archiveModeFilter])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await onSaveEntry({
        entry_date: selectedDate,
        mode,
        prompt_1: answers[0],
        prompt_2: answers[1],
        prompt_3: answers[2],
        prompt_4: answers[3],
        prompt_5: answers[4],
      })
      setSavedToast(true)
      setTimeout(() => setSavedToast(false), 2400)
    } finally {
      setSaving(false)
    }
  }

  const updateAnswer = (idx: number, val: string) => {
    setAnswers((prev) => {
      const next = [...prev] as [string, string, string, string, string]
      next[idx] = val
      return next
    })
  }

  return (
    <div className="space-y-8">
      {/* Twilight Campfire Lake Photographic Hero + Streak & Audio Anchor */}
      <PhotographicWebHero photoSrc="./media/photo_campfire_lake.jpg" minHeightClass="min-h-[205px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <FrostedPill>
            <Flame className="w-3.5 h-3.5 text-gold-400" />
            <span id="journal-current-streak">{streaks.currentStreak}d Streak</span> · Best {streaks.bestStreak}d
          </FrostedPill>
          <FrostedPill gold={false}>
            <span id="journal-total-entries">{entries.length}</span> Saved
          </FrostedPill>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <h1 className="text-2xl sm:text-4xl font-extrabold">Anchor Journal</h1>
          <button
            type="button"
            onClick={() => setShowVoiceModal(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gold-500 hover:bg-gold-400 text-forest-950 text-xs font-extrabold shadow-lg self-start sm:self-auto"
          >
            <Mic className="w-4 h-4" />
            Hands-Free Audio Anchor ({mode === 'morning' ? 'Morning' : 'Evening'})
          </button>
        </div>
      </PhotographicWebHero>

      {showVoiceModal && (
        <VoiceToJournalWebModal
          mode={mode}
          prompts={[...prompts]}
          existingAnswers={answers}
          onSaveAnswers={async (next) => {
            setAnswers(next)
            await onSaveEntry({
              entry_date: selectedDate,
              mode,
              prompt_1: next[0],
              prompt_2: next[1],
              prompt_3: next[2],
              prompt_4: next[3],
              prompt_5: next[4],
            })
            setSavedToast(true)
            setTimeout(() => setSavedToast(false), 2400)
          }}
          onClose={() => setShowVoiceModal(false)}
        />
      )}

      {/* 30-Day Reflection Rhythm Heatmap */}
      <ThirtyDayAnchorHeatmap
        entries={entries}
        selectedDate={selectedDate}
        onSelectDate={(iso) => setSelectedDate(iso)}
      />

      <WeeklyJournalRollupWebCard entries={entries} />

      {/* Main Split: Distraction-Free Editor + Searchable Archive */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Writing Canvas */}
        <section className="lg:col-span-8 surface-card rounded-2xl p-5 sm:p-6 space-y-5">
          {/* Controls: Morning/Evening Toggle + Date Picker */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
            <div className="inline-flex p-1 rounded-xl bg-[var(--surface-muted)]">
              <button
                id="journal-toggle-morning"
                type="button"
                onClick={() => setMode('morning')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                  mode === 'morning'
                    ? 'bg-forest-800 text-white shadow-xs'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Sun className="w-3.5 h-3.5 text-gold-300" />
                Morning Anchor
              </button>
              <button
                id="journal-toggle-evening"
                type="button"
                onClick={() => setMode('evening')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                  mode === 'evening'
                    ? 'bg-forest-800 text-white shadow-xs'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Moon className="w-3.5 h-3.5 text-gold-300" />
                Evening Reflection
              </button>
            </div>

            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[var(--ink-secondary)]" />
              <input
                id="journal-date-input"
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs font-mono"
              />
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            {prompts.map((promptText, idx) => (
              <div key={`${mode}-${idx}`} className="space-y-1.5">
                <label
                  htmlFor={`journal-prompt-${idx + 1}`}
                  className="block text-sm font-medium text-[var(--ink-primary)]"
                >
                  <span className="inline-block w-5 font-mono text-xs text-gold-600 dark:text-gold-400">
                    {idx + 1}.
                  </span>
                  {promptText}
                </label>
                <textarea
                  id={`journal-prompt-${idx + 1}`}
                  rows={2}
                  value={answers[idx]}
                  onChange={(e) => updateAnswer(idx, e.target.value)}
                  placeholder="Write freely..."
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/60 dark:bg-[var(--surface-muted)]/60 px-3.5 py-2.5 text-sm leading-relaxed text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-forest-600 focus:bg-[var(--surface-card)] transition-colors"
                />
              </div>
            ))}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="text-xs text-[var(--ink-secondary)]">
                {savedToast ? (
                  <span
                    id="journal-saved-confirmation"
                    className="inline-flex items-center gap-1.5 text-forest-700 dark:text-forest-400 font-semibold"
                  >
                    <Check className="w-4 h-4" />
                    Entry saved locally to SQLite
                  </span>
                ) : existingEntry ? (
                  <span>
                    Saved entry loaded for {formatDisplayDate(selectedDate)} ({mode})
                  </span>
                ) : (
                  <span>New {mode} entry for {formatDisplayDate(selectedDate)}</span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={async () => {
                    setSaving(true)
                    try {
                      await onSaveEntry({
                        entry_date: selectedDate,
                        mode,
                        prompt_1: answers[0],
                        prompt_2: answers[1],
                        prompt_3: answers[2],
                        prompt_4: answers[3],
                        prompt_5: answers[4],
                      })
                      const { title, body } = formatAnchorForPixelJournalWeb(
                        selectedDate,
                        mode,
                        answers
                      )
                      await navigator.clipboard?.writeText(body)
                      setSavedToast(true)
                      setTimeout(() => setSavedToast(false), 2400)
                      if (typeof navigator.share === 'function') {
                        try {
                          await navigator.share({ title, text: body })
                        } catch {
                          // clipboard already populated
                        }
                      }
                    } finally {
                      setSaving(false)
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--surface-muted)] text-xs font-extrabold transition-colors"
                >
                  📓 Save &amp; Send to Pixel Journal
                </button>

                <button
                  id="journal-save-btn"
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-sm font-semibold transition-colors"
                >
                  <Save className="w-4 h-4" />
                  {saving ? 'Saving...' : `Save ${mode === 'morning' ? 'Morning Anchor' : 'Evening Reflection'}`}
                </button>
              </div>
            </div>
          </form>
        </section>

        {/* Searchable Past Entries Archive */}
        <aside className="lg:col-span-4 surface-card rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-forest-700 dark:text-gold-400" />
            <h2 className="text-base font-semibold">Past Reflections</h2>
          </div>

          <div className="space-y-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-secondary)]" />
              <input
                id="journal-search-input"
                type="text"
                placeholder="Search entries..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-xs focus:outline-none focus:ring-2 focus:ring-forest-600"
              />
            </div>

            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--surface-muted)] text-[11px]">
              {(['all', 'morning', 'evening'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setArchiveModeFilter(f)}
                  className={`py-1 rounded-lg font-medium capitalize transition-colors ${
                    archiveModeFilter === f
                      ? 'bg-forest-800 text-white'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
            {filteredEntries.length === 0 ? (
              <p className="text-xs text-[var(--ink-secondary)] text-center py-6">
                No journal entries match your search.
              </p>
            ) : (
              filteredEntries.map((entry) => {
                const isSelected = entry.entry_date === selectedDate && entry.mode === mode
                const preview = entry.prompt_1 || entry.prompt_2 || entry.prompt_3 || '(Empty entry)'
                return (
                  <div
                    key={entry.id}
                    onClick={() => {
                      setSelectedDate(entry.entry_date)
                      setMode(entry.mode)
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setSelectedDate(entry.entry_date)
                        setMode(entry.mode)
                      }
                    }}
                    className={`rounded-xl p-3 border cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-forest-50 border-forest-700 dark:bg-forest-900/45 dark:border-gold-400'
                        : 'bg-[var(--surface-muted)]/60 border-[var(--border-subtle)] hover:border-forest-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {entry.mode === 'morning' ? (
                          <Sun className="w-3.5 h-3.5 text-gold-600 dark:text-gold-400" />
                        ) : (
                          <Moon className="w-3.5 h-3.5 text-forest-700 dark:text-sky-300" />
                        )}
                        <span className="text-xs font-semibold text-[var(--ink-primary)]">
                          {formatDisplayDate(entry.entry_date)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] uppercase tracking-wide text-[var(--ink-secondary)]">
                          {entry.mode}
                        </span>
                        <button
                          type="button"
                          onClick={(ev) => {
                            ev.stopPropagation()
                            onDeleteEntry(entry.id)
                          }}
                          className="p-1 text-[var(--ink-secondary)] hover:text-red-600"
                          title="Delete entry"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-[var(--ink-secondary)] mt-1.5 line-clamp-2 leading-relaxed">
                      {preview}
                    </p>
                  </div>
                )
              })
            )}
          </div>
        </aside>
      </div>

      {onSaveSettings && (
        <DreambeansAndPixelJournalWebCard
          entries={entries}
          settings={settings}
          selectedDate={selectedDate}
          activeMode={mode}
          activeAnswers={answers}
          onSaveSettings={onSaveSettings}
          onSaveJournalEntry={onSaveEntry}
          onAppendPromptAnswer={(slotIdx, snippet) => {
            setAnswers((prev) => {
              const next = [...prev] as [string, string, string, string, string]
              const cur = next[slotIdx] || ''
              next[slotIdx] = !cur ? snippet : cur.includes(snippet) ? cur : `${cur}\n\n${snippet}`
              return next
            })
          }}
          onCreateFamilyItem={onCreateFamilyItem}
        />
      )}
    </div>
  )
}
