import { useEffect, useMemo, useState } from 'react'
import {
  Activity,
  Award,
  CalendarCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCopy,
  FileText,
  Footprints,
  Mic,
  Play,
  Plus,
  Printer,
  RotateCcw,
  Share2,
  Sparkles,
  Stethoscope,
  Timer,
  Trash2,
  Trophy,
} from 'lucide-react'
import type {
  BootstrapData,
  Clinic,
  ClinicPlaybook,
  FamilyItem,
  FamilyLane,
} from '../types'
import {
  computeJournalStreaks,
  decimalHours,
  DEFAULT_HOURLY_RATE_USD,
  formatUsd,
  isTimeEntryActive,
  mondayOfWeekIso,
  netWorkedSeconds,
  splitRegularAndOvertimeHours,
  todayIso,
} from '../utils/date'
import { summarizeReimbursementScope } from './Wave7FlagshipSuite'

// ============================================================================
// WAVE 10 (v3.5.0) — ALL 7 PRO MODULES FOR WEB PWA (1:1 DRIVE-SYNC COMPATIBLE)
// ============================================================================

export interface WebPaidLeaveEntry {
  id: string
  dateIso: string
  leaveType: 'HOLIDAY' | 'PTO' | 'SICK'
  hours: number
  notes: string
}

export function parseWebPaidLeaveEntries(rawJson?: string): WebPaidLeaveEntry[] {
  if (!rawJson) return []
  try {
    const arr = JSON.parse(rawJson)
    if (!Array.isArray(arr)) return []
    return arr
      .filter((x) => x && Number(x.hours) > 0)
      .map((x, idx) => ({
        id: String(x.id || `pl-${idx}`),
        dateIso: String(x.dateIso || todayIso()),
        leaveType: (String(x.leaveType || 'HOLIDAY').toUpperCase() as WebPaidLeaveEntry['leaveType']),
        hours: Math.round(Number(x.hours) * 100) / 100,
        notes: String(x.notes || ''),
      }))
      .sort((a, b) => b.dateIso.localeCompare(a.dateIso))
  } catch {
    return []
  }
}

export function summarizeWebPaidLeaveWindow(
  rawJson: string | undefined,
  startIso: string,
  endIso: string,
  hourlyRate: number = DEFAULT_HOURLY_RATE_USD
): {
  holidayHours: number
  ptoHours: number
  sickHours: number
  totalPaidLeaveHours: number
  straightTimePayUsd: number
} {
  const entries = parseWebPaidLeaveEntries(rawJson).filter(
    (e) => e.dateIso >= startIso && e.dateIso <= endIso
  )
  const r2 = (v: number) => Math.round(v * 100) / 100
  const holidayHours = r2(
    entries.filter((e) => e.leaveType === 'HOLIDAY').reduce((s, e) => s + e.hours, 0)
  )
  const ptoHours = r2(
    entries.filter((e) => e.leaveType === 'PTO').reduce((s, e) => s + e.hours, 0)
  )
  const sickHours = r2(
    entries.filter((e) => e.leaveType === 'SICK').reduce((s, e) => s + e.hours, 0)
  )
  const totalPaidLeaveHours = r2(holidayHours + ptoHours + sickHours)
  // FLSA rule: non-worked paid leave pays straight-time ($21.96/hr) and never triggers 1.5x overtime
  const straightTimePayUsd = r2(totalPaidLeaveHours * Math.max(0, hourlyRate))
  return { holidayHours, ptoHours, sickHours, totalPaidLeaveHours, straightTimePayUsd }
}

// ============================================================================
// 1. WAVE 10.1 — PTO, HOLIDAY PAY & SICK-TIME LEDGER (FLSA EXACT @ $21.96/HR)
// ============================================================================

export function PaidLeaveAndPtoWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const entries = useMemo(
    () => parseWebPaidLeaveEntries(settings.paidLeaveEntriesJson),
    [settings.paidLeaveEntriesJson]
  )
  const [expanded, setExpanded] = useState(entries.length > 0)
  const [editingBank, setEditingBank] = useState(false)

  const rate =
    Number(settings.ccmaHourlyRateUsd || settings.hourlyPayRate || DEFAULT_HOURLY_RATE_USD) ||
    DEFAULT_HOURLY_RATE_USD
  const startingBank = Math.max(0, Number(settings.ptoStartingBankHours || 0) || 0)
  const [bankDraft, setBankDraft] = useState(startingBank > 0 ? startingBank.toFixed(1) : '')

  const currentYearPrefix = `${new Date().getFullYear()}-`
  const ytdEntries = useMemo(
    () => entries.filter((e) => e.dateIso.startsWith(currentYearPrefix)),
    [entries, currentYearPrefix]
  )
  const usedPtoYtd = Math.round(
    ytdEntries.filter((e) => e.leaveType === 'PTO').reduce((s, e) => s + e.hours, 0) * 100
  ) / 100
  const usedHolYtd = Math.round(
    ytdEntries.filter((e) => e.leaveType === 'HOLIDAY').reduce((s, e) => s + e.hours, 0) * 100
  ) / 100
  const usedSickYtd = Math.round(
    ytdEntries.filter((e) => e.leaveType === 'SICK').reduce((s, e) => s + e.hours, 0) * 100
  ) / 100
  const remainingPto = Math.max(0, Math.round((startingBank - usedPtoYtd) * 100) / 100)

  const [leaveType, setLeaveType] = useState<WebPaidLeaveEntry['leaveType']>('HOLIDAY')
  const [dateInput, setDateInput] = useState(todayIso())
  const [hoursInput, setHoursInput] = useState('8.0')
  const [notesInput, setNotesInput] = useState('')

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 space-y-4 shadow-sm">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-forest-800 text-gold-300 flex items-center justify-center">
            <CalendarCheck className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold">
              PTO, Holiday Pay &amp; Sick-Time Ledger
            </h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              FLSA-exact @ {formatUsd(rate)}/hr straight-time · Never inflates 40h worked overtime
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--surface-muted)] text-xs font-bold"
        >
          <span>{remainingPto.toFixed(1)}h PTO Bank</span>
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {expanded && (
        <div className="space-y-4 pt-1">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => {
                setBankDraft(startingBank > 0 ? startingBank.toFixed(1) : '')
                setEditingBank((v) => !v)
              }}
              className="text-left rounded-2xl bg-forest-800/10 dark:bg-forest-800/30 p-3.5 space-y-0.5 hover:bg-forest-800/15 transition-colors"
            >
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
                PTO Remaining
              </div>
              <div className="text-xl font-extrabold font-mono">{remainingPto.toFixed(1)}h</div>
              <div className="text-[11px] text-[var(--ink-secondary)]">
                {startingBank > 0
                  ? `Used ${usedPtoYtd}h of ${startingBank}h (click to edit)`
                  : 'Click to set annual PTO bank'}
              </div>
            </button>

            <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-0.5">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
                Holiday Pay YTD
              </div>
              <div className="text-xl font-extrabold font-mono">{usedHolYtd.toFixed(1)}h</div>
              <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                {formatUsd(usedHolYtd * rate)} straight-time
              </div>
            </div>

            <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-0.5">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
                Sick Time YTD
              </div>
              <div className="text-xl font-extrabold font-mono">{usedSickYtd.toFixed(1)}h</div>
              <div className="text-[11px] text-[var(--ink-secondary)]">
                {formatUsd(usedSickYtd * rate)}
              </div>
            </div>
          </div>

          {editingBank && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="number"
                step="0.5"
                placeholder="Annual / Available PTO Bank Hours"
                value={bankDraft}
                onChange={(e) => setBankDraft(e.target.value)}
                className="w-56 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={async () => {
                  const clean = Math.max(0, Number(bankDraft) || 0)
                  await onSaveSettings({ ptoStartingBankHours: String(clean) })
                  setEditingBank(false)
                }}
                className="px-3.5 py-2 rounded-xl bg-forest-800 text-white text-xs font-bold"
              >
                Save PTO Bank
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-bold text-[var(--ink-secondary)] mb-1">
                Leave Type
              </label>
              <select
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value as WebPaidLeaveEntry['leaveType'])}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs font-bold"
              >
                <option value="HOLIDAY">Holiday Pay</option>
                <option value="PTO">PTO / Vacation</option>
                <option value="SICK">Sick Time</option>
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="block text-[11px] font-bold text-[var(--ink-secondary)] mb-1">
                Date
              </label>
              <input
                type="date"
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-[var(--ink-secondary)] mb-1">
                Hours
              </label>
              <input
                type="number"
                step="0.25"
                value={hoursInput}
                onChange={(e) => setHoursInput(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs font-mono"
              />
            </div>

            <div className="sm:col-span-4">
              <label className="block text-[11px] font-bold text-[var(--ink-secondary)] mb-1">
                Note
              </label>
              <input
                type="text"
                placeholder="Christmas Day, New Year's, Vacation..."
                value={notesInput}
                onChange={(e) => setNotesInput(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={async () => {
              const hrs = Math.max(0, Number(hoursInput) || 0)
              if (hrs <= 0) return
              const rec: WebPaidLeaveEntry = {
                id: `pl-${Date.now()}`,
                dateIso: dateInput || todayIso(),
                leaveType,
                hours: Math.round(hrs * 100) / 100,
                notes: notesInput.trim(),
              }
              const next = [rec, ...entries]
              await onSaveSettings({ paidLeaveEntriesJson: JSON.stringify(next) })
              setNotesInput('')
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-extrabold"
          >
            <Plus className="w-4 h-4 text-gold-300" />
            Log Paid Leave (+{formatUsd((Number(hoursInput) || 0) * rate)} Straight-Time)
          </button>

          {entries.length > 0 && (
            <div className="space-y-2 pt-1">
              {entries.slice(0, 6).map((e) => (
                <div
                  key={e.id}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--surface-muted)] px-3.5 py-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-forest-800 text-gold-300 text-[10px] font-extrabold">
                      {e.leaveType}
                    </span>
                    <span className="font-mono font-bold">
                      {e.dateIso} · {e.hours.toFixed(2)}h
                    </span>
                    {e.notes && <span className="text-[var(--ink-secondary)]">— {e.notes}</span>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-extrabold text-emerald-600 dark:text-emerald-400">
                      {formatUsd(e.hours * rate)}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        const next = entries.filter((x) => x.id !== e.id)
                        await onSaveSettings({ paidLeaveEntriesJson: JSON.stringify(next) })
                      }}
                      className="p-1 text-[var(--ink-secondary)] hover:text-red-500"
                      title="Delete leave entry"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  )
}

// ============================================================================
// 2. WAVE 10.2 — "DRIVE-HOME BRAIN DUMP" SMART ROUTER (1 TRANSCRIPT -> 4 MODULES)
// ============================================================================

interface WebRoutedBrainDumpAction {
  id: string
  kind: 'CLINIC_PLAYBOOK' | 'FAMILY_ITEM' | 'ANCHOR_PROMPT' | 'SCOUTING_NOTE'
  targetKey: string
  targetLabel: string
  summaryTitle: string
  detailText: string
  secondaryField?: 'door_codes' | 'parking_note' | 'wifi_info' | 'lunch_spot' | 'provider_prefs' | 'notes'
}

const CLINICAL_CLUES = [
  'glove', 'gloves', 'suture', 'nylon', 'prolene', 'vicryl', 'monocryl',
  'lidocaine', 'epi', 'epinephrine', 'biopsy', 'shave', 'punch', 'mohs',
  'excision', 'cryo', 'ln2', 'tray', 'blade', 'needle', 'gauge', 'door code',
  'keypad', 'alarm', 'parking', 'scrub', 'rooming', 'ma station', 'autoclave',
  'formalin', 'michel', 'provider', 'derm',
]

const SCOUTING_CLUES = [
  'troop', 'pack', 'crew', 'roundtable', 'frontier district', 'merit badge',
  'blue card', 'commissioner', 'hawk mountain', 'campout', 'camporee',
  'court of honor', 'eagle project', 'board of review', 'scoutmaster', 'totin',
]

export function parseWebBrainDumpTranscript(
  rawTranscript: string,
  clinics: Clinic[],
  defaultClinicId: string = 'exeter'
): WebRoutedBrainDumpAction[] {
  const cleaned = rawTranscript.trim()
  if (!cleaned) return []

  const protectedText = cleaned.replace(/\b(Dr|Mr|Mrs|Ms|St|Mt|vs)\.\s+/gi, '$1__DOT__ ')
  const rawClauses = protectedText
    .split(/[\r\n;]+|(?<=[.!?])\s+(?=[A-Z0-9"“])/)
    .map((s) => s.replace(/__DOT__/g, '.').trim().replace(/^[-•*\s]+/, ''))
    .filter((s) => s.length >= 4)

  const clinicsSorted = [...clinics].sort((a, b) => b.name.length - a.name.length)
  const docRegex = /\b(dr\.?|doctor|pa-c|crnp|np)\s+[a-z]{2,}/i

  return rawClauses.map((clause, idx) => {
    const id = `bd-${idx}`
    const lower = clause.toLowerCase()

    const matchedClinic = clinicsSorted.find((c) => {
      const shortName = c.name
        .replace(/^Dermatology Partners - /i, '')
        .replace(/^Dermatology Partners /i, '')
        .trim()
        .toLowerCase()
      return (shortName.length >= 4 && lower.includes(shortName)) || lower.includes(c.id.replace(/-/g, ' '))
    })

    const hasClinical =
      docRegex.test(clause) || CLINICAL_CLUES.some((kw) => lower.includes(kw))

    if (
      hasClinical ||
      (matchedClinic &&
        ['code', 'park', 'lunch', 'wifi', 'prefer', 'likes', 'room'].some((k) => lower.includes(k)))
    ) {
      const cid = matchedClinic?.id || defaultClinicId || 'exeter'
      const cname =
        matchedClinic?.name || clinics.find((c) => c.id === cid)?.name || cid
      const field: WebRoutedBrainDumpAction['secondaryField'] =
        lower.includes('door code') || lower.includes('keypad') || lower.includes('alarm')
          ? 'door_codes'
          : lower.includes('park') || lower.includes('lot') || lower.includes('garage')
            ? 'parking_note'
            : lower.includes('wifi') || lower.includes('wi-fi')
              ? 'wifi_info'
              : lower.includes('lunch') || lower.includes('coffee')
                ? 'lunch_spot'
                : docRegex.test(clause) ||
                    lower.includes('glove') ||
                    lower.includes('suture') ||
                    lower.includes('tray') ||
                    lower.includes('prefer') ||
                    lower.includes('likes')
                  ? 'provider_prefs'
                  : 'notes'
      return {
        id,
        kind: 'CLINIC_PLAYBOOK',
        targetKey: cid,
        targetLabel: `Clinic Playbook · ${cname}`,
        summaryTitle: clause.slice(0, 72),
        detailText: clause,
        secondaryField: field,
      }
    }

    const familyMatch: [FamilyLane, string] | null =
      lower.includes('bicyfl') || lower.includes('scorekeep') || lower.includes('youth football') || lower.includes('coaching')
        ? ['football', 'Football & BICYFL']
        : lower.includes('danny') || lower.includes('south carolina') || lower.includes('brother')
          ? ['danny', 'Danny (SC)']
          : lower.includes('donna') || /\bmom'?s?\b/.test(lower)
            ? ['donna', 'Mom (Donna)']
            : lower.includes('aubree') || lower.includes('softball') || lower.includes('marching band')
              ? ['aubree', 'Aubree']
              : lower.includes('chase') || lower.includes('baseball')
                ? ['chase', 'Chase']
                : lower.includes('alyssa') || lower.includes('date night') || lower.includes('family dinner') || lower.includes('grocery') || lower.includes('errand')
                  ? ['alyssa', 'Alyssa & Family']
                  : null

    if (familyMatch) {
      return {
        id,
        kind: 'FAMILY_ITEM',
        targetKey: familyMatch[0],
        targetLabel: `Family Hub · ${familyMatch[1]}`,
        summaryTitle: clause.slice(0, 80),
        detailText: clause,
      }
    }

    if (SCOUTING_CLUES.some((k) => lower.includes(k))) {
      return {
        id,
        kind: 'SCOUTING_NOTE',
        targetKey: 'Scouting',
        targetLabel: 'Scouting & Frontier Shelf',
        summaryTitle: clause.slice(0, 76),
        detailText: clause,
      }
    }

    const [anchorKey, anchorBadge] =
      lower.includes('grateful') || lower.includes('thankful') || lower.includes('blessed')
        ? ['evening:4', 'Evening Reflection · #4 Grateful For']
        : lower.includes('challenge') || lower.includes('learned')
          ? ['evening:2', 'Evening Reflection · #2 Challenged & Learned']
          : lower.includes('let go') || lower.includes('release')
            ? ['evening:3', 'Evening Reflection · #3 Let Go Of']
            : lower.includes('tomorrow') || lower.includes('differently')
              ? ['evening:5', 'Evening Reflection · #5 Improve Tomorrow']
              : lower.includes('looking forward')
                ? ['morning:5', 'Morning Anchor · #5 Looking Forward']
                : ['evening:1', 'Evening Reflection · #1 What Went Well']

    return {
      id,
      kind: 'ANCHOR_PROMPT',
      targetKey: anchorKey,
      targetLabel: anchorBadge,
      summaryTitle: clause.slice(0, 80),
      detailText: clause,
    }
  })
}

export function DriveHomeBrainDumpWebCard({
  data,
  onSavePlaybook,
  onCreateFamilyItem,
  onSaveJournalEntry,
  onSaveSettings,
}: {
  data: BootstrapData
  onSavePlaybook: (
    clinicId: string,
    payload: Omit<ClinicPlaybook, 'clinic_id' | 'updated_at_ms'>
  ) => Promise<void>
  onCreateFamilyItem: (payload: {
    lane: FamilyLane
    item_type: FamilyItem['item_type']
    title: string
    subtag: string
    due_date: string
    notes: string
  }) => Promise<void>
  onSaveJournalEntry: (payload: {
    entry_date: string
    mode: 'morning' | 'evening'
    prompt_1: string
    prompt_2: string
    prompt_3: string
    prompt_4: string
    prompt_5: string
  }) => Promise<void>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const [expanded, setExpanded] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [excludedIds, setExcludedIds] = useState<Set<string>>(new Set())
  const [listening, setListening] = useState(false)
  const [statusMsg, setStatusMsg] = useState('')

  const today = todayIso()
  const defaultClinicId = useMemo(() => {
    const active = (data.timeEntries || []).find((e) => isTimeEntryActive(e) && e.clinic_id !== 'admin')
    if (active) return active.clinic_id
    const sh = data.shifts.find((s) => s.date === today)
    return sh?.clinic_id || 'exeter'
  }, [data.timeEntries, data.shifts, today])

  const parsedActions = useMemo(
    () => parseWebBrainDumpTranscript(transcript, data.clinics, defaultClinicId),
    [transcript, data.clinics, defaultClinicId]
  )

  const startWebVoiceDictation = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => any }).webkitSpeechRecognition
    if (!SpeechRec) {
      setStatusMsg('Browser Speech API not supported here — paste a Pixel Recorder transcript below!')
      return
    }
    const rec = new SpeechRec()
    rec.lang = 'en-US'
    rec.interimResults = false
    setListening(true)
    rec.onresult = (ev: any) => {
      const text = ev?.results?.[0]?.[0]?.transcript || ''
      if (text) {
        setTranscript((prev) => (prev ? `${prev}. ${text}` : text))
        setExcludedIds(new Set())
      }
      setListening(false)
    }
    rec.onerror = () => setListening(false)
    rec.onend = () => setListening(false)
    rec.start()
  }

  const handleRouteAll = async () => {
    const selected = parsedActions.filter((a) => !excludedIds.has(a.id))
    if (selected.length === 0) return

    const appendLine = (cur: string, add: string) =>
      !cur ? add : cur.includes(add) ? cur : `${cur}\n${add}`

    const pbMap = new Map<string, Omit<ClinicPlaybook, 'clinic_id' | 'updated_at_ms'>>()
    for (const pb of data.clinicPlaybooks || []) {
      pbMap.set(pb.clinic_id, {
        door_codes: pb.door_codes,
        parking_note: pb.parking_note,
        provider_prefs: pb.provider_prefs,
        wifi_info: pb.wifi_info,
        lunch_spot: pb.lunch_spot,
        notes: pb.notes,
      })
    }
    const dirtyPlaybooks = new Set<string>()

    const journalMap = new Map<string, {
      entry_date: string
      mode: 'morning' | 'evening'
      prompt_1: string
      prompt_2: string
      prompt_3: string
      prompt_4: string
      prompt_5: string
    }>()
    for (const j of data.journalEntries) {
      if (j.entry_date === today) {
        journalMap.set(j.mode, {
          entry_date: j.entry_date,
          mode: j.mode,
          prompt_1: j.prompt_1,
          prompt_2: j.prompt_2,
          prompt_3: j.prompt_3,
          prompt_4: j.prompt_4,
          prompt_5: j.prompt_5,
        })
      }
    }
    const dirtyJournalModes = new Set<'morning' | 'evening'>()

    let shelfArr: any[] = []
    try {
      shelfArr = data.settings.dreambeansShelfJson ? JSON.parse(data.settings.dreambeansShelfJson) : []
      if (!Array.isArray(shelfArr)) shelfArr = []
    } catch {
      shelfArr = []
    }
    let shelfDirty = false

    for (const act of selected) {
      if (act.kind === 'CLINIC_PLAYBOOK') {
        const cur = pbMap.get(act.targetKey) || {
          door_codes: '',
          parking_note: '',
          provider_prefs: '',
          wifi_info: '',
          lunch_spot: '',
          notes: '',
        }
        const field = act.secondaryField || 'notes'
        cur[field] = appendLine(cur[field], act.detailText)
        pbMap.set(act.targetKey, cur)
        dirtyPlaybooks.add(act.targetKey)
      } else if (act.kind === 'FAMILY_ITEM') {
        await onCreateFamilyItem({
          lane: act.targetKey as FamilyLane,
          item_type: 'task',
          title: act.summaryTitle,
          subtag: 'Brain Dump',
          due_date: '',
          notes: act.detailText.length > act.summaryTitle.length ? act.detailText : '',
        })
      } else if (act.kind === 'ANCHOR_PROMPT') {
        const [mRaw, sRaw] = act.targetKey.split(':')
        const mode: 'morning' | 'evening' = mRaw === 'morning' ? 'morning' : 'evening'
        const slot = Math.min(5, Math.max(1, Number(sRaw) || 1)) as 1 | 2 | 3 | 4 | 5
        const base = journalMap.get(mode) || {
          entry_date: today,
          mode,
          prompt_1: '',
          prompt_2: '',
          prompt_3: '',
          prompt_4: '',
          prompt_5: '',
        }
        const key = `prompt_${slot}` as const
        base[key] = appendLine(base[key], act.detailText)
        journalMap.set(mode, base)
        dirtyJournalModes.add(mode)
      } else {
        shelfArr.unshift({
          id: `db-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          dateIso: today,
          title: act.summaryTitle || 'Scouting Note',
          body: act.detailText,
          source: 'Brain Dump',
          categoryTag: 'Scouting',
          promotedToAnchor: false,
          promotedToFamily: false,
        })
        shelfDirty = true
      }
    }

    for (const cid of dirtyPlaybooks) {
      const pb = pbMap.get(cid)
      if (pb) await onSavePlaybook(cid, pb)
    }
    for (const m of dirtyJournalModes) {
      const j = journalMap.get(m)
      if (j) await onSaveJournalEntry(j)
    }
    if (shelfDirty) {
      await onSaveSettings({ dreambeansShelfJson: JSON.stringify(shelfArr) })
    }

    setStatusMsg(`Routed ${selected.length} item(s) across Geist Command Center!`)
    setTranscript('')
    setExcludedIds(new Set())
  }

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 space-y-4 shadow-sm">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-gold-500 text-forest-950 flex items-center justify-center">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold">
              Drive-Home Brain Dump Smart Router
            </h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              Speak or paste 1 multi-topic memo &rarr; auto-splits into Clinic Playbook, Family Hub, Scouting &amp; Anchor
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--surface-muted)] text-xs font-bold"
        >
          <span>{parsedActions.length > 0 ? `${parsedActions.length} Split` : 'Voice / Paste'}</span>
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {expanded && (
        <div className="space-y-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={startWebVoiceDictation}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-gold-500 text-forest-950 text-xs font-extrabold"
            >
              <Mic className="w-3.5 h-3.5" />
              {listening ? 'Listening...' : 'Dictate Brain Dump'}
            </button>
            {transcript && (
              <button
                type="button"
                onClick={() => {
                  setTranscript('')
                  setExcludedIds(new Set())
                }}
                className="px-3 py-1.5 rounded-full text-xs font-bold text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]"
              >
                Clear
              </button>
            )}
          </div>

          <textarea
            rows={3}
            value={transcript}
            onChange={(e) => {
              setTranscript(e.target.value)
              setExcludedIds(new Set())
            }}
            placeholder="Example: Lancaster Dr. Miller prefers 4-0 nylon; Pick up Mom's prescription; Troop 595 Blue Card follow-up; Grateful for smooth commute tonight"
            className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-2.5 text-xs"
          />

          {parsedActions.length > 0 && (
            <div className="space-y-2.5">
              <div className="text-xs font-extrabold">
                Preview Routed Actions ({parsedActions.filter((a) => !excludedIds.has(a.id)).length}/
                {parsedActions.length} checked):
              </div>
              {parsedActions.map((act) => {
                const checked = !excludedIds.has(act.id)
                return (
                  <label
                    key={act.id}
                    className="flex items-start gap-2.5 rounded-2xl bg-[var(--surface-muted)] p-3 cursor-pointer text-xs"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        const next = new Set(excludedIds)
                        if (checked) next.add(act.id)
                        else next.delete(act.id)
                        setExcludedIds(next)
                      }}
                      className="mt-0.5"
                    />
                    <div className="space-y-1">
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-forest-800 text-gold-300 text-[10px] font-extrabold">
                        {act.targetLabel}
                      </span>
                      <p className="font-semibold text-[var(--ink-primary)]">{act.detailText}</p>
                    </div>
                  </label>
                )
              })}

              <button
                type="button"
                onClick={handleRouteAll}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-extrabold"
              >
                <CheckCircle2 className="w-4 h-4 text-gold-300" />
                Approve &amp; Route {parsedActions.filter((a) => !excludedIds.has(a.id)).length} Item(s) Now
              </button>
            </div>
          )}

          {statusMsg && (
            <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">{statusMsg}</div>
          )}
        </div>
      )}
    </section>
  )
}

// ============================================================================
// 3. WAVE 10.3 — TRAVEL CCMA DERM TRAY & CLINICAL POCKET REFERENCE (ZERO PHI)
// ============================================================================

const DERM_TRAYS = [
  {
    id: 'shave-biopsy',
    title: 'Shave Biopsy Setup',
    shortBadge: 'Shave Bx',
    media: '10% Neutral Buffered Formalin (confirm label & site diagram)',
    items: [
      'Alcohol prep pad + surgical skin marker (mark BEFORE lidocaine blanching)',
      '1% Lidocaine w/ Epinephrine 1:100,000 in 3mL syringe + 30G ½" needle',
      'Flexible Dermablade / sterile #15 blade + toothed forceps',
      'Dry Aluminum Chloride 20% (Drysol) + sterile cotton-tipped applicators',
      '4×4 non-woven sterile gauze + petrolatum / Aquaphor + spot bandage',
      'Pre-labeled 10% Formalin bottle + pathology requisition site check',
    ],
  },
  {
    id: 'punch-biopsy',
    title: 'Punch Biopsy (2mm–8mm)',
    shortBadge: 'Punch Bx',
    media: "10% Formalin for H&E — OR Michel's Medium if Direct Immunofluorescence (DIF)",
    items: [
      'Alcohol / Hibiclens skin prep + surgical marker',
      '1% Lidocaine w/ Epi (plain 1% Lidocaine w/o Epi if specified)',
      'Requested sterile Punch tool (3mm / 4mm) + Adson toothed forceps + iris scissors',
      'Needle driver + Nylon or Prolene cuticular suture (4-0 trunk/ext, 5-0/6-0 face)',
      '4×4 sterile gauze + petrolatum ointment + pressure dressing',
      "10% Formalin jar (or Michel's Medium tube for DIF — NEVER put DIF specimen in formalin!)",
    ],
  },
  {
    id: 'excision',
    title: 'Standard Excision & Layered Closure',
    shortBadge: 'Excision',
    media: "10% Formalin jar (orient suture tag at 12 o'clock if margin-marked)",
    items: [
      'Surgical marker + ruler (measure lesion + surgical margins pre-injection)',
      'ChloraPrep / Hibiclens (avoid eyes/ears; Betadine alternative) + sterile fenestrated drape',
      '1% Lidocaine w/ Epi (buffered w/ 8.4% sodium bicarb 1:10 if provider prefers)',
      '#15 scalpel blade on #3 handle + Adson 1×2 toothed forceps + undermining scissors',
      'Hyfrecator / electrocautery tip + grounding pad/sleeve + sterile 4×4 gauze stack',
      'Deep absorbable suture (Vicryl / Monocryl 3-0 or 4-0) + superficial Nylon/Prolene + Steri-Strips',
      'Pressure dressing (Telfa + folded 4×4 + Hypafix/Coban) + written wound-care instructions',
    ],
  },
  {
    id: 'mohs',
    title: 'Mohs Micrographic Layer & Repair',
    shortBadge: 'Mohs Stage',
    media: 'Saline-moistened gauze on oriented Mohs map tray (chromogens / nick marks)',
    items: [
      'Pre-op lesion photo in chart + patient confirmation of exact biopsy site w/ mirror',
      'Surgical marker + 1% Lidocaine w/ Epi (Marcaine 0.25–0.5% for multi-stage repairs)',
      '#15 blade + Mohs map sheet + tissue orientation dyes / gauze transfer dish',
      'Bipolar or monopolar cautery + temporary pressure bandage between stages',
      'Repair tray ready: fine Adson forceps, Webster/Castroviejo needle driver, 5-0/6-0 Vicryl & Nylon',
    ],
  },
  {
    id: 'cryo',
    title: 'Cryotherapy (Liquid Nitrogen LN2)',
    shortBadge: 'Cryo LN2',
    media: 'No specimen (document lesion count & freeze-thaw cycles for AK / verruca)',
    items: [
      'Filled Cry-Ac LN2 canister + verify spray tip aperture (A / B / C tip) or cryo-cones',
      'Body-map AK count tracker ready for accurate CPT lesion tiering (1, 2–14, 15+ AKs)',
      '#15 blade paring setup if hyperkeratotic plantar/common verruca',
      'Aquaphor / Vaseline + bandages if blistering expected + cryo aftercare sheet',
    ],
  },
  {
    id: 'incision-drainage',
    title: 'I&D (Abscess / Inflamed Cyst) & Culture',
    shortBadge: 'I&D + C&S',
    media: 'Aerobic/Anaerobic Bacterial Culture Swab (eSwab)',
    items: [
      'PPE: Face shield / eye protection + gown/gloves + absorbent chux pad',
      'Antiseptic prep + 1% Lidocaine field/ring block + #11 pointed scalpel blade',
      'Sterile culture swab (collect purulent material immediately on entry)',
      'Hemostat / Kelly clamp for loculations + sterile normal saline flush syringe',
      'Iodoform or plain sterile packing strip (¼" or ½") + super-absorbent 4×4 dressing',
    ],
  },
  {
    id: 'patch-test',
    title: 'Allergic Contact Patch Testing',
    shortBadge: 'Patch Test',
    media: 'No specimen (48h removal + 72–96h delayed reading schedule confirmed)',
    items: [
      'Confirm upper back is free of topical steroids/UV & wipe oil gently w/ alcohol (let dry)',
      'Numbered allergen panels + surgical skin marker / hypoallergenic Hypafix border tape',
      'Map panel coordinates in chart + verify 48-hr dry-back instructions & final read appointment',
    ],
  },
] as const

const SUTURE_TIMELINES = [
  ['Face & Eyelid', '5 – 7 Days', 'Low tension, rich vascularity — consider Steri-Strips at removal.'],
  ['Neck', '7 Days', 'Moderate mobility; check tension vector.'],
  ['Scalp', '7 – 10 Days', 'Sutures or surgical staples (galea closures hold tension).'],
  ['Trunk & Upper Extremity', '10 – 14 Days', 'Anterior chest/deltoid keloid-prone zones often stay full 12–14 days.'],
  ['Back, Lower Ext & Hands/Joints', '14 Days', 'High skin tension & movement — removing early risks dehiscence.'],
] as const

const SPECIMEN_MEDIA_ROWS = [
  ['Routine H&E Pathology', '10% Neutral Buffered Formalin', 'Standard shave, punch & excision biopsies (room temp; verify 2 identifiers).'],
  ['Direct Immunofluorescence (DIF)', "Michel's Transport Medium", 'Bullous pemphigoid, pemphigus, lupus, vasculitis (perilesional — NEVER formalin!).'],
  ['Wound / Abscess Culture', 'Sterile eSwab / Culturette', 'Swab deep purulent base after skin prep; note anatomic site.'],
  ['Nail / Skin Fungal PAS + KOH', 'Dry Sterile Jar / DTM Media', 'Clip proximal subungual debris; dry sterile container for PAS nail clipping.'],
] as const

const LIDO_NEEDLE_ROWS = [
  ['1% Lidocaine w/ Epi (1:100k)', 'Red-Label / Standard Derm', 'Onset <2 min, duration 2–4h + hemostasis. Max ~7 mg/kg.'],
  ['1% Plain Lidocaine (No Epi)', 'Blue-Label / Plain', 'Used when avoiding epinephrine (severe sensitivity / specific acral cases).'],
  ['30G ½" Inject vs 18–20G Draw', 'Swap dull draw needle', 'Fresh sharp 30G ½" needle minimizes patient pinch.'],
  ['Sodium Bicarbonate 8.4% Buffer', '1:10 Ratio (1mL : 9mL Lido+Epi)', 'Neutralizes acidic pH of premixed Lido+Epi to reduce sting.'],
] as const

export function DermClinicalPocketWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const [expanded, setExpanded] = useState(false)
  const [tab, setTab] = useState<'trays' | 'sutures' | 'media' | 'lido'>('trays')
  const [trayId, setTrayId] = useState<string>(DERM_TRAYS[0].id)
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const [customDraft, setCustomDraft] = useState('')

  const customAll = useMemo<{ trayId: string; item: string }[]>(() => {
    if (!settings.dermTrayCustomJson) return []
    try {
      const arr = JSON.parse(settings.dermTrayCustomJson)
      return Array.isArray(arr) ? arr.filter((x) => x?.trayId && x?.item) : []
    } catch {
      return []
    }
  }, [settings.dermTrayCustomJson])

  const activeTray = DERM_TRAYS.find((t) => t.id === trayId) || DERM_TRAYS[0]
  const customForTray = customAll.filter((c) => c.trayId === activeTray.id)

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 space-y-4 shadow-sm">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-forest-800 text-gold-300 flex items-center justify-center">
            <Stethoscope className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold">
              Travel CCMA Derm Tray &amp; Clinical Pocket Ref
            </h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              100% offline procedure setups, suture timelines &amp; DIF vs. Formalin guide (zero patient PHI)
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--surface-muted)] text-xs font-bold"
        >
          <span>7 Derm Trays</span>
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {expanded && (
        <div className="space-y-4 pt-1">
          <div className="inline-flex flex-wrap p-1 rounded-xl bg-[var(--surface-muted)] text-xs gap-1">
            {(
              [
                ['trays', 'Tray Setups'],
                ['sutures', 'Suture Days'],
                ['media', 'Formalin vs DIF'],
                ['lido', 'Lido & Needles'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={`px-3 py-1.5 rounded-lg font-bold ${
                  tab === k ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {tab === 'trays' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {DERM_TRAYS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setTrayId(t.id)
                      setChecked(new Set())
                    }}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold ${
                      t.id === activeTray.id
                        ? 'bg-gold-500 text-forest-950'
                        : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    {t.shortBadge}
                  </button>
                ))}
              </div>

              <div className="rounded-2xl bg-forest-800/10 dark:bg-forest-800/30 p-3.5 flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <div className="text-sm font-extrabold">{activeTray.title}</div>
                  <div className="text-xs text-[var(--ink-secondary)]">
                    <strong>Specimen Media:</strong> {activeTray.media}
                  </div>
                </div>
                {checked.size > 0 && (
                  <button
                    type="button"
                    onClick={() => setChecked(new Set())}
                    className="text-xs font-bold underline"
                  >
                    Reset Tray
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                {[...activeTray.items, ...customForTray.map((c) => `[Custom] ${c.item}`)].map((line) => {
                  const isDone = checked.has(line)
                  const isCustom = line.startsWith('[Custom] ')
                  return (
                    <div
                      key={line}
                      className="flex items-center justify-between gap-2 rounded-xl bg-[var(--surface-muted)] px-3 py-2 text-xs"
                    >
                      <label className="flex items-center gap-2.5 cursor-pointer flex-1">
                        <input
                          type="checkbox"
                          checked={isDone}
                          onChange={() => {
                            const next = new Set(checked)
                            if (isDone) next.delete(line)
                            else next.add(line)
                            setChecked(next)
                          }}
                        />
                        <span className={isDone ? 'line-through opacity-70' : isCustom ? 'font-bold' : ''}>
                          {line}
                        </span>
                      </label>
                      {isCustom && (
                        <button
                          type="button"
                          onClick={async () => {
                            const raw = line.replace(/^\[Custom\] /, '')
                            const next = customAll.filter(
                              (c) => !(c.trayId === activeTray.id && c.item === raw)
                            )
                            await onSaveSettings({ dermTrayCustomJson: JSON.stringify(next) })
                          }}
                          className="p-1 text-[var(--ink-secondary)] hover:text-red-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={customDraft}
                  onChange={(e) => setCustomDraft(e.target.value)}
                  placeholder="Add provider/site tray note (no patient names)..."
                  className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const clean = customDraft.trim()
                    if (!clean) return
                    const next = [...customAll, { trayId: activeTray.id, item: clean }]
                    await onSaveSettings({ dermTrayCustomJson: JSON.stringify(next) })
                    setCustomDraft('')
                  }}
                  className="px-3.5 py-2 rounded-xl bg-forest-800 text-white text-xs font-bold"
                >
                  + Add
                </button>
              </div>
            </div>
          )}

          {tab !== 'trays' && (
            <div className="space-y-2">
              {(tab === 'sutures'
                ? SUTURE_TIMELINES
                : tab === 'media'
                  ? SPECIMEN_MEDIA_ROWS
                  : LIDO_NEEDLE_ROWS
              ).map(([title, badge, note]) => (
                <div key={title} className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-extrabold">{title}</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-gold-500 text-forest-950 text-[11px] font-extrabold">
                      {badge}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ink-secondary)]">{note}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  )
}

// ============================================================================
// 4. WAVE 10.4 — CHASE'S VISUAL SCOUTING RANK ADVANCEMENT BOARD
// ============================================================================

const CHASE_RANKS = [
  {
    rankId: 'scout',
    rankName: 'Scout',
    emoji: '⚜️',
    milestones: [
      ['scout:oath-law', '1a–f. Scout Oath, Scout Law, Motto, Slogan & Outdoor Code'],
      ['scout:sign-salute', '2–3. Scout Sign, Salute, Handshake & Patrol Method'],
      ['scout:knots', '4a–b. Square Knot, Two Half-Hitches, Taut-Line Hitch & Whip/Fuse Rope'],
      ['scout:knife-safety', "5. Pocket Knife Safety Pledge & Totin' Chip Prep"],
      ['scout:cyber-ypt', '6. Youth Protection Pamphlet Exercises & Cyber Chip / Personal Safety'],
      ['scout:smc', '7. Scoutmaster Conference Completed'],
    ],
  },
  {
    rankId: 'tenderfoot',
    rankName: 'Tenderfoot',
    emoji: '🏕️',
    milestones: [
      ['tf:campout', '1a–c. Overnight Patrol Campout, Pitch Tent & Outdoor Code'],
      ['tf:cooking', '2a–c. Assist Camp Meal Prep, Safe Food Handling & Dish Cleanup'],
      ['tf:woods-tools', "3a–d. Practical Knots + Knife/Saw/Ax Totin' Chip"],
      ['tf:first-aid', '4a–d. First Aid for Cuts, Blisters, Burns, Bites, Choking & Personal Kit'],
      ['tf:hike-buddy', '5a–c. Buddy System & Rules for Safe Hiking / Lost-On-Trail Steps'],
      ['tf:fitness', '6a–c. Baseline Fitness Benchmark + 30-Day Improvement Plan & Retest'],
      ['tf:flag-service', '7–8. Flag Ceremony, EDGE Teaching & 1+ Hour Service'],
      ['tf:smc-bor', '10–11. Scoutmaster Conference & Board of Review'],
    ],
  },
  {
    rankId: 'second-class',
    rankName: 'Second Class',
    emoji: '🧭',
    milestones: [
      ['2c:camp-nights', '1a–c. 5+ Patrol/Troop Activities (3+ Tent Campouts) & Leave No Trace'],
      ['2c:fire-cook', "2a–g. Firem'n Chit, Tinder/Kindling Lay, Camp Stove & Cook Hot Meal"],
      ['2c:map-compass', '3a–d. Compass & Topographic Map Orientation + 5-Mile Compass Hike'],
      ['2c:wildlife', '4. Identify Evidence of 10 Wild Animals in Local PA Woods'],
      ['2c:swimming', '5a–d. Safe Swim Defense & Beginner Swim Test (50 ft)'],
      ['2c:first-aid', '6a–e. Hurry Cases, Splinting, Shock & Emergency Transport'],
      ['2c:fitness-service', '7–8. 4-Week Activity Log, Flag Ceremony, Thrift Plan & 2+ Hrs Service'],
      ['2c:smc-bor', '11–12. Scoutmaster Conference & Board of Review'],
    ],
  },
  {
    rankId: 'first-class',
    rankName: 'First Class',
    emoji: '🦅',
    milestones: [
      ['1c:camp-activities', '1a–b. 10+ Patrol/Troop Activities (6+ Outdoor) & Tread Lightly!'],
      ['1c:patrol-menu', '2a–e. Patrol Camp Menu, Budget/Shopping List & Lead Patrol Cook'],
      ['1c:lashings', '3a–d. Timber/Clove Hitch, Square/Shear/Diagonal Lashings & Camp Gadget'],
      ['1c:orienteering', '4a–b. 1-Mile Map-and-Compass Orienteering Course & GPS Usage'],
      ['1c:plants-weather', '5a–d. Identify 10 Native PA Plants/Trees & Extreme-Weather Prep'],
      ['1c:swimmer', '6a–e. Swimmer Test (100 yds), Safety Afloat & Line/Reach Water Rescue'],
      ['1c:first-aid-cpr', '7a–f. Bandages, Sprains, CPR Steps, Utility Shutoffs & Potable Water'],
      ['1c:citizenship-service', '8–9. 4-Week Fitness Log, Civic Leader Visit & 3+ Hrs Service'],
      ['1c:smc-bor', '12–13. Scoutmaster Conference & Board of Review'],
    ],
  },
  {
    rankId: 'star',
    rankName: 'Star',
    emoji: '⭐',
    milestones: [
      ['star:tenure', '1. Active in Troop & Patrol for 4+ Months as First Class Scout'],
      ['star:badges', '3. Earn 6 Merit Badges total (4 Eagle-Required + 2 Elective)'],
      ['star:service', '4. Complete 6+ Hours of Approved Service Projects'],
      ['star:leadership', '5. Serve 4+ Months in Troop Position of Responsibility'],
      ['star:smc-bor', '7–8. Scoutmaster Conference & Board of Review'],
    ],
  },
  {
    rankId: 'life',
    rankName: 'Life',
    emoji: '❤️',
    milestones: [
      ['life:tenure', '1. Active in Troop for 6+ Months as Star Scout'],
      ['life:badges', '3. Earn 11 Merit Badges total (7 Eagle-Required + 4 Elective)'],
      ['life:service', '4. Complete 6+ Hours Service (3+ Hours Conservation-Related)'],
      ['life:leadership-edge', '5–6. 6+ Months Position of Responsibility & Teach via EDGE'],
      ['life:smc-bor', '8–9. Scoutmaster Conference & Board of Review'],
    ],
  },
  {
    rankId: 'eagle',
    rankName: 'Eagle',
    emoji: '🏅',
    milestones: [
      ['eagle:tenure', '1. Active in Troop for 6+ Months as Life Scout'],
      ['eagle:badges', '3. Earn 21 Merit Badges (All 14 Eagle-Required + 7 Elective)'],
      ['eagle:leadership', '4. Serve 6+ Months in Qualifying Eagle Position of Responsibility'],
      ['eagle:project', '5. Plan, Develop & Lead Eagle Scout Service Project'],
      ['eagle:smc-ebor', '6–7. Scoutmaster Conference, Eagle Application & District EBOR'],
    ],
  },
] as const

export function ChaseScoutingRankWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const board = useMemo(() => {
    let manualKeys: string[] = []
    let manualCamp = 0
    let manualHike = 0
    let manualServ = 0
    let notes = ''
    if (settings.chaseRankBoardJson) {
      try {
        const o = JSON.parse(settings.chaseRankBoardJson) || {}
        manualKeys = String(o.completedKeysPipe || '')
          .split('||')
          .filter(Boolean)
        manualCamp = Math.max(0, Number(o.campingNights) || 0)
        manualHike = Math.max(0, Number(o.hikingMiles) || 0)
        manualServ = Math.max(0, Number(o.serviceHours) || 0)
        notes = String(o.notes || '')
      } catch {
        // ignore invalid json
      }
    }
    const mergedKeys = new Set<string>(manualKeys)
    let sbCamp = 0
    let sbHike = 0
    let sbServ = 0
    if (settings.scoutbookPlus_chase_json) {
      try {
        const p = JSON.parse(settings.scoutbookPlus_chase_json) || {}
        const earnedRanks = new Set<string>(
          (Array.isArray(p.ranks) ? p.ranks : [])
            .filter(
              (r: { status?: string; earnedDateIso?: string }) =>
                r.status === 'EARNED' || r.status === 'AWARDED' || Boolean(r.earnedDateIso)
            )
            .map((r: { rankId: string }) => r.rankId)
        )
        CHASE_RANKS.forEach((rk) => {
          if (earnedRanks.has(rk.rankId)) {
            rk.milestones.forEach(([k]) => mergedKeys.add(k))
          }
        })
        const doneBadges = (Array.isArray(p.meritBadges) ? p.meritBadges : []).filter(
          (m: { status?: string }) => m.status === 'COMPLETED' || m.status === 'AWARDED'
        )
        const eagleDone = doneBadges.filter((m: { isEagleRequired?: boolean }) => m.isEagleRequired).length
        if (doneBadges.length >= 6 && eagleDone >= 4) mergedKeys.add('star:badges')
        if (doneBadges.length >= 11 && eagleDone >= 7) mergedKeys.add('life:badges')
        if (doneBadges.length >= 21 && eagleDone >= 14) mergedKeys.add('eagle:badges')
        if (
          (Array.isArray(p.awards) ? p.awards : []).some((a: { awardName?: string }) =>
            String(a.awardName || '').toLowerCase().includes('totin')
          )
        ) {
          mergedKeys.add('scout:knife-safety')
          mergedKeys.add('tf:woods-tools')
        }
        sbCamp = (Array.isArray(p.campingTrips) ? p.campingTrips : []).reduce(
          (s: number, c: { tentNights?: number; cabinNights?: number }) =>
            s + Math.max(0, Number(c.tentNights || 0)) + Math.max(0, Number(c.cabinNights || 0)),
          0
        )
        sbHike = (Array.isArray(p.hikes) ? p.hikes : []).reduce(
          (s: number, h: { miles?: number }) => s + Math.max(0, Number(h.miles || 0)),
          0
        )
        sbServ = (Array.isArray(p.serviceProjects) ? p.serviceProjects : []).reduce(
          (s: number, sp: { hours?: number }) => s + Math.max(0, Number(sp.hours || 0)),
          0
        )
        if (sbServ >= 1) mergedKeys.add('tf:flag-service')
        if (sbServ >= 3) mergedKeys.add('2c:fitness-service')
        if (sbServ >= 6) mergedKeys.add('1c:citizenship-service')
      } catch {
        // ignore invalid json
      }
    }
    return {
      completedKeys: mergedKeys,
      campingNights: Math.max(manualCamp, sbCamp),
      hikingMiles: Math.max(manualHike, sbHike),
      serviceHours: Math.max(manualServ, sbServ),
      notes,
    }
  }, [settings.chaseRankBoardJson, settings.scoutbookPlus_chase_json])

  const [selectedRankId, setSelectedRankId] = useState<string>('scout')
  const activeRank = CHASE_RANKS.find((r) => r.rankId === selectedRankId) || CHASE_RANKS[0]
  const doneInActive = activeRank.milestones.filter(([k]) => board.completedKeys.has(k)).length
  const totalAll = CHASE_RANKS.reduce((s, r) => s + r.milestones.length, 0)

  const saveBoard = async (next: typeof board) => {
    const payload = {
      completedKeysPipe: Array.from(next.completedKeys).sort().join('||'),
      campingNights: next.campingNights,
      hikingMiles: Number(next.hikingMiles.toFixed(1)),
      serviceHours: Number(next.serviceHours.toFixed(1)),
      notes: next.notes,
    }
    await onSaveSettings({ chaseRankBoardJson: JSON.stringify(payload) })
  }

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 space-y-4 shadow-sm">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-teal-700 text-white flex items-center justify-center">
            <Award className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold">
              Chase&apos;s Trail-to-Eagle Rank Advancement Board
            </h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              {board.completedKeys.size}/{totalAll} total milestones checked across Scout &rarr; Eagle
            </p>
          </div>
        </div>
        <span className="px-3 py-1 rounded-full bg-teal-600/15 text-teal-800 dark:text-teal-200 text-xs font-extrabold">
          {activeRank.emoji} {doneInActive}/{activeRank.milestones.length} {activeRank.rankName}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => saveBoard({ ...board, campingNights: board.campingNights + 1 })}
          className="rounded-2xl bg-[var(--surface-muted)] p-3 text-left hover:bg-forest-800/10"
        >
          <div className="text-[10px] font-bold text-[var(--ink-secondary)]">CAMP NIGHTS</div>
          <div className="text-lg font-extrabold font-mono">{board.campingNights}</div>
          <div className="text-[10px] font-bold text-emerald-600">+1 night</div>
        </button>

        <button
          type="button"
          onClick={() => saveBoard({ ...board, hikingMiles: board.hikingMiles + 1 })}
          className="rounded-2xl bg-[var(--surface-muted)] p-3 text-left hover:bg-forest-800/10"
        >
          <div className="text-[10px] font-bold text-[var(--ink-secondary)]">HIKING MI</div>
          <div className="text-lg font-extrabold font-mono">{board.hikingMiles.toFixed(1)}</div>
          <div className="text-[10px] font-bold text-gold-600">+1.0 mi</div>
        </button>

        <button
          type="button"
          onClick={() => saveBoard({ ...board, serviceHours: board.serviceHours + 1 })}
          className="rounded-2xl bg-[var(--surface-muted)] p-3 text-left hover:bg-forest-800/10"
        >
          <div className="text-[10px] font-bold text-[var(--ink-secondary)]">SERVICE HRS</div>
          <div className="text-lg font-extrabold font-mono">{board.serviceHours.toFixed(1)}</div>
          <div className="text-[10px] font-bold text-teal-600">+1.0 hr</div>
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {CHASE_RANKS.map((r) => {
          const done = r.milestones.filter(([k]) => board.completedKeys.has(k)).length
          return (
            <button
              key={r.rankId}
              type="button"
              onClick={() => setSelectedRankId(r.rankId)}
              className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                r.rankId === activeRank.rankId
                  ? 'bg-forest-800 text-white'
                  : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
              }`}
            >
              {r.emoji} {r.rankName} ({done}/{r.milestones.length})
            </button>
          )
        })}
      </div>

      <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
        {activeRank.milestones.map(([key, label]) => {
          const checked = board.completedKeys.has(key)
          return (
            <label
              key={key}
              className="flex items-center gap-2.5 rounded-xl bg-[var(--surface-muted)] px-3 py-2 text-xs cursor-pointer"
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => {
                  const next = new Set(board.completedKeys)
                  if (checked) next.delete(key)
                  else next.add(key)
                  void saveBoard({ ...board, completedKeys: next })
                }}
              />
              <span className={checked ? 'font-bold text-emerald-700 dark:text-emerald-300' : ''}>
                {label}
              </span>
            </label>
          )
        })}
      </div>
    </section>
  )
}

// ============================================================================
// 5. WAVE 10.5 — BICYFL & BALLFIELD SEASON GAME VAULT + SHAREABLE FAMILY RECAPS
// ============================================================================

interface WebSidelineGame {
  id: string
  dateIso: string
  sportCategory: string
  teamLabel: string
  opponent: string
  ourScore: number
  oppScore: number
  highlights: string
}

const GAME_CATEGORIES = [
  'BICYFL Football',
  'Chase Baseball',
  'Chase Football',
  'Aubree Softball',
  'Aubree Marching Band',
] as const

export function SidelineSeasonGameVaultWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const games = useMemo<WebSidelineGame[]>(() => {
    if (!settings.sidelineGamesJson) return []
    try {
      const arr = JSON.parse(settings.sidelineGamesJson)
      return Array.isArray(arr)
        ? arr.sort((a, b) => String(b.dateIso || '').localeCompare(String(a.dateIso || '')))
        : []
    } catch {
      return []
    }
  }, [settings.sidelineGamesJson])

  const [filterCat, setFilterCat] = useState<string>('All')
  const [showAdd, setShowAdd] = useState(false)
  const [copiedId, setCopiedId] = useState('')

  const [sportCategory, setSportCategory] = useState<string>(GAME_CATEGORIES[0])
  const [dateIso, setDateIso] = useState(todayIso())
  const [teamLabel, setTeamLabel] = useState('Birdsboro')
  const [opponent, setOpponent] = useState('')
  const [ourScore, setOurScore] = useState('')
  const [oppScore, setOppScore] = useState('')
  const [highlights, setHighlights] = useState('')

  const filtered = useMemo(
    () => (filterCat === 'All' ? games : games.filter((g) => g.sportCategory === filterCat)),
    [games, filterCat]
  )

  const record = useMemo(() => {
    let w = 0
    let l = 0
    let t = 0
    for (const g of filtered) {
      if (g.sportCategory.includes('Band') && g.ourScore === 0 && g.oppScore === 0) continue
      if (g.ourScore > g.oppScore) w++
      else if (g.ourScore < g.oppScore) l++
      else t++
    }
    return { w, l, t, label: t > 0 ? `${w}-${l}-${t}` : `${w}-${l}` }
  }, [filtered])

  const buildShareText = (g: WebSidelineGame) => {
    const emoji = g.sportCategory.includes('Football')
      ? '🏈'
      : g.sportCategory.includes('Baseball')
        ? '⚾'
        : g.sportCategory.includes('Softball')
          ? '🥎'
          : '🎺'
    const outcome =
      g.ourScore > g.oppScore ? 'FINAL — WIN!' : g.ourScore < g.oppScore ? 'FINAL' : 'FINAL — TIE'
    const lines = [
      `${emoji} ${g.sportCategory} · ${outcome} (${g.dateIso})`,
      `${g.teamLabel} ${g.ourScore} — ${g.opponent} ${g.oppScore}`,
    ]
    if (g.highlights) lines.push(`Highlights: ${g.highlights}`)
    return lines.join('\n')
  }

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 space-y-4 shadow-sm">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-forest-800 text-gold-300 flex items-center justify-center">
            <Trophy className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold">
              BICYFL &amp; Ballfield Season Game Vault
            </h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              Permanent W-L-T scorebook + 1-tap Family Game Recap for Alyssa, Mom &amp; Danny (SC)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-full bg-[var(--surface-muted)] text-xs font-extrabold font-mono">
            {games.length === 0 ? '0 Games' : `Record ${record.label}`}
          </span>
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-forest-800 text-white text-xs font-bold"
          >
            <Plus className="w-3.5 h-3.5 text-gold-300" />
            {showAdd ? 'Close' : 'Log Game'}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {['All', ...GAME_CATEGORIES].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilterCat(cat)}
            className={`px-3 py-1 rounded-full text-xs font-bold ${
              filterCat === cat
                ? 'bg-forest-800 text-white'
                : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {showAdd && (
        <div className="rounded-2xl bg-[var(--surface-muted)] p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-6 gap-2.5">
            <select
              value={sportCategory}
              onChange={(e) => setSportCategory(e.target.value)}
              className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs font-bold"
            >
              {GAME_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={dateIso}
              onChange={(e) => setDateIso(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={teamLabel}
              onChange={(e) => setTeamLabel(e.target.value)}
              placeholder="Our Team"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={opponent}
              onChange={(e) => setOpponent(e.target.value)}
              placeholder="Opponent / Event"
              className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-6 gap-2.5">
            <input
              type="number"
              value={ourScore}
              onChange={(e) => setOurScore(e.target.value)}
              placeholder="Our Score"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs font-mono"
            />
            <input
              type="number"
              value={oppScore}
              onChange={(e) => setOppScore(e.target.value)}
              placeholder="Opp Score"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs font-mono"
            />
            <input
              type="text"
              value={highlights}
              onChange={(e) => setHighlights(e.target.value)}
              placeholder="Quarter/Inning notes & player highlights..."
              className="sm:col-span-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
          </div>

          <button
            type="button"
            onClick={async () => {
              if (!opponent.trim()) return
              const rec: WebSidelineGame = {
                id: `sg-${Date.now()}`,
                dateIso: dateIso || todayIso(),
                sportCategory,
                teamLabel: teamLabel.trim() || 'Birdsboro',
                opponent: opponent.trim(),
                ourScore: Math.max(0, Number(ourScore) || 0),
                oppScore: Math.max(0, Number(oppScore) || 0),
                highlights: highlights.trim(),
              }
              await onSaveSettings({ sidelineGamesJson: JSON.stringify([rec, ...games]) })
              setOpponent('')
              setOurScore('')
              setOppScore('')
              setHighlights('')
              setShowAdd(false)
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
          >
            <Check className="w-3.5 h-3.5 text-gold-300" />
            Save Final Game
          </button>
        </div>
      )}

      {filtered.length > 0 && (
        <div className="space-y-2">
          {filtered.slice(0, 8).map((g) => (
            <div
              key={g.id}
              className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--surface-muted)] px-3.5 py-2.5 text-xs"
            >
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded-full bg-forest-800 text-gold-300 text-[10px] font-extrabold">
                    {g.sportCategory}
                  </span>
                  <span className="text-[var(--ink-secondary)]">{g.dateIso}</span>
                </div>
                <div className="font-mono font-extrabold text-sm">
                  {g.teamLabel} {g.ourScore} — {g.opponent} {g.oppScore}
                </div>
                {g.highlights && <div className="text-[var(--ink-secondary)]">{g.highlights}</div>}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={async () => {
                    const text = buildShareText(g)
                    if (navigator.share) {
                      try {
                        await navigator.share({ title: `${g.sportCategory} Recap`, text })
                        return
                      } catch {
                        // fallback to clipboard
                      }
                    }
                    await navigator.clipboard.writeText(text)
                    setCopiedId(g.id)
                    setTimeout(() => setCopiedId(''), 2000)
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-gold-500 text-forest-950 font-extrabold"
                  title="Share Family Recap"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  {copiedId === g.id ? 'Copied!' : 'Recap'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const next = games.filter((x) => x.id !== g.id)
                    await onSaveSettings({ sidelineGamesJson: JSON.stringify(next) })
                  }}
                  className="p-1.5 text-[var(--ink-secondary)] hover:text-red-500"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

// ============================================================================
// 6. WAVE 10.6 — YEAR-END TAX & ANNUAL DOSSIER ("COMMAND CENTER WRAPPED" PDF)
// ============================================================================

export function AnnualCommandDossierWebCard({ data }: { data: BootstrapData }) {
  const currentYear = new Date().getFullYear()
  const [year, setYear] = useState(currentYear)
  const [expanded, setExpanded] = useState(false)
  const [copied, setCopied] = useState(false)

  const dossier = useMemo(() => {
    const prefix = `${year}-`
    const rate =
      Number(
        data.settings.ccmaHourlyRateUsd || data.settings.hourlyPayRate || DEFAULT_HOURLY_RATE_USD
      ) || DEFAULT_HOURLY_RATE_USD

    const yearPunches = (data.timeEntries || []).filter((e) => e.date.startsWith(prefix))
    const byWeek = new Map<string, typeof yearPunches>()
    const nowMs = Date.now()
    for (const p of yearPunches) {
      const wk = mondayOfWeekIso(p.date)
      const list = byWeek.get(wk) || []
      list.push(p)
      byWeek.set(wk, list)
    }
    let regHrs = 0
    let otHrs = 0
    for (const list of byWeek.values()) {
      const hrs = decimalHours(list.reduce((s, e) => s + netWorkedSeconds(e, nowMs), 0))
      const split = splitRegularAndOvertimeHours(hrs)
      regHrs += split.regular
      otHrs += split.overtime
    }
    const workedHours = Math.round((regHrs + otHrs) * 100) / 100
    const leaveSummary = summarizeWebPaidLeaveWindow(
      data.settings.paidLeaveEntriesJson,
      `${year}-01-01`,
      `${year}-12-31`,
      rate
    )
    const totalCompHours = Math.round((workedHours + leaveSummary.totalPaidLeaveHours) * 100) / 100
    const estGrossUsd =
      Math.round((regHrs * rate + otHrs * rate * 1.5 + leaveSummary.straightTimePayUsd) * 100) / 100

    const yearShifts = data.shifts.filter((s) => s.date.startsWith(prefix))
    const distinctClinics = new Set(
      [...yearShifts.map((s) => s.clinic_id), ...yearPunches.map((p) => p.clinic_id)].filter(
        (id) => id && id !== 'admin'
      )
    )
    const reimb = summarizeReimbursementScope(data.shifts, data.settings, (d) =>
      d.startsWith(prefix)
    )

    let taxTrips = 0
    let taxMiles = 0
    const irsRate = Number(data.settings.scoutingIrsRatePerMile || 0.14) || 0.14
    try {
      const arr = data.settings.scoutingTaxTripsJson
        ? JSON.parse(data.settings.scoutingTaxTripsJson)
        : []
      if (Array.isArray(arr)) {
        for (const t of arr) {
          if (String(t?.dateIso || '').startsWith(prefix)) {
            taxTrips++
            taxMiles += Math.max(0, Number(t.roundTripMiles) || 0)
          }
        }
      }
    } catch {
      // ignore
    }
    taxMiles = Math.round(taxMiles * 10) / 10
    const taxUsd = Math.round(taxMiles * irsRate * 100) / 100

    const completedCards = data.scoutProgress.filter((s) => s.status === 'Completed').length
    const mbSessions = data.mbSessions.filter((s) => s.date.startsWith(prefix)).length
    const commLogs = (data.commissionerLogs || []).filter((l) =>
      l.contact_date.startsWith(prefix)
    ).length
    const yearJournals = data.journalEntries.filter((j) => j.entry_date.startsWith(prefix))
    const streaks = computeJournalStreaks(yearJournals)

    return {
      workedHours,
      paidLeaveHours: leaveSummary.totalPaidLeaveHours,
      totalCompHours,
      rate,
      estGrossUsd,
      shiftsCount: yearShifts.length,
      clinicsCovered: distinctClinics.size,
      reimbMiles: reimb.totalReimbMiles,
      reimbUsd: reimb.totalPayoutUsd,
      carMiles: reimb.totalActualCarMiles,
      taxTrips,
      taxMiles,
      irsRate,
      taxUsd,
      completedCards,
      mbSessions,
      commLogs,
      journalCount: yearJournals.length,
      bestStreak: streaks.bestStreak,
    }
  }, [data, year])

  const openPrintableDossier = () => {
    const win = window.open('', '_blank', 'width=920,height=820')
    if (!win) return
    win.document.write(`<!doctype html>
<html><head><title>Geist Command Center — ${year} Annual Tax & Command Dossier</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #182320; margin: 32px; }
  .banner { background: #142D21; color: #fff; padding: 20px 24px; border-radius: 14px; }
  .banner small { color: #F3CE7A; font-weight: 700; letter-spacing: 0.05em; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 18px; }
  .box { border: 1px solid #D5DDD8; border-radius: 12px; padding: 16px; background: #F8FAF8; }
  .big { font-size: 24px; font-weight: 800; color: #142D21; margin: 6px 0; }
  h3 { margin: 0; font-size: 13px; color: #142D21; text-transform: uppercase; }
  ul { margin: 8px 0 0; padding-left: 18px; font-size: 13px; line-height: 1.55; }
</style></head><body>
  <div class="banner">
    <small>GEIST COMMAND CENTER · BIRDSBORO, PA (19508)</small>
    <h1 style="margin:6px 0 4px;font-size:22px;">${year} Annual Tax, Mileage &amp; Command Dossier</h1>
    <small>Travel CCMA (${formatUsd(dossier.rate)}/hr · $0.76/mi) · Frontier District Scouting ($0.14/mi IRS Charitable)</small>
  </div>
  <div class="grid">
    <div class="box">
      <h3>1. CCMA Hours &amp; Payroll (${year})</h3>
      <div class="big">${formatUsd(dossier.estGrossUsd)}</div>
      <ul>
        <li>Worked Clinic Hours: <b>${dossier.workedHours.toFixed(2)} hrs</b></li>
        <li>Holiday / PTO / Sick Leave: <b>${dossier.paidLeaveHours.toFixed(2)} hrs</b></li>
        <li>Total Compensated Hours: <b>${dossier.totalCompHours.toFixed(2)} hrs</b></li>
        <li>Dermatology Partners Offices Covered: <b>${dossier.clinicsCovered} of 51</b> (${dossier.shiftsCount} shifts)</li>
      </ul>
    </div>
    <div class="box">
      <h3>2. Work Mileage Reimbursement ($0.76/mi)</h3>
      <div class="big">${formatUsd(dossier.reimbUsd)}</div>
      <ul>
        <li>Reimbursable Travel Miles: <b>${dossier.reimbMiles.toFixed(1)} mi</b> (after -6.9 mi rule)</li>
        <li>Actual Car Miles Driven: <b>${dossier.carMiles.toFixed(1)} mi</b></li>
        <li>Local $0.00 Rule Enforced: Pottstown, Douglassville, Exeter, Wyomissing, West Lawn</li>
      </ul>
    </div>
    <div class="box">
      <h3>3. IRS Scouting Volunteer Tax Log ($0.14/mi)</h3>
      <div class="big">${formatUsd(dossier.taxUsd)}</div>
      <ul>
        <li>Charitable Volunteer Miles: <b>${dossier.taxMiles.toFixed(1)} mi</b> (${dossier.taxTrips} trips)</li>
        <li>Organization: Scouting America — Hawk Mountain Council #528</li>
        <li>Roles: Frontier District Unit Commissioner, Roundtable &amp; Merit Badge Counselor</li>
      </ul>
    </div>
    <div class="box">
      <h3>4. Frontier Scouting &amp; Anchor Reflections</h3>
      <div class="big">${dossier.completedCards} Blue Cards · ${dossier.journalCount} Anchors</div>
      <ul>
        <li>Merit Badge Counseling Sessions: <b>${dossier.mbSessions}</b></li>
        <li>Frontier Unit Commissioner Touchpoints: <b>${dossier.commLogs}</b></li>
        <li>Best Anchor Reflection Streak: <b>${dossier.bestStreak} days</b></li>
      </ul>
    </div>
  </div>
  <script>window.onload = () => window.print();</script>
</body></html>`)
    win.document.close()
  }

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 space-y-4 shadow-sm">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-forest-800 text-gold-300 flex items-center justify-center">
            <FileText className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold">
              {year} Tax &amp; Annual Command Dossier (&ldquo;Wrapped&rdquo;)
            </h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              1-tap printable PDF: CCMA wages ($21.96/hr), $0.76/mi work mileage, $0.14/mi IRS Scouting tax &amp; milestones
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--surface-muted)] text-xs font-bold"
        >
          <span>{year} PDF</span>
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {expanded && (
        <div className="space-y-4 pt-1">
          <div className="inline-flex p-1 rounded-xl bg-[var(--surface-muted)] text-xs">
            {[currentYear - 1, currentYear, currentYear + 1].map((y) => (
              <button
                key={y}
                type="button"
                onClick={() => setYear(y)}
                className={`px-3 py-1 rounded-lg font-bold ${
                  year === y ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
                }`}
              >
                {y}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5">
              <div className="text-[10px] font-bold text-[var(--ink-secondary)]">CCMA HOURS &amp; PAY</div>
              <div className="text-lg font-extrabold font-mono">{dossier.totalCompHours.toFixed(1)}h</div>
              <div className="text-[11px] text-[var(--ink-secondary)]">
                {formatUsd(dossier.estGrossUsd)} · {dossier.clinicsCovered}/51 clinics
              </div>
            </div>

            <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5">
              <div className="text-[10px] font-bold text-[var(--ink-secondary)]">WORK REIMB ($0.76)</div>
              <div className="text-lg font-extrabold font-mono text-emerald-600 dark:text-emerald-400">
                {formatUsd(dossier.reimbUsd)}
              </div>
              <div className="text-[11px] text-[var(--ink-secondary)]">{dossier.reimbMiles.toFixed(1)} reimb mi</div>
            </div>

            <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5">
              <div className="text-[10px] font-bold text-[var(--ink-secondary)]">IRS SCOUTING ($0.14)</div>
              <div className="text-lg font-extrabold font-mono text-gold-600 dark:text-gold-300">
                {formatUsd(dossier.taxUsd)}
              </div>
              <div className="text-[11px] text-[var(--ink-secondary)]">
                {dossier.taxMiles.toFixed(1)} mi · {dossier.taxTrips} trips
              </div>
            </div>

            <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5">
              <div className="text-[10px] font-bold text-[var(--ink-secondary)]">SCOUT &amp; ANCHOR</div>
              <div className="text-lg font-extrabold font-mono">
                {dossier.completedCards} Cards
              </div>
              <div className="text-[11px] text-[var(--ink-secondary)]">
                {dossier.journalCount} Anchors (Best {dossier.bestStreak}d)
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={openPrintableDossier}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-extrabold"
            >
              <Printer className="w-4 h-4 text-gold-300" />
              Print / Save {year} PDF Dossier
            </button>

            <button
              type="button"
              onClick={async () => {
                const summary = [
                  `Geist Command Center — ${year} Annual Dossier`,
                  `• CCMA Hours: ${dossier.workedHours}h worked + ${dossier.paidLeaveHours}h leave = ${dossier.totalCompHours}h (${formatUsd(dossier.estGrossUsd)})`,
                  `• Work Mileage ($0.76/mi): ${dossier.reimbMiles} reimb mi = ${formatUsd(dossier.reimbUsd)} (${dossier.carMiles} car mi)`,
                  `• IRS Scouting Mileage ($0.14/mi): ${dossier.taxMiles} mi (${dossier.taxTrips} trips) = ${formatUsd(dossier.taxUsd)}`,
                  `• Scouting & Anchor: ${dossier.completedCards} Blue Cards, ${dossier.commLogs} Frontier UC logs, ${dossier.journalCount} Anchor entries`,
                ].join('\n')
                await navigator.clipboard.writeText(summary)
                setCopied(true)
                setTimeout(() => setCopied(false), 2000)
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl border border-[var(--border-subtle)] text-xs font-bold"
            >
              <ClipboardCopy className="w-3.5 h-3.5" />
              {copied ? 'Copied!' : 'Copy Summary'}
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

// ============================================================================
// 7. WAVE 10.7 — CLINIC-FLOOR & TRAIL STEP LOG + 60s MERIT BADGE FITNESS TIMER
// ============================================================================

interface WebStepEntry {
  id: string
  dateIso: string
  steps: number
  contextTag: string
}

const FITNESS_PRESETS = [
  { id: 'pushups-60s', title: '60s Push-Ups Test', badge: 'Personal Fitness Req 7', countdown: 60, unit: 'reps' },
  { id: 'curlups-60s', title: '60s Sit-Ups / Curl-Ups', badge: 'Personal Fitness Req 7', countdown: 60, unit: 'reps' },
  { id: 'pullups', title: 'Pull-Ups Max Set', badge: 'Personal Fitness / Athletics', countdown: 0, unit: 'reps' },
  { id: 'mile-run', 'title': '1-Mile Run / Walk Stopwatch', badge: 'Personal Fitness Req 7', countdown: 0, unit: 'laps' },
] as const

export function ClinicTrailStepAndFitnessWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const [expanded, setExpanded] = useState(false)
  const [mode, setMode] = useState<'steps' | 'timer'>('steps')

  const entries = useMemo<WebStepEntry[]>(() => {
    if (!settings.wellnessStepsJson) return []
    try {
      const arr = JSON.parse(settings.wellnessStepsJson)
      return Array.isArray(arr)
        ? arr
            .filter((x) => Number(x?.steps) > 0)
            .sort((a, b) => String(b.dateIso || '').localeCompare(String(a.dateIso || '')))
        : []
    } catch {
      return []
    }
  }, [settings.wellnessStepsJson])

  const today = todayIso()
  const todaySteps = entries.filter((e) => e.dateIso === today).reduce((s, e) => s + e.steps, 0)
  const stepsToMi = (st: number) => (st / 2150).toFixed(2)

  const [stepsInput, setStepsInput] = useState('')
  const [contextTag, setContextTag] = useState('Clinic Floor')

  const [presetId, setPresetId] = useState<string>(FITNESS_PRESETS[0].id)
  const activePreset = FITNESS_PRESETS.find((p) => p.id === presetId) || FITNESS_PRESETS[0]
  const [running, setRunning] = useState(false)
  const [seconds, setSeconds] = useState<number>(activePreset.countdown)
  const [reps, setReps] = useState(0)

  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => {
      setSeconds((prev) => {
        if (activePreset.countdown > 0) {
          if (prev <= 1) {
            setRunning(false)
            return 0
          }
          return prev - 1
        }
        return prev + 1
      })
    }, 1000)
    return () => window.clearInterval(id)
  }, [running, activePreset.countdown])

  const mm = String(Math.floor(seconds / 60)).padStart(2, '0')
  const ss = String(seconds % 60).padStart(2, '0')

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 space-y-4 shadow-sm">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-forest-800 text-gold-300 flex items-center justify-center">
            <Activity className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold">
              Clinic-Floor &amp; Trail Steps + 60s MB Fitness Timer
            </h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              Daily movement miles + Scouting Personal Fitness &amp; Athletics 60-second benchmark timer
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--surface-muted)] text-xs font-bold"
        >
          <span>{todaySteps > 0 ? `${todaySteps.toLocaleString()} steps` : '60s Timer'}</span>
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {expanded && (
        <div className="space-y-4 pt-1">
          <div className="inline-flex p-1 rounded-xl bg-[var(--surface-muted)] text-xs">
            <button
              type="button"
              onClick={() => setMode('steps')}
              className={`px-3 py-1.5 rounded-lg font-bold ${
                mode === 'steps' ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
              }`}
            >
              Clinic &amp; Trail Steps
            </button>
            <button
              type="button"
              onClick={() => setMode('timer')}
              className={`px-3 py-1.5 rounded-lg font-bold ${
                mode === 'timer' ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
              }`}
            >
              60s MB Fitness Timer
            </button>
          </div>

          {mode === 'steps' ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5">
                  <div className="text-[10px] font-bold text-[var(--ink-secondary)]">TODAY&apos;S STEPS</div>
                  <div className="text-xl font-extrabold font-mono">{todaySteps.toLocaleString()}</div>
                  <div className="text-xs text-[var(--ink-secondary)]">~{stepsToMi(todaySteps)} mi walked</div>
                </div>
                <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5">
                  <div className="text-[10px] font-bold text-[var(--ink-secondary)]">ALL LOGGED STEPS</div>
                  <div className="text-xl font-extrabold font-mono">
                    {entries.reduce((s, e) => s + e.steps, 0).toLocaleString()}
                  </div>
                  <div className="text-xs text-emerald-600 font-bold">
                    ~{stepsToMi(entries.reduce((s, e) => s + e.steps, 0))} mi total
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={contextTag}
                  onChange={(e) => setContextTag(e.target.value)}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs font-bold"
                >
                  <option value="Clinic Floor">Clinic Floor</option>
                  <option value="Scout Trail">Scout Trail</option>
                  <option value="Daily Total">Daily Total</option>
                </select>
                <input
                  type="number"
                  value={stepsInput}
                  onChange={(e) => setStepsInput(e.target.value)}
                  placeholder="Steps (from Pixel Watch / Fitbit)"
                  className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const st = Math.max(0, Math.floor(Number(stepsInput) || 0))
                    if (st <= 0) return
                    const rec: WebStepEntry = {
                      id: `ws-${Date.now()}`,
                      dateIso: today,
                      steps: st,
                      contextTag,
                    }
                    await onSaveSettings({ wellnessStepsJson: JSON.stringify([rec, ...entries]) })
                    setStepsInput('')
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
                >
                  <Footprints className="w-3.5 h-3.5 text-gold-300" />
                  Log Steps
                </button>
              </div>

              {entries.length > 0 && (
                <div className="space-y-1.5">
                  {entries.slice(0, 5).map((e) => (
                    <div
                      key={e.id}
                      className="flex items-center justify-between rounded-xl bg-[var(--surface-muted)] px-3 py-2 text-xs"
                    >
                      <span>
                        <strong>{e.contextTag}</strong> · {e.dateIso} ·{' '}
                        <span className="font-mono font-bold">{e.steps.toLocaleString()}</span> ({stepsToMi(e.steps)} mi)
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          const next = entries.filter((x) => x.id !== e.id)
                          await onSaveSettings({ wellnessStepsJson: JSON.stringify(next) })
                        }}
                        className="p-1 text-[var(--ink-secondary)] hover:text-red-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {FITNESS_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setRunning(false)
                      setPresetId(p.id)
                      setSeconds(p.countdown)
                      setReps(0)
                    }}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold ${
                      p.id === activePreset.id
                        ? 'bg-gold-500 text-forest-950'
                        : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    {p.title}
                  </button>
                ))}
              </div>

              <div className="rounded-3xl bg-forest-900 text-white p-5 space-y-4 text-center">
                <div className="text-xs font-extrabold text-gold-300">
                  {activePreset.title} · {activePreset.badge}
                </div>
                <div className="flex items-center justify-around">
                  <div>
                    <div className="text-3xl font-extrabold font-mono">
                      {mm}:{ss}
                    </div>
                    <div className="text-[10px] text-emerald-200 uppercase">
                      {activePreset.countdown > 0 ? 'Countdown' : 'Stopwatch'}
                    </div>
                  </div>
                  <div>
                    <div className="text-3xl font-extrabold font-mono text-gold-400">{reps}</div>
                    <div className="text-[10px] text-emerald-200 uppercase">{activePreset.unit}</div>
                  </div>
                </div>
                <div className="flex items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (!running && activePreset.countdown > 0 && seconds === 0) {
                        setSeconds(activePreset.countdown)
                      }
                      setRunning((v) => !v)
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gold-500 text-forest-950 text-xs font-extrabold"
                  >
                    {running ? <Timer className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {running ? 'Pause' : 'Start'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setReps((r) => r + 1)}
                    className="px-4 py-2 rounded-full bg-emerald-500 text-forest-950 text-xs font-extrabold"
                  >
                    +1 Rep
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRunning(false)
                      setSeconds(activePreset.countdown)
                      setReps(0)
                    }}
                    className="p-2 rounded-full bg-white/10 hover:bg-white/20"
                    title="Reset"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
