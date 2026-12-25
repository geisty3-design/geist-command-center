import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Calendar,
  Car,
  Check,
  Copy,
  Download,
  Navigation,
  Play,
  Share2,
  Smartphone,
  Square,
  Trash2,
} from 'lucide-react'
import type { BootstrapData, Clinic, FamilyItem, TabId } from '../types'
import {
  DEFAULT_DEDUCTION_MILES,
  DEFAULT_RATE_PER_MILE,
  formatUsd,
  isClinicReimbursable,
  todayIso,
} from '../utils/date'

// ============================================================================
// VERSION 4.1.0 — ALYSSA'S iPHONE 15 PLUS CO-CAPTAIN EDITION & WEB GPS TRACKER
// 1. iPhone 15 Plus (6.7" Super Retina XDR + Dynamic Island + Home Indicator)
//    Co-Captain Hub: 1-tap iOS Standalone Profile Lock, Safari "Add to Home Screen"
//    guide, 1-tap Apple Calendar (.ics) export for shared family/kids events,
//    and 1-tap Share Link to text/AirDrop straight to Alyssa's iPhone 15 Plus!
// 2. Live Browser / iPhone GPS Route & Mileage Tracker (`v41GpsTripsJson` — 1:1
//    compatible with Chad's Pixel Bluetooth-to-GPS trips via Google Drive sync!).
// ============================================================================

export const ALYSSA_IPHONE_CO_CAPTAIN_URL =
  'https://geisty3-design.github.io/geist-command-center/?profile=alyssa'

export interface WebGpsDriveTripRecord {
  id: string
  dateIso: string
  vehicleId: string
  triggerSource: 'BLUETOOTH_AUTO' | 'MANUAL_GPS'
  bluetoothDeviceName: string
  startEpochMs: number
  endEpochMs: number
  startLat: number
  startLon: number
  endLat: number
  endLon: number
  startPlaceLabel: string
  endPlaceLabel: string
  matchedClinicId: string
  gpsMiles: number
  durationMinutes: number
  tripCategory: 'WORK_CLINIC' | 'SCOUTING' | 'PERSONAL'
  reimbursableMiles: number
  reimbursementUsd: number
  scoutingDeductibleUsd: number
  odometerAppliedMiles: number
  encodedPolyline: string
  notes: string
}

const BIRDSBORO_HOME = { lat: 40.2637, lon: -75.8041 }

const WEB_CLINIC_COORDS: Record<string, [number, number]> = {
  douglassville: [40.2568, -75.7363],
  exeter: [40.3198, -75.8624],
  pottstown: [40.2464, -75.6115],
  wyomissing: [40.3304, -75.966],
  'west-lawn': [40.3248, -75.9955],
  exton: [40.044, -75.629],
  oaks: [40.1282, -75.4552],
  kutztown: [40.5184, -75.7885],
  'king-of-prussia': [40.0895, -75.391],
  'west-chester': [39.9696, -75.5934],
  macungie: [40.5284, -75.5455],
  lansdale: [40.2429, -75.2846],
  'plymouth-meeting': [40.1065, -75.2804],
  lancaster: [40.0548, -76.3578],
  'bryn-mawr': [40.0148, -75.3168],
  roxborough: [40.0329, -75.2215],
  whitehall: [40.6354, -75.4924],
  schnecksville: [40.6687, -75.6085],
  'drexel-hill': [39.9471, -75.2924],
  'laurys-station': [40.7204, -75.529],
  hatboro: [40.1807, -75.1074],
  annville: [40.3301, -76.5105],
  'ridley-park': [39.8821, -75.3249],
  doylestown: [40.3282, -75.1077],
  'south-philly': [39.9255, -75.1695],
  'port-richmond': [39.9885, -75.108],
  'lexington-park': [40.0558, -75.0496],
  nephi: [40.0835, -75.0265],
  'bensalem-bristol': [40.1296, -74.9465],
  torresdale: [40.083, -74.985],
  'bensalem-street': [40.1068, -74.9498],
  newtown: [40.2335, -74.9318],
  'york-pine-grove': [39.9315, -76.688],
  'oxford-valley': [40.1856, -74.8732],
  'york-powder-mill': [39.9225, -76.696],
  'yardley-floral-vale': [40.2215, -74.8648],
  hanover: [39.8215, -76.981],
  'east-stroudsburg': [41.0012, -75.1815],
  lewisburg: [40.9645, -76.8844],
  chambersburg: [39.9592, -77.6415],
  'hockessin-de': [39.7865, -75.6924],
  'north-wilmington-de': [39.8065, -75.5468],
  'newark-de': [39.6795, -75.7165],
  'middletown-de': [39.4495, -75.7168],
  'dover-governors-de': [39.1492, -75.5275],
  'dover-wolf-creek-de': [39.1725, -75.541],
  'lewes-de': [38.7712, -75.1435],
  'sparks-md': [39.5315, -76.6525],
  'westminster-md': [39.5665, -76.9845],
  'owings-mills-md': [39.4205, -76.7805],
  'catonsville-md': [39.2721, -76.7318],
}

function haversineMiles(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 3958.8
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLon = ((lon2 - lon1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)))
}

function snapPlace(lat: number, lon: number, clinics: Clinic[]): { label: string; clinicId: string } {
  const distHome = haversineMiles(lat, lon, BIRDSBORO_HOME.lat, BIRDSBORO_HOME.lon)
  let bestClinic: { id: string; name: string; dist: number } | null = null
  for (const c of clinics) {
    const pt = WEB_CLINIC_COORDS[c.id]
    if (!pt) continue
    const d = haversineMiles(lat, lon, pt[0], pt[1])
    if (!bestClinic || d < bestClinic.dist) {
      bestClinic = { id: c.id, name: c.name, dist: d }
    }
  }
  if (bestClinic && bestClinic.dist <= 1.35 && (bestClinic.dist < distHome || distHome > 0.8)) {
    return { label: `Derm Partners ${bestClinic.name}`, clinicId: bestClinic.id }
  }
  if (distHome <= 1.35) {
    return { label: 'Birdsboro Home (19508)', clinicId: '' }
  }
  return { label: `GPS (${lat.toFixed(3)}, ${lon.toFixed(3)})`, clinicId: '' }
}

function decodePolyline(encoded: string): [number, number][] {
  if (!encoded) return []
  return encoded
    .split(';')
    .map((tok) => {
      const [a, b] = tok.split(',').map(Number)
      return Number.isFinite(a) && Number.isFinite(b) ? ([a, b] as [number, number]) : null
    })
    .filter((x): x is [number, number] => x !== null)
}

function encodePolyline(points: [number, number][], maxPts = 80): string {
  if (points.length === 0) return ''
  const sampled =
    points.length <= maxPts
      ? points
      : Array.from({ length: maxPts }, (_, idx) => {
          const src = Math.min(
            points.length - 1,
            Math.round((idx * (points.length - 1)) / (maxPts - 1))
          )
          return points[src]
        })
  return sampled.map(([la, lo]) => `${la.toFixed(5)},${lo.toFixed(5)}`).join(';')
}

function parseTrips(raw: string | undefined): WebGpsDriveTripRecord[] {
  if (!raw) return []
  try {
    const arr = JSON.parse(raw)
    return Array.isArray(arr) ? (arr as WebGpsDriveTripRecord[]) : []
  } catch {
    return []
  }
}

// ============================================================================
// 1. ALYSSA'S iPHONE 15 PLUS CO-CAPTAIN CARD + APPLE CALENDAR (.ICS) BRIDGE
// ============================================================================

export function AlyssaIphone15PlusCoCaptainCard({
  activeProfileId,
  familyItems,
  settings,
  onActivateAlyssaMode,
}: {
  activeProfileId: string
  familyItems: FamilyItem[]
  settings: Record<string, string>
  onActivateAlyssaMode: () => Promise<void>
}) {
  const [copied, setCopied] = useState(false)
  const [dismissedGuide, setDismissedGuide] = useState(false)

  const isIosDevice = useMemo(() => {
    if (typeof navigator === 'undefined') return false
    return /iPhone|iPad|iPod/i.test(navigator.userAgent)
  }, [])

  const isStandaloneHomeScreen = useMemo(() => {
    if (typeof window === 'undefined') return false
    const nav = window.navigator as Navigator & { standalone?: boolean }
    return (
      Boolean(nav.standalone) ||
      window.matchMedia?.('(display-mode: standalone)')?.matches === true
    )
  }, [])

  const downloadAppleCalendarIcs = () => {
    const upcoming = familyItems.filter((f) => !f.completed && f.due_date)
    const stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z'
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Geist Command Center//Alyssa iPhone 15 Plus//EN',
      'CALSCALE:GREGORIAN',
      'X-WR-CALNAME:Geist Family & Scouting',
    ]
    for (const item of upcoming) {
      const dt = item.due_date.replace(/-/g, '')
      lines.push(
        'BEGIN:VEVENT',
        `UID:geist-family-${item.id}@geistcommand`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${dt}`,
        `SUMMARY:${(item.title || '').replace(/[\r\n]+/g, ' ')} (${item.lane})`,
        `DESCRIPTION:${(item.notes || item.subtag || '').replace(/[\r\n]+/g, ' ')}`,
        'END:VEVENT'
      )
    }
    lines.push('END:VCALENDAR')
    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `Geist_Family_Schedule_${todayIso()}.ics`
    a.click()
    URL.revokeObjectURL(url)
  }

  const shareOrCopyAlyssaLink = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Alyssa's Geist Command Center (iPhone 15 Plus)",
          text: "Open in Safari on your iPhone 15 Plus, then tap Share -> Add to Home Screen for our Family Hub, 2016 Kia Soul & Kids' Scoutbook:",
          url: ALYSSA_IPHONE_CO_CAPTAIN_URL,
        })
        return
      } catch {
        // user cancelled share sheet -> fallback copy
      }
    }
    await navigator.clipboard?.writeText(ALYSSA_IPHONE_CO_CAPTAIN_URL)
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
  }

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 space-y-3.5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-forest-900 text-gold-400 flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-gold-500/20 text-gold-800 dark:text-gold-300 text-[10px] font-extrabold">
                iPHONE 15 PLUS READY
              </span>
              <h3 className="text-sm sm:text-base font-extrabold">
                Alyssa&apos;s Co-Captain iPhone 15 Plus Hub
              </h3>
            </div>
            <p className="text-xs text-[var(--ink-secondary)]">
              6.7&quot; Dynamic Island safe-area layout · 2016 Kia Soul · Kids&apos; Scoutbook &amp; Apple Calendar sync
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeProfileId !== 'alyssa' && (
            <button
              type="button"
              onClick={onActivateAlyssaMode}
              className="px-3.5 py-1.5 rounded-full bg-forest-800 hover:bg-forest-700 text-gold-300 text-xs font-extrabold"
            >
              Switch to Alyssa Mode
            </button>
          )}
          <button
            type="button"
            onClick={shareOrCopyAlyssaLink}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gold-500 hover:bg-gold-400 text-forest-950 text-xs font-extrabold"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
            {copied ? 'Copied Alyssa Link!' : 'Send to Alyssa iPhone'}
          </button>
          <button
            type="button"
            onClick={downloadAppleCalendarIcs}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--border-subtle)] hover:bg-[var(--surface-muted)] text-xs font-bold"
          >
            <Calendar className="w-3.5 h-3.5" />
            Apple Calendar (.ics)
          </button>
        </div>
      </div>

      {/* First-launch iOS Safari / Home Screen Setup Tip */}
      {!dismissedGuide && (isIosDevice || activeProfileId === 'alyssa' || !settings.iosGuideSeen) && (
        <div className="rounded-2xl bg-[var(--surface-muted)] px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            {isStandaloneHomeScreen ? (
              <div className="font-bold text-emerald-700 dark:text-emerald-300">
                ✓ Installed on Home Screen!{activeProfileId !== 'alyssa' ? ' Tap "Switch to Alyssa Mode" once to lock this iPhone to Alyssa + 2016 Kia Soul.' : ' Synced to Alyssa Co-Captain + 2016 Kia Soul.'}
              </div>
            ) : (
              <>
                <div className="font-bold">
                  Install on Alyssa&apos;s iPhone 15 Plus (Zero App Store Fee):
                </div>
                <div className="text-[var(--ink-secondary)]">
                  1. Open <span className="font-mono">{ALYSSA_IPHONE_CO_CAPTAIN_URL}</span> in <strong>Safari</strong> &rarr; 2. Tap <strong>Share</strong> (bottom bar) &rarr; 3. Tap <strong>Add to Home Screen</strong>.
                </div>
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard?.writeText(ALYSSA_IPHONE_CO_CAPTAIN_URL)
                setCopied(true)
                setTimeout(() => setCopied(false), 2000)
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--surface-card)] font-bold"
            >
              <Copy className="w-3 h-3" />
              Copy URL
            </button>
            <button
              type="button"
              onClick={() => setDismissedGuide(true)}
              className="text-[11px] text-[var(--ink-secondary)] underline"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

// ============================================================================
// 2. iPHONE 15 PLUS FLOATING BOTTOM THUMB NAVIGATION BAR (6.7" ERGONOMICS)
// ============================================================================

export function Iphone15PlusBottomThumbBar({
  tabs,
  activeTab,
  onSelectTab,
}: {
  tabs: { id: TabId; label: string; shortLabel: string; icon: typeof Calendar }[]
  activeTab: TabId
  onSelectTab: (id: TabId) => void
}) {
  const colsClass =
    tabs.length === 4
      ? 'grid-cols-4'
      : tabs.length === 3
        ? 'grid-cols-3'
        : tabs.length === 2
          ? 'grid-cols-2'
          : 'grid-cols-5'

  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-forest-950/95 dark:bg-[#0b1512]/95 backdrop-blur-xl border-t border-white/10 text-white ios-safe-bottom"
    >
      <div className={`grid ${colsClass} gap-1 px-2 pt-1.5 pb-1`}>
        {tabs.map((tab) => {
          const Icon = tab.icon
          const isWorkOrDrivingSlot = tab.id === 'work' || tab.id === 'driving'
          const isCurrent =
            activeTab === tab.id ||
            (tab.id === 'rhythm' && activeTab === 'calendar') ||
            (tab.id === 'journal' && activeTab === 'downtime') ||
            (isWorkOrDrivingSlot &&
              (activeTab === 'work' ||
                activeTab === 'driving' ||
                activeTab === 'clock' ||
                activeTab === 'commute'))
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`flex flex-col items-center justify-center py-1.5 rounded-2xl transition-all ${
                isCurrent ? 'bg-forest-800 text-gold-300 font-extrabold' : 'text-forest-100/75'
              }`}
            >
              <Icon className={`w-4 h-4 ${isCurrent ? 'text-gold-300' : ''}`} />
              <span className="text-[10px] mt-0.5 leading-tight">{tab.shortLabel}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}

// ============================================================================
// 3. LIVE GPS ROUTE & MILEAGE TRACKER CARD (SYNCED WITH PIXEL BLUETOOTH TRIPS)
// ============================================================================

const PERSISTED_WEB_GPS_KEY = 'geist_active_web_gps_drive_v42'

interface PersistedWebGpsSession {
  vehicleId: string
  triggerSource: 'BLUETOOTH_AUTO' | 'MANUAL_GPS'
  bluetoothDeviceName: string
  startEpoch: number
  miles: number
  points: [number, number][]
}

export function WebGpsRouteAndMileageCard({
  clinics,
  vehicles,
  activeVehicleId,
  settings,
  autoGpsCommand,
  onConsumeAutoGpsCommand,
  hasActiveClockPunch = false,
  onQuickClockInAtClinic,
  onSaveSettings,
  onAdjustVehicleOdometer,
}: {
  clinics: Clinic[]
  vehicles: BootstrapData['vehicles']
  activeVehicleId: string
  settings: Record<string, string>
  autoGpsCommand?: 'start' | 'stop' | null
  onConsumeAutoGpsCommand?: () => void
  hasActiveClockPunch?: boolean
  onQuickClockInAtClinic?: (clinicId: string, gpsMiles: number) => Promise<void>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
  onAdjustVehicleOdometer: (vehicleId: string, deltaMiles: number) => Promise<void>
}) {
  const trips = useMemo(() => parseTrips(settings.v41GpsTripsJson), [settings.v41GpsTripsJson])
  const [recording, setRecording] = useState(false)
  const [liveMiles, setLiveMiles] = useState(0)
  const [liveSpeedMph, setLiveSpeedMph] = useState(0)
  const [livePoints, setLivePoints] = useState<[number, number][]>([])
  const [startEpoch, setStartEpoch] = useState(0)
  const [gpsError, setGpsError] = useState('')
  const [arrivalPrompt, setArrivalPrompt] = useState<{
    clinicId: string
    clinicName: string
    gpsMiles: number
  } | null>(null)
  const watchIdRef = useRef<number | null>(null)
  const lastAcceptedRef = useRef<{ lat: number; lon: number; ts: number } | null>(null)
  const milesRef = useRef(0)
  const ptsRef = useRef<[number, number][]>([])
  const triggerSrcRef = useRef<'BLUETOOTH_AUTO' | 'MANUAL_GPS'>('MANUAL_GPS')
  const btNameRef = useRef('')

  const savePersistedActiveDrive = () => {
    try {
      const payload: PersistedWebGpsSession = {
        vehicleId: activeVehicleId || 'kia-2023',
        triggerSource: triggerSrcRef.current,
        bluetoothDeviceName: btNameRef.current,
        startEpoch: startEpoch || Date.now(),
        miles: milesRef.current,
        points: ptsRef.current,
      }
      localStorage.setItem(PERSISTED_WEB_GPS_KEY, JSON.stringify(payload))
    } catch {
      // ignore storage quota errors
    }
  }

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current)
      }
    }
  }, [])

  const startLiveGps = (fromShortcut = false) => {
    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported in this browser.')
      return
    }
    setGpsError('')
    setArrivalPrompt(null)
    triggerSrcRef.current = fromShortcut ? 'BLUETOOTH_AUTO' : 'MANUAL_GPS'
    btNameRef.current = fromShortcut ? "Alyssa's 2016 Kia Soul (Shortcuts)" : ''
    milesRef.current = 0
    ptsRef.current = []
    lastAcceptedRef.current = null
    const startedNow = Date.now()
    setLiveMiles(0)
    setLiveSpeedMph(0)
    setLivePoints([])
    setStartEpoch(startedNow)
    setRecording(true)
    savePersistedActiveDrive()

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy, speed } = pos.coords
        if (accuracy && accuracy > 55) return
        const now = pos.timestamp || Date.now()
        const mph = speed && speed > 0 ? speed * 2.2369363 : 0
        setLiveSpeedMph(Math.round(mph))

        const prev = lastAcceptedRef.current
        if (!prev) {
          lastAcceptedRef.current = { lat: latitude, lon: longitude, ts: now }
          ptsRef.current = [[latitude, longitude]]
          setLivePoints([...ptsRef.current])
          savePersistedActiveDrive()
          return
        }
        const segMi = haversineMiles(prev.lat, prev.lon, latitude, longitude)
        const dtHrs = Math.max(1, now - prev.ts) / 3_600_000
        const impliedMph = segMi / dtHrs
        if (segMi >= 0.015 && impliedMph <= 125 && (impliedMph >= 1.6 || mph >= 1.6)) {
          milesRef.current += segMi
          lastAcceptedRef.current = { lat: latitude, lon: longitude, ts: now }
          ptsRef.current = [...ptsRef.current, [latitude, longitude]]
          setLiveMiles(Math.round(milesRef.current * 100) / 100)
          setLivePoints([...ptsRef.current])
          savePersistedActiveDrive()
        }
      },
      (err) => {
        setGpsError(err.message || 'Unable to read GPS location.')
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 15000 }
    )
  }

  const stopAndSaveLiveGps = async () => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current)
      watchIdRef.current = null
    }
    setRecording(false)

    // Restore from persisted localStorage if triggered by iPhone Shortcuts `?autogps=stop` reload!
    let pts = ptsRef.current
    let rawMiles = milesRef.current
    let effStart = startEpoch
    let effVeh = activeVehicleId || 'kia-2023'
    let effSrc = triggerSrcRef.current
    let effBt = btNameRef.current
    try {
      const rawPersisted = localStorage.getItem(PERSISTED_WEB_GPS_KEY)
      if (rawPersisted) {
        const parsed = JSON.parse(rawPersisted) as PersistedWebGpsSession
        if (pts.length === 0 && Array.isArray(parsed.points) && parsed.points.length > 0) {
          pts = parsed.points
          rawMiles = parsed.miles || 0
          effStart = parsed.startEpoch || Date.now() - 60_000
          effVeh = parsed.vehicleId || effVeh
          effSrc = parsed.triggerSource || effSrc
          effBt = parsed.bluetoothDeviceName || effBt
        }
      }
      localStorage.removeItem(PERSISTED_WEB_GPS_KEY)
    } catch {
      // ignore
    }

    const endEpoch = Date.now()
    const gpsMi = Math.round(rawMiles * 100) / 100
    if (pts.length === 0) return

    const first = pts[0]
    const last = pts[pts.length - 1]
    const startSnap = snapPlace(first[0], first[1], clinics)
    const endSnap = snapPlace(last[0], last[1], clinics)
    const matchedClinicId = endSnap.clinicId || startSnap.clinicId || ''
    const dateIso = todayIso()
    const category: WebGpsDriveTripRecord['tripCategory'] = matchedClinicId
      ? 'WORK_CLINIC'
      : 'PERSONAL'

    const rate = Number(settings.reimbRatePerMile) || DEFAULT_RATE_PER_MILE
    const deduct = Number(settings.reimbDeductionMiles) || DEFAULT_DEDUCTION_MILES
    const priorWorkMilesToday = trips
      .filter(
        (t) =>
          t.dateIso === dateIso &&
          t.tripCategory === 'WORK_CLINIC' &&
          (!t.matchedClinicId || isClinicReimbursable(t.matchedClinicId))
      )
      .reduce((s, t) => s + t.gpsMiles, 0)
    const remDeduct = Math.max(0, deduct - Math.min(deduct, priorWorkMilesToday))

    const reimbMi =
      category === 'WORK_CLINIC' && (!matchedClinicId || isClinicReimbursable(matchedClinicId))
        ? Math.round(Math.max(0, gpsMi - remDeduct) * 100) / 100
        : 0
    const reimbUsd = Math.round(reimbMi * rate * 100) / 100
    const odoAdded = Math.max(0, Math.round(gpsMi))

    const record: WebGpsDriveTripRecord = {
      id: `gps-${Date.now()}`,
      dateIso,
      vehicleId: effVeh,
      triggerSource: effSrc,
      bluetoothDeviceName: effBt,
      startEpochMs: effStart || endEpoch - 60_000,
      endEpochMs: endEpoch,
      startLat: first[0],
      startLon: first[1],
      endLat: last[0],
      endLon: last[1],
      startPlaceLabel: startSnap.label,
      endPlaceLabel: endSnap.label,
      matchedClinicId,
      gpsMiles: gpsMi,
      durationMinutes: Math.max(1, Math.round((endEpoch - (effStart || endEpoch)) / 60_000)),
      tripCategory: category,
      reimbursableMiles: reimbMi,
      reimbursementUsd: reimbUsd,
      scoutingDeductibleUsd: 0,
      odometerAppliedMiles: odoAdded,
      encodedPolyline: encodePolyline(pts),
      notes: '',
    }

    const updated = [record, ...trips]
    await onSaveSettings({ v41GpsTripsJson: JSON.stringify(updated) })
    if (odoAdded > 0) {
      await onAdjustVehicleOdometer(record.vehicleId, odoAdded)
    }

    // Item 3: 0.45 mi Clinic Arrival Geofence -> 1-Tap Clock-In Prompt!
    if (endSnap.clinicId && !hasActiveClockPunch && settings.v42GpsAutoClockPromptEnabled !== 'false') {
      const coord = WEB_CLINIC_COORDS[endSnap.clinicId]
      const dist = coord ? haversineMiles(last[0], last[1], coord[0], coord[1]) : 99
      if (dist <= 0.45) {
        const cName = clinics.find((c) => c.id === endSnap.clinicId)?.name || endSnap.clinicId
        setArrivalPrompt({
          clinicId: endSnap.clinicId,
          clinicName: cName,
          gpsMiles: gpsMi,
        })
      }
    }
  }

  // Handle Apple Shortcuts `?autogps=start` / `?autogps=stop` deep-link triggers automatically!
  useEffect(() => {
    if (!autoGpsCommand) return
    if (autoGpsCommand === 'start' && !recording) {
      startLiveGps(true)
    } else if (autoGpsCommand === 'stop') {
      void stopAndSaveLiveGps()
    }
    onConsumeAutoGpsCommand?.()
  }, [autoGpsCommand]) // eslint-disable-line react-hooks/exhaustive-deps

  const activeVehName =
    vehicles.find((v) => v.id === activeVehicleId)?.name || '2023 Kia Soul'

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 space-y-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center ${
              recording ? 'bg-emerald-600 text-white' : 'bg-forest-900 text-gold-400'
            }`}
          >
            <Navigation className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold">
              Live GPS Route &amp; Auto-Mileage Ledger ({activeVehName})
            </h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              Syncs hands-free Kia Bluetooth GPS drives from Pixel + Apple Shortcuts 2016 Kia Soul Auto-GPS on Alyssa&apos;s iPhone 15 Plus
            </p>
          </div>
        </div>

        {!recording ? (
          <button
            type="button"
            onClick={() => startLiveGps(false)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-forest-800 hover:bg-forest-700 text-gold-300 text-xs font-extrabold"
          >
            <Play className="w-3.5 h-3.5" />
            Start GPS Drive
          </button>
        ) : (
          <button
            type="button"
            onClick={stopAndSaveLiveGps}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-red-600 hover:bg-red-500 text-white text-xs font-extrabold"
          >
            <Square className="w-3.5 h-3.5" />
            Stop &amp; Save ({liveMiles.toFixed(2)} mi)
          </button>
        )}
      </div>

      {arrivalPrompt && onQuickClockInAtClinic && (
        <div className="rounded-2xl bg-emerald-600 text-white p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs">
            <div className="font-extrabold text-sm">
              🏥 Arrived at Derm Partners {arrivalPrompt.clinicName} · Clock In ($21.96/hr)?
            </div>
            <div className="text-white/90">
              Parked within 0.45 mi · {arrivalPrompt.gpsMiles.toFixed(2)} mi GPS route saved &amp; ready to link to today&apos;s shift.
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                await onQuickClockInAtClinic(arrivalPrompt.clinicId, arrivalPrompt.gpsMiles)
                setArrivalPrompt(null)
              }}
              className="px-4 py-2 rounded-full bg-gold-500 text-forest-950 text-xs font-extrabold"
            >
              Clock In Now
            </button>
            <button
              type="button"
              onClick={() => setArrivalPrompt(null)}
              className="px-2.5 py-1.5 rounded-full bg-white/15 text-xs font-bold"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {gpsError && <div className="text-xs text-red-600 font-semibold">{gpsError}</div>}

      {recording && (
        <div className="rounded-2xl bg-forest-950 text-white p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[10px] font-extrabold text-gold-400 uppercase">
                LIVE GPS ROUTE RECORDING
              </div>
              <div className="text-2xl font-extrabold font-mono">{liveMiles.toFixed(2)} mi</div>
            </div>
            <div className="text-right">
              <div className="text-sm font-bold text-emerald-400">{liveSpeedMph} mph</div>
              <div className="text-[11px] text-white/75">{livePoints.length} GPS breadcrumbs</div>
            </div>
          </div>
          {livePoints.length >= 2 && <SvgRoutePolyline points={livePoints} />}
        </div>
      )}

      {trips.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <span>Recorded GPS Drives ({trips.length})</span>
            <span className="font-mono text-emerald-700 dark:text-emerald-300">
              {trips.reduce((s, t) => s + (t.gpsMiles || 0), 0).toFixed(1)} GPS mi ·{' '}
              {formatUsd(trips.reduce((s, t) => s + (t.reimbursementUsd || 0), 0))} reimb
            </span>
          </div>

          {trips.slice(0, 6).map((trip) => {
            const pts = decodePolyline(trip.encodedPolyline)
            return (
              <div
                key={trip.id}
                className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-2 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold text-gold-700 dark:text-gold-300 flex items-center gap-1.5">
                      <Car className="w-3.5 h-3.5" />
                      {trip.dateIso} · {trip.vehicleId === 'kia-2016' ? "Alyssa's 2016 Soul" : '2023 Kia Soul'} ·{' '}
                      {trip.triggerSource === 'BLUETOOTH_AUTO' ? 'Kia Bluetooth Auto' : 'Live GPS'}
                    </div>
                    <div className="font-extrabold text-sm">
                      {trip.startPlaceLabel} &rarr; {trip.endPlaceLabel}
                    </div>
                    <div className="font-mono text-[11px] text-[var(--ink-secondary)]">
                      {trip.gpsMiles.toFixed(2)} GPS mi ({trip.durationMinutes}m)
                      {trip.tripCategory === 'WORK_CLINIC'
                        ? ` · Reimb ${trip.reimbursableMiles.toFixed(2)} mi (${formatUsd(trip.reimbursementUsd)})`
                        : trip.tripCategory === 'SCOUTING'
                          ? ` · IRS Scouting (${formatUsd(trip.scoutingDeductibleUsd)})`
                          : ` · Personal (Odo +${trip.odometerAppliedMiles} mi)`}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {pts.length >= 2 && (
                      <button
                        type="button"
                        title="Download GPX Route"
                        onClick={() => {
                          const gpx = [
                            '<?xml version="1.0" encoding="UTF-8"?>',
                            '<gpx version="1.1" creator="Geist Command Center v4.1.0"><trk><trkseg>',
                            ...pts.map(([la, lo]) => `<trkpt lat="${la}" lon="${lo}" />`),
                            '</trkseg></trk></gpx>',
                          ].join('\n')
                          const blob = new Blob([gpx], { type: 'application/gpx+xml' })
                          const url = URL.createObjectURL(blob)
                          const a = document.createElement('a')
                          a.href = url
                          a.download = `Kia_GPS_Route_${trip.dateIso}.gpx`
                          a.click()
                          URL.revokeObjectURL(url)
                        }}
                        className="p-1.5 rounded-lg hover:bg-[var(--surface-card)]"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      title="Delete GPS Trip"
                      onClick={async () => {
                        const rem = trips.filter((t) => t.id !== trip.id)
                        await onSaveSettings({ v41GpsTripsJson: JSON.stringify(rem) })
                        if (trip.odometerAppliedMiles > 0) {
                          await onAdjustVehicleOdometer(trip.vehicleId, -trip.odometerAppliedMiles)
                        }
                      }}
                      className="p-1.5 rounded-lg hover:bg-[var(--surface-card)] text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                {pts.length >= 2 && <SvgRoutePolyline points={pts} />}
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}

function SvgRoutePolyline({ points }: { points: [number, number][] }) {
  const lats = points.map((p) => p[0])
  const lons = points.map((p) => p[1])
  const minLat = Math.min(...lats)
  const maxLat = Math.max(...lats)
  const minLon = Math.min(...lons)
  const maxLon = Math.max(...lons)
  const latSpan = Math.max(0.002, maxLat - minLat)
  const lonSpan = Math.max(0.002, maxLon - minLon)

  const coords = points.map(([la, lo]) => {
    const x = 14 + ((lo - minLon) / lonSpan) * 292
    const y = 12 + (1 - (la - minLat) / latSpan) * 72
    return [x, y] as [number, number]
  })
  const d = coords.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const start = coords[0]
  const end = coords[coords.length - 1]

  return (
    <svg
      viewBox="0 0 320 96"
      className="w-full h-24 rounded-xl bg-[#0a1a13] border border-white/10"
      aria-label="Recorded GPS Route Map"
    >
      <path d={d} fill="none" stroke="rgba(221,176,83,0.28)" strokeWidth="7" strokeLinecap="round" />
      <path d={d} fill="none" stroke="#34d399" strokeWidth="3" strokeLinecap="round" />
      <circle cx={start[0]} cy={start[1]} r="4.5" fill="#34d399" />
      <circle cx={end[0]} cy={end[1]} r="5" fill="#ddb053" />
    </svg>
  )
}
