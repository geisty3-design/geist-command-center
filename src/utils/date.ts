import type { JournalEntry } from '../types'

export const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const

export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

export function toIsoDate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function todayIso(): string {
  return toIsoDate(new Date())
}

export function parseLocalDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function getDayOfWeek(iso: string): number {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return -1
  return parseLocalDate(iso).getDay()
}

export function getWeekDatesMonToSun(anchorIso?: string): { iso: string; dow: number; label: string; dayNum: number }[] {
  const base = anchorIso ? parseLocalDate(anchorIso) : new Date()
  const currentDow = base.getDay()
  const mondayOffset = currentDow === 0 ? -6 : 1 - currentDow
  const monday = new Date(base)
  monday.setDate(base.getDate() + mondayOffset)

  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday)
    d.setDate(monday.getDate() + i)
    return {
      iso: toIsoDate(d),
      dow: d.getDay(),
      label: WEEKDAY_SHORT[d.getDay()],
      dayNum: d.getDate(),
    }
  })
}

export function formatTime12h(time24: string): string {
  if (!time24 || !time24.includes(':')) return time24 || ''
  const [hStr, mStr] = time24.split(':')
  const h = Number(hStr)
  const suffix = h >= 12 ? 'PM' : 'AM'
  const hour12 = h % 12 === 0 ? 12 : h % 12
  return `${hour12}:${mStr} ${suffix}`
}

export function formatDisplayDate(iso: string): string {
  if (!iso) return ''
  const d = parseLocalDate(iso)
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
}

export function computeLeaveByLocal(startTime: string, driveMinutes: number, bufferMinutes: number): string {
  if (!startTime || !startTime.includes(':')) return ''
  const [h, m] = startTime.split(':').map(Number)
  let total = h * 60 + m - driveMinutes - bufferMinutes
  while (total < 0) total += 24 * 60
  const lh = Math.floor(total / 60) % 24
  const lm = total % 60
  return `${String(lh).padStart(2, '0')}:${String(lm).padStart(2, '0')}`
}

export const DEFAULT_DEDUCTION_MILES = 6.9
export const DEFAULT_RATE_PER_MILE = 0.76
export const DEFAULT_HOURLY_RATE_USD = 21.96

export const NON_REIMBURSABLE_CLINIC_IDS = new Set([
  'pottstown',
  'douglassville',
  'exeter',
  'wyomissing',
  'west-lawn',
])

export function isClinicReimbursable(clinicIdOrName?: string): boolean {
  if (!clinicIdOrName) return true
  const norm = clinicIdOrName.trim().toLowerCase()
  if (NON_REIMBURSABLE_CLINIC_IDS.has(norm)) return false
  return !['pottstown', 'douglassville', 'exeter', 'wyomissing', 'west lawn', 'west-lawn'].some(
    (prefix) => norm.startsWith(prefix) || norm === prefix
  )
}

export function computeReimbursableMiles(
  roundTripMiles: number,
  deductionMiles: number = DEFAULT_DEDUCTION_MILES,
  clinicId?: string
): number {
  if (!isClinicReimbursable(clinicId)) return 0
  return Math.max(0, Math.round((roundTripMiles - deductionMiles) * 10) / 10)
}

export function computeReimbursementDollars(
  roundTripMiles: number,
  deductionMiles: number = DEFAULT_DEDUCTION_MILES,
  ratePerMile: number = DEFAULT_RATE_PER_MILE,
  clinicId?: string
): number {
  if (!isClinicReimbursable(clinicId)) return 0
  return Math.round(computeReimbursableMiles(roundTripMiles, deductionMiles, clinicId) * ratePerMile * 100) / 100
}

export function formatUsd(amount: number): string {
  return `$${amount.toFixed(2)}`
}

export function daysBetween(olderIso: string, newerIso: string): number {
  if (!olderIso || !newerIso) return 0
  const a = parseLocalDate(olderIso).getTime()
  const b = parseLocalDate(newerIso).getTime()
  return Math.round((b - a) / (1000 * 60 * 60 * 24))
}

export function computeJournalStreaks(entries: JournalEntry[]): { currentStreak: number; bestStreak: number; uniqueDays: number } {
  const uniqueDates = Array.from(new Set(entries.map((e) => e.entry_date))).sort()
  if (uniqueDates.length === 0) {
    return { currentStreak: 0, bestStreak: 0, uniqueDays: 0 }
  }

  let bestStreak = 1
  let run = 1
  for (let i = 1; i < uniqueDates.length; i++) {
    const diff = daysBetween(uniqueDates[i - 1], uniqueDates[i])
    if (diff === 1) {
      run += 1
      if (run > bestStreak) bestStreak = run
    } else if (diff > 1) {
      run = 1
    }
  }

  const today = todayIso()
  const yesterdayDate = new Date()
  yesterdayDate.setDate(yesterdayDate.getDate() - 1)
  const yesterday = toIsoDate(yesterdayDate)
  const dateSet = new Set(uniqueDates)

  let currentStreak = 0
  let cursor = dateSet.has(today) ? today : dateSet.has(yesterday) ? yesterday : ''
  while (cursor && dateSet.has(cursor)) {
    currentStreak += 1
    const d = parseLocalDate(cursor)
    d.setDate(d.getDate() - 1)
    cursor = toIsoDate(d)
  }

  return { currentStreak, bestStreak, uniqueDays: uniqueDates.length }
}

// ============================================================================
// Dedicated Time Clock & Hours Tracker Math Helpers
// ============================================================================

export function isTimeEntryActive(entry: { clock_out_epoch_ms: number; clock_out_time: string }): boolean {
  return (!entry.clock_out_epoch_ms || entry.clock_out_epoch_ms <= 0) && !entry.clock_out_time
}

export function isTimeEntryOnBreak(entry: {
  clock_out_epoch_ms: number
  clock_out_time: string
  break_start_epoch_ms: number
}): boolean {
  return isTimeEntryActive(entry) && entry.break_start_epoch_ms > 0
}

export function parseDateAndHhMmToEpochMs(dateIso: string, hhMm: string): number {
  const [y, m, d] = (dateIso || todayIso()).split('-').map(Number)
  const [hh, mm] = (hhMm || '08:00').split(':').map(Number)
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0).getTime()
}

export function totalBreakMinutes(
  entry: {
    clock_out_epoch_ms: number
    clock_out_time: string
    break_minutes: number
    break_start_epoch_ms: number
  },
  nowEpochMs: number = Date.now()
): number {
  const ongoing =
    isTimeEntryOnBreak(entry) && nowEpochMs > entry.break_start_epoch_ms
      ? Math.floor((nowEpochMs - entry.break_start_epoch_ms) / 60_000)
      : 0
  return Math.max(0, (entry.break_minutes || 0) + ongoing)
}

export function netWorkedSeconds(
  entry: {
    clock_in_time: string
    clock_out_time: string
    clock_in_epoch_ms: number
    clock_out_epoch_ms: number
    break_minutes: number
    break_start_epoch_ms: number
  },
  nowEpochMs: number = Date.now()
): number {
  const breakSec = Math.max(0, entry.break_minutes || 0) * 60
  if (entry.clock_in_epoch_ms > 0) {
    const endMs =
      entry.clock_out_epoch_ms > 0
        ? entry.clock_out_epoch_ms
        : entry.break_start_epoch_ms > 0
          ? entry.break_start_epoch_ms
          : nowEpochMs
    const grossSec = Math.max(0, Math.floor((endMs - entry.clock_in_epoch_ms) / 1000))
    return Math.max(0, grossSec - breakSec)
  }
  if (entry.clock_in_time && entry.clock_out_time) {
    const [sh, sm] = entry.clock_in_time.split(':').map(Number)
    const [eh, em] = entry.clock_out_time.split(':').map(Number)
    let mins = eh * 60 + em - (sh * 60 + sm)
    if (mins < 0) mins += 24 * 60
    return Math.max(0, mins * 60 - breakSec)
  }
  return 0
}

export function decimalHours(totalSeconds: number): number {
  return Math.round((Math.max(0, totalSeconds) / 3600) * 100) / 100
}

export function formatHhMmSs(totalSeconds: number): string {
  const clean = Math.max(0, Math.floor(totalSeconds))
  const h = Math.floor(clean / 3600)
  const m = Math.floor((clean % 3600) / 60)
  const s = clean % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function formatHoursMinutes(totalSeconds: number): string {
  const totalMin = Math.floor((Math.max(0, totalSeconds) + 30) / 60)
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  return `${h}h ${String(m).padStart(2, '0')}m`
}

export function splitRegularAndOvertimeHours(
  totalHours: number,
  weeklyThresholdHours: number = 40
): { regular: number; overtime: number } {
  const clean = Math.max(0, totalHours)
  const regular = Math.round(Math.min(clean, weeklyThresholdHours) * 100) / 100
  const overtime = Math.round(Math.max(0, clean - weeklyThresholdHours) * 100) / 100
  return { regular, overtime }
}

export function mondayOfWeekIso(dateIso: string): string {
  const base = parseLocalDate(dateIso)
  const dow = base.getDay()
  const offset = dow === 0 ? -6 : 1 - dow
  const mon = new Date(base)
  mon.setDate(base.getDate() + offset)
  return toIsoDate(mon)
}

