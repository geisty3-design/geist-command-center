import { useState } from 'react'
import { Check, Gamepad2, RefreshCw, Save, Trophy } from 'lucide-react'
import type { DowntimeGame, PhillyTeam } from '../types'

interface DowntimeLockerModuleProps {
  games: DowntimeGame[]
  teams: PhillyTeam[]
  phillySyncStatus: string
  phillySyncing: boolean
  onRefreshPhillyLive: () => Promise<void>
  onSaveGame: (id: string, patch: Partial<DowntimeGame>) => Promise<void>
  onSaveTeam: (id: string, patch: Partial<PhillyTeam>) => Promise<void>
}

export function DowntimeLockerModule({
  games,
  teams,
  phillySyncStatus,
  phillySyncing,
  onRefreshPhillyLive,
  onSaveGame,
  onSaveTeam,
}: DowntimeLockerModuleProps) {
  const [gameEdits, setGameEdits] = useState<Record<string, Partial<DowntimeGame>>>({})
  const [teamEdits, setTeamEdits] = useState<Record<string, Partial<PhillyTeam>>>({})
  const [savedId, setSavedId] = useState<string | null>(null)

  const handleSaveGame = async (game: DowntimeGame) => {
    const patch = gameEdits[game.id] || {}
    await onSaveGame(game.id, {
      team_name: patch.team_name ?? game.team_name,
      season_label: patch.season_label ?? game.season_label,
      record: patch.record ?? game.record,
      notes: patch.notes ?? game.notes,
    })
    setSavedId(game.id)
    setTimeout(() => setSavedId(null), 1800)
  }

  const handleSaveTeam = async (team: PhillyTeam) => {
    const patch = teamEdits[team.id] || {}
    await onSaveTeam(team.id, {
      record: patch.record ?? team.record,
      last_score: patch.last_score ?? team.last_score,
      next_game: patch.next_game ?? team.next_game,
      notes: patch.notes ?? team.notes,
    })
    setSavedId(team.id)
    setTimeout(() => setSavedId(null), 1800)
  }

  const teamAccent: Record<string, string> = {
    phillies: 'border-t-4 border-t-red-700',
    eagles: 'border-t-4 border-t-forest-700',
    sixers: 'border-t-4 border-t-blue-700',
    flyers: 'border-t-4 border-t-orange-600',
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-gold-600 dark:text-gold-400">
          Off-Duty Recharge · Gaming &amp; Philly Sports
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--ink-primary)] mt-1">
          Downtime Locker
        </h1>
        <p className="text-sm text-[var(--ink-secondary)] mt-1.5">
          Keep track of your College Football 27 dynasty, Madden 27 franchise, live Gameday Play Hub, and auto-updating Philly team scoreboards.
        </p>
      </div>

      {/* Dynasty & Franchise Section */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Gamepad2 className="w-4 h-4 text-forest-700 dark:text-gold-400" />
          <h2 className="text-lg font-semibold">Dynasty &amp; Franchise Log (CFB 27 &amp; Madden 27)</h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {games.map((g) => {
            const draft = gameEdits[g.id] || {}
            const teamName = draft.team_name ?? g.team_name
            const seasonLabel = draft.season_label ?? g.season_label
            const record = draft.record ?? g.record
            const notes = draft.notes ?? g.notes
            const displayTitle =
              g.id === 'cfb26' ? 'College Football 27' : g.id === 'madden26' ? 'Madden 27' : g.title

            return (
              <div key={g.id} id={`downtime-game-${g.id}`} className="surface-card rounded-3xl p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-gold-600 dark:text-gold-400">
                      {g.mode_label}
                    </span>
                    <h3 className="text-lg font-semibold text-[var(--ink-primary)]">{displayTitle}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSaveGame(g)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-medium transition-colors"
                  >
                    {savedId === g.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-gold-300" />
                        Saved
                      </>
                    ) : (
                      <>
                        <Save className="w-3.5 h-3.5" />
                        Save
                      </>
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-[var(--ink-secondary)] mb-1">School / Team</label>
                    <input
                      type="text"
                      value={teamName}
                      onChange={(e) =>
                        setGameEdits((prev) => ({ ...prev, [g.id]: { ...draft, team_name: e.target.value } }))
                      }
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[var(--ink-secondary)] mb-1">Season / Week</label>
                    <input
                      type="text"
                      value={seasonLabel}
                      onChange={(e) =>
                        setGameEdits((prev) => ({ ...prev, [g.id]: { ...draft, season_label: e.target.value } }))
                      }
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[var(--ink-secondary)] mb-1">Record</label>
                    <input
                      type="text"
                      value={record}
                      onChange={(e) =>
                        setGameEdits((prev) => ({ ...prev, [g.id]: { ...draft, record: e.target.value } }))
                      }
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-[var(--ink-secondary)] mb-1">
                    Recruiting, Roster &amp; Playbook Notes
                  </label>
                  <textarea
                    rows={4}
                    value={notes}
                    onChange={(e) =>
                      setGameEdits((prev) => ({ ...prev, [g.id]: { ...draft, notes: e.target.value } }))
                    }
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/60 px-3 py-2 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-forest-600"
                  />
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* Philly Sports Scratchpad */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-gold-600 dark:text-gold-400" />
            <div>
              <h2 className="text-lg font-semibold">Philly Sports Scoreboard &amp; Scratchpad</h2>
              <p className="text-xs text-[var(--ink-secondary)]">{phillySyncStatus}</p>
            </div>
          </div>
          <button
            id="sync-live-philly-btn"
            type="button"
            disabled={phillySyncing}
            onClick={onRefreshPhillyLive}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] hover:bg-[var(--surface-muted)] text-xs font-medium transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${phillySyncing ? 'animate-spin' : ''}`} />
            {phillySyncing ? 'Syncing ESPN...' : 'Sync Live Scores'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {teams.map((t) => {
            const draft = teamEdits[t.id] || {}
            const record = draft.record ?? t.record
            const lastScore = draft.last_score ?? t.last_score
            const nextGame = draft.next_game ?? t.next_game
            const notes = draft.notes ?? t.notes

            return (
              <div
                key={t.id}
                id={`philly-team-${t.id}`}
                className={`surface-card rounded-2xl p-4 space-y-3 ${teamAccent[t.id] || ''}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--ink-secondary)]">
                      {t.league}
                    </span>
                    <h3 className="text-base font-semibold text-[var(--ink-primary)]">{t.name}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSaveTeam(t)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-forest-800 hover:bg-forest-700 text-white text-xs font-medium"
                  >
                    {savedId === t.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-gold-300" />
                        Saved
                      </>
                    ) : (
                      <>
                        <Save className="w-3.5 h-3.5" />
                        Save
                      </>
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] uppercase tracking-wider text-[var(--ink-secondary)] mb-1">
                      Record
                    </label>
                    <input
                      type="text"
                      value={record}
                      onChange={(e) =>
                        setTeamEdits((prev) => ({ ...prev, [t.id]: { ...draft, record: e.target.value } }))
                      }
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase tracking-wider text-[var(--ink-secondary)] mb-1">
                      Live / Last Score
                    </label>
                    <input
                      type="text"
                      value={lastScore}
                      onChange={(e) =>
                        setTeamEdits((prev) => ({ ...prev, [t.id]: { ...draft, last_score: e.target.value } }))
                      }
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase tracking-wider text-[var(--ink-secondary)] mb-1">
                      Next Up
                    </label>
                    <input
                      type="text"
                      value={nextGame}
                      onChange={(e) =>
                        setTeamEdits((prev) => ({ ...prev, [t.id]: { ...draft, next_game: e.target.value } }))
                      }
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>

                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) =>
                    setTeamEdits((prev) => ({ ...prev, [t.id]: { ...draft, notes: e.target.value } }))
                  }
                  placeholder={`Quick ${t.name} notes (preserved across live score updates)...`}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/60 px-3 py-2 text-xs leading-relaxed resize-none"
                />
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
