import React, { useMemo, useState } from 'react'
import {
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  Footprints,
  HeartHandshake,
  Mic,
  Moon,
  Plus,
  RefreshCw,
  Sun,
  Trash2,
  Volume2,
  Wrench,
} from 'lucide-react'
import type {
  Clinic,
  CouncilEvent,
  FamilyLane,
  PhillyTeam,
  Shift,
  TimeEntry,
  Vehicle,
} from '../types'
import { isCouncilEventInPurview } from '../utils/calendarPurview'
import {
  formatTime12h,
  isClinicReimbursable,
  netWorkedSeconds,
  todayIso,
} from '../utils/date'

// ============================================================================
// GEIST COMMAND CENTER — SEASON 2 WAVE 3 (v6.5.0) WEB & IPHONE 15 PLUS SUITE
// 1:1 Google Drive & Co-Captain JSON compatible with Android (`Version65FlagshipEngines.kt`):
//   1. OutTheDoorMorningChecklistWebCard       (Work -> Morning & Shifts)
//   2. ScrubsAndSneakerWearTrackerWebCard      (Work -> 450h Midsole Cushion)
//   3. WeatherTierCampoutPackingWebCard        (Scouting -> 4-Tier Loadout, Synced)
//   4. DualKiaPartsAndTorqueGloveboxWebCard    (Driving -> 2023/2016 Specs, Synced)
//   5. DonnaErrandAndShiftBundlerWebCard       (Family -> Mom Corridor Bundler, Synced)
//   6. LatePhillyGameSleepGuardWebCard         (Downtime -> Philly vs Leave-By Guard)
//   7. AndroidAutoPhase3AudioAndVoiceInboxWebCard (Driving -> 4-Ch Audio & Voice Inbox)
// ============================================================================

export const OUT_THE_DOOR_CHECKLIST_KEY = 'v65OutTheDoorChecklistJson'
export const SNEAKER_AND_SCRUBS_WEAR_KEY = 'v65SneakerAndScrubsWearJson'
export const WEATHER_TIER_CAMPOUT_PACKING_KEY = 'v65WeatherTierCampoutPackingJson'
export const DUAL_KIA_PARTS_GLOVEBOX_KEY = 'v65DualKiaPartsGloveboxJson'
export const DONNA_ERRAND_BUNDLER_KEY = 'v65DonnaErrandBundlerJson'
export const PHILLY_SLEEP_GUARD_PREFS_KEY = 'v65PhillySleepGuardPrefsJson'
export const ANDROID_AUTO_VOICE_INBOX_KEY = 'v65AndroidAutoVoiceInboxJson'

function CollapsibleV65Card({
  title,
  subtitle,
  badge,
  badgeTone = 'gold',
  icon,
  defaultOpen = false,
  children,
}: {
  title: string
  subtitle: string
  badge: string
  badgeTone?: 'gold' | 'emerald' | 'amber'
  icon: React.ReactNode
  defaultOpen?: boolean
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  const badgeClasses =
    badgeTone === 'emerald'
      ? 'bg-emerald-700 text-white'
      : badgeTone === 'amber'
        ? 'bg-amber-600 text-white'
        : 'bg-gold-500/20 text-forest-900 dark:text-gold-300'
  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 sm:p-6 space-y-4 shadow-sm">
      <div
        className="flex items-center justify-between gap-3 cursor-pointer select-none"
        onClick={() => setOpen((v) => !v)}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-forest-800 text-gold-300 flex items-center justify-center shrink-0">
            {icon}
          </div>
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-extrabold text-[var(--ink-primary)] truncate">
              {title}
            </h3>
            <p className="text-xs text-[var(--ink-secondary)] truncate">{subtitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold ${badgeClasses}`}>
            {badge}
          </span>
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </div>
      {open && <div className="space-y-4 pt-2 border-t border-[var(--border-subtle)]">{children}</div>}
    </section>
  )
}

function speakWebScript(text: string) {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.rate = 1.02
    window.speechSynthesis.speak(u)
  }
}

// ============================================================================
// 1. 60-SECOND "OUT-THE-DOOR" CLINIC MORNING CHECKLIST WEB CARD
// ============================================================================

interface OutTheDoorChecklistStateWeb {
  lastCheckedDateIso: string
  checkedIdsPipe: string
  customItemsPipe: string
}

function parseOutTheDoorState(raw?: string): OutTheDoorChecklistStateWeb {
  if (!raw) return { lastCheckedDateIso: '', checkedIdsPipe: '', customItemsPipe: '' }
  try {
    const p = JSON.parse(raw)
    return {
      lastCheckedDateIso: String(p.lastCheckedDateIso || ''),
      checkedIdsPipe: String(p.checkedIdsPipe || ''),
      customItemsPipe: String(p.customItemsPipe || ''),
    }
  } catch {
    return { lastCheckedDateIso: '', checkedIdsPipe: '', customItemsPipe: '' }
  }
}

export function OutTheDoorMorningChecklistWebCard({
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
  const st = useMemo(() => parseOutTheDoorState(settings[OUT_THE_DOOR_CHECKLIST_KEY]), [settings])
  const [customDraft, setCustomDraft] = useState('')

  const checkedSet = useMemo(() => {
    if (st.lastCheckedDateIso !== today || !st.checkedIdsPipe) return new Set<string>()
    return new Set(st.checkedIdsPipe.split('||').filter(Boolean))
  }, [st, today])

  const customList = useMemo(
    () => (st.customItemsPipe ? st.customItemsPipe.split('||').filter(Boolean) : []),
    [st.customItemsPipe]
  )

  const todayShift = useMemo(() => shifts.find((s) => s.date === today), [shifts, today])
  const clinic = useMemo(
    () => clinics.find((c) => c.id === (todayShift?.clinic_id || 'exeter')),
    [clinics, todayShift]
  )
  const isTravel =
    Boolean(todayShift) &&
    (isClinicReimbursable(clinic?.id || 'exeter') || (clinic?.one_way_miles || 0) >= 20)

  const leaveByLabel = todayShift?.leave_by
    ? formatTime12h(todayShift.leave_by)
    : 'Off-Clinic Flexible'

  const items = useMemo(() => {
    const base = [
      {
        id: 'ccma_badge',
        label: 'CCMA Badge, Lanyard & Clinic Key/Fob',
        subtitle: 'Clipped & visible before walking out of 19508',
        travel: false,
        custom: false,
      },
      {
        id: 'clean_scrubs_sneakers',
        label: 'Clean Scrubs + Clinical Floor Sneakers',
        subtitle: 'Pens + Sharpie for zero-PHI path jar initials',
        travel: false,
        custom: false,
      },
      {
        id: 'lunch_coffee',
        label: 'Packed Lunch / Ice Pack + Coffee Thermos',
        subtitle: `30-min break fuel ready for ${clinic?.name || 'Clinic'}`,
        travel: false,
        custom: false,
      },
      {
        id: 'kia_keys_wallet',
        label: '2023 Kia Soul Keys & Wallet',
        subtitle: todayShift ? `Leave 19508 by ${leaveByLabel}` : 'Ready for 19508 run',
        travel: false,
        custom: false,
      },
      {
        id: 'pixel_watch_charged',
        label: 'Pixel Phone & Pixel Watch 4 Charged',
        subtitle: 'Android Auto Kia deck & wrist time-clock synced',
        travel: false,
        custom: false,
      },
    ]
    if (isTravel) {
      base.push(
        {
          id: 'ezpass_windshield',
          label: 'PA Turnpike E-ZPass Mounted & Active',
          subtitle: `Float travel shift (${clinic?.name || 'Travel'} · ${((clinic?.one_way_miles || 28) * 2).toFixed(1)} mi RT)`,
          travel: true,
          custom: false,
        },
        {
          id: 'float_usb_backup_scrubs',
          label: 'Kia USB-C Cable + Backup Scrubs Top in Trunk',
          subtitle: 'Long-corridor float insurance',
          travel: true,
          custom: false,
        }
      )
    }
    customList.forEach((lbl, idx) => {
      base.push({
        id: `custom_${idx}`,
        label: lbl,
        subtitle: 'Custom morning essential',
        travel: false,
        custom: true,
      })
    })
    return base
  }, [clinic, todayShift, leaveByLabel, isTravel, customList])

  const readyCount = items.filter((i) => checkedSet.has(i.id)).length
  const allReady = items.length > 0 && readyCount === items.length

  const saveState = async (next: OutTheDoorChecklistStateWeb) => {
    await onSaveSettings({ [OUT_THE_DOOR_CHECKLIST_KEY]: JSON.stringify(next) })
  }

  const toggleItem = async (id: string) => {
    const next = new Set(checkedSet)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    await saveState({
      ...st,
      lastCheckedDateIso: today,
      checkedIdsPipe: Array.from(next).sort().join('||'),
    })
  }

  return (
    <CollapsibleV65Card
      title="60-Second Out-the-Door Morning Check"
      subtitle={
        todayShift
          ? `${clinic?.name || todayShift.clinic_id} (${isTravel ? 'Travel Float + E-ZPass' : 'Berks Local'}) · Leave 19508 by ${leaveByLabel}`
          : 'Off-Clinic Flexible Morning · Auto-resets daily at midnight'
      }
      badge={allReady ? 'READY ✓' : `${readyCount}/${items.length}`}
      badgeTone={allReady ? 'emerald' : 'gold'}
      icon={<Sun className="w-5 h-5" />}
    >
      <div className="w-full h-2 rounded-full bg-[var(--surface-muted)] overflow-hidden">
        <div
          className={`h-full transition-all ${allReady ? 'bg-emerald-600' : 'bg-gold-500'}`}
          style={{ width: `${items.length ? Math.round((readyCount / items.length) * 100) : 0}%` }}
        />
      </div>

      <div className="space-y-2">
        {items.map((row) => {
          const checked = checkedSet.has(row.id)
          return (
            <div
              key={row.id}
              onClick={() => toggleItem(row.id)}
              className="rounded-2xl p-3 border border-[var(--border-subtle)] bg-[var(--surface-muted)]/50 flex items-center justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => {}}
                  className="w-4 h-4 accent-forest-800"
                />
                <div className="min-w-0">
                  <p className={`text-xs sm:text-sm font-bold ${checked ? 'line-through opacity-70' : ''}`}>
                    {row.travel ? `🛣️ ${row.label}` : row.label}
                  </p>
                  <p className="text-[11px] text-[var(--ink-secondary)]">{row.subtitle}</p>
                </div>
              </div>
              {row.custom && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    const filtered = customList.filter((c) => c !== row.label)
                    saveState({ ...st, customItemsPipe: filtered.join('||') })
                  }}
                  className="p-1.5 text-[var(--ink-secondary)] hover:text-red-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )
        })}
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          type="text"
          value={customDraft}
          onChange={(e) => setCustomDraft(e.target.value)}
          placeholder="Add custom morning essential..."
          className="flex-1 min-w-[180px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
        />
        <button
          type="button"
          onClick={() => {
            const clean = customDraft.trim().replace(/\|\|/g, ' ')
            if (!clean) return
            const nextList = Array.from(new Set([...customList, clean]))
            saveState({ ...st, customItemsPipe: nextList.join('||') })
            setCustomDraft('')
          }}
          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-forest-800 text-white text-xs font-bold"
        >
          <Plus className="w-3.5 h-3.5" /> Add
        </button>
        <button
          type="button"
          onClick={() => saveState({ ...st, lastCheckedDateIso: today, checkedIdsPipe: '' })}
          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Reset
        </button>
      </div>
    </CollapsibleV65Card>
  )
}

// ============================================================================
// 2. SCRUBS & CLINICAL SNEAKER 450-HOUR CUSHION WEAR TRACKER WEB CARD
// ============================================================================

interface ClinicalGearWearItemWeb {
  id: string
  label: string
  category: 'SNEAKERS' | 'SCRUBS'
  brandOrColor: string
  inServiceSinceIso: string
  baselineHours: number
  targetMaxHours: number
  isPrimaryActive: boolean
  notes: string
}

const DEFAULT_GEAR_ITEMS: ClinicalGearWearItemWeb[] = [
  {
    id: 'gear-sneaker-primary',
    label: 'Primary Clinic Floor Sneakers',
    category: 'SNEAKERS',
    brandOrColor: 'Hoka Bondi / Brooks Ghost (Clinic Pair #1)',
    inServiceSinceIso: '2026-10-01',
    baselineHours: 120,
    targetMaxHours: 450,
    isPrimaryActive: true,
    notes: 'Podiatry 450h midsole shock-absorption limit for 8–10h Derm floor shifts',
  },
  {
    id: 'gear-sneaker-float',
    label: 'Backup / Travel Float Sneakers',
    category: 'SNEAKERS',
    brandOrColor: 'On Cloud / New Balance (2023 Kia Trunk Pair)',
    inServiceSinceIso: '2026-11-15',
    baselineHours: 40,
    targetMaxHours: 450,
    isPrimaryActive: false,
    notes: 'Alternating pair lets EVA/PEBA foam rebound 24h between shifts',
  },
  {
    id: 'gear-scrubs-core',
    label: 'Core Navy & Charcoal Derm Scrub Rotation (5 Sets)',
    category: 'SCRUBS',
    brandOrColor: 'Navy / Charcoal / Forest CCMA Sets',
    inServiceSinceIso: '2026-09-01',
    baselineHours: 160,
    targetMaxHours: 600,
    isPrimaryActive: true,
    notes: 'Refresh faded/stretched tops around 600 floor hours',
  },
]

function parseGearItems(raw?: string): ClinicalGearWearItemWeb[] {
  if (!raw) return DEFAULT_GEAR_ITEMS
  try {
    const parsed = JSON.parse(raw)
    const arr = Array.isArray(parsed) ? parsed : parsed.items
    if (!Array.isArray(arr) || arr.length === 0) return DEFAULT_GEAR_ITEMS
    return arr.map((o: Record<string, unknown>) => ({
      id: String(o.id || `gear-${Math.random().toString(36).slice(2, 8)}`),
      label: String(o.label || 'Clinic Gear'),
      category: o.category === 'SCRUBS' ? 'SCRUBS' : 'SNEAKERS',
      brandOrColor: String(o.brandOrColor || ''),
      inServiceSinceIso: String(o.inServiceSinceIso || '2026-10-01'),
      baselineHours: Math.max(0, Number(o.baselineHours) || 0),
      targetMaxHours: Math.max(50, Number(o.targetMaxHours) || (o.category === 'SCRUBS' ? 600 : 450)),
      isPrimaryActive: o.isPrimaryActive !== false,
      notes: String(o.notes || ''),
    }))
  } catch {
    return DEFAULT_GEAR_ITEMS
  }
}

export function ScrubsAndSneakerWearTrackerWebCard({
  timeEntries,
  settings,
  onSaveSettings,
}: {
  timeEntries: TimeEntry[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const today = todayIso()
  const items = useMemo(() => parseGearItems(settings[SNEAKER_AND_SCRUBS_WEAR_KEY]), [settings])
  const [newLabel, setNewLabel] = useState('')
  const [newBrand, setNewBrand] = useState('')
  const [newCat, setNewCat] = useState<'SNEAKERS' | 'SCRUBS'>('SNEAKERS')

  const evaluated = useMemo(() => {
    const nowMs = Date.now()
    const activeSneakerCount = Math.max(
      1,
      items.filter((i) => i.category === 'SNEAKERS' && i.isPrimaryActive).length
    )
    return items.map((gear) => {
      const punchSec = !gear.isPrimaryActive
        ? 0
        : timeEntries
            .filter((e) => e.date >= gear.inServiceSinceIso)
            .reduce((acc, e) => acc + netWorkedSeconds(e, nowMs), 0)
      const divisor = gear.category === 'SNEAKERS' && gear.isPrimaryActive ? activeSneakerCount : 1
      const punchHours = Math.round((punchSec / 3600 / divisor) * 10) / 10
      const totalHours = Math.round((gear.baselineHours + punchHours) * 10) / 10
      const remHours = Math.max(0, Math.round((gear.targetMaxHours - totalHours) * 10) / 10)
      const pct = Math.min(100, Math.round((totalHours / gear.targetMaxHours) * 100))
      const badge =
        totalHours >= gear.targetMaxHours
          ? `🔴 Cushion Spent (${totalHours}h)`
          : pct >= 84
            ? `🟡 Order Next Pair (${remHours}h left)`
            : `🟢 Prime Support (${remHours}h left)`
      return { gear, punchHours, totalHours, remHours, pct, badge, alert: pct >= 84 }
    })
  }, [items, timeEntries])

  const saveGear = async (next: ClinicalGearWearItemWeb[]) => {
    await onSaveSettings({ [SNEAKER_AND_SCRUBS_WEAR_KEY]: JSON.stringify({ items: next }) })
  }

  const primary = evaluated.find((e) => e.gear.category === 'SNEAKERS' && e.gear.isPrimaryActive) || evaluated[0]

  return (
    <CollapsibleV65Card
      title="Scrubs & Sneaker 450-Hr Cushion Tracker"
      subtitle="Tracks real Dermatology clinic floor hours from your Time Clock punches against podiatry 450h midsole replacement"
      badge={primary ? `${Math.round(primary.totalHours)}/${primary.gear.targetMaxHours}h` : '450h Cap'}
      badgeTone={evaluated.some((e) => e.alert) ? 'amber' : 'gold'}
      icon={<Footprints className="w-5 h-5" />}
    >
      <div className="space-y-3">
        {evaluated.map((ev) => (
          <div
            key={ev.gear.id}
            className="rounded-2xl p-3.5 border border-[var(--border-subtle)] bg-[var(--surface-muted)]/40 space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs sm:text-sm font-extrabold">
                  {ev.gear.category === 'SNEAKERS' ? '👟' : '🩺'} {ev.gear.label}
                </p>
                <p className="text-[11px] text-[var(--ink-secondary)]">
                  {ev.gear.brandOrColor} · Since {ev.gear.inServiceSinceIso}
                </p>
              </div>
              <span className="text-[11px] font-bold">{ev.badge}</span>
            </div>

            <div className="w-full h-2 rounded-full bg-[var(--surface-card)] overflow-hidden">
              <div
                className={`h-full ${ev.alert ? 'bg-amber-600' : 'bg-emerald-600'}`}
                style={{ width: `${ev.pct}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ink-secondary)]">
              <span>
                Total {ev.totalHours}h ({ev.punchHours}h auto-logged punches + {ev.gear.baselineHours}h baseline)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    saveGear(
                      items.map((g) =>
                        g.id === ev.gear.id ? { ...g, isPrimaryActive: !g.isPrimaryActive } : g
                      )
                    )
                  }
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] font-semibold"
                >
                  {ev.gear.isPrimaryActive ? 'Active ✓' : 'Trunk / Paused'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    saveGear(
                      items.map((g) =>
                        g.id === ev.gear.id ? { ...g, baselineHours: g.baselineHours + 8 } : g
                      )
                    )
                  }
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] font-semibold"
                >
                  +8h
                </button>
                <button
                  type="button"
                  onClick={() =>
                    saveGear(
                      items.map((g) =>
                        g.id === ev.gear.id
                          ? { ...g, inServiceSinceIso: today, baselineHours: 0, isPrimaryActive: true }
                          : g
                      )
                    )
                  }
                  className="px-2.5 py-1 rounded-lg bg-forest-800 text-white font-semibold"
                >
                  Fresh Pair 0h
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 pt-1">
        <select
          value={newCat}
          onChange={(e) => setNewCat(e.target.value === 'SCRUBS' ? 'SCRUBS' : 'SNEAKERS')}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-2 text-xs"
        >
          <option value="SNEAKERS">👟 Sneakers (450h)</option>
          <option value="SCRUBS">🩺 Scrub Set (600h)</option>
        </select>
        <input
          type="text"
          value={newLabel}
          onChange={(e) => setNewLabel(e.target.value)}
          placeholder="Pair / Scrub Set Label"
          className="flex-1 min-w-[140px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
        />
        <input
          type="text"
          value={newBrand}
          onChange={(e) => setNewBrand(e.target.value)}
          placeholder="Brand / Color"
          className="flex-1 min-w-[140px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
        />
        <button
          type="button"
          onClick={() => {
            if (!newLabel.trim()) return
            saveGear([
              ...items,
              {
                id: `gear-${Math.random().toString(36).slice(2, 8)}`,
                label: newLabel.trim(),
                category: newCat,
                brandOrColor: newBrand.trim() || 'Clinic Rotation',
                inServiceSinceIso: today,
                baselineHours: 0,
                targetMaxHours: newCat === 'SCRUBS' ? 600 : 450,
                isPrimaryActive: true,
                notes: '',
              },
            ])
            setNewLabel('')
            setNewBrand('')
          }}
          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-forest-800 text-white text-xs font-bold"
        >
          <Plus className="w-3.5 h-3.5" /> Add
        </button>
      </div>
    </CollapsibleV65Card>
  )
}

// ============================================================================
// 3. WEATHER-TIERED CAMPOUT & KLONDIKE PACKING LIST GENERATOR WEB CARD
//    (2-Way Co-Captain Synced with Alyssa's iPhone 15 Plus)
// ============================================================================

const CAMPOUT_TIERS = [
  {
    id: 'KLONDIKE_SUBFREEZING',
    title: '❄️ Klondike / Sub-32°F Winter',
    tempBandLabel: '10°F–32°F · Zero Cotton · Hawk Mountain Winter',
    gear: [
      '0°F–15°F rated sleeping bag + R-4+ insulated sleeping pad',
      'Synthetic or merino base layers top & bottom (ZERO cotton)',
      'Insulated waterproof winter boots + 3x wool socks in dry bag',
      'Fleece mid-layer + wind/snow outer shell + insulated gloves & beanie',
      'Headlamp w/ lithium cold-weather batteries + spare pack',
      'Insulated mug, mess kit, 2x wide-mouth bottles (stored upside down) & Ten Essentials',
    ],
  },
  {
    id: 'SHOULDER_RAIN_CHILL',
    title: '🌧️ Spring / Fall Wet & 35–55°F',
    tempBandLabel: '35°F–55°F · PA Ridge Rain & Mud Readiness',
    gear: [
      '20°F–30°F sleeping bag in waterproof dry sack + ground pad',
      'Breathable waterproof rain jacket + rain pants + pack cover',
      'Fleece pullover + synthetic pants + 3x dry wool socks in Ziplocs',
      'Waterproof broken-in hiking boots + dry camp shoes',
      'Class A / Troop Class B + Kittatinny Lodge #5 / Troop neckerchief',
      'BSA Ten Essentials, headlamp, personal first-aid kit & 2L water',
    ],
  },
  {
    id: 'HMSR_SUMMER_CAMP',
    title: '☀️ HMSR Summer Camp / 75°F+',
    tempBandLabel: '70°F–90°F · Hawk Mountain Scout Reservation Week',
    gear: [
      'BSA Annual Health & Medical Record (Parts A, B & C copy in binder)',
      'Full Class A Field Uniform + 5x Moisture-wicking Class B shirts',
      'Light sleeping bag / sheet liner + cot pad + battery tent fan / bug net',
      'Swimsuit, quick-dry towel & closed-toe water shoes (Waterfront check)',
      'Sunscreen SPF 30+, permethrin/picaridin tick spray & 2x 1L Nalgenes',
      'Merit Badge Blue Cards / workbooks, pens, rain poncho & daypack',
    ],
  },
  {
    id: 'DAY_HIKE_TRAIL',
    title: '🥾 Pinnacle / Hawk Mtn Day Hike',
    tempBandLabel: 'Half-Day / 5–12 Mile Ridge Trail Pack',
    gear: [
      '20L Daypack w/ BSA Ten Essentials (pocketknife, fire, first aid, light)',
      '2 Liters water + trail mix / jerky / electrolyte packets',
      'Broken-in trail boots/shoes + merino socks + blister moleskin',
      'Packable rain/wind shell + sun hat + sunglasses',
      'Printed trail map & compass + whistle + fully charged phone',
      'Trail trash Ziploc (Leave No Trace) + Scout Handbook for sign-offs',
    ],
  },
] as const

interface CampoutPackingStateWeb {
  activeTierId: string
  selectedScoutKey: string
  campoutTitle: string
  checkedKeysPipe: string
  customGearPipe: string
}

function parseCampoutState(raw?: string): CampoutPackingStateWeb {
  if (!raw) {
    return {
      activeTierId: 'SHOULDER_RAIN_CHILL',
      selectedScoutKey: 'aubree',
      campoutTitle: 'Hawk Mountain Weekend Campout',
      checkedKeysPipe: '',
      customGearPipe: '',
    }
  }
  try {
    const p = JSON.parse(raw)
    return {
      activeTierId: String(p.activeTierId || 'SHOULDER_RAIN_CHILL'),
      selectedScoutKey: String(p.selectedScoutKey || 'aubree'),
      campoutTitle: String(p.campoutTitle || 'Hawk Mountain Weekend Campout'),
      checkedKeysPipe: String(p.checkedKeysPipe || ''),
      customGearPipe: String(p.customGearPipe || ''),
    }
  } catch {
    return {
      activeTierId: 'SHOULDER_RAIN_CHILL',
      selectedScoutKey: 'aubree',
      campoutTitle: 'Hawk Mountain Weekend Campout',
      checkedKeysPipe: '',
      customGearPipe: '',
    }
  }
}

export function WeatherTierCampoutPackingWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const st = useMemo(() => parseCampoutState(settings[WEATHER_TIER_CAMPOUT_PACKING_KEY]), [settings])
  const [customDraft, setCustomDraft] = useState('')
  const [copied, setCopied] = useState(false)

  const tier = CAMPOUT_TIERS.find((t) => t.id === st.activeTierId) || CAMPOUT_TIERS[1]
  const checkedSet = useMemo(
    () => new Set(st.checkedKeysPipe ? st.checkedKeysPipe.split('||').filter(Boolean) : []),
    [st.checkedKeysPipe]
  )
  const customList = useMemo(
    () => (st.customGearPipe ? st.customGearPipe.split('||').filter(Boolean) : []),
    [st.customGearPipe]
  )

  const rows = useMemo(() => {
    const base = tier.gear.map((lbl, idx) => ({
      key: `${tier.id}:${st.selectedScoutKey}:${idx}`,
      label: lbl,
    }))
    const cust = customList.map((lbl, idx) => ({
      key: `${tier.id}:${st.selectedScoutKey}:c${idx}`,
      label: lbl,
    }))
    return [...base, ...cust]
  }, [tier, st.selectedScoutKey, customList])

  const packedCount = rows.filter((r) => checkedSet.has(r.key)).length

  const savePack = async (next: CampoutPackingStateWeb) => {
    await onSaveSettings({ [WEATHER_TIER_CAMPOUT_PACKING_KEY]: JSON.stringify(next) })
  }

  return (
    <CollapsibleV65Card
      title="Weather-Tiered Campout & Klondike Packing"
      subtitle={`${tier.tempBandLabel} · Hawk Mountain Council #528 · Synced w/ Alyssa`}
      badge={`${packedCount}/${rows.length} Packed`}
      badgeTone={rows.length > 0 && packedCount === rows.length ? 'emerald' : 'gold'}
      icon={<Compass className="w-5 h-5" />}
    >
      <div className="flex flex-wrap gap-1.5">
        {CAMPOUT_TIERS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => savePack({ ...st, activeTierId: t.id })}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              st.activeTierId === t.id
                ? 'bg-forest-800 text-white'
                : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
            }`}
          >
            {t.title}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['aubree', 'Aubree'],
            ['chase', 'Chase'],
            ['chad', 'Chad (Adult/ASM)'],
          ] as const
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => savePack({ ...st, selectedScoutKey: k })}
            className={`px-3 py-1 rounded-full text-xs font-bold ${
              st.selectedScoutKey === k
                ? 'bg-gold-500 text-forest-950'
                : 'border border-[var(--border-subtle)] text-[var(--ink-secondary)]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      <div className="space-y-1.5">
        {rows.map((r) => {
          const done = checkedSet.has(r.key)
          return (
            <label
              key={r.key}
              className="flex items-center gap-2.5 rounded-xl p-2.5 bg-[var(--surface-muted)]/40 border border-[var(--border-subtle)] cursor-pointer"
            >
              <input
                type="checkbox"
                checked={done}
                onChange={() => {
                  const next = new Set(checkedSet)
                  if (next.has(r.key)) next.delete(r.key)
                  else next.add(r.key)
                  savePack({ ...st, checkedKeysPipe: Array.from(next).sort().join('||') })
                }}
                className="w-4 h-4 accent-forest-800"
              />
              <span className={`text-xs ${done ? 'line-through opacity-65' : 'font-semibold'}`}>
                {r.label}
              </span>
            </label>
          )
        })}
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          type="text"
          value={customDraft}
          onChange={(e) => setCustomDraft(e.target.value)}
          placeholder="Add custom troop / personal gear..."
          className="flex-1 min-w-[160px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
        />
        <button
          type="button"
          onClick={() => {
            const clean = customDraft.trim().replace(/\|\|/g, ' ')
            if (!clean) return
            savePack({
              ...st,
              customGearPipe: Array.from(new Set([...customList, clean])).join('||'),
            })
            setCustomDraft('')
          }}
          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-forest-800 text-white text-xs font-bold"
        >
          <Plus className="w-3.5 h-3.5" /> Add
        </button>
        <button
          type="button"
          onClick={() => {
            const txt = `${tier.title} (${st.selectedScoutKey})\n` +
              rows.map((r) => `${checkedSet.has(r.key) ? '[x]' : '[ ]'} ${r.label}`).join('\n')
            navigator.clipboard?.writeText(txt)
            setCopied(true)
            setTimeout(() => setCopied(false), 1800)
          }}
          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Copied' : 'Copy List'}
        </button>
        <button
          type="button"
          onClick={() => {
            const prefix = `${st.activeTierId}:`
            const rem = Array.from(checkedSet).filter((k) => !k.startsWith(prefix))
            savePack({ ...st, checkedKeysPipe: rem.join('||') })
          }}
          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Reset Tier
        </button>
      </div>
    </CollapsibleV65Card>
  )
}

// ============================================================================
// 4. DUAL-KIA VIN, BULB, FILTER, WIPER & LUG-TORQUE GLOVEBOX SPEC SHEET WEB CARD
//    (2-Way Co-Captain Synced with Alyssa's iPhone 15 Plus)
// ============================================================================

interface KiaPartsSpecWeb {
  vehicleId: 'kia-2023' | 'kia-2016'
  vehicleTitle: string
  engineLabel: string
  oilViscosityAndCapacity: string
  oilFilterPart: string
  engineAirFilterPart: string
  cabinAirFilterPart: string
  wiperBladeSizes: string
  bulbCodes: string
  coldTirePsi: string
  wheelLugTorque: string
  vin: string
  paPlate: string
  ezPassTag: string
  customPartNotes: string
}

const DEFAULT_KIA_SPECS: KiaPartsSpecWeb[] = [
  {
    vehicleId: 'kia-2023',
    vehicleTitle: '2023 Kia Soul (Chad Clinic & Commute)',
    engineLabel: '2.0L Nu Atkinson MPI 4-Cyl (IVT)',
    oilViscosityAndCapacity: 'SAE 0W-20 Full Synthetic · 4.2 qt (w/ filter)',
    oilFilterPart: 'OEM 26300-35505 (Wix 51334 / Mobil1 M1-104A)',
    engineAirFilterPart: 'OEM 28113-F2000',
    cabinAirFilterPart: 'OEM 97133-F2000 (behind glovebox, 2-clip drop)',
    wiperBladeSizes: '24" Driver · 20" Passenger · 10" Rear Liftgate',
    bulbCodes: 'Headlamp: 9005 (HB3) / LED · Brake/Tail: 2357 · Front Turn: PY21W',
    coldTirePsi: '33 PSI Front / 33 PSI Rear (Compact Spare 60 PSI)',
    wheelLugTorque: '79–94 ft-lbs (11–13 kgf·m · 21mm deep socket)',
    vin: '',
    paPlate: '',
    ezPassTag: 'PA Turnpike E-ZPass Primary',
    customPartNotes: 'Drain plug crush washer 21513-23001 (14mm) · Torque drain bolt 25–33 ft-lbs',
  },
  {
    vehicleId: 'kia-2016',
    vehicleTitle: '2016 Kia Soul (Alyssa Co-Captain & 19508)',
    engineLabel: '1.6L Gamma GDI / 2.0L Nu GDI 4-Cyl',
    oilViscosityAndCapacity: 'SAE 5W-20 Full Synthetic · 3.8–4.2 qt (w/ filter)',
    oilFilterPart: 'OEM 26300-35505 (Wix 51334 / Fram XG9688)',
    engineAirFilterPart: 'OEM 28113-B2000',
    cabinAirFilterPart: 'OEM 97133-B2000',
    wiperBladeSizes: '24" Driver · 20" Passenger · 11" Rear Liftgate',
    bulbCodes: 'Headlamp: H4 (9003) / H13 · Brake/Tail: 2357 · Turn: 1157NA',
    coldTirePsi: '33 PSI Front / 33 PSI Rear (Compact Spare 60 PSI)',
    wheelLugTorque: '79–94 ft-lbs (11–13 kgf·m · 21mm deep socket)',
    vin: '',
    paPlate: '',
    ezPassTag: 'PA Turnpike E-ZPass Secondary',
    customPartNotes: 'Both 2023 & 2016 Souls share OEM 26300-35505 oil filters — buy 2-packs!',
  },
]

function parseKiaSpecs(raw?: string): KiaPartsSpecWeb[] {
  if (!raw) return DEFAULT_KIA_SPECS
  try {
    const p = JSON.parse(raw)
    const arr = Array.isArray(p) ? p : p.vehicles
    if (!Array.isArray(arr)) return DEFAULT_KIA_SPECS
    return DEFAULT_KIA_SPECS.map((def) => {
      const match = arr.find((x: Record<string, unknown>) => x.vehicleId === def.vehicleId)
      if (!match) return def
      return {
        ...def,
        vin: String(match.vin ?? def.vin),
        paPlate: String(match.paPlate ?? def.paPlate),
        ezPassTag: String(match.ezPassTag ?? def.ezPassTag),
        customPartNotes: String(match.customPartNotes ?? def.customPartNotes),
      }
    })
  } catch {
    return DEFAULT_KIA_SPECS
  }
}

export function DualKiaPartsAndTorqueGloveboxWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const specs = useMemo(() => parseKiaSpecs(settings[DUAL_KIA_PARTS_GLOVEBOX_KEY]), [settings])
  const [selectedId, setSelectedId] = useState<'kia-2023' | 'kia-2016'>('kia-2023')
  const active = specs.find((s) => s.vehicleId === selectedId) || specs[0]

  const [vin, setVin] = useState(active.vin)
  const [paPlate, setPaPlate] = useState(active.paPlate)
  const [ezPass, setEzPass] = useState(active.ezPassTag)
  const [notes, setNotes] = useState(active.customPartNotes)
  const [copied, setCopied] = useState(false)

  const switchVehicle = (vid: 'kia-2023' | 'kia-2016') => {
    setSelectedId(vid)
    const nextSpec = specs.find((s) => s.vehicleId === vid) || specs[0]
    setVin(nextSpec.vin)
    setPaPlate(nextSpec.paPlate)
    setEzPass(nextSpec.ezPassTag)
    setNotes(nextSpec.customPartNotes)
  }

  return (
    <CollapsibleV65Card
      title="Dual-Kia Parts, Filter, Bulb & Torque Sheet"
      subtitle="Auto-parts counter & driveway wrenching specs for 2023 & 2016 Kia Soul · Synced w/ Alyssa"
      badge="79–94 ft-lbs"
      icon={<Wrench className="w-5 h-5" />}
    >
      <div className="flex gap-2">
        {specs.map((s) => (
          <button
            key={s.vehicleId}
            type="button"
            onClick={() => switchVehicle(s.vehicleId)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold ${
              s.vehicleId === selectedId
                ? 'bg-forest-800 text-white'
                : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
            }`}
          >
            {s.vehicleId === 'kia-2023' ? '🚗 2023 Kia Soul' : '🚙 2016 Kia Soul'}
          </button>
        ))}
      </div>

      <div className="rounded-2xl p-4 bg-[var(--surface-muted)]/50 border border-[var(--border-subtle)] space-y-1.5 text-xs">
        <p className="text-sm font-extrabold">{active.vehicleTitle}</p>
        <p className="text-[11px] text-[var(--ink-secondary)]">Engine: {active.engineLabel}</p>
        <p><strong>🛢️ Oil:</strong> {active.oilViscosityAndCapacity}</p>
        <p><strong>🔩 Oil Filter:</strong> {active.oilFilterPart}</p>
        <p><strong>🌬️ Air Filters:</strong> Engine {active.engineAirFilterPart} · Cabin {active.cabinAirFilterPart}</p>
        <p><strong>🌧️ Wipers:</strong> {active.wiperBladeSizes}</p>
        <p><strong>💡 Bulbs:</strong> {active.bulbCodes}</p>
        <p><strong>🛞 Cold Tire PSI:</strong> {active.coldTirePsi}</p>
        <p><strong>🔧 Wheel Lug Torque:</strong> {active.wheelLugTorque}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <input
          type="text"
          value={vin}
          onChange={(e) => setVin(e.target.value)}
          placeholder="VIN (17-char)"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs uppercase"
        />
        <input
          type="text"
          value={paPlate}
          onChange={(e) => setPaPlate(e.target.value)}
          placeholder="PA License Plate"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs uppercase"
        />
        <input
          type="text"
          value={ezPass}
          onChange={(e) => setEzPass(e.target.value)}
          placeholder="E-ZPass Transponder #"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
        />
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Parts / Wrench Notes"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={async () => {
            const next = specs.map((s) =>
              s.vehicleId === active.vehicleId
                ? {
                    ...s,
                    vin: vin.trim().toUpperCase(),
                    paPlate: paPlate.trim().toUpperCase(),
                    ezPassTag: ezPass.trim(),
                    customPartNotes: notes.trim(),
                  }
                : s
            )
            await onSaveSettings({ [DUAL_KIA_PARTS_GLOVEBOX_KEY]: JSON.stringify({ vehicles: next }) })
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-forest-800 text-white text-xs font-bold"
        >
          <Check className="w-3.5 h-3.5" /> Save Specs
        </button>
        <button
          type="button"
          onClick={() => {
            const summary = [
              `${active.vehicleTitle}`,
              vin ? `VIN: ${vin}` : '',
              `Oil: ${active.oilViscosityAndCapacity}`,
              `Oil Filter: ${active.oilFilterPart}`,
              `Air: ${active.engineAirFilterPart} | Cabin: ${active.cabinAirFilterPart}`,
              `Wipers: ${active.wiperBladeSizes}`,
              `Cold PSI: ${active.coldTirePsi} | Lug Torque: ${active.wheelLugTorque}`,
            ]
              .filter(Boolean)
              .join('\n')
            navigator.clipboard?.writeText(summary)
            setCopied(true)
            setTimeout(() => setCopied(false), 1800)
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Copied!' : 'Copy for Auto Parts Counter'}
        </button>
      </div>
    </CollapsibleV65Card>
  )
}

// ============================================================================
// 5. MOM (DONNA) ERRAND & CLINIC-CORRIDOR SHIFT BUNDLER WEB CARD
//    (2-Way Co-Captain Synced with Alyssa's iPhone 15 Plus)
// ============================================================================

interface DonnaCorridorErrandWeb {
  id: string
  title: string
  stopLocation: string
  corridorKey: string
  completed: boolean
  notes: string
}

const DONNA_CORRIDORS = [
  ['US422_WEST_BERKS', 'US-422 W · Exeter / Reading / Wyomissing / West Lawn'],
  ['US422_EAST_MONTCO', 'US-422 E · Douglassville / Pottstown / Oaks / KoP'],
  ['PA100_CHESTER', 'PA-100 / US-202 · Exton / West Chester'],
  ['US222_LANCASTER', 'I-176 / US-222 S · Morgantown / Lancaster'],
  ['BIRDSBORO_19508', 'Birdsboro 19508 Local Home Loop'],
] as const

const DEFAULT_DONNA_ERRANDS: DonnaCorridorErrandWeb[] = [
  {
    id: 'donna-rx-exeter',
    title: "Pick up Mom's pharmacy refill & drop off",
    stopLocation: 'Exeter / US-422 W Pharmacy',
    corridorKey: 'US422_WEST_BERKS',
    completed: false,
    notes: 'Zero detour on way home from Exeter or Wyomissing clinic',
  },
  {
    id: 'donna-grocery-422e',
    title: "Redner's / Giant pantry staples for Mom (Donna)",
    stopLocation: 'Douglassville / Pottstown US-422 E',
    corridorKey: 'US422_EAST_MONTCO',
    completed: false,
    notes: 'Grab right after 4:30 PM clock-out heading back to 19508',
  },
]

function corridorForClinicIdWeb(clinicId: string): string {
  const c = clinicId.toLowerCase()
  if (['exeter', 'wyomissing', 'west-lawn', 'reading', 'shillington', 'muhlenberg', 'hamburg'].includes(c))
    return 'US422_WEST_BERKS'
  if (['douglassville', 'pottstown', 'limerick', 'collegeville', 'oaks', 'phoenixville', 'king-of-prussia', 'audubon', 'paoli'].includes(c))
    return 'US422_EAST_MONTCO'
  if (['exton', 'west-chester', 'downingtown', 'malvern', 'chadds-ford', 'kennett-square', 'media'].includes(c))
    return 'PA100_CHESTER'
  if (['lancaster', 'ephrata', 'lititz', 'lebanon', 'york', 'hershey'].includes(c))
    return 'US222_LANCASTER'
  return 'BIRDSBORO_19508'
}

function parseDonnaErrands(raw?: string): DonnaCorridorErrandWeb[] {
  if (!raw) return DEFAULT_DONNA_ERRANDS
  try {
    const p = JSON.parse(raw)
    const arr = Array.isArray(p) ? p : p.errands
    if (!Array.isArray(arr) || arr.length === 0) return DEFAULT_DONNA_ERRANDS
    return arr.map((o: Record<string, unknown>) => ({
      id: String(o.id || `donna-${Math.random().toString(36).slice(2, 8)}`),
      title: String(o.title || ''),
      stopLocation: String(o.stopLocation || ''),
      corridorKey: String(o.corridorKey || 'BIRDSBORO_19508'),
      completed: Boolean(o.completed),
      notes: String(o.notes || ''),
    }))
  } catch {
    return DEFAULT_DONNA_ERRANDS
  }
}

export function DonnaErrandAndShiftBundlerWebCard({
  shifts,
  clinics,
  settings,
  onSaveSettings,
}: {
  shifts: Shift[]
  clinics: Clinic[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const today = todayIso()
  const errands = useMemo(() => parseDonnaErrands(settings[DONNA_ERRAND_BUNDLER_KEY]), [settings])
  const [titleDraft, setTitleDraft] = useState('')
  const [stopDraft, setStopDraft] = useState('')
  const [corridorKey, setCorridorKey] = useState('US422_WEST_BERKS')
  const [copiedId, setCopiedId] = useState('')

  const bundled = useMemo(() => {
    const upcoming = [...shifts]
      .filter((s) => s.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 14)
    return errands.map((errand) => {
      const match = upcoming.find(
        (sh) => errand.corridorKey === 'BIRDSBORO_19508' || corridorForClinicIdWeb(sh.clinic_id) === errand.corridorKey
      )
      const clinic = match ? clinics.find((c) => c.id === match.clinic_id) : undefined
      return {
        errand,
        matchedDate: match?.date || today,
        matchedClinic: clinic?.name || (match ? match.clinic_id : 'Next Off-Day 19508 Run'),
        zeroDetour: Boolean(match),
        etaLabel: '4:50 PM',
      }
    })
  }, [errands, shifts, clinics, today])

  const saveErrands = async (next: DonnaCorridorErrandWeb[]) => {
    await onSaveSettings({ [DONNA_ERRAND_BUNDLER_KEY]: JSON.stringify({ errands: next }) })
  }

  return (
    <CollapsibleV65Card
      title="Mom (Donna) Errand & Shift-Corridor Bundler"
      subtitle="Pairs Mom's pharmacy, grocery & drop-offs with zero-detour Dermatology Partners shift corridors · Synced w/ Alyssa"
      badge={`${errands.filter((e) => !e.completed).length} Open`}
      icon={<HeartHandshake className="w-5 h-5" />}
    >
      <div className="space-y-2.5">
        {bundled.map((m) => (
          <div
            key={m.errand.id}
            className="rounded-2xl p-3.5 border border-[var(--border-subtle)] bg-[var(--surface-muted)]/40 space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <label className="flex items-start gap-2.5 cursor-pointer flex-1">
                <input
                  type="checkbox"
                  checked={m.errand.completed}
                  onChange={() =>
                    saveErrands(
                      errands.map((e) => (e.id === m.errand.id ? { ...e, completed: !e.completed } : e))
                    )
                  }
                  className="mt-0.5 w-4 h-4 accent-forest-800"
                />
                <div>
                  <p className={`text-xs sm:text-sm font-bold ${m.errand.completed ? 'line-through opacity-65' : ''}`}>
                    {m.errand.title}
                  </p>
                  <p className="text-[11px] text-[var(--ink-secondary)]">
                    {m.errand.stopLocation} ·{' '}
                    {DONNA_CORRIDORS.find((c) => c[0] === m.errand.corridorKey)?.[1] || m.errand.corridorKey}
                  </p>
                </div>
              </label>
              <button
                type="button"
                onClick={() => saveErrands(errands.filter((e) => e.id !== m.errand.id))}
                className="p-1 text-[var(--ink-secondary)] hover:text-red-600"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="font-bold text-forest-800 dark:text-gold-300">
                {m.zeroDetour
                  ? `🛣️ Zero-Detour Shift: ${m.matchedDate} (${m.matchedClinic} · ~${m.etaLabel})`
                  : `📅 Bundle on ${m.matchedClinic}`}
              </span>
              <button
                type="button"
                onClick={() => {
                  const sms = `Hi Mom! I'm working at Dermatology Partners ${m.matchedClinic} on ${m.matchedDate}, so I'll pass right by ${m.errand.stopLocation || 'your corridor'} around ${m.etaLabel} on my way home to Birdsboro to handle '${m.errand.title}'. Need anything else while I'm stopping?`
                  navigator.clipboard?.writeText(sms)
                  setCopiedId(m.errand.id)
                  setTimeout(() => setCopiedId(''), 1800)
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] font-semibold"
              >
                {copiedId === m.errand.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copiedId === m.errand.id ? 'Copied ETA!' : 'Text Mom ETA'}
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
        <select
          value={corridorKey}
          onChange={(e) => setCorridorKey(e.target.value)}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-2 text-xs"
        >
          {DONNA_CORRIDORS.map(([k, lbl]) => (
            <option key={k} value={k}>
              {lbl}
            </option>
          ))}
        </select>
        <input
          type="text"
          value={titleDraft}
          onChange={(e) => setTitleDraft(e.target.value)}
          placeholder="Mom (Donna) Errand / Rx..."
          className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
        />
        <div className="flex gap-2">
          <input
            type="text"
            value={stopDraft}
            onChange={(e) => setStopDraft(e.target.value)}
            placeholder="Store / Stop"
            className="flex-1 min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
          />
          <button
            type="button"
            onClick={() => {
              if (!titleDraft.trim()) return
              saveErrands([
                {
                  id: `donna-${Math.random().toString(36).slice(2, 8)}`,
                  title: titleDraft.trim(),
                  stopLocation: stopDraft.trim() || 'On Corridor',
                  corridorKey,
                  completed: false,
                  notes: '',
                },
                ...errands,
              ])
              setTitleDraft('')
              setStopDraft('')
            }}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-forest-800 text-white text-xs font-bold shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </CollapsibleV65Card>
  )
}

// ============================================================================
// 6. LATE-NIGHT PHILLY GAME VS. TOMORROW'S LEAVE-BY SLEEP GUARD WEB CARD
// ============================================================================

interface PhillySleepPrefsWeb {
  targetSleepHours: number
  morningPrepMinutes: number
  manualGameTitleOverride: string
  manualStartHhMm24: string
}

function parsePhillySleepPrefs(raw?: string): PhillySleepPrefsWeb {
  if (!raw) return { targetSleepHours: 7.5, morningPrepMinutes: 45, manualGameTitleOverride: '', manualStartHhMm24: '' }
  try {
    const p = JSON.parse(raw)
    return {
      targetSleepHours: Math.max(5.5, Math.min(9.5, Number(p.targetSleepHours) || 7.5)),
      morningPrepMinutes: Math.max(15, Math.min(120, Number(p.morningPrepMinutes) || 45)),
      manualGameTitleOverride: String(p.manualGameTitleOverride || ''),
      manualStartHhMm24: String(p.manualStartHhMm24 || ''),
    }
  } catch {
    return { targetSleepHours: 7.5, morningPrepMinutes: 45, manualGameTitleOverride: '', manualStartHhMm24: '' }
  }
}

function parseKickoffMin(text: string, fallback = 19 * 60): number {
  const t = text.trim()
  if (/^\d{2}:\d{2}$/.test(t)) {
    const [h, m] = t.split(':').map(Number)
    return h * 60 + m
  }
  const m = t.match(/(\d{1,2}):(\d{2})\s*([AaPp][Mm])/)
  if (m) {
    let hr = Number(m[1])
    const mn = Number(m[2])
    const ap = m[3].toUpperCase()
    if (ap === 'PM' && hr !== 12) hr += 12
    if (ap === 'AM' && hr === 12) hr = 0
    return hr * 60 + mn
  }
  return fallback
}

function minTo12h(totalRaw: number): string {
  const mod = ((totalRaw % 1440) + 1440) % 1440
  const hh = String(Math.floor(mod / 60)).padStart(2, '0')
  const mm = String(mod % 60).padStart(2, '0')
  return formatTime12h(`${hh}:${mm}`)
}

export function LatePhillyGameSleepGuardWebCard({
  phillyTeams,
  shifts,
  clinics,
  settings,
  onSaveSettings,
}: {
  phillyTeams: PhillyTeam[]
  shifts: Shift[]
  clinics: Clinic[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const prefs = useMemo(() => parsePhillySleepPrefs(settings[PHILLY_SLEEP_GUARD_PREFS_KEY]), [settings])
  const [manualStart, setManualStart] = useState(prefs.manualStartHhMm24)

  const tomorrowIso = useMemo(() => {
    const d = new Date()
    d.setDate(d.getDate() + 1)
    return d.toISOString().slice(0, 10)
  }, [])

  const tomorrowShift = useMemo(() => shifts.find((s) => s.date === tomorrowIso), [shifts, tomorrowIso])
  const tomorrowClinic = useMemo(
    () => clinics.find((c) => c.id === tomorrowShift?.clinic_id),
    [clinics, tomorrowShift]
  )

  const verdicts = useMemo(() => {
    let leaveByMin = 9 * 60
    let wakeUpMin = 7 * 60 + 30
    let lightsOutMin = 23 * 60 + 30
    if (tomorrowShift) {
      const lb = tomorrowShift.leave_by || '07:00'
      const [lh, lm] = lb.split(':').map((x) => Number(x) || 0)
      leaveByMin = lh * 60 + lm
      wakeUpMin = Math.max(240, leaveByMin - prefs.morningPrepMinutes)
      lightsOutMin = 1440 + wakeUpMin - Math.round(prefs.targetSleepHours * 60)
    }

    const list =
      phillyTeams.length > 0
        ? phillyTeams
        : [
            { id: 'eagles', name: 'Eagles', league: 'NFL', record: '—', last_score: '', next_game: '8:15 PM', notes: '', updated_at: '' },
            { id: 'sixers', name: '76ers', league: 'NBA', record: '—', last_score: '', next_game: '7:00 PM', notes: '', updated_at: '' },
            { id: 'flyers', name: 'Flyers', league: 'NHL', record: '—', last_score: '', next_game: '7:30 PM', notes: '', updated_at: '' },
            { id: 'phillies', name: 'Phillies', league: 'MLB', record: '—', last_score: '', next_game: '6:40 PM', notes: '', updated_at: '' },
          ]

    return list.map((team, idx) => {
      const startMin =
        idx === 0 && prefs.manualStartHhMm24
          ? parseKickoffMin(prefs.manualStartHhMm24, 20 * 60 + 15)
          : parseKickoffMin(team.next_game, 19 * 60)
      const dur = ['NFL', 'MLB'].includes(team.league.toUpperCase()) ? 190 : 155
      const endMin = startMin + dur
      const badge = !tomorrowShift
        ? '🟢 Off-Clinic Tomorrow — Watch Full Game Live'
        : endMin <= lightsOutMin + 15
          ? `🟢 Full Game Clear · Lights Out ${minTo12h(lightsOutMin)}`
          : startMin <= lightsOutMin - 45
            ? `🟡 Halftime Curfew · Lights Out ${minTo12h(lightsOutMin)}`
            : `🔴 Late Tip vs Early ${tomorrowClinic?.name || 'Clinic'} · DVR`
      return {
        team,
        startLabel: minTo12h(startMin),
        endLabel: minTo12h(endMin),
        lightsOutLabel: minTo12h(lightsOutMin),
        leaveByLabel: minTo12h(leaveByMin),
        badge,
      }
    })
  }, [phillyTeams, tomorrowShift, tomorrowClinic, prefs])

  const savePrefs = async (next: PhillySleepPrefsWeb) => {
    await onSaveSettings({ [PHILLY_SLEEP_GUARD_PREFS_KEY]: JSON.stringify(next) })
  }

  const top = verdicts[0]

  return (
    <CollapsibleV65Card
      title="Late Philly Game vs. Tomorrow Leave-By Sleep Guard"
      subtitle={
        tomorrowShift
          ? `Tomorrow (${tomorrowIso}): ${tomorrowClinic?.name || tomorrowShift.clinic_id} · Leave ${top?.leaveByLabel} · Lights Out ${top?.lightsOutLabel}`
          : `Tomorrow (${tomorrowIso}): Off-Clinic Day · No early alarm curfew`
      }
      badge={top?.lightsOutLabel || '7.5h Guard'}
      icon={<Moon className="w-5 h-5" />}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-bold">
          Sleep Target: {prefs.targetSleepHours.toFixed(1)}h · Morning Prep: {prefs.morningPrepMinutes}m
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              savePrefs({ ...prefs, targetSleepHours: Math.max(5.5, prefs.targetSleepHours - 0.5) })
            }
            className="px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] font-bold"
          >
            -0.5h
          </button>
          <button
            type="button"
            onClick={() =>
              savePrefs({ ...prefs, targetSleepHours: Math.min(9.0, prefs.targetSleepHours + 0.5) })
            }
            className="px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] font-bold"
          >
            +0.5h
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {verdicts.map((v) => (
          <div
            key={v.team.id}
            className="rounded-2xl p-3 border border-[var(--border-subtle)] bg-[var(--surface-muted)]/40 space-y-1"
          >
            <div className="flex items-center justify-between text-xs">
              <strong>
                {v.team.name} ({v.team.league})
              </strong>
              <span className="text-[var(--ink-secondary)]">
                {v.startLabel} → ~{v.endLabel}
              </span>
            </div>
            <p className="text-xs font-bold">{v.badge}</p>
          </div>
        ))}
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          value={manualStart}
          onChange={(e) => setManualStart(e.target.value)}
          placeholder="What-If Tonight Tip/Kickoff (e.g. 20:15 or 22:00)"
          className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
        />
        <button
          type="button"
          onClick={() => savePrefs({ ...prefs, manualStartHhMm24: manualStart.trim() })}
          className="px-3.5 py-2 rounded-xl bg-forest-800 text-white text-xs font-bold"
        >
          Test
        </button>
      </div>
    </CollapsibleV65Card>
  )
}

// ============================================================================
// 7. ANDROID AUTO MIRROR (PHASE 3) — 4-CHANNEL HANDS-FREE CAR AUDIO STUDIO &
//    STEERING-WHEEL MIC DRIVE-HOME VOICE INBOX WEB CARD
// ============================================================================

interface CarVoiceInboxNoteWeb {
  id: string
  createdDateIso: string
  createdTime12h: string
  category: string
  transcript: string
  sourceLabel: string
  promoted: boolean
}

function classifyTranscriptWeb(t: string): string {
  const lower = t.toLowerCase()
  if (['mom', 'donna', 'prescription', 'rx', 'pharmacy', 'redner'].some((k) => lower.includes(k)))
    return 'DONNA_ERRAND'
  if (['scout', 'frontier', 'hawk mountain', 'kittatinny', 'troop', 'pack', 'merit', 'eagle', 'campout'].some((k) => lower.includes(k)))
    return 'SCOUTING_528'
  if (['clinic', 'scrubs', 'sneaker', 'mileage', 'shift', 'biopsy', 'suture', 'clock'].some((k) => lower.includes(k)))
    return 'WORK_CLINIC'
  return 'FAMILY_19508'
}

function parseVoiceNotes(raw?: string): CarVoiceInboxNoteWeb[] {
  if (!raw) return []
  try {
    const p = JSON.parse(raw)
    const arr = Array.isArray(p) ? p : p.notes
    if (!Array.isArray(arr)) return []
    return arr.map((o: Record<string, unknown>) => ({
      id: String(o.id || `vnote-${Math.random().toString(36).slice(2, 8)}`),
      createdDateIso: String(o.createdDateIso || ''),
      createdTime12h: String(o.createdTime12h || ''),
      category: String(o.category || 'FAMILY_19508'),
      transcript: String(o.transcript || ''),
      sourceLabel: String(o.sourceLabel || '2023 Kia Soul Mic'),
      promoted: Boolean(o.promoted),
    }))
  } catch {
    return []
  }
}

export function AndroidAutoPhase3AudioAndVoiceInboxWebCard({
  clinics,
  shifts,
  vehicles,
  councilEvents,
  settings,
  onSaveSettings,
  onPromoteToFamilyHub,
}: {
  clinics: Clinic[]
  shifts: Shift[]
  vehicles: Vehicle[]
  councilEvents: CouncilEvent[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
  onPromoteToFamilyHub?: (lane: FamilyLane, title: string, notes: string) => Promise<void>
}) {
  const today = todayIso()
  const notes = useMemo(() => parseVoiceNotes(settings[ANDROID_AUTO_VOICE_INBOX_KEY]), [settings])
  const [draft, setDraft] = useState('')
  const [listening, setListening] = useState(false)

  const channels = useMemo(() => {
    const todayShift = shifts.find((s) => s.date === today)
    const todayClinic = clinics.find((c) => c.id === todayShift?.clinic_id)
    const donnaOpen = parseDonnaErrands(settings[DONNA_ERRAND_BUNDLER_KEY]).filter((e) => !e.completed)
    const purviewEvents = councilEvents.filter((e) => e.date >= today && isCouncilEventInPurview(e))
    const kia2023 = vehicles.find((v) => v.id === 'kia-2023') || vehicles[0]
    const oilLeft = kia2023
      ? Math.max(0, kia2023.oil_interval_miles - (kia2023.odometer - kia2023.last_oil_odometer))
      : 3500
    const openVoice = notes.filter((n) => !n.promoted)

    return [
      {
        id: 'channel:morning_commute',
        title: '☀️ Ch 1 · Morning Commute & Out-the-Door',
        subtitle: todayShift
          ? `${todayClinic?.name || todayShift.clinic_id} · Leave ${formatTime12h(todayShift.leave_by)}`
          : 'Off-Clinic Kia Day from Birdsboro 19508',
        script: todayShift
          ? `Good morning Chad. Today's clinic is Dermatology Partners ${todayClinic?.name || todayShift.clinic_id}, leave Birdsboro 19508 by ${formatTime12h(todayShift.leave_by)}.`
          : 'Good morning Chad. Today is an off-clinic Kia day from Birdsboro 19508.',
      },
      {
        id: 'channel:drive_home_donna',
        title: '🏡 Ch 2 · Drive-Home, Mom Errands & Sleep Guard',
        subtitle: `${donnaOpen.length} open Mom (Donna) corridor errands`,
        script:
          donnaOpen.length > 0
            ? `Drive-home check: ${donnaOpen.length} open Mom Donna errands, top item ${donnaOpen[0].title} at ${donnaOpen[0].stopLocation}.`
            : 'Drive-home check: Mom Donna errand list is completely clear.',
      },
      {
        id: 'channel:frontier_scouting',
        title: '⚜️ Ch 3 · Frontier #528 & Campout Loadout',
        subtitle: `${purviewEvents.length} strict Frontier / Hawk Mountain #528 events`,
        script:
          purviewEvents.length > 0
            ? `Next Frontier District or Hawk Mountain 528 event is ${purviewEvents[0].title} on ${purviewEvents[0].date}.`
            : 'Frontier District and Hawk Mountain Council 528 purview schedule is clear.',
      },
      {
        id: 'channel:kia_voice_inbox',
        title: `🎙️ Ch 4 · Kia Specs & Voice Inbox (${openVoice.length} Notes)`,
        subtitle: `2023 Kia Oil: ${oilLeft.toLocaleString()} mi left · 0W-20 · 33 PSI · 79–94 ft-lbs`,
        script:
          openVoice.length > 0
            ? `2023 Kia Soul has ${oilLeft} miles until oil change. You have ${openVoice.length} drive-home voice notes. Latest: ${openVoice[0].transcript}.`
            : `2023 Kia Soul has ${oilLeft} miles until oil change. Your drive-home voice inbox is clear.`,
      },
    ]
  }, [shifts, clinics, councilEvents, vehicles, settings, notes, today])

  const saveNotes = async (next: CarVoiceInboxNoteWeb[]) => {
    await onSaveSettings({ [ANDROID_AUTO_VOICE_INBOX_KEY]: JSON.stringify({ notes: next }) })
  }

  const addNote = async (rawText: string, source: string) => {
    const cleaned = rawText
      .trim()
      .replace(/^(capture|note|remind me to|remember to|add note|save note)\s+/i, '')
      .trim()
    if (!cleaned) return
    const now = new Date()
    const hh = String(now.getHours()).padStart(2, '0')
    const mm = String(now.getMinutes()).padStart(2, '0')
    const item: CarVoiceInboxNoteWeb = {
      id: `vnote-${Math.random().toString(36).slice(2, 8)}`,
      createdDateIso: today,
      createdTime12h: formatTime12h(`${hh}:${mm}`),
      category: classifyTranscriptWeb(cleaned),
      transcript: cleaned,
      sourceLabel: source,
      promoted: false,
    }
    await saveNotes([item, ...notes])
  }

  const startWebVoiceCapture = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => { start: () => void; onresult: (ev: { results: { transcript: string }[][] }) => void; onend: () => void }; webkitSpeechRecognition?: new () => { start: () => void; onresult: (ev: { results: { transcript: string }[][] }) => void; onend: () => void } }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => { start: () => void; onresult: (ev: { results: { transcript: string }[][] }) => void; onend: () => void } }).webkitSpeechRecognition
    if (!SpeechRec) return
    const rec = new SpeechRec()
    setListening(true)
    rec.onresult = (ev) => {
      const spoken = ev.results?.[0]?.[0]?.transcript || ''
      if (spoken) addNote(spoken, 'Browser Voice Mic')
    }
    rec.onend = () => setListening(false)
    rec.start()
  }

  return (
    <CollapsibleV65Card
      title="2023 Kia Soul · Phase 3 Audio Studio & Voice Inbox"
      subtitle="4 eyes-free car audio briefing channels + steering-wheel mic voice note capture (MediaBrowserServiceCompat)"
      badge={`${notes.filter((n) => !n.promoted).length} Inbox`}
      icon={<Mic className="w-5 h-5" />}
    >
      <div className="rounded-2xl p-3.5 bg-[var(--surface-muted)]/60 border border-[var(--border-subtle)] text-xs space-y-1">
        <p className="font-extrabold">🎙️ 2023 Kia Soul Steering-Wheel Voice Capture</p>
        <p className="text-[var(--ink-secondary)]">
          Press the Kia steering-wheel voice button and say{' '}
          <em>&quot;Play capture pick up Mom&apos;s prescription at Exeter on Geist Command Center&quot;</em> — it saves
          straight to your Drive-Home Voice Inbox and confirms over the car speakers!
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {channels.map((ch) => (
          <div
            key={ch.id}
            className="rounded-2xl p-3 border border-[var(--border-subtle)] bg-[var(--surface-muted)]/40 flex items-center justify-between gap-2"
          >
            <div className="min-w-0">
              <p className="text-xs font-extrabold truncate">{ch.title}</p>
              <p className="text-[11px] text-[var(--ink-secondary)] truncate">{ch.subtitle}</p>
            </div>
            <button
              type="button"
              onClick={() => speakWebScript(ch.script)}
              className="p-2 rounded-xl bg-forest-800 text-gold-300 shrink-0"
              title="Play Audio Briefing"
            >
              <Volume2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={startWebVoiceCapture}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-forest-800 text-white text-xs font-bold"
        >
          <Mic className="w-3.5 h-3.5" /> {listening ? 'Listening...' : 'Dictate'}
        </button>
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Or type quick drive-home note..."
          className="flex-1 min-w-[160px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
        />
        <button
          type="button"
          onClick={() => {
            if (!draft.trim()) return
            addNote(draft, 'Web Car Inbox')
            setDraft('')
          }}
          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-bold"
        >
          <Plus className="w-3.5 h-3.5" /> Save
        </button>
      </div>

      {notes.length > 0 && (
        <div className="space-y-2">
          {notes.slice(0, 8).map((n) => (
            <div
              key={n.id}
              className="rounded-2xl p-3 border border-[var(--border-subtle)] flex items-center justify-between gap-2 text-xs"
            >
              <div className="min-w-0">
                <p className="font-bold truncate">{n.transcript}</p>
                <p className="text-[11px] text-[var(--ink-secondary)]">
                  {n.category} · {n.createdDateIso} {n.createdTime12h} · {n.sourceLabel}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {!n.promoted && onPromoteToFamilyHub && (
                  <button
                    type="button"
                    onClick={async () => {
                      const lane: FamilyLane = n.category === 'DONNA_ERRAND' ? 'donna' : 'alyssa'
                      await onPromoteToFamilyHub(lane, n.transcript, `Captured via ${n.sourceLabel}`)
                      await saveNotes(notes.map((x) => (x.id === n.id ? { ...x, promoted: true } : x)))
                    }}
                    className="px-2.5 py-1 rounded-lg bg-gold-500/20 font-bold"
                  >
                    + Family
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => saveNotes(notes.filter((x) => x.id !== n.id))}
                  className="p-1 text-[var(--ink-secondary)] hover:text-red-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </CollapsibleV65Card>
  )
}
