import { useMemo, useState } from 'react'
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Gamepad2,
  Plus,
  Sliders,
  Target,
  Trash2,
  TrendingUp,
} from 'lucide-react'
import type { Clinic, DowntimeGame, Shift } from '../types'
import { formatTime12h, todayIso } from '../utils/date'

// ============================================================================
// GEIST COMMAND CENTER — CFB 27 & MADDEN 27 GAMEDAY PLAY HUB (v6.5.1)
// 1:1 Google Drive JSON compatible with Android (`Cfb27Madden27GamedayPlayEngine.kt`):
//   1. Live Couch Scoreboard, Box-Score Log & 1-Tap Record + Week Auto-Advancer
//   2. Situational Money-Play Call Sheet & Audibles w/ Live Converted/Stuffed Hit-Rate
//   3. Instant 4th-Down Decision & 2-Point Conversion Chart Assistant
//   4. Heisman / All-Madden Custom Sliders, Quarter Length & House-Rules Locker
//   5. "One-More-Game?" Real-Time Match Duration vs. Tomorrow Clinic Leave-By Check
// ============================================================================

export const CFB27_MADDEN27_PLAY_SUITE_KEY = 'v651Cfb27Madden27PlaySuiteJson'

export interface PlayedFootballMatchLogWeb {
  id: string
  gameKey: 'cfb26' | 'madden26'
  playedDateIso: string
  weekOrStageLabel: string
  opponent: string
  isHome: boolean
  userScore: number
  oppScore: number
  turnoverDiff: number
  standoutPlayerLine: string
}

export interface SituationalMoneyPlayWeb {
  id: string
  gameKey: 'cfb26' | 'madden26'
  situationTag: string
  formation: string
  playName: string
  preSnapReadOrAudible: string
  hitsCount: number
  stuffsCount: number
}

export interface GameSliderAndRulesProfileWeb {
  gameKey: 'cfb26' | 'madden26'
  difficulty: string
  quarterMinutes: number
  accelClockSeconds: number
  offensePlaybook: string
  defensePlaybook: string
  sliderNotes: string
  houseRules: string
}

interface PlaySuiteStateWeb {
  activeGameKey: 'cfb26' | 'madden26'
  matchLogs: PlayedFootballMatchLogWeb[]
  moneyPlays: SituationalMoneyPlayWeb[]
  cfb27Profile: GameSliderAndRulesProfileWeb
  madden27Profile: GameSliderAndRulesProfileWeb
}

const SITUATION_TAGS = [
  ['3RD_SHORT', '3rd & Short / Goal Line'],
  ['3RD_LONG', '3rd & Long / Blitz Beater'],
  ['RED_ZONE', 'Red Zone (Inside 15)'],
  ['TWO_MINUTE', '2-Min Drill / 4th Down'],
  ['DEFENSE_LOCK', '3rd-Down Defense Stop'],
] as const

const DEFAULT_CFB27_PROFILE: GameSliderAndRulesProfileWeb = {
  gameKey: 'cfb26',
  difficulty: 'Heisman',
  quarterMinutes: 8,
  accelClockSeconds: 20,
  offensePlaybook: 'Penn State Multiple / Spread RPO',
  defensePlaybook: '4-2-5 Multiple Press',
  sliderNotes: 'QB Acc 45 · Pass Block 54 · Run Block 50 · INT 35 · Speed Parity 58',
  houseRules: 'Max 3x play-call limit per game · Realistic 4th-down chart · PA/Mid-Atlantic recruiting focus',
}

const DEFAULT_MADDEN27_PROFILE: GameSliderAndRulesProfileWeb = {
  gameKey: 'madden26',
  difficulty: 'All-Madden',
  quarterMinutes: 9,
  accelClockSeconds: 20,
  offensePlaybook: 'Philadelphia Eagles Spread / RPO',
  defensePlaybook: 'Vic Fangio 3-4 / Nickel Match',
  sliderNotes: 'User Pass Block 55 · CPU Pass Reaction 52 · INT 32 · Tackling 48 · Speed Threshold 45',
  houseRules: 'No cheese trade exploits · Realistic cap rollover · Must play division road games live',
}

const DEFAULT_MONEY_PLAYS: SituationalMoneyPlayWeb[] = [
  {
    id: 'play-cfb-mesh',
    gameKey: 'cfb26',
    situationTag: '3RD_SHORT',
    formation: 'Gun Trips TE',
    playName: 'Mesh Spot / RPO Alert Bubble',
    preSnapReadOrAudible: 'Read flat defender: soft box = handoff/bubble; blitz = hit shallow mesh crosser',
    hitsCount: 4,
    stuffsCount: 1,
  },
  {
    id: 'play-cfb-dagger',
    gameKey: 'cfb26',
    situationTag: '3RD_LONG',
    formation: 'Gun Bunch Offset',
    playName: 'Y-Trail / Dagger Seam',
    preSnapReadOrAudible: 'Cover 2 = high-point TE seam; Cover 3/4 = hit backside dig behind cleared-out vertical',
    hitsCount: 3,
    stuffsCount: 1,
  },
  {
    id: 'play-cfb-def',
    gameKey: 'cfb26',
    situationTag: 'DEFENSE_LOCK',
    formation: 'Nickel 3-3 Mint / Over',
    playName: 'Cover 3 Cloud Match (Shade Underneath)',
    preSnapReadOrAudible: 'User weak-side hook LB to jump RPO glance/slant; QB spy vs scramblers',
    hitsCount: 5,
    stuffsCount: 2,
  },
  {
    id: 'play-mad-push',
    gameKey: 'madden26',
    situationTag: '3RD_SHORT',
    formation: 'Gun Wing Slot Offset / Goal Line',
    playName: 'QB Sneak / Inside Zone RPO Peek',
    preSnapReadOrAudible: 'Count box hats: 6 in box = Inside Zone; nickel blitz = RPO slant',
    hitsCount: 5,
    stuffsCount: 1,
  },
  {
    id: 'play-mad-redzone',
    gameKey: 'madden26',
    situationTag: 'RED_ZONE',
    formation: 'Gun Tight Y Off',
    playName: 'Red Zone Scissors / Texas Angle',
    preSnapReadOrAudible: 'RB Texas angle beats man LB; corner route vs Cover 3 flat drop',
    hitsCount: 3,
    stuffsCount: 1,
  },
  {
    id: 'play-mad-def',
    gameKey: 'madden26',
    situationTag: 'DEFENSE_LOCK',
    formation: 'Nickel Over / Dollar 3-2',
    playName: 'Cover 4 Quarters / Double Mable',
    preSnapReadOrAudible: 'Put DE in hard flat vs bunch side & user middle read',
    hitsCount: 4,
    stuffsCount: 1,
  },
]

function parsePlaySuiteState(raw?: string): PlaySuiteStateWeb {
  if (!raw) {
    return {
      activeGameKey: 'cfb26',
      matchLogs: [],
      moneyPlays: DEFAULT_MONEY_PLAYS,
      cfb27Profile: DEFAULT_CFB27_PROFILE,
      madden27Profile: DEFAULT_MADDEN27_PROFILE,
    }
  }
  try {
    const p = JSON.parse(raw)
    return {
      activeGameKey: String(p.activeGameKey || '').includes('madden') ? 'madden26' : 'cfb26',
      matchLogs: Array.isArray(p.matchLogs) ? p.matchLogs : [],
      moneyPlays:
        Array.isArray(p.moneyPlays) && p.moneyPlays.length > 0 ? p.moneyPlays : DEFAULT_MONEY_PLAYS,
      cfb27Profile: { ...DEFAULT_CFB27_PROFILE, ...(p.cfb27Profile || {}) },
      madden27Profile: { ...DEFAULT_MADDEN27_PROFILE, ...(p.madden27Profile || {}) },
    }
  } catch {
    return {
      activeGameKey: 'cfb26',
      matchLogs: [],
      moneyPlays: DEFAULT_MONEY_PLAYS,
      cfb27Profile: DEFAULT_CFB27_PROFILE,
      madden27Profile: DEFAULT_MADDEN27_PROFILE,
    }
  }
}

function applyMatchResultToRecordWeb(
  currentRecord: string,
  userScore: number,
  oppScore: number,
  allowTies: boolean
): string {
  const nums = (currentRecord.match(/\d+/g) || []).map(Number)
  let w = nums[0] || 0
  let l = nums[1] || 0
  let t = nums[2] || 0
  if (userScore > oppScore) w += 1
  else if (userScore < oppScore) l += 1
  else if (allowTies) t += 1
  else w += 1
  return t > 0 ? `${w}-${l}-${t}` : `${w}-${l}`
}

function advanceWeekInSeasonLabelWeb(seasonLabel: string): string {
  return seasonLabel.replace(/(week\s*)(\d+)/i, (_, prefix, num) => `${prefix}${Number(num) + 1}`)
}

function evaluateFourthDownWeb(
  fieldZone: string,
  yardsToGo: number,
  scoreDiff: number,
  isFourthQuarter: boolean
) {
  const ytg = Math.max(1, Math.min(30, yardsToGo))
  let verdict = '🔵 PUNT & PIN DEEP'
  let reason = `4th & ${ytg}: flip field position and trust your 3rd-Down Defense lock.`

  if (
    isFourthQuarter &&
    scoreDiff < 0 &&
    (Math.abs(scoreDiff) > 3 || !['FG_FRINGE', 'RED_ZONE', 'GOAL_LINE'].includes(fieldZone)) &&
    ytg <= 10
  ) {
    verdict = '🟢 GO FOR IT'
    reason = `Trailing late (${scoreDiff}) — punting sacrifices too much win probability on 4th & ${ytg}.`
  } else if (fieldZone === 'GOAL_LINE' && ytg <= 3) {
    verdict = '🟢 GO FOR IT (Goal Line)'
    reason = `4th & ${ytg} inside the 3: TD equity beats 3 pts, and misses pin opponent inside their own 2!`
  } else if (fieldZone === 'MIDFIELD' && ytg <= 4) {
    verdict = "🟢 GO FOR IT (No-Man's Land)"
    reason = `4th & ${ytg} near midfield: punting nets <25 hidden yards; dial up your 3rd & Short Mesh/RPO money play.`
  } else if (fieldZone === 'RED_ZONE' && ytg <= 2) {
    verdict = '🟢 GO FOR IT'
    reason = `4th & ${ytg} in Red Zone: high conversion % to cash in 7 pts instead of settling for 3.`
  } else if (['RED_ZONE', 'FG_FRINGE'].includes(fieldZone) && isFourthQuarter && scoreDiff >= 6 && scoreDiff <= 8) {
    verdict = '🟡 KICK FG (Make 2-Possession Lead)'
    reason = `Pushing a +${scoreDiff} lead to +${scoreDiff + 3} forces opponent into 2 full scoring drives.`
  } else if (['RED_ZONE', 'FG_FRINGE'].includes(fieldZone)) {
    verdict = '🟡 KICK FIELD GOAL'
    reason = `4th & ${ytg} in kicker range: bank the 3 points rather than low-percentage medium/long conversion.`
  }

  const twoPtMap: Record<number, string> = {
    [-2]: '2-PT CHART (After TD @ -2): GO FOR 2 to tie the game!',
    [-5]: '2-PT CHART (After TD @ -5): GO FOR 2 to cut deficit to a 3-pt FG!',
    [-8]: '2-PT CHART (Down 8 after 1st of two TDs): GO FOR 2 now so you know exact 4-down math later!',
    [-9]: '2-PT CHART (After TD @ -9): GO FOR 2 to make it a 1-score game (-7)!',
    [-10]: '2-PT CHART (After TD @ -10): GO FOR 2 to make it a 1-score game (-8)!',
    [1]: '2-PT CHART (Up 1 after TD): GO FOR 2 to push lead to +3 (blocks opponent FG win)!',
    [4]: '2-PT CHART (Up 4 after TD): KICK XP (+5); going for 2 risks staying at +4.',
    [5]: '2-PT CHART (Up 5 after TD): GO FOR 2 to reach +7 (full TD+XP cushion)!',
    [12]: '2-PT CHART (Up 12 after TD): GO FOR 2 to reach +14 (two full TDs)!',
  }
  const twoPt =
    twoPtMap[scoreDiff] ||
    `2-PT CHART (At ${scoreDiff >= 0 ? `+${scoreDiff}` : scoreDiff}): Standard KICK XP (+1) unless chasing late clock math.`

  return { verdict, reason, twoPt }
}

export function Cfb27AndMadden27GamedayPlayWebCard({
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
  const [open, setOpen] = useState(true)
  const [subMode, setSubMode] = useState<'live' | 'calls' | 'chart' | 'sliders'>('live')
  const today = todayIso()

  const suite = useMemo(() => parsePlaySuiteState(settings[CFB27_MADDEN27_PLAY_SUITE_KEY]), [settings])
  const activeKey = suite.activeGameKey
  const isMadden = activeKey === 'madden26'
  const activeProfile = isMadden ? suite.madden27Profile : suite.cfb27Profile
  const activeGameRow = games.find((g) => g.id === activeKey) || games[0]
  const teamLabel = activeGameRow?.team_name || (isMadden ? 'Philadelphia Eagles' : 'Penn State')

  // Live Match Logger state
  const [weekDraft, setWeekDraft] = useState(
    activeGameRow?.season_label?.split('—')[1]?.trim() || 'Week 1'
  )
  const [oppDraft, setOppDraft] = useState('')
  const [isHome, setIsHome] = useState(true)
  const [userScore, setUserScore] = useState(0)
  const [oppScore, setOppScore] = useState(0)
  const [toDiff, setToDiff] = useState(0)
  const [standout, setStandout] = useState('')

  // Money Plays state
  const [situation, setSituation] = useState('3RD_SHORT')
  const [formationDraft, setFormationDraft] = useState('')
  const [playNameDraft, setPlayNameDraft] = useState('')
  const [readDraft, setReadDraft] = useState('')

  // 4th-Down & 2-PT Chart state
  const [zone, setZone] = useState('MIDFIELD')
  const [ytg, setYtg] = useState(3)
  const [margin, setMargin] = useState(-2)
  const [fourthQtr, setFourthQtr] = useState(false)

  // Sliders drafts
  const [diffDraft, setDiffDraft] = useState(activeProfile.difficulty)
  const [qtrDraft, setQtrDraft] = useState(activeProfile.quarterMinutes)
  const [accelDraft, setAccelDraft] = useState(activeProfile.accelClockSeconds)
  const [offPb, setOffPb] = useState(activeProfile.offensePlaybook)
  const [defPb, setDefPb] = useState(activeProfile.defensePlaybook)
  const [slidersTxt, setSlidersTxt] = useState(activeProfile.sliderNotes)
  const [rulesTxt, setRulesTxt] = useState(activeProfile.houseRules)
  const [copiedSliders, setCopiedSliders] = useState(false)

  const saveSuite = async (next: PlaySuiteStateWeb) => {
    await onSaveSettings({ [CFB27_MADDEN27_PLAY_SUITE_KEY]: JSON.stringify(next) })
  }

  const switchGame = async (gk: 'cfb26' | 'madden26') => {
    const prof = gk === 'madden26' ? suite.madden27Profile : suite.cfb27Profile
    setDiffDraft(prof.difficulty)
    setQtrDraft(prof.quarterMinutes)
    setAccelDraft(prof.accelClockSeconds)
    setOffPb(prof.offensePlaybook)
    setDefPb(prof.defensePlaybook)
    setSlidersTxt(prof.sliderNotes)
    setRulesTxt(prof.houseRules)
    await saveSuite({ ...suite, activeGameKey: gk })
  }

  const summary = useMemo(() => {
    const scoped = suite.matchLogs.filter((m) => m.gameKey === activeKey)
    if (scoped.length === 0) return { count: 0, w: 0, l: 0, t: 0, ppg: 0, pa: 0, to: 0, streak: '—' }
    const w = scoped.filter((m) => m.userScore > m.oppScore).length
    const l = scoped.filter((m) => m.userScore < m.oppScore).length
    const t = scoped.filter((m) => m.userScore === m.oppScore).length
    const ppg = Math.round((scoped.reduce((a, m) => a + m.userScore, 0) / scoped.length) * 10) / 10
    const pa = Math.round((scoped.reduce((a, m) => a + m.oppScore, 0) / scoped.length) * 10) / 10
    const to = scoped.reduce((a, m) => a + (m.turnoverDiff || 0), 0)
    const first = scoped[0].userScore > scoped[0].oppScore ? 'W' : scoped[0].userScore < scoped[0].oppScore ? 'L' : 'T'
    let run = 0
    for (const m of scoped) {
      const letter = m.userScore > m.oppScore ? 'W' : m.userScore < m.oppScore ? 'L' : 'T'
      if (letter === first) run++
      else break
    }
    return { count: scoped.length, w, l, t, ppg, pa, to, streak: `${first}${run}` }
  }, [suite.matchLogs, activeKey])

  const oneMoreGameBanner = useMemo(() => {
    const estMin = Math.round(activeProfile.quarterMinutes * (activeProfile.accelClockSeconds <= 15 ? 4.6 : 5.25))
    const now = new Date()
    const finish = new Date(now.getTime() + estMin * 60_000)
    const finHhMm = `${String(finish.getHours()).padStart(2, '0')}:${String(finish.getMinutes()).padStart(2, '0')}`
    const fin12h = formatTime12h(finHhMm)

    const tmr = new Date()
    tmr.setDate(tmr.getDate() + 1)
    const tmrIso = tmr.toISOString().slice(0, 10)
    const tmrShift = shifts.find((s) => s.date === tmrIso)
    if (!tmrShift) {
      return `🟢 Off-Clinic Tomorrow — Fire Up Another Full Game (~${estMin}m · Wraps ~${fin12h})`
    }
    const cName = clinics.find((c) => c.id === tmrShift.clinic_id)?.name || tmrShift.clinic_id
    return `⏳ Full Game Est. ~${estMin}m (Wraps ~${fin12h}) · Tomorrow Clinic: ${cName} (Leave ${formatTime12h(tmrShift.leave_by || '07:00')})`
  }, [activeProfile, shifts, clinics])

  const chartRec = useMemo(
    () => evaluateFourthDownWeb(zone, ytg, margin, fourthQtr),
    [zone, ytg, margin, fourthQtr]
  )

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 sm:p-6 space-y-4 shadow-sm">
      <div
        className="flex items-center justify-between gap-3 cursor-pointer select-none"
        onClick={() => setOpen((v) => !v)}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-forest-800 text-gold-300 flex items-center justify-center shrink-0">
            <Gamepad2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-extrabold text-[var(--ink-primary)] truncate">
              CFB 27 &amp; Madden 27 Gameday Play Hub
            </h3>
            <p className="text-xs text-[var(--ink-secondary)] truncate">
              Live match scoreboard, record/week auto-advancer, money-play call sheet, 4th-down/2-PT chart &amp; sliders
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-gold-500/20 text-forest-900 dark:text-gold-300">
            {summary.count > 0
              ? `${summary.w}-${summary.l} (${summary.streak})`
              : `${activeProfile.difficulty} · ${activeProfile.quarterMinutes}m`}
          </span>
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </div>

      {open && (
        <div className="space-y-4 pt-2 border-t border-[var(--border-subtle)]">
          {/* Game Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex p-1 rounded-2xl surface-muted gap-1">
              <button
                type="button"
                onClick={() => switchGame('cfb26')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                  !isMadden ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
                }`}
              >
                🏈 College Football 27
              </button>
              <button
                type="button"
                onClick={() => switchGame('madden26')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                  isMadden ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
                }`}
              >
                🦅 Madden 27
              </button>
            </div>

            <div className="inline-flex p-1 rounded-2xl surface-muted gap-1 flex-wrap">
              {(
                [
                  ['live', '🎮 Play & Box'],
                  ['calls', '📋 Money Plays'],
                  ['chart', '📊 4th & 2-PT'],
                  ['sliders', '🎚️ Sliders'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setSubMode(k)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                    subMode === k ? 'bg-gold-500 text-forest-950' : 'text-[var(--ink-secondary)]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl px-3.5 py-2.5 bg-[var(--surface-muted)]/60 border border-[var(--border-subtle)] text-xs font-bold">
            {oneMoreGameBanner}
          </div>

          {subMode === 'live' && (
            <div className="space-y-3">
              {summary.count > 0 && (
                <div className="rounded-2xl p-3 bg-[var(--surface-muted)]/40 border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-extrabold">
                    <TrendingUp className="w-3.5 h-3.5 inline mr-1" />
                    Logged Games: {summary.w}-{summary.l}
                    {summary.t > 0 ? `-${summary.t}` : ''} · Streak {summary.streak}
                  </span>
                  <span className="text-[var(--ink-secondary)] font-mono">
                    {summary.ppg} PPG vs {summary.pa} PA · Net TO {summary.to >= 0 ? `+${summary.to}` : summary.to}
                  </span>
                </div>
              )}

              <div className="rounded-2xl p-4 bg-[var(--surface-muted)]/50 border border-[var(--border-subtle)] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-extrabold">
                    {teamLabel} {isHome ? 'vs' : '@'} {oppDraft || 'Opponent'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsHome((v) => !v)}
                    className="px-3 py-1 rounded-full border border-[var(--border-subtle)] text-xs font-bold"
                  >
                    {isHome ? '🏟️ Home' : '✈️ Road'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl bg-[var(--surface-card)] p-3 border border-[var(--border-subtle)] flex items-center justify-between gap-2">
                    <span className="font-mono text-base font-extrabold">YOU: {userScore}</span>
                    <div className="flex gap-1">
                      {[7, 3, 2].map((pts) => (
                        <button
                          key={pts}
                          type="button"
                          onClick={() => setUserScore((s) => s + pts)}
                          className="px-2 py-1 rounded-lg bg-forest-800 text-white text-xs font-bold"
                        >
                          +{pts}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setUserScore((s) => Math.max(0, s - 1))}
                        className="px-2 py-1 rounded-lg border border-[var(--border-subtle)] text-xs font-bold"
                      >
                        -1
                      </button>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[var(--surface-card)] p-3 border border-[var(--border-subtle)] flex items-center justify-between gap-2">
                    <span className="font-mono text-base font-extrabold">OPP: {oppScore}</span>
                    <div className="flex gap-1">
                      {[7, 3, 2].map((pts) => (
                        <button
                          key={pts}
                          type="button"
                          onClick={() => setOppScore((s) => s + pts)}
                          className="px-2 py-1 rounded-lg bg-[var(--surface-muted)] text-xs font-bold"
                        >
                          +{pts}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setOppScore((s) => Math.max(0, s - 1))}
                        className="px-2 py-1 rounded-lg border border-[var(--border-subtle)] text-xs font-bold"
                      >
                        -1
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <input
                    type="text"
                    value={weekDraft}
                    onChange={(e) => setWeekDraft(e.target.value)}
                    placeholder="Week / Bowl / Playoff"
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={oppDraft}
                    onChange={(e) => setOppDraft(e.target.value)}
                    placeholder={isMadden ? 'NFL Opponent' : 'Ranked / School'}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={standout}
                    onChange={(e) => setStandout(e.target.value)}
                    placeholder="MVP / Key Stat Line..."
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
                  />
                  <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs font-bold">
                    <button type="button" onClick={() => setToDiff((v) => v - 1)} className="px-2">
                      -
                    </button>
                    <span>TO {toDiff >= 0 ? `+${toDiff}` : toDiff}</span>
                    <button type="button" onClick={() => setToDiff((v) => v + 1)} className="px-2">
                      +
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const oppClean =
                        oppDraft.trim() || (isMadden ? 'Division Rival' : 'Conference Opponent')
                      const entry: PlayedFootballMatchLogWeb = {
                        id: `match-${Math.random().toString(36).slice(2, 9)}`,
                        gameKey: activeKey,
                        playedDateIso: today,
                        weekOrStageLabel: weekDraft.trim() || 'Week 1',
                        opponent: oppClean,
                        isHome,
                        userScore,
                        oppScore,
                        turnoverDiff: toDiff,
                        standoutPlayerLine: standout.trim(),
                      }
                      await saveSuite({ ...suite, matchLogs: [entry, ...suite.matchLogs] })
                      if (activeGameRow) {
                        const nextRecord = applyMatchResultToRecordWeb(
                          activeGameRow.record || '0-0',
                          userScore,
                          oppScore,
                          isMadden
                        )
                        const nextSeason = advanceWeekInSeasonLabelWeb(
                          activeGameRow.season_label || 'Week 1'
                        )
                        await onSaveGame(activeGameRow.id, {
                          record: nextRecord,
                          season_label: nextSeason,
                        })
                        setWeekDraft(nextSeason.split('—')[1]?.trim() || weekDraft)
                      }
                      setOppDraft('')
                      setUserScore(0)
                      setOppScore(0)
                      setToDiff(0)
                      setStandout('')
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
                  >
                    <Check className="w-3.5 h-3.5 text-gold-300" />
                    Log Final &amp; Auto-Advance Record / Week
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setUserScore(0)
                      setOppScore(0)
                      setToDiff(0)
                    }}
                    className="px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold"
                  >
                    Reset 0-0
                  </button>
                </div>
              </div>

              {suite.matchLogs
                .filter((m) => m.gameKey === activeKey)
                .slice(0, 6)
                .map((m) => {
                  const res = m.userScore > m.oppScore ? '🟢 W' : m.userScore < m.oppScore ? '🔴 L' : '🟡 T'
                  return (
                    <div
                      key={m.id}
                      className="rounded-2xl p-3 border border-[var(--border-subtle)] flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <p className="font-extrabold">
                          {res} {m.userScore}–{m.oppScore} {m.isHome ? 'vs' : '@'} {m.opponent} ({m.weekOrStageLabel})
                        </p>
                        {m.standoutPlayerLine && (
                          <p className="text-[11px] text-[var(--ink-secondary)]">
                            ⭐ {m.standoutPlayerLine} · TO {m.turnoverDiff >= 0 ? `+${m.turnoverDiff}` : m.turnoverDiff}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          saveSuite({
                            ...suite,
                            matchLogs: suite.matchLogs.filter((x) => x.id !== m.id),
                          })
                        }
                        className="p-1 text-[var(--ink-secondary)] hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )
                })}
            </div>
          )}

          {subMode === 'calls' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {SITUATION_TAGS.map(([tag, lbl]) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setSituation(tag)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                      situation === tag
                        ? 'bg-forest-800 text-white'
                        : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {suite.moneyPlays
                  .filter((p) => p.gameKey === activeKey && p.situationTag === situation)
                  .map((p) => {
                    const tot = p.hitsCount + p.stuffsCount
                    const pct = tot ? Math.round((p.hitsCount / tot) * 100) : 0
                    return (
                      <div
                        key={p.id}
                        className="rounded-2xl p-3.5 border border-[var(--border-subtle)] bg-[var(--surface-muted)]/40 space-y-2 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-extrabold">
                              {p.formation} · {p.playName}
                            </p>
                            <p className="text-[11px] text-[var(--ink-secondary)]">{p.preSnapReadOrAudible}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              saveSuite({
                                ...suite,
                                moneyPlays: suite.moneyPlays.filter((x) => x.id !== p.id),
                              })
                            }
                            className="p-1 text-[var(--ink-secondary)] hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span className="font-mono font-bold">
                            Hit Rate: {pct}% ({p.hitsCount}W / {p.stuffsCount}L)
                          </span>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                saveSuite({
                                  ...suite,
                                  moneyPlays: suite.moneyPlays.map((x) =>
                                    x.id === p.id ? { ...x, hitsCount: x.hitsCount + 1 } : x
                                  ),
                                })
                              }
                              className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white font-bold"
                            >
                              ✓ Converted
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                saveSuite({
                                  ...suite,
                                  moneyPlays: suite.moneyPlays.map((x) =>
                                    x.id === p.id ? { ...x, stuffsCount: x.stuffsCount + 1 } : x
                                  ),
                                })
                              }
                              className="px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] font-bold"
                            >
                              ✗ Stuffed
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1">
                <input
                  type="text"
                  value={formationDraft}
                  onChange={(e) => setFormationDraft(e.target.value)}
                  placeholder="Formation (Gun Bunch)"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={playNameDraft}
                  onChange={(e) => setPlayNameDraft(e.target.value)}
                  placeholder="Play Name"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={readDraft}
                  onChange={(e) => setReadDraft(e.target.value)}
                  placeholder="Pre-Snap Read / Hot Route"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!playNameDraft.trim()) return
                    const created: SituationalMoneyPlayWeb = {
                      id: `play-${Math.random().toString(36).slice(2, 8)}`,
                      gameKey: activeKey,
                      situationTag: situation,
                      formation: formationDraft.trim() || 'Shotgun',
                      playName: playNameDraft.trim(),
                      preSnapReadOrAudible: readDraft.trim() || 'Read flat / high-low defender',
                      hitsCount: 0,
                      stuffsCount: 0,
                    }
                    saveSuite({ ...suite, moneyPlays: [created, ...suite.moneyPlays] })
                    setFormationDraft('')
                    setPlayNameDraft('')
                    setReadDraft('')
                  }}
                  className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Money Play
                </button>
              </div>
            </div>
          )}

          {subMode === 'chart' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['OWN_TERRITORY', 'Own Terr (<45)'],
                    ['MIDFIELD', 'Midfield (45–Opp 38)'],
                    ['FG_FRINGE', 'FG Fringe (Opp 37–25)'],
                    ['RED_ZONE', 'Red Zone (Opp 24–4)'],
                    ['GOAL_LINE', 'Goal Line (Opp 3–1)'],
                  ] as const
                ).map(([z, lbl]) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setZone(z)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                      zone === z
                        ? 'bg-forest-800 text-white'
                        : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs font-bold">
                <div className="flex items-center gap-2">
                  <span>4th &amp;</span>
                  <button
                    type="button"
                    onClick={() => setYtg((v) => Math.max(1, v - 1))}
                    className="px-2.5 py-1 rounded-lg border border-[var(--border-subtle)]"
                  >
                    -
                  </button>
                  <span className="font-mono text-sm">{ytg}</span>
                  <button
                    type="button"
                    onClick={() => setYtg((v) => Math.min(20, v + 1))}
                    className="px-2.5 py-1 rounded-lg border border-[var(--border-subtle)]"
                  >
                    +
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <span>Score Margin</span>
                  <button
                    type="button"
                    onClick={() => setMargin((v) => Math.max(-21, v - 1))}
                    className="px-2.5 py-1 rounded-lg border border-[var(--border-subtle)]"
                  >
                    -
                  </button>
                  <span className="font-mono text-sm">{margin >= 0 ? `+${margin}` : margin}</span>
                  <button
                    type="button"
                    onClick={() => setMargin((v) => Math.min(21, v + 1))}
                    className="px-2.5 py-1 rounded-lg border border-[var(--border-subtle)]"
                  >
                    +
                  </button>
                </div>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fourthQtr}
                    onChange={(e) => setFourthQtr(e.target.checked)}
                    className="w-4 h-4 accent-forest-800"
                  />
                  <span>4th Quarter</span>
                </label>
              </div>

              <div className="rounded-2xl p-4 bg-[var(--surface-muted)]/60 border border-[var(--border-subtle)] space-y-2">
                <p className="text-sm sm:text-base font-extrabold flex items-center gap-2">
                  <Target className="w-4 h-4 text-gold-500" />
                  {chartRec.verdict}
                </p>
                <p className="text-xs text-[var(--ink-secondary)]">{chartRec.reason}</p>
                <div className="pt-2 border-t border-[var(--border-subtle)] text-xs font-extrabold">
                  {chartRec.twoPt}
                </div>
              </div>
            </div>
          )}

          {subMode === 'sliders' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                {(isMadden ? ['All-Madden', 'All-Pro', 'Pro'] : ['Heisman', 'All-American', 'Varsity']).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDiffDraft(d)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                      diffDraft === d
                        ? 'bg-forest-800 text-white'
                        : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    <Sliders className="w-3 h-3 inline mr-1" />
                    {d}
                  </button>
                ))}

                <div className="flex items-center gap-1.5 text-xs font-bold ml-auto">
                  <span>Qtr:</span>
                  <input
                    type="number"
                    min={3}
                    max={15}
                    value={qtrDraft}
                    onChange={(e) => setQtrDraft(Math.max(3, Math.min(15, Number(e.target.value) || 8)))}
                    className="w-14 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-1 text-xs font-mono"
                  />
                  <span>min · Accel:</span>
                  <input
                    type="number"
                    min={10}
                    max={25}
                    step={5}
                    value={accelDraft}
                    onChange={(e) => setAccelDraft(Math.max(10, Math.min(25, Number(e.target.value) || 20)))}
                    className="w-14 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-1 text-xs font-mono"
                  />
                  <span>s</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={offPb}
                  onChange={(e) => setOffPb(e.target.value)}
                  placeholder="Offense Playbook"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={defPb}
                  onChange={(e) => setDefPb(e.target.value)}
                  placeholder="Defense Playbook"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
                />
              </div>

              <input
                type="text"
                value={slidersTxt}
                onChange={(e) => setSlidersTxt(e.target.value)}
                placeholder="Custom Sliders (QB Acc, Pass Block, INT, Speed Parity)..."
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={rulesTxt}
                onChange={(e) => setRulesTxt(e.target.value)}
                placeholder="Dynasty / Franchise House Rules..."
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
              />

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const updated: GameSliderAndRulesProfileWeb = {
                      gameKey: activeKey,
                      difficulty: diffDraft,
                      quarterMinutes: qtrDraft,
                      accelClockSeconds: accelDraft,
                      offensePlaybook: offPb.trim(),
                      defensePlaybook: defPb.trim(),
                      sliderNotes: slidersTxt.trim(),
                      houseRules: rulesTxt.trim(),
                    }
                    await saveSuite(
                      isMadden
                        ? { ...suite, madden27Profile: updated }
                        : { ...suite, cfb27Profile: updated }
                    )
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
                >
                  <Check className="w-3.5 h-3.5" /> Save Sliders &amp; Playbooks
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const txt = `${isMadden ? 'Madden 27' : 'College Football 27'} (${diffDraft}, ${qtrDraft}m/${accelDraft}s)\nPlaybooks: ${offPb} | ${defPb}\nSliders: ${slidersTxt}\nHouse Rules: ${rulesTxt}`
                    navigator.clipboard?.writeText(txt)
                    setCopiedSliders(true)
                    setTimeout(() => setCopiedSliders(false), 1800)
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold"
                >
                  {copiedSliders ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedSliders ? 'Copied!' : 'Copy Slider Sheet'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
