import { useEffect, useMemo, useState } from 'react'
import {
  Check,
  Clock,
  Coffee,
  Copy,
  Edit3,
  MapPin,
  Pause,
  Play,
  Plus,
  Search,
  Square,
  Trash2,
} from 'lucide-react'
import type { Clinic, ClinicPlaybook, Shift, TimeEntry } from '../types'
import {
  ClinicSitePlaybookAndGearCard,
  GpsClinicRadarBanner,
  PaycheckAndCsvExportCard,
} from './FieldPowerPackWidgets'
import { HeadingHomeEtaBanner } from './FamilyPortabilityWidgets'
import { FourteenDayHoursChart } from './VisualCraftCharts'
import {
  decimalHours,
  formatDisplayDate,
  formatHhMmSs,
  formatHoursMinutes,
  formatTime12h,
  isTimeEntryActive,
  isTimeEntryOnBreak,
  mondayOfWeekIso,
  netWorkedSeconds,
  parseDateAndHhMmToEpochMs,
  parseLocalDate,
  splitRegularAndOvertimeHours,
  toIsoDate,
  todayIso,
  totalBreakMinutes,
} from '../utils/date'

interface TimeClockModuleProps {
  clinics: Clinic[]
  shifts: Shift[]
  timeEntries: TimeEntry[]
  clinicPlaybooks?: ClinicPlaybook[]
  settings?: Record<string, string>
  activeVehicleName?: string
  onCreateTimeEntry: (payload: Omit<TimeEntry, 'id'> & { id?: string }) => Promise<TimeEntry>
  onUpdateTimeEntry: (id: string, payload: Partial<TimeEntry>) => Promise<TimeEntry>
  onDeleteTimeEntry: (id: string) => Promise<void>
  onSavePlaybook?: (
    clinicId: string,
    payload: Omit<ClinicPlaybook, 'clinic_id' | 'updated_at_ms'>
  ) => Promise<void>
  onSaveSettings?: (patch: Record<string, string>) => Promise<void>
  onAutoApplyShiftMileageOnClockOut?: (params: {
    date: string
    clinic_id: string
    start_time: string
    end_time: string
  }) => Promise<void>
}

export function TimeClockModule({
  clinics,
  shifts,
  timeEntries,
  clinicPlaybooks = [],
  settings = {},
  activeVehicleName = 'My 2023 Kia Soul',
  onCreateTimeEntry,
  onUpdateTimeEntry,
  onDeleteTimeEntry,
  onSavePlaybook,
  onSaveSettings,
  onAutoApplyShiftMileageOnClockOut,
}: TimeClockModuleProps) {
  const today = todayIso()
  const clinicById = useMemo(
    () => Object.fromEntries(clinics.map((c) => [c.id, c])),
    [clinics]
  )

  const clinicLabel = (clinicId: string) =>
    clinicId === 'admin' ? 'Admin / Training / Other' : clinicById[clinicId]?.name || clinicId

  const activeEntry = useMemo(
    () => timeEntries.find((e) => isTimeEntryActive(e)) || null,
    [timeEntries]
  )

  const [nowMs, setNowMs] = useState(() => Date.now())
  useEffect(() => {
    if (!activeEntry) return
    setNowMs(Date.now())
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [activeEntry])

  const todayScheduledShift = useMemo(
    () => shifts.find((s) => s.date === today) || null,
    [shifts, today]
  )

  const smartDefaultClinicId = useMemo(
    () => todayScheduledShift?.clinic_id || timeEntries[0]?.clinic_id || 'exeter',
    [todayScheduledShift, timeEntries]
  )

  const [selectedClinicId, setSelectedClinicId] = useState(smartDefaultClinicId)
  useEffect(() => {
    if (!activeEntry) {
      setSelectedClinicId(smartDefaultClinicId)
    }
  }, [smartDefaultClinicId, activeEntry])

  const [clinicSearch, setClinicSearch] = useState('')
  const [punchNotes, setPunchNotes] = useState('')
  useEffect(() => {
    setPunchNotes(activeEntry?.notes || '')
  }, [activeEntry?.id, activeEntry?.notes])

  const [autoApplyMileage, setAutoApplyMileage] = useState(true)
  const [scope, setScope] = useState<'week' | 'pay14' | 'month' | 'all'>('week')
  const [copiedReport, setCopiedReport] = useState(false)

  // Manual / Edit Punch Form state
  const [showManualForm, setShowManualForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formDate, setFormDate] = useState(today)
  const [formClinicId, setFormClinicId] = useState(selectedClinicId)
  const [formInTime, setFormInTime] = useState('08:00')
  const [formOutTime, setFormOutTime] = useState('16:30')
  const [formBreakMin, setFormBreakMin] = useState(30)
  const [formNotes, setFormNotes] = useState('')

  const filteredClinics = useMemo(() => {
    const q = clinicSearch.trim().toLowerCase()
    if (!q) return clinics
    return clinics.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.address || '').toLowerCase().includes(q) ||
        (c.route_note || '').toLowerCase().includes(q)
    )
  }, [clinics, clinicSearch])

  const mondayIso = useMemo(() => mondayOfWeekIso(today), [today])
  const sundayIso = useMemo(() => {
    const d = parseLocalDate(mondayIso)
    d.setDate(d.getDate() + 6)
    return toIsoDate(d)
  }, [mondayIso])

  const pay14StartIso = useMemo(() => {
    const d = parseLocalDate(today)
    d.setDate(d.getDate() - 13)
    return toIsoDate(d)
  }, [today])

  const currentMonthPrefix = today.slice(0, 7)

  const thisWeekEntries = useMemo(
    () => timeEntries.filter((e) => e.date >= mondayIso && e.date <= sundayIso),
    [timeEntries, mondayIso, sundayIso]
  )
  const thisWeekSeconds = useMemo(
    () => thisWeekEntries.reduce((sum, e) => sum + netWorkedSeconds(e, nowMs), 0),
    [thisWeekEntries, nowMs]
  )
  const thisWeekHours = decimalHours(thisWeekSeconds)
  const thisWeekSplit = splitRegularAndOvertimeHours(thisWeekHours, 40)

  const scopedEntries = useMemo(() => {
    if (scope === 'week') return thisWeekEntries
    if (scope === 'pay14') return timeEntries.filter((e) => e.date >= pay14StartIso && e.date <= today)
    if (scope === 'month') return timeEntries.filter((e) => e.date.startsWith(currentMonthPrefix))
    return timeEntries
  }, [scope, thisWeekEntries, timeEntries, pay14StartIso, today, currentMonthPrefix])

  const scopedSeconds = useMemo(
    () => scopedEntries.reduce((sum, e) => sum + netWorkedSeconds(e, nowMs), 0),
    [scopedEntries, nowMs]
  )
  const scopedTotalHours = decimalHours(scopedSeconds)

  // Accurate weekly Regular (<=40h/wk) vs Overtime (>40h/wk) across multi-week views
  const { scopedRegularHours, scopedOvertimeHours } = useMemo(() => {
    const byWeek = new Map<string, TimeEntry[]>()
    for (const e of scopedEntries) {
      const wk = mondayOfWeekIso(e.date || today)
      const arr = byWeek.get(wk) || []
      arr.push(e)
      byWeek.set(wk, arr)
    }
    let reg = 0
    let ot = 0
    for (const list of byWeek.values()) {
      const sec = list.reduce((s, item) => s + netWorkedSeconds(item, nowMs), 0)
      const hrs = decimalHours(sec)
      const split = splitRegularAndOvertimeHours(hrs, 40)
      reg += split.regular
      ot += split.overtime
    }
    return {
      scopedRegularHours: Math.round(reg * 100) / 100,
      scopedOvertimeHours: Math.round(ot * 100) / 100,
    }
  }, [scopedEntries, nowMs, today])

  const hoursByClinic = useMemo(() => {
    const map = new Map<string, number>()
    for (const e of scopedEntries) {
      map.set(e.clinic_id, (map.get(e.clinic_id) || 0) + netWorkedSeconds(e, nowMs))
    }
    return Array.from(map.entries())
      .map(([cid, sec]) => ({ clinicId: cid, hours: decimalHours(sec) }))
      .filter((x) => x.hours > 0)
      .sort((a, b) => b.hours - a.hours)
  }, [scopedEntries, nowMs])

  const nowHhMm = () => {
    const d = new Date()
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  }

  const handleClockIn = async () => {
    if (activeEntry) return
    const ts = Date.now()
    await onCreateTimeEntry({
      date: todayIso(),
      clinic_id: selectedClinicId || 'exeter',
      clock_in_time: nowHhMm(),
      clock_out_time: '',
      clock_in_epoch_ms: ts,
      clock_out_epoch_ms: 0,
      break_minutes: 0,
      break_start_epoch_ms: 0,
      notes: punchNotes.trim(),
    })
    setPunchNotes('')
  }

  const handleToggleBreak = async () => {
    if (!activeEntry) return
    const ts = Date.now()
    if (isTimeEntryOnBreak(activeEntry)) {
      const addedMin = Math.max(1, Math.round((ts - activeEntry.break_start_epoch_ms) / 60_000))
      await onUpdateTimeEntry(activeEntry.id, {
        break_minutes: (activeEntry.break_minutes || 0) + addedMin,
        break_start_epoch_ms: 0,
      })
    } else {
      await onUpdateTimeEntry(activeEntry.id, {
        break_start_epoch_ms: ts,
      })
    }
  }

  const handleQuickBreakDelta = async (deltaMinutes: number) => {
    if (!activeEntry) return
    const next = Math.max(0, (activeEntry.break_minutes || 0) + deltaMinutes)
    await onUpdateTimeEntry(activeEntry.id, { break_minutes: next })
  }

  const handleClockOut = async () => {
    if (!activeEntry) return
    const ts = Date.now()
    const outTime = nowHhMm()
    const extraBreak =
      isTimeEntryOnBreak(activeEntry) && ts > activeEntry.break_start_epoch_ms
        ? Math.max(1, Math.round((ts - activeEntry.break_start_epoch_ms) / 60_000))
        : 0

    await onUpdateTimeEntry(activeEntry.id, {
      clock_out_time: outTime,
      clock_out_epoch_ms: ts,
      break_minutes: (activeEntry.break_minutes || 0) + extraBreak,
      break_start_epoch_ms: 0,
      notes: punchNotes.trim(),
    })

    if (autoApplyMileage && activeEntry.clinic_id !== 'admin' && onAutoApplyShiftMileageOnClockOut) {
      await onAutoApplyShiftMileageOnClockOut({
        date: activeEntry.date,
        clinic_id: activeEntry.clinic_id,
        start_time: activeEntry.clock_in_time,
        end_time: outTime,
      })
    }
  }

  const openNewManualModal = () => {
    setEditingId(null)
    setFormDate(today)
    setFormClinicId(selectedClinicId)
    setFormInTime('08:00')
    setFormOutTime('16:30')
    setFormBreakMin(30)
    setFormNotes('')
    setShowManualForm(true)
  }

  const openEditModal = (entry: TimeEntry) => {
    setEditingId(entry.id)
    setFormDate(entry.date)
    setFormClinicId(entry.clinic_id)
    setFormInTime(entry.clock_in_time || '08:00')
    setFormOutTime(entry.clock_out_time || '16:30')
    setFormBreakMin(entry.break_minutes || 0)
    setFormNotes(entry.notes || '')
    setShowManualForm(true)
  }

  const handleSaveManualForm = async (e: React.FormEvent) => {
    e.preventDefault()
    const inMs = parseDateAndHhMmToEpochMs(formDate, formInTime)
    let outMs = formOutTime ? parseDateAndHhMmToEpochMs(formDate, formOutTime) : 0
    if (outMs > 0 && outMs < inMs) {
      outMs += 24 * 3600_000
    }
    const payload = {
      date: formDate,
      clinic_id: formClinicId,
      clock_in_time: formInTime,
      clock_out_time: formOutTime,
      clock_in_epoch_ms: inMs,
      clock_out_epoch_ms: outMs,
      break_minutes: Math.max(0, Number(formBreakMin) || 0),
      break_start_epoch_ms: 0,
      notes: formNotes.trim(),
    }
    if (editingId) {
      await onUpdateTimeEntry(editingId, payload)
    } else {
      await onCreateTimeEntry(payload)
    }
    setShowManualForm(false)
    setEditingId(null)
  }

  const handleCopyTimesheet = async () => {
    const scopeTitle =
      scope === 'week'
        ? `Week of ${mondayIso} to ${sundayIso}`
        : scope === 'pay14'
          ? `14-Day Pay Period (${pay14StartIso} to ${today})`
          : scope === 'month'
            ? `Month ${currentMonthPrefix}`
            : 'All Logged Shifts'

    const lines = [
      `Geist Command Center — CCMA Timesheet (${scopeTitle})`,
      '------------------------------------------------------------',
      ...[...scopedEntries]
        .sort((a, b) => `${a.date}${a.clock_in_time}`.localeCompare(`${b.date}${b.clock_in_time}`))
        .map((e) => {
          const sec = netWorkedSeconds(e, nowMs)
          const hrs = decimalHours(sec).toFixed(2)
          const brk = totalBreakMinutes(e, nowMs)
          const outStr = isTimeEntryActive(e) ? 'ACTIVE' : formatTime12h(e.clock_out_time)
          return `${e.date} | ${clinicLabel(e.clinic_id)} | ${formatTime12h(e.clock_in_time)} - ${outStr} | Break: ${brk}m | Net: ${hrs} hrs`
        }),
      '------------------------------------------------------------',
      `TOTAL (${scopedEntries.length} shifts): ${scopedTotalHours.toFixed(2)} Net hrs | Regular: ${scopedRegularHours.toFixed(2)} hrs | Overtime (>40h/wk): ${scopedOvertimeHours.toFixed(2)} hrs`,
    ]
    await navigator.clipboard.writeText(lines.join('\n'))
    setCopiedReport(true)
    window.setTimeout(() => setCopiedReport(false), 3000)
  }

  const liveNetSeconds = activeEntry ? netWorkedSeconds(activeEntry, nowMs) : 0
  const liveDecimalHours = decimalHours(liveNetSeconds)
  const liveBreakMinutes = activeEntry ? totalBreakMinutes(activeEntry, nowMs) : 0
  const weekProgressPct = Math.min(100, Math.round((thisWeekHours / 40) * 100))

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-gold-600 dark:text-gold-400">
            Travel CCMA · Time &amp; Payroll
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--ink-primary)] mt-1">
            Time Clock
          </h1>
        </div>
        <button
          id="open-manual-punch-btn"
          type="button"
          onClick={openNewManualModal}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-forest-800 hover:bg-forest-700 text-white text-xs font-bold self-start sm:self-auto transition-colors"
        >
          <Plus className="w-4 h-4 text-gold-300" />
          Manual Punch
        </button>
      </div>

      {/* 14-Day Pay-Period Sparkline & 40h Radial Target Ring */}
      <FourteenDayHoursChart
        entries={timeEntries}
        thisWeekHours={thisWeekHours}
        nowMs={nowMs}
      />

      {/* Top Row: Live Time Clock Hero + Weekly / Pay-Period Hours Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Live Time Clock Photographic Hero Card */}
        <section className="lg:col-span-6 relative overflow-hidden rounded-3xl bg-[#081610] text-white p-6 sm:p-8 shadow-lg border border-white/15">
          <img
            src="./media/photo_clinic_pavilion.jpg"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover object-center select-none pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-[#07130E]/35 via-[#0A1B14]/70 to-[#07140E]/93"
          />
          <div className="relative z-10 space-y-5">
          {!activeEntry ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full backdrop-blur-md bg-black/45 border border-white/20 text-xs font-bold">
                  Off the Clock
                </span>
                {todayScheduledShift && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-gold-500 text-forest-950 text-xs font-bold">
                    <MapPin className="w-3.5 h-3.5" />
                    Today: {clinicLabel(todayScheduledShift.clinic_id)}
                  </span>
                )}
              </div>

              <div>
                <h2 className="text-2xl font-bold">Ready to Start Shift</h2>
                <p className="text-sm font-mono text-gold-300 mt-1">
                  This week: {thisWeekHours.toFixed(2)} / 40.00 hrs ({formatHoursMinutes(thisWeekSeconds)})
                </p>
              </div>

              <div className="space-y-2">
                <label htmlFor="clock-clinic-select" className="block text-xs font-semibold uppercase tracking-wider text-gold-300">
                  Shift Location (51 Clinics + Admin)
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-forest-100/70 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={clinicSearch}
                    onChange={(e) => {
                      const val = e.target.value
                      setClinicSearch(val)
                      const q = val.trim().toLowerCase()
                      if (q) {
                        const match = clinics.find(
                          (c) =>
                            c.name.toLowerCase().includes(q) ||
                            (c.address || '').toLowerCase().includes(q)
                        )
                        if (match) setSelectedClinicId(match.id)
                      }
                    }}
                    placeholder="Quick filter clinic..."
                    className="w-full rounded-xl bg-white/10 border border-white/20 pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-white/60 focus:outline-none focus:ring-2 focus:ring-gold-400"
                  />
                </div>
                <select
                  id="clock-clinic-select"
                  value={selectedClinicId}
                  onChange={(e) => setSelectedClinicId(e.target.value)}
                  className="w-full rounded-xl bg-forest-950/70 border border-white/20 px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-gold-400"
                >
                  <option value="admin">Admin / Training / Other</option>
                  {(filteredClinics.length > 0 ? filteredClinics : clinics).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="clock-in-notes" className="block text-xs font-medium text-forest-100/90 mb-1">
                  Optional Shift Note
                </label>
                <input
                  id="clock-in-notes"
                  type="text"
                  value={punchNotes}
                  onChange={(e) => setPunchNotes(e.target.value)}
                  placeholder="e.g. Mohs clinic, float coverage, training..."
                  className="w-full rounded-xl bg-white/10 border border-white/20 px-3 py-2 text-sm text-white placeholder:text-white/60 focus:outline-none focus:ring-2 focus:ring-gold-400"
                />
              </div>

              <button
                id="clock-in-btn"
                type="button"
                onClick={handleClockIn}
                className="w-full py-3.5 px-5 rounded-2xl bg-gold-500 hover:bg-gold-400 text-forest-950 font-bold text-base inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
              >
                <Play className="w-5 h-5 fill-current" />
                Clock In · {clinicLabel(selectedClinicId)}
              </button>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                    isTimeEntryOnBreak(activeEntry)
                      ? 'bg-gold-500 text-forest-950'
                      : 'bg-emerald-400 text-forest-950'
                  }`}
                >
                  {isTimeEntryOnBreak(activeEntry) ? '⏸ On Lunch / Break' : '● Clocked In'}
                </span>
                <span className="text-xs font-mono text-gold-300">
                  In at {formatTime12h(activeEntry.clock_in_time)} · {formatDisplayDate(activeEntry.date)}
                </span>
              </div>

              <div>
                <div
                  id="live-clock-timer"
                  className="text-4xl sm:text-5xl font-mono font-bold tracking-tight text-white"
                >
                  {formatHhMmSs(liveNetSeconds)}
                </div>
                <p className="text-sm text-gold-300 font-medium mt-1">
                  {liveDecimalHours.toFixed(2)} net hrs · {clinicLabel(activeEntry.clinic_id)} · Break {liveBreakMinutes}m
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  id="toggle-break-btn"
                  type="button"
                  onClick={handleToggleBreak}
                  className={`flex-1 min-w-[140px] py-2.5 px-4 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                    isTimeEntryOnBreak(activeEntry)
                      ? 'bg-gold-500 text-forest-950 hover:bg-gold-400'
                      : 'bg-white/15 text-white hover:bg-white/25'
                  }`}
                >
                  {isTimeEntryOnBreak(activeEntry) ? (
                    <>
                      <Play className="w-4 h-4 fill-current" />
                      End Break
                    </>
                  ) : (
                    <>
                      <Pause className="w-4 h-4" />
                      Start Break
                    </>
                  )}
                </button>

                <button
                  id="quick-lunch-30-btn"
                  type="button"
                  onClick={() => handleQuickBreakDelta(30)}
                  className="py-2.5 px-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Coffee className="w-3.5 h-3.5 text-gold-300" />
                  +30m Lunch
                </button>

                {(activeEntry.break_minutes || 0) >= 15 && (
                  <button
                    type="button"
                    onClick={() => handleQuickBreakDelta(-15)}
                    className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-gold-300 text-xs font-semibold"
                  >
                    -15m
                  </button>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-forest-100/90 mb-1">
                  Shift Notes
                </label>
                <input
                  type="text"
                  value={punchNotes}
                  onChange={(e) => setPunchNotes(e.target.value)}
                  placeholder="Add shift notes before clocking out..."
                  className="w-full rounded-xl bg-white/10 border border-white/20 px-3 py-2 text-sm text-white placeholder:text-white/60 focus:outline-none focus:ring-2 focus:ring-gold-400"
                />
              </div>

              {activeEntry.clinic_id !== 'admin' && (
                <label className="inline-flex items-center gap-2 text-xs text-forest-100 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoApplyMileage}
                    onChange={(e) => setAutoApplyMileage(e.target.checked)}
                    className="rounded accent-gold-500"
                  />
                  Also log &amp; apply round-trip mileage to {activeVehicleName} on Clock Out
                </label>
              )}

              <button
                id="clock-out-btn"
                type="button"
                onClick={handleClockOut}
                className="w-full py-3.5 px-5 rounded-2xl bg-red-500 hover:bg-red-600 text-white font-bold text-base inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
              >
                <Square className="w-4 h-4 fill-current" />
                Clock Out &amp; Save Shift
              </button>

              {activeEntry.clinic_id !== 'admin' && (
                <HeadingHomeEtaBanner
                  clinic={clinicById[activeEntry.clinic_id]}
                  savedPhone={settings.alyssaPhone || ''}
                  onSavePhone={
                    onSaveSettings
                      ? async (phone) => {
                          await onSaveSettings({ alyssaPhone: phone })
                        }
                      : undefined
                  }
                />
              )}
            </>
          )}
          </div>
        </section>

        {/* Hours & 40-Hour Overtime Summary Card */}
        <section className="lg:col-span-6 surface-card rounded-3xl p-6 sm:p-7 space-y-5 border-l-4 border-l-gold-500">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold">Hours &amp; Overtime Summary</h2>
              <p className="text-xs text-[var(--ink-secondary)]">
                40.00 hrs/wk regular threshold (Mon–Sun)
              </p>
            </div>
            {scopedEntries.length > 0 && (
              <button
                type="button"
                onClick={handleCopyTimesheet}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gold-500 hover:bg-gold-600 text-forest-950 text-xs font-semibold transition-colors"
              >
                {copiedReport ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedReport ? 'Copied Timesheet!' : 'Copy Timesheet'}
              </button>
            )}
          </div>

          {/* Scope Tabs */}
          <div className="inline-flex p-1 rounded-xl bg-[var(--surface-muted)] text-xs w-full sm:w-auto">
            {(
              [
                ['week', 'This Week'],
                ['pay14', '14-Day Pay'],
                ['month', 'This Month'],
                ['all', 'All'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setScope(key)}
                className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg font-medium transition-colors ${
                  scope === key
                    ? 'bg-forest-800 text-white'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-forest-800 text-white p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-gold-300 font-semibold">
                Net Hours
              </p>
              <p className="text-2xl font-mono font-bold mt-1">{scopedTotalHours.toFixed(2)}</p>
              <p className="text-[11px] text-forest-100/80 mt-0.5">
                {formatHoursMinutes(scopedSeconds)}
              </p>
            </div>

            <div className="rounded-xl surface-muted p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-[var(--ink-secondary)] font-semibold">
                Regular
              </p>
              <p className="text-2xl font-mono font-bold text-[var(--ink-primary)] mt-1">
                {scopedRegularHours.toFixed(2)}
              </p>
              <p className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
                {scopedEntries.length} shift{scopedEntries.length === 1 ? '' : 's'}
              </p>
            </div>

            <div
              className={`rounded-xl p-3.5 ${
                scopedOvertimeHours > 0
                  ? 'bg-gold-100 dark:bg-gold-500/20 border border-gold-400'
                  : 'surface-muted'
              }`}
            >
              <p className="text-[11px] uppercase tracking-wider text-[var(--ink-secondary)] font-semibold">
                Overtime
              </p>
              <p className="text-2xl font-mono font-bold text-[var(--ink-primary)] mt-1">
                {scopedOvertimeHours.toFixed(2)}
              </p>
              <p className="text-[11px] text-[var(--ink-secondary)] mt-0.5">&gt;40h/wk</p>
            </div>
          </div>

          {/* Weekly 40h Progress Bar */}
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[var(--ink-primary)]">
                This Week ({formatDisplayDate(mondayIso)} – {formatDisplayDate(sundayIso)})
              </span>
              <span className="font-mono font-semibold text-forest-700 dark:text-gold-300">
                {thisWeekSplit.overtime > 0
                  ? `${thisWeekSplit.regular.toFixed(2)}h Reg + ${thisWeekSplit.overtime.toFixed(2)}h OT`
                  : `${Math.max(0, 40 - thisWeekHours).toFixed(2)}h left to 40.00h`}
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  thisWeekSplit.overtime > 0 ? 'bg-gold-500' : 'bg-forest-700'
                }`}
                style={{ width: `${weekProgressPct}%` }}
              />
            </div>
          </div>

          {hoursByClinic.length > 0 && (
            <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap gap-1.5">
              {hoursByClinic.map((item) => (
                <span
                  key={item.clinicId}
                  className="px-2.5 py-1 rounded-full bg-forest-100 text-forest-800 dark:bg-forest-800/60 dark:text-gold-300 text-xs font-mono font-medium"
                >
                  {clinicLabel(item.clinicId)}: {item.hours.toFixed(2)}h
                </span>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* GPS Clinic Arrival / Departure Radar */}
      <GpsClinicRadarBanner
        clinics={clinics}
        activeEntry={activeEntry}
        onClockInClinic={async (cid) => {
          setSelectedClinicId(cid)
          if (activeEntry) return
          const ts = Date.now()
          await onCreateTimeEntry({
            date: todayIso(),
            clinic_id: cid,
            clock_in_time: nowHhMm(),
            clock_out_time: '',
            clock_in_epoch_ms: ts,
            clock_out_epoch_ms: 0,
            break_minutes: 0,
            break_start_epoch_ms: 0,
            notes: punchNotes.trim(),
          })
          setPunchNotes('')
        }}
        onClockOutActive={() => void handleClockOut()}
      />

      {/* Manual / Edit Punch Form */}
      {showManualForm && (
        <section className="surface-card rounded-2xl p-4 sm:p-5 border-2 border-forest-700 dark:border-gold-400">
          <form onSubmit={handleSaveManualForm} className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">
                {editingId ? 'Edit Time Clock Entry' : 'Add Manual Time Clock Entry'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowManualForm(false)
                  setEditingId(null)
                }}
                className="text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              >
                Cancel
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                  Date
                </label>
                <input
                  type="date"
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                  required
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm"
                />
              </div>

              <div className="lg:col-span-2">
                <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                  Location
                </label>
                <select
                  value={formClinicId}
                  onChange={(e) => setFormClinicId(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm"
                >
                  <option value="admin">Admin / Training / Other</option>
                  {clinics.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                  Clock In
                </label>
                <input
                  type="time"
                  value={formInTime}
                  onChange={(e) => setFormInTime(e.target.value)}
                  required
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                  Clock Out
                </label>
                <input
                  type="time"
                  value={formOutTime}
                  onChange={(e) => setFormOutTime(e.target.value)}
                  required
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div>
                <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                  Unpaid Lunch / Break (minutes)
                </label>
                <input
                  type="number"
                  min={0}
                  max={240}
                  value={formBreakMin}
                  onChange={(e) => setFormBreakMin(Number(e.target.value))}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                  Notes
                </label>
                <input
                  type="text"
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="Optional note..."
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm"
                />
              </div>

              <button
                type="submit"
                className="py-2.5 px-4 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-sm font-semibold transition-colors"
              >
                {editingId ? 'Save Changes' : 'Save Manual Entry'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Timesheet History Table with Past Shift Search & Commute Mileage Cross-Check */}
      <TimesheetHistoryWebSection
        scopedEntries={scopedEntries}
        scopedTotalHours={scopedTotalHours}
        shifts={shifts}
        nowMs={nowMs}
        clinicLabel={clinicLabel}
        onOpenEditModal={openEditModal}
        onDeleteTimeEntry={onDeleteTimeEntry}
        onSyncPunchToShift={onAutoApplyShiftMileageOnClockOut}
      />

      {/* Active / Selected Clinic Site Playbook & Night-Before Shift Pack */}
      {onSavePlaybook && (() => {
        const focusClinicId = activeEntry?.clinic_id || selectedClinicId
        const focusClinic = focusClinicId && focusClinicId !== 'admin' ? clinicById[focusClinicId] : undefined
        if (!focusClinic) return null
        return (
          <ClinicSitePlaybookAndGearCard
            clinic={focusClinic}
            playbook={clinicPlaybooks.find((p) => p.clinic_id === focusClinic.id)}
            settings={settings}
            onSavePlaybook={onSavePlaybook}
            onSaveSettings={onSaveSettings}
          />
        )
      })()}

      {/* Paycheck & Mileage Expense Audit + 1-Tap CSV Export */}
      <PaycheckAndCsvExportCard
        scopedEntries={scopedEntries}
        scopedRegularHours={scopedRegularHours}
        scopedOvertimeHours={scopedOvertimeHours}
        shifts={shifts}
        clinics={clinics}
        settings={settings}
        scopeStartIso={
          scope === 'week'
            ? mondayIso
            : scope === 'pay14'
              ? pay14StartIso
              : scope === 'month'
                ? `${currentMonthPrefix}-01`
                : undefined
        }
        scopeEndIso={scope === 'week' ? sundayIso : scope === 'pay14' ? today : undefined}
        onSaveSettings={onSaveSettings}
      />
    </div>
  )
}

function TimesheetHistoryWebSection({
  scopedEntries,
  scopedTotalHours,
  shifts,
  nowMs,
  clinicLabel,
  onOpenEditModal,
  onDeleteTimeEntry,
  onSyncPunchToShift,
}: {
  scopedEntries: TimeEntry[]
  scopedTotalHours: number
  shifts: Shift[]
  nowMs: number
  clinicLabel: (id: string) => string
  onOpenEditModal: (entry: TimeEntry) => void
  onDeleteTimeEntry: (id: string) => Promise<void>
  onSyncPunchToShift?: TimeClockModuleProps['onAutoApplyShiftMileageOnClockOut']
}) {
  const [punchSearch, setPunchSearch] = useState('')
  const filtered = useMemo(() => {
    const q = punchSearch.trim().toLowerCase()
    if (!q) return scopedEntries
    return scopedEntries.filter(
      (e) =>
        clinicLabel(e.clinic_id).toLowerCase().includes(q) ||
        e.date.toLowerCase().includes(q) ||
        (e.notes || '').toLowerCase().includes(q)
    )
  }, [scopedEntries, punchSearch, clinicLabel])

  return (
    <section className="surface-card rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-forest-700 dark:text-gold-400" />
          <h2 className="text-lg font-semibold">Check &amp; Edit Shift Hours Log ({filtered.length})</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-[var(--ink-secondary)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={punchSearch}
              onChange={(e) => setPunchSearch(e.target.value)}
              placeholder="Search past shifts (clinic, YYYY-MM, note)..."
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-forest-600"
            />
          </div>
          <span className="text-xs font-mono px-3 py-1 rounded-full bg-gold-500 text-forest-950 font-semibold">
            Net: {scopedTotalHours.toFixed(2)} hrs
          </span>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl surface-muted p-6 text-center space-y-1">
          <p className="text-sm font-semibold text-[var(--ink-primary)]">
            {punchSearch
              ? `No punches matching "${punchSearch}"`
              : 'No punches logged for this period yet'}
          </p>
          <p className="text-xs text-[var(--ink-secondary)]">
            Switch the scope tab above to All to view older shifts, or click Add Manual Punch to log past shifts.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[11px] uppercase tracking-wider text-[var(--ink-secondary)]">
                <th className="py-2.5 pr-3">Date</th>
                <th className="py-2.5 px-3">Location &amp; Mileage Check</th>
                <th className="py-2.5 px-3">Clock In – Out</th>
                <th className="py-2.5 px-3">Break</th>
                <th className="py-2.5 px-3">Net Hours</th>
                <th className="py-2.5 pl-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]/70">
              {filtered.map((entry) => {
                const active = isTimeEntryActive(entry)
                const onBreak = isTimeEntryOnBreak(entry)
                const sec = netWorkedSeconds(entry, nowMs)
                const hrs = decimalHours(sec)
                const brk = totalBreakMinutes(entry, nowMs)
                const linkedShift =
                  entry.clinic_id !== 'admin'
                    ? shifts.find((s) => s.date === entry.date && s.clinic_id === entry.clinic_id)
                    : undefined
                return (
                  <tr
                    key={entry.id}
                    onClick={() => onOpenEditModal(entry)}
                    className={`cursor-pointer transition-colors ${
                      active ? 'bg-forest-50/70 dark:bg-forest-900/30' : 'hover:bg-[var(--surface-muted)]/50'
                    }`}
                  >
                    <td className="py-3 pr-3 font-medium whitespace-nowrap">
                      {formatDisplayDate(entry.date)}
                    </td>
                    <td className="py-3 px-3" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          onClick={() => onOpenEditModal(entry)}
                          className="font-semibold text-[var(--ink-primary)]"
                        >
                          {clinicLabel(entry.clinic_id)}
                        </span>
                        {active && (
                          <span className="px-2 py-0.5 rounded-full bg-gold-500 text-forest-950 text-[10px] font-bold">
                            {onBreak ? 'On Break' : 'Active'}
                          </span>
                        )}
                        {!active && entry.clinic_id !== 'admin' && (
                          linkedShift ? (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 text-[10px] font-semibold">
                              Mileage Linked ({linkedShift.round_trip_miles} mi)
                            </span>
                          ) : (
                            onSyncPunchToShift && (
                              <button
                                type="button"
                                onClick={() =>
                                  onSyncPunchToShift({
                                    date: entry.date,
                                    clinic_id: entry.clinic_id,
                                    start_time: entry.clock_in_time || '08:00',
                                    end_time: entry.clock_out_time || '16:30',
                                  })
                                }
                                className="px-2 py-0.5 rounded-full bg-gold-500/20 hover:bg-gold-500/35 text-forest-900 dark:text-gold-200 text-[10px] font-bold"
                              >
                                + Sync Commute Mileage
                              </button>
                            )
                          )
                        )}
                      </div>
                      {entry.notes && (
                        <div className="text-xs text-[var(--ink-secondary)]">{entry.notes}</div>
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono text-xs whitespace-nowrap">
                      {formatTime12h(entry.clock_in_time)} –{' '}
                      {active ? (
                        <span className="text-forest-700 dark:text-gold-300 font-semibold">Active Now</span>
                      ) : (
                        formatTime12h(entry.clock_out_time)
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono text-xs whitespace-nowrap text-[var(--ink-secondary)]">
                      {brk}m
                    </td>
                    <td className="py-3 px-3 font-mono text-xs whitespace-nowrap">
                      <span className="px-2.5 py-0.5 rounded-full bg-gold-100 text-forest-950 dark:bg-gold-600/30 dark:text-gold-200 font-bold">
                        {hrs.toFixed(2)} hrs
                      </span>
                      <span className="ml-1.5 text-[11px] text-[var(--ink-secondary)]">
                        ({formatHoursMinutes(sec)})
                      </span>
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenEditModal(entry)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-forest-800 hover:bg-forest-700 text-white text-[11px] font-semibold"
                          title="Edit time entry"
                        >
                          <Edit3 className="w-3 h-3 text-gold-300" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTimeEntry(entry.id)}
                          className="p-1.5 rounded-lg text-[var(--ink-secondary)] hover:text-red-600 hover:bg-[var(--surface-muted)]"
                          title="Delete time entry"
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
    </section>
  )
}

