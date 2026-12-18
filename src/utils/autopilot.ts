import { api } from '../api'
import type {
  BootstrapData,
  Clinic,
  FamilyLane,
  MeritBadge,
} from '../types'
import { daysBetween, formatTime12h, getDayOfWeek, todayIso } from './date'
import type { WebGmailThreadItem, WebGoogleCalendarEvent } from './googleMultiAccount'

const CLINIC_CONTEXT_WORDS = [
  'derm',
  'dermatology',
  'dp ',
  'dp-',
  'ccma',
  'clinic',
  'shift',
  'mohs',
  'office',
  'rotation',
  'work:',
  'work -',
]

const MB_CONTEXT_WORDS = [
  'merit badge',
  'mb counseling',
  'mb:',
  'mb -',
  'blue card',
  'counseling:',
  'scout counseling',
]

const COUNCIL_CONTEXT_WORDS = [
  'frontier',
  'roundtable',
  'unit commissioner',
  'commissioner',
  'hawk mountain',
  'camporee',
  'klondike',
  'court of honor',
]

export function detectClinicFromEvent(
  title: string,
  location: string,
  clinics: Clinic[]
): Clinic | undefined {
  const combined = `${title} ${location}`.toLowerCase()
  const hasClinicContext = CLINIC_CONTEXT_WORDS.some((w) => combined.includes(w))
  for (const clinic of clinics) {
    const baseCity = clinic.name.split('(')[0].split('—')[0].trim().toLowerCase()
    const streetToken = (clinic.address || '').split(',')[0].trim().toLowerCase()
    const addrMatch = streetToken.length >= 6 && location.toLowerCase().includes(streetToken)
    const cityMatch = baseCity.length >= 4 && combined.includes(baseCity)
    if (addrMatch || (hasClinicContext && cityMatch)) {
      return clinic
    }
  }
  return undefined
}

export function detectMeritBadgeFromEvent(
  title: string,
  dateIso: string,
  guardrails: BootstrapData['guardrails'],
  badges: MeritBadge[]
): { badge: MeritBadge; scoutName: string } | undefined {
  const dow = getDayOfWeek(dateIso)
  if (dow < 0 || !guardrails[dow]?.allowed) return undefined
  const lower = title.toLowerCase()
  if (!MB_CONTEXT_WORDS.some((w) => lower.includes(w))) return undefined
  const badge = badges.find((b) => lower.includes(b.name.toLowerCase())) || badges[0]
  if (!badge) return undefined

  let scoutName = ''
  if (title.includes('—')) {
    scoutName = title.split('—')[1].split('(')[0].trim()
  } else if (title.includes(' - ')) {
    const parts = title.split(' - ')
    scoutName = parts[parts.length - 1].split('(')[0].trim()
  } else if (lower.includes(' with ')) {
    scoutName = title.slice(lower.indexOf(' with ') + 6).split('(')[0].trim()
  }
  return { badge, scoutName: scoutName || 'Scout Session' }
}

export function detectCouncilFromEvent(
  title: string,
  location: string
): { district: string; roleTag: string } | undefined {
  const combined = `${title} ${location}`.toLowerCase()
  if (!COUNCIL_CONTEXT_WORDS.some((w) => combined.includes(w))) return undefined
  const isFrontier =
    combined.includes('frontier') ||
    combined.includes('roundtable') ||
    combined.includes('commissioner')
  const district = isFrontier ? 'Frontier' : 'Hawk Mountain'
  const roleTag = combined.includes('roundtable')
    ? 'Roundtable'
    : combined.includes('commissioner')
      ? 'Unit Commissioner'
      : 'Council Event'
  return { district, roleTag }
}

export function detectFamilyLaneFromEvent(
  title: string
): { lane: FamilyLane; subtag: string } | undefined {
  const lower = title.toLowerCase()
  if (lower.includes('aubree') || lower.includes('softball') || lower.includes('marching band')) {
    const subtag = lower.includes('softball')
      ? 'Softball'
      : lower.includes('band')
        ? 'Marching Band'
        : 'Aubree'
    return { lane: 'aubree', subtag }
  }
  if (lower.includes('chase') || lower.includes('baseball')) {
    return { lane: 'chase', subtag: lower.includes('baseball') ? 'Baseball' : 'Chase' }
  }
  if (
    lower.includes('bicyfl') ||
    lower.includes('scorekeep') ||
    lower.includes('youth football') ||
    lower.includes('football practice')
  ) {
    return {
      lane: 'football',
      subtag: lower.includes('bicyfl') || lower.includes('scorekeep') ? 'BICYFL Scorekeeping' : 'Youth Football',
    }
  }
  if (lower.includes('donna') || lower.includes("mom's") || lower.includes('for mom')) {
    return { lane: 'donna', subtag: 'Mom Support' }
  }
  if (lower.includes('danny')) {
    return { lane: 'danny', subtag: 'Danny Catch-Up' }
  }
  if (lower.includes('alyssa')) {
    return { lane: 'alyssa', subtag: 'Shared Plan' }
  }
  return undefined
}

function to24hFromMs(ms: number, fallback: string): string {
  if (!ms || ms <= 0) return fallback
  const d = new Date(ms)
  if (Number.isNaN(d.getTime())) return fallback
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function nextDayOfWeekIso(baseIso: string, targetDow: number): string {
  const [y, m, d] = baseIso.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  const diff = (targetDow - dt.getDay() + 7) % 7
  dt.setDate(dt.getDate() + diff)
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
}

export async function runWebAutopilotCycle(
  currentData: BootstrapData,
  googleEvents: WebGoogleCalendarEvent[],
  googleGmail: WebGmailThreadItem[]
): Promise<{ changed: boolean; actions: string[]; refreshedData?: BootstrapData }> {
  const settings = currentData.settings || {}
  const importEnabled = settings.autopilotImportEnabled !== 'false'
  const mileageEnabled = settings.autopilotMileageEnabled !== 'false'
  const routinesEnabled = settings.autopilotRoutinesEnabled !== 'false'
  const activeVehicleId = settings.activeVehicleId || 'kia-2023'

  const today = todayIso()
  const now = new Date()
  const nowHHmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  const actions: string[] = []

  const knownShifts = [...currentData.shifts]
  const knownMb = [...currentData.mbSessions]
  const knownCouncil = [...currentData.councilEvents]
  const knownFamily = [...currentData.familyItems]

  // 1. Auto-Import from Google Calendar & Gmail
  if (importEnabled) {
    for (const ev of googleEvents) {
      if (ev.geistSyncKey) continue
      if (!/^\d{4}-\d{2}-\d{2}$/.test(ev.dateIso)) continue
      if (daysBetween(today, ev.dateIso) < -7) continue

      // A. Clinic Shift
      const clinic = detectClinicFromEvent(ev.title, ev.location, currentData.clinics)
      if (clinic) {
        const exists = knownShifts.some((s) => s.date === ev.dateIso && s.clinic_id === clinic.id)
        if (!exists) {
          const sTime = ev.allDay ? '08:00' : to24hFromMs(ev.startMs, '08:00')
          const eTime = ev.allDay ? '16:30' : to24hFromMs(ev.endMs, '16:30')
          const res = await api.createShift({
            date: ev.dateIso,
            clinic_id: clinic.id,
            start_time: sTime,
            end_time: eTime,
            buffer_minutes: 15,
            vehicle_id: activeVehicleId,
            apply_mileage: false,
            notes: `Auto-imported from Google Calendar (${ev.title})`,
          })
          knownShifts.push(res.shift)
          actions.push(
            `Auto-added ${clinic.name} shift on ${ev.dateIso} (Leave by ${formatTime12h(res.shift.leave_by)})`
          )
        }
        continue
      }

      // B. Merit Badge Session
      const mbMatch = detectMeritBadgeFromEvent(
        ev.title,
        ev.dateIso,
        currentData.guardrails,
        currentData.meritBadges
      )
      if (mbMatch) {
        const sTime = ev.allDay ? '18:30' : to24hFromMs(ev.startMs, '18:30')
        const eTime = ev.allDay ? '19:30' : to24hFromMs(ev.endMs, '19:30')
        const exists = knownMb.some(
          (m) => m.date === ev.dateIso && (m.badge_id === mbMatch.badge.id || m.start_time === sTime)
        )
        if (!exists) {
          const isVirtual =
            ev.location.toLowerCase().includes('zoom') ||
            ev.location.toLowerCase().includes('meet') ||
            ev.title.toLowerCase().includes('virtual')
          const created = await api.createMbSession({
            date: ev.dateIso,
            start_time: sTime,
            end_time: eTime,
            scout_name: mbMatch.scoutName,
            badge_id: mbMatch.badge.id,
            format: isVirtual ? 'Virtual' : 'In-Person',
            location_or_link: ev.location || 'Google Calendar Sync',
            notes: 'Auto-imported from Google Calendar',
          })
          knownMb.push(created)
          actions.push(`Auto-booked ${mbMatch.badge.name} session on ${ev.dateIso}`)
        }
        continue
      }

      // C. Frontier / Council Event
      const councilMatch = detectCouncilFromEvent(ev.title, ev.location)
      if (councilMatch) {
        const exists = knownCouncil.some(
          (c) => c.date === ev.dateIso && c.title.toLowerCase() === ev.title.toLowerCase()
        )
        if (!exists) {
          const sTime = ev.allDay ? '19:00' : to24hFromMs(ev.startMs, '19:00')
          const created = await api.createCouncilEvent({
            title: ev.title,
            date: ev.dateIso,
            time: sTime,
            location: ev.location,
            district: councilMatch.district,
            role_tag: councilMatch.roleTag,
            notes: 'Auto-imported from Google Calendar',
          })
          knownCouncil.push(created)
          actions.push(`Auto-imported [${councilMatch.district}] ${ev.title} on ${ev.dateIso}`)
        }
        continue
      }

      // D. Family & Sports Item
      const famMatch = detectFamilyLaneFromEvent(ev.title)
      if (famMatch) {
        const exists = knownFamily.some(
          (f) => f.due_date === ev.dateIso && f.title.toLowerCase() === ev.title.toLowerCase()
        )
        if (!exists) {
          const created = await api.createFamilyItem({
            lane: famMatch.lane,
            item_type: 'schedule',
            title: ev.title,
            subtag: famMatch.subtag,
            due_date: ev.dateIso,
            notes: ev.location || 'Auto-imported from Google Calendar',
          })
          knownFamily.push(created)
          actions.push(`Auto-added '${ev.title}' to ${famMatch.lane} lane (${ev.dateIso})`)
        }
      }
    }

    // E. Gmail Shift Detection (looks for explicit YYYY-MM-DD shift dates)
    for (const mail of googleGmail) {
      const combined = `${mail.subject} ${mail.snippet}`
      const isoMatch = combined.match(/\b(202\d-\d{2}-\d{2})\b/)
      if (!isoMatch) continue
      const isoDate = isoMatch[1]
      if (isoDate < today) continue
      const clinic = detectClinicFromEvent(mail.subject, mail.snippet, currentData.clinics)
      if (!clinic) continue
      const exists = knownShifts.some((s) => s.date === isoDate && s.clinic_id === clinic.id)
      if (!exists) {
        const res = await api.createShift({
          date: isoDate,
          clinic_id: clinic.id,
          start_time: '08:00',
          end_time: '16:30',
          buffer_minutes: 15,
          vehicle_id: activeVehicleId,
          apply_mileage: false,
          notes: `Auto-detected from Gmail: ${mail.subject}`,
        })
        knownShifts.push(res.shift)
        actions.push(`Auto-detected ${clinic.name} shift on ${isoDate} from Gmail`)
      }
    }
  }

  // 2. Auto-Apply Completed Shift Mileage to Kia Soul Odometer
  if (mileageEnabled) {
    let appliedCount = 0
    let addedMiles = 0
    for (const sh of knownShifts) {
      if (sh.mileage_applied) continue
      const endHHmm = sh.end_time || '16:30'
      const completed = sh.date < today || (sh.date === today && nowHHmm >= endHHmm)
      if (completed) {
        await api.applyShiftMileage(sh.id)
        appliedCount += 1
        addedMiles += Math.round(sh.round_trip_miles)
      }
    }
    if (appliedCount > 0) {
      actions.push(
        `Auto-applied ${addedMiles} mi across ${appliedCount} completed shift(s) to Kia Soul odometer`
      )
    }
  }

  // 3. Weekly Recurring Routines (Wednesday Roundtable + Danny South Carolina Catch-Up)
  if (routinesEnabled) {
    const hasUpcomingRt = knownCouncil.some(
      (c) => c.date >= today && c.title.toLowerCase().includes('roundtable')
    )
    if (!hasUpcomingRt) {
      const nextWed = nextDayOfWeekIso(today, 3)
      const created = await api.createCouncilEvent({
        title: 'Frontier District Roundtable',
        date: nextWed,
        time: '19:00',
        location: 'Frontier District Gathering Hall',
        district: 'Frontier',
        role_tag: 'Roundtable Staff',
        notes: 'Auto-scheduled Wednesday Frontier guardrail routine.',
      })
      knownCouncil.push(created)
      actions.push(`Auto-scheduled Wednesday Frontier District Roundtable (${nextWed})`)
    }

    const lastDanny = settings.dannyLastContact || today
    const cadence = Number(settings.dannyCadenceDays || '7') || 7
    const elapsed = daysBetween(lastDanny, today)
    const hasOpenDanny = knownFamily.some((f) => f.lane === 'danny' && !f.completed)
    if (elapsed >= cadence && !hasOpenDanny) {
      const nextSun = nextDayOfWeekIso(today, 0)
      const created = await api.createFamilyItem({
        lane: 'danny',
        item_type: 'task',
        title: 'Catch up with Danny (South Carolina)',
        subtag: 'Auto-Routine',
        due_date: nextSun,
        notes: `It's been ${elapsed} days since last check-in — quick call or text.`,
      })
      knownFamily.push(created)
      actions.push(`Auto-queued Danny (SC) catch-up reminder for Sunday (${nextSun})`)
    }
  }

  const stamp = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  const settingsPatch: Record<string, string> = {
    lastAutopilotRunLabel: `Autopilot active · Checked ${stamp}`,
  }
  if (actions.length > 0) {
    settingsPatch.lastAutopilotLog = actions.slice(0, 5).join(' • ')
  }
  await api.saveSettings(settingsPatch)

  if (actions.length > 0) {
    const refreshedData = await api.bootstrap()
    return { changed: true, actions, refreshedData }
  }
  return { changed: false, actions: [] }
}
