import { useMemo, useState } from 'react'
import {
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Compass,
  Copy,
  Gamepad2,
  Plus,
  RefreshCw,
  ShoppingCart,
  Sparkles,
  Stethoscope,
  Trash2,
  Utensils,
  Wrench,
} from 'lucide-react'
import type {
  Clinic,
  CommissionerLog,
  FamilyItem,
  JournalEntry,
  Shift,
  Vehicle,
} from '../types'
import {
  getDayOfWeek,
  parseLocalDate,
  toIsoDate,
  todayIso,
} from '../utils/date'

function cleanV53Token(raw: string): string {
  return raw.replace(/\|/g, '/').replace(/;;/g, ';').replace(/[\r\n]/g, ' ').trim()
}

function addDaysIso(baseIso: string, delta: number): string {
  const d = parseLocalDate(baseIso)
  d.setDate(d.getDate() + delta)
  return toIsoDate(d)
}

function currentMondayIso(refIso: string = todayIso()): string {
  const dow = getDayOfWeek(refIso) // 0=Sun..6=Sat
  return dow === 0 ? addDaysIso(refIso, -6) : addDaysIso(refIso, -(dow - 1))
}

function CollapsibleV53Card({
  title,
  subtitle,
  badge,
  defaultOpen = false,
  children,
}: {
  title: string
  subtitle: string
  badge: string
  defaultOpen?: boolean
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className="surface-card rounded-3xl overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-3 text-left hover:bg-[var(--surface-muted)]/50 transition-colors"
      >
        <div className="min-w-0">
          <h3 className="text-sm sm:text-base font-extrabold text-[var(--ink-primary)] truncate">
            {title}
          </h3>
          <p className="text-xs text-[var(--ink-secondary)] mt-0.5 line-clamp-1">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="px-2.5 py-1 rounded-full bg-forest-800 text-gold-300 text-[11px] font-bold">
            {badge}
          </span>
          <span className="w-7 h-7 rounded-full bg-[var(--surface-muted)] flex items-center justify-center text-[var(--ink-secondary)]">
            {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </div>
      </button>
      {open && (
        <div className="px-5 sm:px-6 pb-6 pt-4 border-t border-[var(--border-subtle)] space-y-4">
          {children}
        </div>
      )}
    </section>
  )
}

// ============================================================================
// 1. WORK SECTION: PER-CLINIC PROVIDER TRAY & ROOMING PREFERENCES (ZERO-PHI)
// ============================================================================

const PROVIDER_PREFS_KEY = 'v53ProviderTrayPrefs'

interface ProviderTrayWire {
  id: string
  clinicId: string
  providerName: string
  gloveSize: string
  trayNotes: string
  cryoNotes: string
  roomingNotes: string
}

const TRAY_PRESETS: [string, string][] = [
  [
    'Shave Biopsy',
    'Dermablade / #15 blade, 1% lidocaine w/ epi (30g), aluminum chloride, sterile Q-tips, petrolatum + bandage',
  ],
  [
    'Punch Biopsy',
    '3mm/4mm punch, 1% lidocaine w/ epi, iris scissors, Adson pickups, 4-0/5-0 nylon + needle driver',
  ],
  [
    'Standard Excision',
    'Sterile drape, #15 blade, undermining scissors, electrocautery/hyfrecator ready, deep absorbable + top nylon',
  ],
  [
    'Full-Body & Cryo',
    'Paper gown ready, dermatoscope wiped, LN2 cryo canister topped off, biopsy tray on standby',
  ],
]

function parseProviderPrefs(raw?: string): ProviderTrayWire[] {
  if (!raw) return []
  return raw
    .split(';;')
    .map((row) => {
      const p = row.split('|')
      if (p.length < 7 || !p[2]?.trim()) return null
      return {
        id: p[0] || crypto.randomUUID(),
        clinicId: p[1] || 'exeter',
        providerName: p[2],
        gloveSize: p[3] || '7.0 / Med',
        trayNotes: p[4] || '',
        cryoNotes: p[5] || '',
        roomingNotes: p[6] || '',
      }
    })
    .filter((x): x is ProviderTrayWire => x !== null)
}

function encodeProviderPrefs(items: ProviderTrayWire[]): string {
  return items
    .map((i) =>
      [
        cleanV53Token(i.id),
        cleanV53Token(i.clinicId),
        cleanV53Token(i.providerName),
        cleanV53Token(i.gloveSize),
        cleanV53Token(i.trayNotes),
        cleanV53Token(i.cryoNotes),
        cleanV53Token(i.roomingNotes),
      ].join('|')
    )
    .join(';;')
}

export function ProviderTrayAndRoomingPrefsWebCard({
  clinics,
  settings,
  onSaveSettings,
}: {
  clinics: Clinic[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const allPrefs = useMemo(() => parseProviderPrefs(settings[PROVIDER_PREFS_KEY]), [settings])
  const [clinicFilter, setClinicFilter] = useState('all')
  const [clinicId, setClinicId] = useState(clinics[0]?.id || 'exeter')
  const [providerName, setProviderName] = useState('')
  const [gloveSize, setGloveSize] = useState('7.0 / Med')
  const [trayNotes, setTrayNotes] = useState(TRAY_PRESETS[0][1])
  const [cryoNotes, setCryoNotes] = useState('')
  const [roomingNotes, setRoomingNotes] = useState('')

  const clinicMap = useMemo(
    () => Object.fromEntries(clinics.map((c) => [c.id, c])),
    [clinics]
  )
  const visible = useMemo(
    () => (clinicFilter === 'all' ? allPrefs : allPrefs.filter((p) => p.clinicId === clinicFilter)),
    [allPrefs, clinicFilter]
  )

  return (
    <CollapsibleV53Card
      title="Provider Tray & Rooming Preferences (100% Zero-PHI)"
      subtitle="Save glove sizes, biopsy/excision tray setups, LN2/pathology bottle quirks & rooming flow per office across all 51 clinics"
      badge={`${allPrefs.length} Saved`}
      defaultOpen={false}
    >
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
        <select
          value={clinicId}
          onChange={(e) => setClinicId(e.target.value)}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs font-semibold"
        >
          {clinics.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <input
          type="text"
          value={providerName}
          onChange={(e) => setProviderName(e.target.value)}
          placeholder="Provider (MD / DO / PA-C / NP)"
          className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
        />
        <input
          type="text"
          value={gloveSize}
          onChange={(e) => setGloveSize(e.target.value)}
          placeholder="Glove Size"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {TRAY_PRESETS.map(([lbl, preset]) => (
          <button
            key={lbl}
            type="button"
            onClick={() => setTrayNotes(preset)}
            className={`px-3 py-1 rounded-full text-xs font-bold border ${
              trayNotes === preset
                ? 'bg-forest-800 text-white border-forest-800'
                : 'border-[var(--border-subtle)]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      <textarea
        rows={2}
        value={trayNotes}
        onChange={(e) => setTrayNotes(e.target.value)}
        placeholder="Biopsy / Excision Tray Setup"
        className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <input
          type="text"
          value={cryoNotes}
          onChange={(e) => setCryoNotes(e.target.value)}
          placeholder="LN2 Cryo / Pathology Bottle Quirks"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
        />
        <input
          type="text"
          value={roomingNotes}
          onChange={(e) => setRoomingNotes(e.target.value)}
          placeholder="Rooming Flow (Gown / Dermoscopy / Photos)"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={async () => {
            if (!providerName.trim()) return
            const created: ProviderTrayWire = {
              id: crypto.randomUUID(),
              clinicId,
              providerName: providerName.trim(),
              gloveSize: gloveSize.trim() || 'Med',
              trayNotes: trayNotes.trim(),
              cryoNotes: cryoNotes.trim(),
              roomingNotes: roomingNotes.trim(),
            }
            await onSaveSettings({
              [PROVIDER_PREFS_KEY]: encodeProviderPrefs([created, ...allPrefs]),
            })
            setProviderName('')
            setCryoNotes('')
            setRoomingNotes('')
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-forest-800 text-white text-xs font-extrabold"
        >
          <Stethoscope className="w-3.5 h-3.5 text-gold-300" />
          Save Provider Card
        </button>

        <select
          value={clinicFilter}
          onChange={(e) => setClinicFilter(e.target.value)}
          className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs font-semibold"
        >
          <option value="all">Filter: All Saved Offices ({allPrefs.length})</option>
          {clinics.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {visible.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {visible.map((p) => (
            <div key={p.id} className="rounded-2xl surface-muted p-3.5 space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold">
                  {p.providerName} · {clinicMap[p.clinicId]?.name || p.clinicId}
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-full bg-forest-800 text-gold-300 text-[10px] font-bold">
                    Gloves {p.gloveSize}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onSaveSettings({
                        [PROVIDER_PREFS_KEY]: encodeProviderPrefs(
                          allPrefs.filter((x) => x.id !== p.id)
                        ),
                      })
                    }
                    className="p-1 text-[var(--ink-secondary)] hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              {p.trayNotes && <div><strong>Tray:</strong> {p.trayNotes}</div>}
              {p.cryoNotes && (
                <div className="text-[var(--ink-secondary)]">
                  <strong>LN2 / Path:</strong> {p.cryoNotes}
                </div>
              )}
              {p.roomingNotes && (
                <div className="text-[var(--ink-secondary)]">
                  <strong>Rooming:</strong> {p.roomingNotes}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </CollapsibleV53Card>
  )
}

// ============================================================================
// 2. FAMILY (HOME & LISTS): BUSY-NIGHT DINNER & SHARED GROCERY RUN BOARD
// ============================================================================

const DINNERS_KEY = 'v53WeeklyDinnerPlan'
const GROCERIES_KEY = 'v53SharedGroceryList'

interface GroceryWire {
  id: string
  title: string
  category: string
  storeTag: string
  completed: boolean
}

function parseMealMap(raw?: string): Record<string, string> {
  if (!raw) return {}
  const out: Record<string, string> = {}
  for (const row of raw.split(';;')) {
    const p = row.split('|')
    if (p.length >= 2 && p[0] && p[1]) {
      out[p[0].trim()] = p[1].trim()
    }
  }
  return out
}

function encodeMealMap(map: Record<string, string>): string {
  return Object.entries(map)
    .filter(([k, v]) => k && v.trim())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${cleanV53Token(k)}|${cleanV53Token(v)}`)
    .join(';;')
}

function parseGroceries(raw?: string): GroceryWire[] {
  if (!raw) return []
  return raw
    .split(';;')
    .map((row) => {
      const p = row.split('|')
      if (p.length < 5 || !p[1]?.trim()) return null
      return {
        id: p[0] || crypto.randomUUID(),
        title: p[1],
        category: p[2] || 'Produce & Meat',
        storeTag: p[3] || 'Giant',
        completed: p[4] === '1' || p[4] === 'true',
      }
    })
    .filter((x): x is GroceryWire => x !== null)
}

function encodeGroceries(items: GroceryWire[]): string {
  return items
    .map((g) =>
      [
        cleanV53Token(g.id),
        cleanV53Token(g.title),
        cleanV53Token(g.category),
        cleanV53Token(g.storeTag),
        g.completed ? '1' : '0',
      ].join('|')
    )
    .join(';;')
}

export function BusyNightDinnerAndSharedGroceryWebCard({
  shifts,
  clinics,
  familyItems,
  settings,
  onSaveSettings,
}: {
  shifts: Shift[]
  clinics: Clinic[]
  familyItems: FamilyItem[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const [subView, setSubView] = useState<'dinners' | 'groceries'>('dinners')
  const [groceryTitle, setGroceryTitle] = useState('')
  const [groceryCategory, setGroceryCategory] = useState('Produce & Meat')
  const [groceryStore, setGroceryStore] = useState('Giant')

  const savedMeals = useMemo(() => parseMealMap(settings[DINNERS_KEY]), [settings])
  const groceries = useMemo(() => parseGroceries(settings[GROCERIES_KEY]), [settings])
  const [mealEdits, setMealEdits] = useState<Record<string, string>>({})

  const dinnerBoard = useMemo(() => {
    const monIso = currentMondayIso()
    const clinicMap = Object.fromEntries(clinics.map((c) => [c.id, c]))
    const shiftByDate = Object.fromEntries(shifts.map((s) => [s.date, s]))
    const dayShorts = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

    return Array.from({ length: 7 }, (_, i) => {
      const iso = addDaysIso(monIso, i)
      const dow = getDayOfWeek(iso)
      const shift = shiftByDate[iso]
      const clinic = shift ? clinicMap[shift.clinic_id] : undefined
      const dayFam = familyItems.filter((f) => !f.completed && f.due_date === iso)

      const reasons: string[] = []
      if (dow === 3) reasons.push('Frontier Roundtable')
      if (dow === 4) reasons.push('Scouts Night')
      if (shift && (shift.round_trip_miles >= 60 || shift.end_time >= '17:00')) {
        reasons.push(`Long Float (${clinic?.name || shift.clinic_id})`)
      }
      if (dayFam.length > 0) {
        reasons.push(dayFam.slice(0, 2).map((f) => f.title).join(' + '))
      }

      const isBusy = reasons.length > 0
      const recStyle =
        dow === 5
          ? 'Rest Night / Pizza'
          : dow === 0
            ? 'Sunday Family Dinner'
            : isBusy
              ? '⚡ Crockpot / 20-Min Quick'
              : '🏡 Home Cook Night'

      return {
        dateIso: iso,
        dayShort: dayShorts[dow],
        isBusy,
        reason: reasons.join(' · ') || 'Open evening in Birdsboro',
        recStyle,
        savedMeal: savedMeals[iso] || '',
      }
    })
  }, [clinics, familyItems, savedMeals, shifts])

  const openGroceries = groceries.filter((g) => !g.completed).length
  const busyCount = dinnerBoard.filter((d) => d.isBusy).length

  return (
    <CollapsibleV53Card
      title="Busy-Night Dinner & Shared Grocery Run Board"
      subtitle="Synced between Pixel & Alyssa's iPhone 15 Plus — flags busy Roundtable, Scouts, float & ballfield nights"
      badge={`${busyCount} Busy · ${openGroceries} Grocery`}
      defaultOpen={true}
    >
      <div className="inline-flex p-1 rounded-2xl surface-muted gap-1">
        <button
          type="button"
          onClick={() => setSubView('dinners')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold ${
            subView === 'dinners' ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
          }`}
        >
          <Utensils className="w-3.5 h-3.5" />
          Mon–Sun Dinners
        </button>
        <button
          type="button"
          onClick={() => setSubView('groceries')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold ${
            subView === 'groceries' ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
          }`}
        >
          <ShoppingCart className="w-3.5 h-3.5" />
          Shared Grocery Run ({openGroceries})
        </button>
      </div>

      {subView === 'dinners' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {dinnerBoard.map((night) => {
            const val = mealEdits[night.dateIso] ?? night.savedMeal
            return (
              <div key={night.dateIso} className="rounded-2xl surface-muted p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold">
                    {night.dayShort} ({night.dateIso.slice(5)})
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      night.isBusy
                        ? 'bg-forest-800 text-gold-300'
                        : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    {night.recStyle}
                  </span>
                </div>
                <div className="text-[11px] text-[var(--ink-secondary)]">{night.reason}</div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={val}
                    onChange={(e) =>
                      setMealEdits((prev) => ({ ...prev, [night.dateIso]: e.target.value }))
                    }
                    onBlur={async () => {
                      if (val.trim() === night.savedMeal) return
                      const next = { ...savedMeals }
                      if (!val.trim()) delete next[night.dateIso]
                      else next[night.dateIso] = val.trim()
                      await onSaveSettings({ [DINNERS_KEY]: encodeMealMap(next) })
                    }}
                    placeholder="Planned dinner (e.g. Crockpot Taco Bowls)..."
                    className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
                  />
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {['Giant', "Redner's", 'Weis', 'Walmart', 'Target'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setGroceryStore(st)}
                className={`px-3 py-1 rounded-full text-xs font-bold ${
                  groceryStore === st ? 'bg-forest-800 text-white' : 'surface-muted'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input
              type="text"
              value={groceryTitle}
              onChange={(e) => setGroceryTitle(e.target.value)}
              placeholder="Add grocery or household item..."
              className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
            <select
              value={groceryCategory}
              onChange={(e) => setGroceryCategory(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            >
              {['Produce & Meat', 'Crockpot & Pantry', 'Kids & Lunches', 'Household'].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={async () => {
                if (!groceryTitle.trim()) return
                const created: GroceryWire = {
                  id: crypto.randomUUID(),
                  title: groceryTitle.trim(),
                  category: groceryCategory,
                  storeTag: groceryStore,
                  completed: false,
                }
                await onSaveSettings({
                  [GROCERIES_KEY]: encodeGroceries([created, ...groceries]),
                })
                setGroceryTitle('')
              }}
              className="rounded-xl bg-forest-800 text-white text-xs font-extrabold px-4 py-2"
            >
              + Add Item
            </button>
          </div>

          {groceries.length > 0 && (
            <div className="space-y-1.5">
              {groceries.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl surface-muted px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <label className="inline-flex items-center gap-2.5 cursor-pointer flex-1">
                    <input
                      type="checkbox"
                      checked={item.completed}
                      onChange={() =>
                        onSaveSettings({
                          [GROCERIES_KEY]: encodeGroceries(
                            groceries.map((g) =>
                              g.id === item.id ? { ...g, completed: !g.completed } : g
                            )
                          ),
                        })
                      }
                    />
                    <span className={item.completed ? 'line-through opacity-60' : 'font-bold'}>
                      {item.title}
                    </span>
                    <span className="text-[11px] text-[var(--ink-secondary)]">
                      {item.storeTag} · {item.category}
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      onSaveSettings({
                        [GROCERIES_KEY]: encodeGroceries(groceries.filter((g) => g.id !== item.id)),
                      })
                    }
                    className="p-1 text-[var(--ink-secondary)] hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </CollapsibleV53Card>
  )
}

// ============================================================================
// 3. DRIVING SECTION: PA STATE INSPECTION / REG RADAR & SERVICE PACE PREDICTOR
// ============================================================================

const PA_COMPLIANCE_KEY = 'v53PaKiaCompliance'
const MAJOR_MILESTONES = [30000, 60000, 75000, 90000, 100000, 120000, 150000, 180000, 200000]

interface KiaComplianceWire {
  vehicleId: string
  inspectionYm: string
  registrationYm: string
  weeklyMiles: number
  regValidFromIso: string
  regExpiresIso: string
  insuranceCarrierCycle: string
  insuranceEffectiveIso: string
  insuranceSixMonthExpiresIso: string
  nextGreaseOilDueDateIso: string
}

export function parseKiaCompliance(raw?: string): Record<string, KiaComplianceWire> {
  if (!raw) return {}
  const out: Record<string, KiaComplianceWire> = {}
  for (const row of raw.split(';;')) {
    const p = row.split('|')
    if (p.length >= 4 && p[0]) {
      const vid = p[0]
      const is2023 = vid === 'kia-2023'
      out[vid] = {
        vehicleId: vid,
        inspectionYm: p[1] || (is2023 ? '2027-10' : ''),
        registrationYm: p[2] || (is2023 ? '2027-09' : ''),
        weeklyMiles: Math.min(2500, Math.max(25, Number.parseInt(p[3], 10) || (is2023 ? 310 : 140))),
        regValidFromIso: p[4] || (is2023 ? '2026-10-09' : ''),
        regExpiresIso: p[5] || (is2023 ? '2027-09-30' : ''),
        insuranceCarrierCycle: p[6] || (is2023 ? 'State Farm (Monthly)' : ''),
        insuranceEffectiveIso: p[7] || (is2023 ? '2026-08-28' : ''),
        insuranceSixMonthExpiresIso: p[8] || (is2023 ? '2027-02-28' : ''),
        nextGreaseOilDueDateIso: (p[9] || '').trim(),
      }
    }
  }
  return out
}

function encodeKiaCompliance(map: Record<string, KiaComplianceWire>): string {
  return Object.values(map)
    .map((c) =>
      [
        cleanV53Token(c.vehicleId),
        cleanV53Token(c.inspectionYm),
        cleanV53Token(c.registrationYm),
        String(c.weeklyMiles),
        cleanV53Token(c.regValidFromIso),
        cleanV53Token(c.regExpiresIso),
        cleanV53Token(c.insuranceCarrierCycle),
        cleanV53Token(c.insuranceEffectiveIso),
        cleanV53Token(c.insuranceSixMonthExpiresIso),
        cleanV53Token(c.nextGreaseOilDueDateIso),
      ].join('|')
    )
    .join(';;')
}

export function PaInspectionAndMilestonePaceWebCard({
  vehicles,
  shifts,
  activeVehicleId,
  settings,
  onSaveSettings,
  onUpdateVehicle,
}: {
  vehicles: Vehicle[]
  shifts: Shift[]
  activeVehicleId: string
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
  onUpdateVehicle?: (id: string, patch: Partial<Vehicle>) => Promise<void>
}) {
  const configs = useMemo(() => parseKiaCompliance(settings[PA_COMPLIANCE_KEY]), [settings])

  const predictions = useMemo(() => {
    const today = todayIso()
    const windowStart = addDaysIso(today, -27)
    const nowYear = Number(today.slice(0, 4))
    const nowMonth = Number(today.slice(5, 7))
    const todayMs = parseLocalDate(today).getTime()

    return vehicles.map((v) => {
      const is2023 = v.id === 'kia-2023'
      const cfg = configs[v.id]
      const miles28d = shifts
        .filter((s) => s.vehicle_id === v.id && s.date >= windowStart && s.date <= today)
        .reduce((sum, s) => sum + s.round_trip_miles, 0)
      const measuredWeekly =
        miles28d >= 40 ? Math.ceil(miles28d / 4) : v.id.includes('2016') ? 140 : 310
      const weeklyPace = Math.max(25, cfg?.weeklyMiles || measuredWeekly)

      const defaultYm = is2023
        ? '2027-10'
        : v.inspection_due && /^20\d{2}-\d{2}/.test(v.inspection_due)
          ? v.inspection_due.slice(0, 7)
          : `${nowYear + 1}-04`
      const inspYm =
        cfg?.inspectionYm && /^20\d{2}-\d{2}$/.test(cfg.inspectionYm) ? cfg.inspectionYm : defaultYm

      const regValidFrom = cfg?.regValidFromIso || (is2023 ? '2026-10-09' : '')
      const regExpires = cfg?.regExpiresIso || (is2023 ? '2027-09-30' : '')
      const regYm =
        (cfg?.registrationYm && /^20\d{2}-\d{2}$/.test(cfg.registrationYm) && cfg.registrationYm) ||
        (regExpires && /^20\d{2}-\d{2}/.test(regExpires) ? regExpires.slice(0, 7) : defaultYm)

      const [iy, im] = inspYm.split('-').map(Number)
      const monthsLeft = (iy - nowYear) * 12 + (im - nowMonth)
      const inspBadge =
        monthsLeft < 0
          ? `OVERDUE (${inspYm})`
          : monthsLeft === 0
            ? 'DUE THIS MONTH'
            : monthsLeft === 1
              ? 'Due Next Month'
              : `In ${monthsLeft} mo (${inspYm})`

      const regWindowLabel =
        regValidFrom && regExpires
          ? `Valid ${regValidFrom} → ${regExpires}`
          : regExpires
            ? `Expires ${regExpires}`
            : regYm

      const insCarrier = cfg?.insuranceCarrierCycle || (is2023 ? 'State Farm (Monthly)' : 'State Farm')
      const insEff = cfg?.insuranceEffectiveIso || (is2023 ? '2026-08-28' : '')
      const insExp = cfg?.insuranceSixMonthExpiresIso || (is2023 ? '2027-02-28' : '')
      const insDaysLeft = insExp
        ? Math.round((parseLocalDate(insExp).getTime() - todayMs) / 86400000)
        : null
      const insSummary =
        insEff && insExp
          ? `${insCarrier} · 6-Mo Term ${insEff} → ${insExp}${insDaysLeft !== null ? ` (${insDaysLeft}d left)` : ''}`
          : insCarrier

      const projectDate = (remMiles: number) => {
        if (remMiles <= 0) return today
        const days = Math.ceil((remMiles / weeklyPace) * 7)
        return addDaysIso(today, days)
      }

      const nextOilDueOdo = v.last_oil_odometer + v.oil_interval_miles
      const oilRem = nextOilDueOdo - v.odometer
      const customOilDate = cfg?.nextGreaseOilDueDateIso || ''
      const oilDate = customOilDate || projectDate(oilRem)
      const tireRem = v.last_tire_odometer + v.tire_interval_miles - v.odometer
      const nextMajor =
        MAJOR_MILESTONES.find((m) => m > v.odometer) || (Math.floor(v.odometer / 30000) + 1) * 30000

      return {
        v,
        inspYm,
        regYm,
        regValidFrom,
        regExpires,
        regWindowLabel,
        insCarrier,
        insEff,
        insExp,
        insSummary,
        inspBadge,
        weeklyPace,
        nextOilDueOdo,
        customOilDate,
        oilRem,
        oilDate,
        tireRem,
        tireDate: projectDate(tireRem),
        nextMajor,
        majorDate: projectDate(nextMajor - v.odometer),
      }
    })
  }, [configs, shifts, vehicles])

  const activePred = predictions.find((p) => p.v.id === activeVehicleId) || predictions[0]
  const [inspInput, setInspInput] = useState(activePred?.inspYm || '2027-10')
  const [regFromInput, setRegFromInput] = useState(activePred?.regValidFrom || '2026-10-09')
  const [regExpInput, setRegExpInput] = useState(activePred?.regExpires || '2027-09-30')
  const [insCarrierInput, setInsCarrierInput] = useState(activePred?.insCarrier || 'State Farm (Monthly)')
  const [insEffInput, setInsEffInput] = useState(activePred?.insEff || '2026-08-28')
  const [insExpInput, setInsExpInput] = useState(activePred?.insExp || '2027-02-28')
  const [nextOilOdoInput, setNextOilOdoInput] = useState(String(activePred?.nextOilDueOdo || 5000))
  const [nextOilDateInput, setNextOilDateInput] = useState(activePred?.customOilDate || '')
  const [paceInput, setPaceInput] = useState(String(activePred?.weeklyPace || 310))

  return (
    <CollapsibleV53Card
      title="PA Inspection, State Farm, Reg & Grease/Oil Radar"
      subtitle={activePred?.insSummary || 'Tracks PA inspection/emissions, registration, State Farm & Next Grease/Oil Due'}
      badge={activePred?.inspBadge || 'Dual-Kia'}
      defaultOpen={false}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {predictions.map((p) => {
          const isSelected = p.v.id === activeVehicleId
          return (
            <div
              key={p.v.id}
              className={`rounded-2xl p-4 space-y-1.5 text-xs ${
                isSelected ? 'bg-forest-900 text-white' : 'surface-muted'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`font-extrabold ${isSelected ? 'text-gold-300' : ''}`}>
                  {p.v.name} ({p.v.odometer.toLocaleString()} mi)
                </span>
                <span className="font-mono font-bold">~{p.weeklyPace} mi/wk</span>
              </div>
              <div className="font-semibold">PA Safety &amp; Emissions: {p.inspBadge}</div>
              <div className="font-semibold">PA Registration: {p.regWindowLabel}</div>
              <div className={`font-bold ${isSelected ? 'text-gold-300' : 'text-forest-700 dark:text-gold-400'}`}>
                Insurance: {p.insSummary}
              </div>
              <div className={isSelected ? 'text-forest-100/90' : 'text-[var(--ink-secondary)]'}>
                • Next Grease &amp; Oil: Due @ {p.nextOilDueOdo.toLocaleString()} mi ({p.oilRem} mi left) →{' '}
                {p.customOilDate ? `Due ${p.customOilDate}` : `Est. ${p.oilDate}`}
              </div>
              <div className={isSelected ? 'text-forest-100/90' : 'text-[var(--ink-secondary)]'}>
                • Next Tire Rotation: {p.tireRem} mi left → Est. {p.tireDate}
              </div>
              <div className={isSelected ? 'text-forest-100/90' : 'text-[var(--ink-secondary)]'}>
                • {p.nextMajor.toLocaleString()}-Mile Factory Service → Est. {p.majorDate}
              </div>
            </div>
          )
        })}
      </div>

      {activePred && (
        <div className="space-y-3 pt-2 border-t border-[var(--border-subtle)]">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <label className="text-xs font-semibold space-y-1">
              <span>Next Grease &amp; Oil Due (mi)</span>
              <input
                type="number"
                value={nextOilOdoInput}
                onChange={(e) => setNextOilOdoInput(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
              />
            </label>
            <label className="text-xs font-semibold space-y-1">
              <span>Grease &amp; Oil Due Date</span>
              <input
                type="date"
                value={nextOilDateInput}
                onChange={(e) => setNextOilDateInput(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
              />
            </label>
            <label className="text-xs font-semibold space-y-1">
              <span>PA Insp/Emiss (YYYY-MM)</span>
              <input
                type="text"
                value={inspInput}
                onChange={(e) => setInspInput(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
              />
            </label>
            <label className="text-xs font-semibold space-y-1">
              <span>Est. Weekly Miles</span>
              <input
                type="number"
                value={paceInput}
                onChange={(e) => setPaceInput(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
            <label className="text-xs font-semibold space-y-1">
              <span>PA Reg Valid From</span>
              <input
                type="date"
                value={regFromInput}
                onChange={(e) => setRegFromInput(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
              />
            </label>
            <label className="text-xs font-semibold space-y-1">
              <span>PA Reg Expires</span>
              <input
                type="date"
                value={regExpInput}
                onChange={(e) => setRegExpInput(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
              />
            </label>
            <label className="text-xs font-semibold space-y-1">
              <span>Insurance &amp; Billing</span>
              <input
                type="text"
                value={insCarrierInput}
                onChange={(e) => setInsCarrierInput(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
              />
            </label>
            <label className="text-xs font-semibold space-y-1">
              <span>State Farm 6-Mo Eff</span>
              <input
                type="date"
                value={insEffInput}
                onChange={(e) => setInsEffInput(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
              />
            </label>
            <label className="text-xs font-semibold space-y-1">
              <span>State Farm 6-Mo Exp</span>
              <input
                type="date"
                value={insExpInput}
                onChange={(e) => setInsExpInput(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={async () => {
              const regClean = regExpInput.trim()
              const regYm = /^20\d{2}-\d{2}/.test(regClean) ? regClean.slice(0, 7) : activePred.regYm
              const next = {
                ...configs,
                [activePred.v.id]: {
                  vehicleId: activePred.v.id,
                  inspectionYm: inspInput.trim() || activePred.inspYm,
                  registrationYm: regYm,
                  weeklyMiles: Math.min(2500, Math.max(25, Number.parseInt(paceInput, 10) || 250)),
                  regValidFromIso: regFromInput.trim(),
                  regExpiresIso: regClean,
                  insuranceCarrierCycle: insCarrierInput.trim(),
                  insuranceEffectiveIso: insEffInput.trim(),
                  insuranceSixMonthExpiresIso: insExpInput.trim(),
                  nextGreaseOilDueDateIso: nextOilDateInput.trim(),
                },
              }
              await onSaveSettings({ [PA_COMPLIANCE_KEY]: encodeKiaCompliance(next) })
              const parsedNextOil = Number.parseInt(nextOilOdoInput, 10)
              if (onUpdateVehicle && parsedNextOil > 0) {
                const newLastOil = Math.max(0, parsedNextOil - activePred.v.oil_interval_miles)
                await onUpdateVehicle(activePred.v.id, {
                  last_oil_odometer: newLastOil,
                  inspection_due: inspInput.trim() || activePred.v.inspection_due,
                })
              }
            }}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
          >
            <Wrench className="w-3.5 h-3.5 text-gold-300" />
            Save Grease/Oil, PA Stickers &amp; State Farm
          </button>
        </div>
      )}
    </CollapsibleV53Card>
  )
}

// ============================================================================
// 4. SCOUTING (KIDS): BOARD OF REVIEW COACH & EAGLE REFERENCE LETTER TRACKER
// ============================================================================

const BOR_DONE_KEY = 'v53BorMasteredPipe'
const EAGLE_REFS_KEY = 'v53EagleRefsLedger'

const BOR_QUESTIONS = [
  {
    id: 'fc_1',
    tier: 'chase',
    q: 'Which point of the Scout Law means the most to you right now at school or on your sports teams?',
    tip: 'Pick one real example (baseball/football teammate, helping at home, or troop campout).',
  },
  {
    id: 'fc_2',
    tier: 'chase',
    q: "Tell us about your favorite campout or outdoor skill you've learned on the Trail to First Class.",
    tip: 'Share what went well, a challenge (weather, cooking, knots), and how your patrol worked together.',
  },
  {
    id: 'fc_3',
    tier: 'chase',
    q: "What does 'Be Prepared' look like before a troop hike or campout?",
    tip: 'Connect the Ten Essentials, checking weather, and packing gear the night before.',
  },
  {
    id: 'sl_1',
    tier: 'both',
    q: 'What did you learn about leadership from your Position of Responsibility in the troop?',
    tip: 'Share a moment where leading peers took patience and how servant leadership helped.',
  },
  {
    id: 'sl_2',
    tier: 'both',
    q: 'Which Eagle-required Merit Badge has stretched you the most so far, and why?',
    tip: 'Highlight real habits changed (Personal Fitness, Family Life, First Aid, Communication).',
  },
  {
    id: 'eg_1',
    tier: 'aubree',
    q: 'How did you demonstrate leadership of others during your Eagle Scout Service Project when plans had to adapt?',
    tip: 'Focus on directing volunteers, safety, and clear communication with the beneficiary.',
  },
  {
    id: 'eg_2',
    tier: 'aubree',
    q: 'How will you carry the Scout Oath and Law into adulthood after turning 18?',
    tip: 'Connect Scouting values to future career goals, community service, and mentoring younger youth.',
  },
]

const REF_SLOTS: [string, string][] = [
  ['parents', '1. Parents / Guardians'],
  ['religious', '2. Religious / Spiritual'],
  ['educational', '3. Educational (Teacher / Band / Coach)'],
  ['employer', '4. Employer (or Extra Mentor)'],
  ['other1', '5. Community / Scouting Reference #1'],
  ['other2', '6. Community / Scouting Reference #2'],
]

export function BoardOfReviewCoachAndEagleRefsWebCard({
  selectedKid,
  settings,
  onSaveSettings,
}: {
  selectedKid: 'aubree' | 'chase'
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const [subMode, setSubMode] = useState<'bor' | 'refs'>('bor')
  const [qIdx, setQIdx] = useState(0)

  const questions = useMemo(
    () => BOR_QUESTIONS.filter((x) => x.tier === 'both' || x.tier === selectedKid),
    [selectedKid]
  )
  const masteredSet = useMemo(
    () => new Set((settings[BOR_DONE_KEY] || '').split('||').filter(Boolean)),
    [settings]
  )

  const refs = useMemo(() => {
    const map: Record<string, { contact: string; status: string }> = {}
    for (const row of (settings[EAGLE_REFS_KEY] || '').split(';;')) {
      const p = row.split('|')
      if (p.length >= 4 && p[0]) {
        map[p[0]] = { contact: p[2] || '', status: p[3] || 'Not Requested' }
      }
    }
    return REF_SLOTS.map(([key, label]) => ({
      key,
      label,
      contact: map[key]?.contact || '',
      status: map[key]?.status || 'Not Requested',
    }))
  }, [settings])

  const [contactDrafts, setContactDrafts] = useState<Record<string, string>>({})
  const submittedCount = refs.filter((r) => r.status === 'Submitted').length
  const kidName = selectedKid === 'chase' ? 'Chase' : 'Aubree'
  const activeQ = questions[qIdx % questions.length]
  const checkKey = `${selectedKid}:${activeQ.id}`
  const isConfident = masteredSet.has(checkKey)

  const persistRefs = async (
    updated: { key: string; label: string; contact: string; status: string }[]
  ) => {
    const encoded = updated
      .map((r) =>
        [
          cleanV53Token(r.key),
          cleanV53Token(r.label),
          cleanV53Token(r.contact),
          cleanV53Token(r.status),
          todayIso(),
        ].join('|')
      )
      .join(';;')
    await onSaveSettings({ [EAGLE_REFS_KEY]: encoded })
  }

  return (
    <CollapsibleV53Card
      title={`${kidName} · Board of Review Coach & Eagle References`}
      subtitle="Practice real Scouting America Scoutmaster Conference & Board of Review questions + track 512-728 Eagle references"
      badge={`${submittedCount}/6 Refs · BOR`}
      defaultOpen={false}
    >
      <div className="inline-flex p-1 rounded-2xl surface-muted gap-1">
        <button
          type="button"
          onClick={() => setSubMode('bor')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold ${
            subMode === 'bor' ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
          }`}
        >
          🎖️ BOR Question Coach
        </button>
        <button
          type="button"
          onClick={() => setSubMode('refs')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold ${
            subMode === 'refs' ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
          }`}
        >
          ✉️ Eagle References ({submittedCount}/6)
        </button>
      </div>

      {subMode === 'bor' ? (
        <div className="space-y-3">
          <div className="rounded-2xl bg-forest-900 text-white p-4 space-y-2">
            <div className="text-[11px] font-extrabold text-gold-300 uppercase">
              Question {(qIdx % questions.length) + 1} of {questions.length} · {kidName}
            </div>
            <div className="text-sm sm:text-base font-extrabold">{activeQ.q}</div>
            <div className="text-xs text-forest-100/90">Coaching Tip: {activeQ.tip}</div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={async () => {
                const next = new Set(masteredSet)
                if (next.has(checkKey)) next.delete(checkKey)
                else next.add(checkKey)
                await onSaveSettings({ [BOR_DONE_KEY]: Array.from(next).sort().join('||') })
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold border ${
                isConfident
                  ? 'bg-forest-800 text-gold-300 border-forest-800'
                  : 'border-[var(--border-subtle)]'
              }`}
            >
              {isConfident ? '✓ Confident' : 'Mark Confident'}
            </button>
            <button
              type="button"
              onClick={() => setQIdx((i) => (i + 1) % questions.length)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-forest-800 text-white text-xs font-extrabold"
            >
              <RefreshCw className="w-3.5 h-3.5 text-gold-300" />
              Next Question
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {refs.map((slot) => {
            const val = contactDrafts[slot.key] ?? slot.contact
            const nextStatus =
              slot.status === 'Not Requested'
                ? 'Requested'
                : slot.status === 'Requested'
                  ? 'Submitted'
                  : 'Not Requested'
            return (
              <div key={slot.key} className="rounded-2xl surface-muted p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold">{slot.label}</span>
                  <button
                    type="button"
                    onClick={() =>
                      persistRefs(
                        refs.map((r) =>
                          r.key === slot.key ? { ...r, contact: val, status: nextStatus } : r
                        )
                      )
                    }
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      slot.status === 'Submitted'
                        ? 'bg-forest-800 text-gold-300'
                        : slot.status === 'Requested'
                          ? 'bg-gold-500 text-forest-950'
                          : 'bg-[var(--surface-card)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    {slot.status}
                  </button>
                </div>
                <input
                  type="text"
                  value={val}
                  onChange={(e) =>
                    setContactDrafts((prev) => ({ ...prev, [slot.key]: e.target.value }))
                  }
                  onBlur={() => {
                    if (val.trim() === slot.contact) return
                    void persistRefs(
                      refs.map((r) => (r.key === slot.key ? { ...r, contact: val.trim() } : r))
                    )
                  }}
                  placeholder="Reference name & email/phone..."
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
                />
              </div>
            )
          })}
        </div>
      )}
    </CollapsibleV53Card>
  )
}

// ============================================================================
// 5. SCOUTING (FRONTIER): UNIT-VISIT ROTATION PLANNER & ROUNDTABLE AGENDA PAD
// ============================================================================

const FRONTIER_UNITS_KEY = 'v53FrontierUnitsRoster'
const ROUNDTABLE_PAD_KEY = 'v53RoundtableAgendaPad'

interface FrontierUnitWire {
  id: string
  unitName: string
  meetingSchedule: string
  location: string
  key3Contact: string
}

function parseFrontierUnits(raw?: string): FrontierUnitWire[] {
  if (!raw) return []
  return raw
    .split(';;')
    .map((row) => {
      const p = row.split('|')
      if (p.length < 5 || !p[1]?.trim()) return null
      return {
        id: p[0] || crypto.randomUUID(),
        unitName: p[1],
        meetingSchedule: p[2] || '',
        location: p[3] || '',
        key3Contact: p[4] || '',
      }
    })
    .filter((x): x is FrontierUnitWire => x !== null)
}

function encodeFrontierUnits(units: FrontierUnitWire[]): string {
  return units
    .map((u) =>
      [
        cleanV53Token(u.id),
        cleanV53Token(u.unitName),
        cleanV53Token(u.meetingSchedule),
        cleanV53Token(u.location),
        cleanV53Token(u.key3Contact),
      ].join('|')
    )
    .join(';;')
}

export function FrontierUnitVisitAndRoundtableWebCard({
  commissionerLogs,
  settings,
  onSaveSettings,
  onLogUnitVisitToday,
}: {
  commissionerLogs: CommissionerLog[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
  onLogUnitVisitToday: (unitName: string) => Promise<void>
}) {
  const [subTab, setSubTab] = useState<'units' | 'roundtable'>('units')
  const [unitName, setUnitName] = useState('')
  const [meetingSchedule, setMeetingSchedule] = useState('Thursdays 7:00 PM')
  const [location, setLocation] = useState('')
  const [key3, setKey3] = useState('')

  const defaultAgenda =
    '• Hawk Mountain Council upcoming camporee & training dates\n• Frontier District advancement / Eagle Board updates\n• Unit charter & YPT renewal reminders\n• Open floor Q&A for Troops, Packs & Crews'
  const [agenda, setAgenda] = useState(settings[ROUNDTABLE_PAD_KEY] || defaultAgenda)
  const [savedToast, setSavedToast] = useState('')

  const units = useMemo(() => parseFrontierUnits(settings[FRONTIER_UNITS_KEY]), [settings])

  const unitRows = useMemo(() => {
    const nowMs = parseLocalDate(todayIso()).getTime()
    return units
      .map((u) => {
        const match = commissionerLogs
          .filter(
            (l) =>
              l.unit_name.toLowerCase() === u.unitName.toLowerCase() ||
              l.unit_name.toLowerCase().includes(u.unitName.toLowerCase())
          )
          .sort((a, b) => b.contact_date.localeCompare(a.contact_date))[0]
        const lastIso = match?.contact_date || ''
        const days = lastIso
          ? Math.max(0, Math.round((nowMs - parseLocalDate(lastIso).getTime()) / 86_400_000))
          : 999
        return { unit: u, lastIso, days, overdue: days > 30 }
      })
      .sort((a, b) => b.days - a.days)
  }, [commissionerLogs, units])

  const overdueCount = unitRows.filter((r) => r.overdue).length

  return (
    <CollapsibleV53Card
      title="Frontier Unit-Visit Rotation & Wednesday Roundtable Pad"
      subtitle="Track assigned Frontier District units' meeting nights, overdue (>30d) visits & monthly Roundtable talking points"
      badge={overdueCount > 0 ? `${overdueCount} Due Visit` : 'Frontier Ready'}
      defaultOpen={true}
    >
      <div className="inline-flex p-1 rounded-2xl surface-muted gap-1">
        <button
          type="button"
          onClick={() => setSubTab('units')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold ${
            subTab === 'units' ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
          }`}
        >
          <Compass className="w-3.5 h-3.5" />
          Assigned Units ({units.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('roundtable')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold ${
            subTab === 'roundtable' ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
          }`}
        >
          <ClipboardCheck className="w-3.5 h-3.5" />
          Roundtable Agenda Pad
        </button>
      </div>

      {subTab === 'units' ? (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input
              type="text"
              value={unitName}
              onChange={(e) => setUnitName(e.target.value)}
              placeholder="Unit (e.g. Troop 595)"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={meetingSchedule}
              onChange={(e) => setMeetingSchedule(e.target.value)}
              placeholder="Meeting Night & Time"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Meeting Location"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={key3}
              onChange={(e) => setKey3(e.target.value)}
              placeholder="Key-3 Contact"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
          </div>

          <button
            type="button"
            onClick={async () => {
              if (!unitName.trim()) return
              const created: FrontierUnitWire = {
                id: crypto.randomUUID(),
                unitName: unitName.trim(),
                meetingSchedule: meetingSchedule.trim(),
                location: location.trim(),
                key3Contact: key3.trim(),
              }
              await onSaveSettings({
                [FRONTIER_UNITS_KEY]: encodeFrontierUnits([...units, created]),
              })
              setUnitName('')
              setLocation('')
              setKey3('')
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-forest-800 text-white text-xs font-extrabold"
          >
            <Plus className="w-3.5 h-3.5 text-gold-300" />
            Add Assigned Frontier Unit
          </button>

          {unitRows.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {unitRows.map((row) => (
                <div key={row.unit.id} className="rounded-2xl surface-muted p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold">
                      {row.unit.unitName} · {row.unit.meetingSchedule}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        row.overdue
                          ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                          : 'bg-forest-800 text-gold-300'
                      }`}
                    >
                      {row.lastIso ? `${row.days}d ago` : 'No Visit Logged'}
                    </span>
                  </div>
                  {(row.unit.location || row.unit.key3Contact) && (
                    <div className="text-[var(--ink-secondary)]">
                      {[row.unit.location, row.unit.key3Contact].filter(Boolean).join(' · ')}
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => onLogUnitVisitToday(row.unit.unitName)}
                      className="px-3 py-1 rounded-full bg-forest-800 text-white text-[11px] font-bold"
                    >
                      ✓ Log Visit Today
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onSaveSettings({
                          [FRONTIER_UNITS_KEY]: encodeFrontierUnits(
                            units.filter((u) => u.id !== row.unit.id)
                          ),
                        })
                      }
                      className="p-1 text-[var(--ink-secondary)] hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <textarea
            rows={5}
            value={agenda}
            onChange={(e) => setAgenda(e.target.value)}
            className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-2.5 text-xs"
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                await onSaveSettings({ [ROUNDTABLE_PAD_KEY]: agenda })
                setSavedToast('Saved Roundtable notes!')
                setTimeout(() => setSavedToast(''), 2200)
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-forest-800 text-white text-xs font-extrabold"
            >
              <Check className="w-3.5 h-3.5 text-gold-300" />
              Save Talking Points
            </button>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard?.writeText(agenda)
                setSavedToast('Copied!')
                setTimeout(() => setSavedToast(''), 2200)
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full surface-muted text-xs font-bold"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy
            </button>
            {savedToast && <span className="text-xs font-bold text-emerald-600">{savedToast}</span>}
          </div>
        </div>
      )}
    </CollapsibleV53Card>
  )
}

// ============================================================================
// 6A. JOURNAL SECTION: 7-DAY WIN & GRATITUDE ROLLUP DIGEST CARD
// ============================================================================

export function WeeklyJournalRollupWebCard({
  entries,
}: {
  entries: JournalEntry[]
}) {
  const digest = useMemo(() => {
    const today = todayIso()
    const start = addDaysIso(today, -6)
    const recent = entries
      .filter((e) => e.entry_date >= start && e.entry_date <= today)
      .sort((a, b) => b.entry_date.localeCompare(a.entry_date))

    const wins: string[] = []
    const gratitudes: string[] = []

    for (const e of recent) {
      if (e.mode === 'morning') {
        if (e.prompt_1.trim()) gratitudes.push(`${e.entry_date.slice(5)}: ${e.prompt_1.trim()}`)
        if (e.prompt_5.trim())
          wins.push(`${e.entry_date.slice(5)} (Looking forward): ${e.prompt_5.trim()}`)
      } else {
        if (e.prompt_1.trim()) wins.push(`${e.entry_date.slice(5)} (Win): ${e.prompt_1.trim()}`)
        if (e.prompt_4.trim()) gratitudes.push(`${e.entry_date.slice(5)}: ${e.prompt_4.trim()}`)
      }
    }
    return {
      count: recent.length,
      wins: Array.from(new Set(wins)).slice(0, 5),
      gratitudes: Array.from(new Set(gratitudes)).slice(0, 5),
    }
  }, [entries])

  if (digest.count === 0) return null

  return (
    <CollapsibleV53Card
      title="This Week's Gratitude & Win Rollup"
      subtitle="Highlights from your last 7 days of Morning Anchor & Evening Reflection entries"
      badge={`${digest.count} Reflections`}
      defaultOpen={false}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div className="rounded-2xl surface-muted p-3.5 space-y-1.5">
          <div className="font-extrabold flex items-center gap-1.5">
            <Award className="w-4 h-4 text-gold-500" />
            Recent Wins &amp; Highlights
          </div>
          {digest.wins.map((w) => (
            <div key={w}>★ {w}</div>
          ))}
        </div>
        <div className="rounded-2xl surface-muted p-3.5 space-y-1.5">
          <div className="font-extrabold flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-gold-500" />
            Gratitude Anchors
          </div>
          {digest.gratitudes.map((g) => (
            <div key={g}>☀ {g}</div>
          ))}
        </div>
      </div>
    </CollapsibleV53Card>
  )
}

// ============================================================================
// 6B. DOWNTIME LOCKER: CFB 26 RECRUITING CLASS & MADDEN 26 DRAFT / CAP BOARD
// ============================================================================

const DYNASTY_BOARD_KEY = 'v53DynastyRecruitingDraftBoard'

interface DynastyTargetWire {
  id: string
  gameKey: 'cfb26' | 'madden26'
  name: string
  pos: string
  tierOrRound: string
  status: string
}

function parseDynastyBoard(raw?: string): DynastyTargetWire[] {
  if (!raw) return []
  return raw
    .split(';;')
    .map((row) => {
      const p = row.split('|')
      if (p.length < 6 || !p[2]?.trim()) return null
      return {
        id: p[0] || crypto.randomUUID(),
        gameKey: (p[1] === 'madden26' ? 'madden26' : 'cfb26') as 'cfb26' | 'madden26',
        name: p[2],
        pos: p[3] || 'QB',
        tierOrRound: p[4] || '',
        status: p[5] || 'Offered',
      }
    })
    .filter((x): x is DynastyTargetWire => x !== null)
}

function encodeDynastyBoard(items: DynastyTargetWire[]): string {
  return items
    .map((t) =>
      [
        cleanV53Token(t.id),
        t.gameKey,
        cleanV53Token(t.name),
        cleanV53Token(t.pos),
        cleanV53Token(t.tierOrRound),
        cleanV53Token(t.status),
      ].join('|')
    )
    .join(';;')
}

export function DynastyRecruitingAndDraftBoardWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const allTargets = useMemo(() => parseDynastyBoard(settings[DYNASTY_BOARD_KEY]), [settings])
  const [gameKey, setGameKey] = useState<'cfb26' | 'madden26'>('cfb26')
  const [name, setName] = useState('')
  const [pos, setPos] = useState('QB')
  const [tier, setTier] = useState('5★ PA')

  const scoped = allTargets.filter((t) => t.gameKey === gameKey)

  const cycleStatus = (gk: 'cfb26' | 'madden26', cur: string) => {
    const opts =
      gk === 'madden26'
        ? ['Scouted', 'Trade/FA Target', 'Drafted / Signed']
        : ['Offered', 'Top 3 / Visit', 'Committed']
    return opts[(opts.indexOf(cur) + 1) % opts.length]
  }

  return (
    <CollapsibleV53Card
      title="CFB 27 Recruiting Class & Madden 27 Draft / Cap Board"
      subtitle="Track 5-star recruiting targets, visits & commitments alongside Madden 27 draft prospects & cap targets"
      badge={`${allTargets.length} Prospects`}
      defaultOpen={true}
    >
      <div className="inline-flex p-1 rounded-2xl surface-muted gap-1">
        <button
          type="button"
          onClick={() => {
            setGameKey('cfb26')
            setTier('5★ PA')
          }}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold ${
            gameKey === 'cfb26' ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
          }`}
        >
          <Gamepad2 className="w-3.5 h-3.5" />
          CFB 27 Recruiting
        </button>
        <button
          type="button"
          onClick={() => {
            setGameKey('madden26')
            setTier('Rd 1 / Cap Target')
          }}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold ${
            gameKey === 'madden26' ? 'bg-forest-800 text-white' : 'text-[var(--ink-secondary)]'
          }`}
        >
          <Gamepad2 className="w-3.5 h-3.5" />
          Madden 27 Draft &amp; FA
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={gameKey === 'cfb26' ? 'Recruit Name' : 'Prospect / Free Agent'}
          className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
        />
        <input
          type="text"
          value={pos}
          onChange={(e) => setPos(e.target.value)}
          placeholder="Position (QB/EDGE/WR)"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
        />
        <input
          type="text"
          value={tier}
          onChange={(e) => setTier(e.target.value)}
          placeholder={gameKey === 'cfb26' ? 'Stars / State' : 'Round / Cap Note'}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
        />
      </div>

      <button
        type="button"
        onClick={async () => {
          if (!name.trim()) return
          const created: DynastyTargetWire = {
            id: crypto.randomUUID(),
            gameKey,
            name: name.trim(),
            pos: pos.trim().toUpperCase() || 'ATH',
            tierOrRound: tier.trim(),
            status: gameKey === 'cfb26' ? 'Offered' : 'Scouted',
          }
          await onSaveSettings({
            [DYNASTY_BOARD_KEY]: encodeDynastyBoard([created, ...allTargets]),
          })
          setName('')
        }}
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-forest-800 text-white text-xs font-extrabold"
      >
        <Plus className="w-3.5 h-3.5 text-gold-300" />
        Add to {gameKey === 'cfb26' ? 'Recruiting Board' : 'Draft / FA Board'}
      </button>

      {scoped.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {scoped.map((t) => (
            <div
              key={t.id}
              className="rounded-2xl surface-muted px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
            >
              <div>
                <div className="font-extrabold">
                  {t.pos} · {t.name}
                </div>
                {t.tierOrRound && (
                  <div className="text-[11px] text-[var(--ink-secondary)]">{t.tierOrRound}</div>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onSaveSettings({
                      [DYNASTY_BOARD_KEY]: encodeDynastyBoard(
                        allTargets.map((x) =>
                          x.id === t.id ? { ...x, status: cycleStatus(t.gameKey, t.status) } : x
                        )
                      ),
                    })
                  }
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                    t.status === 'Committed' || t.status === 'Drafted / Signed'
                      ? 'bg-forest-800 text-gold-300'
                      : 'bg-[var(--surface-card)]'
                  }`}
                >
                  {t.status}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSaveSettings({
                      [DYNASTY_BOARD_KEY]: encodeDynastyBoard(
                        allTargets.filter((x) => x.id !== t.id)
                      ),
                    })
                  }
                  className="p-1 text-[var(--ink-secondary)] hover:text-red-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </CollapsibleV53Card>
  )
}
