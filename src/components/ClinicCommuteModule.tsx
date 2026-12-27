import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  CalendarPlus,
  Car,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  DollarSign,
  Edit3,
  ExternalLink,
  Gauge,
  MapPin,
  Navigation,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  Wrench,
  X,
} from 'lucide-react'
import type { Clinic, ClinicPlaybook, CredentialItem, ServiceLog, Shift, TimeEntry, Vehicle } from '../types'
import {
  ClinicSitePlaybookAndGearCard,
  CollapsibleSection,
  CredentialsAndCeuVaultCard,
} from './FieldPowerPackWidgets'
import { VehicleHealthGaugesCard } from './VisualCraftCharts'
import { InteractiveClinicPinMapWebCard } from './Wave5VisualSuite'
import {
  KiaMarginVsCostWebCard,
  ReimbursementForwardAndManualWebControls,
  encodePipeIds,
  evaluateShiftReimbursement,
  parseManualReimbursements,
  parsePipeIds,
  summarizeReimbursementScope,
  toggleShiftClaimOverrideWeb,
} from './Wave7FlagshipSuite'
import {
  DEFAULT_DEDUCTION_MILES,
  DEFAULT_HOURLY_RATE_USD,
  DEFAULT_RATE_PER_MILE,
  computeLeaveByLocal,
  computeReimbursableMiles,
  computeReimbursementDollars,
  decimalHours,
  formatDisplayDate,
  formatTime12h,
  formatUsd,
  isClinicReimbursable,
  netWorkedSeconds,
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
  clinicPlaybooks?: ClinicPlaybook[]
  credentials?: CredentialItem[]
  settings?: Record<string, string>
  onSaveSettings?: (patch: Record<string, string>) => Promise<void>
  onSavePlaybook?: (
    clinicId: string,
    payload: Omit<ClinicPlaybook, 'clinic_id' | 'updated_at_ms'>
  ) => Promise<void>
  onSaveCredential?: (payload: Omit<CredentialItem, 'id'> & { id?: string }) => Promise<void>
  onDeleteCredential?: (id: string) => Promise<void>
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
  onUpdateShift?: (
    shiftId: string,
    payload: {
      date: string
      clinic_id: string
      start_time: string
      end_time: string
      buffer_minutes: number
      vehicle_id: string
      round_trip_miles?: number
      mileage_applied: boolean
      notes: string
    }
  ) => Promise<void>
  timeEntries?: TimeEntry[]
  onSyncTimeClockForShift?: (params: {
    oldDate: string
    oldClinicId: string
    date: string
    clinic_id: string
    start_time: string
    end_time: string
    break_minutes: number
    notes: string
  }) => Promise<void>
  onDeleteShift: (shiftId: string) => Promise<void>
  onUpdateVehicle: (id: string, patch: Partial<Vehicle>) => Promise<void>
  onAddServiceLog: (payload: {
    vehicle_id: string
    date: string
    service_type: string
    odometer: number
    notes: string
  }) => Promise<void>
  sectionFilter?: 'driving' | 'work_shifts' | 'work_pay'
}

export function ClinicCommuteModule({
  clinics,
  shifts,
  vehicles,
  serviceLogs,
  activeVehicleId,
  clinicPlaybooks = [],
  credentials = [],
  settings = {},
  onSaveSettings,
  onSavePlaybook,
  onSaveCredential,
  onDeleteCredential,
  syncedGeistKeys,
  onSyncShiftToGoogle,
  onSelectVehicle,
  onCreateShift,
  onApplyShiftMileage,
  onUpdateShift,
  timeEntries = [],
  onSyncTimeClockForShift,
  onDeleteShift,
  onUpdateVehicle,
  onAddServiceLog,
  sectionFilter = 'work_shifts',
}: ClinicCommuteModuleProps) {
  const showDriving = sectionFilter === 'driving'
  const showWorkShifts = sectionFilter === 'work_shifts'
  const showWorkPay = sectionFilter === 'work_pay'
  // Mileage reimbursement policy (Default: -6.9 mi round-trip deduction, $0.76/mi rate)
  const deductionMiles =
    settings.reimbDeductionMiles !== undefined && !Number.isNaN(Number(settings.reimbDeductionMiles))
      ? Number(settings.reimbDeductionMiles)
      : DEFAULT_DEDUCTION_MILES
  const ratePerMile =
    settings.reimbRatePerMile !== undefined && !Number.isNaN(Number(settings.reimbRatePerMile))
      ? Number(settings.reimbRatePerMile)
      : DEFAULT_RATE_PER_MILE

  const [reimbScope, setReimbScope] = useState<'month' | 'all'>('month')
  const [showPolicyForm, setShowPolicyForm] = useState(false)
  const [deductInput, setDeductInput] = useState(String(deductionMiles))
  const [rateInput, setRateInput] = useState(ratePerMile.toFixed(2))
  const [copiedReport, setCopiedReport] = useState(false)

  // Shift Logger form
  const [shiftDate, setShiftDate] = useState(todayIso())
  const [clinicId, setClinicId] = useState(clinics.find((c) => c.id === 'exeter')?.id || clinics[0]?.id || 'douglassville')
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
  const selectedIsReimbursable = selectedClinic ? isClinicReimbursable(selectedClinic.id) : true
  const previewRoundTrip = selectedClinic ? Number((selectedClinic.one_way_miles * 2).toFixed(1)) : 0
  const previewReimbMiles = computeReimbursableMiles(previewRoundTrip, deductionMiles, selectedClinic?.id)
  const previewReimbDollars = computeReimbursementDollars(previewRoundTrip, deductionMiles, ratePerMile, selectedClinic?.id)
  const previewLeaveBy = selectedClinic
    ? computeLeaveByLocal(startTime, selectedClinic.est_drive_minutes, bufferMin)
    : ''

  const currentMonthPrefix = todayIso().slice(0, 7)
  const scopeDatePredicate = useMemo(
    () => (reimbScope === 'month' ? (d: string) => d.startsWith(currentMonthPrefix) : () => true),
    [reimbScope, currentMonthPrefix]
  )
  const scopedShifts = useMemo(
    () => shifts.filter((s) => scopeDatePredicate(s.date)),
    [shifts, scopeDatePredicate]
  )
  const scopedReimbSummary = useMemo(
    () => summarizeReimbursementScope(shifts, settings, scopeDatePredicate),
    [shifts, settings, scopeDatePredicate]
  )
  const scopedCarMiles = scopedReimbSummary.totalActualCarMiles
  const scopedReimbMiles = scopedReimbSummary.totalReimbMiles
  const scopedReimbDollars = scopedReimbSummary.totalPayoutUsd

  const activeVehicleLogs = useMemo(
    () => serviceLogs.filter((l) => l.vehicle_id === activeVehicle?.id),
    [serviceLogs, activeVehicle?.id]
  )

  // Maintenance progress math (Car receives 100% of actual driven round-trip miles!)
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
    if (Number.isNaN(nextOdo) || nextOdo < 0) return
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

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!onSaveSettings) return
    const nextD = Number(deductInput)
    const nextR = Number(rateInput)
    await onSaveSettings({
      reimbDeductionMiles: String(Number.isNaN(nextD) ? DEFAULT_DEDUCTION_MILES : nextD),
      reimbRatePerMile: String(Number.isNaN(nextR) ? DEFAULT_RATE_PER_MILE : nextR),
    })
    setShowPolicyForm(false)
  }

  const handleCopyExpenseReport = async () => {
    const manualList = parseManualReimbursements(settings.reimbManualEntriesJson).filter((m) =>
      scopeDatePredicate(m.dateIso)
    )
    const lines = [
      `Dermatology Partners Mileage Reimbursement (${reimbScope === 'month' ? currentMonthPrefix : 'Forward & Manual Ledger'})`,
      `Origin: Birdsboro, PA 19508 | Base Deduction: -${deductionMiles} mi RT | Rate: ${formatUsd(ratePerMile)}/mi | Excluded Home Offices ($0): Pottstown, Douglassville, Exeter, Wyomissing, West Lawn`,
      '------------------------------------------------------------',
      ...[...scopedShifts]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((s) => {
          const cName = clinicById[s.clinic_id]?.name || s.clinic_id
          const dec = evaluateShiftReimbursement(s, settings, deductionMiles, ratePerMile)
          if (!dec.included) {
            return `${s.date} | ${cName} | Car: ${s.round_trip_miles} mi RT | ${dec.statusBadge} | $0.00`
          }
          return `${s.date} | ${cName} | Car: ${s.round_trip_miles} mi RT - ${deductionMiles} = ${dec.reimbursableMiles} reimb mi | ${formatUsd(dec.payoutUsd)}`
        }),
      ...manualList.map(
        (m) => `${m.dateIso} | [Manual] ${m.label} | Reimb: ${m.reimbursableMiles} mi | ${formatUsd(m.payoutUsd)}`
      ),
      '------------------------------------------------------------',
      `TOTAL (${scopedReimbSummary.countedShiftCount} claimed + ${scopedReimbSummary.manualEntryCount} manual): Car ${scopedCarMiles} mi | Reimbursable ${scopedReimbMiles} mi | Payout ${formatUsd(scopedReimbDollars)}`,
    ]
    await navigator.clipboard.writeText(lines.join('\n'))
    setCopiedReport(true)
    setTimeout(() => setCopiedReport(false), 3000)
  }

  return (
    <div className="space-y-6">
      {/* Photographic 2023 Kia Soul Fleet & Commute Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-[#07140E] text-white border border-white/15 p-6 sm:p-8 shadow-lg">
        <img
          src="./media/photo_kia_soul.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-center select-none pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#07140E]/92 via-[#0A1D15]/70 to-[#07140E]/42"
        />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center px-3 py-1 rounded-full backdrop-blur-md bg-black/45 border border-white/20 text-[11px] font-bold uppercase tracking-wider text-gold-300">
              {showDriving
                ? 'Dual-Kia Garage · Birdsboro 19508'
                : showWorkPay
                  ? '$21.96/hr · $0.76/mi (-6.9 mi RT)'
                  : `${clinics.length} Offices · PA / DE / MD · Birdsboro 19508`}
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold mt-2">
              {showDriving
                ? 'Driving & Kia Soul Garage'
                : showWorkPay
                  ? 'Pay, Mileage & Tax Ledger'
                  : 'Shifts & 51 Clinics'}
            </h1>
          </div>

          {/* Vehicle Switcher Pill */}
          {(showDriving || showWorkShifts) && (
            <div
              id="vehicle-toggle-group"
              className="inline-flex p-1 rounded-full backdrop-blur-md bg-black/48 border border-white/20 self-start sm:self-auto"
            >
              {vehicles.map((v) => (
                <button
                  key={v.id}
                  id={`vehicle-toggle-${v.id}`}
                  type="button"
                  onClick={() => onSelectVehicle(v.id)}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
                    v.id === activeVehicle?.id
                      ? 'bg-gold-500 text-forest-950 shadow'
                      : 'text-white/85 hover:text-white'
                  }`}
                >
                  <Car className="w-3.5 h-3.5" />
                  {v.name}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Wave 5.1: Interactive 51-Clinic PA–DE–MD Highway Pin Map */}
      {showWorkShifts && (
        <InteractiveClinicPinMapWebCard
          clinics={clinics}
          selectedClinic={selectedClinic}
          startTime24={startTime}
          bufferMin={bufferMin}
          deductionMiles={deductionMiles}
          ratePerMile={ratePerMile}
          onSelectClinic={(cid) => setClinicId(cid)}
        />
      )}

      {/* Mileage Reimbursement & Expense Report Summary Card */}
      {showWorkPay && (
      <section
        id="mileage-reimbursement-tracker"
        className="surface-card rounded-3xl p-4 sm:p-5 space-y-4 border-l-4 border-l-gold-500"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-gold-600 dark:text-gold-400" />
            <h2 className="text-lg font-extrabold">
              Mileage &amp; Payout
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-1 rounded-xl bg-[var(--surface-muted)] text-xs">
              <button
                type="button"
                onClick={() => setReimbScope('month')}
                className={`px-3 py-1 rounded-lg font-medium transition-colors ${
                  reimbScope === 'month'
                    ? 'bg-forest-800 text-white'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                This Month ({currentMonthPrefix})
              </button>
              <button
                type="button"
                onClick={() => setReimbScope('all')}
                className={`px-3 py-1 rounded-lg font-medium transition-colors ${
                  reimbScope === 'all'
                    ? 'bg-forest-800 text-white'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                All Shifts ({shifts.length})
              </button>
            </div>

            {onSaveSettings && (
              <button
                type="button"
                onClick={() => {
                  setDeductInput(String(deductionMiles))
                  setRateInput(ratePerMile.toFixed(2))
                  setShowPolicyForm((v) => !v)
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-medium hover:bg-[var(--surface-muted)]"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Rate ({formatUsd(ratePerMile)}/mi)
              </button>
            )}

            {scopedShifts.length > 0 && (
              <button
                type="button"
                onClick={handleCopyExpenseReport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gold-500 hover:bg-gold-600 text-forest-950 text-xs font-semibold transition-colors"
              >
                {copiedReport ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedReport ? 'Copied Expense Log!' : 'Copy Expense Report'}
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl bg-forest-800 text-white p-3.5">
            <p className="text-[11px] uppercase tracking-wider text-gold-300 font-semibold">
              Estimated Payout (@ {formatUsd(ratePerMile)}/mi)
            </p>
            <p className="text-2xl font-mono font-bold mt-1">{formatUsd(scopedReimbDollars)}</p>
            <p className="text-[11px] text-forest-100/80 mt-0.5">
              Across {scopedShifts.length} logged shift{scopedShifts.length === 1 ? '' : 's'}
            </p>
          </div>

          <div className="rounded-xl surface-muted p-3.5">
            <p className="text-[11px] uppercase tracking-wider text-[var(--ink-secondary)] font-semibold">
              Net Reimbursable Miles
            </p>
            <p className="text-2xl font-mono font-bold text-[var(--ink-primary)] mt-1">
              {scopedReimbMiles.toLocaleString()} <span className="text-xs font-normal">mi</span>
            </p>
            <p className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
              -{deductionMiles} mi RT deducted per shift
            </p>
          </div>

          <div className="rounded-xl surface-muted p-3.5">
            <p className="text-[11px] uppercase tracking-wider text-[var(--ink-secondary)] font-semibold">
              Actual Car / Kia Soul Miles
            </p>
            <p className="text-2xl font-mono font-bold text-[var(--ink-primary)] mt-1">
              {scopedCarMiles.toLocaleString()} <span className="text-xs font-normal">mi</span>
            </p>
            <p className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
              100% applied to vehicle maintenance
            </p>
          </div>
        </div>

        {showPolicyForm && (
          <form
            onSubmit={handleSavePolicy}
            className="rounded-xl surface-muted p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
          >
            <div>
              <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                Base Commute Deduction (mi RT)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={deductInput}
                onChange={(e) => setDeductInput(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                Reimbursement Rate ($ / mile)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={rateInput}
                onChange={(e) => setRateInput(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-sm font-mono"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-semibold"
            >
              Save Policy
            </button>
          </form>
        )}

        <ReimbursementForwardAndManualWebControls
          clinics={clinics}
          settings={settings}
          onSaveSettings={onSaveSettings}
          deductionMiles={deductionMiles}
          ratePerMile={ratePerMile}
          datePredicate={scopeDatePredicate}
        />
      </section>
      )}

      {showDriving && activeVehicle && (
        <KiaMarginVsCostWebCard
          vehicleName={activeVehicle.name}
          reimbSummary={scopedReimbSummary}
          scopeLabel={reimbScope === 'month' ? `This Month (${currentMonthPrefix})` : 'Forward & Manual Mileage'}
          mpg={activeVehicle.year >= 2020 ? 31 : 28}
        />
      )}

      {/* Top Row: Shift Logger (Work Shifts) OR Vehicle Maintenance Card (Driving) */}
      {(showWorkShifts || showDriving) && (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Log Rotating Shift */}
        {showWorkShifts && (
        <section className="lg:col-span-12 surface-card rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Navigation className="w-4 h-4 text-forest-700 dark:text-gold-400" />
              <h2 className="text-lg font-semibold">Log Clinic Shift</h2>
            </div>
            <span className="text-xs font-mono text-[var(--ink-secondary)]">
              Origin: 19508
            </span>
          </div>

          {/* Live Commute & Reimbursement Preview Bar */}
          {selectedClinic && (
            <div className="rounded-xl bg-forest-800 text-white p-3.5 space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-forest-100/80">Leave By</p>
                  <p id="commute-preview-leaveby" className="text-lg sm:text-xl font-mono font-semibold text-gold-300 mt-0.5">
                    {formatTime12h(previewLeaveBy)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-forest-100/80">Car Miles (RT)</p>
                  <p id="commute-preview-miles" className="text-lg sm:text-xl font-mono font-semibold mt-0.5">
                    {previewRoundTrip} mi
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-gold-300">
                    {selectedIsReimbursable ? `Reimb (-${deductionMiles})` : 'Reimb (Excluded)'}
                  </p>
                  <p id="commute-preview-reimb-miles" className="text-lg sm:text-xl font-mono font-semibold text-gold-300 mt-0.5">
                    {selectedIsReimbursable ? `${previewReimbMiles} mi` : 'No Reimb'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-gold-300">
                    {selectedIsReimbursable ? `Payout (${formatUsd(ratePerMile)})` : 'Home Office Rule'}
                  </p>
                  <p id="commute-preview-payout" className="text-lg sm:text-xl font-mono font-bold text-gold-300 mt-0.5">
                    {formatUsd(previewReimbDollars)}
                  </p>
                </div>
              </div>
              <div className="pt-2.5 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-white">
                    {selectedClinic.name} · {getClinicState(selectedClinic)} (~{selectedClinic.est_drive_minutes}m 1-way)
                    {!selectedIsReimbursable && ' · $0.00 Reimb (Full Miles to Car)'}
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
                  {(filteredClinics.length > 0 ? filteredClinics : clinics).map((c) => {
                    const rt = Number((c.one_way_miles * 2).toFixed(1))
                    const reimbOk = isClinicReimbursable(c.id)
                    const pay = reimbOk
                      ? `Reimb ${formatUsd(computeReimbursementDollars(rt, deductionMiles, ratePerMile, c.id))}`
                      : 'No Reimb ($0.00)'
                    return (
                      <option key={c.id} value={c.id}>
                        {c.name} (Car {rt} mi · {pay})
                      </option>
                    )
                  })}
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
                Add full {previewRoundTrip} mi to {activeVehicle?.name} odometer immediately
              </label>
              <button
                id="log-shift-submit-btn"
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-sm font-medium transition-colors"
              >
                <Plus className="w-4 h-4" />
                Log Clinic Shift ({selectedIsReimbursable ? formatUsd(previewReimbDollars) : '$0.00 No Reimb'})
              </button>
            </div>
          </form>

          {/* 1-Click Batch Week Shift Planner */}
          <BatchWeekPlanner
            clinics={clinics}
            shifts={shifts}
            defaultStart={startTime}
            defaultEnd={endTime}
            bufferMin={bufferMin}
            vehicleId={activeVehicle?.id || activeVehicleId}
            onCreateShift={onCreateShift}
          />
        </section>
        )}

        {/* Vehicle Maintenance Card (Receives 100% of Car Miles — DRIVING SECTION) */}
        {showDriving && activeVehicle && (
          <section className="lg:col-span-12 surface-card rounded-2xl p-4 sm:p-5 space-y-4">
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

            {/* Odometer Readout + Quick +/- & Set Exact Update */}
            <div className="rounded-xl surface-muted p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-[var(--ink-secondary)]">
                    Current Odometer (Full Miles)
                  </p>
                  <p id="vehicle-odometer-display" className="text-2xl font-mono font-semibold text-[var(--ink-primary)]">
                    {activeVehicle.odometer.toLocaleString()}{' '}
                    <span className="text-xs font-normal text-[var(--ink-secondary)]">mi</span>
                  </p>
                </div>
                <form onSubmit={handleSaveOdometer} className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={0}
                    placeholder="Exact mi"
                    value={odoDraft}
                    onChange={(e) => setOdoDraft(e.target.value)}
                    className="w-28 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs font-mono"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1.5 rounded-lg bg-forest-800 hover:bg-forest-700 text-white text-xs font-medium"
                  >
                    Set
                  </button>
                </form>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {([-50, -10, -1, 1, 10, 50] as const).map((delta) => (
                  <button
                    key={delta}
                    type="button"
                    onClick={() =>
                      onUpdateVehicle(activeVehicle.id, {
                        odometer: Math.max(0, activeVehicle.odometer + delta),
                      })
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold transition-colors ${
                      delta < 0
                        ? 'bg-red-500/12 text-red-700 dark:text-red-300 hover:bg-red-500/20'
                        : 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-500/25'
                    }`}
                  >
                    {delta > 0 ? `+${delta} mi` : `${delta} mi`}
                  </button>
                ))}
              </div>
            </div>

            <VehicleHealthGaugesCard
              vehicle={activeVehicle}
              shifts={shifts}
              clinics={clinics}
              deductionMiles={deductionMiles}
            />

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
              <InlineGreaseOilDueEditor
                vehicle={activeVehicle}
                onUpdateVehicle={onUpdateVehicle}
              />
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
              <InlineTireRotationDueEditor
                vehicle={activeVehicle}
                onUpdateVehicle={onUpdateVehicle}
              />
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
      )}

      {/* Check & Edit Previous / Upcoming Shifts Inspector + Full Shift Editor Modal */}
      {showWorkShifts && (
      <PreviousShiftsInspectorWebSection
        shifts={shifts}
        clinics={clinics}
        vehicles={vehicles}
        timeEntries={timeEntries}
        settings={settings}
        deductionMiles={deductionMiles}
        ratePerMile={ratePerMile}
        syncedGeistKeys={syncedGeistKeys}
        onSaveSettings={onSaveSettings}
        onSyncShiftToGoogle={onSyncShiftToGoogle}
        onApplyShiftMileage={onApplyShiftMileage}
        onUpdateShift={onUpdateShift}
        onSyncTimeClockForShift={onSyncTimeClockForShift}
        onDeleteShift={onDeleteShift}
      />
      )}

      {/* Complete Dermatology Partners Clinic Directory (Collapsible for Calm Layout) */}
      {showWorkShifts && (
      <CollapsibleSection
        title={`All ${clinics.length} Dermatology Partners Locations`}
        subtitle={`PA (${stateCounts.PA}) · DE (${stateCounts.DE}) · MD (${stateCounts.MD}) — click any office to load into shift logger`}
        badge={`${filteredClinics.length} offices`}
        icon={<MapPin className="w-4 h-4 text-gold-600 dark:text-gold-400" />}
        defaultOpen={false}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {filteredClinics.map((c) => {
            const st = getClinicState(c)
            const rt = Number((c.one_way_miles * 2).toFixed(1))
            const reimbOk = isClinicReimbursable(c.id)
            const rMi = computeReimbursableMiles(rt, deductionMiles, c.id)
            const rUsd = formatUsd(computeReimbursementDollars(rt, deductionMiles, ratePerMile, c.id))
            return (
              <div
                key={c.id}
                onClick={() => setClinicId(c.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') setClinicId(c.id)
                }}
                className={`cursor-pointer text-left rounded-2xl p-3.5 border transition-all ${
                  c.id === selectedClinic?.id
                    ? 'bg-forest-50 border-forest-700 dark:bg-forest-900/50 dark:border-gold-400'
                    : 'bg-[var(--surface-card)] border-[var(--border-subtle)] hover:border-forest-600'
                }`}
              >
                <div className="flex items-start justify-between gap-1.5">
                  <span className="text-sm font-semibold text-[var(--ink-primary)] leading-snug">
                    {c.name}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                      reimbOk
                        ? 'bg-gold-500 text-forest-950'
                        : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
                    }`}>
                      {reimbOk ? rUsd : 'No Reimb'}
                    </span>
                    <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-forest-100 text-forest-800 dark:bg-forest-800 dark:text-gold-300">
                      {st}
                    </span>
                  </div>
                </div>
                {c.address && (
                  <p className="text-[11px] text-[var(--ink-secondary)] mt-1 truncate" title={c.address}>
                    {c.address}
                  </p>
                )}
                <div className="flex items-center justify-between gap-1 mt-2">
                  <span className="text-[11px] font-mono font-medium text-forest-700 dark:text-gold-300">
                    {reimbOk ? `Car ${rt} mi · Reimb ${rMi} mi` : `Car ${rt} mi · $0.00 Reimb`}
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
                  ~{c.est_drive_minutes}m 1-way · {c.route_note}
                </p>
              </div>
            )
          })}
        </div>
      </CollapsibleSection>
      )}

      {/* Clinic Site Playbook & CCMA/YPT Credentials Vault (Admin / Vault Owner Only — WORK SHIFTS) */}
      {showWorkShifts && (!settings.activeFamilyProfile || settings.activeFamilyProfile === 'you') && (
        <>
          {selectedClinic && onSavePlaybook && (
            <ClinicSitePlaybookAndGearCard
              clinic={selectedClinic}
              playbook={clinicPlaybooks.find((p) => p.clinic_id === selectedClinic.id)}
              settings={settings}
              onSavePlaybook={onSavePlaybook}
              onSaveSettings={onSaveSettings}
            />
          )}

          {onSaveCredential && onDeleteCredential && (
            <CredentialsAndCeuVaultCard
              credentials={credentials}
              onSaveCredential={onSaveCredential}
              onDeleteCredential={onDeleteCredential}
            />
          )}
        </>
      )}
    </div>
  )
}

function BatchWeekPlanner({
  clinics,
  shifts,
  defaultStart,
  defaultEnd,
  bufferMin,
  vehicleId,
  onCreateShift,
}: {
  clinics: Clinic[]
  shifts: Shift[]
  defaultStart: string
  defaultEnd: string
  bufferMin: number
  vehicleId: string
  onCreateShift: ClinicCommuteModuleProps['onCreateShift']
}) {
  const [open, setOpen] = useState(false)
  const [weekOffset, setWeekOffset] = useState<0 | 1>(0)
  const [batchStart, setBatchStart] = useState(defaultStart)
  const [batchEnd, setBatchEnd] = useState(defaultEnd)
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState('')

  const weekDates = useMemo(() => {
    const now = new Date()
    const dow = now.getDay() // 0 Sun..6 Sat
    const diffToMon = dow === 0 ? -6 : 1 - dow
    const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMon + weekOffset * 7)
    const days: { iso: string; label: string }[] = []
    for (let i = 0; i < 6; i++) {
      const d = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i)
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      const label = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
      days.push({ iso, label })
    }
    return days
  }, [weekOffset])

  const [picks, setPicks] = useState<Record<string, string>>({})

  const handleBatchSave = async () => {
    const entries = weekDates
      .map((d) => ({
        iso: d.iso,
        cid: picks[d.iso] ?? (shifts.find((s) => s.date === d.iso)?.clinic_id || 'off'),
      }))
      .filter((x) => x.cid !== 'off' && !shifts.some((s) => s.date === x.iso && s.clinic_id === x.cid))

    if (entries.length === 0) {
      setStatus('Assign one or more new Mon–Sat clinics above first.')
      return
    }
    setSaving(true)
    try {
      for (const item of entries) {
        await onCreateShift({
          date: item.iso,
          clinic_id: item.cid,
          start_time: batchStart,
          end_time: batchEnd,
          buffer_minutes: bufferMin,
          vehicle_id: vehicleId,
          apply_mileage: false,
          notes: 'Batch week schedule',
        })
      }
      setStatus(`Scheduled & synced ${entries.length} shift(s) for the week!`)
      setOpen(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--surface-muted)] hover:bg-forest-800 hover:text-white text-xs font-semibold transition-colors"
        >
          <CalendarPlus className="w-3.5 h-3.5" />
          {open ? 'Hide 1-Click Batch Week Planner' : '1-Click Batch Log Whole Week (Mon–Sat)'}
        </button>
        {status && <span className="text-xs text-forest-700 dark:text-gold-300 font-medium">{status}</span>}
      </div>

      {open && (
        <div className="rounded-xl surface-muted p-3.5 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[var(--ink-primary)]">
              Assign Mon–Sat clinics once — auto-calculates all Leave-By times &amp; syncs Google Calendar
            </span>
            <div className="inline-flex p-0.5 rounded-lg bg-[var(--surface-card)] border border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => setWeekOffset(0)}
                className={`px-2.5 py-1 rounded-md font-semibold ${weekOffset === 0 ? 'bg-forest-800 text-white' : ''}`}
              >
                This Week
              </button>
              <button
                type="button"
                onClick={() => setWeekOffset(1)}
                className={`px-2.5 py-1 rounded-md font-semibold ${weekOffset === 1 ? 'bg-forest-800 text-white' : ''}`}
              >
                Next Week
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {weekDates.map((d) => {
              const existing = shifts.find((s) => s.date === d.iso)
              const val = picks[d.iso] ?? (existing?.clinic_id || 'off')
              return (
                <div key={d.iso} className="flex items-center justify-between gap-2 rounded-lg bg-[var(--surface-card)] p-2 border border-[var(--border-subtle)]">
                  <span className="font-mono font-semibold shrink-0">{d.label}</span>
                  <select
                    value={val}
                    onChange={(e) => setPicks((prev) => ({ ...prev, [d.iso]: e.target.value }))}
                    className="min-w-0 flex-1 rounded border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2 py-1 text-xs"
                  >
                    <option value="off">Off / No Shift</option>
                    {clinics.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <label className="font-medium">Hours:</label>
              <input
                type="time"
                value={batchStart}
                onChange={(e) => setBatchStart(e.target.value)}
                className="rounded border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-1"
              />
              <span>to</span>
              <input
                type="time"
                value={batchEnd}
                onChange={(e) => setBatchEnd(e.target.value)}
                className="rounded border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-1"
              />
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={handleBatchSave}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-forest-800 hover:bg-forest-700 text-white font-semibold"
            >
              <Check className="w-3.5 h-3.5" />
              {saving ? 'Scheduling Week...' : 'Save & Auto-Sync Entire Week'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function PreviousShiftsInspectorWebSection({
  shifts,
  clinics,
  vehicles,
  timeEntries,
  settings,
  deductionMiles,
  ratePerMile,
  syncedGeistKeys,
  onSaveSettings,
  onSyncShiftToGoogle,
  onApplyShiftMileage,
  onUpdateShift,
  onSyncTimeClockForShift,
  onDeleteShift,
}: {
  shifts: Shift[]
  clinics: Clinic[]
  vehicles: Vehicle[]
  timeEntries: TimeEntry[]
  settings: Record<string, string>
  deductionMiles: number
  ratePerMile: number
  syncedGeistKeys?: Set<string>
  onSaveSettings?: (patch: Record<string, string>) => Promise<void>
  onSyncShiftToGoogle?: (shift: Shift) => void
  onApplyShiftMileage: (shiftId: string) => Promise<void>
  onUpdateShift?: ClinicCommuteModuleProps['onUpdateShift']
  onSyncTimeClockForShift?: ClinicCommuteModuleProps['onSyncTimeClockForShift']
  onDeleteShift: (shiftId: string) => Promise<void>
}) {
  const today = todayIso()
  const clinicById = useMemo(() => Object.fromEntries(clinics.map((c) => [c.id, c])), [clinics])
  const hourlyRate =
    Number(settings.ccmaHourlyRateUsd || settings.hourlyPayRate || DEFAULT_HOURLY_RATE_USD) ||
    DEFAULT_HOURLY_RATE_USD

  const [tab, setTab] = useState<'past' | 'upcoming' | 'audit' | 'all'>('past')
  const [search, setSearch] = useState('')
  const [editingShift, setEditingShift] = useState<Shift | null>(null)

  // Modal form drafts
  const [editDate, setEditDate] = useState('')
  const [editClinicId, setEditClinicId] = useState('')
  const [editStart, setEditStart] = useState('08:00')
  const [editEnd, setEditEnd] = useState('16:30')
  const [editBuffer, setEditBuffer] = useState(15)
  const [editVehicleId, setEditVehicleId] = useState('kia-2023')
  const [editMiles, setEditMiles] = useState('')
  const [editMileageApplied, setEditMileageApplied] = useState(false)
  const [editClaimReimb, setEditClaimReimb] = useState(false)
  const [editSyncTimeClock, setEditSyncTimeClock] = useState(false)
  const [editBreakMin, setEditBreakMin] = useState(30)
  const [editNotes, setEditNotes] = useState('')

  const openShiftEditor = (s: Shift) => {
    const dec = evaluateShiftReimbursement(s, settings, deductionMiles, ratePerMile)
    setEditingShift(s)
    setEditDate(s.date)
    setEditClinicId(s.clinic_id)
    setEditStart(s.start_time || '08:00')
    setEditEnd(s.end_time || '16:30')
    setEditBuffer(s.buffer_minutes ?? 15)
    setEditVehicleId(s.vehicle_id || 'kia-2023')
    setEditMiles(String(s.round_trip_miles))
    setEditMileageApplied(Boolean(s.mileage_applied))
    setEditClaimReimb(dec.included)
    setEditSyncTimeClock(false)
    setEditBreakMin(30)
    setEditNotes(s.notes || '')
  }

  const auditedRows = useMemo(() => {
    const nowMs = Date.now()
    const sorted = [...shifts].sort(
      (a, b) => b.date.localeCompare(a.date) || b.start_time.localeCompare(a.start_time)
    )
    return sorted.map((s) => {
      const decision = evaluateShiftReimbursement(s, settings, deductionMiles, ratePerMile)
      const sameDay = timeEntries.filter((e) => e.date === s.date)
      const sameClinic = sameDay.filter((e) => e.clinic_id === s.clinic_id)
      const matched = sameClinic.length > 0 ? sameClinic : sameDay
      const sec = matched.reduce((acc, e) => acc + netWorkedSeconds(e, nowMs), 0)
      const clockedHours = decimalHours(sec)
      const estWageUsd = Math.round(clockedHours * hourlyRate * 100) / 100
      const isPast = s.date < today
      const isToday = s.date === today
      const missingPunch = isPast && matched.length === 0
      const missingOdo = isPast && !s.mileage_applied
      return {
        shift: s,
        decision,
        clockedHours,
        estWageUsd,
        isPast,
        isToday,
        missingPunch,
        missingOdo,
        needsAudit: missingPunch || missingOdo,
      }
    })
  }, [shifts, timeEntries, settings, deductionMiles, ratePerMile, hourlyRate, today])

  const pastCount = auditedRows.filter((r) => r.isPast || r.isToday).length
  const upcomingCount = auditedRows.filter((r) => !r.isPast && !r.isToday).length
  const auditCount = auditedRows.filter((r) => r.needsAudit).length

  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return auditedRows.filter((row) => {
      const tabOk =
        tab === 'past'
          ? row.isPast || row.isToday
          : tab === 'upcoming'
            ? !row.isPast && !row.isToday
            : tab === 'audit'
              ? row.needsAudit
              : true
      if (!tabOk) return false
      if (!q) return true
      const cName = (clinicById[row.shift.clinic_id]?.name || row.shift.clinic_id).toLowerCase()
      const vName = (vehicles.find((v) => v.id === row.shift.vehicle_id)?.name || '').toLowerCase()
      return (
        cName.includes(q) ||
        row.shift.date.toLowerCase().includes(q) ||
        (row.shift.notes || '').toLowerCase().includes(q) ||
        vName.includes(q)
      )
    })
  }, [auditedRows, tab, search, clinicById, vehicles])

  const scopedCarMi = visibleRows.reduce((acc, r) => acc + r.shift.round_trip_miles, 0)
  const scopedReimbUsd = visibleRows.reduce((acc, r) => acc + r.decision.payoutUsd, 0)
  const scopedClockHrs = visibleRows.reduce((acc, r) => acc + r.clockedHours, 0)

  const draftClinic = clinicById[editClinicId]
  const draftEligible = isClinicReimbursable(editClinicId)
  const draftParsedMiles =
    Number(editMiles) >= 0 && editMiles.trim() !== ''
      ? Number(editMiles)
      : draftClinic
        ? Number((draftClinic.one_way_miles * 2).toFixed(1))
        : 0
  const draftReimbMi = computeReimbursableMiles(draftParsedMiles, deductionMiles, editClinicId)
  const draftPayoutUsd = computeReimbursementDollars(
    draftParsedMiles,
    deductionMiles,
    ratePerMile,
    editClinicId
  )
  const hasMatchingPunch = editingShift
    ? timeEntries.some(
        (e) =>
          (e.date === editingShift.date && e.clinic_id === editingShift.clinic_id) ||
          (e.date === editDate && e.clinic_id === editClinicId)
      )
    : false

  return (
    <section className="surface-card rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-forest-700 dark:text-gold-400" />
            <h2 className="text-lg font-semibold">Check &amp; Edit Previous Shifts ({visibleRows.length})</h2>
          </div>
          <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
            Click any shift or Edit button to adjust clinic, date, times, custom miles, vehicle, odometer or Time Clock hours
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-mono px-3 py-1 rounded-full bg-forest-100 text-forest-800 dark:bg-forest-800/50 dark:text-forest-100">
            Car: {scopedCarMi.toFixed(1)} mi
          </span>
          <span className="text-xs font-mono font-semibold px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-800 dark:text-emerald-300">
            Reimb: {formatUsd(scopedReimbUsd)}
          </span>
          <span className="text-xs font-mono font-semibold px-3 py-1 rounded-full bg-gold-500 text-forest-950">
            Clocked: {scopedClockHrs.toFixed(2)}h
          </span>
        </div>
      </div>

      {/* Filter Tabs + Instant Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-[var(--surface-muted)] text-xs flex-wrap">
          {(
            [
              ['past', `Previous (${pastCount})`],
              ['upcoming', `Upcoming (${upcomingCount})`],
              ['audit', `Needs Check (${auditCount})`],
              ['all', `All (${auditedRows.length})`],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                tab === k
                  ? 'bg-forest-800 text-white'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-3.5 h-3.5 text-[var(--ink-secondary)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search past shifts (clinic, YYYY-MM, vehicle, notes)..."
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-forest-600"
          />
        </div>
      </div>

      {visibleRows.length === 0 ? (
        <div className="rounded-xl surface-muted p-6 text-center text-xs text-[var(--ink-secondary)]">
          {tab === 'audit'
            ? 'All past shifts are verified — no missing Time Clock punches or unapplied odometers!'
            : tab === 'past'
              ? 'No previous shifts logged yet (or none matching your search).'
              : 'No shifts matching this filter yet.'}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[11px] uppercase tracking-wider text-[var(--ink-secondary)]">
                <th className="py-2.5 pr-3">Date &amp; Times</th>
                <th className="py-2.5 px-3">Clinic</th>
                <th className="py-2.5 px-3">Hours Check</th>
                <th className="py-2.5 px-3">Car RT / Odo</th>
                <th className="py-2.5 px-3">Reimb Payout</th>
                <th className="py-2.5 px-3">Vehicle</th>
                <th className="py-2.5 pl-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]/70">
              {visibleRows.map((row) => {
                const s = row.shift
                const clinic = clinicById[s.clinic_id]
                const veh = vehicles.find((v) => v.id === s.vehicle_id)
                const isOnGCal = syncedGeistKeys?.has(`shift:${s.id}`) ?? false
                const decision = row.decision
                return (
                  <tr
                    key={s.id}
                    onClick={() => openShiftEditor(s)}
                    className="hover:bg-[var(--surface-muted)]/60 transition-colors cursor-pointer"
                  >
                    <td className="py-3 pr-3 font-medium whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span>{formatDisplayDate(s.date)}</span>
                        {row.isToday && (
                          <span className="px-1.5 py-0.5 rounded bg-gold-500 text-forest-950 text-[10px] font-bold">
                            TODAY
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-[var(--ink-secondary)]">
                        {formatTime12h(s.start_time)}–{formatTime12h(s.end_time)} · Leave {formatTime12h(s.leave_by)}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-[var(--ink-primary)]">
                          {clinic?.name || s.clinic_id}
                        </span>
                        {!decision.isEligibleClinic && (
                          <span className="px-2 py-0.5 rounded-full bg-[var(--surface-muted)] text-[var(--ink-secondary)] text-[10px] font-semibold">
                            No Reimb
                          </span>
                        )}
                        {isOnGCal && (
                          <span className="px-2 py-0.5 rounded-full bg-forest-800 text-white text-[10px] font-semibold">
                            On GCal
                          </span>
                        )}
                      </div>
                      {s.notes && <div className="text-xs text-[var(--ink-secondary)]">{s.notes}</div>}
                    </td>
                    <td className="py-3 px-3 font-mono text-xs whitespace-nowrap">
                      {row.clockedHours > 0 ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 font-bold">
                          {row.clockedHours.toFixed(2)}h ({formatUsd(row.estWageUsd)})
                        </span>
                      ) : row.missingPunch ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-red-500/15 text-red-700 dark:text-red-300 font-semibold">
                          No Punch · Click to Sync
                        </span>
                      ) : (
                        <span className="text-[var(--ink-secondary)]">Scheduled</span>
                      )}
                    </td>
                    <td
                      className="py-3 px-3 font-mono text-xs whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center gap-1.5">
                        <span>{s.round_trip_miles} mi</span>
                        {s.mileage_applied ? (
                          <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-forest-700 dark:text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Odo
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onApplyShiftMileage(s.id)}
                            className="px-2 py-0.5 rounded bg-gold-100 hover:bg-gold-200 text-forest-950 dark:bg-gold-700/30 dark:text-gold-200 text-[10px] font-semibold"
                          >
                            +Odo
                          </button>
                        )}
                      </div>
                    </td>
                    <td
                      className="py-3 px-3 font-mono text-xs font-bold whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {decision.isEligibleClinic && onSaveSettings ? (
                        <button
                          type="button"
                          onClick={() => onSaveSettings(toggleShiftClaimOverrideWeb(s, settings))}
                          title="Click to claim or skip reimbursement for this shift"
                          className={`px-2.5 py-0.5 rounded-full transition-colors ${
                            decision.included
                              ? 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-300'
                              : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)] hover:bg-gold-500/20'
                          }`}
                        >
                          {decision.included
                            ? `${decision.statusBadge} (${decision.reimbursableMiles} mi)`
                            : decision.statusBadge}
                        </button>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-[var(--surface-muted)] text-[var(--ink-secondary)]">
                          {decision.statusBadge}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-xs text-[var(--ink-secondary)] whitespace-nowrap">
                      {veh?.name || s.vehicle_id}
                    </td>
                    <td
                      className="py-3 pl-3 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openShiftEditor(s)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-forest-800 hover:bg-forest-700 text-white text-[11px] font-semibold"
                          title="Edit shift details, clinic, miles, vehicle, or hours"
                        >
                          <Edit3 className="w-3 h-3 text-gold-300" />
                          Edit
                        </button>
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
                        <button
                          type="button"
                          onClick={() => onDeleteShift(s.id)}
                          className="p-1.5 text-[var(--ink-secondary)] hover:text-red-600"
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
      )}

      {/* Full Shift Editor Modal */}
      {editingShift && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Shift"
        >
          <div className="w-full max-w-lg rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-5 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold">Edit Shift</h3>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Automatically reconciles Kia Soul odometer delta if miles or vehicle changed
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingShift(null)}
                className="p-1 rounded-lg hover:bg-[var(--surface-muted)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault()
                if (onUpdateShift) {
                  await onUpdateShift(editingShift.id, {
                    date: editDate,
                    clinic_id: editClinicId,
                    start_time: editStart,
                    end_time: editEnd,
                    buffer_minutes: Number(editBuffer) || 15,
                    vehicle_id: editVehicleId,
                    round_trip_miles: draftParsedMiles,
                    mileage_applied: editMileageApplied,
                    notes: editNotes.trim(),
                  })
                }
                if (draftEligible && onSaveSettings) {
                  const claims = parsePipeIds(settings.reimbManualClaimShiftIdsPipe)
                  const skips = parsePipeIds(settings.reimbManualSkipShiftIdsPipe)
                  if (editClaimReimb) {
                    skips.delete(editingShift.id)
                    claims.add(editingShift.id)
                  } else {
                    claims.delete(editingShift.id)
                    skips.add(editingShift.id)
                  }
                  await onSaveSettings({
                    reimbManualClaimShiftIdsPipe: encodePipeIds(claims),
                    reimbManualSkipShiftIdsPipe: encodePipeIds(skips),
                  })
                }
                if (editSyncTimeClock && onSyncTimeClockForShift) {
                  await onSyncTimeClockForShift({
                    oldDate: editingShift.date,
                    oldClinicId: editingShift.clinic_id,
                    date: editDate,
                    clinic_id: editClinicId,
                    start_time: editStart,
                    end_time: editEnd,
                    break_minutes: Number(editBreakMin) || 0,
                    notes: editNotes.trim(),
                  })
                }
                setEditingShift(null)
              }}
              className="space-y-3.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                    Shift Date
                  </label>
                  <input
                    type="date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    required
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                    Clinic Location (51 PA / DE / MD)
                  </label>
                  <select
                    value={editClinicId}
                    onChange={(e) => {
                      const nextId = e.target.value
                      setEditClinicId(nextId)
                      const nextClinic = clinicById[nextId]
                      if (nextClinic) {
                        setEditMiles(String(Number((nextClinic.one_way_miles * 2).toFixed(1))))
                      }
                      setEditClaimReimb(isClinicReimbursable(nextId))
                    }}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
                  >
                    {clinics.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({Number((c.one_way_miles * 2).toFixed(1))} mi RT)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                    Start Time
                  </label>
                  <input
                    type="time"
                    value={editStart}
                    onChange={(e) => setEditStart(e.target.value)}
                    required
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2.5 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                    End Time
                  </label>
                  <input
                    type="time"
                    value={editEnd}
                    onChange={(e) => setEditEnd(e.target.value)}
                    required
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2.5 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                    Round-Trip Mi
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    value={editMiles}
                    onChange={(e) => setEditMiles(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2.5 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                    Buffer (min)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={90}
                    value={editBuffer}
                    onChange={(e) => setEditBuffer(Number(e.target.value))}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2.5 py-2 text-xs font-mono"
                  />
                </div>
              </div>

              {vehicles.length > 1 && (
                <div>
                  <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                    Vehicle Driven
                  </label>
                  <div className="inline-flex p-1 rounded-xl bg-[var(--surface-muted)] text-xs">
                    {vehicles.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setEditVehicleId(v.id)}
                        className={`px-3 py-1.5 rounded-lg font-semibold ${
                          editVehicleId === v.id
                            ? 'bg-forest-800 text-white'
                            : 'text-[var(--ink-secondary)]'
                        }`}
                      >
                        {v.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-xl surface-muted p-3.5 space-y-2.5 text-xs">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editMileageApplied}
                    onChange={(e) => setEditMileageApplied(e.target.checked)}
                    className="mt-0.5 rounded accent-forest-700"
                  />
                  <span>
                    <strong className="block text-[var(--ink-primary)]">
                      Applied to {vehicles.find((v) => v.id === editVehicleId)?.name || 'Kia Soul'} Odometer
                    </strong>
                    <span className="text-[11px] text-[var(--ink-secondary)]">
                      Reconciles exact odometer delta automatically if miles or vehicle changed
                    </span>
                  </span>
                </label>

                {draftEligible && (
                  <label className="flex items-start gap-2.5 cursor-pointer pt-2 border-t border-[var(--border-subtle)]">
                    <input
                      type="checkbox"
                      checked={editClaimReimb}
                      onChange={(e) => setEditClaimReimb(e.target.checked)}
                      className="mt-0.5 rounded accent-forest-700"
                    />
                    <span>
                      <strong className="block text-[var(--ink-primary)]">
                        Claim Mileage Reimbursement ({formatUsd(draftPayoutUsd)})
                      </strong>
                      <span className="text-[11px] text-emerald-700 dark:text-emerald-400">
                        {draftReimbMi} reimb mi (-{deductionMiles} base) @ {formatUsd(ratePerMile)}/mi
                      </span>
                    </span>
                  </label>
                )}

                <label className="flex items-start gap-2.5 cursor-pointer pt-2 border-t border-[var(--border-subtle)]">
                  <input
                    type="checkbox"
                    checked={editSyncTimeClock}
                    onChange={(e) => setEditSyncTimeClock(e.target.checked)}
                    className="mt-0.5 rounded accent-forest-700"
                  />
                  <span>
                    <strong className="block text-[var(--ink-primary)]">
                      {hasMatchingPunch
                        ? `Also update matching Time Clock punch (${editStart}–${editEnd})`
                        : `Also create Time Clock hours punch (${editStart}–${editEnd})`}
                    </strong>
                    <span className="text-[11px] text-[var(--ink-secondary)]">
                      Keeps your {formatUsd(hourlyRate)}/hr pay audit synced with this shift
                    </span>
                  </span>
                </label>

                {editSyncTimeClock && !hasMatchingPunch && (
                  <div className="pl-6 pt-1">
                    <label className="block text-[11px] text-[var(--ink-secondary)] mb-1">
                      Unpaid Lunch / Break (minutes)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={180}
                      value={editBreakMin}
                      onChange={(e) => setEditBreakMin(Number(e.target.value))}
                      className="w-28 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1 text-xs font-mono"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                  Shift / Float / Provider Notes
                </label>
                <input
                  type="text"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="e.g. Floated mid-day, Mohs coverage, detour..."
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={async () => {
                    const id = editingShift.id
                    setEditingShift(null)
                    await onDeleteShift(id)
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-500/10"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Shift
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingShift(null)}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-bold"
                  >
                    <Check className="w-3.5 h-3.5 text-gold-300" />
                    Save Shift Changes
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  )
}

function InlineGreaseOilDueEditor({
  vehicle,
  onUpdateVehicle,
}: {
  vehicle: Vehicle
  onUpdateVehicle: (id: string, patch: Partial<Vehicle>) => Promise<void>
}) {
  const nextDue = vehicle.last_oil_odometer + vehicle.oil_interval_miles
  const [editing, setEditing] = useState(false)
  const [nextDueInput, setNextDueInput] = useState(String(nextDue))
  const [intervalInput, setIntervalInput] = useState(String(vehicle.oil_interval_miles))

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ink-secondary)]">
        <span>
          Last grease &amp; oil at {vehicle.last_oil_odometer.toLocaleString()} mi · Next due at{' '}
          <strong className="text-[var(--ink-primary)]">{nextDue.toLocaleString()} mi</strong>
        </span>
        <button
          type="button"
          onClick={() => {
            setNextDueInput(String(nextDue))
            setIntervalInput(String(vehicle.oil_interval_miles))
            setEditing((v) => !v)
          }}
          className="text-forest-700 dark:text-gold-400 font-bold hover:underline"
        >
          {editing ? 'Close' : 'Edit when next grease & oil is due'}
        </button>
      </div>
      {editing && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <input
            type="number"
            value={nextDueInput}
            onChange={(e) => setNextDueInput(e.target.value)}
            placeholder="Next Due Odometer (mi)"
            className="w-36 px-2.5 py-1.5 rounded-xl surface-card border text-xs"
          />
          <input
            type="number"
            value={intervalInput}
            onChange={(e) => setIntervalInput(e.target.value)}
            placeholder="Interval (mi)"
            className="w-28 px-2.5 py-1.5 rounded-xl surface-card border text-xs"
          />
          <button
            type="button"
            onClick={async () => {
              const targetDue = Number.parseInt(nextDueInput, 10)
              const targetInt = Math.min(20000, Math.max(1000, Number.parseInt(intervalInput, 10) || vehicle.oil_interval_miles))
              if (targetDue > 0) {
                await onUpdateVehicle(vehicle.id, {
                  last_oil_odometer: Math.max(0, targetDue - targetInt),
                  oil_interval_miles: targetInt,
                })
                setEditing(false)
              }
            }}
            className="px-3 py-1.5 rounded-xl bg-forest-800 text-white text-xs font-bold"
          >
            Save Due Mileage
          </button>
        </div>
      )}
    </div>
  )
}

function InlineTireRotationDueEditor({
  vehicle,
  onUpdateVehicle,
}: {
  vehicle: Vehicle
  onUpdateVehicle: (id: string, patch: Partial<Vehicle>) => Promise<void>
}) {
  const nextDue = vehicle.last_tire_odometer + vehicle.tire_interval_miles
  const [editing, setEditing] = useState(false)
  const [nextDueInput, setNextDueInput] = useState(String(nextDue))
  const [intervalInput, setIntervalInput] = useState(String(vehicle.tire_interval_miles))

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ink-secondary)]">
        <span>
          Last rotation at {vehicle.last_tire_odometer.toLocaleString()} mi · Next due at{' '}
          <strong className="text-[var(--ink-primary)]">{nextDue.toLocaleString()} mi</strong>
        </span>
        <button
          type="button"
          onClick={() => {
            setNextDueInput(String(nextDue))
            setIntervalInput(String(vehicle.tire_interval_miles))
            setEditing((v) => !v)
          }}
          className="text-forest-700 dark:text-gold-400 font-bold hover:underline"
        >
          {editing ? 'Close' : 'Edit when next tire rotation is due'}
        </button>
      </div>
      {editing && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <input
            type="number"
            value={nextDueInput}
            onChange={(e) => setNextDueInput(e.target.value)}
            placeholder="Next Due Odometer (mi)"
            className="w-36 px-2.5 py-1.5 rounded-xl surface-card border text-xs"
          />
          <input
            type="number"
            value={intervalInput}
            onChange={(e) => setIntervalInput(e.target.value)}
            placeholder="Interval (mi)"
            className="w-28 px-2.5 py-1.5 rounded-xl surface-card border text-xs"
          />
          <button
            type="button"
            onClick={async () => {
              const targetDue = Number.parseInt(nextDueInput, 10)
              const targetInt = Math.min(
                25000,
                Math.max(1000, Number.parseInt(intervalInput, 10) || vehicle.tire_interval_miles)
              )
              if (targetDue > 0) {
                await onUpdateVehicle(vehicle.id, {
                  last_tire_odometer: Math.max(0, targetDue - targetInt),
                  tire_interval_miles: targetInt,
                })
                setEditing(false)
              }
            }}
            className="px-3 py-1.5 rounded-xl bg-forest-800 text-white text-xs font-bold"
          >
            Save Due Mileage
          </button>
        </div>
      )}
    </div>
  )
}


