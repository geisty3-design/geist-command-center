import { useMemo, useState } from 'react'
import {
  Calendar,
  Car,
  Check,
  Cloud,
  Copy,
  Download,
  FileText,
  MapPin,
  Navigation,
  Plus,
  Printer,
  RefreshCw,
  Volume2,
  X,
} from 'lucide-react'
import type {
  BootstrapData,
  Clinic,
  FamilyItem,
  FamilyLane,
  MeritBadge,
  ScoutProgress,
  Shift,
  TimeEntry,
} from '../types'
import {
  DEFAULT_DEDUCTION_MILES,
  DEFAULT_HOURLY_RATE_USD,
  DEFAULT_RATE_PER_MILE,
  computeLeaveByLocal,
  computeReimbursableMiles,
  computeReimbursementDollars,
  formatTime12h,
  formatUsd,
  getDayOfWeek,
  isClinicReimbursable,
  netWorkedSeconds,
  parseLocalDate,
  toIsoDate,
  todayIso,
} from '../utils/date'
import {
  matchOnRouteErrandsForClinic,
  parseCorridorErrandsJson,
  parseGpsTripsJson,
} from './Version42CoCaptainSuite'

// ============================================================================
// GEIST COMMAND CENTER v5.0.0 — WEB & ALYSSA iPHONE 15 PLUS FLAGSHIP SUITE
// 1:1 JSON Schema-Compatible with Native Pixel Android `Version50FlagshipEngines.kt`
// ============================================================================

export interface ParkedKiaPinWire {
  vehicleId: string
  vehicleLabel: string
  lat: number
  lon: number
  placeLabel: string
  parkedAtEpochMs: number
  parkedTime12h: string
  lastTripMiles: number
}

export function parseParkedKiaPinJson(raw?: string): ParkedKiaPinWire | null {
  if (!raw) return null
  try {
    const obj = JSON.parse(raw) as Partial<ParkedKiaPinWire>
    if (!obj || typeof obj.lat !== 'number' || typeof obj.lon !== 'number') return null
    if (obj.lat === 0 && obj.lon === 0) return null
    return {
      vehicleId: obj.vehicleId || 'kia-2023',
      vehicleLabel:
        obj.vehicleLabel ||
        (obj.vehicleId === 'kia-2016' ? "Alyssa's 2016 Kia Soul" : '2023 Kia Soul'),
      lat: obj.lat,
      lon: obj.lon,
      placeLabel: obj.placeLabel || 'Parked Location',
      parkedAtEpochMs: obj.parkedAtEpochMs || Date.now(),
      parkedTime12h: obj.parkedTime12h || '',
      lastTripMiles: obj.lastTripMiles || 0,
    }
  } catch {
    return null
  }
}

function mondayIsoOf(isoDate: string): string {
  const d = parseLocalDate(isoDate)
  const dow = d.getDay()
  const offset = dow === 0 ? -6 : 1 - dow
  const mon = new Date(d)
  mon.setDate(d.getDate() + offset)
  return toIsoDate(mon)
}

// ============================================================================
// 1. ZERO-TAP AUTOMATIC CLOUD ROOM SYNC (PIXEL <--> ALYSSA'S iPHONE 15 PLUS)
// ============================================================================

export function ZeroTapCoCaptainCloudRoomWebCard({
  settings,
  hasDriveAccount,
  syncingCloudRoom,
  onSaveSettings,
  onSyncCloudRoomNow,
}: {
  settings: Record<string, string>
  hasDriveAccount: boolean
  syncingCloudRoom: boolean
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
  onSyncCloudRoomNow: () => Promise<void>
}) {
  const autoEnabled = settings.v50CoCaptainCloudAutoEnabled !== 'false'
  const statusText =
    settings.v50CoCaptainCloudStatus ||
    (hasDriveAccount
      ? 'Ready — automatic Pull-Merge-Push active on Google Drive (geist-cocaptain-v5-room.json)'
      : 'Connect Google Drive in the Cloud Sync Hub once so Pixel & iPhone 15 Plus sync automatically without links')

  return (
    <section className="rounded-2xl border border-forest-200 dark:border-forest-800/70 bg-[var(--surface-card)] p-4 sm:p-5 shadow-sm space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-forest-800 text-gold-400">
            <Cloud className="w-5 h-5" />
          </span>
          <div>
            <h3 className="text-base font-bold text-[var(--ink-primary)]">
              Zero-Tap Co-Captain Cloud Room (Pixel ↔ iPhone 15 Plus)
            </h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              Automatic conflict-free Google Drive sync · Anchor Journal, DreamBeans &amp; Vault PIN stay 100% private
            </p>
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--ink-primary)] cursor-pointer">
          <input
            type="checkbox"
            checked={autoEnabled}
            onChange={(e) =>
              void onSaveSettings({
                v50CoCaptainCloudAutoEnabled: e.target.checked ? 'true' : 'false',
              })
            }
            className="rounded border-slate-300 text-forest-700 focus:ring-forest-600"
          />
          Auto-Sync Room
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 px-3.5 py-2.5">
        <p className="text-xs text-[var(--ink-secondary)]">{statusText}</p>
        <button
          type="button"
          disabled={syncingCloudRoom}
          onClick={() => void onSyncCloudRoomNow()}
          className="inline-flex items-center gap-1.5 rounded-full bg-forest-800 hover:bg-forest-700 text-white px-4 py-2 text-xs font-bold disabled:opacity-60 transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-gold-400 ${syncingCloudRoom ? 'animate-spin' : ''}`} />
          {syncingCloudRoom ? 'Syncing Cloud Room…' : 'Sync Pixel ↔ iPhone Now'}
        </button>
      </div>
    </section>
  )
}

// ============================================================================
// 2. FULL-SCREEN "KIA DASH COCKPIT" DRIVING MODE + PARKED KIA PIN FINDER
// ============================================================================

export function KiaDashCockpitAndParkedPinWebCard({
  clinics,
  shifts,
  familyItems,
  settings,
  activeVehicleId,
  onSaveSettings,
}: {
  clinics: Clinic[]
  shifts: Shift[]
  familyItems: FamilyItem[]
  settings: Record<string, string>
  activeVehicleId: string
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const [openCockpit, setOpenCockpit] = useState(false)
  const [pinBusy, setPinBusy] = useState(false)
  const today = todayIso()
  const todayShift = useMemo(() => shifts.find((s) => s.date === today) || null, [shifts, today])
  const targetClinic = useMemo(
    () => (todayShift ? clinics.find((c) => c.id === todayShift.clinic_id) || null : null),
    [todayShift, clinics]
  )

  const parkedPin = useMemo(
    () => parseParkedKiaPinJson(settings.v50LastParkedKiaJson),
    [settings.v50LastParkedKiaJson]
  )

  const onRouteErrands = useMemo(() => {
    const errands = parseCorridorErrandsJson(settings.v42CorridorErrandsJson)
    return matchOnRouteErrandsForClinic(todayShift?.clinic_id, errands, familyItems)
  }, [todayShift?.clinic_id, settings.v42CorridorErrandsJson, familyItems])

  const vehLabel =
    activeVehicleId === 'kia-2016' ? "Alyssa's 2016 Kia Soul" : '2023 Kia Soul'

  const saveCurrentParkedPin = () => {
    if (!('geolocation' in navigator)) return
    setPinBusy(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const pin: ParkedKiaPinWire = {
          vehicleId: activeVehicleId,
          vehicleLabel: vehLabel,
          lat: Number(pos.coords.latitude.toFixed(6)),
          lon: Number(pos.coords.longitude.toFixed(6)),
          placeLabel: targetClinic ? `${targetClinic.name} Lot` : 'Saved GPS Parking Spot',
          parkedAtEpochMs: Date.now(),
          parkedTime12h: new Date().toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
          }),
          lastTripMiles: 0,
        }
        void onSaveSettings({ v50LastParkedKiaJson: JSON.stringify(pin) }).finally(() =>
          setPinBusy(false)
        )
      },
      () => setPinBusy(false),
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  const speakBriefing = () => {
    if (!('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const msg = targetClinic && todayShift
      ? `Kia Dash Cockpit ready for ${vehLabel}. Today's clinic is ${targetClinic.name}, ${formatTime12h(todayShift.start_time)} to ${formatTime12h(todayShift.end_time)}. Leave Birdsboro by ${formatTime12h(todayShift.leave_by)}. ${onRouteErrands.length > 0 ? `You have ${onRouteErrands.length} on-route corridor stop: ${onRouteErrands[0].title}.` : 'Corridor is clear today.'}`
      : `Kia Dash Cockpit ready for ${vehLabel}. No clinic shift scheduled today.`
    const utt = new SpeechSynthesisUtterance(msg)
    window.speechSynthesis.speak(utt)
  }

  const destQuery = encodeURIComponent(
    targetClinic?.address || (targetClinic ? `Dermatology Partners ${targetClinic.name}` : 'Birdsboro, PA 19508')
  )

  return (
    <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 sm:p-5 shadow-sm space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-forest-800 text-gold-400">
            <Car className="w-5 h-5" />
          </span>
          <div>
            <h3 className="text-base font-bold text-[var(--ink-primary)]">
              Kia Dash Cockpit &amp; Parked Kia GPS Finder
            </h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              Full-screen CarPlay / Android Auto dash mode + 1-tap parked Kia walking pin
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={saveCurrentParkedPin}
            disabled={pinBusy}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-3.5 py-2 text-xs font-bold text-[var(--ink-primary)] hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <MapPin className="w-3.5 h-3.5 text-forest-700 dark:text-gold-400" />
            {pinBusy ? 'Pinning GPS…' : 'Pin Parked Kia Here'}
          </button>
          <button
            type="button"
            onClick={() => setOpenCockpit(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-forest-800 hover:bg-forest-700 text-white px-4 py-2 text-xs font-bold transition"
          >
            <Navigation className="w-3.5 h-3.5 text-gold-400" />
            Launch Full-Screen Cockpit
          </button>
        </div>
      </div>

      {parkedPin && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 px-3.5 py-2.5 text-xs">
          <div>
            <span className="font-bold text-[var(--ink-primary)]">
              🅿️ Last Parked: {parkedPin.vehicleLabel}
            </span>{' '}
            <span className="text-[var(--ink-secondary)]">
              · {parkedPin.placeLabel} {parkedPin.parkedTime12h ? `(${parkedPin.parkedTime12h})` : ''}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={`https://maps.apple.com/?daddr=${parkedPin.lat},${parkedPin.lon}&dirflg=w`}
              target="_blank"
              rel="noreferrer"
              className="rounded-full bg-forest-800 text-white px-3 py-1 font-bold"
            >
              Walk (Apple Maps)
            </a>
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${parkedPin.lat},${parkedPin.lon}&travelmode=walking`}
              target="_blank"
              rel="noreferrer"
              className="rounded-full border border-[var(--border-subtle)] px-3 py-1 font-bold text-[var(--ink-primary)]"
            >
              Walk (Google)
            </a>
          </div>
        </div>
      )}

      {openCockpit && (
        <div className="fixed inset-0 z-50 bg-[#0B1712] text-white p-5 sm:p-8 overflow-y-auto flex flex-col justify-between">
          <div className="max-w-3xl w-full mx-auto space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-gold-400">
                  KIA DASH COCKPIT · {vehLabel}
                </p>
                <h2 className="text-2xl sm:text-3xl font-black">
                  {targetClinic ? targetClinic.name : 'No Clinic Shift Scheduled Today'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpenCockpit(false)}
                className="h-12 w-12 rounded-full bg-white/10 hover:bg-white/20 inline-flex items-center justify-center"
                aria-label="Close Cockpit"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-3xl bg-[#132920] p-5">
                <p className="text-xs font-bold uppercase text-gold-400">SHIFT &amp; LEAVE-BY</p>
                <p className="text-3xl font-black mt-1">
                  {todayShift ? `Leave ${formatTime12h(todayShift.leave_by)}` : 'Standby'}
                </p>
                <p className="text-sm text-emerald-200 mt-1">
                  {todayShift
                    ? `${formatTime12h(todayShift.start_time)} – ${formatTime12h(todayShift.end_time)} · ${todayShift.round_trip_miles} mi RT`
                    : 'Birdsboro 19508 Home Base'}
                </p>
              </div>
              <div className="rounded-3xl bg-[#132920] p-5">
                <p className="text-xs font-bold uppercase text-gold-400">EST. MILEAGE PAYOUT</p>
                <p className="text-3xl font-black mt-1">
                  {todayShift
                    ? formatUsd(
                        computeReimbursementDollars(
                          todayShift.round_trip_miles,
                          Number(settings.reimbDeductionMiles || DEFAULT_DEDUCTION_MILES),
                          Number(settings.reimbRatePerMile || DEFAULT_RATE_PER_MILE),
                          todayShift.clinic_id
                        )
                      )
                    : '$0.00'}
                </p>
                <p className="text-sm text-emerald-200 mt-1">
                  {todayShift && !isClinicReimbursable(todayShift.clinic_id)
                    ? '5-Office Local Rule ($0 reimb · odometer logged)'
                    : '$0.76/mi after -6.9 mi daily deduction'}
                </p>
              </div>
            </div>

            <div className="rounded-3xl bg-[#163126] p-5">
              <p className="text-sm font-bold text-gold-400">
                {onRouteErrands.length > 0
                  ? `🛒 On-Route Corridor Stop (${onRouteErrands.length}): ${onRouteErrands
                      .slice(0, 2)
                      .map((e) => `${e.title} (${e.forWho})`)
                      .join(' · ')}`
                  : '✓ Clear corridor — no Mom (Donna) or family stops queued on this route'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <a
                href={`https://maps.apple.com/?daddr=${destQuery}&dirflg=d`}
                target="_blank"
                rel="noreferrer"
                className="h-16 rounded-2xl bg-blue-600 hover:bg-blue-500 font-extrabold text-base inline-flex items-center justify-center gap-2"
              >
                <Navigation className="w-5 h-5" />
                Apple Maps
              </a>
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${destQuery}`}
                target="_blank"
                rel="noreferrer"
                className="h-16 rounded-2xl bg-emerald-700 hover:bg-emerald-600 font-extrabold text-base inline-flex items-center justify-center gap-2"
              >
                <Navigation className="w-5 h-5" />
                Google Maps
              </a>
              <a
                href={`https://waze.com/ul?q=${destQuery}&navigate=yes`}
                target="_blank"
                rel="noreferrer"
                className="h-16 rounded-2xl bg-cyan-700 hover:bg-cyan-600 font-extrabold text-base inline-flex items-center justify-center gap-2"
              >
                <Car className="w-5 h-5" />
                Waze Nav
              </a>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={speakBriefing}
                className="h-14 rounded-2xl bg-[#1E3A2F] hover:bg-[#274B3D] font-extrabold text-sm inline-flex items-center justify-center gap-2"
              >
                <Volume2 className="w-5 h-5 text-gold-400" />
                Read Route Briefing Aloud
              </button>
              <button
                type="button"
                onClick={saveCurrentParkedPin}
                className="h-14 rounded-2xl bg-gold-500 hover:bg-gold-400 text-slate-950 font-extrabold text-sm inline-flex items-center justify-center gap-2"
              >
                <MapPin className="w-5 h-5" />
                Park &amp; Pin Kia Location
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

// ============================================================================
// 3. BATCH MONTHLY CLINIC ROTATION PAINTER + PAY & MILEAGE FORECASTER
// ============================================================================

export function MonthlyClinicRotationPainterWebCard({
  clinics,
  shifts,
  settings,
  activeVehicleId,
  onBatchCommitMonth,
}: {
  clinics: Clinic[]
  shifts: Shift[]
  settings: Record<string, string>
  activeVehicleId: string
  onBatchCommitMonth: (
    yearMonth: string,
    painted: Record<string, string>,
    vehicleId: string
  ) => Promise<number>
}) {
  const [ymOffset, setYmOffset] = useState(0)
  const targetYm = useMemo(() => {
    const now = new Date()
    const d = new Date(now.getFullYear(), now.getMonth() + ymOffset, 1)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  }, [ymOffset])

  const existingMap = useMemo(() => {
    const m: Record<string, string> = {}
    for (const s of shifts) {
      if (s.date.startsWith(targetYm)) m[s.date] = s.clinic_id
    }
    return m
  }, [shifts, targetYm])

  const [draftOverrides, setDraftOverrides] = useState<Record<string, Record<string, string>>>({})
  const paintedMap = draftOverrides[targetYm] ?? existingMap

  const [brushClinicId, setBrushClinicId] = useState('exeter')
  const [brushQuery, setBrushQuery] = useState('')
  const [saving, setSaving] = useState(false)
  const [savedBanner, setSavedBanner] = useState('')

  const clinicMap = useMemo(() => new Map(clinics.map((c) => [c.id, c])), [clinics])

  const brushClinics = useMemo(() => {
    const q = brushQuery.trim().toLowerCase()
    if (q) {
      return clinics.filter((c) => c.name.toLowerCase().includes(q) || c.address.toLowerCase().includes(q)).slice(0, 16)
    }
    const priIds = [
      'exeter',
      'wyomissing',
      'pottstown',
      'douglassville',
      'west-lawn',
      'kutztown',
      'macungie',
      'schnecksville',
      'lancaster',
      'lewisburg',
      'hanover',
    ]
    const pri = priIds.map((id) => clinicMap.get(id)).filter((c): c is Clinic => Boolean(c))
    return [...pri, ...clinics.filter((c) => !priIds.includes(c.id))].slice(0, 14)
  }, [clinics, clinicMap, brushQuery])

  const calendarCells = useMemo(() => {
    const [y, m] = targetYm.split('-').map(Number)
    const first = new Date(y, m - 1, 1)
    const daysInMonth = new Date(y, m, 0).getDate()
    const leadBlanks = (first.getDay() + 6) % 7 // Mon = 0 .. Sun = 6
    const cells: Array<string | null> = Array(leadBlanks).fill(null)
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push(`${targetYm}-${String(day).padStart(2, '0')}`)
    }
    while (cells.length % 7 !== 0) cells.push(null)
    return cells
  }, [targetYm])

  const forecast = useMemo(() => {
    const hourly = Number(settings.hourlyPayRateUsd || DEFAULT_HOURLY_RATE_USD)
    const rateMi = Number(settings.reimbRatePerMile || DEFAULT_RATE_PER_MILE)
    const deductMi = Number(settings.reimbDeductionMiles || DEFAULT_DEDUCTION_MILES)
    const hoursByMon = new Map<string, number>()
    let carMi = 0
    let reimbMi = 0
    let reimbUsd = 0
    const entries = Object.entries(paintedMap).filter(([dt, cid]) => dt.startsWith(targetYm) && cid)
    for (const [dt, cid] of entries) {
      const mon = mondayIsoOf(dt)
      hoursByMon.set(mon, (hoursByMon.get(mon) || 0) + 8)
      const c = clinicMap.get(cid)
      const rt = c ? Math.round(c.one_way_miles * 2 * 10) / 10 : 0
      carMi += rt
      reimbMi += computeReimbursableMiles(rt, deductMi, cid)
      reimbUsd += computeReimbursementDollars(rt, deductMi, rateMi, cid)
    }
    let regH = 0
    let otH = 0
    for (const wkH of hoursByMon.values()) {
      regH += Math.min(40, wkH)
      otH += Math.max(0, wkH - 40)
    }
    const wagesUsd = Math.round((regH * hourly + otH * hourly * 1.5) * 100) / 100
    const cleanReimbUsd = Math.round(reimbUsd * 100) / 100
    return {
      days: entries.length,
      regH,
      otH,
      wagesUsd,
      carMi: Math.round(carMi * 10) / 10,
      reimbMi: Math.round(reimbMi * 10) / 10,
      reimbUsd: cleanReimbUsd,
      combinedUsd: Math.round((wagesUsd + cleanReimbUsd) * 100) / 100,
    }
  }, [paintedMap, targetYm, clinicMap, settings])

  const monthTitle = useMemo(() => {
    const [y, m] = targetYm.split('-').map(Number)
    return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  }, [targetYm])

  return (
    <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 sm:p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-forest-800 text-gold-400">
            <Calendar className="w-5 h-5" />
          </span>
          <div>
            <h3 className="text-base font-bold text-[var(--ink-primary)]">
              Monthly Clinic Rotation Painter &amp; Pay Forecaster
            </h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              Select a clinic brush below, tap dates to paint your rotation, and forecast FLSA OT + $0.76/mi travel pay
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setYmOffset((v) => v - 1)}
            className="rounded-full border border-[var(--border-subtle)] px-3 py-1 text-xs font-bold"
          >
            ◀ Prev
          </button>
          <span className="text-sm font-extrabold text-[var(--ink-primary)]">{monthTitle}</span>
          <button
            type="button"
            onClick={() => setYmOffset((v) => v + 1)}
            className="rounded-full border border-[var(--border-subtle)] px-3 py-1 text-xs font-bold"
          >
            Next ▶
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={brushQuery}
          onChange={(e) => setBrushQuery(e.target.value)}
          placeholder="Search 51 PA/DE/MD clinics…"
          className="rounded-xl border border-[var(--border-subtle)] bg-transparent px-3 py-1.5 text-xs"
        />
        <button
          type="button"
          onClick={() => setBrushClinicId('')}
          className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
            brushClinicId === ''
              ? 'bg-rose-600 text-white'
              : 'border border-[var(--border-subtle)] text-[var(--ink-secondary)]'
          }`}
        >
          🧹 Clear Day
        </button>
        {brushClinics.map((c) => {
          const reimb = isClinicReimbursable(c.id)
          const active = brushClinicId === c.id
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setBrushClinicId(c.id)}
              className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                active
                  ? 'bg-forest-800 text-gold-300 ring-2 ring-gold-400'
                  : 'border border-[var(--border-subtle)] text-[var(--ink-primary)] hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {c.name} {reimb ? '($)' : ''}
            </button>
          )
        })}
      </div>

      <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold text-[var(--ink-secondary)]">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
          <div key={d}>{d}</div>
        ))}
        {calendarCells.map((iso, idx) => {
          if (!iso) return <div key={`blank-${idx}`} className="h-14" />
          const cid = paintedMap[iso] || ''
          const cObj = clinicMap.get(cid)
          const reimb = cid ? isClinicReimbursable(cid) : false
          const dayNum = Number(iso.slice(8, 10))
          return (
            <button
              key={iso}
              type="button"
              onClick={() => {
                const next = { ...paintedMap }
                if (!brushClinicId || next[iso] === brushClinicId) {
                  delete next[iso]
                } else {
                  next[iso] = brushClinicId
                }
                setDraftOverrides((prev) => ({ ...prev, [targetYm]: next }))
              }}
              className={`h-14 rounded-xl p-1 flex flex-col items-center justify-center border transition ${
                cObj
                  ? reimb
                    ? 'bg-forest-800 text-white border-gold-400'
                    : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-100 border-emerald-400/50'
                  : 'bg-slate-100/70 dark:bg-slate-800/40 text-[var(--ink-primary)] border-transparent hover:border-slate-300'
              }`}
            >
              <span className="text-xs font-extrabold">{dayNum}</span>
              {cObj && (
                <span className={`text-[10px] truncate max-w-full ${reimb ? 'text-gold-300' : ''}`}>
                  {cObj.name.slice(0, 6)}
                </span>
              )}
            </button>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 p-3.5 text-xs">
        <div className="space-y-0.5">
          <p className="font-extrabold text-[var(--ink-primary)]">
            {forecast.days} Shift Days · Combined Gross + Mileage: {formatUsd(forecast.combinedUsd)}
          </p>
          <p className="text-[var(--ink-secondary)]">
            Wages: {formatUsd(forecast.wagesUsd)} ({forecast.regH}h reg · {forecast.otH}h FLSA OT) · Mileage:{' '}
            {formatUsd(forecast.reimbUsd)} ({forecast.reimbMi} reimb mi / {forecast.carMi} Kia mi)
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={async () => {
            setSaving(true)
            const count = await onBatchCommitMonth(targetYm, paintedMap, activeVehicleId)
            setSaving(false)
            setSavedBanner(`Saved ${count} shift(s) for ${monthTitle}!`)
          }}
          className="rounded-full bg-forest-800 hover:bg-forest-700 text-white px-4 py-2 font-bold disabled:opacity-60"
        >
          {saving ? 'Saving Month…' : `Save Painted Rotation (${forecast.days} Days)`}
        </button>
      </div>
      {savedBanner && <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">{savedBanner}</p>}
    </section>
  )
}

// ============================================================================
// 4. 2026 -> 2027 YEAR-END TAX, PAYROLL & SCOUTING DEDUCTION CLOSEOUT WIZARD
// ============================================================================

interface ScoutingOopItem {
  id: string
  dateIso: string
  description: string
  category: string
  amountUsd: number
}

export function YearEndTaxPayrollScoutingCloseoutWebCard({
  shifts,
  timeEntries,
  settings,
  onSaveSettings,
}: {
  shifts: Shift[]
  timeEntries: TimeEntry[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const [taxYear, setTaxYear] = useState<number>(() => new Date().getFullYear())
  const [oopDesc, setOopDesc] = useState('')
  const [oopAmt, setOopAmt] = useState('')
  const [copiedCsv, setCopiedCsv] = useState(false)

  const janKey = `v50Kia2023Jan1Odo_${taxYear}`
  const decKey = `v50Kia2023Dec31Odo_${taxYear}`

  const oopList = useMemo<ScoutingOopItem[]>(() => {
    try {
      const parsed = JSON.parse(settings.v50ScoutingOutOfPocketJson || '[]')
      return Array.isArray(parsed) ? (parsed as ScoutingOopItem[]) : []
    } catch {
      return []
    }
  }, [settings.v50ScoutingOutOfPocketJson])

  const report = useMemo(() => {
    const prefix = `${taxYear}-`
    const hourly = Number(settings.hourlyPayRateUsd || DEFAULT_HOURLY_RATE_USD)
    const rateMi = Number(settings.reimbRatePerMile || DEFAULT_RATE_PER_MILE)
    const deductMi = Number(settings.reimbDeductionMiles || DEFAULT_DEDUCTION_MILES)

    const yrEntries = timeEntries.filter((e) => e.date.startsWith(prefix))
    const byMon = new Map<string, number>()
    for (const e of yrEntries) {
      const mon = mondayIsoOf(e.date)
      const hrs = netWorkedSeconds(e) / 3600
      byMon.set(mon, (byMon.get(mon) || 0) + hrs)
    }
    let regH = 0
    let otH = 0
    for (const wkH of byMon.values()) {
      regH += Math.min(40, wkH)
      otH += Math.max(0, wkH - 40)
    }
    let ptoH = 0
    try {
      const pl = JSON.parse(settings.paidLeaveEntriesJson || '[]') as Array<{ dateIso?: string; hours?: number }>
      for (const item of pl) {
        if (item.dateIso?.startsWith(prefix)) ptoH += Number(item.hours || 0)
      }
    } catch {
      // ignore
    }
    const grossW2 = Math.round((regH * hourly + otH * hourly * 1.5 + ptoH * hourly) * 100) / 100

    const fromHereIds = new Set(
      (settings.reimbCreatedFromHereIdsPipe || '').split('||').filter(Boolean)
    )
    const claimIds = new Set(
      (settings.reimbManualClaimShiftIdsPipe || '').split('||').filter(Boolean)
    )
    const skipIds = new Set(
      (settings.reimbManualSkipShiftIdsPipe || '').split('||').filter(Boolean)
    )

    const yrShifts = shifts.filter((s) => s.date.startsWith(prefix))
    let totalCarMi = 0
    let reimbMi = 0
    let reimbUsd = 0
    for (const s of yrShifts) {
      totalCarMi += s.round_trip_miles
      const eligible =
        !skipIds.has(s.id) &&
        isClinicReimbursable(s.clinic_id) &&
        (claimIds.has(s.id) || fromHereIds.has(s.id) || fromHereIds.size === 0)
      if (eligible) {
        reimbMi += computeReimbursableMiles(s.round_trip_miles, deductMi, s.clinic_id)
        reimbUsd += computeReimbursementDollars(s.round_trip_miles, deductMi, rateMi, s.clinic_id)
      }
    }

    const gpsTrips = parseGpsTripsJson(settings.v41GpsTripsJson).filter((t) =>
      t.dateIso.startsWith(prefix)
    )
    const shiftDates = new Set(yrShifts.map((s) => s.date))
    for (const t of gpsTrips) {
      if (t.tripCategory === 'WORK_CLINIC' && !shiftDates.has(t.dateIso)) {
        totalCarMi += t.gpsMiles
        reimbMi += t.reimbursableMiles
        reimbUsd += t.reimbursementUsd
      }
    }

    let tollsUsd = 0
    try {
      const tolls = JSON.parse(settings.tollsAndParkingJson || '[]') as Array<{
        dateIso?: string
        amountUsd?: number
      }>
      for (const t of tolls) {
        if (t.dateIso?.startsWith(prefix)) tollsUsd += Number(t.amountUsd || 0)
      }
    } catch {
      // ignore
    }

    let scoutMi = gpsTrips
      .filter((t) => t.tripCategory === 'SCOUTING')
      .reduce((acc, t) => acc + t.gpsMiles, 0)
    try {
      const st = JSON.parse(settings.scoutingTaxTripsJson || '[]') as Array<{
        dateIso?: string
        roundTripMiles?: number
      }>
      for (const t of st) {
        if (t.dateIso?.startsWith(prefix)) scoutMi += Number(t.roundTripMiles || 0)
      }
    } catch {
      // ignore
    }
    const scoutMileUsd = Math.round(scoutMi * 0.14 * 100) / 100
    const scoutOopUsd =
      Math.round(
        oopList
          .filter((i) => i.dateIso.startsWith(prefix))
          .reduce((acc, i) => acc + i.amountUsd, 0) * 100
      ) / 100

    const janOdo = Number(settings[janKey] || 0)
    const decOdo = Number(settings[decKey] || 0)
    const bizPct =
      decOdo > janOdo
        ? Math.min(100, Math.round((totalCarMi / (decOdo - janOdo)) * 1000) / 10)
        : null

    return {
      regH: Math.round(regH * 100) / 100,
      otH: Math.round(otH * 100) / 100,
      ptoH: Math.round(ptoH * 100) / 100,
      grossW2,
      totalCarMi: Math.round(totalCarMi * 10) / 10,
      reimbMi: Math.round(reimbMi * 10) / 10,
      unreimbMi: Math.max(0, Math.round((totalCarMi - reimbMi) * 10) / 10),
      reimbUsd: Math.round(reimbUsd * 100) / 100,
      tollsUsd: Math.round(tollsUsd * 100) / 100,
      scoutMi: Math.round(scoutMi * 10) / 10,
      scoutMileUsd,
      scoutOopUsd,
      totalScoutDeductUsd: Math.round((scoutMileUsd + scoutOopUsd) * 100) / 100,
      bizPct,
    }
  }, [taxYear, shifts, timeEntries, settings, oopList, janKey, decKey])

  const csvText = useMemo(
    () =>
      [
        'Category,Metric,Value',
        `Tax Year,Year,${taxYear}`,
        `Payroll,Regular Worked Hours ($21.96/hr),${report.regH}`,
        `Payroll,FLSA Overtime Hours ($32.94/hr),${report.otH}`,
        `Payroll,Paid Leave Hours,${report.ptoH}`,
        `Payroll,Estimated W-2 Gross Wages (USD),${report.grossW2.toFixed(2)}`,
        `Clinic Mileage,Total Kia Work Miles,${report.totalCarMi}`,
        `Clinic Mileage,Reimbursed Miles ($0.76/mi),${report.reimbMi}`,
        `Clinic Mileage,Unreimbursed Work Miles,${report.unreimbMi}`,
        `Clinic Mileage,Employer Mileage Reimbursement (USD),${report.reimbUsd.toFixed(2)}`,
        `Travel Expenses,PA Turnpike Tolls & Parking (USD),${report.tollsUsd.toFixed(2)}`,
        `Scouting Charitable,Volunteer Scouting Miles ($0.14/mi),${report.scoutMi}`,
        `Scouting Charitable,IRS Mileage Valuation (USD),${report.scoutMileUsd.toFixed(2)}`,
        `Scouting Charitable,Out-of-Pocket Scouting Expenses (USD),${report.scoutOopUsd.toFixed(2)}`,
        `Scouting Charitable,Total Schedule A Scouting Deduction (USD),${report.totalScoutDeductUsd.toFixed(2)}`,
        ...(report.bizPct !== null ? [`Vehicle,2023 Kia Soul Business Use %,${report.bizPct}%`] : []),
      ].join('\n'),
    [taxYear, report]
  )

  return (
    <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 sm:p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-forest-800 text-gold-400">
            <FileText className="w-5 h-5" />
          </span>
          <div>
            <h3 className="text-base font-bold text-[var(--ink-primary)]">
              2026 → 2027 Year-End Tax, Payroll &amp; Scouting Deduction Closeout
            </h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              CPA-ready W-2 gross &amp; FLSA OT audit, 2023 Kia Soul business-use %, and IRS $0.14/mi Scouting charitable packet
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-full border border-[var(--border-subtle)] p-0.5 text-xs font-bold">
          {[2026, 2027].map((yr) => (
            <button
              key={yr}
              type="button"
              onClick={() => setTaxYear(yr)}
              className={`rounded-full px-3 py-1 transition ${
                taxYear === yr ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
              }`}
            >
              {yr}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div className="rounded-xl bg-slate-100/80 dark:bg-slate-800/60 p-3.5 space-y-1">
          <p className="font-bold text-[var(--ink-secondary)] uppercase">1. W-2 Payroll Audit</p>
          <p className="text-lg font-black text-[var(--ink-primary)]">{formatUsd(report.grossW2)}</p>
          <p className="text-[var(--ink-secondary)]">
            {report.regH}h reg · {report.otH}h FLSA OT · {report.ptoH}h PTO
          </p>
        </div>
        <div className="rounded-xl bg-slate-100/80 dark:bg-slate-800/60 p-3.5 space-y-1">
          <p className="font-bold text-[var(--ink-secondary)] uppercase">2. Kia Clinic Mileage</p>
          <p className="text-lg font-black text-[var(--ink-primary)]">{formatUsd(report.reimbUsd)} Reimb</p>
          <p className="text-[var(--ink-secondary)]">
            {report.reimbMi} reimb mi · {report.unreimbMi} unreimb mi · Tolls {formatUsd(report.tollsUsd)}
            {report.bizPct !== null ? ` · ${report.bizPct}% Biz Use` : ''}
          </p>
        </div>
        <div className="rounded-xl bg-amber-50/80 dark:bg-amber-950/30 p-3.5 space-y-1">
          <p className="font-bold text-amber-800 dark:text-gold-400 uppercase">3. IRS Scouting Deduction</p>
          <p className="text-lg font-black text-[var(--ink-primary)]">{formatUsd(report.totalScoutDeductUsd)}</p>
          <p className="text-[var(--ink-secondary)]">
            {report.scoutMi} mi ($0.14/mi = {formatUsd(report.scoutMileUsd)}) + Supplies {formatUsd(report.scoutOopUsd)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
        <input
          type="number"
          placeholder={`Jan 1, ${taxYear} Odometer (2023 Kia Soul)`}
          value={settings[janKey] || ''}
          onChange={(e) => void onSaveSettings({ [janKey]: e.target.value })}
          className="rounded-xl border border-[var(--border-subtle)] bg-transparent px-3 py-2"
        />
        <input
          type="number"
          placeholder={`Dec 31, ${taxYear} Odometer (2023 Kia Soul)`}
          value={settings[decKey] || ''}
          onChange={(e) => void onSaveSettings({ [decKey]: e.target.value })}
          className="rounded-xl border border-[var(--border-subtle)] bg-transparent px-3 py-2"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <input
          type="text"
          value={oopDesc}
          onChange={(e) => setOopDesc(e.target.value)}
          placeholder="Add unreimbursed Scouting volunteer supply / patch…"
          className="flex-1 min-w-[200px] rounded-xl border border-[var(--border-subtle)] bg-transparent px-3 py-2"
        />
        <input
          type="number"
          step="0.01"
          value={oopAmt}
          onChange={(e) => setOopAmt(e.target.value)}
          placeholder="USD"
          className="w-24 rounded-xl border border-[var(--border-subtle)] bg-transparent px-3 py-2"
        />
        <button
          type="button"
          onClick={() => {
            const amt = Number(oopAmt)
            if (!oopDesc.trim() || !(amt > 0)) return
            const item: ScoutingOopItem = {
              id: `oop-${Date.now()}`,
              dateIso: `${taxYear}-${todayIso().slice(5)}`,
              description: oopDesc.trim(),
              category: 'Scouting Volunteer',
              amountUsd: amt,
            }
            void onSaveSettings({
              v50ScoutingOutOfPocketJson: JSON.stringify([item, ...oopList]),
            })
            setOopDesc('')
            setOopAmt('')
          }}
          className="inline-flex items-center gap-1 rounded-full bg-forest-800 text-white px-3.5 py-2 font-bold"
        >
          <Plus className="w-3.5 h-3.5" /> Add Expense
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8' })
            const url = URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = `Geist_${taxYear}_Annual_Tax_Payroll_Scouting.csv`
            a.click()
            URL.revokeObjectURL(url)
          }}
          className="inline-flex items-center gap-1.5 rounded-full bg-forest-800 text-white px-4 py-2 text-xs font-bold"
        >
          <Download className="w-3.5 h-3.5 text-gold-400" />
          Download {taxYear} CPA CSV
        </button>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(csvText)
            setCopiedCsv(true)
            window.setTimeout(() => setCopiedCsv(false), 2500)
          }}
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-4 py-2 text-xs font-bold"
        >
          <Copy className="w-3.5 h-3.5" />
          {copiedCsv ? 'Copied CSV!' : 'Copy CSV Summary'}
        </button>
      </div>
    </section>
  )
}

// ============================================================================
// 5. EAGLE SCOUT SERVICE PROJECT WORKBOOK & 3-PART BLUE CARD STUDIO
// ============================================================================

interface EagleWorkbookWire {
  scoutKey: string
  projectTitle: string
  beneficiaryName: string
  beneficiaryRep: string
  unitLeaderApprovalDate: string
  committeeApprovalDate: string
  beneficiaryApprovalDate: string
  councilDistrictApprovalDate: string
  finalCompletionSignOffDate: string
  workdayLogs: Array<{
    id: string
    dateIso: string
    activityNote: string
    candidateHours: number
    youthHours: number
    adultHours: number
  }>
  materials: Array<{
    id: string
    itemName: string
    sourceOrDonor: string
    costUsd: number
  }>
}

function parseEagleWorkbook(raw: string | undefined, scoutKey: string): EagleWorkbookWire {
  const empty: EagleWorkbookWire = {
    scoutKey,
    projectTitle: '',
    beneficiaryName: '',
    beneficiaryRep: '',
    unitLeaderApprovalDate: '',
    committeeApprovalDate: '',
    beneficiaryApprovalDate: '',
    councilDistrictApprovalDate: '',
    finalCompletionSignOffDate: '',
    workdayLogs: [],
    materials: [],
  }
  if (!raw) return empty
  try {
    const p = JSON.parse(raw) as Partial<EagleWorkbookWire>
    return {
      ...empty,
      ...p,
      scoutKey,
      workdayLogs: Array.isArray(p.workdayLogs) ? p.workdayLogs : [],
      materials: Array.isArray(p.materials) ? p.materials : [],
    }
  } catch {
    return empty
  }
}

export function EagleProjectWorkbookAndThreePartBlueCardWebCard({
  meritBadges,
  scoutProgress,
  settings,
  defaultScoutKey = 'aubree',
  showBlueCardStudio = true,
  onSaveSettings,
}: {
  meritBadges: MeritBadge[]
  scoutProgress: ScoutProgress[]
  settings: Record<string, string>
  defaultScoutKey?: 'aubree' | 'chase'
  showBlueCardStudio?: boolean
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const [scoutKey, setScoutKey] = useState<'aubree' | 'chase'>(defaultScoutKey)
  const wbKey = `v50EagleWorkbook_${scoutKey}_json`
  const binderKey = scoutKey === 'chase' ? 'chaseEagleBinderJson' : 'aubreeEagleBinderJson'
  const wb = useMemo(() => parseEagleWorkbook(settings[wbKey], scoutKey), [settings, wbKey, scoutKey])

  const [logNote, setLogNote] = useState('')
  const [candH, setCandH] = useState('')
  const [youthH, setYouthH] = useState('')
  const [adultH, setAdultH] = useState('')
  const [matName, setMatName] = useState('')
  const [matCost, setMatCost] = useState('')

  const [badgeId, setBadgeId] = useState(() => meritBadges[0]?.id || 'first-aid')
  const [blueScout, setBlueScout] = useState('')
  const [blueTroop, setBlueTroop] = useState('Frontier District')
  const [blueComplete, setBlueComplete] = useState(true)

  const totals = useMemo(() => {
    const c = wb.workdayLogs.reduce((a, l) => a + Number(l.candidateHours || 0), 0)
    const y = wb.workdayLogs.reduce((a, l) => a + Number(l.youthHours || 0), 0)
    const ad = wb.workdayLogs.reduce((a, l) => a + Number(l.adultHours || 0), 0)
    const grand = Math.round((c + y + ad) * 10) / 10
    const matUsd = Math.round(wb.materials.reduce((a, m) => a + Number(m.costUsd || 0), 0) * 100) / 100
    const approvals = [
      wb.unitLeaderApprovalDate,
      wb.committeeApprovalDate,
      wb.beneficiaryApprovalDate,
      wb.councilDistrictApprovalDate,
      wb.finalCompletionSignOffDate,
    ].filter(Boolean).length
    return { c, y, ad, grand, matUsd, approvals }
  }, [wb])

  const saveWorkbookAndSyncBinder = (next: EagleWorkbookWire) => {
    const grandH =
      Math.round(
        next.workdayLogs.reduce(
          (a, l) => a + Number(l.candidateHours || 0) + Number(l.youthHours || 0) + Number(l.adultHours || 0),
          0
        ) * 10
      ) / 10
    let binderObj: Record<string, unknown> = {}
    try {
      binderObj = JSON.parse(settings[binderKey] || '{}') as Record<string, unknown>
    } catch {
      binderObj = {}
    }
    const syncedBinder = {
      ...binderObj,
      projectTitle: next.projectTitle || binderObj.projectTitle || '',
      projectHoursLogged: Math.max(grandH, Number(binderObj.projectHoursLogged || 0)),
      projectPhaseIndex: next.finalCompletionSignOffDate
        ? 4
        : next.workdayLogs.length > 0
          ? 3
          : next.councilDistrictApprovalDate
            ? 2
            : next.projectTitle
              ? 1
              : Number(binderObj.projectPhaseIndex || 0),
    }
    void onSaveSettings({
      [wbKey]: JSON.stringify(next),
      [binderKey]: JSON.stringify(syncedBinder),
    })
  }

  const openPrintableThreePartBlueCard = () => {
    const badge = meritBadges.find((b) => b.id === badgeId)
    if (!badge) return
    const matched = scoutProgress.find(
      (p) =>
        p.badge_id === badge.id &&
        (!blueScout.trim() || p.scout_name.toLowerCase() === blueScout.trim().toLowerCase())
    )
    const reqs =
      matched && matched.prereqs_done.length > 0
        ? matched.prereqs_done
        : blueComplete
          ? badge.prerequisites
          : []
    const applicant = blueScout.trim() || matched?.scout_name || 'Scout Candidate'
    const dateStr = todayIso()
    const win = window.open('', '_blank', 'width=1080,height=760')
    if (!win) return
    const cols = [
      ['PART 1 · UNIT / ADVANCEMENT COPY', 'Retained by Troop Advancement Chair'],
      ["PART 2 · APPLICANT'S (SCOUT) RECORD", 'Retained by Scout until Eagle BOR'],
      ["PART 3 · COUNSELOR'S RECORD", 'Retained by Chad Geist (Frontier District)'],
    ]
    win.document.write(`<!doctype html><html><head><title>3-Part BSA Blue Card — ${badge.name}</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #dcebfa; padding: 20px; }
        .sheet { display: grid; grid-template-columns: repeat(3, 1fr); background: #ebf4fc; border: 2px solid #164a84; border-radius: 12px; overflow: hidden; }
        .stub { padding: 16px; border-right: 2px dashed #6b93c0; display: flex; flex-direction: column; justify-content: space-between; min-height: 540px; }
        .stub:last-child { border-right: none; }
        .hdr { background: #164a84; color: #fff; padding: 10px 12px; border-radius: 8px; }
        .hdr h4 { margin: 0; font-size: 12px; }
        .hdr p { margin: 3px 0 0; font-size: 10px; color: #cfe4ff; }
        .fld { margin-top: 10px; border-bottom: 1px solid #9ab9dc; padding-bottom: 4px; }
        .lbl { font-size: 9px; font-weight: 700; color: #35557a; text-transform: uppercase; }
        .val { font-size: 12px; font-weight: 700; color: #102030; margin-top: 2px; }
        ul { padding-left: 16px; margin: 8px 0; font-size: 10.5px; color: #102030; }
        .sig { border-top: 1px solid #9ab9dc; padding-top: 8px; font-size: 10.5px; }
        @media print { body { background: #fff; padding: 0; } }
      </style></head><body>
      <div class="sheet">
        ${cols
          .map(
            ([t, s]) => `<div class="stub">
            <div>
              <div class="hdr"><h4>${t}</h4><p>${s}</p></div>
              <div class="fld"><div class="lbl">Merit Badge</div><div class="val">${badge.name}${badge.is_eagle ? ' (Eagle Required)' : ''}</div></div>
              <div class="fld"><div class="lbl">Applicant (Scout)</div><div class="val">${applicant}</div></div>
              <div class="fld"><div class="lbl">Unit &amp; Council</div><div class="val">${blueTroop} · Hawk Mountain Council #528</div></div>
              <div class="fld"><div class="lbl">Status &amp; Date</div><div class="val">${blueComplete ? 'COMPLETED BLUE CARD' : 'PARTIAL RECORD'} · ${dateStr}</div></div>
              <div class="lbl" style="margin-top:10px;">Verified Requirements (${reqs.length})</div>
              <ul>${(reqs.length ? reqs.slice(0, 10) : ['In counseling — requirements in progress']).map((r) => `<li>✓ ${r}</li>`).join('')}</ul>
            </div>
            <div class="sig">
              <strong>Counselor:</strong> Chad Geist (Frontier District)<br/><br/>
              Counselor Signature: _______________________<br/><br/>
              Unit Leader Signature: _____________________
            </div>
          </div>`
          )
          .join('')}
      </div>
      <script>window.onload = () => window.print();</script></body></html>`)
    win.document.close()
  }

  return (
    <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 sm:p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-[var(--ink-primary)]">
            Eagle Scout Service Project Workbook &amp; 3-Part Blue Card Studio
          </h3>
          <p className="text-xs text-[var(--ink-secondary)]">
            {totals.grand} total volunteer hrs · {totals.approvals}/5 BSA approvals · Auto-syncs Path to Eagle Readiness
          </p>
        </div>

        <div className="inline-flex rounded-full border border-[var(--border-subtle)] p-0.5 text-xs font-bold">
          {(['aubree', 'chase'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setScoutKey(k)}
              className={`rounded-full px-3 py-1 transition ${
                scoutKey === k ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
              }`}
            >
              {k === 'aubree' ? 'Aubree (Star → Eagle)' : 'Chase'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
        <input
          type="text"
          value={wb.projectTitle}
          onChange={(e) => saveWorkbookAndSyncBinder({ ...wb, projectTitle: e.target.value })}
          placeholder="Eagle Scout Service Project Title"
          className="rounded-xl border border-[var(--border-subtle)] bg-transparent px-3 py-2"
        />
        <input
          type="text"
          value={wb.beneficiaryName}
          onChange={(e) => saveWorkbookAndSyncBinder({ ...wb, beneficiaryName: e.target.value })}
          placeholder="Beneficiary Organization (Park / Church / School / Town)"
          className="rounded-xl border border-[var(--border-subtle)] bg-transparent px-3 py-2"
        />
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        {(
          [
            ['Unit Leader Proposal', 'unitLeaderApprovalDate'],
            ['Unit Committee', 'committeeApprovalDate'],
            ['Beneficiary Rep', 'beneficiaryApprovalDate'],
            ['Frontier District / Council', 'councilDistrictApprovalDate'],
            ['Final Completion Sign-Off', 'finalCompletionSignOffDate'],
          ] as const
        ).map(([lbl, field]) => {
          const val = wb[field]
          return (
            <button
              key={field}
              type="button"
              onClick={() =>
                saveWorkbookAndSyncBinder({
                  ...wb,
                  [field]: val ? '' : todayIso(),
                })
              }
              className={`rounded-full px-3 py-1.5 font-bold transition ${
                val
                  ? 'bg-forest-800 text-gold-300'
                  : 'border border-[var(--border-subtle)] text-[var(--ink-secondary)]'
              }`}
            >
              {val ? `✓ ${lbl} (${val})` : lbl}
            </button>
          )
        })}
      </div>

      <div className="rounded-xl bg-slate-100/80 dark:bg-slate-800/60 p-3.5 space-y-2.5 text-xs">
        <p className="font-bold text-[var(--ink-primary)]">
          Volunteer Workday Hours — Total {totals.grand}h (Candidate {totals.c}h · Youth {totals.y}h · Adult {totals.ad}h) · Materials {formatUsd(totals.matUsd)}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
          <input
            type="text"
            value={logNote}
            onChange={(e) => setLogNote(e.target.value)}
            placeholder="Workday / planning note"
            className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5"
          />
          <input
            type="number"
            step="0.5"
            value={candH}
            onChange={(e) => setCandH(e.target.value)}
            placeholder="Scout h"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5"
          />
          <input
            type="number"
            step="0.5"
            value={youthH}
            onChange={(e) => setYouthH(e.target.value)}
            placeholder="Youth h"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5"
          />
          <div className="flex gap-1.5">
            <input
              type="number"
              step="0.5"
              value={adultH}
              onChange={(e) => setAdultH(e.target.value)}
              placeholder="Adult h"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5"
            />
            <button
              type="button"
              onClick={() => {
                const ch = Number(candH || 0)
                const yh = Number(youthH || 0)
                const ah = Number(adultH || 0)
                if (ch + yh + ah <= 0) return
                saveWorkbookAndSyncBinder({
                  ...wb,
                  workdayLogs: [
                    {
                      id: `wd-${Date.now()}`,
                      dateIso: todayIso(),
                      activityNote: logNote.trim() || 'Project Workday',
                      candidateHours: ch,
                      youthHours: yh,
                      adultHours: ah,
                    },
                    ...wb.workdayLogs,
                  ],
                })
                setLogNote('')
                setCandH('')
                setYouthH('')
                setAdultH('')
              }}
              className="rounded-xl bg-forest-800 text-white px-3 font-bold"
            >
              +Log
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={matName}
            onChange={(e) => setMatName(e.target.value)}
            placeholder="Add material / lumber / hardware item…"
            className="flex-1 min-w-[180px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5"
          />
          <input
            type="number"
            step="0.01"
            value={matCost}
            onChange={(e) => setMatCost(e.target.value)}
            placeholder="USD"
            className="w-24 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5"
          />
          <button
            type="button"
            onClick={() => {
              if (!matName.trim()) return
              saveWorkbookAndSyncBinder({
                ...wb,
                materials: [
                  {
                    id: `mat-${Date.now()}`,
                    itemName: matName.trim(),
                    sourceOrDonor: 'Project Budget',
                    costUsd: Number(matCost || 0),
                  },
                  ...wb.materials,
                ],
              })
              setMatName('')
              setMatCost('')
            }}
            className="rounded-xl border border-[var(--border-subtle)] px-3 py-1.5 font-bold"
          >
            + Material
          </button>
        </div>
      </div>

      {showBlueCardStudio && meritBadges.length > 0 && (
        <div className="border-t border-[var(--border-subtle)] pt-3.5 space-y-2.5 text-xs">
          <p className="font-bold text-[var(--ink-primary)]">
            Printable 3-Part Perforated BSA Blue Card Studio (All 18 Merit Badges)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <select
              value={badgeId}
              onChange={(e) => setBadgeId(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 font-semibold"
            >
              {meritBadges.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={blueScout}
              onChange={(e) => setBlueScout(e.target.value)}
              placeholder="Applicant (Scout Name)"
              className="rounded-xl border border-[var(--border-subtle)] bg-transparent px-3 py-2"
            />
            <input
              type="text"
              value={blueTroop}
              onChange={(e) => setBlueTroop(e.target.value)}
              placeholder="Troop #"
              className="rounded-xl border border-[var(--border-subtle)] bg-transparent px-3 py-2"
            />
            <button
              type="button"
              onClick={() => setBlueComplete((v) => !v)}
              className="rounded-xl border border-[var(--border-subtle)] px-3 py-2 font-bold"
            >
              {blueComplete ? '✓ Completed Blue Card' : 'Partial Record'}
            </button>
          </div>
          <button
            type="button"
            onClick={openPrintableThreePartBlueCard}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#164A84] hover:bg-[#1d5ca3] text-white px-4 py-2 font-bold"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / Save 3-Part Perforated BSA Blue Card PDF
          </button>
        </div>
      )}
    </section>
  )
}

// ============================================================================
// 6. FAMILY SEASON SCHEDULE IMPORTER & "WHO'S DRIVING WHICH KID?" SOLVER
// ============================================================================

interface ParsedSeasonDraft {
  dateIso: string
  lane: FamilyLane
  subtag: string
  title: string
  notes: string
}

const MONTH_MAP: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
}

function parseSeasonScheduleLines(
  rawText: string,
  defaultLane: FamilyLane,
  defaultSubtag: string
): ParsedSeasonDraft[] {
  if (!rawText.trim()) return []
  const refYear = new Date().getFullYear()
  const out: ParsedSeasonDraft[] = []
  const isoRe = /\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/
  const slashRe = /\b(\d{1,2})\/(\d{1,2})(?:\/(20\d{2}|\d{2}))?\b/
  const wordRe =
    /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+(\d{1,2})(?:,?\s*(20\d{2}))?\b/i
  const timeRe = /\b(\d{1,2}:\d{2}\s*(?:AM|PM|am|pm)?|\d{1,2}\s*(?:AM|PM|am|pm))\b/

  for (const rawLine of rawText.split(/\r?\n/)) {
    const line = rawLine.trim().replace(/^[-•*]\s*/, '')
    if (line.length < 5) continue
    let dateIso = ''
    let stripped = line

    const mIso = isoRe.exec(line)
    if (mIso) {
      dateIso = `${mIso[1]}-${mIso[2].padStart(2, '0')}-${mIso[3].padStart(2, '0')}`
      stripped = line.replace(mIso[0], '').trim()
    } else {
      const mSlash = slashRe.exec(line)
      if (mSlash) {
        const mo = Number(mSlash[1])
        const da = Number(mSlash[2])
        const yr = mSlash[3]
          ? mSlash[3].length === 2
            ? 2000 + Number(mSlash[3])
            : Number(mSlash[3])
          : refYear
        if (mo >= 1 && mo <= 12 && da >= 1 && da <= 31) {
          dateIso = `${yr}-${String(mo).padStart(2, '0')}-${String(da).padStart(2, '0')}`
          stripped = line.replace(mSlash[0], '').trim()
        }
      } else {
        const mWord = wordRe.exec(line)
        if (mWord) {
          const mo = MONTH_MAP[mWord[1].slice(0, 3).toLowerCase()] || 0
          const da = Number(mWord[2])
          const yr = mWord[3] ? Number(mWord[3]) : refYear
          if (mo >= 1 && mo <= 12 && da >= 1 && da <= 31) {
            dateIso = `${yr}-${String(mo).padStart(2, '0')}-${String(da).padStart(2, '0')}`
            stripped = line.replace(mWord[0], '').trim()
          }
        }
      }
    }

    if (!dateIso) continue
    const lower = line.toLowerCase()
    const lane: FamilyLane =
      lower.includes('chase') || lower.includes('baseball')
        ? 'chase'
        : lower.includes('bicyfl') || lower.includes('football')
          ? 'football'
          : lower.includes('aubree') || lower.includes('softball') || lower.includes('band')
            ? 'aubree'
            : defaultLane
    const subtag = lower.includes('band')
      ? 'Marching Band'
      : lower.includes('softball')
        ? 'Softball'
        : lower.includes('baseball')
          ? 'Baseball'
          : lower.includes('bicyfl') || lower.includes('football')
            ? 'BICYFL Football'
            : defaultSubtag
    const timeHit = timeRe.exec(stripped)?.[1]?.trim() || ''
    const cleanTitle = stripped.replace(/^[:\-–—|,\s]+/, '') || `${subtag} Event`
    out.push({
      dateIso,
      lane,
      subtag,
      title: cleanTitle,
      notes: timeHit && !cleanTitle.includes(timeHit) ? `Start: ${timeHit}` : '',
    })
  }
  return out
}

export function SeasonScheduleImporterAndCarpoolSolverWebCard({
  items,
  shifts,
  clinics,
  settings,
  onCreateItem,
  onSaveSettings,
}: {
  items: FamilyItem[]
  shifts: Shift[]
  clinics: Clinic[]
  settings: Record<string, string>
  onCreateItem: (payload: {
    lane: FamilyLane
    item_type: FamilyItem['item_type']
    title: string
    subtag: string
    due_date: string
    notes: string
  }) => Promise<void>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const [rawText, setRawText] = useState('')
  const [defaultLane, setDefaultLane] = useState<FamilyLane>('aubree')
  const [defaultSubtag, setDefaultSubtag] = useState('Softball')
  const [importing, setImporting] = useState(false)

  const drafts = useMemo(
    () => parseSeasonScheduleLines(rawText, defaultLane, defaultSubtag),
    [rawText, defaultLane, defaultSubtag]
  )

  const assignmentsMap = useMemo(() => {
    const out: Record<string, string> = {}
    try {
      const arr = JSON.parse(settings.v50CarpoolAssignmentsJson || '[]') as Array<{
        itemId?: string
        driver?: string
      }>
      if (Array.isArray(arr)) {
        for (const r of arr) {
          if (r.itemId && r.driver) out[r.itemId] = r.driver
        }
      }
    } catch {
      // ignore
    }
    return out
  }, [settings.v50CarpoolAssignmentsJson])

  const conflictDays = useMemo(() => {
    const today = todayIso()
    const clinicMap = new Map(clinics.map((c) => [c.id, c]))
    const byDate = new Map<string, FamilyItem[]>()
    for (const it of items) {
      if (
        !it.completed &&
        it.due_date &&
        it.due_date >= today &&
        ['aubree', 'chase', 'football', 'alyssa'].includes(it.lane)
      ) {
        const list = byDate.get(it.due_date) || []
        list.push(it)
        byDate.set(it.due_date, list)
      }
    }
    const out: Array<{
      dateIso: string
      weekdayLabel: string
      guardrail: string
      clinicNote: string
      events: FamilyItem[]
    }> = []
    for (const [dateIso, evs] of Array.from(byDate.entries()).sort((a, b) =>
      a[0].localeCompare(b[0])
    )) {
      const dow = getDayOfWeek(dateIso)
      const guardrail =
        dow === 3
          ? 'Wed Frontier District Roundtable'
          : dow === 4
            ? 'Thu Scouts Night'
            : ''
      const sh = shifts.find((s) => s.date === dateIso)
      const cl = sh ? clinicMap.get(sh.clinic_id) : undefined
      const clinicNote =
        sh && cl && (cl.est_drive_minutes >= 40 || sh.end_time >= '16:30')
          ? `Chad @ ${cl.name} until ${formatTime12h(sh.end_time)} (~${cl.est_drive_minutes}m drive)`
          : ''
      if (evs.length >= 2 || (evs.length >= 1 && (guardrail || clinicNote))) {
        out.push({
          dateIso,
          weekdayLabel: parseLocalDate(dateIso).toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
          }),
          guardrail,
          clinicNote,
          events: evs,
        })
      }
    }
    return out
  }, [items, shifts, clinics])

  return (
    <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 sm:p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-[var(--ink-primary)]">
            Family Season Schedule Importer &amp; &ldquo;Who&rsquo;s Driving Which Kid?&rdquo; Solver
          </h3>
          <p className="text-xs text-[var(--ink-secondary)]">
            Batch-paste Softball, Marching Band, Baseball, or BICYFL Football schedules &amp; assign Chad&rsquo;s 2023 Soul vs. Alyssa&rsquo;s 2016 Soul
          </p>
        </div>
        {conflictDays.length > 0 && (
          <span className="rounded-full bg-amber-100 dark:bg-amber-900/50 text-amber-900 dark:text-gold-300 px-3 py-1 text-xs font-extrabold">
            {conflictDays.length} Double-Booked Evening(s)
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        {(
          [
            ['aubree', 'Softball', '🥎 Aubree Softball'],
            ['aubree', 'Marching Band', '🎺 Marching Band'],
            ['chase', 'Baseball', '⚾ Chase Baseball'],
            ['football', 'BICYFL Football', '🏈 BICYFL Football'],
          ] as const
        ).map(([lane, tag, lbl]) => (
          <button
            key={tag}
            type="button"
            onClick={() => {
              setDefaultLane(lane)
              setDefaultSubtag(tag)
            }}
            className={`rounded-full px-3 py-1.5 font-bold transition ${
              defaultLane === lane && defaultSubtag === tag
                ? 'bg-forest-800 text-gold-300'
                : 'border border-[var(--border-subtle)] text-[var(--ink-secondary)]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      <textarea
        rows={3}
        value={rawText}
        onChange={(e) => setRawText(e.target.value)}
        placeholder="Paste multi-line team schedule email/text (e.g., 4/14 vs Exeter 5:30 PM)…"
        className="w-full rounded-xl border border-[var(--border-subtle)] bg-transparent px-3 py-2 text-xs"
      />

      {drafts.length > 0 && (
        <button
          type="button"
          disabled={importing}
          onClick={async () => {
            setImporting(true)
            for (const d of drafts) {
              await onCreateItem({
                lane: d.lane,
                item_type: 'schedule',
                title: d.title,
                subtag: d.subtag,
                due_date: d.dateIso,
                notes: d.notes,
              })
            }
            setRawText('')
            setImporting(false)
          }}
          className="inline-flex items-center gap-1.5 rounded-full bg-forest-800 text-white px-4 py-2 text-xs font-bold"
        >
          <Check className="w-3.5 h-3.5 text-gold-400" />
          {importing ? 'Importing Season…' : `Import ${drafts.length} Parsed Season Event(s)`}
        </button>
      )}

      {conflictDays.length > 0 && (
        <div className="space-y-2.5 pt-1">
          {conflictDays.slice(0, 8).map((day) => (
            <div
              key={day.dateIso}
              className="rounded-xl bg-slate-100/80 dark:bg-slate-800/60 p-3.5 space-y-2 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-extrabold text-[var(--ink-primary)]">{day.weekdayLabel}</span>
                {day.guardrail && (
                  <span className="rounded-full bg-gold-500/20 text-amber-900 dark:text-gold-300 px-2.5 py-0.5 font-bold">
                    {day.guardrail}
                  </span>
                )}
              </div>
              {day.clinicNote && (
                <p className="text-[var(--ink-secondary)]">🚗 {day.clinicNote}</p>
              )}
              {day.events.map((ev) => {
                const cur = assignmentsMap[ev.id] || ''
                return (
                  <div key={ev.id} className="space-y-1.5 pt-1 border-t border-slate-200/70 dark:border-slate-700/60">
                    <p className="font-semibold text-[var(--ink-primary)]">
                      • [{ev.subtag || ev.lane}] {ev.title}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          ['CHAD_2023', 'Chad (2023 Soul)'],
                          ['ALYSSA_2016', 'Alyssa (2016 Soul)'],
                          ['DONNA_CARPOOL', 'Mom (Donna) / Carpool'],
                        ] as const
                      ).map(([dKey, dLbl]) => (
                        <button
                          key={dKey}
                          type="button"
                          onClick={() => {
                            const next = { ...assignmentsMap }
                            if (next[ev.id] === dKey) delete next[ev.id]
                            else next[ev.id] = dKey
                            const encoded = JSON.stringify(
                              Object.entries(next).map(([itemId, driver]) => ({ itemId, driver }))
                            )
                            void onSaveSettings({ v50CarpoolAssignmentsJson: encoded })
                          }}
                          className={`rounded-full px-2.5 py-1 font-bold transition ${
                            cur === dKey
                              ? 'bg-forest-800 text-gold-300'
                              : 'border border-[var(--border-subtle)] text-[var(--ink-secondary)]'
                          }`}
                        >
                          {dLbl}
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

export function buildBatchRotationShiftPayloads(
  yearMonth: string,
  painted: Record<string, string>,
  clinics: Clinic[],
  vehicleId: string
): Array<{
  date: string
  clinic_id: string
  start_time: string
  end_time: string
  buffer_minutes: number
  vehicle_id: string
  apply_mileage: boolean
  notes: string
}> {
  const cmap = new Map(clinics.map((c) => [c.id, c]))
  return Object.entries(painted)
    .filter(([dt, cid]) => dt.startsWith(yearMonth) && Boolean(cid) && cmap.has(cid))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dt, cid]) => {
      const c = cmap.get(cid)!
      const leave = computeLeaveByLocal('08:00', c.est_drive_minutes, 15)
      void leave
      return {
        date: dt,
        clinic_id: cid,
        start_time: '08:00',
        end_time: '16:30',
        buffer_minutes: 15,
        vehicle_id: vehicleId,
        apply_mileage: false,
        notes: 'Monthly Rotation Painter',
      }
    })
}

export type { BootstrapData }
