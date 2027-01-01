import { useState } from 'react'
import { Check, Gamepad2, RefreshCw, Save, Trophy } from 'lucide-react'
import type { DowntimeGame, PhillyTeam } from '../types'

interface DowntimeLockerModuleProps {
  games?: DowntimeGame[]
  teams: PhillyTeam[]
  phillySyncStatus: string
  phillySyncing: boolean
  onRefreshPhillyLive: () => Promise<void>
  onSaveGame?: (id: string, patch: Partial<DowntimeGame>) => Promise<void>
  onSaveTeam: (id: string, patch: Partial<PhillyTeam>) => Promise<void>
  onOpenPlayStationHub?: () => void
}

export function DowntimeLockerModule({
  teams,
  phillySyncStatus,
  phillySyncing,
  onRefreshPhillyLive,
  onSaveTeam,
  onOpenPlayStationHub,
}: DowntimeLockerModuleProps) {
  const [teamEdits, setTeamEdits] = useState<Record<string, Partial<PhillyTeam>>>({})
  const [savedId, setSavedId] = useState<string | null>(null)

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
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-gold-600 dark:text-gold-400">
            Off-Duty Recharge · Live Big-4 Scoreboard
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--ink-primary)] mt-1">
            Philly Sports Hub
          </h1>
          <p className="text-sm text-[var(--ink-secondary)] mt-1.5">
            Live ESPN-synced Phillies, Eagles, Sixers &amp; Flyers scoreboards, must-watch pinboard,
            and early-clinic bedtime guard.
          </p>
        </div>

        {onOpenPlayStationHub && (
          <button
            type="button"
            onClick={onOpenPlayStationHub}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-extrabold shadow-sm transition-colors"
          >
            <Gamepad2 className="w-4 h-4 text-blue-300" />
            Open PlayStation Hub (16 PS5 Games) →
          </button>
        )}
      </div>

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
                        setTeamEdits((prev) => ({
                          ...prev,
                          [t.id]: { ...draft, record: e.target.value },
                        }))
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
                        setTeamEdits((prev) => ({
                          ...prev,
                          [t.id]: { ...draft, last_score: e.target.value },
                        }))
                      }
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase tracking-wider text-[var(--ink-secondary)] mb-1">
                      Next Game
                    </label>
                    <input
                      type="text"
                      value={nextGame}
                      onChange={(e) =>
                        setTeamEdits((prev) => ({
                          ...prev,
                          [t.id]: { ...draft, next_game: e.target.value },
                        }))
                      }
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-[var(--ink-secondary)] mb-1">
                    Personal Notes (Preserved on Sync)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) =>
                      setTeamEdits((prev) => ({
                        ...prev,
                        [t.id]: { ...draft, notes: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-muted)]/60 px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
