import { useMemo, useState } from 'react'
import {
  CalendarPlus,
  Car,
  Clock,
  MapPin,
  Wrench,
  Plus,
  Trash2,
  CheckCircle2,
  Navigation,
  Gauge,
  AlertTriangle,
  Search,
  ExternalLink,
} from 'lucide-react'
import type { Clinic, ServiceLog, Shift, Vehicle } from '../types'
import {
  computeLeaveByLocal,
  formatDisplayDate,
  formatTime12h,
  todayIso,
} from '../utils/date'

function getClinicState(c: Clinic): 'PA' | 'DE' | 'MD' {
  const addr = c.address || ''
  if (addr.includes(', DE') || c.name.includes('(DE)')) return 'DE'
  if (addr.includes(', MD') || c.name.includes('(MD)')) return 'MD'
  return 'PA'
}

function getDirectionsUrl(c: Clinic): string {
  const dest = c.address || `Dermatology Partners ${c.name}`
  return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent('Birdsboro, PA 19508')}&destination=${encodeURIComponent(dest)}`
}

interface ClinicCommuteModuleProps {
  clinics: Clinic[]
  shifts: Shift[]
  vehicles: Vehicle[]
  serviceLogs: ServiceLog[]
  activeVehicleId: string
  syncedGeistKeys?: Set<string>
  onSyncShiftToGoogle?: (shift: Shift) => void
  onSelectVehicle: (vehicleId: string) => Promise<void>
  onCreateShift: (payload: {
    date: string
    clinic_id: string
    start_time: string
    end_time: string
    buffer_minutes: number
    vehicle_id: string
    apply_mileage: boolean
    notes: string
  }) => Promise<void>
  onApplyShiftMileage: (shiftId: string) => Promise<void>
  onDeleteShift: (shiftId: string) => Promise<void>
  onUpdateVehicle: (id: string, patch: Partial<Vehicle>) => Promise<void>
  onAddServiceLog: (payload: {
    vehicle_id: string
    date: string
    service_type: string
    odometer: number
    notes: string
  }) => Promise<void>
}

export function ClinicCommuteModule({
  clinics,
  shifts,
  vehicles,
  serviceLogs,
  activeVehicleId,
  syncedGeistKeys,
  onSyncShiftToGoogle,
  onSelectVehicle,
  onCreateShift,
  onApplyShiftMileage,
  onDeleteShift,
  onUpdateVehicle,
  onAddServiceLog,
}: ClinicCommuteModuleProps) {
  // Shift Logger form
  const [shiftDate, setShiftDate] = useState(todayIso())
  const [clinicId, setClinicId] = useState(clinics[0]?.id || 'douglassville')
  const [stateFilter, setStateFilter] = useState<'ALL' | 'PA' | 'DE' | 'MD'>('ALL')
  const [clinicSearch, setClinicSearch] = useState('')
  const [startTime, setStartTime] = useState('08:00')
  const [endTime, setEndTime] = useState('16:30')
  const [bufferMin, setBufferMin] = useState(15)
  const [applyImmediately, setApplyImmediately] = useState(false)
  const [shiftNotes, setShiftNotes] = useState('')

  // Vehicle maintenance controls
  const activeVehicle = vehicles.find((v) => v.id === activeVehicleId) || vehicles[0]
  const [odoDraft, setOdoDraft] = useState<string>('')
  const [serviceType, setServiceType] = useState('Oil & Filter Change')
  const [serviceDate, setServiceDate] = useState(todayIso())
  const [serviceOdo, setServiceOdo] = useState<string>('')
  const [serviceNotes, setServiceNotes] = useState('')
  const [showServiceForm, setShowServiceForm] = useState(false)

  const clinicById = useMemo(
    () => Object.fromEntries(clinics.map((c) => [c.id, c])),
    [clinics]
  )

  const stateCounts = useMemo(() => {
    const counts = { PA: 0, DE: 0, MD: 0 }
    for (const c of clinics) {
      counts[getClinicState(c)] += 1
    }
    return counts
  }, [clinics])

  const filteredClinics = useMemo(() => {
    const q = clinicSearch.trim().toLowerCase()
    return clinics.filter((c) => {
      const st = getClinicState(c)
      const matchesState = stateFilter === 'ALL' || st === stateFilter
      const matchesQuery =
        !q ||
        c.name.toLowerCase().includes(q) ||
        (c.address || '').toLowerCase().includes(q) ||
        (c.route_note || '').toLowerCase().includes(q) ||
        st.toLowerCase().includes(q)
      return matchesState && matchesQuery
    })
  }, [clinics, stateFilter, clinicSearch])

  const selectedClinic = clinicById[clinicId] || filteredClinics[0] || clinics[0]
  const previewRoundTrip = selectedClinic ? Number((selectedClinic.one_way_miles * 2).toFixed(1)) : 0
  const previewLeaveBy = selectedClinic
    ? computeLeaveByLocal(startTime, selectedClinic.est_drive_minutes, bufferMin)
    : ''

  const totalScheduledMiles = useMemo(
    () => Number(shifts.reduce((sum, s) => sum + s.round_trip_miles, 0).toFixed(1)),
    [shifts]
  )

  const activeVehicleLogs = useMemo(
    () => serviceLogs.filter((l) => l.vehicle_id === activeVehicle?.id),
    [serviceLogs, activeVehicle?.id]
  )

  // Maintenance progress math
  const oilDriven = activeVehicle ? Math.max(0, activeVehicle.odometer - activeVehicle.last_oil_odometer) : 0
  const oilRemaining = activeVehicle ? activeVehicle.oil_interval_miles - oilDriven : 0
  const oilPct = activeVehicle
    ? Math.min(100, Math.round((oilDriven / Math.max(1, activeVehicle.oil_interval_miles)) * 100))
    : 0

  const tireDriven = activeVehicle ? Math.max(0, activeVehicle.odometer - activeVehicle.last_tire_odometer) : 0
  const tireRemaining = activeVehicle ? activeVehicle.tire_interval_miles - tireDriven : 0
  const tirePct = activeVehicle
    ? Math.min(100, Math.round((tireDriven / Math.max(1, activeVehicle.tire_interval_miles)) * 100))
    : 0

  const handleLogShift = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedClinic || !activeVehicle) return
    await onCreateShift({
      date: shiftDate,
      clinic_id: selectedClinic.id,
      start_time: startTime,
      end_time: endTime,
      buffer_minutes: bufferMin,
      vehicle_id: activeVehicle.id,
      apply_mileage: applyImmediately,
      notes: shiftNotes,
    })
    setShiftNotes('')
  }

  const handleSaveOdometer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeVehicle || !odoDraft.trim()) return
    const nextOdo = Number(odoDraft)
    if (Number.isNaN(nextOdo) || nextOdo <= 0) return
    await onUpdateVehicle(activeVehicle.id, { odometer: nextOdo })
    setOdoDraft('')
  }

  const handleLogService = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeVehicle) return
    const odoVal = Number(serviceOdo || activeVehicle.odometer)
    await onAddServiceLog({
      vehicle_id: activeVehicle.id,
      date: serviceDate,
      service_type: serviceType,
      odometer: odoVal,
      notes: serviceNotes,
    })
    setServiceNotes('')
    setServiceOdo('')
    setShowServiceForm(false)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-gold-600 dark:text-gold-400">
            Dermatology Partners ({clinics.length} Clinics · PA / DE / MD) · Departing Birdsboro, PA (19508)
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--ink-primary)] mt-0.5">
            Travel CCMA Clinic &amp; Commute Tracker
          </h1>
          <p className="text-sm text-[var(--ink-secondary)] mt-1">
            Rotating clinic shifts across all Pennsylvania, Delaware, and Maryland offices, leave-by calculations, and Kia Soul maintenance.
          </p>
        </div>

        {/* Vehicle Switcher Pill */}
        <div
          id="vehicle-toggle-group"
          className="inline-flex p-1 rounded-xl surface-card self-start sm:self-auto"
        >
          {vehicles.map((v) => (
            <button
              key={v.id}
              id={`vehicle-toggle-${v.id}`}
              type="button"
              onClick={() => onSelectVehicle(v.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                v.id === activeVehicle?.id
                  ? 'bg-forest-800 text-white shadow-xs'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Car className="w-3.5 h-3.5" />
              {v.name}
            </button>
          ))}
        </div>
      </div>

      {/* Top Row: Shift Logger + Vehicle Maintenance Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Log Rotating Shift */}
        <section className="lg:col-span-7 surface-card rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Navigation className="w-4 h-4 text-forest-700 dark:text-gold-400" />
              <h2 className="text-lg font-semibold">Log Clinic Shift</h2>
            </div>
            <span className="text-xs font-mono text-[var(--ink-secondary)]">
              Origin: 19508
            </span>
          </div>

          {/* Live Commute Preview Bar */}
          {selectedClinic && (
            <div className="rounded-xl bg-forest-800 text-white p-3.5 space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-forest-100/80">Leave By</p>
                  <p id="commute-preview-leaveby" className="text-lg sm:text-xl font-mono font-semibold text-gold-300 mt-0.5">
                    {formatTime12h(previewLeaveBy)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-forest-100/80">Round-Trip</p>
                  <p id="commute-preview-miles" className="text-lg sm:text-xl font-mono font-semibold mt-0.5">
                    {previewRoundTrip} mi
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-forest-100/80">Est. Drive (1-Way)</p>
                  <p className="text-lg sm:text-xl font-mono font-semibold mt-0.5">
                    {selectedClinic.est_drive_minutes} min
                  </p>
                </div>
              </div>
              <div className="pt-2.5 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-white">
                    {selectedClinic.name} · {getClinicState(selectedClinic)}
                  </p>
                  <p className="text-forest-100/85 truncate">{selectedClinic.address}</p>
                  <p className="text-gold-300 text-[11px]">{selectedClinic.route_note}</p>
                </div>
                <a
                  href={getDirectionsUrl(selectedClinic)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gold-400/60 text-gold-300 hover:bg-white/10 text-xs font-medium shrink-0"
                >
                  Directions
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          )}

          {/* Quick Filter & Search across all 51 Locations */}
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="inline-flex p-1 rounded-lg bg-[var(--surface-muted)] shrink-0">
              {([
                ['ALL', `All (${clinics.length})`],
                ['PA', `PA (${stateCounts.PA})`],
                ['DE', `DE (${stateCounts.DE})`],
                ['MD', `MD (${stateCounts.MD})`],
              ] as const).map(([code, label]) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => {
                    setStateFilter(code)
                    const nextList = clinics.filter((c) => code === 'ALL' || getClinicState(c) === code)
                    if (nextList.length > 0 && !nextList.some((c) => c.id === clinicId)) {
                      setClinicId(nextList[0].id)
                    }
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    stateFilter === code
                      ? 'bg-forest-800 text-white'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-[var(--ink-secondary)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={clinicSearch}
                onChange={(e) => {
                  const val = e.target.value
                  setClinicSearch(val)
                  const q = val.trim().toLowerCase()
                  if (q) {
                    const firstMatch = clinics.find(
                      (c) =>
                        (stateFilter === 'ALL' || getClinicState(c) === stateFilter) &&
                        (c.name.toLowerCase().includes(q) ||
                          (c.address || '').toLowerCase().includes(q) ||
                          (c.route_note || '').toLowerCase().includes(q))
                    )
                    if (firstMatch) setClinicId(firstMatch.id)
                  }
                }}
                placeholder={`Search ${clinics.length} locations (city, street, zip, highway)...`}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-forest-600"
              />
            </div>
          </div>

          <form onSubmit={handleLogShift} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="shift-clinic-select" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                  Dermatology Partners Location ({filteredClinics.length} matching)
                </label>
                <select
                  id="shift-clinic-select"
                  value={selectedClinic?.id || clinicId}
                  onChange={(e) => setClinicId(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-forest-600"
                >
                  {(filteredClinics.length > 0 ? filteredClinics : clinics).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({Number((c.one_way_miles * 2).toFixed(1))} mi RT · ~{c.est_drive_minutes}m)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="shift-date-input" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                  Shift Date
                </label>
                <input
                  id="shift-date-input"
                  type="date"
                  value={shiftDate}
                  onChange={(e) => setShiftDate(e.target.value)}
                  required
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="shift-start-input" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                  Start Time
                </label>
                <input
                  id="shift-start-input"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  required
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="shift-end-input" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                  End Time
                </label>
                <input
                  id="shift-end-input"
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="shift-buffer-input" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                  Buffer (min)
                </label>
                <input
                  id="shift-buffer-input"
                  type="number"
                  min={0}
                  max={60}
                  value={bufferMin}
                  onChange={(e) => setBufferMin(Number(e.target.value))}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm font-mono"
                />
              </div>
            </div>

            <div>
              <label htmlFor="shift-notes-input" className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                Shift / Provider Notes
              </label>
              <input
                id="shift-notes-input"
                type="text"
                placeholder="e.g. Mohs clinic, pack scrubs/lunch, traffic alert..."
                value={shiftNotes}
                onChange={(e) => setShiftNotes(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-[var(--ink-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={applyImmediately}
                  onChange={(e) => setApplyImmediately(e.target.checked)}
                  className="rounded accent-forest-700"
                />
                Add {previewRoundTrip} mi to {activeVehicle?.name} odometer immediately
              </label>
              <button
                id="log-shift-submit-btn"
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-sm font-medium transition-colors"
              >
                <Plus className="w-4 h-4" />
                Log Clinic Shift
              </button>
            </div>
          </form>
        </section>

        {/* Vehicle Maintenance Card */}
        {activeVehicle && (
          <section className="lg:col-span-5 surface-card rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <Gauge className="w-4 h-4 text-gold-600 dark:text-gold-400" />
                  <h2 id="active-vehicle-heading" className="text-lg font-semibold">
                    {activeVehicle.name}
                  </h2>
                </div>
                <p className="text-xs text-[var(--ink-secondary)] mt-0.5">{activeVehicle.notes}</p>
              </div>
              <button
                id="log-service-toggle-btn"
                type="button"
                onClick={() => setShowServiceForm((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gold-500 hover:bg-gold-600 text-forest-950 text-xs font-semibold shrink-0"
              >
                <Wrench className="w-3.5 h-3.5" />
                Log Service
              </button>
            </div>

            {/* Odometer Readout + Quick Update */}
            <div className="rounded-xl surface-muted p-3.5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[var(--ink-secondary)]">
                  Current Odometer
                </p>
                <p id="vehicle-odometer-display" className="text-2xl font-mono font-semibold text-[var(--ink-primary)]">
                  {activeVehicle.odometer.toLocaleString()} <span className="text-xs font-normal text-[var(--ink-secondary)]">mi</span>
                </p>
              </div>
              <form onSubmit={handleSaveOdometer} className="flex items-center gap-1.5">
                <input
                  type="number"
                  placeholder="Update mi"
                  value={odoDraft}
                  onChange={(e) => setOdoDraft(e.target.value)}
                  className="w-24 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs font-mono"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1.5 rounded-lg bg-forest-800 hover:bg-forest-700 text-white text-xs font-medium"
                >
                  Set
                </button>
              </form>
            </div>

            {/* Oil Interval Progress */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[var(--ink-primary)]">
                  Oil Change Interval ({activeVehicle.oil_interval_miles.toLocaleString()} mi)
                </span>
                <span
                  className={`font-mono font-semibold ${
                    oilRemaining <= 500
                      ? 'text-red-600 dark:text-red-400'
                      : oilRemaining <= 1200
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-forest-700 dark:text-forest-400'
                  }`}
                >
                  {oilRemaining <= 0
                    ? `Overdue by ${Math.abs(oilRemaining).toLocaleString()} mi`
                    : `${oilRemaining.toLocaleString()} mi left`}
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    oilRemaining <= 500
                      ? 'bg-red-600'
                      : oilRemaining <= 1200
                        ? 'bg-gold-500'
                        : 'bg-forest-700'
                  }`}
                  style={{ width: `${oilPct}%` }}
                />
              </div>
              <p className="text-[11px] text-[var(--ink-secondary)]">
                Last oil service at {activeVehicle.last_oil_odometer.toLocaleString()} mi · Next due at{' '}
                {(activeVehicle.last_oil_odometer + activeVehicle.oil_interval_miles).toLocaleString()} mi
              </p>
            </div>

            {/* Tire Rotation Progress */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[var(--ink-primary)]">
                  Tire Rotation ({activeVehicle.tire_interval_miles.toLocaleString()} mi)
                </span>
                <span className="font-mono text-[var(--ink-secondary)]">
                  {tireRemaining <= 0 ? 'Due now' : `${tireRemaining.toLocaleString()} mi left`}
                </span>
              </div>
              <div className="h-2 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gold-500 transition-all"
                  style={{ width: `${tirePct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-[var(--ink-secondary)] pt-1">
                <span>PA Inspection / Emissions Due:</span>
                <span className="font-mono font-medium text-[var(--ink-primary)]">
                  {activeVehicle.inspection_due || 'Not set'}
                </span>
              </div>
            </div>

            {oilRemaining <= 500 && (
              <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 p-2.5 flex items-center gap-2 text-xs text-amber-900 dark:text-amber-200">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                Schedule oil service soon for {activeVehicle.name}.
              </div>
            )}

            {showServiceForm && (
              <form onSubmit={handleLogService} className="rounded-xl surface-muted p-3 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={serviceType}
                    onChange={(e) => setServiceType(e.target.value)}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
                  >
                    <option value="Oil & Filter Change">Oil &amp; Filter Change</option>
                    <option value="Tire Rotation">Tire Rotation</option>
                    <option value="PA State Inspection">PA State Inspection</option>
                    <option value="Brake Service">Brake Service</option>
                    <option value="General Maintenance">General Maintenance</option>
                  </select>
                  <input
                    type="date"
                    value={serviceDate}
                    onChange={(e) => setServiceDate(e.target.value)}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    placeholder={`Odometer (${activeVehicle.odometer})`}
                    value={serviceOdo}
                    onChange={(e) => setServiceOdo(e.target.value)}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs font-mono"
                  />
                  <input
                    type="text"
                    placeholder="Shop / notes"
                    value={serviceNotes}
                    onChange={(e) => setServiceNotes(e.target.value)}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-1.5 rounded-lg bg-forest-800 hover:bg-forest-700 text-white text-xs font-medium"
                >
                  Save Maintenance Log
                </button>
              </form>
            )}

            {/* Recent Service Logs */}
            <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                Recent Service History
              </p>
              <div className="space-y-1.5 max-h-[120px] overflow-y-auto pr-1">
                {activeVehicleLogs.map((log) => (
                  <div key={log.id} className="flex items-center justify-between text-xs py-1">
                    <div>
                      <span className="font-medium text-[var(--ink-primary)]">{log.service_type}</span>
                      {log.notes && (
                        <span className="text-[var(--ink-secondary)]"> — {log.notes}</span>
                      )}
                    </div>
                    <span className="font-mono text-[11px] text-[var(--ink-secondary)] shrink-0 ml-2">
                      {log.odometer.toLocaleString()} mi
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>

      {/* Logged Rotating Shifts Table */}
      <section className="surface-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-forest-700 dark:text-gold-400" />
            <h2 className="text-lg font-semibold">Rotating Shift Schedule ({shifts.length})</h2>
          </div>
          <span className="text-xs font-mono px-3 py-1 rounded-full bg-forest-100 text-forest-800 dark:bg-forest-800/50 dark:text-forest-100">
            Total Logged Commute: {totalScheduledMiles.toLocaleString()} mi
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[11px] uppercase tracking-wider text-[var(--ink-secondary)]">
                <th className="py-2.5 pr-3">Date</th>
                <th className="py-2.5 px-3">Clinic</th>
                <th className="py-2.5 px-3">Shift</th>
                <th className="py-2.5 px-3">Leave By (19508)</th>
                <th className="py-2.5 px-3">Round-Trip</th>
                <th className="py-2.5 px-3">Vehicle</th>
                <th className="py-2.5 pl-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]/70">
              {shifts.map((s) => {
                const clinic = clinicById[s.clinic_id]
                const veh = vehicles.find((v) => v.id === s.vehicle_id)
                const isOnGCal = syncedGeistKeys?.has(`shift:${s.id}`) ?? false
                return (
                  <tr key={s.id} className="hover:bg-[var(--surface-muted)]/50 transition-colors">
                    <td className="py-3 pr-3 font-medium whitespace-nowrap">
                      {formatDisplayDate(s.date)}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-[var(--ink-primary)]">{clinic?.name || s.clinic_id}</span>
                        {isOnGCal && (
                          <span className="px-2 py-0.5 rounded-full bg-forest-800 text-white text-[10px] font-semibold">
                            On GCal
                          </span>
                        )}
                      </div>
                      {s.notes && <div className="text-xs text-[var(--ink-secondary)]">{s.notes}</div>}
                    </td>
                    <td className="py-3 px-3 font-mono text-xs whitespace-nowrap">
                      {formatTime12h(s.start_time)} – {formatTime12h(s.end_time)}
                    </td>
                    <td className="py-3 px-3 font-mono text-xs font-semibold text-forest-800 dark:text-gold-300 whitespace-nowrap">
                      {formatTime12h(s.leave_by)}
                    </td>
                    <td className="py-3 px-3 font-mono text-xs whitespace-nowrap">
                      {s.round_trip_miles} mi
                    </td>
                    <td className="py-3 px-3 text-xs text-[var(--ink-secondary)] whitespace-nowrap">
                      {veh?.name || s.vehicle_id}
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {onSyncShiftToGoogle && (
                          <button
                            type="button"
                            onClick={() => onSyncShiftToGoogle(s)}
                            title={isOnGCal ? 'Update on Google Calendar' : 'Add shift to Google Calendar'}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                              isOnGCal
                                ? 'bg-forest-100 text-forest-800 dark:bg-forest-800/60 dark:text-forest-100'
                                : 'bg-gold-500 hover:bg-gold-600 text-forest-950'
                            }`}
                          >
                            <CalendarPlus className="w-3 h-3" />
                            {isOnGCal ? 'GCal' : '+GCal'}
                          </button>
                        )}
                        {s.mileage_applied ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-forest-700 dark:text-forest-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Logged
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onApplyShiftMileage(s.id)}
                            className="px-2.5 py-1 rounded-lg bg-gold-100 hover:bg-gold-200 text-forest-950 dark:bg-gold-700/30 dark:text-gold-200 text-[11px] font-medium transition-colors"
                          >
                            + Add to Odo
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteShift(s.id)}
                          className="p-1 text-[var(--ink-secondary)] hover:text-red-600"
                          title="Delete shift"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Complete Dermatology Partners Clinic Directory */}
      <section className="surface-card rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-gold-600 dark:text-gold-400" />
            <h2 className="text-lg font-semibold">
              Dermatology Partners Clinic Directory ({filteredClinics.length} of {clinics.length} Locations)
            </h2>
          </div>
          <span className="text-xs text-[var(--ink-secondary)]">
            PA ({stateCounts.PA}) · DE ({stateCounts.DE}) · MD ({stateCounts.MD}) — click any office to load into shift logger
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
          {filteredClinics.map((c) => {
            const st = getClinicState(c)
            const rt = Number((c.one_way_miles * 2).toFixed(1))
            return (
              <div
                key={c.id}
                onClick={() => setClinicId(c.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') setClinicId(c.id)
                }}
                className={`cursor-pointer text-left rounded-xl p-3 border transition-all ${
                  c.id === selectedClinic?.id
                    ? 'bg-forest-50 border-forest-700 dark:bg-forest-900/50 dark:border-gold-400'
                    : 'bg-[var(--surface-card)] border-[var(--border-subtle)] hover:border-forest-600'
                }`}
              >
                <div className="flex items-start justify-between gap-1.5">
                  <span className="text-sm font-semibold text-[var(--ink-primary)] leading-snug">
                    {c.name}
                  </span>
                  <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-forest-100 text-forest-800 dark:bg-forest-800 dark:text-gold-300 shrink-0">
                    {st}
                  </span>
                </div>
                {c.address && (
                  <p className="text-[11px] text-[var(--ink-secondary)] mt-1 truncate" title={c.address}>
                    {c.address}
                  </p>
                )}
                <div className="flex items-center justify-between gap-1 mt-1.5">
                  <span className="text-[11px] font-mono font-medium text-forest-700 dark:text-gold-300">
                    {rt} mi RT · ~{c.est_drive_minutes}m 1-way
                  </span>
                  <a
                    href={getDirectionsUrl(c)}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-0.5 text-[11px] font-medium text-forest-700 dark:text-gold-400 hover:underline"
                    title={`Google Maps directions from Birdsboro 19508 to ${c.name}`}
                  >
                    Maps
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <p className="text-[10px] text-[var(--ink-secondary)] mt-1 truncate" title={c.route_note}>
                  {c.route_note}
                </p>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
