import { useEffect, useMemo, useState } from 'react'
import {
  Check,
  Clock,
  Compass,
  Copy,
  Download,
  MapPin,
  Moon,
  Navigation,
  Plus,
  RefreshCw,
  Send,
  Share2,
  Smartphone,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import type {
  BootstrapData,
  Clinic,
  FamilyItem,
  MeritBadge,
  ScoutProgress,
  Shift,
  TimeEntry,
} from '../types'
import {
  DEFAULT_HOURLY_RATE_USD,
  computeLeaveByLocal,
  formatTime12h,
  formatUsd,
  getDayOfWeek,
  netWorkedSeconds,
  todayIso,
} from '../utils/date'
import type { WebGpsDriveTripRecord } from './AlyssaIphone15PlusAndWebGpsSuite'

function getGuardrailForDate(isoDate: string): {
  allowed: boolean
  label: string
  shortLabel: string
} {
  const dow = getDayOfWeek(isoDate)
  switch (dow) {
    case 1:
    case 2:
    case 6:
      return { allowed: true, label: 'Open for Merit Badges', shortLabel: 'MB Open' }
    case 3:
      return { allowed: false, label: 'Frontier District Roundtable', shortLabel: 'Roundtable' }
    case 4:
      return { allowed: false, label: 'Scouts Night', shortLabel: 'Scouts Night' }
    case 5:
      return { allowed: false, label: 'Rest Day', shortLabel: 'Rest Day' }
    default:
      return { allowed: false, label: 'Family Day', shortLabel: 'Family Day' }
  }
}

// ============================================================================
// GEIST COMMAND CENTER v4.2.0 — WEB & ALYSSA iPHONE 15 PLUS CO-CAPTAIN SUITE
// 1:1 Schema-Compatible with Native Pixel Android `Version42CoCaptainEngines.kt`
// ============================================================================

export const ALYSSA_SHORTCUT_AUTO_START_URL =
  'https://geisty3-design.github.io/geist-command-center/?profile=alyssa&vehicle=kia-2016&autogps=start'
export const ALYSSA_SHORTCUT_AUTO_STOP_URL =
  'https://geisty3-design.github.io/geist-command-center/?profile=alyssa&vehicle=kia-2016&autogps=stop'

export type PaRoadConditionId = 'CLEAR' | 'RAIN' | 'CONSTRUCTION' | 'SNOW_ICE'

export const PA_ROAD_CONDITIONS: {
  id: PaRoadConditionId
  label: string
  extraMinutes: number
}[] = [
  { id: 'CLEAR', label: 'Clear PA Roads (+0m)', extraMinutes: 0 },
  { id: 'RAIN', label: 'Rain / Wet 422 & 222 (+10m)', extraMinutes: 10 },
  { id: 'CONSTRUCTION', label: 'PennDOT / Pit-Stop (+12m)', extraMinutes: 12 },
  { id: 'SNOW_ICE', label: 'PA Snow & Ice (+20m)', extraMinutes: 20 },
]

export type PaCorridorId =
  | 'LOCAL_BIRDSBORO'
  | 'US422_WEST'
  | 'US422_EAST'
  | 'US222_NORTH_PA100'
  | 'US222_SOUTH_TURNPIKE'
  | 'PA100_BUCKS_PHILLY'
  | 'DE_US202_SOUTH'
  | 'I180_SUSQUEHANNA'

export const PA_HIGHWAY_CORRIDORS: {
  id: PaCorridorId
  shortLabel: string
  routeSummary: string
}[] = [
  {
    id: 'LOCAL_BIRDSBORO',
    shortLabel: 'Local Birdsboro (19508)',
    routeSummary: 'PA-724 / PA-82 / Birdsboro town stops',
  },
  {
    id: 'US422_WEST',
    shortLabel: 'US-422 West / Reading',
    routeSummary: 'Exeter · Wyomissing · West Lawn · Annville',
  },
  {
    id: 'US422_EAST',
    shortLabel: 'US-422 East / Pottstown',
    routeSummary: 'Douglassville · Pottstown · Oaks · KOP · Exton',
  },
  {
    id: 'US222_NORTH_PA100',
    shortLabel: 'US-222 North / Lehigh',
    routeSummary: 'Kutztown · Macungie · Whitehall · Schnecksville',
  },
  {
    id: 'US222_SOUTH_TURNPIKE',
    shortLabel: 'US-222 South / Turnpike',
    routeSummary: 'Lancaster · York · Hanover · Chambersburg · MD',
  },
  {
    id: 'PA100_BUCKS_PHILLY',
    shortLabel: 'PA-100 / Bucks & Philly',
    routeSummary: 'Lansdale · Hatboro · Doylestown · Newtown · Philly',
  },
  {
    id: 'DE_US202_SOUTH',
    shortLabel: 'PA-10 / US-202 / Delaware',
    routeSummary: 'West Chester · Hockessin · Newark · Wilmington · Dover',
  },
  {
    id: 'I180_SUSQUEHANNA',
    shortLabel: 'I-80 / US-15 Lewisburg',
    routeSummary: 'Lewisburg / Susquehanna Valley',
  },
]

export interface CorridorErrandItem {
  id: string
  forWho: string
  title: string
  storeOrStop: string
  corridorId: PaCorridorId
  completed: boolean
  createdAtMs: number
}

export interface CoCaptainSharedShiftWire {
  id: string
  dateIso: string
  clinicId: string
  startTime: string
  endTime: string
  bufferMinutes: number
  vehicleId: string
  roundTripMiles: number
  leaveBy: string
}

export interface CoCaptainWirePacket {
  syncType: 'geist_cocaptain_v42'
  schemaVersion: number
  senderDevice: string
  exportedAtIso: string
  kia2023Odometer: number
  kia2016Odometer: number
  familyItems: Array<{
    id: string
    lane: FamilyItem['lane']
    title: string
    subtag: string
    dueDateIso: string
    completed: boolean
    notes: string
    createdAt: number
  }>
  corridorErrands: CorridorErrandItem[]
  gpsTrips: WebGpsDriveTripRecord[]
  sharedShifts: CoCaptainSharedShiftWire[]
  safeSettingsArr: Array<{ k: string; v: string }>
}

const SAFE_SHARED_SETTING_KEYS = new Set([
  'aubreeAdvancementDonePipe',
  'chaseAdvancementDonePipe',
  'scoutbookPlus_aubree_json',
  'scoutbookPlus_chase_json',
  'aubreeEagleBinderJson',
  'chaseEagleBinderJson',
  'householdBinderJson',
  'v62HouseholdEmergencyShutoffJson',
  'v63FamilyFridgePinboardJson',
  'v64KidsMbcDirectoryJson',
  'v64SchoolClosureStripJson',
  'v65WeatherTierCampoutPackingJson',
  'v65DualKiaPartsGloveboxJson',
  'v65DonnaErrandBundlerJson',
  'v66KittatinnyLodge5TrackerJson',
  'v66EagleBorMockDeckJson',
  'v66FamilyGiftVaultJson',
  'v70CoCaptainLiveArrivalJson',
  'v70SharedWeekendGameplanJson',
  'v74FamilyCarpoolMatrixJson',
  'v74SharedPantryParJson',
  'v74KidsPamphletProgressJson',
  'v74KidsRoutineStreaksJson',
  'v74KiaWiperCabinBulbJson',
  'v74Home19508SeasonalLogJson',
  'v74KittatinnyPatchVaultJson',
  'v80RoleDashboardFocusJson',
  'v80EagleTimelinePosterNotesJson',
  'v84FamilyRecipeBoxJson',
  'v84AisleGrocerySorterJson',
  'v84KidsCoolerPackingGridJson',
  'v84FamilyTakeoutOrdersJson',
  'v84GrubmasterCostSplitterJson',
  'v84CohPotluckSignupJson',
  'v91HomeBannerMode',
  'v91HomeCustomPhotoDataUri',
  'v91YouthRankPhotosJson',
  'v91VehiclePhotosJson',
  'v92BlueCardPhotosJson',
  'v92SharedListPhotosJson',
  'v92Ps5PhotoModeGalleryJson',
  'dannyLastContact',
  'dannyCadenceDays',
  'dannyNotes',
  'v50CarpoolAssignmentsJson',
  'v50EagleWorkbook_aubree_json',
  'v50EagleWorkbook_chase_json',
  'v50LastParkedKiaJson',
  'drivingFuelAndTollsLedger_v52',
  'scoutingPackingChecks_v52',
  'bicyflLiveScoreboard_v52',
  'v53WeeklyDinnerPlan',
  'v53SharedGroceryList',
  'v53PaKiaCompliance',
  'v53BorMasteredPipe',
  'v53EagleRefsLedger',
  'v54CustomOffDayStops',
  'v54AwayFieldDirectory',
  'v54MomAppointments',
  'v54TellDannyQueue',
  'v55KidsDuesLedger',
  'v55PaydayAnchorIso',
  'v56CohLastDateIso',
  'v56EaglePalmExtra_aubree',
  'v56EaglePalmExtra_chase',
])

const PRIVATE_BLOCKED_KEYS = new Set([
  'vaultPin',
  'dreambeansShelfJson',
  'googleOAuthClientId',
  'persistedDriveUri',
])

function toBase64UrlUtf8(str: string): string {
  const bytes = new TextEncoder().encode(str)
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64UrlUtf8(b64url: string): string | null {
  try {
    let b64 = b64url.replace(/-/g, '+').replace(/_/g, '/')
    while (b64.length % 4 !== 0) b64 += '='
    const binary = atob(b64)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i)
    }
    return new TextDecoder().decode(bytes)
  } catch {
    return null
  }
}

export function parseGpsTripsJson(raw?: string): WebGpsDriveTripRecord[] {
  if (!raw) return []
  try {
    const arr = JSON.parse(raw)
    return Array.isArray(arr) ? (arr as WebGpsDriveTripRecord[]) : []
  } catch {
    return []
  }
}

export function parseCorridorErrandsJson(raw?: string): CorridorErrandItem[] {
  if (!raw) return []
  try {
    const arr = JSON.parse(raw)
    return Array.isArray(arr) ? (arr as CorridorErrandItem[]) : []
  } catch {
    return []
  }
}

export function corridorForClinic(clinicId?: string | null): (typeof PA_HIGHWAY_CORRIDORS)[number] {
  const id = (clinicId || '').trim().toLowerCase()
  const byId = (cid: PaCorridorId) =>
    PA_HIGHWAY_CORRIDORS.find((c) => c.id === cid) || PA_HIGHWAY_CORRIDORS[0]
  if (['exeter', 'wyomissing', 'west-lawn', 'annville'].includes(id)) return byId('US422_WEST')
  if (
    [
      'douglassville',
      'pottstown',
      'oaks',
      'king-of-prussia',
      'plymouth-meeting',
      'exton',
      'bryn-mawr',
    ].includes(id)
  ) {
    return byId('US422_EAST')
  }
  if (
    [
      'kutztown',
      'macungie',
      'whitehall',
      'schnecksville',
      'laurys-station',
      'east-stroudsburg',
    ].includes(id)
  ) {
    return byId('US222_NORTH_PA100')
  }
  if (
    [
      'lancaster',
      'york-pine-grove',
      'york-powder-mill',
      'hanover',
      'chambersburg',
      'sparks-md',
      'westminster-md',
      'owings-mills-md',
      'catonsville-md',
    ].includes(id)
  ) {
    return byId('US222_SOUTH_TURNPIKE')
  }
  if (
    [
      'west-chester',
      'hockessin-de',
      'north-wilmington-de',
      'newark-de',
      'middletown-de',
      'dover-governors-de',
      'dover-wolf-creek-de',
      'lewes-de',
    ].includes(id)
  ) {
    return byId('DE_US202_SOUTH')
  }
  if (id === 'lewisburg') return byId('I180_SUSQUEHANNA')
  if (!id) return byId('LOCAL_BIRDSBORO')
  return byId('PA100_BUCKS_PHILLY')
}

function inferCorridorFromText(text: string): PaCorridorId {
  const lower = text.toLowerCase()
  if (['wyomissing', 'exeter', 'west lawn', 'shillington', 'reading'].some((k) => lower.includes(k))) {
    return 'US422_WEST'
  }
  if (
    ['pottstown', 'douglassville', 'oaks', 'kop', 'king of prussia', 'exton', '422 east'].some((k) =>
      lower.includes(k)
    )
  ) {
    return 'US422_EAST'
  }
  if (
    ['kutztown', 'macungie', 'allentown', 'whitehall', 'schnecksville', 'trexlertown'].some((k) =>
      lower.includes(k)
    )
  ) {
    return 'US222_NORTH_PA100'
  }
  if (['lancaster', 'ephrata', 'york', 'hanover', '222 south'].some((k) => lower.includes(k))) {
    return 'US222_SOUTH_TURNPIKE'
  }
  if (['west chester', 'delaware', 'wilmington', 'newark'].some((k) => lower.includes(k))) {
    return 'DE_US202_SOUTH'
  }
  if (['lewisburg', 'selinsgrove'].some((k) => lower.includes(k))) {
    return 'I180_SUSQUEHANNA'
  }
  return 'LOCAL_BIRDSBORO'
}

export function matchOnRouteErrandsForClinic(
  activeClinicId: string | undefined,
  corridorErrands: CorridorErrandItem[],
  familyItems: FamilyItem[]
): CorridorErrandItem[] {
  const activeCorr = corridorForClinic(activeClinicId)
  const direct = corridorErrands.filter(
    (e) => !e.completed && (e.corridorId === activeCorr.id || e.corridorId === 'LOCAL_BIRDSBORO')
  )
  const existingTitles = new Set(corridorErrands.map((e) => e.title.trim().toLowerCase()))
  const inferred: CorridorErrandItem[] = []
  for (const fam of familyItems) {
    if (fam.completed || (fam.lane !== 'donna' && fam.lane !== 'alyssa')) continue
    if (existingTitles.has(fam.title.trim().toLowerCase())) continue
    const blob = `${fam.title} ${fam.notes} ${fam.subtag}`
    const corrId = inferCorridorFromText(blob)
    const isErrandLike =
      fam.lane === 'donna' ||
      ['pickup', 'pick up', 'pharmacy', 'grocery', 'errand', 'store', 'drop off', 'rx'].some((k) =>
        blob.toLowerCase().includes(k)
      )
    if (isErrandLike && (corrId === activeCorr.id || corrId === 'LOCAL_BIRDSBORO')) {
      inferred.push({
        id: `fam-${fam.id}`,
        forWho: fam.lane === 'donna' ? 'Mom (Donna)' : 'Alyssa',
        title: fam.title,
        storeOrStop: fam.subtag || activeCorr.shortLabel,
        corridorId: corrId,
        completed: false,
        createdAtMs: Date.now(),
      })
    }
  }
  return [...direct, ...inferred]
}

// ============================================================================
// CO-CAPTAIN TWO-WAY SYNC PACKET BUILDER & DECODER (1:1 WITH PIXEL KOTLIN)
// ============================================================================

export function buildCoCaptainPacketFromWeb(
  data: BootstrapData,
  senderDevice: 'alyssa-iphone15plus' | 'chad-web',
  compactForUrl = false
): CoCaptainWirePacket {
  const kia23 = data.vehicles.find((v) => v.id === 'kia-2023')?.odometer || 0
  const kia16 = data.vehicles.find((v) => v.id === 'kia-2016')?.odometer || 0
  const errands = parseCorridorErrandsJson(data.settings.v42CorridorErrandsJson)
  const allTrips = parseGpsTripsJson(data.settings.v41GpsTripsJson)
  const trips = compactForUrl
    ? allTrips.slice(0, 12).map((t) => ({ ...t, encodedPolyline: '' }))
    : allTrips.slice(0, 120)

  const famSlice = compactForUrl
    ? [
        ...data.familyItems.filter((f) => !f.completed).slice(0, 25),
        ...data.familyItems.filter((f) => f.completed).slice(0, 10),
      ]
    : data.familyItems

  const recentCut = new Date(Date.now() - 3 * 86_400_000).toISOString().slice(0, 10)
  const shiftsSlice = data.shifts
    .filter((s) => !compactForUrl || s.date >= recentCut)
    .slice(0, compactForUrl ? 14 : 90)
    .map((s) => ({
      id: s.id,
      dateIso: s.date,
      clinicId: s.clinic_id,
      startTime: s.start_time,
      endTime: s.end_time,
      bufferMinutes: s.buffer_minutes,
      vehicleId: s.vehicle_id,
      roundTripMiles: s.round_trip_miles,
      leaveBy: s.leave_by,
    }))

  const safeSettingsArr: Array<{ k: string; v: string }> = []
  for (const k of SAFE_SHARED_SETTING_KEYS) {
    if (compactForUrl && k.startsWith('scoutbookPlus_')) continue
    const v = data.settings[k]
    if (v && !PRIVATE_BLOCKED_KEYS.has(k)) {
      safeSettingsArr.push({ k, v })
    }
  }

  return {
    syncType: 'geist_cocaptain_v42',
    schemaVersion: 42,
    senderDevice,
    exportedAtIso: new Date().toISOString(),
    kia2023Odometer: kia23,
    kia2016Odometer: kia16,
    familyItems: famSlice.map((f) => ({
      id: f.id,
      lane: f.lane,
      title: f.title,
      subtag: f.subtag,
      dueDateIso: f.due_date || '',
      completed: Boolean(f.completed),
      notes: f.notes || '',
      createdAt: Date.parse(f.created_at || '') || Date.now(),
    })),
    corridorErrands: errands,
    gpsTrips: trips,
    sharedShifts: shiftsSlice,
    safeSettingsArr,
  }
}

export function buildCoCaptainShareUrl(packet: CoCaptainWirePacket, targetProfile = 'alyssa'): string {
  const b64 = toBase64UrlUtf8(JSON.stringify(packet))
  return `https://geisty3-design.github.io/geist-command-center/?profile=${targetProfile}&cocaptain_sync=${b64}`
}

export function decodeCoCaptainSyncPayload(rawInput: string): CoCaptainWirePacket | null {
  const trimmed = (rawInput || '').trim()
  if (!trimmed) return null
  let jsonStr: string | null = null
  if (trimmed.startsWith('{')) {
    jsonStr = trimmed
  } else if (trimmed.includes('cocaptain_sync=')) {
    const token = trimmed.split('cocaptain_sync=')[1]?.split('&')[0]?.trim() || ''
    jsonStr = fromBase64UrlUtf8(token)
  } else {
    jsonStr = fromBase64UrlUtf8(trimmed)
  }
  if (!jsonStr) return null
  try {
    const obj = JSON.parse(jsonStr)
    if (!obj || (!obj.familyItems && obj.syncType !== 'geist_cocaptain_v42')) return null
    return obj as CoCaptainWirePacket
  } catch {
    return null
  }
}

export function buildUniversalMergePatchFromCoCaptainPacket(
  current: BootstrapData,
  packet: CoCaptainWirePacket
): {
  patch: Partial<BootstrapData>
  summary: string
} {
  // 1. Merge Family Items (completed wins!)
  const famMap = new Map<string, FamilyItem>()
  current.familyItems.forEach((f) => famMap.set(f.id, f))
  let changedFam = 0
  for (const inc of packet.familyItems || []) {
    if (!inc.id || !inc.title) continue
    const existing = famMap.get(inc.id)
    if (!existing) {
      famMap.set(inc.id, {
        id: inc.id,
        lane: (inc.lane as FamilyItem['lane']) || 'alyssa',
        item_type: inc.dueDateIso ? 'schedule' : 'task',
        title: inc.title,
        subtag: inc.subtag || 'Shared Plan',
        due_date: inc.dueDateIso || '',
        completed: Boolean(inc.completed),
        notes: inc.notes || '',
        created_at: new Date(inc.createdAt || Date.now()).toISOString(),
      })
      changedFam++
    } else {
      const mergedDone = Boolean(existing.completed || inc.completed)
      const mergedNotes = (inc.notes || '').length > (existing.notes || '').length ? inc.notes : existing.notes
      if (mergedDone !== existing.completed || mergedNotes !== existing.notes) {
        famMap.set(inc.id, { ...existing, completed: mergedDone, notes: mergedNotes })
        changedFam++
      }
    }
  }

  // 2. Merge Corridor Errands
  const localErrands = parseCorridorErrandsJson(current.settings.v42CorridorErrandsJson)
  const errMap = new Map<string, CorridorErrandItem>()
  localErrands.forEach((e) => errMap.set(e.id, e))
  let changedErr = 0
  for (const inc of packet.corridorErrands || []) {
    const ex = errMap.get(inc.id)
    if (!ex) {
      errMap.set(inc.id, inc)
      changedErr++
    } else if ((ex.completed || inc.completed) !== ex.completed) {
      errMap.set(inc.id, { ...ex, completed: true })
      changedErr++
    }
  }

  // 3. Merge GPS Trips
  const localTrips = parseGpsTripsJson(current.settings.v41GpsTripsJson)
  const tripMap = new Map<string, WebGpsDriveTripRecord>()
  localTrips.forEach((t) => tripMap.set(t.id, t))
  let addedTrips = 0
  for (const inc of packet.gpsTrips || []) {
    const ex = tripMap.get(inc.id)
    if (!ex) {
      tripMap.set(inc.id, inc)
      addedTrips++
    } else if (!ex.encodedPolyline && inc.encodedPolyline) {
      tripMap.set(inc.id, { ...ex, encodedPolyline: inc.encodedPolyline })
    }
  }
  const mergedTrips = Array.from(tripMap.values()).sort((a, b) => (b.endEpochMs || 0) - (a.endEpochMs || 0))

  // 4. Dual-Kia Odometers (max reading wins)
  const mergedVehicles = current.vehicles.map((v) => {
    if (v.id === 'kia-2023') {
      return { ...v, odometer: Math.max(v.odometer, packet.kia2023Odometer || 0) }
    }
    if (v.id === 'kia-2016') {
      return { ...v, odometer: Math.max(v.odometer, packet.kia2016Odometer || 0) }
    }
    return v
  })

  // 5. Shared Shifts (add new clinic dates so Alyssa sees Chad's clinic town & leave-by)
  const shiftIds = new Set(current.shifts.map((s) => s.id))
  const nextShifts: Shift[] = [...current.shifts]
  for (const sh of packet.sharedShifts || []) {
    if (!shiftIds.has(sh.id) && sh.dateIso && sh.clinicId) {
      nextShifts.push({
        id: sh.id,
        date: sh.dateIso,
        clinic_id: sh.clinicId,
        start_time: sh.startTime || '08:00',
        end_time: sh.endTime || '16:30',
        buffer_minutes: sh.bufferMinutes || 15,
        vehicle_id: sh.vehicleId || 'kia-2023',
        round_trip_miles: sh.roundTripMiles || 0,
        leave_by: sh.leaveBy || '07:15',
        mileage_applied: false,
        notes: '',
      })
    }
  }
  nextShifts.sort((a, b) => b.date.localeCompare(a.date))

  // 6. Safe Settings merge
  const nextSettings: Record<string, string> = {
    ...current.settings,
    v42CorridorErrandsJson: JSON.stringify(Array.from(errMap.values())),
    v41GpsTripsJson: JSON.stringify(mergedTrips),
  }
  for (const pair of packet.safeSettingsArr || []) {
    if (!SAFE_SHARED_SETTING_KEYS.has(pair.k) || PRIVATE_BLOCKED_KEYS.has(pair.k) || !pair.v) continue
    if (pair.k.endsWith('DonePipe')) {
      const union = Array.from(
        new Set([...(current.settings[pair.k] || '').split('||'), ...pair.v.split('||')].map((s) => s.trim()).filter(Boolean))
      ).join('||')
      nextSettings[pair.k] = union
    } else if (!current.settings[pair.k] || pair.v.length >= (current.settings[pair.k] || '').length) {
      nextSettings[pair.k] = pair.v
    }
  }

  const fromLabel =
    (packet.senderDevice || '').toLowerCase().includes('pixel') ? "Chad's Pixel" : "Alyssa's iPhone 15 Plus"
  const kia16Odo = mergedVehicles.find((v) => v.id === 'kia-2016')?.odometer || 0
  const summary = `Synced with ${fromLabel} · ${changedFam} family item(s), ${changedErr} errand(s), ${addedTrips} GPS trip(s), 2016 Soul ${kia16Odo} mi`
  const stamp = `${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} · ${summary}`
  nextSettings.v42LastCoCaptainSyncStamp = stamp

  return {
    patch: {
      familyItems: Array.from(famMap.values()),
      vehicles: mergedVehicles,
      shifts: nextShifts,
      settings: nextSettings,
    },
    summary,
  }
}

// ============================================================================
// 1 & 2. TWO-WAY CO-CAPTAIN SYNC + APPLE SHORTCUTS 2016 KIA AUTO-GPS CARD
// ============================================================================

export function CoCaptainTwoWaySyncAndShortcutsWebCard({
  data,
  activeProfileId,
  onApplyCoCaptainSync,
}: {
  data: BootstrapData
  activeProfileId: string
  onApplyCoCaptainSync: (rawPayload: string) => Promise<string>
}) {
  const [pasteInput, setPasteInput] = useState('')
  const [banner, setBanner] = useState('')
  const [showShortcuts, setShowShortcuts] = useState(activeProfileId === 'alyssa')
  const [copiedKey, setCopiedKey] = useState('')

  const senderDevice = activeProfileId === 'alyssa' ? 'alyssa-iphone15plus' : 'chad-web'

  const copyWithBadge = async (key: string, val: string) => {
    await navigator.clipboard?.writeText(val)
    setCopiedKey(key)
    setTimeout(() => setCopiedKey(''), 2200)
  }

  const shareCoCaptainLink = async () => {
    const pkt = buildCoCaptainPacketFromWeb(data, senderDevice, true)
    const targetProf = activeProfileId === 'alyssa' ? 'you' : 'alyssa'
    const url = buildCoCaptainShareUrl(pkt, targetProf)
    const title =
      activeProfileId === 'alyssa'
        ? "Alyssa's iPhone 15 Plus -> Chad's Pixel Co-Captain Sync"
        : "Chad -> Alyssa's iPhone 15 Plus Co-Captain Sync"
    if (navigator.share) {
      try {
        await navigator.share({
          title,
          text:
            activeProfileId === 'alyssa'
              ? 'Copy/paste this link into Geist Command Center on your Pixel to merge our latest Family Hub & 2016 Kia Soul miles:'
              : 'Tap this link on your iPhone 15 Plus to merge our latest Family Hub, errands, Kia miles & clinic schedule:',
          url,
        })
        return
      } catch {
        // user dismissed share sheet
      }
    }
    await copyWithBadge('sync-url', url)
  }

  const exportSyncFile = () => {
    const pkt = buildCoCaptainPacketFromWeb(data, senderDevice, false)
    const blob = new Blob([JSON.stringify(pkt, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `Geist_CoCaptain_Sync_${todayIso()}.geistsync.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 space-y-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-forest-900 text-gold-400 flex items-center justify-center shrink-0">
            <RefreshCw className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 text-[10px] font-extrabold">
                v4.2 TWO-WAY CO-CAPTAIN SYNC
              </span>
              <h3 className="text-sm sm:text-base font-extrabold">
                Pixel &harr; Alyssa&apos;s iPhone 15 Plus Live Sync &amp; Kia Shortcuts
              </h3>
            </div>
            <p className="text-xs text-[var(--ink-secondary)]">
              Merges Family Hub checkoffs, Mom (Donna) errands, 2016 &amp; 2023 Kia Soul miles &amp; clinic towns — Anchor Journal &amp; DreamBeans stay 100% private.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={shareCoCaptainLink}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-forest-800 hover:bg-forest-700 text-gold-300 text-xs font-extrabold"
          >
            {copiedKey === 'sync-url' ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
            {copiedKey === 'sync-url'
              ? 'Copied Sync Link!'
              : activeProfileId === 'alyssa'
                ? "Send Sync to Chad's Pixel"
                : "Send Sync to Alyssa's iPhone"}
          </button>
          <button
            type="button"
            onClick={exportSyncFile}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full border border-[var(--border-subtle)] hover:bg-[var(--surface-muted)] text-xs font-bold"
          >
            <Download className="w-3.5 h-3.5" />
            .geistsync File
          </button>
          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full border border-[var(--border-subtle)] hover:bg-[var(--surface-muted)] text-xs font-bold cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Import File
            <input
              type="file"
              accept=".json,.geistsync,application/json"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0]
                if (!file) return
                const txt = await file.text()
                const msg = await onApplyCoCaptainSync(txt)
                setBanner(msg)
                e.target.value = ''
              }}
            />
          </label>
        </div>
      </div>

      {data.settings.v42LastCoCaptainSyncStamp && (
        <div className="rounded-2xl bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 px-3.5 py-2 text-xs font-bold">
          ✓ Last Sync: {data.settings.v42LastCoCaptainSyncStamp}
        </div>
      )}

      {banner && (
        <div className="rounded-2xl bg-gold-500/15 text-forest-950 dark:text-gold-200 px-3.5 py-2 text-xs font-bold">
          {banner}
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={pasteInput}
          onChange={(e) => setPasteInput(e.target.value)}
          placeholder="Paste Co-Captain Sync link or code from the other phone..."
          className="flex-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3.5 py-2 text-xs"
        />
        <button
          type="button"
          onClick={async () => {
            if (!pasteInput.trim()) return
            const msg = await onApplyCoCaptainSync(pasteInput)
            setBanner(msg)
            setPasteInput('')
          }}
          className="px-4 py-2 rounded-full bg-gold-500 hover:bg-gold-400 text-forest-950 text-xs font-extrabold"
        >
          Merge Sync
        </button>
      </div>

      {/* Item 2: Apple Shortcuts 2016 Kia Soul Bluetooth Auto-GPS Setup */}
      <div className="border-t border-[var(--border-subtle)] pt-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-extrabold flex items-center gap-1.5">
              <Smartphone className="w-3.5 h-3.5 text-gold-600" />
              Alyssa&apos;s iPhone 15 Plus — 2016 Kia Soul Bluetooth Auto-GPS Trigger
            </div>
            <div className="text-[11px] text-[var(--ink-secondary)]">
              Uses Apple&apos;s built-in <strong>Shortcuts &rarr; Automation &rarr; Bluetooth</strong> so Alyssa&apos;s iPhone auto-starts &amp; stops GPS mileage when she drives her 2016 Kia Soul.
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowShortcuts((v) => !v)}
            className="text-xs font-extrabold text-forest-800 dark:text-gold-300 underline shrink-0"
          >
            {showShortcuts ? 'Hide Steps' : 'Show 3-Step Setup'}
          </button>
        </div>

        {showShortcuts && (
          <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 text-xs space-y-2.5">
            <ol className="list-decimal list-inside space-y-1 text-[var(--ink-secondary)]">
              <li>
                On Alyssa&apos;s iPhone 15 Plus, open Apple <strong>Shortcuts</strong> &rarr; tap{' '}
                <strong>Automation</strong> &rarr; tap <strong>+</strong> &rarr; <strong>Bluetooth</strong>.
              </li>
              <li>
                Pick <strong>2016 Kia Soul</strong> &rarr; check <strong>Is Connected</strong> &amp;{' '}
                <strong>Run Immediately</strong> &rarr; add action <strong>Open URLs</strong> with the{' '}
                <strong>Start URL</strong> below.
              </li>
              <li>
                Add a second Bluetooth automation for <strong>Is Disconnected</strong> &rarr;{' '}
                <strong>Run Immediately</strong> &rarr; <strong>Open URLs</strong> with the{' '}
                <strong>Stop URL</strong> below (breadcrumbs stay saved in iPhone storage and auto-finalize on park!).
              </li>
            </ol>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => copyWithBadge('start-url', ALYSSA_SHORTCUT_AUTO_START_URL)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-forest-800 text-gold-300 font-bold"
              >
                {copiedKey === 'start-url' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedKey === 'start-url' ? 'Copied Start URL!' : 'Copy Kia Connect Start URL'}
              </button>
              <button
                type="button"
                onClick={() => copyWithBadge('stop-url', ALYSSA_SHORTCUT_AUTO_STOP_URL)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] font-bold"
              >
                {copiedKey === 'stop-url' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedKey === 'stop-url' ? 'Copied Stop URL!' : 'Copy Kia Park Stop URL'}
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

// ============================================================================
// 3. GPS CLINIC AUTO-CLOCK & UNIFIED SHIFT-MILEAGE LINKER CARD
// ============================================================================

export function GpsAutoClockAndShiftMileageLinkerWebCard({
  clinics,
  timeEntries,
  settings,
  onSaveSettings,
}: {
  clinics: Clinic[]
  timeEntries: TimeEntry[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const autoEnabled = settings.v42GpsAutoClockPromptEnabled !== 'false'
  const hourlyRate = Number(settings.hourlyPayRateUsd) || DEFAULT_HOURLY_RATE_USD
  const gpsTrips = useMemo(() => parseGpsTripsJson(settings.v41GpsTripsJson), [settings.v41GpsTripsJson])
  const clinicMap = useMemo(() => new Map(clinics.map((c) => [c.id, c])), [clinics])

  const unifiedRows = useMemo(() => {
    const workTrips = gpsTrips.filter((t) => t.tripCategory === 'WORK_CLINIC')
    const dates = Array.from(
      new Set([...timeEntries.map((e) => e.date), ...workTrips.map((t) => t.dateIso)])
    ).sort((a, b) => b.localeCompare(a))

    return dates.map((d) => {
      const dayPunches = timeEntries.filter((e) => e.date === d)
      const dayTrips = workTrips.filter((t) => t.dateIso === d)
      const secs = dayPunches.reduce((s, e) => s + netWorkedSeconds(e, Date.now()), 0)
      const hrs = Math.round((secs / 3600) * 100) / 100
      const grossPay = Math.round(hrs * hourlyRate * 100) / 100
      const cid =
        dayPunches[0]?.clinic_id ||
        dayTrips.find((t) => t.matchedClinicId)?.matchedClinicId ||
        ''
      const clinicName =
        cid === 'admin'
          ? 'Admin / Training'
          : clinicMap.get(cid)?.name || (cid ? cid : 'Travel Clinic Drive')
      const carMi = Math.round(dayTrips.reduce((s, t) => s + (t.gpsMiles || 0), 0) * 10) / 10
      const reimbMi = Math.round(dayTrips.reduce((s, t) => s + (t.reimbursableMiles || 0), 0) * 10) / 10
      const reimbUsd = Math.round(dayTrips.reduce((s, t) => s + (t.reimbursementUsd || 0), 0) * 100) / 100
      return {
        date: d,
        clinicName,
        hrs,
        grossPay,
        tripCount: dayTrips.length,
        carMi,
        reimbMi,
        reimbUsd,
        combinedUsd: Math.round((grossPay + reimbUsd) * 100) / 100,
      }
    })
  }, [timeEntries, gpsTrips, hourlyRate, clinicMap])

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 space-y-3.5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-forest-900 text-gold-400 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold">
              GPS Clinic Arrival Auto-Clock &amp; Shift-Mileage Linker
            </h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              0.45 mi arrival geofence prompts Clock In ({formatUsd(hourlyRate)}/hr) &amp; pairs daily hours with GPS route reimbursement
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            onSaveSettings({ v42GpsAutoClockPromptEnabled: autoEnabled ? 'false' : 'true' })
          }
          className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold ${
            autoEnabled
              ? 'bg-emerald-600 text-white'
              : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
          }`}
        >
          {autoEnabled ? '✓ 0.45 mi Geofence ON' : 'Geofence Paused'}
        </button>
      </div>

      {unifiedRows.length === 0 ? (
        <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 text-xs text-[var(--ink-secondary)]">
          No combined shift + GPS route days yet. Clocked hours ({formatUsd(hourlyRate)}/hr) and GPS clinic drives ($0.76/mi after -6.9 mi daily deduction) pair here automatically by date.
        </div>
      ) : (
        <div className="space-y-2">
          {unifiedRows.slice(0, 5).map((r) => (
            <div
              key={r.date}
              className="rounded-2xl bg-[var(--surface-muted)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div>
                <div className="font-extrabold">
                  {r.date} · {r.clinicName}
                </div>
                <div className="text-[var(--ink-secondary)] font-mono">
                  {r.hrs.toFixed(2)} hrs ({formatUsd(r.grossPay)}) · {r.tripCount} GPS leg(s) ({r.carMi} car mi / {r.reimbMi} reimb mi = {formatUsd(r.reimbUsd)})
                </div>
              </div>
              <span className="px-3 py-1 rounded-full bg-forest-900 text-gold-300 font-mono font-extrabold">
                {formatUsd(r.combinedUsd)}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

// ============================================================================
// 4. PA ROAD WEATHER BUFFER + LEARNED REAL-WORLD "LEAVE BIRDSBORO BY" & NAV
// ============================================================================

export function PaWeatherLearnedLeaveByAndNavWebCard({
  clinics,
  shifts,
  settings,
  onSaveSettings,
}: {
  clinics: Clinic[]
  shifts: Shift[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const today = todayIso()
  const todayShift = shifts.find((s) => s.date === today) || shifts[0]
  const [pickedClinicId, setPickedClinicId] = useState(todayShift?.clinic_id || 'lancaster')
  const targetClinic =
    clinics.find((c) => c.id === (todayShift?.clinic_id || pickedClinicId)) || clinics[0]

  const weatherId = (settings.v42RoadWeatherMode as PaRoadConditionId) || 'CLEAR'
  const weather = PA_ROAD_CONDITIONS.find((w) => w.id === weatherId) || PA_ROAD_CONDITIONS[0]
  const gpsTrips = useMemo(() => parseGpsTripsJson(settings.v41GpsTripsJson), [settings.v41GpsTripsJson])

  const profile = useMemo(() => {
    if (!targetClinic) return null
    const samples = gpsTrips.filter(
      (t) =>
        t.matchedClinicId === targetClinic.id &&
        t.durationMinutes >= 5 &&
        t.durationMinutes <= 240 &&
        t.gpsMiles >= targetClinic.one_way_miles * 0.55
    )
    const learnedAvg =
      samples.length > 0
        ? Math.max(
            5,
            Math.round(samples.reduce((s, t) => s + t.durationMinutes, 0) / samples.length)
          )
        : null
    const startTime = todayShift?.clinic_id === targetClinic.id ? todayShift.start_time : '08:00'
    const prepBuf = todayShift?.clinic_id === targetClinic.id ? todayShift.buffer_minutes : 15
    const coreDrive = learnedAvg ?? targetClinic.est_drive_minutes
    const effectiveDrive = coreDrive + weather.extraMinutes
    const leaveBy = computeLeaveByLocal(startTime, effectiveDrive, prepBuf)
    return {
      startTime,
      prepBuf,
      learnedAvg,
      sampleCount: samples.length,
      totalLead: effectiveDrive + prepBuf,
      leaveBy,
      delta: (learnedAvg ?? targetClinic.est_drive_minutes) - targetClinic.est_drive_minutes,
    }
  }, [targetClinic, gpsTrips, todayShift, weather])

  if (!targetClinic || !profile) return null
  const destAddr = encodeURIComponent(
    targetClinic.address || `Dermatology Partners ${targetClinic.name}`
  )

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 space-y-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-gold-700 dark:text-gold-300">
            PA ROAD CONDITION &amp; LEARNED GPS COMMUTE
          </span>
          <h3 className="text-sm sm:text-base font-extrabold">
            Leave Birdsboro (19508) By {formatTime12h(profile.leaveBy)} &rarr; {targetClinic.name}
          </h3>
        </div>

        <select
          value={targetClinic.id}
          onChange={(e) => setPickedClinicId(e.target.value)}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-1.5 text-xs font-bold"
        >
          {clinics.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.est_drive_minutes}m est)
            </option>
          ))}
        </select>
      </div>

      <div className="rounded-2xl bg-forest-950 text-white p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[10px] font-extrabold text-gold-400">
            SMART LEAVE-BY FOR {formatTime12h(profile.startTime)} SHIFT
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold font-mono">
            {formatTime12h(profile.leaveBy)}
          </div>
          <div className="text-xs text-white/80">
            Total lead {profile.totalLead}m ({profile.learnedAvg ?? targetClinic.est_drive_minutes}m drive +{' '}
            {weather.extraMinutes}m road buffer + {profile.prepBuf}m prep)
          </div>
        </div>
        <div className="text-right">
          <span className="inline-block px-3 py-1 rounded-full bg-gold-500 text-forest-950 text-xs font-extrabold">
            {profile.learnedAvg !== null
              ? `GPS Learned: ${profile.learnedAvg}m (${profile.sampleCount}x)`
              : `Baseline: ${targetClinic.est_drive_minutes}m`}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {PA_ROAD_CONDITIONS.map((cond) => (
          <button
            key={cond.id}
            type="button"
            onClick={() => onSaveSettings({ v42RoadWeatherMode: cond.id })}
            className={`px-3 py-1.5 rounded-full text-xs font-bold transition ${
              weather.id === cond.id
                ? 'bg-forest-800 text-gold-300'
                : 'bg-[var(--surface-muted)] hover:opacity-85'
            }`}
          >
            {cond.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <a
          href={`https://maps.apple.com/?saddr=${encodeURIComponent('Birdsboro, PA 19508')}&daddr=${destAddr}&dirflg=d`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-forest-800 hover:bg-forest-700 text-gold-300 text-xs font-extrabold"
        >
          <Navigation className="w-3.5 h-3.5" />
          Apple Maps
        </a>
        <a
          href={`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent('Birdsboro, PA 19508')}&destination=${destAddr}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[var(--border-subtle)] hover:bg-[var(--surface-muted)] text-xs font-bold"
        >
          <MapPin className="w-3.5 h-3.5" />
          Google Maps
        </a>
        <a
          href={`https://waze.com/ul?q=${destAddr}&navigate=yes`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[var(--border-subtle)] hover:bg-[var(--surface-muted)] text-xs font-bold"
        >
          <Compass className="w-3.5 h-3.5" />
          Waze
        </a>
      </div>
    </section>
  )
}

// ============================================================================
// 5. CORRIDOR-SMART "ON THE WAY HOME" ERRAND RADAR (MOM / DONNA & FAMILY)
// ============================================================================

export function CorridorOnTheWayHomeErrandRadarWebCard({
  clinics,
  shifts,
  timeEntries,
  familyItems,
  settings,
  onSaveSettings,
  onToggleFamilyItem,
}: {
  clinics: Clinic[]
  shifts: Shift[]
  timeEntries: TimeEntry[]
  familyItems: FamilyItem[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
  onToggleFamilyItem?: (item: FamilyItem) => Promise<void>
}) {
  const today = todayIso()
  const activePunch = timeEntries.find((e) => !e.clock_out_time && e.clinic_id !== 'admin')
  const todayShift = shifts.find((s) => s.date === today)
  const gpsTrips = useMemo(() => parseGpsTripsJson(settings.v41GpsTripsJson), [settings.v41GpsTripsJson])
  const detectedClinicId =
    activePunch?.clinic_id ||
    todayShift?.clinic_id ||
    gpsTrips.find((t) => t.dateIso === today && t.matchedClinicId)?.matchedClinicId

  const activeClinicName =
    clinics.find((c) => c.id === detectedClinicId)?.name || 'Birdsboro Home Base'
  const activeCorr = corridorForClinic(detectedClinicId)

  const savedErrands = useMemo(
    () => parseCorridorErrandsJson(settings.v42CorridorErrandsJson),
    [settings.v42CorridorErrandsJson]
  )
  const onRouteToday = useMemo(
    () => matchOnRouteErrandsForClinic(detectedClinicId, savedErrands, familyItems),
    [detectedClinicId, savedErrands, familyItems]
  )

  const [showAdd, setShowAdd] = useState(false)
  const [forWho, setForWho] = useState('Mom (Donna)')
  const [title, setTitle] = useState('')
  const [storeStop, setStoreStop] = useState('')
  const [corrId, setCorrId] = useState<PaCorridorId>(activeCorr.id)

  const persist = async (next: CorridorErrandItem[]) => {
    await onSaveSettings({ v42CorridorErrandsJson: JSON.stringify(next) })
  }

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 space-y-3.5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-[10px] font-extrabold uppercase text-emerald-700 dark:text-emerald-300">
            TODAY&apos;S RETURN CORRIDOR: {activeCorr.shortLabel}
          </span>
          <h3 className="text-sm sm:text-base font-extrabold">
            On-the-Way-Home Errand Radar ({onRouteToday.length} On Route)
          </h3>
          <p className="text-xs text-[var(--ink-secondary)]">
            Driving back from {activeClinicName} ({activeCorr.routeSummary})
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-forest-800 text-gold-300 text-xs font-extrabold"
        >
          <Plus className="w-3.5 h-3.5" />
          {showAdd ? 'Close' : 'Tag Corridor Errand'}
        </button>
      </div>

      {showAdd && (
        <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-2.5 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {['Mom (Donna)', 'Alyssa', 'Kids', 'Home'].map((who) => (
              <button
                key={who}
                type="button"
                onClick={() => setForWho(who)}
                className={`px-3 py-1 rounded-full font-bold ${
                  forWho === who ? 'bg-forest-800 text-gold-300' : 'bg-[var(--surface-card)]'
                }`}
              >
                {who}
              </button>
            ))}
          </div>
          <div className="grid sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Errand / Pickup (e.g. Mom Rx pickup, Redner's)"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2"
            />
            <input
              type="text"
              value={storeStop}
              onChange={(e) => setStoreStop(e.target.value)}
              placeholder="Store / Exit / Town (optional)"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PA_HIGHWAY_CORRIDORS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCorrId(c.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                  corrId === c.id ? 'bg-gold-500 text-forest-950' : 'bg-[var(--surface-card)]'
                }`}
              >
                {c.shortLabel}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={async () => {
              if (!title.trim()) return
              const created: CorridorErrandItem = {
                id: `err-${Date.now()}`,
                forWho,
                title: title.trim(),
                storeOrStop: storeStop.trim(),
                corridorId: corrId,
                completed: false,
                createdAtMs: Date.now(),
              }
              await persist([created, ...savedErrands])
              setTitle('')
              setStoreStop('')
              setShowAdd(false)
            }}
            className="px-4 py-1.5 rounded-full bg-forest-800 text-gold-300 font-extrabold"
          >
            Save Corridor Errand
          </button>
        </div>
      )}

      {onRouteToday.length === 0 ? (
        <div className="text-xs text-[var(--ink-secondary)]">
          Zero errands waiting along {activeCorr.shortLabel} today — straight shot home to Birdsboro!
        </div>
      ) : (
        <div className="space-y-2">
          {onRouteToday.map((err) => {
            const isFromFamily = err.id.startsWith('fam-')
            return (
              <div
                key={err.id}
                className="rounded-2xl bg-[var(--surface-muted)] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
              >
                <label className="flex items-center gap-2.5 cursor-pointer flex-1">
                  <input
                    type="checkbox"
                    checked={err.completed}
                    onChange={async () => {
                      if (isFromFamily && onToggleFamilyItem) {
                        const fam = familyItems.find((f) => `fam-${f.id}` === err.id)
                        if (fam) await onToggleFamilyItem(fam)
                      } else {
                        await persist(
                          savedErrands.map((e) =>
                            e.id === err.id ? { ...e, completed: !e.completed } : e
                          )
                        )
                      }
                    }}
                  />
                  <div>
                    <div className="text-[10px] font-extrabold text-gold-700 dark:text-gold-300">
                      {err.forWho} ·{' '}
                      {PA_HIGHWAY_CORRIDORS.find((c) => c.id === err.corridorId)?.shortLabel}
                    </div>
                    <div className="font-bold">{err.title}</div>
                    {err.storeOrStop && (
                      <div className="text-[11px] text-[var(--ink-secondary)]">{err.storeOrStop}</div>
                    )}
                  </div>
                </label>
                {!isFromFamily && (
                  <button
                    type="button"
                    onClick={() => persist(savedErrands.filter((e) => e.id !== err.id))}
                    className="p-1 text-red-600 hover:bg-[var(--surface-card)] rounded-lg"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}

// ============================================================================
// 6. LIVE MERIT BADGE COUNSELING SESSION RUNNER (ALL 18 COUNSELED BADGES)
// ============================================================================

const WEB_BADGE_CHECKPOINTS: Record<string, string[]> = {
  'first-aid': [
    'Req 1: Verify current First Aid skills through First Class rank',
    'Req 2–5: Triage, Personal First-Aid Kit inspection & AED/CPR demonstration',
    'Req 7–11: Bleeding, shock, fractures, burns & environmental emergencies',
    'Req 14: Transport & emergency action plan review',
  ],
  'emergency-preparedness': [
    'Req 1: Verify First Aid Merit Badge earned prerequisite',
    'Req 2b–c: Family Emergency Plan & Emergency Kit walkthrough',
    'Req 6–7: Council/District emergency service & mobilization discussion',
    'Req 8–9: Troop emergency service project & personal emergency pack check',
  ],
  lifesaving: [
    'Req 1a–b: Safe Swim Defense & BSA Swimmer Test verification',
    'Req 3–6: Reach, Throw, Row, Go rescues & line/buoyant aid drills',
    'Req 9–13: Swimming approaches, escapes & tired/active victim carries',
    'Req 15–16: Submerged victim recovery, spinal management & CPR review',
  ],
  'personal-fitness': [
    'Req 1a–b: Annual BSA physical & dental care discussion',
    'Req 2–5: Components of fitness, nutrition & wellness habits',
    'Req 6–7: Baseline fitness tests & 12-week written exercise plan',
    'Req 8: 12-week fitness log audit (2-week benchmarks verified) & career chat',
  ],
  communication: [
    'Req 1–2: One-day communication log & creative self-introduction',
    'Req 3: Five-minute speech delivery & counselor feedback',
    'Req 4–5: Interview a community leader & attend a public municipal/school meeting',
    'Req 6–8: Teaching EDGE lesson plan, publication/web edit & Campfire/Court of Honor MC',
  ],
  'family-life': [
    'Req 1–2: Why families are important to society & family duties',
    'Req 3: 90-day personal home chore chart review',
    'Req 4–5: Solo home project & collaborative family service/home project',
    'Req 6: Family meeting agenda, finances/crisis discussion & parent reflection',
  ],
  'healthcare-professions': [
    'Req 1–2: Scope of 9+ healthcare roles (MD/DO, PA, NP, RN, CCMA, PT, EMT, Pharm)',
    'Req 3–4: Licensure, certification, HIPAA privacy & medical ethics',
    'Req 5: Facility visit / healthcare professional interview debrief',
    'Req 6: Preventive care, vital signs workflow & medical career pathways',
  ],
  'disabilities-awareness': [
    'Req 1–2: People-first respectful terminology, visible & invisible disabilities',
    'Req 3: Agency/organization visit or advocacy speaker discussion',
    'Req 4: Accessibility audit of Scout meeting place, school, or public venue',
    'Req 5–7: Disability advocacy service, accommodations & career pathways',
  ],
  athletics: [
    'Req 1–2: BSA health check, concussion/heat safety & proper warm-up/cool-down',
    'Req 3: 4-month training program & athletic improvement chart verification',
    'Req 4–5: Rules/etiquette of chosen sport & 4 athletic event group scores',
    'Req 6: Organize or assist with a youth/patrol athletic event',
  ],
  'artificial-intelligence': [
    'Req 1–2: AI fundamentals, machine learning vs. generative AI & everyday examples',
    'Req 3–4: Responsible AI ethics, hallucination/bias checks & Youth Protection digital safety',
    'Req 5–6: Hands-on prompt engineering / model experiment & workflow evaluation',
    'Req 7: Future careers in AI, automation impact & human judgment guardrails',
  ],
  astronomy: [
    'Req 1–3: Safe solar/night observation hazards, light pollution & binoculars/telescopes',
    'Req 4: Identify 10 constellations (4 zodiac) & 8 bright stars + Big Dipper sketch',
    'Req 5–7: Planets, 4-night Moon phase sketches & stellar lifecycle',
    'Req 8–9: Star party / planetarium observation session & astronomy careers',
  ],
  'space-exploration': [
    'Req 1–2: Purpose of space exploration & collector card of space pioneer',
    'Req 3: Build, launch & recover a model rocket twice (NAR safety code)',
    'Req 4–6: Newton’s laws/orbital mechanics, historic missions & crewed spacecraft',
    'Req 7–8: Design an off-Earth base/rover & space industry career paths',
  ],
  'competitive-gaming': [
    'Req 1–2: Healthy gaming balance, ergonomics, screen limits & online digital safety',
    'Req 3–4: Sportsmanship, game ratings (ESRB), teamwork & shoutcasting/strategy review',
    'Req 5: Plan & compete/officiate in an approved bracketed tournament',
    'Req 6: Esports production, game design, broadcasting & tech career discussion',
  ],
  geocaching: [
    'Req 1–3: GPS receiver accuracy, datum/coordinates, Leave No Trace & caching safety',
    'Req 4–6: Cache ratings, Travel Bugs & geocaching terminology',
    'Req 7–8: Find 3+ public geocaches, log online & CITO (Cache In Trash Out) service',
    'Req 9: Plan & run a troop/Pack Geogame or Youth geocaching course',
  ],
  journalism: [
    'Req 1–2: First Amendment press freedom, fact vs. opinion, bias & libel/ethics',
    'Req 3: Newsroom visit / journalist interview & cross-media story comparison',
    'Req 4: Cover a live Scout/community event — write hard-news article & feature',
    'Req 5: Editing, layout/broadcast script & journalism career opportunities',
  ],
  music: [
    'Req 1–2: Five classification groups of instruments & musical elements',
    'Req 3: Concert attendance OR American music history timeline discussion',
    'Req 4: Live performance / teach a Scout song / compose a piece OR build an instrument',
    'Req 5: Intellectual property, music licensing & lifelong music participation',
  ],
  'american-labor': [
    'Req 1–2: Child labor laws, workplace safety (OSHA) & key U.S. labor milestones',
    'Req 3–4: Union/business organization visit or labor representative interview',
    'Req 5–6: Collective bargaining, mediation, arbitration & worker rights',
    'Req 7–9: Globalization, Fair Labor Standards Act (overtime/wages) & skilled trades',
  ],
  'truck-transportation': [
    'Req 1–2: Major truck lines serving PA, freight modes & highway safety rules',
    'Req 3–4: DOT pre-trip truck safety inspection & driver hours-of-service log',
    'Req 5–6: Diesel/clean-powertrain systems & truck terminal/dispatch center visit',
    'Req 7–10: Bill of lading, supply chain logistics, cargo insurance & trucking careers',
  ],
}

interface MbSessionRunWire {
  id: string
  dateIso: string
  badgeId: string
  badgeName: string
  format: 'In-Person' | 'Virtual'
  scoutsRosterPipe: string
  checkedCheckpointsPipe: string
  outcomeStatus: 'PARTIAL' | 'BLUE_CARD_COMPLETE'
  counselorNotes: string
}

export function MeritBadgeSessionRunnerWebCard({
  meritBadges,
  scoutProgress,
  settings,
  onSaveSettings,
  onCreateOrUpdateScoutProgress,
}: {
  meritBadges: MeritBadge[]
  scoutProgress: ScoutProgress[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
  onCreateOrUpdateScoutProgress?: (payload: {
    existingId?: string
    badge_id: string
    scout_name: string
    troop: string
    status: ScoutProgress['status']
    prereqs_done: string[]
    notes: string
  }) => Promise<void>
}) {
  const [badgeId, setBadgeId] = useState(meritBadges[0]?.id || 'first-aid')
  const badge = meritBadges.find((b) => b.id === badgeId) || meritBadges[0]
  const checkpoints = badge
    ? WEB_BADGE_CHECKPOINTS[badge.id] || [...badge.prerequisites, 'Final Counselor Review']
    : []

  const [format, setFormat] = useState<'In-Person' | 'Virtual'>('In-Person')
  const [scoutDraft, setScoutDraft] = useState('')
  const [scouts, setScouts] = useState<string[]>([])
  const [checked, setChecked] = useState<string[]>([])
  const [outcome, setOutcome] = useState<'PARTIAL' | 'BLUE_CARD_COMPLETE'>('PARTIAL')
  const [notes, setNotes] = useState('')
  const [copiedId, setCopiedId] = useState('')

  const guardrail = getGuardrailForDate(todayIso())
  const savedRuns: MbSessionRunWire[] = useMemo(() => {
    try {
      const arr = JSON.parse(settings.v42MbRunnerSessionsJson || '[]')
      return Array.isArray(arr) ? arr : []
    } catch {
      return []
    }
  }, [settings.v42MbRunnerSessionsJson])

  if (!badge) return null

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 space-y-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-[10px] font-extrabold uppercase text-gold-700 dark:text-gold-300">
            18 MERIT BADGES · LIVE COUNSELING RUNNER
          </span>
          <h3 className="text-sm sm:text-base font-extrabold">
            Interactive Merit Badge Session Runner ({guardrail.allowed ? 'MB Day Open' : guardrail.shortLabel})
          </h3>
        </div>

        <select
          value={badge.id}
          onChange={(e) => {
            setBadgeId(e.target.value)
            setChecked([])
          }}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-1.5 text-xs font-bold"
        >
          {meritBadges.map((b) => (
            <option key={b.id} value={b.id}>
              {b.is_eagle ? `★ ${b.name}` : b.name}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap gap-2 items-center text-xs">
        {(['In-Person', 'Virtual'] as const).map((fmt) => (
          <button
            key={fmt}
            type="button"
            onClick={() => setFormat(fmt)}
            className={`px-3 py-1.5 rounded-full font-bold ${
              format === fmt ? 'bg-forest-800 text-gold-300' : 'bg-[var(--surface-muted)]'
            }`}
          >
            {fmt}
          </button>
        ))}

        <div className="flex gap-1.5 flex-1 min-w-[220px]">
          <input
            type="text"
            value={scoutDraft}
            onChange={(e) => setScoutDraft(e.target.value)}
            placeholder="Add Scout (e.g. Liam K. (Troop 537))"
            className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-1.5"
          />
          <button
            type="button"
            onClick={() => {
              const s = scoutDraft.trim()
              if (s && !scouts.includes(s)) {
                setScouts([...scouts, s])
                setScoutDraft('')
              }
            }}
            className="px-3 py-1.5 rounded-full bg-gold-500 text-forest-950 font-extrabold"
          >
            + Scout
          </button>
        </div>
      </div>

      {scouts.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {scouts.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setScouts(scouts.filter((x) => x !== s))}
              className="px-2.5 py-1 rounded-full bg-forest-800 text-gold-300 text-xs font-bold"
            >
              {s} ✕
            </button>
          ))}
        </div>
      )}

      <div className="space-y-1.5">
        {checkpoints.map((cp) => {
          const isDone = checked.includes(cp)
          return (
            <label
              key={cp}
              className="rounded-2xl bg-[var(--surface-muted)] px-3.5 py-2.5 flex items-center gap-2.5 text-xs cursor-pointer"
            >
              <input
                type="checkbox"
                checked={isDone}
                onChange={() =>
                  setChecked(isDone ? checked.filter((x) => x !== cp) : [...checked, cp])
                }
              />
              <span className={isDone ? 'font-bold' : ''}>{cp}</span>
            </label>
          )
        })}
      </div>

      <div className="flex flex-wrap gap-2 items-center text-xs">
        <button
          type="button"
          onClick={() => setOutcome('PARTIAL')}
          className={`px-3 py-1.5 rounded-full font-bold ${
            outcome === 'PARTIAL' ? 'bg-gold-500 text-forest-950' : 'bg-[var(--surface-muted)]'
          }`}
        >
          Partial Sign-Off
        </button>
        <button
          type="button"
          onClick={() => setOutcome('BLUE_CARD_COMPLETE')}
          className={`px-3 py-1.5 rounded-full font-bold ${
            outcome === 'BLUE_CARD_COMPLETE'
              ? 'bg-emerald-600 text-white'
              : 'bg-[var(--surface-muted)]'
          }`}
        >
          Blue Card Complete
        </button>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Counselor follow-up notes..."
          className="flex-1 min-w-[200px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-1.5"
        />
        <button
          type="button"
          onClick={async () => {
            const roster =
              scouts.length === 0 && scoutDraft.trim() ? [scoutDraft.trim()] : scouts
            const rec: MbSessionRunWire = {
              id: `mbrun-${Date.now()}`,
              dateIso: todayIso(),
              badgeId: badge.id,
              badgeName: badge.name,
              format,
              scoutsRosterPipe: roster.join('||'),
              checkedCheckpointsPipe: checked.join('||'),
              outcomeStatus: outcome,
              counselorNotes: notes.trim(),
            }
            await onSaveSettings({
              v42MbRunnerSessionsJson: JSON.stringify([rec, ...savedRuns]),
            })
            if (onCreateOrUpdateScoutProgress) {
              const entries = roster.length > 0 ? roster : [`Scout Session (${rec.dateIso})`]
              for (const raw of entries) {
                const name = raw.split('(')[0]?.trim() || raw
                const troop = raw.includes('(')
                  ? raw.split('(')[1]?.split(')')[0]?.trim() || 'Frontier District'
                  : 'Frontier District'
                const match = scoutProgress.find(
                  (sp) =>
                    sp.badge_id === badge.id &&
                    sp.scout_name.toLowerCase() === name.toLowerCase()
                )
                const unionDone = Array.from(
                  new Set([...(match?.prereqs_done || []), ...checked])
                )
                await onCreateOrUpdateScoutProgress({
                  existingId: match?.id,
                  badge_id: badge.id,
                  scout_name: name,
                  troop: match?.troop || troop,
                  status: outcome === 'BLUE_CARD_COMPLETE' ? 'Blue Card Ready' : 'Counseling',
                  prereqs_done: unionDone,
                  notes: [notes.trim(), `Session ${rec.dateIso} (${format})`]
                    .filter(Boolean)
                    .join(' · '),
                })
              }
            }
            setScouts([])
            setScoutDraft('')
            setNotes('')
          }}
          className="px-4 py-1.5 rounded-full bg-forest-800 text-gold-300 font-extrabold"
        >
          Save &amp; Sync Scout Progress
        </button>
      </div>

      {savedRuns.length > 0 && (
        <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
          {savedRuns.slice(0, 3).map((r) => {
            const report = [
              'SCOUTING AMERICA · MERIT BADGE COUNSELOR REPORT',
              `Badge: ${r.badgeName} (${r.format}) · Date: ${r.dateIso}`,
              `Status: ${r.outcomeStatus === 'BLUE_CARD_COMPLETE' ? 'COMPLETED — BLUE CARD READY' : 'PARTIAL'}`,
              `Scouts: ${r.scoutsRosterPipe.split('||').filter(Boolean).join(', ') || '1-on-1'}`,
              ...r.checkedCheckpointsPipe
                .split('||')
                .filter(Boolean)
                .map((c) => `  [x] ${c}`),
              r.counselorNotes ? `Notes: ${r.counselorNotes}` : '',
              'Counselor: Chad Geist · Hawk Mountain Council / Frontier District',
            ]
              .filter(Boolean)
              .join('\n')

            return (
              <div
                key={r.id}
                className="rounded-2xl bg-[var(--surface-muted)] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-extrabold">
                    {r.badgeName} · {r.dateIso}
                  </span>{' '}
                  <span className="text-[var(--ink-secondary)]">
                    ({r.outcomeStatus === 'BLUE_CARD_COMPLETE' ? 'Blue Card Ready' : 'Partial'})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard?.writeText(report)
                    setCopiedId(r.id)
                    setTimeout(() => setCopiedId(''), 2000)
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--surface-card)] font-bold"
                >
                  {copiedId === r.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copiedId === r.id ? 'Copied!' : 'Blue Card Report'}
                </button>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}

// ============================================================================
// 7. 1-TAP "TEXT TODAY'S GAME PLAN" + iPHONE MAGSAFE STANDBY NIGHTSTAND MODE
// ============================================================================

type RecipientKey = 'ALYSSA' | 'KIDS' | 'DONNA' | 'DANNY'

export function DailyGamePlanSmsAndStandByWebCard({ data }: { data: BootstrapData }) {
  const [recipient, setRecipient] = useState<RecipientKey>('ALYSSA')
  const [dayMode, setDayMode] = useState<'today' | 'tomorrow'>('today')
  const [copied, setCopied] = useState(false)
  const [showStandBy, setShowStandBy] = useState(false)

  const dateIso = useMemo(() => {
    if (dayMode === 'tomorrow') {
      return new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)
    }
    return todayIso()
  }, [dayMode])

  const digest = useMemo(() => {
    const guardrail = getGuardrailForDate(dateIso)
    const dayShift = data.shifts.find((s) => s.date === dateIso)
    const clinic = dayShift ? data.clinics.find((c) => c.id === dayShift.clinic_id) : undefined
    const weather =
      PA_ROAD_CONDITIONS.find((w) => w.id === data.settings.v42RoadWeatherMode) ||
      PA_ROAD_CONDITIONS[0]
    const errands = parseCorridorErrandsJson(data.settings.v42CorridorErrandsJson)

    if (recipient === 'ALYSSA') {
      const lines = [`Game Plan for ${dateIso} (${guardrail.shortLabel}):`]
      if (dayShift && clinic) {
        const leave = computeLeaveByLocal(
          dayShift.start_time,
          clinic.est_drive_minutes + weather.extraMinutes,
          dayShift.buffer_minutes
        )
        lines.push(
          `• Clinic: Derm Partners ${clinic.name} (${formatTime12h(dayShift.start_time)}–${formatTime12h(dayShift.end_time)}) · Leave Birdsboro by ${formatTime12h(leave)}.`
        )
        const onRoute = matchOnRouteErrandsForClinic(clinic.id, errands, data.familyItems)
        if (onRoute.length > 0) {
          lines.push(
            `• On route home: ${onRoute
              .slice(0, 3)
              .map((e) => `${e.title} (${e.forWho})`)
              .join(', ')}.`
          )
        }
      } else {
        lines.push('• Clinic: Off (home base in Birdsboro).')
      }
      const fam = data.familyItems
        .filter(
          (f) =>
            !f.completed &&
            (f.due_date === dateIso ||
              (!f.due_date && ['alyssa', 'aubree', 'chase', 'football'].includes(f.lane)))
        )
        .slice(0, 4)
      if (fam.length > 0) {
        lines.push(`• Family & Kids: ${fam.map((f) => `${f.title} (${f.lane})`).join(' | ')}`)
      }
      return lines.join('\n')
    }

    if (recipient === 'KIDS') {
      const lines = [
        `Hey Aubree & Chase — ${dateIso} Game Plan:`,
        `• Evening Rhythm: ${guardrail.label}`,
      ]
      const kidItems = data.familyItems
        .filter((f) => !f.completed && ['aubree', 'chase', 'football'].includes(f.lane))
        .slice(0, 5)
      if (kidItems.length > 0) {
        kidItems.forEach((k) => lines.push(`• ${k.lane.toUpperCase()}: ${k.title}`))
      } else {
        lines.push('• Checklists all clear — great job on Scouting & sports!')
      }
      return lines.join('\n')
    }

    if (recipient === 'DONNA') {
      const donnaOpen = [
        ...errands.filter((e) => !e.completed && e.forWho.toLowerCase().includes('donna')).map((e) => e.title),
        ...data.familyItems.filter((f) => !f.completed && f.lane === 'donna').map((f) => f.title),
      ]
      const uniq = Array.from(new Set(donnaOpen))
      return [
        `Hi Mom — checking in for ${dateIso}!`,
        clinic ? `Working at ${clinic.name} (${corridorForClinic(clinic.id).shortLabel}) today.` : '',
        uniq.length > 0
          ? `On my list for you: ${uniq.slice(0, 4).join(', ')}. Let me know if you need anything else!`
          : 'My errand list for you is all caught up — text me if you need anything picked up!',
      ]
        .filter(Boolean)
        .join('\n')
    }

    const team = data.phillyTeams.find((t) => t.record)
    return `Hey Danny! Hope everything's going great in SC.${team ? ` ${team.name} at ${team.record}.` : ''} Let's catch up soon!`
  }, [recipient, dateIso, data])

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 space-y-3.5 shadow-sm">
      {showStandBy && (
        <IphoneMagSafeStandByOverlay data={data} onClose={() => setShowStandBy(false)} />
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-[10px] font-extrabold uppercase text-gold-700 dark:text-gold-300">
            FAMILY SMS DIGEST &amp; iPHONE MAGSAFE STANDBY
          </span>
          <h3 className="text-sm sm:text-base font-extrabold">
            1-Tap Text Today&apos;s Game Plan &amp; Nightstand StandBy Mode
          </h3>
        </div>

        <div className="flex items-center gap-2">
          {(['today', 'tomorrow'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setDayMode(m)}
              className={`px-3 py-1 rounded-full text-xs font-bold capitalize ${
                dayMode === m ? 'bg-forest-800 text-gold-300' : 'bg-[var(--surface-muted)]'
              }`}
            >
              {m}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowStandBy(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#09140f] text-gold-300 text-xs font-extrabold border border-gold-500/30"
          >
            <Moon className="w-3.5 h-3.5" />
            StandBy Dock
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['ALYSSA', 'Alyssa (Co-Captain)'],
            ['KIDS', 'Aubree & Chase'],
            ['DONNA', 'Mom (Donna)'],
            ['DANNY', 'Danny (SC)'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setRecipient(k)}
            className={`px-3 py-1.5 rounded-full text-xs font-bold ${
              recipient === k ? 'bg-gold-500 text-forest-950' : 'bg-[var(--surface-muted)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <pre className="rounded-2xl bg-[var(--surface-muted)] p-3.5 text-xs whitespace-pre-wrap font-sans">
        {digest}
      </pre>

      <div className="flex flex-wrap gap-2">
        <a
          href={`sms:${recipient === 'ALYSSA' ? data.settings.alyssaPhone || '' : ''}?&body=${encodeURIComponent(digest)}`}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-forest-800 hover:bg-forest-700 text-gold-300 text-xs font-extrabold"
        >
          <Send className="w-3.5 h-3.5" />
          Open in Messages / SMS
        </a>
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard?.writeText(digest)
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[var(--border-subtle)] text-xs font-bold"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Copied!' : 'Copy Text'}
        </button>
      </div>
    </section>
  )
}

export function IphoneMagSafeStandByOverlay({
  data,
  onClose,
}: {
  data: BootstrapData
  onClose: () => void
}) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 10_000)
    return () => window.clearInterval(id)
  }, [])

  const targetDate =
    now.getHours() >= 18
      ? new Date(now.getTime() + 86_400_000).toISOString().slice(0, 10)
      : todayIso()
  const shift = data.shifts.find((s) => s.date === targetDate)
  const clinic = shift ? data.clinics.find((c) => c.id === shift.clinic_id) : undefined
  const guardrail = getGuardrailForDate(targetDate)
  const kidsOpen = data.familyItems
    .filter((f) => !f.completed && ['alyssa', 'aubree', 'chase', 'football'].includes(f.lane))
    .slice(0, 3)
  const kia23 = data.vehicles.find((v) => v.id === 'kia-2023')
  const kia16 = data.vehicles.find((v) => v.id === 'kia-2016')

  return (
    <div className="fixed inset-0 z-50 bg-[#050b08] text-[#f3ead3] flex flex-col justify-between p-6 sm:p-10 ios-safe-top ios-safe-bottom">
      <div className="flex items-center justify-between">
        <span className="text-xs font-extrabold tracking-widest uppercase text-gold-400">
          GEIST STANDBY · {now.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white"
          aria-label="Exit StandBy Mode"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="grid md:grid-cols-2 gap-6 items-center my-auto">
        <div>
          <div className="text-6xl sm:text-7xl font-extrabold font-mono tracking-tight text-[#f6eed9]">
            {now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
          </div>
          <div className="mt-2 text-sm font-bold text-emerald-300">
            Scouting Rhythm ({targetDate}): {guardrail.label}
          </div>
          <div className="mt-1 text-xs text-gold-300/85 font-mono">
            2023 Kia Soul: {kia23?.odometer ?? 0} mi · Alyssa 2016 Soul: {kia16?.odometer ?? 0} mi
          </div>
        </div>

        <div className="rounded-3xl bg-[#0e1f17] border border-gold-500/20 p-5 space-y-2.5">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-gold-400">
            {now.getHours() >= 18 ? "TOMORROW'S CLINIC & FAMILY BRIEF" : "TODAY'S CLINIC & FAMILY BRIEF"}
          </div>
          <div className="text-xl font-extrabold text-white">
            {shift && clinic
              ? `Derm Partners ${clinic.name} · Leave 19508 by ${formatTime12h(shift.leave_by)}`
              : `Off Clinic · ${guardrail.shortLabel}`}
          </div>
          {kidsOpen.map((item) => (
            <div key={item.id} className="text-sm text-white/85">
              • <strong className="capitalize">{item.lane}:</strong> {item.title}
            </div>
          ))}
        </div>
      </div>

      <div className="text-[11px] text-white/45 text-center">
        OLED Low-Glare StandBy · Rotate iPhone 15 Plus on MagSafe Dock or tap X to exit
      </div>
    </div>
  )
}
