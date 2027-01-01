import { useState } from 'react'
import { Gamepad2, Trophy, ChevronRight, Save, Check, ExternalLink } from 'lucide-react'
import type { DowntimeGame, PhillyTeam } from '../types'

interface DowntimeSidebarWidgetProps {
  games: DowntimeGame[]
  teams: PhillyTeam[]
  onSaveGame: (id: string, patch: Partial<DowntimeGame>) => Promise<void>
  onSaveTeam: (id: string, patch: Partial<PhillyTeam>) => Promise<void>
  onOpenFullTab: () => void
  onOpenPlayStationTab?: () => void
  onCollapse: () => void
}

export function DowntimeSidebarWidget({
  games,
  teams,
  onSaveGame,
  onSaveTeam,
  onOpenFullTab,
  onOpenPlayStationTab,
  onCollapse,
}: DowntimeSidebarWidgetProps) {
  const [section, setSection] = useState<'games' | 'philly'>('games')
  const [activeGameId, setActiveGameId] = useState<string>(games[0]?.id || 'cfb26')
  const [activeTeamId, setActiveTeamId] = useState<string>(teams[0]?.id || 'phillies')
  const [savedFlag, setSavedFlag] = useState<string | null>(null)

  const currentGame = games.find((g) => g.id === activeGameId) || games[0]
  const currentTeam = teams.find((t) => t.id === activeTeamId) || teams[0]

  const [gameDrafts, setGameDrafts] = useState<Record<string, { record: string; notes: string }>>({})
  const [teamDrafts, setTeamDrafts] = useState<Record<string, { last_score: string; notes: string }>>({})

  const gameRecord = gameDrafts[currentGame?.id || '']?.record ?? currentGame?.record ?? ''
  const gameNotes = gameDrafts[currentGame?.id || '']?.notes ?? currentGame?.notes ?? ''

  const teamScore = teamDrafts[currentTeam?.id || '']?.last_score ?? currentTeam?.last_score ?? ''
  const teamNotes = teamDrafts[currentTeam?.id || '']?.notes ?? currentTeam?.notes ?? ''

  const handleSaveGameQuick = async () => {
    if (!currentGame) return
    await onSaveGame(currentGame.id, { record: gameRecord, notes: gameNotes })
    setSavedFlag(currentGame.id)
    setTimeout(() => setSavedFlag(null), 1800)
  }

  const handleSaveTeamQuick = async () => {
    if (!currentTeam) return
    await onSaveTeam(currentTeam.id, { last_score: teamScore, notes: teamNotes })
    setSavedFlag(currentTeam.id)
    setTimeout(() => setSavedFlag(null), 1800)
  }

  return (
    <aside
      id="downtime-sidebar-widget"
      aria-label="PlayStation & Philly Quick Widget"
      className="surface-card rounded-2xl p-4 flex flex-col gap-3.5 sticky top-32"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-gold-600 dark:text-gold-400">
            Quick Scratchpad
          </p>
          <h2 className="text-base font-semibold text-[var(--ink-primary)]">
            {section === 'games' ? 'PlayStation Quick Log' : 'Philly Quick Scores'}
          </h2>
        </div>
        <div className="flex items-center gap-1">
          <button
            id="sidebar-open-downtime-tab"
            type="button"
            onClick={() => {
              if (section === 'games' && onOpenPlayStationTab) {
                onOpenPlayStationTab()
              } else {
                onOpenFullTab()
              }
            }}
            title={section === 'games' ? 'Open PlayStation Hub' : 'Open Philly Sports Hub'}
            className="p-1.5 rounded-lg text-[var(--ink-secondary)] hover:text-forest-800 dark:hover:text-gold-300 hover:bg-forest-50 dark:hover:bg-slate-800 transition-colors"
          >
            <ExternalLink className="w-4 h-4" />
          </button>
          <button
            id="sidebar-collapse-downtime"
            type="button"
            onClick={onCollapse}
            title="Collapse sidebar"
            className="p-1.5 rounded-lg text-[var(--ink-secondary)] hover:text-forest-800 dark:hover:text-gold-300 hover:bg-forest-50 dark:hover:bg-slate-800 transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--surface-muted)]">
        <button
          id="widget-mode-games"
          type="button"
          onClick={() => setSection('games')}
          className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-medium transition-all ${
            section === 'games'
              ? 'bg-forest-800 text-white shadow-xs dark:bg-forest-700'
              : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
          }`}
        >
          <Gamepad2 className="w-3.5 h-3.5" />
          Dynasty / Franchise
        </button>
        <button
          id="widget-mode-philly"
          type="button"
          onClick={() => setSection('philly')}
          className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-medium transition-all ${
            section === 'philly'
              ? 'bg-forest-800 text-white shadow-xs dark:bg-forest-700'
              : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
          }`}
        >
          <Trophy className="w-3.5 h-3.5" />
          Philly Sports
        </button>
      </div>

      {section === 'games' && currentGame && (
        <div className="space-y-3">
          <div className="flex gap-1.5">
            {games.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setActiveGameId(g.id)}
                className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-medium border transition-colors ${
                  g.id === currentGame.id
                    ? 'bg-gold-100/80 border-gold-400 text-forest-900 dark:bg-gold-700/25 dark:border-gold-500/60 dark:text-gold-200'
                    : 'border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]'
                }`}
              >
                {g.id === 'cfb26' ? 'CFB 27' : 'Madden 27'}
              </button>
            ))}
          </div>

          <div className="rounded-xl bg-[var(--surface-muted)] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--ink-primary)] truncate">
                {currentGame.team_name}
              </span>
              <span className="text-[11px] font-mono text-[var(--ink-secondary)] shrink-0">
                {currentGame.season_label}
              </span>
            </div>
            <div>
              <label className="block text-[11px] text-[var(--ink-secondary)] mb-1">Record</label>
              <input
                type="text"
                value={gameRecord}
                onChange={(e) =>
                  setGameDrafts((prev) => ({
                    ...prev,
                    [currentGame.id]: { record: e.target.value, notes: gameNotes },
                  }))
                }
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs font-mono text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-forest-600"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[var(--ink-secondary)] mb-1">
                Quick {currentGame.mode_label} Notes
              </label>
              <textarea
                rows={4}
                value={gameNotes}
                onChange={(e) =>
                  setGameDrafts((prev) => ({
                    ...prev,
                    [currentGame.id]: { record: gameRecord, notes: e.target.value },
                  }))
                }
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] leading-relaxed focus:outline-none focus:ring-2 focus:ring-forest-600 resize-none"
              />
            </div>
            <button
              type="button"
              onClick={handleSaveGameQuick}
              className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-forest-800 hover:bg-forest-700 text-white text-xs font-medium transition-colors"
            >
              {savedFlag === currentGame.id ? (
                <>
                  <Check className="w-3.5 h-3.5 text-gold-300" />
                  Saved
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  Save Note
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {section === 'philly' && currentTeam && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-1.5">
            {teams.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTeamId(t.id)}
                className={`py-1.5 px-2 rounded-lg text-xs font-medium border transition-colors ${
                  t.id === currentTeam.id
                    ? 'bg-gold-100/80 border-gold-400 text-forest-900 dark:bg-gold-700/25 dark:border-gold-500/60 dark:text-gold-200'
                    : 'border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]'
                }`}
              >
                {t.name}
              </button>
            ))}
          </div>

          <div className="rounded-xl bg-[var(--surface-muted)] p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--ink-primary)]">
                {currentTeam.name} ({currentTeam.league})
              </span>
              <span className="font-mono text-[11px] text-forest-700 dark:text-gold-300">
                {currentTeam.record}
              </span>
            </div>
            <div>
              <label className="block text-[11px] text-[var(--ink-secondary)] mb-1">Last Score</label>
              <input
                type="text"
                value={teamScore}
                onChange={(e) =>
                  setTeamDrafts((prev) => ({
                    ...prev,
                    [currentTeam.id]: { last_score: e.target.value, notes: teamNotes },
                  }))
                }
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs font-mono text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-forest-600"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[var(--ink-secondary)] mb-1">Scratchpad</label>
              <textarea
                rows={4}
                value={teamNotes}
                onChange={(e) =>
                  setTeamDrafts((prev) => ({
                    ...prev,
                    [currentTeam.id]: { last_score: teamScore, notes: e.target.value },
                  }))
                }
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] leading-relaxed focus:outline-none focus:ring-2 focus:ring-forest-600 resize-none"
              />
            </div>
            <button
              type="button"
              onClick={handleSaveTeamQuick}
              className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-forest-800 hover:bg-forest-700 text-white text-xs font-medium transition-colors"
            >
              {savedFlag === currentTeam.id ? (
                <>
                  <Check className="w-3.5 h-3.5 text-gold-300" />
                  Saved
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  Save Scratchpad
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </aside>
  )
}
