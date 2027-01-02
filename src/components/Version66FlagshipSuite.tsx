import { useMemo, useState } from 'react'
import {
  Award,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Download,
  FileSpreadsheet,
  Gamepad2,
  Gift,
  Plus,
  Save,
  Search,
  ShieldCheck,
  Shuffle,
  Star,
  Stethoscope,
  Swords,
  Trash2,
  Trophy,
  Wrench,
} from 'lucide-react'
import type { Clinic, DowntimeGame, Shift, TimeEntry, Vehicle } from '../types'
import { Cfb27AndMadden27GamedayPlayWebCard } from './Cfb27Madden27GamedayPlaySuite'
import { DynastyRecruitingAndDraftBoardWebCard } from './Version53FlagshipSuite'
import { PlayStationCareerStudioWebCard } from './Version70FlagshipSuite'
import {
  Cfb27PortalAndMadden53CutdownWebCard,
  JurassicParkArchitectWebCard,
  OpenWorldCollectibleDistrictWebCard,
  WatchDogsDedSecAndPhillyFranchiseWebCard,
} from './Version74FlagshipSuite'
import { PlayStationCoachClipboardV2WebCard } from './Version80FlagshipSuite'
import {
  Cfb27ConferenceRealignmentWebCard,
  Mlb26BattingRotationBullpenWebCard,
  Ps5ThirtyMinuteWeeknightPickerWebCard,
  SpiderMan2SuitGadgetPhotoWebCard,
} from './Version84FlagshipSuite'
import { isTimeEntryActive, todayIso } from '../utils/date'

// ============================================================================
// GEIST COMMAND CENTER — SEASON 2 · WAVE 4 (v6.6.0) WEB & CO-CAPTAIN SUITE
// ============================================================================

export const PLAYSTATION_LIBRARY_KEY = 'v66PlayStationLibraryJson'
export const PLAYSTATION_H2H_CLOCK_KEY = 'v66PlayStationH2hAndClockJson'
export const KITTATINNY_LODGE5_TRACKER_KEY = 'v66KittatinnyLodge5TrackerJson'
export const EAGLE_BOR_MOCK_DECK_KEY = 'v66EagleBorMockDeckJson'
export const FAMILY_GIFT_VAULT_KEY = 'v66FamilyGiftVaultJson'
export const PARKED_CLINIC_HANDOFF_KEY = 'v66ParkedClinicHandoffJson'

const HOME_RULE_ZERO_CLINIC_IDS = new Set([
  'pottstown',
  'douglassville',
  'exeter',
  'wyomissing',
  'west-lawn',
])

function CollapsibleV66Card({
  title,
  subtitle,
  badge,
  icon,
  defaultOpen = false,
  children,
}: {
  title: string
  subtitle: string
  badge?: string
  icon: React.ReactNode
  defaultOpen?: boolean
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className="surface-card rounded-3xl p-5 sm:p-6 space-y-4">
      <div
        role="button"
        tabIndex={0}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            setOpen((v) => !v)
          }
        }}
        className="flex items-start justify-between gap-3 cursor-pointer select-none"
      >
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-2xl bg-forest-800 text-gold-300 shrink-0">{icon}</div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base sm:text-lg font-extrabold text-[var(--ink-primary)]">
                {title}
              </h3>
              {badge && (
                <span className="px-2.5 py-0.5 rounded-full bg-gold-500/20 text-forest-900 dark:text-gold-300 text-[11px] font-extrabold">
                  {badge}
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--ink-secondary)] mt-0.5">{subtitle}</p>
          </div>
        </div>
        <span className="p-1.5 rounded-xl bg-[var(--surface-muted)] text-[var(--ink-secondary)]">
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </div>
      {open && <div className="space-y-4 pt-2 border-t border-[var(--border-subtle)]">{children}</div>}
    </section>
  )
}

// ============================================================================
// 0. DEDICATED TOP-LEVEL PLAYSTATION HUB SECTION (16 PS5 GAMES + CFB 27 / MADDEN 27)
// ============================================================================

export interface PlayStationGameEntryWeb {
  id: string
  title: string
  genreGroup: 'SPORTS' | 'ACTION_RPG' | 'JURASSIC_SIM' | string
  franchiseTag: string
  playStatus: string
  completionPct: number
  modeOrStatBadge: string
  currentObjectiveNote: string
  platinumEarned: boolean
}

export interface PlayStationH2hRivalrySeriesWeb {
  id: string
  rivalName: string
  gameTitle: string
  chadWins: number
  rivalWins: number
  lastMatchNote: string
  houseHandicapRule: string
}

const PS_STATUS_CYCLE = [
  'Now Playing',
  'In Rotation',
  'Occasional',
  'Backlog',
  'Completed',
  'Platinum 🏆',
]

export const DEFAULT_CHAD_PS5_LIBRARY: PlayStationGameEntryWeb[] = [
  {
    id: 'ps-cfb-27',
    title: 'College Football 27',
    genreGroup: 'SPORTS',
    franchiseTag: 'EA College Football',
    playStatus: 'Now Playing',
    completionPct: 65,
    modeOrStatBadge: 'Penn State Dynasty & Road to Glory',
    currentObjectiveNote: 'Big Ten title push, PA 5★ recruiting & CFP 12-team bracket',
    platinumEarned: false,
  },
  {
    id: 'ps-madden-27',
    title: 'Madden 27',
    genreGroup: 'SPORTS',
    franchiseTag: 'Madden NFL',
    playStatus: 'Now Playing',
    completionPct: 60,
    modeOrStatBadge: 'Eagles Franchise & Superstar',
    currentObjectiveNote: 'NFC East title defense, draft scouting & cap management',
    platinumEarned: false,
  },
  {
    id: 'ps-mlb-show-26',
    title: 'MLB The Show 26',
    genreGroup: 'SPORTS',
    franchiseTag: 'MLB The Show',
    playStatus: 'In Rotation',
    completionPct: 55,
    modeOrStatBadge: 'Phillies Franchise · RTTS · Diamond Dynasty',
    currentObjectiveNote: 'Citizens Bank Park October run & pinpoint pitching/hitting timing',
    platinumEarned: false,
  },
  {
    id: 'ps-nba-2k',
    title: 'NBA 2K',
    genreGroup: 'SPORTS',
    franchiseTag: 'NBA 2K',
    playStatus: 'Occasional',
    completionPct: 35,
    modeOrStatBadge: 'Sixers MyNBA & MyCAREER',
    currentObjectiveNote: 'Quick Sixers Eastern Conference matchups & playoff series',
    platinumEarned: false,
  },
  {
    id: 'ps-ea-nhl',
    title: 'EA Sports NHL',
    genreGroup: 'SPORTS',
    franchiseTag: 'EA NHL',
    playStatus: 'Occasional',
    completionPct: 35,
    modeOrStatBadge: 'Flyers Franchise & World of Chel',
    currentObjectiveNote: 'Broad Street Flyers franchise & fast 3-period couch games',
    platinumEarned: false,
  },
  {
    id: 'ps-spiderman-2',
    title: "Marvel's Spider-Man 2",
    genreGroup: 'ACTION_RPG',
    franchiseTag: 'Spider-Man',
    playStatus: 'Now Playing',
    completionPct: 75,
    modeOrStatBadge: 'Peter & Miles · 14 NYC Districts',
    currentObjectiveNote: "Symbiote surge abilities, Marko's Memories & 100% district cleanup",
    platinumEarned: false,
  },
  {
    id: 'ps-spiderman-miles',
    title: "Marvel's Spider-Man: Miles Morales",
    genreGroup: 'ACTION_RPG',
    franchiseTag: 'Spider-Man',
    playStatus: 'Completed',
    completionPct: 92,
    modeOrStatBadge: 'Harlem Winter · Venom & Camo',
    currentObjectiveNote: 'Sound samples, Underground caches & NG+ Ultimate suit',
    platinumEarned: false,
  },
  {
    id: 'ps-spiderman-1',
    title: "Marvel's Spider-Man Remastered",
    genreGroup: 'ACTION_RPG',
    franchiseTag: 'Spider-Man',
    playStatus: 'Completed',
    completionPct: 95,
    modeOrStatBadge: 'Manhattan 100% · City That Never Sleeps',
    currentObjectiveNote: 'Backpacks, Black Cat stakeouts & Taskmaster challenges',
    platinumEarned: false,
  },
  {
    id: 'ps-jedi-survivor',
    title: 'Star Wars Jedi: Survivor',
    genreGroup: 'ACTION_RPG',
    franchiseTag: 'Star Wars Jedi',
    playStatus: 'Now Playing',
    completionPct: 70,
    modeOrStatBadge: '5 Saber Stances · Koboh & Jedha',
    currentObjectiveNote: 'Crossguard + Blaster stances, Caij bounties & Jedi Chambers',
    platinumEarned: false,
  },
  {
    id: 'ps-jedi-fallen-order',
    title: 'Star Wars Jedi: Fallen Order',
    genreGroup: 'ACTION_RPG',
    franchiseTag: 'Star Wars Jedi',
    playStatus: 'Completed',
    completionPct: 94,
    modeOrStatBadge: 'BD-1 Holomaps · 10 Stim Canisters',
    currentObjectiveNote: 'Zeffo / Kashyyyk / Dathomir chests & lightsaber parts',
    platinumEarned: false,
  },
  {
    id: 'ps-hogwarts-legacy',
    title: 'Hogwarts Legacy',
    genreGroup: 'ACTION_RPG',
    franchiseTag: 'Wizarding World',
    playStatus: 'In Rotation',
    completionPct: 68,
    modeOrStatBadge: 'Field Guide · Room of Requirement',
    currentObjectiveNote:
      'Merlin Trials, Demiguise Statues, Vivarium beasts & Ancient Magic hotspots',
    platinumEarned: false,
  },
  {
    id: 'ps-watch-dogs-2',
    title: 'Watch Dogs 2',
    genreGroup: 'ACTION_RPG',
    franchiseTag: 'Watch Dogs',
    playStatus: 'In Rotation',
    completionPct: 80,
    modeOrStatBadge: 'DedSec San Francisco · Drone & Jumper',
    currentObjectiveNote: 'Key Data research nodes, Bay Area operations & stealth Ghost runs',
    platinumEarned: false,
  },
  {
    id: 'ps-watch-dogs-3',
    title: 'Watch Dogs: Legion (Watch Dogs 3)',
    genreGroup: 'ACTION_RPG',
    franchiseTag: 'Watch Dogs',
    playStatus: 'In Rotation',
    completionPct: 58,
    modeOrStatBadge: 'London Boroughs · Play-As-Anyone Team',
    currentObjectiveNote:
      'Turn London boroughs Defiant, Spiderbot tech points & Hitman/Hacker operatives',
    platinumEarned: false,
  },
  {
    id: 'ps-jwe-3',
    title: 'Jurassic World Evolution 3',
    genreGroup: 'JURASSIC_SIM',
    franchiseTag: 'Jurassic World Evolution',
    playStatus: 'Now Playing',
    completionPct: 50,
    modeOrStatBadge: '4.6★ Park Rating · Breeding & Enclosures',
    currentObjectiveNote:
      'Push flagship park to 5.0★ appeal, storm defense & T-Rex / Mosasaurus paddocks',
    platinumEarned: false,
  },
  {
    id: 'ps-jwe-2',
    title: 'Jurassic World Evolution 2',
    genreGroup: 'JURASSIC_SIM',
    franchiseTag: 'Jurassic World Evolution',
    playStatus: 'In Rotation',
    completionPct: 82,
    modeOrStatBadge: '5.0★ Chaos Theory · Lagoons & Aviaries',
    currentObjectiveNote: 'Jurassic World Chaos Theory 5★ & Jurassic difficulty challenge unlocks',
    platinumEarned: false,
  },
  {
    id: 'ps-jwe-1',
    title: 'Jurassic World Evolution',
    genreGroup: 'JURASSIC_SIM',
    franchiseTag: 'Jurassic World Evolution',
    playStatus: 'Completed',
    completionPct: 95,
    modeOrStatBadge: '5.0★ Cinco Muertes · 100% Dino Genome',
    currentObjectiveNote: 'Isla Nublar sandbox & Return to Jurassic Park 1993 tour layout',
    platinumEarned: false,
  },
]

const DEFAULT_H2H_SERIES: PlayStationH2hRivalrySeriesWeb[] = [
  {
    id: 'h2h-chase-cfb27',
    rivalName: 'vs. Chase (Couch Co-Op / H2H)',
    gameTitle: 'CFB 27',
    chadWins: 0,
    rivalWins: 0,
    lastMatchNote: 'Penn State vs Top-25 Couch Showdown',
    houseHandicapRule: '6-min quarters · Even teams or Dad uses Tier-2 school',
  },
  {
    id: 'h2h-danny-madden27',
    rivalName: 'vs. Danny (Online H2H · SC)',
    gameTitle: 'Madden 27',
    chadWins: 0,
    rivalWins: 0,
    lastMatchNote: 'Eagles Online Rivalry Series',
    houseHandicapRule: 'All-Pro · 7-min quarters · No custom playbooks',
  },
  {
    id: 'h2h-online-cfb27',
    rivalName: 'Road to the CFP / Online Ranked',
    gameTitle: 'CFB 27',
    chadWins: 0,
    rivalWins: 0,
    lastMatchNote: 'Online H2H Division Climb',
    houseHandicapRule: 'Chew clock in 4th Qtr w/ 2-score lead',
  },
  {
    id: 'h2h-chase-mlb26',
    rivalName: 'vs. Chase (Home Run Derby / 9-Inning)',
    gameTitle: 'MLB The Show 26',
    chadWins: 0,
    rivalWins: 0,
    lastMatchNote: 'Phillies Citizens Bank Park Couch Game',
    houseHandicapRule: 'Quick Counts ON for 25-minute 9-inning game',
  },
]

function evaluateVictoryKneelClockWeb(
  secondsRemaining: number,
  opponentTimeouts: number,
  playClockSeconds = 40,
  currentDown = 1
) {
  const secLeft = Math.max(1, Math.min(600, Math.round(secondsRemaining)))
  const oppTo = Math.max(0, Math.min(3, Math.round(opponentTimeouts)))
  const pClock = Math.max(25, Math.min(40, Math.round(playClockSeconds)))
  const kneelsAvailable = Math.max(1, Math.min(3, 4 - Math.max(1, Math.min(3, currentDown))))

  let burned = 0
  let timeoutsRemaining = oppTo
  let kneelsUsed = 0

  for (let k = 1; k <= kneelsAvailable; k++) {
    kneelsUsed = k
    burned += 2
    if (burned >= secLeft) break
    if (timeoutsRemaining > 0) {
      timeoutsRemaining -= 1
    } else {
      burned += pClock
    }
    if (burned >= secLeft) break
  }

  const canKneelOut = burned >= secLeft
  const leftOn4th = Math.max(0, secLeft - burned)
  const fmtRem = `${Math.floor(leftOn4th / 60)}:${String(leftOn4th % 60).padStart(2, '0')}`
  const fmtNow = `${Math.floor(secLeft / 60)}:${String(secLeft % 60).padStart(2, '0')}`

  if (canKneelOut) {
    return {
      canKneelOutToZero: true,
      kneelsRequired: kneelsUsed,
      totalBurnableSeconds: burned,
      verdictHeadline: `🟢 VICTORY FORMATION — Kneel Out ${fmtNow} (${kneelsUsed} Kneel${kneelsUsed === 1 ? '' : 's'})`,
      detailLine: `DO NOT RUN OR PASS! Even with ${oppTo} opponent timeout(s), ${kneelsUsed} kneel(s) burn up to ${burned}s — game over 0:00.`,
    }
  }
  return {
    canKneelOutToZero: false,
    kneelsRequired: kneelsAvailable,
    totalBurnableSeconds: burned,
    verdictHeadline: `🟡 NEED 1 FIRST DOWN — 4th Down Arrives w/ ${fmtRem} Left`,
    detailLine: `With ${oppTo} opponent timeout(s), 3 kneels only burn ${burned}s. Turn Chew Clock ON and run high-% Inside Zone / RPO for 1 first down (stay inbounds!).`,
  }
}

export function PlayStationHubWebSection({
  games,
  shifts,
  clinics,
  settings,
  onSaveSettings,
  onSaveGame,
}: {
  games: DowntimeGame[]
  shifts: Shift[]
  clinics: Clinic[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
  onSaveGame: (id: string, patch: Partial<DowntimeGame>) => Promise<void>
}) {
  const [subTab, setSubTab] = useState<
    'cfb_madden' | 'clipboard' | 'career' | 'worlds' | 'shelf' | 'h2h_clock' | 'trophies'
  >('cfb_madden')
  const [gameEdits, setGameEdits] = useState<Record<string, Partial<DowntimeGame>>>({})
  const [savedGameId, setSavedGameId] = useState<string | null>(null)

  // 16-game PS5 library
  const ps5Library = useMemo<PlayStationGameEntryWeb[]>(() => {
    try {
      const parsed = JSON.parse(settings[PLAYSTATION_LIBRARY_KEY] || 'null')
      const arr = Array.isArray(parsed?.games) ? parsed.games : Array.isArray(parsed) ? parsed : null
      if (arr && arr.length > 0) return arr
    } catch {
      // use defaults
    }
    return DEFAULT_CHAD_PS5_LIBRARY
  }, [settings[PLAYSTATION_LIBRARY_KEY]])

  const saveLibrary = async (next: PlayStationGameEntryWeb[]) => {
    await onSaveSettings({ [PLAYSTATION_LIBRARY_KEY]: JSON.stringify({ games: next }) })
  }

  const [genreFilter, setGenreFilter] = useState<'ALL' | 'SPORTS' | 'ACTION_RPG' | 'JURASSIC_SIM'>(
    'ALL'
  )
  const [editingPsGameId, setEditingPsGameId] = useState<string | null>(null)
  const [editBadgeDraft, setEditBadgeDraft] = useState('')
  const [editNoteDraft, setEditNoteDraft] = useState('')
  const [newGameTitle, setNewGameTitle] = useState('')
  const [newGameGenre, setNewGameGenre] = useState<'SPORTS' | 'ACTION_RPG' | 'JURASSIC_SIM'>(
    'ACTION_RPG'
  )
  const [newGameBadge, setNewGameBadge] = useState('')

  const filteredShelf = useMemo(
    () =>
      genreFilter === 'ALL'
        ? ps5Library
        : ps5Library.filter((g) => g.genreGroup === genreFilter),
    [ps5Library, genreFilter]
  )

  const nowPlayingCount = ps5Library.filter(
    (g) => g.playStatus === 'Now Playing' || g.playStatus === 'In Rotation'
  ).length
  const platinumCount = ps5Library.filter(
    (g) => g.platinumEarned || g.playStatus.includes('Platinum')
  ).length

  // H2H & Clock Lab
  const h2hSeries = useMemo<PlayStationH2hRivalrySeriesWeb[]>(() => {
    try {
      const parsed = JSON.parse(settings[PLAYSTATION_H2H_CLOCK_KEY] || 'null')
      const arr = Array.isArray(parsed?.series)
        ? parsed.series
        : Array.isArray(parsed)
          ? parsed
          : null
      if (arr && arr.length > 0) return arr
    } catch {
      // use defaults
    }
    return DEFAULT_H2H_SERIES
  }, [settings[PLAYSTATION_H2H_CLOCK_KEY]])

  const saveSeries = async (next: PlayStationH2hRivalrySeriesWeb[]) => {
    await onSaveSettings({ [PLAYSTATION_H2H_CLOCK_KEY]: JSON.stringify({ series: next }) })
  }

  const [newRivalName, setNewRivalName] = useState('')
  const [newRivalGame, setNewRivalGame] = useState('CFB 27')
  const [newRivalRule, setNewRivalRule] = useState('')

  const [clockMin, setClockMin] = useState(1)
  const [clockSec, setClockSec] = useState(45)
  const [oppTimeouts, setOppTimeouts] = useState(1)
  const [currentDown, setCurrentDown] = useState(1)
  const [playClockSec, setPlayClockSec] = useState(40)

  const kneelEval = useMemo(
    () =>
      evaluateVictoryKneelClockWeb(
        clockMin * 60 + clockSec,
        oppTimeouts,
        playClockSec,
        currentDown
      ),
    [clockMin, clockSec, oppTimeouts, playClockSec, currentDown]
  )

  // Trophy Vault (shared key v59DowntimeTrophyWatchJson so zero existing CFB 27/Madden 27 trophies are lost!)
  const trophyVaultState = useMemo(() => {
    const def = {
      trophies: [
        {
          id: 'cfb-trophy-1',
          gameTag: 'CFB 27',
          seasonYear: 'Year 1',
          trophyOrBowlTitle: 'Conference Title & Bowl Victory',
          finalRecordOrScore: '12-2',
          mvpOrNote: 'Top-15 Recruiting Class momentum',
        },
        {
          id: 'madden-trophy-1',
          gameTag: 'Madden 27',
          seasonYear: 'Season 1',
          trophyOrBowlTitle: 'NFC East Division Champs',
          finalRecordOrScore: '13-4',
          mvpOrNote: 'Eagles Franchise playoff run',
        },
      ],
      watchlist: [] as any[],
    }
    try {
      const p = JSON.parse(settings.v59DowntimeTrophyWatchJson || 'null')
      if (p) {
        return {
          trophies:
            Array.isArray(p.trophies) && p.trophies.length > 0
              ? p.trophies.map((t: any) => ({
                  ...t,
                  gameTag:
                    t.gameTag === 'CFB 26'
                      ? 'CFB 27'
                      : t.gameTag === 'Madden 26'
                        ? 'Madden 27'
                        : t.gameTag,
                }))
              : def.trophies,
          watchlist: Array.isArray(p.watchlist) ? p.watchlist : [],
        }
      }
    } catch {
      // ignore
    }
    return def
  }, [settings.v59DowntimeTrophyWatchJson])

  const [trophyGameTag, setTrophyGameTag] = useState('CFB 27')
  const [trophyYear, setTrophyYear] = useState('')
  const [trophyTitle, setTrophyTitle] = useState('')
  const [trophyRecord, setTrophyRecord] = useState('')

  const handleSaveDynastyGame = async (g: DowntimeGame) => {
    const patch = gameEdits[g.id] || {}
    await onSaveGame(g.id, {
      team_name: patch.team_name ?? g.team_name,
      season_label: patch.season_label ?? g.season_label,
      record: patch.record ?? g.record,
      notes: patch.notes ?? g.notes,
    })
    setSavedGameId(g.id)
    setTimeout(() => setSavedGameId(null), 1800)
  }

  return (
    <div className="space-y-6">
      {/* Dedicated PlayStation Hero Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-slate-950 via-blue-950 to-forest-950 text-white p-6 sm:p-7 border border-blue-400/20 shadow-lg space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="px-3 py-1 rounded-full bg-blue-500/25 border border-blue-300/30 text-blue-200 text-[11px] font-extrabold uppercase tracking-wider">
            PLAYSTATION 5 COMMAND DECK · DEDICATED SECTION
          </span>
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-gold-300">
            <span className="px-2.5 py-1 rounded-full bg-white/10">
              {ps5Library.length} PS5 Games Loaded
            </span>
            <span className="px-2.5 py-1 rounded-full bg-white/10">
              {nowPlayingCount} Active Rotation
            </span>
            {platinumCount > 0 && (
              <span className="px-2.5 py-1 rounded-full bg-gold-500/25 text-gold-200">
                🏆 {platinumCount} Platinum
              </span>
            )}
          </div>
        </div>
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold flex items-center gap-2.5">
            <Gamepad2 className="w-7 h-7 text-blue-300" />
            PlayStation Hub
          </h1>
          <p className="text-xs sm:text-sm text-blue-100/85 mt-1">
            CFB 27 &amp; Madden 27 Gameday Play Hub, your 16-game PS5 Shelf (MLB The Show 26,
            Spider-Man 1–2 &amp; Miles Morales, Jedi Fallen Order &amp; Survivor, Hogwarts Legacy,
            Watch Dogs 2 &amp; 3, Jurassic World Evolution 1–3, NBA 2K &amp; NHL), Couch/Online H2H
            Rivalries &amp; Trophy Vault.
          </p>
        </div>

        {/* 7 Clean Sub-Pills (v8.0 Clipboard 2.0 + v7.0 Career Studio + v7.4 Worlds, Parks, DedSec & Philly Big-3) */}
        <div className="inline-flex p-1 rounded-2xl bg-black/35 border border-white/15 flex-wrap gap-1">
          {(
            [
              ['cfb_madden', '🏈 CFB 27 & Madden 27'],
              ['clipboard', '📋 Clipboard 2.0'],
              ['career', '⭐ Career & Philly'],
              ['worlds', '🗺️ Worlds & Parks'],
              ['shelf', `🎮 PS5 Shelf (${ps5Library.length})`],
              ['h2h_clock', '⚔️ H2H & 2-Min Clock'],
              ['trophies', `🏆 Trophy Vault (${trophyVaultState.trophies.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-all ${
                subTab === id
                  ? 'bg-blue-600 text-white shadow'
                  : 'text-blue-100/80 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* SUB-TAB: COACH'S CLIPBOARD 2.0 — 4-AUDIBLE TREE DESIGNER & PLAYOFF BRACKET (v8.0.0 Major #2) */}
      {subTab === 'clipboard' && (
        <div className="space-y-6">
          <PlayStationCoachClipboardV2WebCard settings={settings} onSaveSettings={onSaveSettings} />
        </div>
      )}

      {/* SUB-TAB: CAREER MODE STUDIO & PHILLY BIG-3 FRANCHISES (v7.0.0 + Wave 9 + Wave 12) */}
      {subTab === 'career' && (
        <div className="space-y-6">
          <Mlb26BattingRotationBullpenWebCard
            settings={settings}
            onSaveSettings={onSaveSettings}
          />
          <PlayStationCareerStudioWebCard settings={settings} onSaveSettings={onSaveSettings} />
          <WatchDogsDedSecAndPhillyFranchiseWebCard
            settings={settings}
            onSaveSettings={onSaveSettings}
          />
        </div>
      )}

      {/* SUB-TAB: STORY WORLDS, JURASSIC PARK ARCHITECT & DEDSEC (Waves 7–9 + Wave 14) */}
      {subTab === 'worlds' && (
        <div className="space-y-6">
          <SpiderMan2SuitGadgetPhotoWebCard
            settings={settings}
            onSaveSettings={onSaveSettings}
          />
          <OpenWorldCollectibleDistrictWebCard
            settings={settings}
            onSaveSettings={onSaveSettings}
          />
          <JurassicParkArchitectWebCard settings={settings} onSaveSettings={onSaveSettings} />
          <WatchDogsDedSecAndPhillyFranchiseWebCard
            settings={settings}
            onSaveSettings={onSaveSettings}
          />
        </div>
      )}

      {/* SUB-TAB 1: CFB 27 & MADDEN 27 */}
      {subTab === 'cfb_madden' && (
        <div className="space-y-6">
          <PlayStationCoachClipboardV2WebCard settings={settings} onSaveSettings={onSaveSettings} />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {games.map((g) => {
              const draft = gameEdits[g.id] || {}
              const teamName = draft.team_name ?? g.team_name
              const seasonLabel = draft.season_label ?? g.season_label
              const record = draft.record ?? g.record
              const notes = draft.notes ?? g.notes
              const displayTitle =
                g.id === 'cfb26'
                  ? 'College Football 27'
                  : g.id === 'madden26'
                    ? 'Madden 27'
                    : g.title

              return (
                <div
                  key={g.id}
                  id={`playstation-game-${g.id}`}
                  className="surface-card rounded-3xl p-6 space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-gold-600 dark:text-gold-400">
                        {g.mode_label}
                      </span>
                      <h3 className="text-lg font-extrabold text-[var(--ink-primary)]">
                        {displayTitle}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSaveDynastyGame(g)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-bold transition-colors"
                    >
                      {savedGameId === g.id ? (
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
                      <label className="block text-[11px] text-[var(--ink-secondary)] mb-1">
                        School / Team
                      </label>
                      <input
                        type="text"
                        value={teamName}
                        onChange={(e) =>
                          setGameEdits((prev) => ({
                            ...prev,
                            [g.id]: { ...draft, team_name: e.target.value },
                          }))
                        }
                        className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[var(--ink-secondary)] mb-1">
                        Season / Week
                      </label>
                      <input
                        type="text"
                        value={seasonLabel}
                        onChange={(e) =>
                          setGameEdits((prev) => ({
                            ...prev,
                            [g.id]: { ...draft, season_label: e.target.value },
                          }))
                        }
                        className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[var(--ink-secondary)] mb-1">
                        Record
                      </label>
                      <input
                        type="text"
                        value={record}
                        onChange={(e) =>
                          setGameEdits((prev) => ({
                            ...prev,
                            [g.id]: { ...draft, record: e.target.value },
                          }))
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
                      rows={3}
                      value={notes}
                      onChange={(e) =>
                        setGameEdits((prev) => ({
                          ...prev,
                          [g.id]: { ...draft, notes: e.target.value },
                        }))
                      }
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/60 px-3 py-2 text-sm leading-relaxed"
                    />
                  </div>
                </div>
              )
            })}
          </div>

          <Cfb27AndMadden27GamedayPlayWebCard
            games={games}
            shifts={shifts}
            clinics={clinics}
            settings={settings}
            onSaveSettings={onSaveSettings}
            onSaveGame={onSaveGame}
          />

          <DynastyRecruitingAndDraftBoardWebCard
            settings={settings}
            onSaveSettings={onSaveSettings}
          />

          <Cfb27PortalAndMadden53CutdownWebCard
            settings={settings}
            onSaveSettings={onSaveSettings}
          />

          <Cfb27ConferenceRealignmentWebCard
            settings={settings}
            onSaveSettings={onSaveSettings}
          />
        </div>
      )}

      {/* SUB-TAB 2: 16-GAME PS5 SHELF */}
      {subTab === 'shelf' && (
        <div className="space-y-5">
          <Ps5ThirtyMinuteWeeknightPickerWebCard
            settings={settings}
            onSaveSettings={onSaveSettings}
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex p-1 rounded-2xl surface-card flex-wrap gap-1">
              {(
                [
                  ['ALL', `All (${ps5Library.length})`],
                  ['SPORTS', '🏟️ Sports (5)'],
                  ['ACTION_RPG', '🕷️ Story & Open-World (8)'],
                  ['JURASSIC_SIM', '🦖 Jurassic Parks (3)'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setGenreFilter(key)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                    genreFilter === key
                      ? 'bg-forest-800 text-white'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredShelf.map((game) => {
              const isEditing = editingPsGameId === game.id
              return (
                <div
                  key={game.id}
                  className="surface-card rounded-3xl p-5 space-y-3 border border-[var(--border-subtle)]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-gold-600 dark:text-gold-400">
                        {game.franchiseTag}
                      </span>
                      <h3 className="text-base font-extrabold text-[var(--ink-primary)]">
                        {game.title}
                      </h3>
                      {game.modeOrStatBadge && (
                        <div className="text-xs font-semibold text-forest-700 dark:text-gold-300 mt-0.5">
                          {game.modeOrStatBadge}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const idx = PS_STATUS_CYCLE.indexOf(game.playStatus)
                        const nextStatus = PS_STATUS_CYCLE[(idx + 1) % PS_STATUS_CYCLE.length]
                        saveLibrary(
                          ps5Library.map((x) =>
                            x.id === game.id
                              ? {
                                  ...x,
                                  playStatus: nextStatus,
                                  platinumEarned:
                                    nextStatus.includes('Platinum') || x.platinumEarned,
                                }
                              : x
                          )
                        )
                      }}
                      className="px-3 py-1 rounded-full bg-blue-600/15 text-blue-800 dark:text-blue-200 text-[11px] font-extrabold shrink-0 hover:bg-blue-600/25"
                      title="Click to cycle status"
                    >
                      {game.playStatus}
                    </button>
                  </div>

                  {/* Completion Bar + -5% / +5% / Platinum */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>Progress: {game.completionPct}%</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            saveLibrary(
                              ps5Library.map((x) =>
                                x.id === game.id
                                  ? { ...x, completionPct: Math.max(0, x.completionPct - 5) }
                                  : x
                              )
                            )
                          }
                          className="px-2 py-0.5 rounded-lg bg-[var(--surface-muted)] text-[11px] font-bold"
                        >
                          -5%
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            saveLibrary(
                              ps5Library.map((x) =>
                                x.id === game.id
                                  ? { ...x, completionPct: Math.min(100, x.completionPct + 5) }
                                  : x
                              )
                            )
                          }
                          className="px-2 py-0.5 rounded-lg bg-[var(--surface-muted)] text-[11px] font-bold"
                        >
                          +5%
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            saveLibrary(
                              ps5Library.map((x) =>
                                x.id === game.id
                                  ? {
                                      ...x,
                                      platinumEarned: !x.platinumEarned,
                                      playStatus: !x.platinumEarned ? 'Platinum 🏆' : 'Completed',
                                      completionPct: !x.platinumEarned ? 100 : x.completionPct,
                                    }
                                  : x
                              )
                            )
                          }
                          className={`px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold ${
                            game.platinumEarned
                              ? 'bg-gold-500 text-forest-950'
                              : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
                          }`}
                        >
                          🏆 Plat
                        </button>
                      </div>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-blue-600 to-gold-500"
                        style={{ width: `${Math.max(0, Math.min(100, game.completionPct))}%` }}
                      />
                    </div>
                  </div>

                  {!isEditing ? (
                    <div className="flex items-start justify-between gap-2 pt-1">
                      <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                        {game.currentObjectiveNote || 'Tap Edit to log current mission, park rating, or franchise goal.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPsGameId(game.id)
                          setEditBadgeDraft(game.modeOrStatBadge)
                          setEditNoteDraft(game.currentObjectiveNote)
                        }}
                        className="px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] text-[11px] font-bold shrink-0"
                      >
                        Edit
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                      <input
                        type="text"
                        value={editBadgeDraft}
                        onChange={(e) => setEditBadgeDraft(e.target.value)}
                        placeholder="Mode / Park Rating / Franchise tag"
                        className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
                      />
                      <textarea
                        rows={2}
                        value={editNoteDraft}
                        onChange={(e) => setEditNoteDraft(e.target.value)}
                        placeholder="Current objective, collectibles, or save note"
                        className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingPsGameId(null)}
                          className="px-2.5 py-1 rounded-lg text-xs"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await saveLibrary(
                              ps5Library.map((x) =>
                                x.id === game.id
                                  ? {
                                      ...x,
                                      modeOrStatBadge: editBadgeDraft.trim(),
                                      currentObjectiveNote: editNoteDraft.trim(),
                                    }
                                  : x
                              )
                            )
                            setEditingPsGameId(null)
                          }}
                          className="px-3 py-1 rounded-lg bg-forest-800 text-white text-xs font-bold"
                        >
                          Save Note
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {/* Add New PS5 Game Composer */}
          <div className="surface-card rounded-3xl p-5 space-y-3">
            <div className="text-xs font-extrabold uppercase tracking-wider text-gold-600 dark:text-gold-400">
              + Add Another PlayStation Game to Shelf
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <input
                type="text"
                value={newGameTitle}
                onChange={(e) => setNewGameTitle(e.target.value)}
                placeholder="Game Title (e.g. Ghost of Yotei)"
                className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
              />
              <select
                value={newGameGenre}
                onChange={(e) => setNewGameGenre(e.target.value as any)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
              >
                <option value="SPORTS">Sports Rotation</option>
                <option value="ACTION_RPG">Story &amp; Open-World</option>
                <option value="JURASSIC_SIM">Strategy / Park Sim</option>
              </select>
              <input
                type="text"
                value={newGameBadge}
                onChange={(e) => setNewGameBadge(e.target.value)}
                placeholder="Mode / Franchise Note"
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
              />
            </div>
            <button
              type="button"
              onClick={async () => {
                if (!newGameTitle.trim()) return
                await saveLibrary([
                  {
                    id: `ps-custom-${Date.now()}`,
                    title: newGameTitle.trim(),
                    genreGroup: newGameGenre,
                    franchiseTag: 'PS5 Collection',
                    playStatus: 'Now Playing',
                    completionPct: 0,
                    modeOrStatBadge: newGameBadge.trim() || 'PS5 Campaign',
                    currentObjectiveNote: '',
                    platinumEarned: false,
                  },
                  ...ps5Library,
                ])
                setNewGameTitle('')
                setNewGameBadge('')
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
            >
              <Plus className="w-3.5 h-3.5" />
              Add to PS5 Shelf
            </button>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: COUCH & ONLINE H2H RIVALRY SERIES + 2-MINUTE VICTORY KNEEL CALCULATOR */}
      {subTab === 'h2h_clock' && (
        <div className="space-y-6">
          {/* 2-Minute Victory Kneel-Down & Timeout Burn Calculator */}
          <div className="surface-card rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <Clock className="w-5 h-5 text-gold-600 dark:text-gold-400" />
              <div>
                <h2 className="text-lg font-extrabold text-[var(--ink-primary)]">
                  CFB 27 &amp; Madden 27 Victory Kneel-Down &amp; Timeout Burn Lab
                </h2>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Instant 4th-quarter clock math so you never fumble away a late lead when Victory
                  Formation already reaches 0:00.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[var(--ink-secondary)] mb-1">
                  Minutes Left
                </label>
                <input
                  type="number"
                  min={0}
                  max={9}
                  value={clockMin}
                  onChange={(e) => setClockMin(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[var(--ink-secondary)] mb-1">
                  Seconds Left
                </label>
                <input
                  type="number"
                  min={0}
                  max={59}
                  value={clockSec}
                  onChange={(e) =>
                    setClockSec(Math.max(0, Math.min(59, Number(e.target.value) || 0)))
                  }
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[var(--ink-secondary)] mb-1">
                  Opp Timeouts
                </label>
                <div className="flex gap-1">
                  {[0, 1, 2, 3].map((to) => (
                    <button
                      key={to}
                      type="button"
                      onClick={() => setOppTimeouts(to)}
                      className={`flex-1 py-2 rounded-xl text-xs font-extrabold ${
                        oppTimeouts === to
                          ? 'bg-forest-800 text-white'
                          : 'bg-[var(--surface-muted)]'
                      }`}
                    >
                      {to}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[var(--ink-secondary)] mb-1">
                  Current Down
                </label>
                <div className="flex gap-1">
                  {[1, 2, 3].map((dn) => (
                    <button
                      key={dn}
                      type="button"
                      onClick={() => setCurrentDown(dn)}
                      className={`flex-1 py-2 rounded-xl text-xs font-extrabold ${
                        currentDown === dn
                          ? 'bg-forest-800 text-white'
                          : 'bg-[var(--surface-muted)]'
                      }`}
                    >
                      {dn}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[var(--ink-secondary)] mb-1">
                  Play Clock
                </label>
                <div className="flex gap-1">
                  {[40, 25].map((pc) => (
                    <button
                      key={pc}
                      type="button"
                      onClick={() => setPlayClockSec(pc)}
                      className={`flex-1 py-2 rounded-xl text-xs font-extrabold ${
                        playClockSec === pc
                          ? 'bg-forest-800 text-white'
                          : 'bg-[var(--surface-muted)]'
                      }`}
                    >
                      {pc}s
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div
              className={`rounded-2xl p-4 space-y-1 ${
                kneelEval.canKneelOutToZero
                  ? 'bg-emerald-950/90 text-emerald-100 border border-emerald-500/30'
                  : 'bg-amber-950/90 text-amber-100 border border-amber-500/30'
              }`}
            >
              <div className="text-sm font-extrabold">{kneelEval.verdictHeadline}</div>
              <div className="text-xs opacity-90">{kneelEval.detailLine}</div>
            </div>
          </div>

          {/* Couch & Online H2H Rivalry Series */}
          <div className="surface-card rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <Swords className="w-5 h-5 text-blue-500" />
              <div>
                <h2 className="text-lg font-extrabold text-[var(--ink-primary)]">
                  Couch &amp; Online Head-to-Head Rivalry Series
                </h2>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Track running series records vs. Chase on the couch, Danny online in SC, and Road
                  to the CFP / MLB The Show 26 matchups.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {h2hSeries.map((s) => (
                <div key={s.id} className="rounded-2xl bg-[var(--surface-muted)] p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-300">
                        {s.gameTitle}
                      </span>
                      <div className="text-sm font-extrabold">{s.rivalName}</div>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-forest-800 text-gold-300 font-mono text-xs font-extrabold">
                      {s.chadWins} - {s.rivalWins}
                    </span>
                  </div>
                  {s.houseHandicapRule && (
                    <div className="text-[11px] text-[var(--ink-secondary)]">
                      House Rule: {s.houseHandicapRule}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        saveSeries(
                          h2hSeries.map((x) =>
                            x.id === s.id ? { ...x, chadWins: x.chadWins + 1 } : x
                          )
                        )
                      }
                      className="px-3 py-1.5 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
                    >
                      +1 Chad W
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        saveSeries(
                          h2hSeries.map((x) =>
                            x.id === s.id ? { ...x, rivalWins: x.rivalWins + 1 } : x
                          )
                        )
                      }
                      className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-xs font-extrabold"
                    >
                      +1 Rival W
                    </button>
                    {(s.chadWins > 0 || s.rivalWins > 0) && (
                      <button
                        type="button"
                        onClick={() =>
                          saveSeries(
                            h2hSeries.map((x) =>
                              x.id === s.id ? { ...x, chadWins: 0, rivalWins: 0 } : x
                            )
                          )
                        }
                        className="px-2.5 py-1.5 rounded-xl text-[11px] text-[var(--ink-secondary)] hover:text-red-500"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pt-2 border-t border-[var(--border-subtle)]">
              <input
                type="text"
                value={newRivalName}
                onChange={(e) => setNewRivalName(e.target.value)}
                placeholder="Rival / Series (e.g. vs. Chase NHL)"
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
              />
              <select
                value={newRivalGame}
                onChange={(e) => setNewRivalGame(e.target.value)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
              >
                <option value="CFB 27">CFB 27</option>
                <option value="Madden 27">Madden 27</option>
                <option value="MLB The Show 26">MLB The Show 26</option>
                <option value="NBA 2K">NBA 2K</option>
                <option value="EA Sports NHL">EA Sports NHL</option>
              </select>
              <input
                type="text"
                value={newRivalRule}
                onChange={(e) => setNewRivalRule(e.target.value)}
                placeholder="Quarters / Sliders / House Rule"
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!newRivalName.trim()) return
                  await saveSeries([
                    ...h2hSeries,
                    {
                      id: `h2h-${Date.now()}`,
                      rivalName: newRivalName.trim(),
                      gameTitle: newRivalGame,
                      chadWins: 0,
                      rivalWins: 0,
                      lastMatchNote: '',
                      houseHandicapRule: newRivalRule.trim(),
                    },
                  ])
                  setNewRivalName('')
                  setNewRivalRule('')
                }}
                className="px-4 py-2 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
              >
                + Add Rivalry
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 4: PLAYSTATION TROPHY & CHAMPIONSHIP VAULT */}
      {subTab === 'trophies' && (
        <div className="surface-card rounded-3xl p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-gold-500" />
            <div>
              <h2 className="text-lg font-extrabold text-[var(--ink-primary)]">
                PlayStation Championship &amp; Platinum Trophy Vault
              </h2>
              <p className="text-xs text-[var(--ink-secondary)]">
                CFB 27 National Titles, Madden 27 Super Bowls, MLB The Show 26 World Series &amp;
                PS5 Platinum milestones across all 16 games.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {trophyVaultState.trophies.map((t: any) => (
              <div
                key={t.id}
                className="rounded-2xl bg-[var(--surface-muted)] p-3.5 flex items-center justify-between gap-2"
              >
                <div>
                  <div className="text-xs font-extrabold">
                    🏆 {t.gameTag} · {t.seasonYear}: {t.trophyOrBowlTitle}
                  </div>
                  {t.finalRecordOrScore && (
                    <div className="text-[11px] text-[var(--ink-secondary)]">
                      {t.finalRecordOrScore}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onSaveSettings({
                      v59DowntimeTrophyWatchJson: JSON.stringify({
                        ...trophyVaultState,
                        trophies: trophyVaultState.trophies.filter((x: any) => x.id !== t.id),
                      }),
                    })
                  }
                  className="p-1 text-[var(--ink-secondary)] hover:text-red-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <select
              value={trophyGameTag}
              onChange={(e) => setTrophyGameTag(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            >
              <option value="CFB 27">CFB 27</option>
              <option value="Madden 27">Madden 27</option>
              <option value="MLB The Show 26">MLB The Show 26</option>
              <option value="Spider-Man PS5">Spider-Man Trilogy</option>
              <option value="Star Wars Jedi">Star Wars Jedi</option>
              <option value="Hogwarts Legacy">Hogwarts Legacy</option>
              <option value="Watch Dogs">Watch Dogs 2 / 3</option>
              <option value="Jurassic World">Jurassic World Evolution</option>
              <option value="NBA 2K / NHL">NBA 2K / EA NHL</option>
              <option value="PS5 Platinum">PS5 Platinum 🏆</option>
            </select>
            <input
              type="text"
              value={trophyYear}
              onChange={(e) => setTrophyYear(e.target.value)}
              placeholder="Season / Year"
              className="w-32 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={trophyTitle}
              onChange={(e) => setTrophyTitle(e.target.value)}
              placeholder="Championship / Platinum Earned"
              className="flex-1 min-w-[180px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={trophyRecord}
              onChange={(e) => setTrophyRecord(e.target.value)}
              placeholder="Record / Score / 100%"
              className="w-32 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
            <button
              type="button"
              onClick={async () => {
                if (!trophyTitle.trim()) return
                await onSaveSettings({
                  v59DowntimeTrophyWatchJson: JSON.stringify({
                    ...trophyVaultState,
                    trophies: [
                      {
                        id: `trophy-${Date.now()}`,
                        gameTag: trophyGameTag,
                        seasonYear: trophyYear.trim() || 'PS5',
                        trophyOrBowlTitle: trophyTitle.trim(),
                        finalRecordOrScore: trophyRecord.trim(),
                        mvpOrNote: '',
                      },
                      ...trophyVaultState.trophies,
                    ],
                  }),
                })
                setTrophyYear('')
                setTrophyTitle('')
                setTrophyRecord('')
              }}
              className="px-4 py-2 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
            >
              + Add Trophy
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// ============================================================================
// 1. WORK — MONTHLY MILEAGE REIMBURSEMENT AUDIT SHEET CARD
// ============================================================================

export function MonthlyMileageAuditSheetWebCard({
  shifts,
  clinics,
  settings,
}: {
  shifts: Shift[]
  clinics: Clinic[]
  settings: Record<string, string>
}) {
  const defaultMonth = todayIso().slice(0, 7)
  const [yearMonth, setYearMonth] = useState(defaultMonth)

  const ratePerMile = Number(settings.mileageRate || '0.76') || 0.76
  const deductionMiles = Number(settings.mileageDeduction || '6.9') || 6.9

  const report = useMemo(() => {
    const clinicMap = new Map(clinics.map((c) => [c.id, c]))
    const rows: Array<{
      dateIso: string
      kind: 'CLINIC_SHIFT' | 'INTER_OFFICE_HOP'
      description: string
      totalCarMiles: number
      deductionMiles: number
      reimbursableMiles: number
      payoutUsd: number
      isZeroHomeRule: boolean
    }> = []

    let homeRuleZeroShiftCount = 0
    let reimbursableShiftCount = 0

    for (const sh of shifts
      .filter((s) => s.date.startsWith(yearMonth))
      .sort((a, b) => a.date.localeCompare(b.date))) {
      const cName = clinicMap.get(sh.clinic_id)?.name || sh.clinic_id
      const isReimb = !HOME_RULE_ZERO_CLINIC_IDS.has(sh.clinic_id)
      const reimbMi = isReimb ? Math.max(0, sh.round_trip_miles - deductionMiles) : 0
      const usd = Math.round(reimbMi * ratePerMile * 100) / 100
      if (isReimb && reimbMi > 0) reimbursableShiftCount++
      else homeRuleZeroShiftCount++
      rows.push({
        dateIso: sh.date,
        kind: 'CLINIC_SHIFT',
        description: isReimb
          ? `Derm Partners ${cName}`
          : `Derm Partners ${cName} (Berks Home-Rule $0)`,
        totalCarMiles: Math.round(sh.round_trip_miles * 10) / 10,
        deductionMiles: isReimb ? deductionMiles : sh.round_trip_miles,
        reimbursableMiles: Math.round(reimbMi * 10) / 10,
        payoutUsd: usd,
        isZeroHomeRule: !isReimb,
      })
    }

    let interOfficeHopCount = 0
    try {
      const parsed = JSON.parse(settings.v63InterOfficeTransfersJson || 'null')
      const arr = Array.isArray(parsed?.transfers)
        ? parsed.transfers
        : Array.isArray(parsed)
          ? parsed
          : []
      for (const hop of arr.filter((h: any) => String(h.dateIso || '').startsWith(yearMonth))) {
        interOfficeHopCount++
        const fromName = clinicMap.get(hop.fromClinicId)?.name || hop.fromClinicId
        const toName = clinicMap.get(hop.toClinicId)?.name || hop.toClinicId
        const mi = Number(hop.transferMiles || 0)
        rows.push({
          dateIso: hop.dateIso,
          kind: 'INTER_OFFICE_HOP',
          description: `Inter-Office Hop: ${fromName} -> ${toName} (100% Reimbursable)`,
          totalCarMiles: Math.round(mi * 10) / 10,
          deductionMiles: 0,
          reimbursableMiles: Math.round(mi * 10) / 10,
          payoutUsd: Math.round(mi * ratePerMile * 100) / 100,
          isZeroHomeRule: false,
        })
      }
    } catch {
      // ignore
    }

    rows.sort((a, b) => a.dateIso.localeCompare(b.dateIso))
    const totalCarMiles = Math.round(rows.reduce((s, r) => s + r.totalCarMiles, 0) * 10) / 10
    const totalReimbursableMiles =
      Math.round(rows.reduce((s, r) => s + r.reimbursableMiles, 0) * 10) / 10
    const totalTaxFreeReimbursementUsd =
      Math.round(rows.reduce((s, r) => s + r.payoutUsd, 0) * 100) / 100

    return {
      rows,
      totalCarMiles,
      totalReimbursableMiles,
      totalTaxFreeReimbursementUsd,
      homeRuleZeroShiftCount,
      reimbursableShiftCount,
      interOfficeHopCount,
    }
  }, [yearMonth, shifts, clinics, settings.v63InterOfficeTransfersJson, ratePerMile, deductionMiles])

  const downloadCsv = () => {
    const lines = [
      'Date,Type,Location / Hop,Total Car Miles,Base Deduction Miles,Reimbursable Miles,Rate ($/mi),Payout ($)',
      ...report.rows.map(
        (r) =>
          `${r.dateIso},${r.kind},${r.description.replace(/,/g, ' -')},${r.totalCarMiles},${r.deductionMiles},${r.reimbursableMiles},${ratePerMile},${r.payoutUsd.toFixed(2)}`
      ),
      `TOTAL,${yearMonth},${report.reimbursableShiftCount} Travel + ${report.interOfficeHopCount} Hops (${report.homeRuleZeroShiftCount} Home-Rule $0),${report.totalCarMiles},-,${report.totalReimbursableMiles},${ratePerMile},${report.totalTaxFreeReimbursementUsd.toFixed(2)}`,
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `Geist-Mileage-Audit-${yearMonth}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <CollapsibleV66Card
      title="Monthly Mileage Reimbursement Audit Sheet"
      subtitle={`Itemized payroll sheet (-${deductionMiles} mi base deduction · $0 Berks 5-office home rule · 100% $${ratePerMile.toFixed(2)}/mi inter-office hops)`}
      badge={`$${report.totalTaxFreeReimbursementUsd.toFixed(2)}`}
      icon={<FileSpreadsheet className="w-5 h-5" />}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <input
          type="month"
          value={yearMonth}
          onChange={(e) => setYearMonth(e.target.value)}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs font-mono"
        />
        <button
          type="button"
          onClick={downloadCsv}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
        >
          <Download className="w-3.5 h-3.5" />
          Export Payroll CSV
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl bg-[var(--surface-muted)] p-3">
          <div className="text-[11px] text-[var(--ink-secondary)]">Car Odometer Miles</div>
          <div className="text-sm font-extrabold font-mono">{report.totalCarMiles} mi</div>
        </div>
        <div className="rounded-2xl bg-[var(--surface-muted)] p-3">
          <div className="text-[11px] text-[var(--ink-secondary)]">Reimbursable Miles</div>
          <div className="text-sm font-extrabold font-mono">{report.totalReimbursableMiles} mi</div>
        </div>
        <div className="rounded-2xl bg-forest-900 text-gold-300 p-3">
          <div className="text-[11px] opacity-80">Tax-Free Payout</div>
          <div className="text-sm font-extrabold font-mono">
            ${report.totalTaxFreeReimbursementUsd.toFixed(2)}
          </div>
        </div>
      </div>

      {report.rows.length === 0 ? (
        <div className="text-xs text-[var(--ink-secondary)]">
          No shifts or inter-office hops logged for {yearMonth} yet.
        </div>
      ) : (
        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {report.rows.map((r, idx) => (
            <div
              key={`${r.dateIso}-${idx}`}
              className="rounded-2xl bg-[var(--surface-muted)] p-3 flex items-center justify-between gap-2 text-xs"
            >
              <div>
                <div className="font-extrabold">
                  {r.dateIso} · {r.description}
                </div>
                <div className="text-[11px] text-[var(--ink-secondary)]">
                  Car: {r.totalCarMiles} mi · Deduct: {r.deductionMiles} mi · Reimb:{' '}
                  {r.reimbursableMiles} mi
                </div>
              </div>
              <span
                className={`font-mono font-extrabold ${
                  r.isZeroHomeRule ? 'text-[var(--ink-secondary)]' : 'text-emerald-700 dark:text-gold-300'
                }`}
              >
                ${r.payoutUsd.toFixed(2)}
              </span>
            </div>
          ))}
        </div>
      )}
    </CollapsibleV66Card>
  )
}

// ============================================================================
// 2. WORK (ZERO-PHI) — TOPICAL STEROID POTENCY CLASS I–VII & VEHICLE POCKET CARD
// ============================================================================

const STEROID_CLASSES = [
  {
    tier: 'Class I · Super-Potent',
    meds: 'Clobetasol propionate 0.05% (oint/cream/soln/foam) · Halobetasol 0.05% · Betamethasone dipropionate augmented 0.05%',
    zones: 'Thick plaques on palms, soles, scalp, severe psoriasis / lichen simplex flares',
    caution:
      'Avoid face, axilla & groin; typically <=2 consecutive weeks (~50g/wk cap) to prevent atrophy/striae',
  },
  {
    tier: 'Class II · High Potency',
    meds: 'Fluocinonide 0.05% (oint/cream/gel/soln) · Desoximetasone 0.25% · Mometasone furoate 0.1% OINTMENT',
    zones: 'Trunk & extremities stubborn eczematous / psoriatic plaques, Rhus poison ivy',
    caution: 'Ointment vehicle jumps Mometasone 0.1% from Class IV (cream) up to Class II!',
  },
  {
    tier: 'Class III · Upper-Mid Potency',
    meds: 'Triamcinolone acetonide 0.5% (oint/cream) · Fluticasone propionate 0.005% oint · Betamethasone valerate 0.1% oint',
    zones: 'Trunk, arms & legs subacute dermatitis flares',
    caution: 'Keep off eyelids, face & intertriginous skin folds',
  },
  {
    tier: 'Class IV · Mid-Strength (Clinic Workhorse)',
    meds: 'Triamcinolone acetonide 0.1% OINTMENT · Mometasone furoate 0.1% cream/lotion · Fluocinolone 0.025% oint',
    zones: 'Everyday trunk & extremity atopic / contact dermatitis',
    caution: '1 lb (454g) Triamcinolone 0.1% jar workhorse for widespread body flares (not face/folds)',
  },
  {
    tier: 'Class V · Lower-Mid Strength',
    meds: 'Triamcinolone acetonide 0.1% CREAM/lotion · Fluticasone propionate 0.05% cream · Hydrocortisone butyrate 0.1%',
    zones: 'Maintenance trunk/extremity flares & pediatric body areas',
    caution: 'Vehicle shift: Triamcinolone 0.1% Cream is Class V vs 0.1% Ointment in Class IV',
  },
  {
    tier: 'Class VI · Mild (Face & Fold Friendly)',
    meds: 'Desonide 0.05% (oint/cream/lotion/foam) · Fluocinolone 0.01% oil/soln (scalp/ear) · Alclometasone 0.05%',
    zones: 'Face, eyelids (short pulse), neck, axilla, groin / intertriginous & pediatric skin',
    caution: 'Go-to prescription mild tier for delicate thin-skin sites',
  },
  {
    tier: 'Class VII · Least Potent (OTC / Gentle)',
    meds: 'Hydrocortisone 2.5% (Rx) & 1% (OTC) cream/oint/lotion',
    zones: 'Infants, facial seborrheic dermatitis, mild intertriginous irritation',
    caution: '1 FTU (fingertip unit ≈ 0.5g) covers 2 adult palm areas',
  },
]

const STEROID_VEHICLES = [
  ['Ointment (Occlusive)', 'Highest penetration & barrier seal; zero alcohol sting on cracked skin.'],
  ['Cream (Emulsion)', 'Balanced cosmetic rub-in for moist/weeping or everyday trunk/extremity skin.'],
  ['Solution / Foam / Gel', 'Hair-bearing scalp, beard & chest — dries clean without matting hair.'],
  ['Lotion / Oil', 'Spreads easily across broad body surface areas or pediatric scalp seb-derm.'],
]

export function TopicalSteroidPotencyPocketWebCard() {
  const [query, setQuery] = useState('')
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return STEROID_CLASSES
    return STEROID_CLASSES.filter(
      (c) =>
        c.tier.toLowerCase().includes(q) ||
        c.meds.toLowerCase().includes(q) ||
        c.zones.toLowerCase().includes(q)
    )
  }, [query])

  return (
    <CollapsibleV66Card
      title="Topical Steroid Potency (Class I–VII) & Vehicle Cheat-Sheet"
      subtitle="Zero-PHI Dermatology CCMA rooming reference · Clobetasol 0.05% (Class I) → Desonide / Hydrocortisone (Class VI–VII)"
      badge="Zero-PHI Derm"
      icon={<Stethoscope className="w-5 h-5" />}
    >
      <div className="relative">
        <Search className="w-4 h-4 text-[var(--ink-secondary)] absolute left-3 top-2.5" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search Clobetasol, Triamcinolone, Desonide, scalp, face, palms..."
          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] pl-9 pr-3 py-2 text-xs"
        />
      </div>

      <div className="space-y-2.5">
        {filtered.map((c) => (
          <div key={c.tier} className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-1">
            <div className="text-xs font-extrabold text-forest-800 dark:text-gold-300">
              {c.tier}
            </div>
            <div className="text-xs font-semibold">{c.meds}</div>
            <div className="text-[11px] text-[var(--ink-secondary)]">Zones: {c.zones}</div>
            <div className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold">
              Note: {c.caution}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[var(--border-subtle)]">
        {STEROID_VEHICLES.map(([v, desc]) => (
          <div key={v} className="rounded-xl bg-[var(--surface-muted)] p-2.5 text-xs">
            <div className="font-extrabold">{v}</div>
            <div className="text-[11px] text-[var(--ink-secondary)]">{desc}</div>
          </div>
        ))}
      </div>
    </CollapsibleV66Card>
  )
}

// ============================================================================
// 3. SCOUTING — KITTATINNY LODGE #5 OA DUES, ORDEAL/BROTHERHOOD & SERVICE CARD
// ============================================================================

interface KittatinnyMemberWeb {
  memberKey: string
  memberName: string
  currentHonor: string
  ordealDateIso: string
  duesPaidThroughYear: number
  lodgeServiceWeekends: number
  notes: string
}

const DEFAULT_KITTATINNY_MEMBERS: KittatinnyMemberWeb[] = [
  {
    memberKey: 'chad',
    memberName: 'Chad (Frontier Commissioner / MBC)',
    currentHonor: 'Brotherhood',
    ordealDateIso: '2024-05-18',
    duesPaidThroughYear: 2027,
    lodgeServiceWeekends: 4,
    notes: 'Kittatinny Lodge #5 flap active · HMSR Beaver Weekend service',
  },
  {
    memberKey: 'aubree',
    memberName: 'Aubree (Star -> Life/Eagle)',
    currentHonor: 'Ordeal',
    ordealDateIso: '2026-09-12',
    duesPaidThroughYear: 2027,
    lodgeServiceWeekends: 2,
    notes: 'Eligible for Brotherhood sealing after 6 months active unit & Lodge #5 dues current',
  },
  {
    memberKey: 'chase',
    memberName: 'Chase (Trail to First Class)',
    currentHonor: 'Candidate / Future',
    ordealDateIso: '',
    duesPaidThroughYear: 2027,
    lodgeServiceWeekends: 0,
    notes: 'Targets First Class rank + 15 camping nights (incl. 1 long-term HMSR week) for OA unit election',
  },
]

function evaluateKittatinnyMemberWeb(m: KittatinnyMemberWeb, todayStr: string) {
  const activeYear = Number(todayStr.slice(0, 4)) || 2027
  const duesOk = m.duesPaidThroughYear >= activeYear
  if (m.currentHonor === 'Brotherhood' || m.currentHonor === 'Vigil') {
    return {
      duesOk,
      statusLine: `✓ ${m.currentHonor} Sealed · ${duesOk ? `Lodge #5 Dues Paid (${m.duesPaidThroughYear})` : `Renew ${activeYear} Kittatinny #5 Dues`}`,
    }
  }
  if (m.currentHonor === 'Ordeal') {
    if (!m.ordealDateIso) {
      return {
        duesOk,
        statusLine: 'Set Ordeal induction date to calculate 6-month Brotherhood window',
      }
    }
    const [y, mo, d] = m.ordealDateIso.split('-').map(Number)
    const target = new Date(Date.UTC(y, (mo || 1) - 1 + 6, d || 1))
    const targetIso = target.toISOString().slice(0, 10)
    const diffMs = target.getTime() - new Date(`${todayStr}T00:00:00Z`).getTime()
    const daysLeft = Math.ceil(diffMs / 86_400_000)
    if (daysLeft <= 0 && duesOk) {
      return {
        duesOk,
        statusLine: `🟢 Brotherhood Eligible Now (6+ mos since ${m.ordealDateIso} & Lodge #5 dues current!)`,
      }
    }
    if (daysLeft <= 0 && !duesOk) {
      return {
        duesOk,
        statusLine: `🟡 6-Month Tenure Met — Pay ${activeYear} Kittatinny #5 Dues to seal Brotherhood`,
      }
    }
    return {
      duesOk,
      statusLine: `⏳ Brotherhood Window Opens ${targetIso} (${daysLeft} days left)`,
    }
  }
  return {
    duesOk: true,
    statusLine: 'Future Arrowman Path: First Class + 15 camping nights (1 long-term HMSR camp)',
  }
}

export function KittatinnyLodge5DuesAndBrotherhoodWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const today = todayIso()
  const members = useMemo<KittatinnyMemberWeb[]>(() => {
    try {
      const p = JSON.parse(settings[KITTATINNY_LODGE5_TRACKER_KEY] || 'null')
      const arr = Array.isArray(p?.members) ? p.members : Array.isArray(p) ? p : null
      if (arr && arr.length > 0) return arr
    } catch {
      // ignore
    }
    return DEFAULT_KITTATINNY_MEMBERS
  }, [settings[KITTATINNY_LODGE5_TRACKER_KEY]])

  const saveMembers = async (next: KittatinnyMemberWeb[]) => {
    await onSaveSettings({ [KITTATINNY_LODGE5_TRACKER_KEY]: JSON.stringify({ members: next }) })
  }

  return (
    <CollapsibleV66Card
      title="Kittatinny Lodge #5 · Dues & Brotherhood Countdown"
      subtitle="Hawk Mountain Council #528 · 6-month Ordeal → Brotherhood window, annual Lodge #5 dues & HMSR service weekends (2-way synced)"
      badge="Lodge #5 OA"
      icon={<Compass className="w-5 h-5" />}
    >
      <div className="space-y-3">
        {members.map((m) => {
          const ev = evaluateKittatinnyMemberWeb(m, today)
          return (
            <div key={m.memberKey} className="rounded-2xl bg-[var(--surface-muted)] p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-extrabold">{m.memberName}</div>
                <span className="px-2.5 py-0.5 rounded-full bg-gold-500/20 text-xs font-extrabold">
                  {m.currentHonor}
                </span>
              </div>
              <div className="text-xs font-semibold text-forest-800 dark:text-gold-300">
                {ev.statusLine}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {['Candidate / Future', 'Ordeal', 'Brotherhood', 'Vigil'].map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() =>
                      saveMembers(
                        members.map((x) =>
                          x.memberKey === m.memberKey ? { ...x, currentHonor: h } : x
                        )
                      )
                    }
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                      m.currentHonor === h
                        ? 'bg-forest-800 text-white'
                        : 'border border-[var(--border-subtle)]'
                    }`}
                  >
                    {h}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                <div>
                  <label className="block text-[10px] font-bold text-[var(--ink-secondary)] mb-0.5">
                    Ordeal Induction Date
                  </label>
                  <input
                    type="date"
                    value={m.ordealDateIso}
                    onChange={(e) =>
                      saveMembers(
                        members.map((x) =>
                          x.memberKey === m.memberKey ? { ...x, ordealDateIso: e.target.value } : x
                        )
                      )
                    }
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[var(--ink-secondary)] mb-0.5">
                    Lodge #5 Dues Paid Thru
                  </label>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-xs font-extrabold">{m.duesPaidThroughYear}</span>
                    <button
                      type="button"
                      onClick={() =>
                        saveMembers(
                          members.map((x) =>
                            x.memberKey === m.memberKey
                              ? { ...x, duesPaidThroughYear: x.duesPaidThroughYear - 1 }
                              : x
                          )
                        )
                      }
                      className="px-2 py-0.5 rounded-lg border border-[var(--border-subtle)] text-xs"
                    >
                      -1
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        saveMembers(
                          members.map((x) =>
                            x.memberKey === m.memberKey
                              ? { ...x, duesPaidThroughYear: x.duesPaidThroughYear + 1 }
                              : x
                          )
                        )
                      }
                      className="px-2 py-0.5 rounded-lg bg-forest-800 text-white text-xs font-bold"
                    >
                      +1 Yr
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[var(--ink-secondary)] mb-0.5">
                    HMSR Service Weekends
                  </label>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-xs font-extrabold">
                      {m.lodgeServiceWeekends}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        saveMembers(
                          members.map((x) =>
                            x.memberKey === m.memberKey
                              ? {
                                  ...x,
                                  lodgeServiceWeekends: Math.max(0, x.lodgeServiceWeekends - 1),
                                }
                              : x
                          )
                        )
                      }
                      className="px-2 py-0.5 rounded-lg border border-[var(--border-subtle)] text-xs"
                    >
                      -1
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        saveMembers(
                          members.map((x) =>
                            x.memberKey === m.memberKey
                              ? { ...x, lodgeServiceWeekends: x.lodgeServiceWeekends + 1 }
                              : x
                          )
                        )
                      }
                      className="px-2 py-0.5 rounded-lg border border-[var(--border-subtle)] text-xs"
                    >
                      +1
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </CollapsibleV66Card>
  )
}

// ============================================================================
// 4. SCOUTING — EAGLE & RANK BOARD OF REVIEW INTERACTIVE MOCK-QUESTION DECK
// ============================================================================

interface BorMockCardWeb {
  id: string
  category: string
  questionPrompt: string
  coachingTip: string
  aubreeStars: number
  chaseStars: number
}

const DEFAULT_BOR_DECK: BorMockCardWeb[] = [
  {
    id: 'bor-1',
    category: 'Scout Oath & Law',
    questionPrompt:
      'Which point of the Scout Law means the most to you in school or at home right now, and can you share a real example?',
    coachingTip:
      'Pick 1 specific point (e.g. Helpful, Loyal, Brave) and tell a 30-second real story — concrete beats generic!',
    aubreeStars: 4,
    chaseStars: 4,
  },
  {
    id: 'bor-2',
    category: 'Leadership & POR',
    questionPrompt:
      "Tell us about a time during your Position of Responsibility when a patrol or troop plan didn't go smoothly. How did you adjust?",
    coachingTip:
      'Board members love hearing calm problem-solving & EDGE teaching rather than blaming younger Scouts.',
    aubreeStars: 4,
    chaseStars: 3,
  },
  {
    id: 'bor-3',
    category: 'Service & Eagle Project',
    questionPrompt:
      'How did your service hours (or Eagle Service Project planning) show leadership of others rather than just doing the work yourself?',
    coachingTip:
      'Highlight delegating crews, safety briefings, communicating with the beneficiary & thanking volunteers.',
    aubreeStars: 3,
    chaseStars: 3,
  },
  {
    id: 'bor-4',
    category: 'Outdoor & Badges',
    questionPrompt:
      'What was your toughest campout or merit badge in Hawk Mountain Council, and what skill stuck with you afterward?',
    coachingTip:
      'Mention weather resilience (rain/cold at HMSR), First Aid/Cooking/Camping prep, and helping a younger Scout.',
    aubreeStars: 5,
    chaseStars: 4,
  },
  {
    id: 'bor-5',
    category: 'Scout Oath & Law',
    questionPrompt:
      "What does 'Do Your Best' and 'Be Prepared' look like for you over the next year on your trail toward Eagle?",
    coachingTip:
      'Name your next concrete target rank, 2 upcoming Eagle-required badges, and your target Court of Honor season.',
    aubreeStars: 4,
    chaseStars: 3,
  },
  {
    id: 'bor-6',
    category: 'Service & Eagle Project',
    questionPrompt:
      'If you could add a 13th point to the Scout Law, what word would you add and why?',
    coachingTip:
      'Classic BOR favorite! (e.g. Resilient, Patient, Inclusive) — explain how it connects to the existing 12 points.',
    aubreeStars: 3,
    chaseStars: 3,
  },
]

export function EagleBorMockDeckWebCard({
  selectedKid,
  settings,
  onSaveSettings,
}: {
  selectedKid: 'aubree' | 'chase'
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const deck = useMemo<BorMockCardWeb[]>(() => {
    try {
      const p = JSON.parse(settings[EAGLE_BOR_MOCK_DECK_KEY] || 'null')
      const arr = Array.isArray(p?.cards) ? p.cards : Array.isArray(p) ? p : null
      if (arr && arr.length > 0) return arr
    } catch {
      // ignore
    }
    return DEFAULT_BOR_DECK
  }, [settings[EAGLE_BOR_MOCK_DECK_KEY]])

  const [cardIndex, setCardIndex] = useState(0)
  const [showTip, setShowTip] = useState(true)
  const [newQuestion, setNewQuestion] = useState('')
  const [newTip, setNewTip] = useState('')

  const activeCard = deck[cardIndex % deck.length] || deck[0]
  const avgStars =
    Math.round(
      (deck.reduce(
        (s, c) => s + (selectedKid === 'aubree' ? c.aubreeStars : c.chaseStars),
        0
      ) /
        Math.max(1, deck.length)) *
        10
    ) / 10

  const saveDeck = async (next: BorMockCardWeb[]) => {
    await onSaveSettings({ [EAGLE_BOR_MOCK_DECK_KEY]: JSON.stringify({ cards: next }) })
  }

  return (
    <CollapsibleV66Card
      title="Interactive Eagle & Rank Board of Review Mock Deck"
      subtitle="Practice car-ride & dinner-table BOR flashcards with 1–5★ confidence ratings synced 2-way with Alyssa"
      badge={`${avgStars}★ ${selectedKid === 'aubree' ? 'Aubree' : 'Chase'}`}
      icon={<Award className="w-5 h-5" />}
    >
      {activeCard && (
        <div className="rounded-2xl bg-[var(--surface-muted)] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-gold-600 dark:text-gold-400">
              Card {(cardIndex % deck.length) + 1} of {deck.length} · {activeCard.category}
            </span>
            <button
              type="button"
              onClick={() => setCardIndex((prev) => (prev + 1) % deck.length)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-forest-800 text-white text-xs font-bold"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Next Question
            </button>
          </div>

          <div className="text-sm font-extrabold leading-relaxed">{activeCard.questionPrompt}</div>

          {showTip && activeCard.coachingTip && (
            <div className="rounded-xl bg-[var(--surface-card)] p-3 text-xs text-[var(--ink-secondary)]">
              💡 <strong>Coaching Tip:</strong> {activeCard.coachingTip}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowTip((v) => !v)}
              className="text-xs font-bold text-forest-700 dark:text-gold-300"
            >
              {showTip ? 'Hide Tip' : 'Show Coaching Tip'}
            </button>
            <div className="flex items-center gap-1">
              <span className="text-xs font-bold mr-1">
                {selectedKid === 'aubree' ? 'Aubree' : 'Chase'} Confidence:
              </span>
              {[1, 2, 3, 4, 5].map((st) => {
                const currentStars =
                  selectedKid === 'aubree' ? activeCard.aubreeStars : activeCard.chaseStars
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() =>
                      saveDeck(
                        deck.map((c) =>
                          c.id === activeCard.id
                            ? selectedKid === 'aubree'
                              ? { ...c, aubreeStars: st }
                              : { ...c, chaseStars: st }
                            : c
                        )
                      )
                    }
                    className={`p-1 rounded ${
                      st <= currentStars ? 'text-gold-500' : 'text-[var(--ink-secondary)] opacity-40'
                    }`}
                  >
                    <Star className="w-4 h-4 fill-current" />
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[var(--border-subtle)]">
        <input
          type="text"
          value={newQuestion}
          onChange={(e) => setNewQuestion(e.target.value)}
          placeholder="Add custom BOR mock question..."
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
        />
        <input
          type="text"
          value={newTip}
          onChange={(e) => setNewTip(e.target.value)}
          placeholder="Coaching tip / reminder..."
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
        />
        <button
          type="button"
          onClick={async () => {
            if (!newQuestion.trim()) return
            await saveDeck([
              ...deck,
              {
                id: `bor-${Date.now()}`,
                category: 'Custom BOR Prep',
                questionPrompt: newQuestion.trim(),
                coachingTip: newTip.trim(),
                aubreeStars: 3,
                chaseStars: 3,
              },
            ])
            setNewQuestion('')
            setNewTip('')
          }}
          className="px-3.5 py-1.5 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
        >
          + Add BOR Card
        </button>
      </div>
    </CollapsibleV66Card>
  )
}

// ============================================================================
// 5A. DRIVING — DUAL-KIA 30K / 60K / 90K / 100K / 120K FACTORY PREDICTOR
// ============================================================================

export function KiaFactoryMilestonePredictorWebCard({
  vehicles,
  activeVehicleId,
}: {
  vehicles: Vehicle[]
  activeVehicleId: string
}) {
  const [selectedId, setSelectedId] = useState(activeVehicleId || 'kia-2023')
  const vehicle = vehicles.find((v) => v.id === selectedId) || vehicles[0]

  const rows = useMemo(() => {
    if (!vehicle) return []
    const is2023 = vehicle.id === 'kia-2023' || vehicle.year >= 2020
    const odo = Math.max(0, vehicle.odometer || 0)
    const specs: Array<[number, string, string]> = [
      [
        30_000,
        '30,000-Mile Factory Service',
        `Brake fluid exchange · Engine air (${is2023 ? '28113-F2000' : '28113-B2000'}) & cabin filter · Fuel additive & pad thickness inspect`,
      ],
      [
        60_000,
        '60,000-Mile Major Drivetrain Service',
        `${is2023 ? 'IVT fluid inspect/exchange (severe PA hills/commute)' : '6-Speed AT fluid service'} · Drive belt inspect · Brake fluid flush & battery load test`,
      ],
      [
        90_000,
        '90,000-Mile Suspension & Brake Overhaul Check',
        'Brake fluid flush · Struts/ball joints/tie-rods check · Engine & cabin air filters · Coolant strength test',
      ],
      [
        100_000,
        '100,000-Mile Spark Plugs & Long-Life Coolant',
        'Replace 4x Iridium spark plugs · Engine coolant flush & replace · PCV valve & serpentine drive belt',
      ],
      [
        120_000,
        '120,000-Mile High-Mileage Reliability Service',
        `${is2023 ? 'IVT transmission fluid service' : 'AT fluid exchange'} · Brake fluid · Wheel bearings & suspension bushings`,
      ],
    ]
    return specs.map(([targetMi, title, items]) => {
      const rem = targetMi - odo
      const badge =
        odo >= targetMi + 2500
          ? 'PASSED ✓'
          : rem <= 3000
            ? `DUE WINDOW (${Math.max(0, rem).toLocaleString()} mi)`
            : `${rem.toLocaleString()} mi away`
      return { targetMi, title, items, rem, badge }
    })
  }, [vehicle])

  return (
    <CollapsibleV66Card
      title="Dual-Kia 30k / 60k / 90k / 100k / 120k Factory Service Predictor"
      subtitle="Live odometer countdowns to major IVT/6AT fluid, spark plug, coolant & brake fluid factory milestones"
      badge={vehicle ? `${vehicle.odometer.toLocaleString()} mi` : 'Dual-Kia'}
      icon={<Wrench className="w-5 h-5" />}
    >
      <div className="flex flex-wrap gap-1.5">
        {vehicles.map((v) => (
          <button
            key={v.id}
            type="button"
            onClick={() => setSelectedId(v.id)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold ${
              vehicle?.id === v.id
                ? 'bg-forest-800 text-white'
                : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
            }`}
          >
            {v.year} {v.make_model} ({v.odometer.toLocaleString()} mi)
          </button>
        ))}
      </div>

      <div className="space-y-2.5">
        {rows.map((r) => (
          <div key={r.targetMi} className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold">{r.title}</span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                  r.badge.startsWith('DUE')
                    ? 'bg-amber-500/25 text-amber-800 dark:text-amber-300'
                    : 'bg-forest-800/15'
                }`}
              >
                {r.badge}
              </span>
            </div>
            <div className="text-[11px] text-[var(--ink-secondary)]">{r.items}</div>
          </div>
        ))}
      </div>
    </CollapsibleV66Card>
  )
}

// ============================================================================
// 5B. FAMILY — GIFT, BIRTHDAY & ANNIVERSARY VAULT CARD (2-WAY CO-CAPTAIN SYNCED)
// ============================================================================

interface FamilyGiftItemWeb {
  id: string
  personName: string
  occasionTitle: string
  monthDayMmDd: string
  giftIdeaOrSizes: string
  budgetUsd: number
  purchased: boolean
}

const DEFAULT_GIFT_VAULT: FamilyGiftItemWeb[] = [
  {
    id: 'gift-alyssa-1',
    personName: 'Alyssa',
    occasionTitle: 'Anniversary & Birthday Ideas',
    monthDayMmDd: '',
    giftIdeaOrSizes: 'Cozy date-night dinner + favorite coffee/spa/jewelry ideas',
    budgetUsd: 150,
    purchased: false,
  },
  {
    id: 'gift-aubree-1',
    personName: 'Aubree',
    occasionTitle: 'Birthday / Softball & Band Gear',
    monthDayMmDd: '',
    giftIdeaOrSizes: 'Softball bat grip / marching band & camping gear wishlist',
    budgetUsd: 100,
    purchased: false,
  },
  {
    id: 'gift-chase-1',
    personName: 'Chase',
    occasionTitle: 'Birthday / Baseball, Football & PS5',
    monthDayMmDd: '',
    giftIdeaOrSizes: 'Baseball glove / BICYFL cleats / extra PS5 DualSense controller',
    budgetUsd: 100,
    purchased: false,
  },
  {
    id: 'gift-donna-1',
    personName: 'Mom (Donna)',
    occasionTitle: "Mother's Day & Birthday",
    monthDayMmDd: '',
    giftIdeaOrSizes: 'Favorite flowers, framed kids photo & Birdsboro family dinner',
    budgetUsd: 75,
    purchased: false,
  },
]

export function FamilyGiftAndCelebrationVaultWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const today = todayIso()
  const items = useMemo<FamilyGiftItemWeb[]>(() => {
    try {
      const p = JSON.parse(settings[FAMILY_GIFT_VAULT_KEY] || 'null')
      const arr = Array.isArray(p?.gifts) ? p.gifts : Array.isArray(p) ? p : null
      if (arr && arr.length > 0) return arr
    } catch {
      // ignore
    }
    return DEFAULT_GIFT_VAULT
  }, [settings[FAMILY_GIFT_VAULT_KEY]])

  const [personName, setPersonName] = useState('Alyssa')
  const [occasionTitle, setOccasionTitle] = useState('')
  const [monthDayMmDd, setMonthDayMmDd] = useState('')
  const [giftIdeaOrSizes, setGiftIdeaOrSizes] = useState('')
  const [budgetUsd, setBudgetUsd] = useState('75')

  const saveItems = async (next: FamilyGiftItemWeb[]) => {
    await onSaveSettings({ [FAMILY_GIFT_VAULT_KEY]: JSON.stringify({ gifts: next }) })
  }

  const computeCountdown = (mmDd: string) => {
    const clean = (mmDd || '').trim()
    const [m, d] = clean.split('-').map(Number)
    if (!m || !d || m < 1 || m > 12 || d < 1 || d > 31) return 'Anytime Idea'
    const yr = Number(today.slice(0, 4)) || 2027
    let next = new Date(Date.UTC(yr, m - 1, d))
    const todayUtc = new Date(`${today}T00:00:00Z`)
    if (next.getTime() < todayUtc.getTime()) {
      next = new Date(Date.UTC(yr + 1, m - 1, d))
    }
    const days = Math.round((next.getTime() - todayUtc.getTime()) / 86_400_000)
    return days === 0 ? '🎉 TODAY!' : `In ${days} days (${next.toISOString().slice(0, 10)})`
  }

  return (
    <CollapsibleV66Card
      title="Family Gift, Birthday & Anniversary Vault"
      subtitle="Shared wishlist ideas, MM-DD celebration countdowns & gift budgets synced 2-way with Alyssa's iPhone 15 Plus"
      badge={`${items.length} ideas`}
      icon={<Gift className="w-5 h-5" />}
    >
      <div className="space-y-2.5">
        {items.map((g) => (
          <div
            key={g.id}
            className="rounded-2xl bg-[var(--surface-muted)] p-3.5 flex flex-wrap items-start justify-between gap-2"
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-extrabold">{g.personName}</span>
                <span className="text-xs text-[var(--ink-secondary)]">· {g.occasionTitle}</span>
                <span className="px-2 py-0.5 rounded-full bg-gold-500/20 text-[10px] font-extrabold">
                  {computeCountdown(g.monthDayMmDd)}
                </span>
              </div>
              <div className="text-xs">{g.giftIdeaOrSizes}</div>
              <div className="text-[11px] font-mono text-[var(--ink-secondary)]">
                Budget: ${Number(g.budgetUsd || 0).toFixed(0)}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={g.monthDayMmDd}
                onChange={(e) =>
                  saveItems(
                    items.map((x) =>
                      x.id === g.id ? { ...x, monthDayMmDd: e.target.value } : x
                    )
                  )
                }
                placeholder="MM-DD"
                className="w-20 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-1 text-[11px] font-mono"
              />
              <button
                type="button"
                onClick={() =>
                  saveItems(
                    items.map((x) => (x.id === g.id ? { ...x, purchased: !x.purchased } : x))
                  )
                }
                className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold ${
                  g.purchased
                    ? 'bg-emerald-700 text-white'
                    : 'border border-[var(--border-subtle)] bg-[var(--surface-card)]'
                }`}
              >
                {g.purchased ? 'Bought ✓' : 'To Buy'}
              </button>
              <button
                type="button"
                onClick={() => saveItems(items.filter((x) => x.id !== g.id))}
                className="p-1 text-[var(--ink-secondary)] hover:text-red-500"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-2 border-t border-[var(--border-subtle)]">
        <select
          value={personName}
          onChange={(e) => setPersonName(e.target.value)}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
        >
          <option value="Alyssa">Alyssa</option>
          <option value="Aubree">Aubree</option>
          <option value="Chase">Chase</option>
          <option value="Mom (Donna)">Mom (Donna)</option>
          <option value="Danny">Danny (SC)</option>
        </select>
        <input
          type="text"
          value={occasionTitle}
          onChange={(e) => setOccasionTitle(e.target.value)}
          placeholder="Occasion (Birthday / Xmas)"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
        />
        <input
          type="text"
          value={monthDayMmDd}
          onChange={(e) => setMonthDayMmDd(e.target.value)}
          placeholder="MM-DD (optional)"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs font-mono"
        />
        <input
          type="text"
          value={giftIdeaOrSizes}
          onChange={(e) => setGiftIdeaOrSizes(e.target.value)}
          placeholder="Gift idea, link, or size"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
        />
        <button
          type="button"
          onClick={async () => {
            if (!giftIdeaOrSizes.trim()) return
            await saveItems([
              {
                id: `gift-${Date.now()}`,
                personName,
                occasionTitle: occasionTitle.trim() || 'Gift Idea',
                monthDayMmDd: monthDayMmDd.trim(),
                giftIdeaOrSizes: giftIdeaOrSizes.trim(),
                budgetUsd: Number(budgetUsd) || 50,
                purchased: false,
              },
              ...items,
            ])
            setOccasionTitle('')
            setMonthDayMmDd('')
            setGiftIdeaOrSizes('')
            setBudgetUsd('75')
          }}
          className="px-3.5 py-1.5 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
        >
          + Add Idea
        </button>
      </div>
    </CollapsibleV66Card>
  )
}

// ============================================================================
// 6. ANDROID AUTO MIRROR (PHASE 4) — PARKED CLINIC ARRIVAL & TIME-CLOCK HANDOFF
// ============================================================================

export function AndroidAutoParkedArrivalHandoffWebCard({
  clinics,
  shifts,
  timeEntries,
  settings,
  onSaveSettings,
}: {
  clinics: Clinic[]
  shifts: Shift[]
  timeEntries: TimeEntry[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const today = todayIso()
  const activeEntry = timeEntries.find((e) => isTimeEntryActive(e))
  const todayShift = shifts.find((s) => s.date === today)

  const state = useMemo(() => {
    try {
      const p = JSON.parse(settings[PARKED_CLINIC_HANDOFF_KEY] || 'null')
      if (p) return p
    } catch {
      // ignore
    }
    return {
      lastDateIso: '',
      clinicId: todayShift?.clinic_id || 'exeter',
      clinicName:
        clinics.find((c) => c.id === (todayShift?.clinic_id || 'exeter'))?.name || 'Exeter',
      parkedTime12h: '',
      departedTime12h: '',
      lotBayNote: 'Front Staff Lot',
      lastActionType: '',
    }
  }, [settings[PARKED_CLINIC_HANDOFF_KEY], todayShift, clinics])

  const [selectedClinicId, setSelectedClinicId] = useState(
    activeEntry?.clinic_id || todayShift?.clinic_id || state.clinicId || 'exeter'
  )
  const [lotBayNote, setLotBayNote] = useState(state.lotBayNote || 'Front Staff Lot')

  const targetClinic = clinics.find((c) => c.id === selectedClinicId) || clinics[0]

  const stampHandoff = async (actionType: 'ARRIVED_AND_CLOCKED_IN' | 'CLOCKED_OUT_HEADING_HOME') => {
    const now12h = new Date().toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    })
    await onSaveSettings({
      [PARKED_CLINIC_HANDOFF_KEY]: JSON.stringify({
        lastDateIso: today,
        clinicId: selectedClinicId,
        clinicName: targetClinic?.name || selectedClinicId,
        parkedTime12h:
          actionType === 'ARRIVED_AND_CLOCKED_IN' ? now12h : state.parkedTime12h || '',
        departedTime12h:
          actionType === 'CLOCKED_OUT_HEADING_HOME' ? now12h : state.departedTime12h || '',
        lotBayNote: lotBayNote.trim() || 'Front Staff Lot',
        lastActionType: actionType,
      }),
    })
  }

  return (
    <CollapsibleV66Card
      title='Android Auto Mirror (Phase 4) · Parked Clinic Arrival & 1-Tap Time-Clock Handoff'
      subtitle='2023 Kia Soul 10.25" MediaBrowserServiceCompat (<uses name="media" /> sideload-safe) · 1-tap parked lot stamp, Watch sync & Birdsboro drive-home handoff'
      badge="Auto Phase 4"
      icon={<Car className="w-5 h-5" />}
    >
      <div className="rounded-2xl bg-slate-950 text-white p-4 space-y-2 border border-emerald-500/30">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-300">
            2023 KIA SOUL 10.25&quot; HEAD-UNIT LIVE TILE PREVIEW
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] text-gold-300 font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            MediaBrowserServiceCompat
          </span>
        </div>
        <div className="text-sm font-extrabold">
          {!activeEntry
            ? `🅿️ Parked @ ${targetClinic?.name || 'Clinic'} → Stamp Lot & Clock In`
            : `🏁 Back in Kia @ ${targetClinic?.name || 'Clinic'} → Clock Out & Drive-Home Handoff`}
        </div>
        <div className="text-xs text-slate-300">
          {!activeEntry
            ? `1-tap Kia Soul arrival handoff · Punches clock + syncs Pixel Watch 4${state.lastDateIso === today && state.parkedTime12h ? ` · Parked ${state.parkedTime12h} (${state.lotBayNote})` : ''}`
            : 'Punches out, syncs Pixel Watch 4 & announces Mom Donna corridor errands on the way home to 19508'}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <select
          value={selectedClinicId}
          onChange={(e) => setSelectedClinicId(e.target.value)}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
        >
          {clinics.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.one_way_miles * 2} mi RT)
            </option>
          ))}
        </select>
        <input
          type="text"
          value={lotBayNote}
          onChange={(e) => setLotBayNote(e.target.value)}
          placeholder="Staff Parking Lot / Bay Note"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
        />
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => stampHandoff('ARRIVED_AND_CLOCKED_IN')}
            className="flex-1 px-3 py-2 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
          >
            🅿️ Stamp Arrival
          </button>
          <button
            type="button"
            onClick={() => stampHandoff('CLOCKED_OUT_HEADING_HOME')}
            className="flex-1 px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-xs font-extrabold"
          >
            🏁 Heading 19508
          </button>
        </div>
      </div>
    </CollapsibleV66Card>
  )
}
