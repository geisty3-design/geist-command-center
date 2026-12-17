import type { PhillyTeam } from '../types'

interface EspnTeamEndpoint {
  id: PhillyTeam['id']
  sport: string
  league: string
}

const ENDPOINTS: EspnTeamEndpoint[] = [
  { id: 'phillies', sport: 'baseball', league: 'mlb' },
  { id: 'eagles', sport: 'football', league: 'nfl' },
  { id: 'sixers', sport: 'basketball', league: 'nba' },
  { id: 'flyers', sport: 'hockey', league: 'nhl' },
]

function extractScore(comp: Record<string, unknown>): string {
  const raw = comp.score
  if (raw == null) return '0'
  if (typeof raw === 'object') {
    const obj = raw as Record<string, unknown>
    if (obj.displayValue != null) return String(obj.displayValue)
    if (obj.value != null) return String(Math.round(Number(obj.value)))
  }
  return String(raw)
}

function formatLocalGameTime(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

async function fetchSinglePhillyTeam(
  ep: EspnTeamEndpoint,
  current: PhillyTeam
): Promise<PhillyTeam> {
  const scheduleUrl = `https://site.api.espn.com/apis/site/v2/sports/${ep.sport}/${ep.league}/teams/phi/schedule`
  const teamUrl = `https://site.api.espn.com/apis/site/v2/sports/${ep.sport}/${ep.league}/teams/phi`

  const res = await fetch(scheduleUrl)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const schedJson = await res.json()

  let record = String(schedJson?.team?.recordSummary || '')
  const standing = String(schedJson?.team?.standingSummary || '')

  if (!record) {
    try {
      const tRes = await fetch(teamUrl)
      if (tRes.ok) {
        const tJson = await tRes.json()
        record = String(tJson?.team?.record?.items?.[0]?.summary || '')
      }
    } catch {
      // keep existing record fallback
    }
  }

  const fullRecord =
    record && standing ? `${record} (${standing})` : record || current.record

  const events: Record<string, unknown>[] = Array.isArray(schedJson?.events)
    ? schedJson.events
    : []

  let liveLine = ''
  let lastPostLine = ''
  let nextPreLine = ''

  for (const ev of events) {
    const comps = ev.competitions as Record<string, unknown>[] | undefined
    const comp = comps?.[0]
    if (!comp) continue

    const statusObj = comp.status as Record<string, unknown> | undefined
    const statusType = statusObj?.type as Record<string, unknown> | undefined
    const state = String(statusType?.state || '')
    const shortDetail = String(statusType?.shortDetail || '')
    const competitors = comp.competitors as Record<string, unknown>[] | undefined
    if (!Array.isArray(competitors)) continue

    let phi: Record<string, unknown> | undefined
    let opp: Record<string, unknown> | undefined
    for (const c of competitors) {
      const t = c.team as Record<string, unknown> | undefined
      const abbr = String(t?.abbreviation || '')
      const loc = String(t?.location || '')
      if (abbr.toUpperCase() === 'PHI' || loc.toLowerCase().includes('philadelphia')) {
        phi = c
      } else {
        opp = c
      }
    }
    if (!phi || !opp) continue

    const vsAt = phi.homeAway === 'home' ? 'vs' : '@'
    const oppTeam = opp.team as Record<string, unknown> | undefined
    const oppAbbr = String(oppTeam?.abbreviation || 'OPP')
    const phiScore = extractScore(phi)
    const oppScore = extractScore(opp)

    if (state === 'in') {
      liveLine = `LIVE: PHI ${phiScore} - ${oppAbbr} ${oppScore} (${shortDetail})`
    } else if (state === 'post') {
      const wl = phi.winner === true ? 'W ' : phi.winner === false ? 'L ' : ''
      lastPostLine = `Last: ${wl}${phiScore}-${oppScore} ${vsAt} ${oppAbbr}`
    } else if (state === 'pre' && !nextPreLine) {
      const dateStr = formatLocalGameTime(String(ev.date || ''))
      nextPreLine = `${dateStr || shortDetail} ${vsAt} ${oppAbbr}`.trim()
    }
  }

  return {
    ...current,
    record: fullRecord,
    last_score: liveLine || lastPostLine || current.last_score,
    next_game: nextPreLine || current.next_game,
    updated_at: new Date().toISOString(),
  }
}

export async function fetchLivePhillyTeams(
  existing: PhillyTeam[]
): Promise<{ teams: PhillyTeam[]; syncedCount: number }> {
  const byId = Object.fromEntries(existing.map((t) => [t.id, t]))
  let syncedCount = 0
  const results = await Promise.all(
    ENDPOINTS.map(async (ep) => {
      const cur = byId[ep.id]
      if (!cur) return null
      try {
        const updated = await fetchSinglePhillyTeam(ep, cur)
        syncedCount += 1
        return updated
      } catch {
        return cur
      }
    })
  )

  return {
    teams: results.filter((t): t is PhillyTeam => t !== null),
    syncedCount,
  }
}
