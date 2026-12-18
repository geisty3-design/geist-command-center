import type { Clinic, MeritBadge, Shift, TimeEntry } from '../types'
import {
  DEFAULT_DEDUCTION_MILES,
  DEFAULT_RATE_PER_MILE,
  computeReimbursableMiles,
  computeReimbursementDollars,
  decimalHours,
  daysBetween,
  formatDisplayDate,
  isClinicReimbursable,
  isTimeEntryActive,
  netWorkedSeconds,
  parseLocalDate,
  toIsoDate,
  todayIso,
  totalBreakMinutes,
} from './date'

export interface GeoCoord {
  lat: number
  lon: number
}

export const BIRDSBORO_HOME: GeoCoord = { lat: 40.2637, lon: -75.8041 }
export const ARRIVAL_RADIUS_MILES = 0.65
export const DEPARTURE_RADIUS_MILES = 0.85

export const CLINIC_COORDS: Record<string, GeoCoord> = {
  douglassville: { lat: 40.2568, lon: -75.7363 },
  exeter: { lat: 40.3198, lon: -75.8624 },
  pottstown: { lat: 40.2464, lon: -75.6115 },
  wyomissing: { lat: 40.3304, lon: -75.966 },
  'west-lawn': { lat: 40.3248, lon: -75.9955 },
  exton: { lat: 40.044, lon: -75.629 },
  oaks: { lat: 40.1282, lon: -75.4552 },
  kutztown: { lat: 40.5184, lon: -75.7885 },
  'king-of-prussia': { lat: 40.0895, lon: -75.391 },
  'west-chester': { lat: 39.9696, lon: -75.5934 },
  macungie: { lat: 40.5284, lon: -75.5455 },
  lansdale: { lat: 40.2429, lon: -75.2846 },
  'plymouth-meeting': { lat: 40.1065, lon: -75.2804 },
  lancaster: { lat: 40.0548, lon: -76.3578 },
  'bryn-mawr': { lat: 40.0148, lon: -75.3168 },
  roxborough: { lat: 40.0329, lon: -75.2215 },
  whitehall: { lat: 40.6354, lon: -75.4924 },
  schnecksville: { lat: 40.6687, lon: -75.6085 },
  'drexel-hill': { lat: 39.9471, lon: -75.2924 },
  'laurys-station': { lat: 40.7204, lon: -75.529 },
  hatboro: { lat: 40.1807, lon: -75.1074 },
  annville: { lat: 40.3301, lon: -76.5105 },
  'ridley-park': { lat: 39.8821, lon: -75.3249 },
  doylestown: { lat: 40.3282, lon: -75.1077 },
  'south-philly': { lat: 39.9255, lon: -75.1695 },
  'port-richmond': { lat: 39.9885, lon: -75.108 },
  'lexington-park': { lat: 40.0558, lon: -75.0496 },
  nephi: { lat: 40.0835, lon: -75.0265 },
  'bensalem-bristol': { lat: 40.1296, lon: -74.9465 },
  torresdale: { lat: 40.083, lon: -74.985 },
  'bensalem-street': { lat: 40.1068, lon: -74.9498 },
  newtown: { lat: 40.2335, lon: -74.9318 },
  'york-pine-grove': { lat: 39.9315, lon: -76.688 },
  'oxford-valley': { lat: 40.1856, lon: -74.8732 },
  'york-powder-mill': { lat: 39.9225, lon: -76.696 },
  'yardley-floral-vale': { lat: 40.2215, lon: -74.8648 },
  hanover: { lat: 39.8215, lon: -76.981 },
  'east-stroudsburg': { lat: 41.0012, lon: -75.1815 },
  lewisburg: { lat: 40.9645, lon: -76.8844 },
  chambersburg: { lat: 39.9592, lon: -77.6415 },
  'hockessin-de': { lat: 39.7865, lon: -75.6924 },
  'north-wilmington-de': { lat: 39.8065, lon: -75.5468 },
  'newark-de': { lat: 39.6795, lon: -75.7165 },
  'middletown-de': { lat: 39.4495, lon: -75.7168 },
  'dover-governors-de': { lat: 39.1492, lon: -75.5275 },
  'dover-wolf-creek-de': { lat: 39.1725, lon: -75.541 },
  'lewes-de': { lat: 38.7712, lon: -75.1435 },
  'sparks-md': { lat: 39.5315, lon: -76.6525 },
  'westminster-md': { lat: 39.5665, lon: -76.9845 },
  'owings-mills-md': { lat: 39.4205, lon: -76.7805 },
  'catonsville-md': { lat: 39.2721, lon: -76.7318 },
}

export function milesBetween(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 3958.8
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return Math.round(R * c * 100) / 100
}

export interface NearbyClinicMatch {
  clinicId: string
  clinicName: string
  distanceMiles: number
}

export function findNearestClinic(
  lat: number,
  lon: number,
  clinics: Clinic[]
): NearbyClinicMatch | null {
  if (!clinics.length) return null
  let best: NearbyClinicMatch | null = null
  for (const c of clinics) {
    const coord = CLINIC_COORDS[c.id] || BIRDSBORO_HOME
    const dist = milesBetween(lat, lon, coord.lat, coord.lon)
    if (!best || dist < best.distanceMiles) {
      best = { clinicId: c.id, clinicName: c.name, distanceMiles: dist }
    }
  }
  return best
}

export interface PointWeather {
  locationLabel: string
  tempFahrenheit: number
  conditionLabel: string
  windMph: number
  weatherCode: number
}

export interface CommuteWeatherReport {
  homeWeather: PointWeather
  clinicWeather: PointWeather | null
  recommendedExtraBufferMinutes: number
  advisoryText: string
  fetchedAtLabel: string
}

export function decodeWmoWeather(code: number): { label: string; bufferMin: number } {
  if (code === 0) return { label: 'Clear Skies', bufferMin: 0 }
  if (code === 1 || code === 2) return { label: 'Partly Cloudy', bufferMin: 0 }
  if (code === 3) return { label: 'Overcast', bufferMin: 0 }
  if (code === 45 || code === 48) return { label: 'Fog / Low Visibility', bufferMin: 15 }
  if (code >= 51 && code <= 55) return { label: 'Light Drizzle', bufferMin: 5 }
  if (code === 56 || code === 57) return { label: 'Freezing Drizzle', bufferMin: 20 }
  if (code === 61 || code === 63) return { label: 'Rain', bufferMin: 10 }
  if (code === 65) return { label: 'Heavy Rain', bufferMin: 15 }
  if (code === 66 || code === 67) return { label: 'Freezing Rain / Ice', bufferMin: 25 }
  if (code >= 71 && code <= 77) return { label: 'Snow', bufferMin: 20 }
  if (code >= 80 && code <= 82) return { label: 'Rain Showers', bufferMin: 10 }
  if (code === 85 || code === 86) return { label: 'Snow Squalls', bufferMin: 25 }
  if (code >= 95) return { label: 'Thunderstorms', bufferMin: 15 }
  return { label: 'Variable', bufferMin: 0 }
}

async function fetchPointWeather(label: string, coord: GeoCoord): Promise<PointWeather | null> {
  try {
    const res = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${coord.lat}&longitude=${coord.lon}&current=temperature_2m,weather_code,wind_speed_10m&temperature_unit=fahrenheit&wind_speed_unit=mph`
    )
    if (!res.ok) return null
    const json = await res.json()
    const cur = json?.current
    if (!cur) return null
    const code = Number(cur.weather_code || 0)
    return {
      locationLabel: label,
      tempFahrenheit: Math.round(Number(cur.temperature_2m || 55)),
      conditionLabel: decodeWmoWeather(code).label,
      windMph: Math.round(Number(cur.wind_speed_10m || 0)),
      weatherCode: code,
    }
  } catch {
    return null
  }
}

export async function fetchCommuteWeather(
  targetClinicId?: string,
  targetClinicName?: string
): Promise<CommuteWeatherReport | null> {
  const home = await fetchPointWeather('Birdsboro (19508)', BIRDSBORO_HOME)
  if (!home) return null

  const clinicWeather =
    targetClinicId && targetClinicId !== 'admin'
      ? await fetchPointWeather(
          targetClinicName || targetClinicId,
          CLINIC_COORDS[targetClinicId] || BIRDSBORO_HOME
        )
      : null

  const homeBuf = decodeWmoWeather(home.weatherCode).bufferMin
  const clinicBuf = clinicWeather ? decodeWmoWeather(clinicWeather.weatherCode).bufferMin : 0
  const windBuf = home.windMph >= 25 || (clinicWeather?.windMph || 0) >= 25 ? 5 : 0
  const extraBuffer = Math.max(homeBuf, clinicBuf) + windBuf

  const advisoryText =
    extraBuffer >= 20
      ? `Winter / Low-Visibility Alert: Add +${extraBuffer}m buffer on US-422 / PA-100 / US-222.`
      : extraBuffer >= 10
        ? `Wet / Gusty Commute: Add +${extraBuffer}m buffer from Birdsboro (19508).`
        : extraBuffer > 0
          ? `Light Precip / Breeze: Consider +${extraBuffer}m buffer.`
          : 'Clear PA/DE/MD commute conditions — standard Leave-By buffer looks good.'

  return {
    homeWeather: home,
    clinicWeather,
    recommendedExtraBufferMinutes: extraBuffer,
    advisoryText,
    fetchedAtLabel: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
  }
}

export function evaluateCredentialExpiration(expirationIso: string): {
  status: 'valid' | 'due_soon' | 'expired' | 'unset'
  daysLeft: number
  label: string
} {
  if (!expirationIso || !/^\d{4}-\d{2}-\d{2}$/.test(expirationIso.trim())) {
    return { status: 'unset', daysLeft: 0, label: 'Set Exp Date' }
  }
  const daysLeft = daysBetween(todayIso(), expirationIso.trim())
  if (daysLeft < 0) return { status: 'expired', daysLeft, label: `Expired (${Math.abs(daysLeft)}d ago)` }
  if (daysLeft <= 60) return { status: 'due_soon', daysLeft, label: `Renew Soon · ${daysLeft}d` }
  return { status: 'valid', daysLeft, label: `Valid · ${daysLeft}d` }
}

export function buildYptBlueCardMessage(params: {
  scoutName: string
  troop: string
  badge: MeritBadge
  donePrereqs: string[]
  statusLabel: string
}): string {
  const remaining = (params.badge.prerequisites || []).filter(
    (p) => !params.donePrereqs.includes(p)
  )
  const openDates: string[] = []
  const cursor = parseLocalDate(todayIso())
  while (openDates.length < 3) {
    cursor.setDate(cursor.getDate() + 1)
    const dow = cursor.getDay() // Mon=1, Tue=2, Sat=6 are open
    if (dow === 1 || dow === 2 || dow === 6) {
      openDates.push(formatDisplayDate(toIsoDate(cursor)))
    }
  }

  const lines: string[] = [
    `Hi ${params.scoutName}${params.troop ? ` (${params.troop})` : ''} & Parent/Leader,`,
    '',
    `Here is your Scouting America ${params.badge.name} Merit Badge update (Status: ${params.statusLabel}):`,
  ]
  if (params.donePrereqs.length > 0) {
    lines.push('• Completed Prerequisites:')
    params.donePrereqs.forEach((p) => lines.push(`  ✓ ${p}`))
  }
  if (remaining.length > 0) {
    lines.push('• Remaining Prerequisites to Review:')
    remaining.forEach((p) => lines.push(`  ○ ${p}`))
  } else {
    lines.push('• All listed prerequisites are checked off and ready for final sign-off review!')
  }
  lines.push(
    '',
    `Next open Merit Badge counseling days (Mon / Tue / Sat): ${openDates.join(', ')}.`,
    '',
    '(Youth Protection Reminder: Per Scouting America two-deep leadership, please keep a parent/guardian or unit leader copied on all replies.)'
  )
  return lines.join('\n')
}

function csvEscape(raw: string): string {
  const clean = String(raw || '').replace(/"/g, '""')
  return /[,"\n]/.test(clean) ? `"${clean}"` : clean
}

export function buildTimesheetCsv(
  entries: TimeEntry[],
  clinicNameLookup: (clinicId: string) => string,
  nowEpochMs: number = Date.now()
): string {
  const rows = ['Date,Location,Clock In,Clock Out,Break (min),Net Hours,Status,Notes']
  ;[...entries]
    .sort((a, b) => `${a.date}${a.clock_in_time}`.localeCompare(`${b.date}${b.clock_in_time}`))
    .forEach((e) => {
      const sec = netWorkedSeconds(e, nowEpochMs)
      const hrs = decimalHours(sec).toFixed(2)
      const brk = totalBreakMinutes(e, nowEpochMs)
      const active = isTimeEntryActive(e)
      rows.push(
        [
          e.date,
          csvEscape(clinicNameLookup(e.clinic_id)),
          e.clock_in_time,
          active ? 'ACTIVE' : e.clock_out_time,
          String(brk),
          hrs,
          active ? 'ACTIVE' : 'COMPLETED',
          csvEscape(e.notes),
        ].join(',')
      )
    })
  return rows.join('\n')
}

export function buildMileageExpenseCsv(
  shifts: Shift[],
  clinicNameLookup: (clinicId: string) => string,
  deductionMiles: number = DEFAULT_DEDUCTION_MILES,
  ratePerMile: number = DEFAULT_RATE_PER_MILE
): string {
  const rows = [
    'Date,Clinic,Car Round-Trip Miles,Base Deduction,Reimbursable Miles,Rate Per Mile,Reimbursement USD,Policy Rule,Notes',
  ]
  ;[...shifts]
    .sort((a, b) => a.date.localeCompare(b.date))
    .forEach((s) => {
      const eligible = isClinicReimbursable(s.clinic_id)
      const reimbMi = computeReimbursableMiles(s.round_trip_miles, deductionMiles, s.clinic_id)
      const usd = computeReimbursementDollars(s.round_trip_miles, deductionMiles, ratePerMile, s.clinic_id)
      const rule = eligible ? 'Eligible Travel Clinic' : 'Excluded Home Office ($0.00)'
      rows.push(
        [
          s.date,
          csvEscape(clinicNameLookup(s.clinic_id)),
          s.round_trip_miles.toFixed(1),
          eligible ? deductionMiles.toFixed(1) : '0.0',
          reimbMi.toFixed(1),
          ratePerMile.toFixed(2),
          usd.toFixed(2),
          csvEscape(rule),
          csvEscape(s.notes),
        ].join(',')
      )
    })
  return rows.join('\n')
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export function estimateGrossPay(
  regularHours: number,
  overtimeHours: number,
  hourlyRate: number,
  overtimeMultiplier: number = 1.5
): { regularPay: number; overtimePay: number; totalPay: number } {
  if (!hourlyRate || hourlyRate <= 0) return { regularPay: 0, overtimePay: 0, totalPay: 0 }
  const regularPay = Math.round(Math.max(0, regularHours) * hourlyRate * 100) / 100
  const overtimePay = Math.round(Math.max(0, overtimeHours) * hourlyRate * overtimeMultiplier * 100) / 100
  return {
    regularPay,
    overtimePay,
    totalPay: Math.round((regularPay + overtimePay) * 100) / 100,
  }
}
