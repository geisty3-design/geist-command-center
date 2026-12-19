import { useMemo, useState } from 'react'
import {
  Camera,
  Car,
  Check,
  FileText,
  Navigation,
  Printer,
  Volume2,
  X,
} from 'lucide-react'
import type {
  BootstrapData,
  Clinic,
  CredentialItem,
  ScoutProgress,
} from '../types'
import {
  DEFAULT_DEDUCTION_MILES,
  DEFAULT_RATE_PER_MILE,
  computeReimbursableMiles,
  computeReimbursementDollars,
  decimalHours,
  formatTime12h,
  formatUsd,
  isClinicReimbursable,
  mondayOfWeekIso,
  netWorkedSeconds,
  splitRegularAndOvertimeHours,
  toIsoDate,
  todayIso,
} from '../utils/date'

interface ParsedWebShift {
  date: string
  clinic: Clinic
  start_time: string
  end_time: string
  round_trip_miles: number
  isReimbursable: boolean
}

function parseScheduleTextWeb(rawText: string, clinics: Clinic[]): ParsedWebShift[] {
  if (!rawText.trim() || clinics.length === 0) return []
  const sortedClinics = [...clinics].sort((a, b) => b.name.length - a.name.length)
  const isoRe = /\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b/
  const slashRe = /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/
  const timeRe =
    /\b(\d{1,2})(?::(\d{2}))?\s*([ap]\.?(?:m\.?)?)?\s*(?:-|–|—|to)\s*(\d{1,2})(?::(\d{2}))?\s*([ap]\.?(?:m\.?)?)?(?=\b|\s|$)/i

  const nowYear = new Date().getFullYear()
  let rollingDate = todayIso()
  const results: ParsedWebShift[] = []

  const to24 = (hr: number, ampm: string, isStart: boolean, other: number) => {
    const ap = (ampm || '').toLowerCase()
    if (ap.startsWith('p')) return hr === 12 ? 12 : Math.min(23, hr + 12)
    if (ap.startsWith('a')) return hr === 12 ? 0 : hr
    if (hr >= 13) return hr
    if (isStart) return hr >= 6 && hr <= 11 ? hr : hr >= 1 && hr <= 5 ? hr + 12 : hr
    return hr >= 1 && hr <= 7 && other >= 6 ? hr + 12 : hr
  }

  for (const rawLine of rawText.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line) continue

    const mIso = line.match(isoRe)
    const mSlash = line.match(slashRe)
    if (mIso) {
      const d = new Date(Number(mIso[1]), Number(mIso[2]) - 1, Number(mIso[3]))
      if (!Number.isNaN(d.getTime())) rollingDate = toIsoDate(d)
    } else if (mSlash) {
      const mo = Number(mSlash[1])
      const da = Number(mSlash[2])
      const yRaw = mSlash[3]
      const yr = yRaw
        ? yRaw.length === 2
          ? 2000 + Number(yRaw)
          : Number(yRaw)
        : nowYear
      if (mo >= 1 && mo <= 12 && da >= 1 && da <= 31) {
        rollingDate = toIsoDate(new Date(yr, mo - 1, da))
      }
    }

    const lower = line.toLowerCase()
    const matched = sortedClinics.find((c) => {
      const clean = c.name.replace(/\s*\([A-Z]{2}\)\s*/g, '').trim().toLowerCase()
      return (clean.length >= 4 && lower.includes(clean)) || lower.includes(c.id.replace(/-/g, ' '))
    })
    if (!matched) continue

    let start = '08:00'
    let end = '16:30'
    const tm = line.match(timeRe)
    if (tm) {
      const h1 = Number(tm[1])
      const min1 = Number(tm[2] || '0')
      const h2 = Number(tm[4])
      const min2 = Number(tm[5] || '0')
      const s24 = to24(h1, tm[3] || '', true, h2)
      const e24 = to24(h2, tm[6] || '', false, s24)
      start = `${String(s24).padStart(2, '0')}:${String(min1).padStart(2, '0')}`
      end = `${String(e24).padStart(2, '0')}:${String(min2).padStart(2, '0')}`
    }

    const rt = Math.round(matched.one_way_miles * 2 * 10) / 10
    if (!results.some((r) => r.date === rollingDate && r.clinic.id === matched.id)) {
      results.push({
        date: rollingDate,
        clinic: matched,
        start_time: start,
        end_time: end,
        round_trip_miles: rt,
        isReimbursable: isClinicReimbursable(matched.id),
      })
    }
  }

  return results.sort((a, b) => a.date.localeCompare(b.date))
}

export function openPrintableTravelCcmaPacketPdf(data: BootstrapData, periodLabel = 'Annual / Full Ledger') {
  const deduct =
    data.settings.reimbDeductionMiles !== undefined
      ? Number(data.settings.reimbDeductionMiles)
      : DEFAULT_DEDUCTION_MILES
  const rate =
    data.settings.reimbRatePerMile !== undefined
      ? Number(data.settings.reimbRatePerMile)
      : DEFAULT_RATE_PER_MILE
  const clinicMap = Object.fromEntries(data.clinics.map((c) => [c.id, c]))

  let totalCar = 0
  let totalReimbMi = 0
  let totalLocalMi = 0
  let totalUsd = 0
  const sortedShifts = [...data.shifts].sort((a, b) => b.date.localeCompare(a.date))

  sortedShifts.forEach((s) => {
    totalCar += s.round_trip_miles
    if (isClinicReimbursable(s.clinic_id)) {
      totalReimbMi += computeReimbursableMiles(s.round_trip_miles, deduct, s.clinic_id)
      totalUsd += computeReimbursementDollars(s.round_trip_miles, deduct, rate, s.clinic_id)
    } else {
      totalLocalMi += s.round_trip_miles
    }
  })

  const nowMs = Date.now()
  const totalSec = (data.timeEntries || []).reduce((acc, e) => acc + netWorkedSeconds(e, nowMs), 0)
  const totalHrs = decimalHours(totalSec)
  const byWeek = new Map<string, number>()
  ;(data.timeEntries || []).forEach((e) => {
    const wk = mondayOfWeekIso(e.date)
    byWeek.set(wk, (byWeek.get(wk) || 0) + netWorkedSeconds(e, nowMs))
  })
  let regHrs = 0
  let otHrs = 0
  byWeek.forEach((sec) => {
    const split = splitRegularAndOvertimeHours(decimalHours(sec))
    regHrs += split.regular
    otHrs += split.overtime
  })

  const win = window.open('', '_blank', 'width=920,height=1050')
  if (!win) return

  const rowsHtml = sortedShifts
    .map((s) => {
      const cName = clinicMap[s.clinic_id]?.name || s.clinic_id
      const reimb = isClinicReimbursable(s.clinic_id)
      const rMi = computeReimbursableMiles(s.round_trip_miles, deduct, s.clinic_id)
      const rUsd = computeReimbursementDollars(s.round_trip_miles, deduct, rate, s.clinic_id)
      return `<tr>
        <td>${s.date}</td>
        <td><strong>${cName}</strong></td>
        <td>${s.start_time}–${s.end_time}</td>
        <td>${s.round_trip_miles.toFixed(1)} mi</td>
        <td>${reimb ? `${rMi.toFixed(1)} mi` : 'Local ($0)'}</td>
        <td><strong>${formatUsd(rUsd)}</strong></td>
      </tr>`
    })
    .join('')

  win.document.write(`<!DOCTYPE html>
<html><head><title>Geist Travel CCMA Mileage & Payroll Packet</title>
<style>
  body { font-family: Inter, system-ui, sans-serif; color: #182320; margin: 28px; font-variant-numeric: tabular-nums; }
  .banner { background: #142d21; color: #fff; padding: 20px 24px; border-radius: 14px; }
  .eyebrow { color: #f3ce7a; font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 18px 0; }
  .kpi { background: #f2f7f4; border: 1px solid #d5ddd8; border-radius: 10px; padding: 12px; }
  .kpi-gold { background: #fbf4e2; border-color: #e3b65b; }
  .kpi-val { font-size: 20px; font-weight: 800; color: #142d21; margin-top: 4px; }
  table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 12px; }
  th { background: #142d21; color: #f3ce7a; text-align: left; padding: 8px 10px; }
  td { padding: 7px 10px; border-bottom: 1px solid #e5ebe7; }
  tr:nth-child(even) td { background: #f8faf9; }
</style></head><body>
  <div class="banner">
    <div class="eyebrow">Dermatology Partners Travel CCMA · Birdsboro, PA (19508)</div>
    <h1 style="margin:6px 0 4px;font-size:22px;">Mileage Reimbursement, Tax &amp; Payroll Hours Packet</h1>
    <div style="font-size:12px;color:#e5efe9;">Scope: ${periodLabel} · Rate ${formatUsd(rate)}/mi (-${deduct} mi RT base) · Generated ${todayIso()}</div>
  </div>
  <div class="grid">
    <div class="kpi kpi-gold"><div style="font-size:11px;color:#54655e;font-weight:700;">EST. REIMB PAYOUT</div><div class="kpi-val">${formatUsd(totalUsd)}</div></div>
    <div class="kpi"><div style="font-size:11px;color:#54655e;font-weight:700;">NET REIMB MILES</div><div class="kpi-val">${totalReimbMi.toFixed(1)} mi</div></div>
    <div class="kpi"><div style="font-size:11px;color:#54655e;font-weight:700;">LOCAL 5-OFFICE ($0)</div><div class="kpi-val">${totalLocalMi.toFixed(1)} mi</div></div>
    <div class="kpi"><div style="font-size:11px;color:#54655e;font-weight:700;">WORKED HOURS</div><div class="kpi-val">${totalHrs.toFixed(2)} h</div><div style="font-size:11px;color:#54655e;">Reg ${regHrs.toFixed(1)}h · OT ${otHrs.toFixed(1)}h</div></div>
  </div>
  <p style="font-size:11px;color:#54655e;">5-Office Policy: Pottstown, Douglassville, Exeter, Wyomissing &amp; West Lawn = $0.00 Reimb (100% of ${totalCar.toFixed(1)} total car miles applied to Kia Soul maintenance).</p>
  <table>
    <thead><tr><th>Date</th><th>Clinic</th><th>Hours</th><th>Car RT</th><th>Reimb Mi</th><th>Payout</th></tr></thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <script>window.onload = () => window.print();</script>
</body></html>`)
  win.document.close()
}

export function openPrintableBlueCardPdf(
  data: BootstrapData,
  progress: ScoutProgress
) {
  const badge = data.meritBadges.find((b) => b.id === progress.badge_id)
  if (!badge) return
  const sessions = data.mbSessions.filter(
    (s) =>
      s.badge_id === badge.id &&
      s.scout_name.toLowerCase() === progress.scout_name.toLowerCase()
  )
  const win = window.open('', '_blank', 'width=860,height=1000')
  if (!win) return

  const prereqHtml = badge.prerequisites
    .map((req) => {
      const done = progress.prereqs_done.includes(req)
      return `<li style="padding:6px 10px;margin:4px 0;border-radius:6px;background:${done ? '#eaf2ee' : '#fbf4e2'};">
        <strong>${done ? '[COMPLETED]' : '[PENDING]'}</strong> ${req}
      </li>`
    })
    .join('')

  const sessHtml =
    sessions.length === 0
      ? '<p style="font-size:12px;color:#54655e;">No individual sessions logged yet.</p>'
      : `<ul>${sessions
          .map(
            (s) =>
              `<li style="font-size:12px;margin:4px 0;"><strong>${s.date}</strong> · ${formatTime12h(s.start_time)}–${formatTime12h(s.end_time)} (${s.format}) — ${s.notes || s.location_or_link}</li>`
          )
          .join('')}</ul>`

  win.document.write(`<!DOCTYPE html>
<html><head><title>Blue-Card Summary — ${badge.name} (${progress.scout_name})</title>
<style>
  body { font-family: Inter, system-ui, sans-serif; color: #182320; margin: 28px; }
  .banner { background: #142d21; color: #fff; padding: 20px 24px; border-radius: 14px; }
  .eyebrow { color: #f3ce7a; font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; }
  .sign { margin-top: 32px; background: #fbf4e2; border: 1px solid #d5ddd8; border-radius: 10px; padding: 16px; }
</style></head><body>
  <div class="banner">
    <div class="eyebrow">Scouting America · Hawk Mountain Council · Frontier District</div>
    <h1 style="margin:6px 0 4px;font-size:22px;">Merit Badge Progress &amp; Blue-Card Worksheet</h1>
    <div style="font-size:13px;color:#f3ce7a;font-weight:700;">${badge.name} · ${badge.is_eagle ? 'Eagle-Required' : 'Elective'}</div>
  </div>
  <p style="font-size:13px;margin-top:16px;"><strong>Scout:</strong> ${progress.scout_name} &nbsp;·&nbsp; <strong>Unit:</strong> ${progress.troop || 'Frontier District'} &nbsp;·&nbsp; <strong>Status:</strong> ${progress.status}</p>
  <h3 style="font-size:14px;color:#142d21;">Prerequisites &amp; Key Requirements</h3>
  <ul style="list-style:none;padding:0;font-size:12px;">${prereqHtml}</ul>
  <h3 style="font-size:14px;color:#142d21;">Counseling Sessions</h3>
  ${sessHtml}
  <div class="sign">
    <div style="font-size:12px;font-weight:800;color:#142d21;">MERIT BADGE COUNSELOR VERIFICATION</div>
    <p style="font-size:12px;margin:8px 0;">Counselor: <strong>Chad Geist</strong> · Frontier District, Hawk Mountain Council (Birdsboro, PA)</p>
    <p style="font-size:12px;margin:18px 0 4px;">Counselor Signature: _______________________________________ &nbsp;&nbsp; Date: _______________</p>
  </div>
  <script>window.onload = () => window.print();</script>
</body></html>`)
  win.document.close()
}

export function Wave2ProModal({
  data,
  onCreateShift,
  onSaveCredential,
  onClose,
}: {
  data: BootstrapData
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
  onSaveCredential?: (payload: Omit<CredentialItem, 'id'> & { id?: string }) => Promise<void>
  onClose: () => void
}) {
  const [tab, setTab] = useState<'hopin' | 'scanner' | 'pdfs'>('hopin')
  const [rawScanText, setRawScanText] = useState('')
  const [importing, setImporting] = useState(false)

  const today = todayIso()
  const todayShift = data.shifts.find((s) => s.date === today)
  const activeClinic =
    data.clinics.find((c) => c.id === (todayShift?.clinic_id || 'exeter')) || data.clinics[0]

  const parsedShifts = useMemo(
    () => parseScheduleTextWeb(rawScanText, data.clinics),
    [rawScanText, data.clinics]
  )

  const deduct =
    data.settings.reimbDeductionMiles !== undefined
      ? Number(data.settings.reimbDeductionMiles)
      : DEFAULT_DEDUCTION_MILES
  const rate =
    data.settings.reimbRatePerMile !== undefined
      ? Number(data.settings.reimbRatePerMile)
      : DEFAULT_RATE_PER_MILE

  const briefingText = todayShift && activeClinic
    ? `Good day Chad. Today's clinic is ${activeClinic.name}, starting at ${formatTime12h(todayShift.start_time)}. Leave Birdsboro 19508 by ${formatTime12h(todayShift.leave_by)}, drive time about ${activeClinic.est_drive_minutes} minutes via ${activeClinic.route_note}.`
    : `Kia Hop-In Commute ready from Birdsboro 19508. You have no clinic shift logged for today.`

  const speakWebBriefing = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel()
      const utt = new SpeechSynthesisUtterance(briefingText)
      utt.rate = 1.02
      window.speechSynthesis.speak(utt)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="surface-card rounded-3xl max-w-2xl w-full max-h-[88vh] overflow-y-auto p-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-gold-600 dark:text-gold-400">
              Wave 2 Flagship Tools
            </p>
            <h2 className="text-xl font-semibold text-[var(--ink-primary)]">
              Kia Hop-In, Schedule Scanner &amp; PDF Packets
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-[var(--surface-muted)] text-[var(--ink-secondary)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="inline-flex p-1 rounded-2xl bg-[var(--surface-muted)]">
          {([
            ['hopin', 'Kia Hop-In Mode', Car],
            ['scanner', 'Schedule Scanner', Camera],
            ['pdfs', 'PDF Packets', FileText],
          ] as const).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                tab === id
                  ? 'bg-forest-800 text-white shadow-xs'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${tab === id ? 'text-gold-300' : ''}`} />
              {label}
            </button>
          ))}
        </div>

        {tab === 'hopin' && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-forest-800 text-white p-5 space-y-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-gold-300">
                2023 Kia Soul · Birdsboro (19508) Commute Briefing
              </p>
              <p className="text-sm leading-relaxed text-forest-50">{briefingText}</p>
              <div className="flex flex-wrap gap-2.5">
                {activeClinic && (
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent('Birdsboro, PA 19508')}&destination=${encodeURIComponent(activeClinic.address || `Dermatology Partners ${activeClinic.name}`)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-gold-500 hover:bg-gold-400 text-forest-950 text-xs font-bold"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    Route to {activeClinic.name}
                  </a>
                )}
                <button
                  type="button"
                  onClick={speakWebBriefing}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-semibold"
                >
                  <Volume2 className="w-3.5 h-3.5 text-gold-300" />
                  Speak Audio Briefing
                </button>
              </div>
            </div>
            <p className="text-xs text-[var(--ink-secondary)]">
              On your Pixel phone, plug into your <strong>2023 Kia Soul Android Auto</strong> display, tap a programmed <strong>Kia Dashboard NFC Sticker</strong>, or connect to Kia Bluetooth to trigger Hop-In Mode hands-free.
            </p>
          </div>
        )}

        {tab === 'scanner' && (
          <div className="space-y-4">
            <p className="text-xs text-[var(--ink-secondary)]">
              Paste any clinic rotation email, text message, or OCR schedule lines below (on your Pixel app, snap a camera photo directly with offline ML Kit OCR). All 51 Dermatology Partners offices are recognized automatically:
            </p>
            <textarea
              rows={4}
              value={rawScanText}
              onChange={(e) => setRawScanText(e.target.value)}
              placeholder={'12/21/2026 Lancaster 7:30a - 4:00p\n12/22/2026 Exeter 8:00a - 4:30p\n12/24/2026 Lewisburg 8:00a - 4:30p'}
              className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3.5 py-2.5 text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-forest-700"
            />
            {parsedShifts.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[var(--ink-primary)]">
                  Detected {parsedShifts.length} Clinic Shift(s):
                </p>
                {parsedShifts.map((s) => {
                  const usd = computeReimbursementDollars(s.round_trip_miles, deduct, rate, s.clinic.id)
                  return (
                    <div
                      key={`${s.date}_${s.clinic.id}`}
                      className="rounded-xl surface-muted px-3.5 py-2.5 flex items-center justify-between text-xs tabular-nums"
                    >
                      <span className="font-semibold">
                        {s.date} · {s.clinic.name} ({formatTime12h(s.start_time)}–{formatTime12h(s.end_time)})
                      </span>
                      <span className="font-bold text-forest-700 dark:text-gold-300">
                        {s.isReimbursable ? formatUsd(usd) : '$0.00 Local'}
                      </span>
                    </div>
                  )
                })}
                <button
                  type="button"
                  disabled={importing}
                  onClick={async () => {
                    setImporting(true)
                    try {
                      for (const s of parsedShifts) {
                        await onCreateShift({
                          date: s.date,
                          clinic_id: s.clinic.id,
                          start_time: s.start_time,
                          end_time: s.end_time,
                          buffer_minutes: 15,
                          vehicle_id: data.settings.activeVehicleId || 'kia-2023',
                          apply_mileage: false,
                          notes: 'Imported via Smart Schedule Scanner',
                        })
                      }
                      if (onSaveCredential) {
                        // no-op hook reference kept ready
                      }
                      onClose()
                    } finally {
                      setImporting(false)
                    }
                  }}
                  className="w-full py-2.5 rounded-2xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <Check className="w-4 h-4 text-gold-300" />
                  {importing ? 'Importing...' : `Import ${parsedShifts.length} Shift(s)`}
                </button>
              </div>
            )}
          </div>
        )}

        {tab === 'pdfs' && (
          <div className="space-y-4">
            <div className="rounded-2xl surface-muted p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                  Travel CCMA Mileage, 5-Office Split &amp; Payroll Packet PDF
                </h3>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Itemized ledger separating local $0.00 offices from reimbursable clinics (-6.9 mi) + regular/OT hours.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openPrintableTravelCcmaPacketPdf(data)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-forest-800 hover:bg-forest-700 text-white text-xs font-bold"
              >
                <Printer className="w-3.5 h-3.5 text-gold-300" />
                Print / Save PDF
              </button>
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                Scouting America Merit Badge Blue-Card Progress PDFs
              </h3>
              {data.scoutProgress.length === 0 ? (
                <p className="text-xs text-[var(--ink-secondary)]">
                  Track a Scout under any of your 18 Merit Badges to print a Blue-Card Worksheet PDF.
                </p>
              ) : (
                data.scoutProgress.map((sp) => {
                  const badge = data.meritBadges.find((b) => b.id === sp.badge_id)
                  return (
                    <div
                      key={sp.id}
                      className="rounded-xl surface-muted px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-[var(--ink-primary)]">
                          {sp.scout_name} ({sp.troop || 'Frontier'})
                        </span>
                        <span className="text-[var(--ink-secondary)]">
                          {' '}· {badge?.name || sp.badge_id} · {sp.status}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => openPrintableBlueCardPdf(data, sp)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-gold-500 hover:bg-gold-400 text-forest-950 font-bold shrink-0"
                      >
                        <Printer className="w-3 h-3" />
                        Blue-Card PDF
                      </button>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
