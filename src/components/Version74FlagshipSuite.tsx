import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  Award,
  BookOpen,
  Car,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Droplets,
  Flame,
  Fuel,
  Gamepad2,
  Gauge,
  Home,
  KeyRound,
  MapPin,
  Mic,
  Package,
  Plus,
  ShieldCheck,
  Snowflake,
  Stethoscope,
  Trash2,
  Trees,
  Trophy,
  Wrench,
} from 'lucide-react'
import type {
  Clinic,
  MeritBadge,
  ScoutProgress,
  Shift,
  TimeEntry,
} from '../types'
import { isTimeEntryActive, todayIso } from '../utils/date'
import { COCAPTAIN_LIVE_ARRIVAL_KEY } from './Version70FlagshipSuite'

// ============================================================================
// GEIST COMMAND CENTER — SEASON 2 · WAVES 6–9 (v7.1.0 → v7.4.0) WEB & CO-CAPTAIN SUITE
// Covers all 26 roadmap deliverables across Waves 6, 7, 8, and 9 with 1:1
// JSON schema parity across Pixel Phone, 2023 Kia Soul 10.25" Android Auto,
// Pixel Watch 4, and Alyssa's iPhone 15 Plus Co-Captain App.
// ============================================================================

export const V74_CARPOOL_MATRIX_KEY = 'v74FamilyCarpoolMatrixJson'
export const V74_PAYSTUB_VARIANCE_KEY = 'v74PaystubVarianceLedgerJson'
export const V74_BIOPSY_FORMALIN_KEY = 'v74BiopsyFormalinCounterJson'
export const V74_BLUECARD_AGING_KEY = 'v74BlueCardAgingNudgesJson'
export const V74_WINTER_SALT_KEY = 'v74WinterSaltUndercarriageJson'
export const V74_CFB_PORTAL_MADDEN53_KEY = 'v74CfbPortalMadden53CutJson'

export const V74_SHARED_PANTRY_KEY = 'v74SharedPantryParJson'
export const V74_CLINIC_ACCESS_STRIP_KEY = 'v74FloatClinicAccessStripJson'
export const V74_KIDS_PAMPHLET_KEY = 'v74KidsPamphletProgressJson'
export const V74_GAS_SPREAD_KEY = 'v74CorridorGasSpreadJson'
export const V74_OPEN_WORLD_COLLECTIBLES_KEY = 'v74OpenWorldCollectiblesJson'

export const V74_KIDS_ROUTINE_STREAKS_KEY = 'v74KidsRoutineStreaksJson'
export const V74_LN2_CRYO_STOCK_KEY = 'v74Ln2CryoAndRoomStockJson'
export const V74_HOLIDAY_OT_OPTIMIZER_KEY = 'v74HolidayPayOtOptimizerJson'
export const V74_COMMISSIONER_BULLETS_KEY = 'v74CommissionerVoiceBulletsJson'
export const V74_KIA_WIPER_CABIN_BULB_KEY = 'v74KiaWiperCabinBulbJson'
export const V74_JURASSIC_ARCHITECT_KEY = 'v74JurassicParkArchitectJson'

export const V74_HOME_19508_SEASONAL_KEY = 'v74Home19508SeasonalLogJson'
export const V74_LUNCH_BREAK_COUNTDOWN_KEY = 'v74LunchBreakCountdownJson'
export const V74_KITTATINNY_PATCH_KEY = 'v74KittatinnyPatchVaultJson'
export const V74_TIRE_PSI_COLDSNAP_KEY = 'v74TirePsiColdSnapJson'
export const V74_WATCHDOGS_PHILLY_FRANCHISE_KEY = 'v74WatchDogsAndPhillyFranchiseJson'
export const V74_AUTO_MORNING_WEATHER_KEY = 'v74AutoMorningWeatherTierJson'

const HOME_RULE_ZERO_CLINIC_IDS = new Set([
  'pottstown',
  'douglassville',
  'exeter',
  'wyomissing',
  'west-lawn',
])

function safeParseJson<T>(raw: string | undefined, fallback: T): T {
  if (!raw || !raw.trim()) return fallback
  try {
    const p = JSON.parse(raw)
    return (p ?? fallback) as T
  } catch {
    return fallback
  }
}

function CollapsibleV74Card({
  title,
  subtitle,
  badge,
  waveTag,
  icon,
  defaultOpen = false,
  children,
}: {
  title: string
  subtitle: string
  badge?: string
  waveTag?: string
  icon: React.ReactNode
  defaultOpen?: boolean
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className="surface-card rounded-3xl p-5 sm:p-6 space-y-4">
      <div
        role="button"
        tabIndex={0}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            setOpen((v) => !v)
          }
        }}
        className="flex items-start justify-between gap-3 cursor-pointer select-none"
      >
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-2xl bg-forest-800 text-gold-300 shrink-0">{icon}</div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {waveTag && (
                <span className="px-2 py-0.5 rounded-full bg-forest-800 text-gold-300 text-[10px] font-extrabold uppercase tracking-wider">
                  {waveTag}
                </span>
              )}
              <h3 className="text-base sm:text-lg font-extrabold text-[var(--ink-primary)]">
                {title}
              </h3>
              {badge && (
                <span className="px-2.5 py-0.5 rounded-full bg-gold-500/20 text-forest-900 dark:text-gold-300 text-[11px] font-extrabold">
                  {badge}
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--ink-secondary)] mt-0.5">{subtitle}</p>
          </div>
        </div>
        <span className="p-1.5 rounded-xl bg-[var(--surface-muted)] text-[var(--ink-secondary)]">
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </div>
      {open && (
        <div className="space-y-4 pt-3 border-t border-[var(--border-subtle)]">{children}</div>
      )}
    </section>
  )
}

// ============================================================================
// WAVE 6.1 · FAMILY: WEEKLY KIDS' ACTIVITY CARPOOL WHO-DRIVES-WHO MATRIX
// ============================================================================

export interface CarpoolMatrixSlotWeb {
  id: string
  dayLabel: string
  youthName: string
  activityName: string
  timeWindow: string
  fieldOrSite: string
  dropoffDriver: string
  pickupDriver: string
}

const CARPOOL_DRIVERS = ['Chad · 2023 Kia', 'Alyssa · 2016 Kia', 'Grandma Donna']

export const DEFAULT_CARPOOL_SLOTS: CarpoolMatrixSlotWeb[] = [
  {
    id: 'cp-mon-troop',
    dayLabel: 'Mon',
    youthName: 'Aubree & Chase',
    activityName: 'Troop 595 Meeting',
    timeWindow: '7:00 PM – 8:30 PM',
    fieldOrSite: 'Birdsboro Troop Meeting Hall, PA 19508',
    dropoffDriver: 'Chad · 2023 Kia',
    pickupDriver: 'Chad · 2023 Kia',
  },
  {
    id: 'cp-tue-softball',
    dayLabel: 'Tue',
    youthName: 'Aubree',
    activityName: 'Fastpitch Softball Practice',
    timeWindow: '5:30 PM – 7:15 PM',
    fieldOrSite: 'Daniel Boone Softball Diamond, Birdsboro PA',
    dropoffDriver: 'Alyssa · 2016 Kia',
    pickupDriver: 'Chad · 2023 Kia',
  },
  {
    id: 'cp-wed-baseball',
    dayLabel: 'Wed',
    youthName: 'Chase',
    activityName: 'Baseball / BICYFL Practice',
    timeWindow: '5:30 PM – 7:00 PM',
    fieldOrSite: 'Rustic Park Athletic Fields, Birdsboro PA',
    dropoffDriver: 'Alyssa · 2016 Kia',
    pickupDriver: 'Alyssa · 2016 Kia',
  },
  {
    id: 'cp-thu-band',
    dayLabel: 'Thu',
    youthName: 'Aubree',
    activityName: 'Marching Band Rehearsal',
    timeWindow: '6:00 PM – 8:30 PM',
    fieldOrSite: 'Daniel Boone Area High School Stadium, Birdsboro PA',
    dropoffDriver: 'Grandma Donna',
    pickupDriver: 'Chad · 2023 Kia',
  },
  {
    id: 'cp-sat-games',
    dayLabel: 'Sat',
    youthName: 'Aubree & Chase',
    activityName: 'Weekend BICYFL / Diamond Gameday',
    timeWindow: '9:00 AM – 1:00 PM',
    fieldOrSite: 'Exeter / Birdsboro Youth Complex, PA',
    dropoffDriver: 'Chad · 2023 Kia',
    pickupDriver: 'Alyssa · 2016 Kia',
  },
]

export function FamilyCarpoolMatrixWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const slots = useMemo<CarpoolMatrixSlotWeb[]>(() => {
    const p = safeParseJson<{ slots?: CarpoolMatrixSlotWeb[] }>(
      settings[V74_CARPOOL_MATRIX_KEY],
      {}
    )
    return Array.isArray(p.slots) && p.slots.length > 0 ? p.slots : DEFAULT_CARPOOL_SLOTS
  }, [settings[V74_CARPOOL_MATRIX_KEY]])

  const [newDay, setNewDay] = useState('Fri')
  const [newYouth, setNewYouth] = useState('Aubree')
  const [newActivity, setNewActivity] = useState('')
  const newTime = '5:30 PM – 7:00 PM'
  const [newField, setNewField] = useState('')

  const saveSlots = async (next: CarpoolMatrixSlotWeb[]) => {
    await onSaveSettings({ [V74_CARPOOL_MATRIX_KEY]: JSON.stringify({ slots: next }) })
  }

  const cycleDriver = (cur: string) => {
    const idx = CARPOOL_DRIVERS.indexOf(cur)
    return CARPOOL_DRIVERS[(idx + 1) % CARPOOL_DRIVERS.length]
  }

  const chadLegs = slots.reduce(
    (acc, s) =>
      acc +
      (s.dropoffDriver.startsWith('Chad') ? 1 : 0) +
      (s.pickupDriver.startsWith('Chad') ? 1 : 0),
    0
  )
  const alyssaLegs = slots.reduce(
    (acc, s) =>
      acc +
      (s.dropoffDriver.startsWith('Alyssa') ? 1 : 0) +
      (s.pickupDriver.startsWith('Alyssa') ? 1 : 0),
    0
  )
  const donnaLegs = slots.reduce(
    (acc, s) =>
      acc +
      (s.dropoffDriver.includes('Donna') ? 1 : 0) +
      (s.pickupDriver.includes('Donna') ? 1 : 0),
    0
  )

  return (
    <CollapsibleV74Card
      waveTag="Wave 6"
      title="Weekly Kids' Carpool Who-Drives-Who Matrix"
      subtitle="Chad 2023 Kia vs Alyssa 2016 Kia vs Grandma Donna — 2-way synced & mirrored to 2023 Kia Soul Android Auto"
      badge={`Chad ${chadLegs} · Alyssa ${alyssaLegs} · Donna ${donnaLegs}`}
      icon={<Car className="w-5 h-5" />}
      defaultOpen
    >
      <div className="space-y-2.5">
        {slots.map((slot) => (
          <div
            key={slot.id}
            className="rounded-2xl bg-[var(--surface-muted)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded-lg bg-forest-800 text-gold-300 text-xs font-extrabold">
                  {slot.dayLabel}
                </span>
                <span className="text-sm font-extrabold text-[var(--ink-primary)]">
                  {slot.youthName} · {slot.activityName}
                </span>
                <span className="text-xs text-[var(--ink-secondary)]">{slot.timeWindow}</span>
              </div>
              <div className="text-xs text-[var(--ink-secondary)] mt-1 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-gold-500 shrink-0" />
                <span>{slot.fieldOrSite}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  saveSlots(
                    slots.map((s) =>
                      s.id === slot.id
                        ? { ...s, dropoffDriver: cycleDriver(s.dropoffDriver) }
                        : s
                    )
                  )
                }
                className="px-3 py-1.5 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs font-bold hover:border-gold-400"
              >
                Drop: <span className="font-extrabold">{slot.dropoffDriver}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  saveSlots(
                    slots.map((s) =>
                      s.id === slot.id
                        ? { ...s, pickupDriver: cycleDriver(s.pickupDriver) }
                        : s
                    )
                  )
                }
                className="px-3 py-1.5 rounded-xl bg-forest-800 text-white text-xs font-bold"
              >
                Pick: <span className="text-gold-300 font-extrabold">{slot.pickupDriver}</span>
              </button>
              <button
                type="button"
                onClick={() => saveSlots(slots.filter((s) => s.id !== slot.id))}
                className="p-1.5 rounded-xl text-[var(--ink-secondary)] hover:text-red-500"
                title="Remove slot"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-2">
        <select
          value={newDay}
          onChange={(e) => setNewDay(e.target.value)}
          className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-muted)] border border-[var(--border-subtle)] font-bold"
        >
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        <select
          value={newYouth}
          onChange={(e) => setNewYouth(e.target.value)}
          className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-muted)] border border-[var(--border-subtle)] font-bold"
        >
          {['Aubree', 'Chase', 'Aubree & Chase'].map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
        <input
          value={newActivity}
          onChange={(e) => setNewActivity(e.target.value)}
          placeholder="Activity (Softball / Band / BICYFL)"
          className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
        />
        <input
          value={newField}
          onChange={(e) => setNewField(e.target.value)}
          placeholder="Field / School Address"
          className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
        />
        <button
          type="button"
          onClick={() => {
            if (!newActivity.trim()) return
            const added: CarpoolMatrixSlotWeb = {
              id: `cp-${Date.now()}`,
              dayLabel: newDay,
              youthName: newYouth,
              activityName: newActivity.trim(),
              timeWindow: newTime,
              fieldOrSite: newField.trim() || 'Birdsboro, PA 19508',
              dropoffDriver: 'Chad · 2023 Kia',
              pickupDriver: 'Alyssa · 2016 Kia',
            }
            saveSlots([...slots, added])
            setNewActivity('')
            setNewField('')
          }}
          className="rounded-xl px-3 py-2 bg-forest-800 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1"
        >
          <Plus className="w-3.5 h-3.5 text-gold-300" /> Add Slot
        </button>
      </div>
    </CollapsibleV74Card>
  )
}

// ============================================================================
// WAVE 6.2 · WORK: ANNUAL MILEAGE & PAYSTUB VARIANCE ALERT
// ============================================================================

export interface PaystubCheckEntryWeb {
  id: string
  payDateIso: string
  periodStartIso: string
  periodEndIso: string
  paidMileageUsd: number
}

export function AnnualMileagePaystubVarianceWebCard({
  shifts,
  settings,
  onSaveSettings,
}: {
  shifts: Shift[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const rate = Number(settings.reimbRatePerMile || 0.76)
  const deduct = Number(settings.reimbDeductionMiles || 6.9)

  const entries = useMemo<PaystubCheckEntryWeb[]>(() => {
    const p = safeParseJson<{ entries?: PaystubCheckEntryWeb[] }>(
      settings[V74_PAYSTUB_VARIANCE_KEY],
      {}
    )
    return Array.isArray(p.entries) ? p.entries : []
  }, [settings[V74_PAYSTUB_VARIANCE_KEY]])

  const today = todayIso()
  const defaultStart = useMemo(() => {
    const d = new Date()
    d.setDate(d.getDate() - 14)
    return d.toISOString().slice(0, 10)
  }, [])

  const payDate = today
  const [pStart, setPStart] = useState(defaultStart)
  const [pEnd, setPEnd] = useState(today)
  const [paidReimbStr, setPaidReimbStr] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const computeExpectedMileageUsd = (startIso: string, endIso: string) => {
    return shifts
      .filter((s) => s.date >= startIso && s.date <= endIso)
      .reduce((sum, s) => {
        if (HOME_RULE_ZERO_CLINIC_IDS.has(s.clinic_id)) return sum
        const rt = Number(s.round_trip_miles || 0)
        const eligible = Math.max(0, rt - deduct)
        return sum + eligible * rate
      }, 0)
  }

  const evaluated = useMemo(
    () =>
      entries.map((e) => {
        const expected = computeExpectedMileageUsd(e.periodStartIso, e.periodEndIso)
        const variance = Number((e.paidMileageUsd - expected).toFixed(2))
        return {
          ...e,
          expectedUsd: Number(expected.toFixed(2)),
          varianceUsd: variance,
          flaggedShort: variance < -1.5,
        }
      }),
    [entries, shifts, rate, deduct]
  )

  const ytdExpected = shifts
    .filter((s) => s.date.slice(0, 4) === today.slice(0, 4))
    .reduce((sum, s) => {
      if (HOME_RULE_ZERO_CLINIC_IDS.has(s.clinic_id)) return sum
      return sum + Math.max(0, Number(s.round_trip_miles || 0) - deduct) * rate
    }, 0)

  const flaggedCount = evaluated.filter((e) => e.flaggedShort).length

  return (
    <CollapsibleV74Card
      waveTag="Wave 6"
      title="Annual Mileage & Paystub Variance Alert"
      subtitle="Flags any paycheck missing eligible $0.76/mi travel miles (-6.9 mi base deduction & 5-office Berks $0 rule)"
      badge={
        flaggedCount > 0
          ? `⚠️ ${flaggedCount} Short Paystub${flaggedCount === 1 ? '' : 's'}`
          : `YTD Est $${ytdExpected.toFixed(2)}`
      }
      icon={<AlertTriangle className="w-5 h-5" />}
    >
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
        <input
          type="date"
          value={pStart}
          onChange={(e) => setPStart(e.target.value)}
          className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
        />
        <input
          type="date"
          value={pEnd}
          onChange={(e) => setPEnd(e.target.value)}
          className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
        />
        <input
          type="number"
          step="0.01"
          value={paidReimbStr}
          onChange={(e) => setPaidReimbStr(e.target.value)}
          placeholder="Paystub Mileage Paid ($)"
          className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
        />
        <button
          type="button"
          onClick={async () => {
            const added: PaystubCheckEntryWeb = {
              id: `psv-${Date.now()}`,
              payDateIso: payDate,
              periodStartIso: pStart,
              periodEndIso: pEnd,
              paidMileageUsd: Number(paidReimbStr || 0),
            }
            await onSaveSettings({
              [V74_PAYSTUB_VARIANCE_KEY]: JSON.stringify({ entries: [added, ...entries] }),
            })
            setPaidReimbStr('')
          }}
          className="rounded-xl px-3 py-2 bg-forest-800 text-white text-xs font-extrabold"
        >
          Audit Paycheck
        </button>
      </div>
      <div className="text-[11px] text-[var(--ink-secondary)]">
        Selected window expected reimbursement: <strong>${computeExpectedMileageUsd(pStart, pEnd).toFixed(2)}</strong>
      </div>

      {evaluated.length > 0 && (
        <div className="space-y-2">
          {evaluated.map((row) => (
            <div
              key={row.id}
              className={`rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2 border ${
                row.flaggedShort
                  ? 'bg-red-500/10 border-red-500/40'
                  : 'bg-[var(--surface-muted)] border-[var(--border-subtle)]'
              }`}
            >
              <div>
                <div className="text-xs font-extrabold">
                  {row.periodStartIso} → {row.periodEndIso}{' '}
                  {row.flaggedShort ? '⚠️ MISSING MILEAGE' : '✓ Reconciled'}
                </div>
                <div className="text-xs text-[var(--ink-secondary)]">
                  Expected ${row.expectedUsd.toFixed(2)} · Paid ${row.paidMileageUsd.toFixed(2)} ·
                  Variance:{' '}
                  <strong className={row.flaggedShort ? 'text-red-500' : 'text-emerald-600'}>
                    {row.varianceUsd >= 0 ? '+' : ''}${row.varianceUsd.toFixed(2)}
                  </strong>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {row.flaggedShort && (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(
                        `Payroll Mileage Inquiry (${row.periodStartIso} to ${row.periodEndIso}): Logged eligible travel clinics = $${row.expectedUsd.toFixed(
                          2
                        )} @ $${rate.toFixed(2)}/mi (-${deduct} mi base), deposit received = $${row.paidMileageUsd.toFixed(
                          2
                        )} (short $${Math.abs(row.varianceUsd).toFixed(2)}).`
                      )
                      setCopiedId(row.id)
                    }}
                    className="px-2.5 py-1 rounded-xl bg-forest-800 text-gold-300 text-[11px] font-bold"
                  >
                    {copiedId === row.id ? '✓ Copied Note' : 'Copy Payroll Note'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    onSaveSettings({
                      [V74_PAYSTUB_VARIANCE_KEY]: JSON.stringify({
                        entries: entries.filter((x) => x.id !== row.id),
                      }),
                    })
                  }
                  className="p-1 text-[var(--ink-secondary)] hover:text-red-500"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </CollapsibleV74Card>
  )
}

// ============================================================================
// WAVE 6.3 · WORK (ZERO-PHI): BIOPSY BOTTLE & FORMALIN LOG RECONCILIATION
// ============================================================================

interface BiopsyFormalinStateWeb {
  dateIso: string
  clinicId: string
  jarsFilled: number
  requisitionLabels: number
  courierBagCount: number
  signedOffTime: string
}

export function BiopsyFormalinReconciliationWebCard({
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
  const todayClinic = shifts.find((s) => s.date === today)?.clinic_id || 'exeter'
  const st = useMemo<BiopsyFormalinStateWeb>(() => {
    const def: BiopsyFormalinStateWeb = {
      dateIso: today,
      clinicId: todayClinic,
      jarsFilled: 0,
      requisitionLabels: 0,
      courierBagCount: 0,
      signedOffTime: '',
    }
    const p = safeParseJson<Partial<BiopsyFormalinStateWeb>>(
      settings[V74_BIOPSY_FORMALIN_KEY],
      def
    )
    if (p.dateIso !== today) return def
    return { ...def, ...p }
  }, [settings[V74_BIOPSY_FORMALIN_KEY], today, todayClinic])

  const update = async (patch: Partial<BiopsyFormalinStateWeb>) => {
    await onSaveSettings({
      [V74_BIOPSY_FORMALIN_KEY]: JSON.stringify({ ...st, ...patch, dateIso: today }),
    })
  }

  const matched =
    st.jarsFilled === st.requisitionLabels && st.requisitionLabels === st.courierBagCount
  const clinicName = clinics.find((c) => c.id === st.clinicId)?.name || st.clinicId

  return (
    <CollapsibleV74Card
      waveTag="Wave 6 · Zero-PHI"
      title="Biopsy Bottle & Formalin Log Reconciliation Counter"
      subtitle="End-of-clinic specimen count double-check (Zero patient names/identifiers — strictly bottle/log/bag tallies)"
      badge={
        st.jarsFilled === 0 && st.requisitionLabels === 0
          ? `${clinicName} · 0 Today`
          : matched
            ? `✓ ${st.jarsFilled}/${st.requisitionLabels}/${st.courierBagCount} Matched`
            : '⚠️ COUNT MISMATCH'
      }
      icon={<Stethoscope className="w-5 h-5" />}
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {(
          [
            ['jarsFilled', 'Formalin Jars Filled', st.jarsFilled],
            ['requisitionLabels', 'Log / Req Labels', st.requisitionLabels],
            ['courierBagCount', 'Courier Bag Specimens', st.courierBagCount],
          ] as const
        ).map(([field, label, val]) => (
          <div key={field} className="rounded-2xl bg-[var(--surface-muted)] p-3.5 text-center space-y-2">
            <div className="text-xs font-bold text-[var(--ink-secondary)]">{label}</div>
            <div className="text-2xl font-extrabold tabular-nums">{val}</div>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => update({ [field]: Math.max(0, val - 1) })}
                className="px-3 py-1 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs font-extrabold"
              >
                −1
              </button>
              <button
                type="button"
                onClick={() => update({ [field]: val + 1 })}
                className="px-3 py-1 rounded-xl bg-forest-800 text-gold-300 text-xs font-extrabold"
              >
                +1
              </button>
            </div>
          </div>
        ))}
      </div>

      <div
        className={`rounded-2xl p-3 text-xs font-bold flex flex-wrap items-center justify-between gap-2 ${
          matched
            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
            : 'bg-red-500/15 text-red-600 dark:text-red-300'
        }`}
      >
        <span>
          {matched
            ? `✓ All ${st.jarsFilled} formalin specimen jars match log & courier bag at ${clinicName}.${
                st.signedOffTime ? ` Signed off ${st.signedOffTime}.` : ''
              }`
            : `⚠️ STOP BEFORE COURIER PICKUP: Jars (${st.jarsFilled}), Log (${st.requisitionLabels}) & Bag (${st.courierBagCount}) do not match!`}
        </span>
        {matched && st.jarsFilled > 0 && (
          <button
            type="button"
            onClick={() =>
              update({
                signedOffTime: new Date().toLocaleTimeString([], {
                  hour: 'numeric',
                  minute: '2-digit',
                }),
              })
            }
            className="px-3 py-1 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
          >
            Stamp End-of-Clinic Check
          </button>
        )}
      </div>
    </CollapsibleV74Card>
  )
}

// ============================================================================
// WAVE 6.4 · SCOUTING: MBC ACTIVE BLUE-CARD PIPELINE AGING ALERT (>30 DAYS)
// ============================================================================

export function BlueCardPipelineAgingAlertWebCard({
  meritBadges,
  scoutProgress,
  settings,
  onSaveSettings,
}: {
  meritBadges: MeritBadge[]
  scoutProgress: ScoutProgress[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const touchMap = useMemo<Record<string, string>>(
    () => safeParseJson(settings[V74_BLUECARD_AGING_KEY], {}),
    [settings[V74_BLUECARD_AGING_KEY]]
  )
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const todayMs = Date.now()
  const badgeMap = useMemo(
    () => new Map(meritBadges.map((b) => [b.id, b.name])),
    [meritBadges]
  )

  const activeRows = useMemo(() => {
    return scoutProgress
      .filter((sp) => sp.status !== 'Completed')
      .map((sp) => {
        const lastIso = touchMap[sp.id] || (sp.updated_at || '').slice(0, 10) || '2026-11-15'
        const parsedMs = Date.parse(`${lastIso}T12:00:00`)
        const ageDays = Number.isFinite(parsedMs)
          ? Math.max(0, Math.floor((todayMs - parsedMs) / 86_400_000))
          : 35
        return {
          sp,
          badgeName: badgeMap.get(sp.badge_id) || sp.badge_id,
          lastIso,
          ageDays,
          isAging30Plus: ageDays >= 30,
        }
      })
      .sort((a, b) => b.ageDays - a.ageDays)
  }, [scoutProgress, touchMap, badgeMap, todayMs])

  const agingCount = activeRows.filter((r) => r.isAging30Plus).length

  return (
    <CollapsibleV74Card
      waveTag="Wave 6 · YPT Two-Deep"
      title="Active Blue-Card Pipeline 30-Day Aging Alert"
      subtitle="Flags partial Merit Badge Scouts inactive >30 days with 1-tap YPT-safe (cc: Parent + Troop Leader) check-in"
      badge={
        agingCount > 0 ? `${agingCount} Inactive >30d` : `${activeRows.length} Active Current`
      }
      icon={<ShieldCheck className="w-5 h-5" />}
    >
      {activeRows.length === 0 ? (
        <p className="text-xs text-[var(--ink-secondary)]">
          No open partial Blue Cards right now — all tracked Scouts are marked Completed!
        </p>
      ) : (
        <div className="space-y-2.5">
          {activeRows.map(({ sp, badgeName, lastIso, ageDays, isAging30Plus }) => (
            <div
              key={sp.id}
              className={`rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2 border ${
                isAging30Plus
                  ? 'bg-amber-500/10 border-amber-500/40'
                  : 'bg-[var(--surface-muted)] border-[var(--border-subtle)]'
              }`}
            >
              <div>
                <div className="text-xs sm:text-sm font-extrabold">
                  {sp.scout_name} ({sp.troop}) · {badgeName}
                </div>
                <div className="text-xs text-[var(--ink-secondary)]">
                  Last touch: {lastIso} ·{' '}
                  <strong className={isAging30Plus ? 'text-amber-600 dark:text-amber-300' : ''}>
                    {ageDays} days ago {isAging30Plus ? '(>30d Nudge Ready)' : ''}
                  </strong>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const msg = `Hi ${sp.scout_name} (cc: Parent/Guardian & ${sp.troop} Advancement Chair for Scouting America YPT Two-Deep Youth Protection),\n\nChecking in on your ${badgeName} Merit Badge Blue Card! Let me know if you have questions on your remaining requirements or would like to book a Mon/Tue evening or Saturday counseling check-in.\n\nYours in Scouting,\nChad Geist — Merit Badge Counselor, Frontier District / Hawk Mountain Council #528`
                    navigator.clipboard?.writeText(msg)
                    setCopiedId(sp.id)
                  }}
                  className="px-3 py-1.5 rounded-xl bg-forest-800 text-gold-300 text-xs font-bold"
                >
                  {copiedId === sp.id ? '✓ Copied YPT Nudge' : 'Copy YPT Check-In'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSaveSettings({
                      [V74_BLUECARD_AGING_KEY]: JSON.stringify({
                        ...touchMap,
                        [sp.id]: todayIso(),
                      }),
                    })
                  }
                  className="px-2.5 py-1.5 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs font-bold"
                >
                  Mark Touched Today
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </CollapsibleV74Card>
  )
}

// ============================================================================
// WAVE 6.5 · DRIVING: PA WINTER SALT-WASH & UNDERCARRIAGE RUST-GUARD
// ============================================================================

interface WinterSaltStateWeb {
  kia2023BrineTripsSinceWash: number
  kia2023LastWashIso: string
  kia2016BrineTripsSinceWash: number
  kia2016LastWashIso: string
}

export function PaWinterSaltUndercarriageWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const st = useMemo<WinterSaltStateWeb>(
    () =>
      safeParseJson(settings[V74_WINTER_SALT_KEY], {
        kia2023BrineTripsSinceWash: 0,
        kia2023LastWashIso: todayIso(),
        kia2016BrineTripsSinceWash: 0,
        kia2016LastWashIso: todayIso(),
      }),
    [settings[V74_WINTER_SALT_KEY]]
  )

  const save = (patch: Partial<WinterSaltStateWeb>) =>
    onSaveSettings({ [V74_WINTER_SALT_KEY]: JSON.stringify({ ...st, ...patch }) })

  const alertDue = st.kia2023BrineTripsSinceWash >= 3 || st.kia2016BrineTripsSinceWash >= 3

  return (
    <CollapsibleV74Card
      waveTag="Wave 6 · PA Winter"
      title="PA Winter Salt-Wash & Undercarriage Rust-Guard"
      subtitle="Tracks PennDOT brine/salt commutes on US-422 / PA-724 / PA-100 & alerts for undercarriage flush after 3+ brine drives"
      badge={alertDue ? '🧂 Undercarriage Wash Due' : '✓ Subframes Clean'}
      icon={<Snowflake className="w-5 h-5" />}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {(
          [
            [
              'Chad · 2023 Kia Soul',
              st.kia2023BrineTripsSinceWash,
              st.kia2023LastWashIso,
              () =>
                save({ kia2023BrineTripsSinceWash: st.kia2023BrineTripsSinceWash + 1 }),
              () =>
                save({
                  kia2023BrineTripsSinceWash: 0,
                  kia2023LastWashIso: todayIso(),
                }),
            ],
            [
              "Alyssa's · 2016 Kia Soul",
              st.kia2016BrineTripsSinceWash,
              st.kia2016LastWashIso,
              () =>
                save({ kia2016BrineTripsSinceWash: st.kia2016BrineTripsSinceWash + 1 }),
              () =>
                save({
                  kia2016BrineTripsSinceWash: 0,
                  kia2016LastWashIso: todayIso(),
                }),
            ],
          ] as const
        ).map(([label, count, lastWash, onAddSalt, onFlush]) => (
          <div key={label} className="rounded-2xl bg-[var(--surface-muted)] p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold">{label}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                  count >= 3
                    ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                    : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                }`}
              >
                {count} Brine Commute{count === 1 ? '' : 's'}
              </span>
            </div>
            <div className="text-xs text-[var(--ink-secondary)]">
              Last undercarriage flush: <strong>{lastWash}</strong>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onAddSalt}
                className="px-3 py-1.5 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs font-bold"
              >
                +1 Snow/Brine Drive
              </button>
              <button
                type="button"
                onClick={onFlush}
                className="px-3 py-1.5 rounded-xl bg-forest-800 text-gold-300 text-xs font-extrabold"
              >
                ✓ Logged Undercarriage Wash
              </button>
            </div>
          </div>
        ))}
      </div>
    </CollapsibleV74Card>
  )
}

// ============================================================================
// WAVE 6.6 · PLAYSTATION HUB: CFB 27 TRANSFER PORTAL & MADDEN 27 53-MAN CUTDOWN
// ============================================================================

interface CfbPortalTargetWeb {
  id: string
  playerName: string
  position: string
  stars: number
  pipelineRegion: string
  status: string
}

interface MaddenCapCutCandidateWeb {
  id: string
  playerName: string
  position: string
  ovr: number
  capHitMillions: number
  deadCapMillions: number
  decision: 'KEEP_53' | 'CUT_SAVE_CAP' | 'PRACTICE_SQUAD'
}

const DEFAULT_PORTAL_TARGETS: CfbPortalTargetWeb[] = [
  {
    id: 'pt-1',
    playerName: 'J. Vance (Transfer Portal)',
    position: 'WR',
    stars: 5,
    pipelineRegion: 'Pennsylvania (Tier 5)',
    status: 'Top-3 · Official Visit Week 2',
  },
  {
    id: 'pt-2',
    playerName: 'M. Kowalski (HS / Portal)',
    position: 'EDGE',
    stars: 4,
    pipelineRegion: 'Big Ten East / NJ',
    status: 'Leading · Hard Sell Pitch Armed',
  },
]

const DEFAULT_MADDEN_BUBBLE: MaddenCapCutCandidateWeb[] = [
  {
    id: 'mc-1',
    playerName: 'Veteran Depth CB #4',
    position: 'CB',
    ovr: 76,
    capHitMillions: 6.4,
    deadCapMillions: 1.2,
    decision: 'CUT_SAVE_CAP',
  },
  {
    id: 'mc-2',
    playerName: 'Rookie 6th-Rd LB',
    position: 'MLB',
    ovr: 71,
    capHitMillions: 1.1,
    deadCapMillions: 0.2,
    decision: 'KEEP_53',
  },
  {
    id: 'mc-3',
    playerName: ' developmental Slot WR #6',
    position: 'WR',
    ovr: 69,
    capHitMillions: 0.95,
    deadCapMillions: 0.0,
    decision: 'PRACTICE_SQUAD',
  },
]

export function Cfb27PortalAndMadden53CutdownWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const parsed = useMemo(
    () =>
      safeParseJson<{
        portal?: CfbPortalTargetWeb[]
        cuts?: MaddenCapCutCandidateWeb[]
      }>(settings[V74_CFB_PORTAL_MADDEN53_KEY], {}),
    [settings[V74_CFB_PORTAL_MADDEN53_KEY]]
  )
  const portal = parsed.portal && parsed.portal.length > 0 ? parsed.portal : DEFAULT_PORTAL_TARGETS
  const cuts = parsed.cuts && parsed.cuts.length > 0 ? parsed.cuts : DEFAULT_MADDEN_BUBBLE

  const [pName, setPName] = useState('')
  const [pPos, setPPos] = useState('QB')
  const [pStars, setPStars] = useState(4)
  const [cName, setCName] = useState('')
  const [cCap, setCCap] = useState('4.5')
  const [cDead, setCDead] = useState('1.0')

  const saveAll = (nextPortal: CfbPortalTargetWeb[], nextCuts: MaddenCapCutCandidateWeb[]) =>
    onSaveSettings({
      [V74_CFB_PORTAL_MADDEN53_KEY]: JSON.stringify({ portal: nextPortal, cuts: nextCuts }),
    })

  const totalCapFreedM = cuts
    .filter((c) => c.decision !== 'KEEP_53')
    .reduce((sum, c) => sum + Math.max(0, c.capHitMillions - c.deadCapMillions), 0)

  return (
    <CollapsibleV74Card
      waveTag="Wave 6 · PS5 Offseason Lab"
      title="CFB 27 Transfer Portal Pipeline & Madden 27 53-Man Cap Cutdown"
      subtitle="Track PA/DMV Transfer Portal targets in CFB 27 + Eagles 53-man bubble cap savings vs. dead cap"
      badge={`${portal.length} Portal · +$${totalCapFreedM.toFixed(2)}M Cap Freed`}
      icon={<Trophy className="w-5 h-5" />}
      defaultOpen
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* CFB 27 Transfer Portal */}
        <div className="rounded-2xl bg-[var(--surface-muted)] p-4 space-y-3">
          <div className="text-xs font-extrabold uppercase tracking-wider text-forest-800 dark:text-gold-300">
            🏈 CFB 27 Transfer Portal &amp; PA Pipeline
          </div>
          {portal.map((t) => (
            <div
              key={t.id}
              className="rounded-xl bg-[var(--surface-card)] p-3 flex items-center justify-between gap-2"
            >
              <div>
                <div className="text-xs font-extrabold">
                  {'★'.repeat(t.stars)} {t.position} · {t.playerName}
                </div>
                <div className="text-[11px] text-[var(--ink-secondary)]">
                  {t.pipelineRegion} · {t.status}
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  saveAll(
                    portal.map((x) =>
                      x.id === t.id
                        ? {
                            ...x,
                            status: x.status.includes('Committed')
                              ? 'Top-3 · Official Visit'
                              : '🟢 Committed to Dynasty!',
                          }
                        : x
                    ),
                    cuts
                  )
                }
                className="px-2.5 py-1 rounded-lg bg-forest-800 text-gold-300 text-[11px] font-bold"
              >
                {t.status.includes('Committed') ? 'Committed ✓' : 'Mark Commit'}
              </button>
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <input
              value={pName}
              onChange={(e) => setPName(e.target.value)}
              placeholder="Portal Player"
              className="flex-1 rounded-xl px-2.5 py-1.5 text-xs bg-[var(--surface-card)] border border-[var(--border-subtle)]"
            />
            <select
              value={pPos}
              onChange={(e) => setPPos(e.target.value)}
              className="rounded-xl px-2 py-1.5 text-xs bg-[var(--surface-card)] border border-[var(--border-subtle)] font-bold"
            >
              {['QB', 'HB', 'WR', 'TE', 'OT', 'EDGE', 'LB', 'CB', 'S'].map((pos) => (
                <option key={pos}>{pos}</option>
              ))}
            </select>
            <select
              value={pStars}
              onChange={(e) => setPStars(Number(e.target.value))}
              className="rounded-xl px-2 py-1.5 text-xs bg-[var(--surface-card)] border border-[var(--border-subtle)] font-bold"
            >
              {[5, 4, 3].map((s) => (
                <option key={s} value={s}>
                  {s}★
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                if (!pName.trim()) return
                saveAll(
                  [
                    {
                      id: `pt-${Date.now()}`,
                      playerName: pName.trim(),
                      position: pPos,
                      stars: pStars,
                      pipelineRegion: 'Pennsylvania Pipeline',
                      status: 'Offered Scholarship',
                    },
                    ...portal,
                  ],
                  cuts
                )
                setPName('')
              }}
              className="px-3 py-1.5 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
            >
              + Target
            </button>
          </div>
        </div>

        {/* Madden 27 53-Man Cutdown */}
        <div className="rounded-2xl bg-[var(--surface-muted)] p-4 space-y-3">
          <div className="text-xs font-extrabold uppercase tracking-wider text-forest-800 dark:text-gold-300">
            🦅 Madden 27 53-Man Roster Cutdown &amp; Cap Casualties
          </div>
          {cuts.map((c) => {
            const netSave = Math.max(0, c.capHitMillions - c.deadCapMillions)
            return (
              <div
                key={c.id}
                className="rounded-xl bg-[var(--surface-card)] p-3 flex items-center justify-between gap-2"
              >
                <div>
                  <div className="text-xs font-extrabold">
                    {c.position} · {c.playerName} ({c.ovr} OVR)
                  </div>
                  <div className="text-[11px] text-[var(--ink-secondary)]">
                    Cap ${c.capHitMillions.toFixed(2)}M · Dead ${c.deadCapMillions.toFixed(2)}M ·{' '}
                    <strong className="text-emerald-600">Net Save +${netSave.toFixed(2)}M</strong>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const order: MaddenCapCutCandidateWeb['decision'][] = [
                      'KEEP_53',
                      'CUT_SAVE_CAP',
                      'PRACTICE_SQUAD',
                    ]
                    const nextDec = order[(order.indexOf(c.decision) + 1) % order.length]
                    saveAll(
                      portal,
                      cuts.map((x) => (x.id === c.id ? { ...x, decision: nextDec } : x))
                    )
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold ${
                    c.decision === 'KEEP_53'
                      ? 'bg-emerald-600 text-white'
                      : c.decision === 'CUT_SAVE_CAP'
                        ? 'bg-amber-500 text-forest-950'
                        : 'bg-sky-600 text-white'
                  }`}
                >
                  {c.decision === 'KEEP_53'
                    ? 'Keep 53'
                    : c.decision === 'CUT_SAVE_CAP'
                      ? 'Cut (+Cap)'
                      : 'Practice Sq'}
                </button>
              </div>
            )
          })}
          <div className="flex flex-wrap gap-2">
            <input
              value={cName}
              onChange={(e) => setCName(e.target.value)}
              placeholder="Bubble Player"
              className="flex-1 rounded-xl px-2.5 py-1.5 text-xs bg-[var(--surface-card)] border border-[var(--border-subtle)]"
            />
            <input
              value={cCap}
              onChange={(e) => setCCap(e.target.value)}
              placeholder="Cap $M"
              className="w-16 rounded-xl px-2 py-1.5 text-xs bg-[var(--surface-card)] border border-[var(--border-subtle)]"
            />
            <input
              value={cDead}
              onChange={(e) => setCDead(e.target.value)}
              placeholder="Dead $M"
              className="w-16 rounded-xl px-2 py-1.5 text-xs bg-[var(--surface-card)] border border-[var(--border-subtle)]"
            />
            <button
              type="button"
              onClick={() => {
                if (!cName.trim()) return
                saveAll(portal, [
                  {
                    id: `mc-${Date.now()}`,
                    playerName: cName.trim(),
                    position: 'FLEX',
                    ovr: 74,
                    capHitMillions: Number(cCap || 2),
                    deadCapMillions: Number(cDead || 0.5),
                    decision: 'CUT_SAVE_CAP',
                  },
                  ...cuts,
                ])
                setCName('')
              }}
              className="px-3 py-1.5 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
            >
              + Bubble
            </button>
          </div>
        </div>
      </div>
    </CollapsibleV74Card>
  )
}

// ============================================================================
// WAVE 7.1 · FAMILY: PANTRY, FREEZER & COSTCO/SAM'S BULK STAPLE PAR TRACKER
// ============================================================================

export interface PantryParItemWeb {
  id: string
  name: string
  zone: 'PANTRY' | 'FREEZER' | 'BULK_CLUB'
  onHand: number
  parTarget: number
  unitLabel: string
}

const DEFAULT_PANTRY_ITEMS: PantryParItemWeb[] = [
  { id: 'pp-1', name: 'Paper Towels (Bulk Pack)', zone: 'BULK_CLUB', onHand: 6, parTarget: 8, unitLabel: 'rolls' },
  { id: 'pp-2', name: 'Chicken Breasts / Tenders', zone: 'FREEZER', onHand: 2, parTarget: 4, unitLabel: 'bags' },
  { id: 'pp-3', name: 'Ground Beef / Turkey (1 lb)', zone: 'FREEZER', onHand: 1, parTarget: 4, unitLabel: 'packs' },
  { id: 'pp-4', name: 'Gatorade / Sideline Sports Drinks', zone: 'BULK_CLUB', onHand: 1, parTarget: 2, unitLabel: 'cases' },
  { id: 'pp-5', name: 'Pasta & Marinara Jars', zone: 'PANTRY', onHand: 4, parTarget: 4, unitLabel: 'sets' },
  { id: 'pp-6', name: 'Coffee Pods / Grounds (19508)', zone: 'PANTRY', onHand: 1, parTarget: 2, unitLabel: 'boxes' },
]

export function SharedPantryParLevelWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const items = useMemo<PantryParItemWeb[]>(() => {
    const p = safeParseJson<{ items?: PantryParItemWeb[] }>(settings[V74_SHARED_PANTRY_KEY], {})
    return Array.isArray(p.items) && p.items.length > 0 ? p.items : DEFAULT_PANTRY_ITEMS
  }, [settings[V74_SHARED_PANTRY_KEY]])

  const [onlyLow, setOnlyLow] = useState(false)
  const [newName, setNewName] = useState('')
  const [newZone, setNewZone] = useState<PantryParItemWeb['zone']>('PANTRY')
  const [newPar, setNewPar] = useState(3)

  const save = (next: PantryParItemWeb[]) =>
    onSaveSettings({ [V74_SHARED_PANTRY_KEY]: JSON.stringify({ items: next }) })

  const lowCount = items.filter((i) => i.onHand < i.parTarget).length
  const visible = onlyLow ? items.filter((i) => i.onHand < i.parTarget) : items

  return (
    <CollapsibleV74Card
      waveTag="Wave 7 · 2-Way Synced"
      title="Pantry, Freezer & Bulk Club Par-Level Tracker"
      subtitle="Synced between Chad's Pixel & Alyssa's iPhone 15 Plus so neither double-buys staples"
      badge={lowCount > 0 ? `${lowCount} Below Par` : '✓ All Stocked'}
      icon={<Package className="w-5 h-5" />}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setOnlyLow((v) => !v)}
          className={`px-3 py-1.5 rounded-xl text-xs font-extrabold ${
            onlyLow
              ? 'bg-amber-500 text-forest-950'
              : 'bg-[var(--surface-muted)] text-[var(--ink-primary)]'
          }`}
        >
          {onlyLow ? `Showing Below-Par (${lowCount})` : `Filter Below-Par Only (${lowCount})`}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {visible.map((item) => {
          const low = item.onHand < item.parTarget
          return (
            <div
              key={item.id}
              className={`rounded-2xl p-3 flex items-center justify-between gap-2 border ${
                low
                  ? 'bg-amber-500/10 border-amber-500/40'
                  : 'bg-[var(--surface-muted)] border-[var(--border-subtle)]'
              }`}
            >
              <div>
                <div className="text-xs font-extrabold">{item.name}</div>
                <div className="text-[11px] text-[var(--ink-secondary)]">
                  {item.zone.replace('_', ' ')} ·{' '}
                  <strong>
                    {item.onHand} / {item.parTarget} {item.unitLabel}
                  </strong>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    save(
                      items.map((x) =>
                        x.id === item.id ? { ...x, onHand: Math.max(0, x.onHand - 1) } : x
                      )
                    )
                  }
                  className="px-2 py-1 rounded-lg bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs font-bold"
                >
                  −
                </button>
                <button
                  type="button"
                  onClick={() =>
                    save(items.map((x) => (x.id === item.id ? { ...x, onHand: x.onHand + 1 } : x)))
                  }
                  className="px-2 py-1 rounded-lg bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs font-bold"
                >
                  +
                </button>
                {low && (
                  <button
                    type="button"
                    onClick={() =>
                      save(
                        items.map((x) => (x.id === item.id ? { ...x, onHand: x.parTarget } : x))
                      )
                    }
                    className="px-2.5 py-1 rounded-lg bg-forest-800 text-gold-300 text-[11px] font-extrabold"
                  >
                    Fill Par
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Add staple (e.g. Trash Bags, Waffles)"
          className="flex-1 rounded-xl px-3 py-2 text-xs bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
        />
        <select
          value={newZone}
          onChange={(e) => setNewZone(e.target.value as PantryParItemWeb['zone'])}
          className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-muted)] border border-[var(--border-subtle)] font-bold"
        >
          <option value="PANTRY">Pantry</option>
          <option value="FREEZER">Freezer</option>
          <option value="BULK_CLUB">Costco / Sam's</option>
        </select>
        <input
          type="number"
          min={1}
          value={newPar}
          onChange={(e) => setNewPar(Math.max(1, Number(e.target.value)))}
          className="w-16 rounded-xl px-2 py-2 text-xs bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
        />
        <button
          type="button"
          onClick={() => {
            if (!newName.trim()) return
            save([
              ...items,
              {
                id: `pp-${Date.now()}`,
                name: newName.trim(),
                zone: newZone,
                onHand: 0,
                parTarget: newPar,
                unitLabel: 'units',
              },
            ])
            setNewName('')
          }}
          className="px-3 py-2 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
        >
          + Staple
        </button>
      </div>
    </CollapsibleV74Card>
  )
}

// ============================================================================
// WAVE 7.2 · WORK: FLOAT CLINIC PARKING, SUITE-ELEVATOR & RESTROOM CODE STRIP
// ============================================================================

interface ClinicAccessNoteWeb {
  parkingNote: string
  suiteElevatorNote: string
  restroomBreakCode: string
}

export function FloatClinicAccessQuickStripWebCard({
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
  const todayClinicId = shifts.find((s) => s.date === todayIso())?.clinic_id || 'exeter'
  const [selectedId, setSelectedId] = useState(todayClinicId)
  const accessMap = useMemo<Record<string, ClinicAccessNoteWeb>>(
    () => safeParseJson(settings[V74_CLINIC_ACCESS_STRIP_KEY], {}),
    [settings[V74_CLINIC_ACCESS_STRIP_KEY]]
  )

  const cur = accessMap[selectedId] || {
    parkingNote: 'Staff rear/side lot (free surface parking)',
    suiteElevatorNote: 'Main medical entrance · Check suite directory',
    restroomBreakCode: 'Ask charge MA / saved on arrival',
  }

  const [parkingDraft, setParkingDraft] = useState(cur.parkingNote)
  const [suiteDraft, setSuiteDraft] = useState(cur.suiteElevatorNote)
  const [codeDraft, setCodeDraft] = useState(cur.restroomBreakCode)

  useEffect(() => {
    const next = accessMap[selectedId] || {
      parkingNote: 'Staff rear/side lot (free surface parking)',
      suiteElevatorNote: 'Main medical entrance · Check suite directory',
      restroomBreakCode: 'Ask charge MA / saved on arrival',
    }
    setParkingDraft(next.parkingNote)
    setSuiteDraft(next.suiteElevatorNote)
    setCodeDraft(next.restroomBreakCode)
  }, [selectedId, accessMap])

  const clinicObj = clinics.find((c) => c.id === selectedId)

  return (
    <CollapsibleV74Card
      waveTag="Wave 7 · 51 Clinics"
      title="Float Clinic Parking-Ramp, Suite-Elevator & Restroom Code Strip"
      subtitle="Zero-PHI quick-glance arrival logistics across all 51 PA / DE / MD offices"
      badge={clinicObj?.name || selectedId}
      icon={<KeyRound className="w-5 h-5" />}
    >
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-muted)] border border-[var(--border-subtle)] font-bold"
        >
          {clinics.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.one_way_miles} mi)
            </option>
          ))}
        </select>
        {clinicObj && (
          <span className="text-xs text-[var(--ink-secondary)]">{clinicObj.address}</span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <input
          value={parkingDraft}
          onChange={(e) => setParkingDraft(e.target.value)}
          placeholder="Parking Lot / Ramp Note"
          className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
        />
        <input
          value={suiteDraft}
          onChange={(e) => setSuiteDraft(e.target.value)}
          placeholder="Suite / Elevator Floor"
          className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
        />
        <input
          value={codeDraft}
          onChange={(e) => setCodeDraft(e.target.value)}
          placeholder="Staff Door / Restroom Code"
          className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
        />
      </div>

      <button
        type="button"
        onClick={() =>
          onSaveSettings({
            [V74_CLINIC_ACCESS_STRIP_KEY]: JSON.stringify({
              ...accessMap,
              [selectedId]: {
                parkingNote: parkingDraft,
                suiteElevatorNote: suiteDraft,
                restroomBreakCode: codeDraft,
              },
            }),
          })
        }
        className="px-4 py-2 rounded-xl bg-forest-800 text-gold-300 text-xs font-extrabold"
      >
        Save {clinicObj?.name || 'Clinic'} Arrival Strip
      </button>
    </CollapsibleV74Card>
  )
}

// ============================================================================
// WAVE 7.3 · SCOUTING: AUBREE & CHASE MERIT BADGE PAMPHLET READING PROGRESS
// ============================================================================

export interface PamphletReadingItemWeb {
  id: string
  youthKey: 'aubree' | 'chase'
  badgeName: string
  chaptersDone: number
  totalChapters: number
  worksheetNote: string
}

const DEFAULT_PAMPHLETS: PamphletReadingItemWeb[] = [
  {
    id: 'pam-aub-1',
    youthKey: 'aubree',
    badgeName: 'Personal Management (Eagle)',
    chaptersDone: 5,
    totalChapters: 8,
    worksheetNote: '13-week budget log & savings goal worksheet underway',
  },
  {
    id: 'pam-aub-2',
    youthKey: 'aubree',
    badgeName: 'Environmental Science (Eagle)',
    chaptersDone: 4,
    totalChapters: 6,
    worksheetNote: 'Outdoor study plot observations ready for MBC review',
  },
  {
    id: 'pam-cha-1',
    youthKey: 'chase',
    badgeName: 'First Aid (Eagle)',
    chaptersDone: 4,
    totalChapters: 7,
    worksheetNote: 'Home first-aid kit assembled & bandages practiced',
  },
  {
    id: 'pam-cha-2',
    youthKey: 'chase',
    badgeName: 'Camping (Eagle)',
    chaptersDone: 3,
    totalChapters: 6,
    worksheetNote: 'Pack checklist & HMSR camp nights logged',
  },
]

export function KidsPamphletReadingProgressWebCard({
  selectedKid,
  settings,
  onSaveSettings,
}: {
  selectedKid: 'aubree' | 'chase'
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const items = useMemo<PamphletReadingItemWeb[]>(() => {
    const p = safeParseJson<{ items?: PamphletReadingItemWeb[] }>(
      settings[V74_KIDS_PAMPHLET_KEY],
      {}
    )
    return Array.isArray(p.items) && p.items.length > 0 ? p.items : DEFAULT_PAMPHLETS
  }, [settings[V74_KIDS_PAMPHLET_KEY]])

  const [newBadge, setNewBadge] = useState('')
  const [newTotal, setNewTotal] = useState(6)

  const save = (next: PamphletReadingItemWeb[]) =>
    onSaveSettings({ [V74_KIDS_PAMPHLET_KEY]: JSON.stringify({ items: next }) })

  const kidItems = items.filter((i) => i.youthKey === selectedKid)
  const kidName = selectedKid === 'aubree' ? 'Aubree' : 'Chase'

  return (
    <CollapsibleV74Card
      waveTag="Wave 7 · Kids' Scouting"
      title={`${kidName} · Merit Badge Pamphlet & Worksheet Progress`}
      subtitle="Tracks Merit Badge pamphlet reading chapters & workbook prep before counselor sign-off"
      badge={`${kidItems.length} Active Pamphlets`}
      icon={<BookOpen className="w-5 h-5" />}
    >
      <div className="space-y-2.5">
        {kidItems.map((it) => {
          const pct = Math.min(100, Math.round((it.chaptersDone / Math.max(1, it.totalChapters)) * 100))
          return (
            <div key={it.id} className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-sm font-extrabold">{it.badgeName}</span>
                  <p className="text-xs text-[var(--ink-secondary)]">{it.worksheetNote}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-extrabold tabular-nums">
                    {it.chaptersDone}/{it.totalChapters} ({pct}%)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      save(
                        items.map((x) =>
                          x.id === it.id
                            ? { ...x, chaptersDone: Math.max(0, x.chaptersDone - 1) }
                            : x
                        )
                      )
                    }
                    className="px-2 py-1 rounded-lg bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs font-bold"
                  >
                    −1
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      save(
                        items.map((x) =>
                          x.id === it.id
                            ? {
                                ...x,
                                chaptersDone: Math.min(x.totalChapters, x.chaptersDone + 1),
                              }
                            : x
                        )
                      )
                    }
                    className="px-2.5 py-1 rounded-lg bg-forest-800 text-gold-300 text-xs font-extrabold"
                  >
                    +1 Section
                  </button>
                </div>
              </div>
              <div className="h-2 rounded-full bg-[var(--surface-card)] overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          )
        })}
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          value={newBadge}
          onChange={(e) => setNewBadge(e.target.value)}
          placeholder={`Add ${kidName} Merit Badge Pamphlet`}
          className="flex-1 rounded-xl px-3 py-2 text-xs bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
        />
        <input
          type="number"
          min={2}
          max={20}
          value={newTotal}
          onChange={(e) => setNewTotal(Math.max(2, Number(e.target.value)))}
          className="w-20 rounded-xl px-2 py-2 text-xs bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
        />
        <button
          type="button"
          onClick={() => {
            if (!newBadge.trim()) return
            save([
              ...items,
              {
                id: `pam-${Date.now()}`,
                youthKey: selectedKid,
                badgeName: newBadge.trim(),
                chaptersDone: 0,
                totalChapters: newTotal,
                worksheetNote: 'Pamphlet & workbook started',
              },
            ])
            setNewBadge('')
          }}
          className="px-3 py-2 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
        >
          + Pamphlet
        </button>
      </div>
    </CollapsibleV74Card>
  )
}

// ============================================================================
// WAVE 7.4 · DRIVING: GAS STATION PRICE-SPREAD & TOP-TIER FUEL LOG
// ============================================================================

interface CorridorGasStationWeb {
  id: string
  stationName: string
  corridorTag: string
  pricePerGal: number
  isTopTier: boolean
}

const DEFAULT_GAS_STATIONS: CorridorGasStationWeb[] = [
  { id: 'gas-1', stationName: 'Redner’s Quick Shoppe · Birdsboro', corridorTag: 'PA-724', pricePerGal: 3.19, isTopTier: false },
  { id: 'gas-2', stationName: 'Sunoco · Douglassville', corridorTag: 'US-422', pricePerGal: 3.25, isTopTier: true },
  { id: 'gas-3', stationName: 'Costco / Top-Tier · Pottstown/Sanatoga', corridorTag: 'US-422', pricePerGal: 3.05, isTopTier: true },
  { id: 'gas-4', stationName: 'Sheetz / Wawa · Exeter Commons', corridorTag: 'US-422 / PA-562', pricePerGal: 3.21, isTopTier: false },
  { id: 'gas-5', stationName: 'Shell ·PA-100 Exton Corridor', corridorTag: 'PA-100', pricePerGal: 3.34, isTopTier: true },
]

export function CorridorGasSpreadTopTierWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const stations = useMemo<CorridorGasStationWeb[]>(() => {
    const p = safeParseJson<{ stations?: CorridorGasStationWeb[] }>(
      settings[V74_GAS_SPREAD_KEY],
      {}
    )
    return Array.isArray(p.stations) && p.stations.length > 0 ? p.stations : DEFAULT_GAS_STATIONS
  }, [settings[V74_GAS_SPREAD_KEY]])

  const sorted = [...stations].sort((a, b) => a.pricePerGal - b.pricePerGal)
  const cheapest = sorted[0]
  const highest = sorted[sorted.length - 1]
  const spreadPerGal = highest && cheapest ? highest.pricePerGal - cheapest.pricePerGal : 0
  const fillSavings13Gal = spreadPerGal * 13.0

  const save = (next: CorridorGasStationWeb[]) =>
    onSaveSettings({ [V74_GAS_SPREAD_KEY]: JSON.stringify({ stations: next }) })

  return (
    <CollapsibleV74Card
      waveTag="Wave 7 · PA-724 / US-422 / PA-100"
      title="Corridor Gas Price-Spread & Top-Tier Fuel Log"
      subtitle="Tracks regular 87 spread & GDI engine Top-Tier detergent stations along your clinic commute"
      badge={
        cheapest
          ? `Best $${cheapest.pricePerGal.toFixed(2)} · Save $${fillSavings13Gal.toFixed(2)}/tank`
          : 'Fuel Spread'
      }
      icon={<Fuel className="w-5 h-5" />}
    >
      <div className="space-y-2">
        {sorted.map((st, idx) => (
          <div
            key={st.id}
            className="rounded-2xl bg-[var(--surface-muted)] p-3 flex flex-wrap items-center justify-between gap-2"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2">
                {idx === 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold">
                    BEST PRICE
                  </span>
                )}
                {st.isTopTier && (
                  <span className="px-2 py-0.5 rounded-full bg-gold-500/20 text-forest-900 dark:text-gold-300 text-[10px] font-extrabold">
                    TOP-TIER GDI SAFE
                  </span>
                )}
                <span className="text-xs sm:text-sm font-extrabold">{st.stationName}</span>
              </div>
              <div className="text-[11px] text-[var(--ink-secondary)]">Corridor: {st.corridorTag}</div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  save(
                    stations.map((x) =>
                      x.id === st.id
                        ? { ...x, pricePerGal: Number((x.pricePerGal - 0.02).toFixed(2)) }
                        : x
                    )
                  )
                }
                className="px-2 py-1 rounded-lg bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs font-bold"
              >
                −2¢
              </button>
              <span className="text-sm font-extrabold tabular-nums px-2">
                ${st.pricePerGal.toFixed(2)}
              </span>
              <button
                type="button"
                onClick={() =>
                  save(
                    stations.map((x) =>
                      x.id === st.id
                        ? { ...x, pricePerGal: Number((x.pricePerGal + 0.02).toFixed(2)) }
                        : x
                    )
                  )
                }
                className="px-2 py-1 rounded-lg bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs font-bold"
              >
                +2¢
              </button>
            </div>
          </div>
        ))}
      </div>
    </CollapsibleV74Card>
  )
}

// ============================================================================
// WAVE 7.5 · PLAYSTATION HUB: OPEN-WORLD COLLECTIBLE & DISTRICT TRACKER
// (Spider-Man 1 / Miles Morales / 2, Hogwarts Legacy, Jedi Fallen Order / Survivor)
// ============================================================================

export interface OpenWorldTrackerGroupWeb {
  id: string
  gameTitle: string
  categoryLabel: string
  collected: number
  total: number
  rewardNote: string
}

const DEFAULT_OPEN_WORLD_TRACKERS: OpenWorldTrackerGroupWeb[] = [
  {
    id: 'ow-sm2-districts',
    gameTitle: "Marvel's Spider-Man 2",
    categoryLabel: 'NYC 14 Districts (100% Fast Travel & Suits)',
    collected: 10,
    total: 14,
    rewardNote: 'Spider-Bots (42), Marko Memories (14) & Symbiote Nests',
  },
  {
    id: 'ow-smmm-harlem',
    gameTitle: 'Spider-Man: Miles Morales',
    categoryLabel: 'Sound Samples & Underground Caches',
    collected: 8,
    total: 9,
    rewardNote: 'Purple Reign Suit & Bodega Cat Suit unlocked',
  },
  {
    id: 'ow-sm1-backpacks',
    gameTitle: 'Spider-Man Remastered',
    categoryLabel: 'Manhattan Backpacks & Black Cat Stakeouts',
    collected: 52,
    total: 55,
    rewardNote: 'Homemade Suit & Dark Suit completion',
  },
  {
    id: 'ow-hl-merlin',
    gameTitle: 'Hogwarts Legacy',
    categoryLabel: 'Merlin Trials & Gear Inventory Slots',
    collected: 54,
    total: 95,
    rewardNote: 'Demiguise Statues (Alohomora III) & Field Guide Pages',
  },
  {
    id: 'ow-hl-demiguise',
    gameTitle: 'Hogwarts Legacy',
    categoryLabel: 'Demiguise Moons (Alohomora I–III)',
    collected: 22,
    total: 30,
    rewardNote: 'Level III locks unlocked across Hogwarts & Hogsmeade',
  },
  {
    id: 'ow-js-stims',
    gameTitle: 'Star Wars Jedi: Survivor',
    categoryLabel: 'BD-1 Stim Canisters & 7 Jedi Chambers',
    collected: 9,
    total: 12,
    rewardNote: 'Crossguard + Blaster stance perks & Map Upgrades',
  },
  {
    id: 'ow-jfo-holomap',
    gameTitle: 'Star Wars Jedi: Fallen Order',
    categoryLabel: 'BD-1 Stim Canisters (Zeffo / Bogano / Dathomir)',
    collected: 10,
    total: 10,
    rewardNote: '10/10 Stims Maxed · Holomap 100% Explorer',
  },
]

export function OpenWorldCollectibleDistrictWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const rows = useMemo<OpenWorldTrackerGroupWeb[]>(() => {
    const p = safeParseJson<{ rows?: OpenWorldTrackerGroupWeb[] }>(
      settings[V74_OPEN_WORLD_COLLECTIBLES_KEY],
      {}
    )
    return Array.isArray(p.rows) && p.rows.length > 0 ? p.rows : DEFAULT_OPEN_WORLD_TRACKERS
  }, [settings[V74_OPEN_WORLD_COLLECTIBLES_KEY]])

  const [franchiseFilter, setFranchiseFilter] = useState<'ALL' | 'SPIDERMAN' | 'HOGWARTS' | 'JEDI'>(
    'ALL'
  )

  const save = (next: OpenWorldTrackerGroupWeb[]) =>
    onSaveSettings({ [V74_OPEN_WORLD_COLLECTIBLES_KEY]: JSON.stringify({ rows: next }) })

  const visible = rows.filter((r) => {
    if (franchiseFilter === 'SPIDERMAN') return r.gameTitle.includes('Spider-Man')
    if (franchiseFilter === 'HOGWARTS') return r.gameTitle.includes('Hogwarts')
    if (franchiseFilter === 'JEDI') return r.gameTitle.includes('Jedi')
    return true
  })

  const maxedCount = rows.filter((r) => r.collected >= r.total).length

  return (
    <CollapsibleV74Card
      waveTag="Wave 7 · PS5 Story Worlds"
      title="Open-World Collectible & District Tracker (Spider-Man · Hogwarts · Jedi)"
      subtitle="NYC Districts, Merlin Trials & Demiguise Moons, and BD-1 Stim Canisters & Jedi Chambers"
      badge={`${maxedCount}/${rows.length} Maxed`}
      icon={<Compass className="w-5 h-5" />}
      defaultOpen
    >
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['ALL', 'All Worlds'],
            ['SPIDERMAN', '🕸️ Spider-Man 1 / MM / 2'],
            ['HOGWARTS', '🪄 Hogwarts Legacy'],
            ['JEDI', '⚔️ Jedi Fallen Order & Survivor'],
          ] as const
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setFranchiseFilter(k)}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold ${
              franchiseFilter === k
                ? 'bg-forest-800 text-gold-300'
                : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      <div className="space-y-2.5">
        {visible.map((row) => {
          const pct = Math.min(100, Math.round((row.collected / Math.max(1, row.total)) * 100))
          return (
            <div key={row.id} className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-extrabold text-forest-800 dark:text-gold-300">
                    {row.gameTitle}
                  </div>
                  <div className="text-sm font-extrabold">{row.categoryLabel}</div>
                  <div className="text-[11px] text-[var(--ink-secondary)]">{row.rewardNote}</div>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-extrabold tabular-nums">
                    {row.collected}/{row.total} ({pct}%)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      save(
                        rows.map((x) =>
                          x.id === row.id ? { ...x, collected: Math.max(0, x.collected - 1) } : x
                        )
                      )
                    }
                    className="px-2 py-1 rounded-lg bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs font-bold"
                  >
                    −1
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      save(
                        rows.map((x) =>
                          x.id === row.id
                            ? { ...x, collected: Math.min(x.total, x.collected + 1) }
                            : x
                        )
                      )
                    }
                    className="px-2.5 py-1 rounded-lg bg-forest-800 text-gold-300 text-xs font-extrabold"
                  >
                    +1 Found
                  </button>
                </div>
              </div>
              <div className="h-2 rounded-full bg-[var(--surface-card)] overflow-hidden">
                <div
                  className="h-full bg-gold-500 transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          )
        })}
      </div>
    </CollapsibleV74Card>
  )
}

// ============================================================================
// WAVE 8.1 · FAMILY: KIDS' MORNING & AFTER-SCHOOL ROUTINE STREAKS
// ============================================================================

interface KidRoutineStateWeb {
  aubreeStreakDays: number
  aubreeLastCompletedIso: string
  aubreeChecksToday: string[]
  chaseStreakDays: number
  chaseLastCompletedIso: string
  chaseChecksToday: string[]
  checkDateIso: string
}

const AUBREE_ROUTINE_ITEMS = [
  'Backpack & Chromebook Charged',
  'Marching Band Instrument & Folder',
  'Softball Uniform / Cleats / Water Bottle',
  'Homework & Troop 595 Leadership Check',
]

const CHASE_ROUTINE_ITEMS = [
  'Backpack & School Folder Packed',
  'Baseball Glove / Cleats or BICYFL Gear',
  'Scout Handbook & Merit Badge Worksheet',
  'Homework & Gear Bag by Front Door',
]

export function KidsRoutineStreaksWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const today = todayIso()
  const st = useMemo<KidRoutineStateWeb>(() => {
    const def: KidRoutineStateWeb = {
      aubreeStreakDays: 4,
      aubreeLastCompletedIso: '',
      aubreeChecksToday: [],
      chaseStreakDays: 4,
      chaseLastCompletedIso: '',
      chaseChecksToday: [],
      checkDateIso: today,
    }
    const p = safeParseJson<Partial<KidRoutineStateWeb>>(
      settings[V74_KIDS_ROUTINE_STREAKS_KEY],
      def
    )
    if (p.checkDateIso !== today) {
      return {
        ...def,
        ...p,
        aubreeChecksToday: [],
        chaseChecksToday: [],
        checkDateIso: today,
      }
    }
    return { ...def, ...p }
  }, [settings[V74_KIDS_ROUTINE_STREAKS_KEY], today])

  const toggleCheck = async (kid: 'aubree' | 'chase', item: string) => {
    const list = kid === 'aubree' ? st.aubreeChecksToday : st.chaseChecksToday
    const fullTarget = kid === 'aubree' ? AUBREE_ROUTINE_ITEMS.length : CHASE_ROUTINE_ITEMS.length
    const exists = list.includes(item)
    const nextList = exists ? list.filter((x) => x !== item) : [...list, item]
    const next = { ...st, checkDateIso: today }
    if (kid === 'aubree') {
      next.aubreeChecksToday = nextList
      if (nextList.length === fullTarget && st.aubreeLastCompletedIso !== today) {
        next.aubreeStreakDays = st.aubreeStreakDays + 1
        next.aubreeLastCompletedIso = today
      }
    } else {
      next.chaseChecksToday = nextList
      if (nextList.length === fullTarget && st.chaseLastCompletedIso !== today) {
        next.chaseStreakDays = st.chaseStreakDays + 1
        next.chaseLastCompletedIso = today
      }
    }
    await onSaveSettings({ [V74_KIDS_ROUTINE_STREAKS_KEY]: JSON.stringify(next) })
  }

  return (
    <CollapsibleV74Card
      waveTag="Wave 8 · 2-Way Synced"
      title="Kids' Morning & After-School Routine Streaks"
      subtitle="Daily backpack, band instrument, softball/baseball cleats & Scout handbook streaks for Aubree & Chase"
      badge={`🔥 Aubree ${st.aubreeStreakDays}d · Chase ${st.chaseStreakDays}d`}
      icon={<Flame className="w-5 h-5" />}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {(
          [
            ['aubree', 'Aubree', st.aubreeStreakDays, st.aubreeChecksToday, AUBREE_ROUTINE_ITEMS],
            ['chase', 'Chase', st.chaseStreakDays, st.chaseChecksToday, CHASE_ROUTINE_ITEMS],
          ] as const
        ).map(([kidKey, name, streak, checked, catalog]) => (
          <div key={kidKey} className="rounded-2xl bg-[var(--surface-muted)] p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold">{name}</span>
              <span className="px-2.5 py-0.5 rounded-full bg-forest-800 text-gold-300 text-xs font-extrabold">
                🔥 {streak}-Day Streak ({checked.length}/{catalog.length})
              </span>
            </div>
            {catalog.map((item) => {
              const done = checked.includes(item)
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => toggleCheck(kidKey, item)}
                  className="w-full text-left rounded-xl bg-[var(--surface-card)] px-3 py-2 flex items-center gap-2 text-xs font-semibold"
                >
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 ${
                      done ? 'text-emerald-500' : 'text-[var(--ink-secondary)]/40'
                    }`}
                  />
                  <span className={done ? 'line-through text-[var(--ink-secondary)]' : ''}>
                    {item}
                  </span>
                </button>
              )
            })}
          </div>
        ))}
      </div>
    </CollapsibleV74Card>
  )
}

// ============================================================================
// WAVE 8.2 · WORK (ZERO-PHI): LN2 CRYO CANISTER REFILL & ROOM STOCKING
// ============================================================================

const LN2_CRYO_STEPS = [
  'Main LN2 Dewar Tank Level Checked (>25%)',
  'Brymill Cryo Guns Topped Off w/ PPE Gloves & Shield',
  'Spray Tips (A/B/C) & Cryo Cones Sanitized & Staged',
  'Exam Rooms 1–4 Lidocaine w/ & w/o Epi Multi-Dose Dated (28-Day Rule)',
  'Gauze, 4x4s, Biopsy Punch Sizes (2mm–6mm) & Band-Aids Par Full',
]

export function Ln2CryoAndRoomStockingWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const today = todayIso()
  const st = useMemo(() => {
    const p = safeParseJson<{ dateIso?: string; done?: string[]; dewarPct?: number }>(
      settings[V74_LN2_CRYO_STOCK_KEY],
      {}
    )
    if (p.dateIso !== today) return { dateIso: today, done: [] as string[], dewarPct: 75 }
    return {
      dateIso: today,
      done: Array.isArray(p.done) ? p.done : [],
      dewarPct: Number(p.dewarPct ?? 75),
    }
  }, [settings[V74_LN2_CRYO_STOCK_KEY], today])

  const toggle = (item: string) => {
    const nextDone = st.done.includes(item)
      ? st.done.filter((x) => x !== item)
      : [...st.done, item]
    onSaveSettings({
      [V74_LN2_CRYO_STOCK_KEY]: JSON.stringify({ ...st, done: nextDone, dateIso: today }),
    })
  }

  return (
    <CollapsibleV74Card
      waveTag="Wave 8 · Zero-PHI"
      title="Liquid Nitrogen (LN2) Cryo Canister Refill & Room Stocking"
      subtitle="Morning Dewar level, Brymill cryo gun refill & 28-day lidocaine room par check"
      badge={`${st.done.length}/${LN2_CRYO_STEPS.length} Ready · Dewar ${st.dewarPct}%`}
      icon={<Droplets className="w-5 h-5" />}
    >
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-xs font-bold">Dewar Tank Level:</span>
        {[100, 75, 50, 25, 15].map((pct) => (
          <button
            key={pct}
            type="button"
            onClick={() =>
              onSaveSettings({
                [V74_LN2_CRYO_STOCK_KEY]: JSON.stringify({ ...st, dewarPct: pct }),
              })
            }
            className={`px-2.5 py-1 rounded-xl text-xs font-extrabold ${
              st.dewarPct === pct
                ? pct <= 25
                  ? 'bg-red-600 text-white'
                  : 'bg-forest-800 text-gold-300'
                : 'bg-[var(--surface-muted)]'
            }`}
          >
            {pct}%
          </button>
        ))}
      </div>
      <div className="space-y-2">
        {LN2_CRYO_STEPS.map((step) => {
          const checked = st.done.includes(step)
          return (
            <button
              key={step}
              type="button"
              onClick={() => toggle(step)}
              className="w-full text-left rounded-xl bg-[var(--surface-muted)] px-3.5 py-2.5 flex items-center gap-2.5 text-xs font-semibold"
            >
              <CheckCircle2
                className={`w-4 h-4 shrink-0 ${
                  checked ? 'text-emerald-500' : 'text-[var(--ink-secondary)]/40'
                }`}
              />
              <span className={checked ? 'line-through text-[var(--ink-secondary)]' : ''}>
                {step}
              </span>
            </button>
          )
        })}
      </div>
    </CollapsibleV74Card>
  )
}

// ============================================================================
// WAVE 8.3 · WORK: HOLIDAY PAY, FLOATING HOLIDAY & OVERTIME WEEK OPTIMIZER
// ============================================================================

export function HolidayPayAndOtOptimizerWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const baseRate = Number(settings.hourlyPayRate || 21.96)
  const otRate = Number((baseRate * 1.5).toFixed(2)) // $32.94/hr

  const st = useMemo(
    () =>
      safeParseJson(settings[V74_HOLIDAY_OT_OPTIMIZER_KEY], {
        workedClinicHours: 34,
        holidayPaidHours: 8,
        floatingHolidaysRemaining: 2,
        workedOnHolidayHours: 0,
      }),
    [settings[V74_HOLIDAY_OT_OPTIMIZER_KEY]]
  )

  const save = (patch: Partial<typeof st>) =>
    onSaveSettings({ [V74_HOLIDAY_OT_OPTIMIZER_KEY]: JSON.stringify({ ...st, ...patch }) })

  // Standard payroll rule: OT (1.5x = $32.94/hr) triggers on actual worked hours > 40.0; holiday hours pay straight 1.0x ($21.96/hr) unless physically worked on holiday (1.5x)
  const regularWorkedHrs = Math.min(40, st.workedClinicHours)
  const trueOvertimeHrs = Math.max(0, st.workedClinicHours - 40)
  const totalGrossUsd =
    regularWorkedHrs * baseRate +
    trueOvertimeHrs * otRate +
    st.holidayPaidHours * baseRate +
    st.workedOnHolidayHours * otRate

  const advice =
    st.holidayPaidHours > 0 && st.workedClinicHours > 32 && st.workedClinicHours <= 40
      ? `Heads-up: ${st.holidayPaidHours}h Holiday Pay + ${st.workedClinicHours}h worked pays ${
          st.holidayPaidHours + st.workedClinicHours
        }h straight time ($${baseRate.toFixed(
          2
        )}/hr) because non-worked holiday hours don't count toward the 40h OT threshold.`
      : trueOvertimeHrs > 0
        ? `🔥 ${trueOvertimeHrs.toFixed(1)}h true OT @ $${otRate.toFixed(2)}/hr unlocked above 40h physical clinic hours!`
        : `Save your ${st.floatingHolidaysRemaining} Floating Holiday(s) for a ≤32h worked week so 100% of extra clinic pick-ups in busy weeks hit $32.94/hr OT.`

  return (
    <CollapsibleV74Card
      waveTag="Wave 8 · $21.96 / $32.94 OT"
      title="Holiday Pay, Floating Holiday & Overtime Week Optimizer"
      subtitle="Models straight-time Holiday/Floating hours vs. >40h physical worked OT ($32.94/hr)"
      badge={`Est Gross $${totalGrossUsd.toFixed(2)}`}
      icon={<Clock className="w-5 h-5" />}
    >
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {(
          [
            ['workedClinicHours', 'Worked Clinic Hrs', st.workedClinicHours],
            ['holidayPaidHours', 'Holiday / Float Hrs (1.0x)', st.holidayPaidHours],
            ['workedOnHolidayHours', 'Worked Holiday Hrs (1.5x)', st.workedOnHolidayHours],
            ['floatingHolidaysRemaining', 'Floating Days Banked', st.floatingHolidaysRemaining],
          ] as const
        ).map(([field, label, val]) => (
          <div key={field} className="rounded-2xl bg-[var(--surface-muted)] p-3">
            <div className="text-[11px] font-bold text-[var(--ink-secondary)]">{label}</div>
            <input
              type="number"
              min={0}
              max={80}
              value={val}
              onChange={(e) => save({ [field]: Math.max(0, Number(e.target.value)) })}
              className="mt-1 w-full rounded-xl px-2.5 py-1.5 text-sm font-extrabold bg-[var(--surface-card)] border border-[var(--border-subtle)]"
            />
          </div>
        ))}
      </div>
      <div className="rounded-2xl bg-forest-800/10 dark:bg-forest-800/40 p-3.5 text-xs font-semibold">
        {advice}
      </div>
    </CollapsibleV74Card>
  )
}

// ============================================================================
// WAVE 8.4 · SCOUTING: FRONTIER UNIT VISIT VOICE-TO-BULLET COMMISSIONER FORMATTER
// ============================================================================

export function formatCommissionerVoiceToBulletsWeb(
  unitName: string,
  dateIso: string,
  rawTranscript: string
): string {
  const sentences = rawTranscript
    .split(/[.!?\n;]+/)
    .map((s) => s.trim())
    .filter(Boolean)
  const strengths: string[] = []
  const youthLed: string[] = []
  const charterYpt: string[] = []
  const followUps: string[] = []

  for (const s of sentences) {
    const low = s.toLowerCase()
    if (low.includes('charter') || low.includes('ypt') || low.includes('recharter') || low.includes('leader') || low.includes('committee')) {
      charterYpt.push(s)
    } else if (low.includes('spl') || low.includes('patrol') || low.includes('youth') || low.includes('scout-led') || low.includes('plc')) {
      youthLed.push(s)
    } else if (low.includes('follow') || low.includes('next') || low.includes('need') || low.includes('check')) {
      followUps.push(s)
    } else {
      strengths.push(s)
    }
  }
  if (strengths.length === 0 && rawTranscript.trim()) strengths.push(rawTranscript.trim())

  const lines = [
    `FRONTIER DISTRICT · HAWK MOUNTAIN COUNCIL #528 — COMMISSIONER UNIT VISIT`,
    `Unit: ${unitName} | Date: ${dateIso} | Commissioner: Chad Geist`,
    `• Unit Strengths & Program: ${strengths.join('; ') || 'Active meeting & welcoming atmosphere'}`,
    `• Youth-Led / Patrol Method: ${youthLed.join('; ') || 'Youth leadership observed in opening & program'}`,
    `• Charter, YPT & Key-3 Health: ${charterYpt.join('; ') || 'YPT & two-deep leadership verified current'}`,
    `• Next Commissioner Follow-Up: ${followUps.join('; ') || 'Touch base before next Frontier Roundtable'}`,
  ]
  return lines.join('\n')
}

export function CommissionerVoiceToBulletFormatterWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const saved = useMemo(
    () =>
      safeParseJson(settings[V74_COMMISSIONER_BULLETS_KEY], {
        unitName: 'Troop 595 (Frontier District)',
        rawNotes:
          'Great energy tonight with 22 Scouts present. SPL ran opening flags and inter-patrol first aid relay. Key 3 confirmed 100% YPT current ahead of charter window. Need to follow up on HMSR summer camp medical forms next month.',
      }),
    [settings[V74_COMMISSIONER_BULLETS_KEY]]
  )
  const [unitName, setUnitName] = useState(saved.unitName)
  const [rawNotes, setRawNotes] = useState(saved.rawNotes)
  const [copied, setCopied] = useState(false)

  const formatted = useMemo(
    () => formatCommissionerVoiceToBulletsWeb(unitName, todayIso(), rawNotes),
    [unitName, rawNotes]
  )

  return (
    <CollapsibleV74Card
      waveTag="Wave 8 · Frontier #528"
      title="Unit Visit Voice-to-Bullet Commissioner Note Formatter"
      subtitle="Auto-structures raw voice dictation into Commissioner Tools bullets (Program, Patrol Method, Charter/YPT & Follow-Up)"
      badge="Commissioner Tools Ready"
      icon={<Mic className="w-5 h-5" />}
    >
      <input
        value={unitName}
        onChange={(e) => setUnitName(e.target.value)}
        placeholder="Frontier District Unit (e.g. Troop 595 / Pack 595)"
        className="w-full rounded-xl px-3 py-2 text-xs font-bold bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
      />
      <textarea
        rows={3}
        value={rawNotes}
        onChange={(e) => setRawNotes(e.target.value)}
        placeholder="Dictate or type quick stream-of-consciousness unit visit notes..."
        className="w-full rounded-xl px-3 py-2 text-xs bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
      />
      <pre className="rounded-2xl bg-[var(--surface-muted)] p-3.5 text-xs whitespace-pre-wrap font-sans leading-relaxed">
        {formatted}
      </pre>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(formatted)
            setCopied(true)
            onSaveSettings({
              [V74_COMMISSIONER_BULLETS_KEY]: JSON.stringify({ unitName, rawNotes }),
            })
          }}
          className="px-4 py-2 rounded-xl bg-forest-800 text-gold-300 text-xs font-extrabold"
        >
          {copied ? '✓ Copied & Saved' : 'Copy Formatted Bullets'}
        </button>
      </div>
    </CollapsibleV74Card>
  )
}

// ============================================================================
// WAVE 8.5 · DRIVING: DUAL-KIA WIPER BLADE, CABIN FILTER & HEADLIGHT LIFESPAN
// ============================================================================

interface KiaConsumablePartWeb {
  id: string
  vehicleLabel: string
  partName: string
  oemSpec: string
  monthsRemaining: number
  intervalMonths: number
  lastReplacedIso: string
}

const DEFAULT_KIA_CONSUMABLES: KiaConsumablePartWeb[] = [
  {
    id: 'kc-23-wiper',
    vehicleLabel: '2023 Kia Soul',
    partName: 'Front & Rear Wiper Blades',
    oemSpec: '24" Driver / 18" Pass / 10" Rear',
    monthsRemaining: 5,
    intervalMonths: 12,
    lastReplacedIso: '2026-06-01',
  },
  {
    id: 'kc-23-cabin',
    vehicleLabel: '2023 Kia Soul',
    partName: 'Cabin HEPA Air Filter',
    oemSpec: 'OEM 97133-F2000 (Glovebox 2-clip)',
    monthsRemaining: 4,
    intervalMonths: 12,
    lastReplacedIso: '2026-05-01',
  },
  {
    id: 'kc-23-bulb',
    vehicleLabel: '2023 Kia Soul',
    partName: 'Headlight / Fog Bulbs Check',
    oemSpec: '9005 / H19 Halogen or LED Pack',
    monthsRemaining: 18,
    intervalMonths: 24,
    lastReplacedIso: '2026-07-01',
  },
  {
    id: 'kc-16-wiper',
    vehicleLabel: "Alyssa's 2016 Kia Soul",
    partName: 'Front & Rear Wiper Blades',
    oemSpec: '24" Driver / 20" Pass / 11" Rear',
    monthsRemaining: 3,
    intervalMonths: 12,
    lastReplacedIso: '2026-04-01',
  },
  {
    id: 'kc-16-cabin',
    vehicleLabel: "Alyssa's 2016 Kia Soul",
    partName: 'Cabin Air Filter',
    oemSpec: 'OEM 97133-B2000',
    monthsRemaining: 2,
    intervalMonths: 12,
    lastReplacedIso: '2026-03-01',
  },
  {
    id: 'kc-16-bulb',
    vehicleLabel: "Alyssa's 2016 Kia Soul",
    partName: 'Headlight Low/High Bulbs',
    oemSpec: 'H11B / 9005 Pair',
    monthsRemaining: 10,
    intervalMonths: 24,
    lastReplacedIso: '2025-11-01',
  },
]

export function DualKiaWiperCabinBulbCountdownWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const parts = useMemo<KiaConsumablePartWeb[]>(() => {
    const p = safeParseJson<{ parts?: KiaConsumablePartWeb[] }>(
      settings[V74_KIA_WIPER_CABIN_BULB_KEY],
      {}
    )
    return Array.isArray(p.parts) && p.parts.length > 0 ? p.parts : DEFAULT_KIA_CONSUMABLES
  }, [settings[V74_KIA_WIPER_CABIN_BULB_KEY]])

  const dueSoon = parts.filter((p) => p.monthsRemaining <= 2).length

  return (
    <CollapsibleV74Card
      waveTag="Wave 8 · Dual-Kia"
      title="Dual-Kia Wiper Blade, Cabin Filter & Headlight Lifespan Countdown"
      subtitle="Exact blade lengths, cabin filter OEM numbers & 1-tap replacement reset for 2023 & 2016 Kia Soul"
      badge={dueSoon > 0 ? `${dueSoon} Due ≤2 Mo` : '✓ All Fresh'}
      icon={<Wrench className="w-5 h-5" />}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {parts.map((p) => (
          <div
            key={p.id}
            className="rounded-2xl bg-[var(--surface-muted)] p-3.5 flex items-center justify-between gap-2"
          >
            <div>
              <div className="text-[11px] font-extrabold text-forest-800 dark:text-gold-300">
                {p.vehicleLabel}
              </div>
              <div className="text-xs sm:text-sm font-extrabold">{p.partName}</div>
              <div className="text-[11px] text-[var(--ink-secondary)]">
                {p.oemSpec} · Replaced {p.lastReplacedIso}
              </div>
            </div>
            <div className="text-right space-y-1">
              <div
                className={`text-xs font-extrabold ${
                  p.monthsRemaining <= 2 ? 'text-amber-600' : 'text-emerald-600'
                }`}
              >
                ~{p.monthsRemaining} mo left
              </div>
              <button
                type="button"
                onClick={() =>
                  onSaveSettings({
                    [V74_KIA_WIPER_CABIN_BULB_KEY]: JSON.stringify({
                      parts: parts.map((x) =>
                        x.id === p.id
                          ? {
                              ...x,
                              monthsRemaining: x.intervalMonths,
                              lastReplacedIso: todayIso(),
                            }
                          : x
                      ),
                    }),
                  })
                }
                className="px-2.5 py-1 rounded-lg bg-forest-800 text-gold-300 text-[11px] font-bold"
              >
                Replaced Today
              </button>
            </div>
          </div>
        ))}
      </div>
    </CollapsibleV74Card>
  )
}

// ============================================================================
// WAVE 8.6 · PLAYSTATION HUB: JURASSIC WORLD EVOLUTION 1–3 PARK ARCHITECT
// ============================================================================

const DINO_COHABITATION_CHART = [
  {
    pair: 'Brachiosaurus + Parasaurolophus + Gallimimus',
    verdict: '🟢 SAFE COHABITATION',
    note: 'Sauropods + Hadrosaurs + Ornithomimids share tall/ground foliage peacefully.',
  },
  {
    pair: 'Triceratops + Stegosaurus',
    verdict: '🔴 TERRITORIAL FIGHT RISK',
    note: 'Ceratopsids & Stegosaurids clash in JWE 2/3 — keep in separate paddocks!',
  },
  {
    pair: 'Ankylosaurus + Corythosaurus / Struthiomimus',
    verdict: '🟢 SAFE COHABITATION',
    note: 'Armored Ankylosaurids tolerate peaceful Hadrosaurs & small herbivores.',
  },
  {
    pair: 'Mosasaurus + Ichthyosaurus (Lagoon)',
    verdict: '🔴 PREDATION RISK',
    note: 'Apex marine reptiles hunt small marine species — isolate Mosasaurus lagoon!',
  },
  {
    pair: 'Quetzalcoatlus + Pteranodon (Aviary)',
    verdict: '🔴 AVIARY DOMINANCE CLASH',
    note: 'Quetzalcoatlus attacks smaller pterosaurs; give multi-dome aviary.',
  },
]

const JWE_SHELTER_CHECKLIST = [
  'Emergency Storm Shelters ≥95% Guest Coverage',
  'Restrooms & Amenities (Food / Drink / Shopping) ≥90% Profit Coverage',
  'Backup Generators / Substations Storm-Protected (No Single-Pylon Failure)',
  'Ranger Post + MVU Medical Patrol Assigned to Every Paddock',
  'Monorail / Hyperloop Transport Rating ≥85% from Entrance',
]

export function JurassicParkArchitectWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const st = useMemo(
    () =>
      safeParseJson(settings[V74_JURASSIC_ARCHITECT_KEY], {
        gameVersion: 'Jurassic World Evolution 3',
        dinoAppealPct: 92,
        amenityCoveragePct: 88,
        shelterCoveragePct: 94,
        transportPct: 86,
        checkedItems: ['Emergency Storm Shelters ≥95% Guest Coverage'],
      }),
    [settings[V74_JURASSIC_ARCHITECT_KEY]]
  )

  const save = (patch: Partial<typeof st>) =>
    onSaveSettings({ [V74_JURASSIC_ARCHITECT_KEY]: JSON.stringify({ ...st, ...patch }) })

  // 5.0★ formula weighted: Appeal 40%, Amenity Profit 30%, Shelter Safety 15%, Transport 15%
  const rawScore =
    (st.dinoAppealPct * 0.4 +
      st.amenityCoveragePct * 0.3 +
      st.shelterCoveragePct * 0.15 +
      st.transportPct * 0.15) /
    20
  const starRating = Math.min(5.0, Math.max(0.5, Number(rawScore.toFixed(2))))

  return (
    <CollapsibleV74Card
      waveTag="Wave 8 · JWE 1–3"
      title="Jurassic World Evolution 1–3 Park Architect Planner"
      subtitle="5.0★ Island Rating Calculator, Dinosaur Cohabitation Compatibility Chart & Storm Shelter Checklist"
      badge={`${starRating.toFixed(2)} ★ (${st.gameVersion.replace('Jurassic World Evolution', 'JWE')})`}
      icon={<Trees className="w-5 h-5" />}
      defaultOpen
    >
      <div className="flex flex-wrap gap-2">
        {[
          'Jurassic World Evolution 3',
          'Jurassic World Evolution 2',
          'Jurassic World Evolution',
        ].map((gv) => (
          <button
            key={gv}
            type="button"
            onClick={() => save({ gameVersion: gv })}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold ${
              st.gameVersion === gv
                ? 'bg-forest-800 text-gold-300'
                : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
            }`}
          >
            🦖 {gv}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {(
          [
            ['dinoAppealPct', 'Dino Appeal %', st.dinoAppealPct],
            ['amenityCoveragePct', 'Food/Drink/Shop %', st.amenityCoveragePct],
            ['shelterCoveragePct', 'Storm Shelter %', st.shelterCoveragePct],
            ['transportPct', 'Transport Rating %', st.transportPct],
          ] as const
        ).map(([field, label, val]) => (
          <div key={field} className="rounded-2xl bg-[var(--surface-muted)] p-3">
            <div className="text-[11px] font-bold text-[var(--ink-secondary)]">{label}</div>
            <input
              type="number"
              min={0}
              max={100}
              value={val}
              onChange={(e) =>
                save({ [field]: Math.min(100, Math.max(0, Number(e.target.value))) })
              }
              className="mt-1 w-full rounded-xl px-2.5 py-1 text-sm font-extrabold bg-[var(--surface-card)] border border-[var(--border-subtle)]"
            />
          </div>
        ))}
      </div>

      <div className="rounded-2xl bg-forest-800 text-white p-3.5 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs sm:text-sm font-extrabold">
          Island Projected Star Rating:{' '}
          <span className="text-gold-300">{starRating.toFixed(2)} / 5.00 ★</span>
        </span>
        <span className="text-xs text-forest-100">
          {starRating >= 4.95
            ? '🏆 5.0★ Flagship Park Achieved!'
            : 'Tip: Push Amenity Profit & Dino Species Variety ≥96% to clinch 5.0★'}
        </span>
      </div>

      <div className="space-y-2">
        <div className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
          Dinosaur Cohabitation Quick Reference
        </div>
        {DINO_COHABITATION_CHART.map((row) => (
          <div key={row.pair} className="rounded-xl bg-[var(--surface-muted)] p-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 font-extrabold">
              <span>{row.pair}</span>
              <span>{row.verdict}</span>
            </div>
            <div className="text-[11px] text-[var(--ink-secondary)] mt-0.5">{row.note}</div>
          </div>
        ))}
      </div>

      <div className="space-y-1.5">
        <div className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
          Storm Defense &amp; Infrastructure Checklist
        </div>
        {JWE_SHELTER_CHECKLIST.map((item) => {
          const done = st.checkedItems.includes(item)
          return (
            <button
              key={item}
              type="button"
              onClick={() =>
                save({
                  checkedItems: done
                    ? st.checkedItems.filter((x) => x !== item)
                    : [...st.checkedItems, item],
                })
              }
              className="w-full text-left rounded-xl bg-[var(--surface-muted)] px-3 py-2 flex items-center gap-2 text-xs font-semibold"
            >
              <CheckCircle2
                className={`w-4 h-4 shrink-0 ${
                  done ? 'text-emerald-500' : 'text-[var(--ink-secondary)]/40'
                }`}
              />
              <span className={done ? 'line-through text-[var(--ink-secondary)]' : ''}>
                {item}
              </span>
            </button>
          )
        })}
      </div>
    </CollapsibleV74Card>
  )
}

// ============================================================================
// WAVE 9.1 · FAMILY: 19508 HOME FILTER, SOFTENER, SMOKE BATTERY & HVAC LOG
// ============================================================================

export interface Home19508TaskWeb {
  id: string
  taskTitle: string
  specNote: string
  intervalDays: number
  lastDoneIso: string
}

const DEFAULT_HOME_19508_TASKS: Home19508TaskWeb[] = [
  {
    id: 'h9-hvac',
    taskTitle: 'HVAC Pleated Air Filter Swap (19508)',
    specNote: 'MERV 11 Filter · Check furnace arrow direction',
    intervalDays: 90,
    lastDoneIso: '2026-11-01',
  },
  {
    id: 'h9-softener',
    taskTitle: 'Water Softener Salt Brine Tank Top-Off',
    specNote: '2x 40-lb Solar Salt Bags · Keep above water level',
    intervalDays: 45,
    lastDoneIso: '2026-12-01',
  },
  {
    id: 'h9-smoke',
    taskTitle: 'Smoke & CO Detector Battery Test / Swap',
    specNote: 'All bedrooms, hallway & basement 9V / AA lithium',
    intervalDays: 180,
    lastDoneIso: '2026-10-15',
  },
  {
    id: 'h9-dryer',
    taskTitle: 'Dryer Vent Duct & Exterior Louver Cleanout',
    specNote: 'Lint brush + vacuum rear hose for fire safety',
    intervalDays: 180,
    lastDoneIso: '2026-09-20',
  },
]

export function Home19508SeasonalApplianceLogWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const tasks = useMemo<Home19508TaskWeb[]>(() => {
    const p = safeParseJson<{ tasks?: Home19508TaskWeb[] }>(
      settings[V74_HOME_19508_SEASONAL_KEY],
      {}
    )
    return Array.isArray(p.tasks) && p.tasks.length > 0 ? p.tasks : DEFAULT_HOME_19508_TASKS
  }, [settings[V74_HOME_19508_SEASONAL_KEY]])

  const nowMs = Date.now()
  const evaluated = tasks.map((t) => {
    const lastMs = Date.parse(`${t.lastDoneIso}T12:00:00`)
    const elapsedDays = Number.isFinite(lastMs)
      ? Math.floor((nowMs - lastMs) / 86_400_000)
      : 0
    const daysRemaining = t.intervalDays - elapsedDays
    return { ...t, daysRemaining }
  })

  const dueCount = evaluated.filter((e) => e.daysRemaining <= 7).length

  return (
    <CollapsibleV74Card
      waveTag="Wave 9 · 19508 Home"
      title="19508 Home Filter, Water Softener, Smoke Battery & HVAC Log"
      subtitle="2-way synced seasonal maintenance binder for Birdsboro 19508"
      badge={dueCount > 0 ? `${dueCount} Due ≤7d` : '✓ 19508 Current'}
      icon={<Home className="w-5 h-5" />}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {evaluated.map((t) => (
          <div
            key={t.id}
            className={`rounded-2xl p-3.5 flex items-center justify-between gap-2 border ${
              t.daysRemaining <= 7
                ? 'bg-amber-500/10 border-amber-500/40'
                : 'bg-[var(--surface-muted)] border-[var(--border-subtle)]'
            }`}
          >
            <div>
              <div className="text-xs sm:text-sm font-extrabold">{t.taskTitle}</div>
              <div className="text-[11px] text-[var(--ink-secondary)]">
                {t.specNote} · Last: {t.lastDoneIso}
              </div>
            </div>
            <div className="text-right space-y-1 shrink-0">
              <div
                className={`text-xs font-extrabold ${
                  t.daysRemaining <= 0
                    ? 'text-red-500'
                    : t.daysRemaining <= 7
                      ? 'text-amber-600'
                      : 'text-emerald-600'
                }`}
              >
                {t.daysRemaining <= 0 ? `Overdue ${Math.abs(t.daysRemaining)}d` : `${t.daysRemaining}d left`}
              </div>
              <button
                type="button"
                onClick={() =>
                  onSaveSettings({
                    [V74_HOME_19508_SEASONAL_KEY]: JSON.stringify({
                      tasks: tasks.map((x) =>
                        x.id === t.id ? { ...x, lastDoneIso: todayIso() } : x
                      ),
                    }),
                  })
                }
                className="px-2.5 py-1 rounded-lg bg-forest-800 text-gold-300 text-[11px] font-bold"
              >
                Done Today
              </button>
            </div>
          </div>
        ))}
      </div>
    </CollapsibleV74Card>
  )
}

// ============================================================================
// WAVE 9.2 · WORK: QUICK 1-TAP LUNCH BREAK AUTO-COUNTDOWN (3-MIN WATCH 4 BUZZ)
// ============================================================================

export function QuickLunchBreakCountdownWebCard({
  timeEntries,
  settings,
  onSaveSettings,
}: {
  timeEntries: TimeEntry[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const active = timeEntries.find((e) => isTimeEntryActive(e))
  const cfg = useMemo(
    () =>
      safeParseJson(settings[V74_LUNCH_BREAK_COUNTDOWN_KEY], {
        targetMinutes: 30,
        manualEndEpochMs: 0,
      }),
    [settings[V74_LUNCH_BREAK_COUNTDOWN_KEY]]
  )
  const [nowMs, setNowMs] = useState(() => Date.now())

  const breakEndMs =
    active && active.break_start_epoch_ms && active.break_start_epoch_ms > 0
      ? active.break_start_epoch_ms + cfg.targetMinutes * 60_000
      : cfg.manualEndEpochMs

  useEffect(() => {
    if (!breakEndMs || breakEndMs <= Date.now() - 60_000) return
    const id = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [breakEndMs])

  const remSec = breakEndMs > 0 ? Math.max(0, Math.floor((breakEndMs - nowMs) / 1000)) : 0
  const mm = Math.floor(remSec / 60)
  const ss = String(remSec % 60).padStart(2, '0')
  const inThreeMinBuzzZone = breakEndMs > nowMs && remSec <= 180

  return (
    <CollapsibleV74Card
      waveTag="Wave 9 · Pixel Watch 4 Buzz"
      title="1-Tap Lunch Break Auto-Countdown (3-Min Punch-Back-In Buzz)"
      subtitle="Fires an exact phone alarm + Pixel Watch 4 wrist haptic buzz 3 minutes before break ends"
      badge={
        remSec > 0
          ? inThreeMinBuzzZone
            ? `🔔 ${mm}:${ss} · PUNCH IN SOON`
            : `⏱️ ${mm}:${ss} Left`
          : `${cfg.targetMinutes}m Preset`
      }
      icon={<Clock className="w-5 h-5" />}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {[30, 45, 60].map((mins) => (
            <button
              key={mins}
              type="button"
              onClick={() =>
                onSaveSettings({
                  [V74_LUNCH_BREAK_COUNTDOWN_KEY]: JSON.stringify({
                    ...cfg,
                    targetMinutes: mins,
                  }),
                })
              }
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold ${
                cfg.targetMinutes === mins
                  ? 'bg-forest-800 text-gold-300'
                  : 'bg-[var(--surface-muted)]'
              }`}
            >
              {mins} Min Break
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              onSaveSettings({
                [V74_LUNCH_BREAK_COUNTDOWN_KEY]: JSON.stringify({
                  ...cfg,
                  manualEndEpochMs: Date.now() + cfg.targetMinutes * 60_000,
                }),
              })
            }
            className="px-3.5 py-1.5 rounded-xl bg-gold-500 text-forest-950 text-xs font-extrabold"
          >
            ▶ Start {cfg.targetMinutes}m Timer
          </button>
          {remSec > 0 && (
            <button
              type="button"
              onClick={() =>
                onSaveSettings({
                  [V74_LUNCH_BREAK_COUNTDOWN_KEY]: JSON.stringify({
                    ...cfg,
                    manualEndEpochMs: 0,
                  }),
                })
              }
              className="px-3 py-1.5 rounded-xl bg-[var(--surface-muted)] text-xs font-bold"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {remSec > 0 && (
        <div
          className={`rounded-2xl p-3.5 text-xs font-extrabold flex items-center justify-between ${
            inThreeMinBuzzZone
              ? 'bg-amber-500 text-forest-950'
              : 'bg-forest-800 text-white'
          }`}
        >
          <span>
            {inThreeMinBuzzZone
              ? '🔔 Pixel Watch 4 3-Minute Warning Active — Walk back to time clock!'
              : `Lunch Break Countdown Running (${cfg.targetMinutes}m) · Watch 4 buzzes at 3:00 left`}
          </span>
          <span className="text-lg tabular-nums">
            {mm}:{ss}
          </span>
        </div>
      )}
    </CollapsibleV74Card>
  )
}

// ============================================================================
// WAVE 9.3 · SCOUTING: KITTATINNY LODGE #5 FLAP, SASH & PATCH TRADING INVENTORY
// ============================================================================

export interface KittatinnyPatchItemWeb {
  id: string
  patchTitle: string
  ownerName: 'Chad' | 'Aubree' | 'Chase' | 'Family Trade Box'
  category: string
  qtyOwned: number
}

const DEFAULT_LODGE5_PATCHES: KittatinnyPatchItemWeb[] = [
  {
    id: 'kp-1',
    patchTitle: 'Kittatinny Lodge #5 Standard Pocket Flap',
    ownerName: 'Chad',
    category: 'Lodge #5 Flap',
    qtyOwned: 2,
  },
  {
    id: 'kp-2',
    patchTitle: 'Hawk Mountain Council #528 CSP Shoulder Strip',
    ownerName: 'Family Trade Box',
    category: 'Council CSP',
    qtyOwned: 4,
  },
  {
    id: 'kp-3',
    patchTitle: 'HMSR Summer Camp Week Crest',
    ownerName: 'Aubree',
    category: 'HMSR Camp Patch',
    qtyOwned: 2,
  },
  {
    id: 'kp-4',
    patchTitle: 'HMSR Summer Camp & Frontier Camporee Patch',
    ownerName: 'Chase',
    category: 'Camporee / HMSR',
    qtyOwned: 2,
  },
]

export function KittatinnyLodge5PatchTradingWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const patches = useMemo<KittatinnyPatchItemWeb[]>(() => {
    const p = safeParseJson<{ patches?: KittatinnyPatchItemWeb[] }>(
      settings[V74_KITTATINNY_PATCH_KEY],
      {}
    )
    return Array.isArray(p.patches) && p.patches.length > 0 ? p.patches : DEFAULT_LODGE5_PATCHES
  }, [settings[V74_KITTATINNY_PATCH_KEY]])

  const [newTitle, setNewTitle] = useState('')
  const [newOwner, setNewOwner] = useState<KittatinnyPatchItemWeb['ownerName']>('Chad')

  const save = (next: KittatinnyPatchItemWeb[]) =>
    onSaveSettings({ [V74_KITTATINNY_PATCH_KEY]: JSON.stringify({ patches: next }) })

  const tradeableDupes = patches.reduce((sum, p) => sum + Math.max(0, p.qtyOwned - 1), 0)

  return (
    <CollapsibleV74Card
      waveTag="Wave 9 · Kittatinny Lodge #5"
      title="Kittatinny Lodge #5 Flap, Sash & Patch Trading Inventory"
      subtitle="Tracks OA Lodge #5 flaps, Hawk Mountain #528 CSPs & tradeable duplicates for Chad, Aubree & Chase"
      badge={`${patches.length} Designs · ${tradeableDupes} Tradeable`}
      icon={<Award className="w-5 h-5" />}
    >
      <div className="space-y-2">
        {patches.map((p) => (
          <div
            key={p.id}
            className="rounded-2xl bg-[var(--surface-muted)] p-3 flex flex-wrap items-center justify-between gap-2"
          >
            <div>
              <div className="text-xs sm:text-sm font-extrabold">{p.patchTitle}</div>
              <div className="text-[11px] text-[var(--ink-secondary)]">
                {p.ownerName} · {p.category}{' '}
                {p.qtyOwned > 1 && (
                  <strong className="text-emerald-600">
                    ({p.qtyOwned - 1} duplicate{p.qtyOwned - 1 === 1 ? '' : 's'} to trade)
                  </strong>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  save(
                    patches.map((x) =>
                      x.id === p.id ? { ...x, qtyOwned: Math.max(0, x.qtyOwned - 1) } : x
                    )
                  )
                }
                className="px-2 py-1 rounded-lg bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs font-bold"
              >
                −
              </button>
              <span className="text-xs font-extrabold tabular-nums px-1.5">Qty {p.qtyOwned}</span>
              <button
                type="button"
                onClick={() =>
                  save(patches.map((x) => (x.id === p.id ? { ...x, qtyOwned: x.qtyOwned + 1 } : x)))
                }
                className="px-2 py-1 rounded-lg bg-forest-800 text-gold-300 text-xs font-extrabold"
              >
                +
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Add Lodge #5 Flap / Conclave / HMSR Patch"
          className="flex-1 rounded-xl px-3 py-2 text-xs bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
        />
        <select
          value={newOwner}
          onChange={(e) => setNewOwner(e.target.value as KittatinnyPatchItemWeb['ownerName'])}
          className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-muted)] border border-[var(--border-subtle)] font-bold"
        >
          {(['Chad', 'Aubree', 'Chase', 'Family Trade Box'] as const).map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => {
            if (!newTitle.trim()) return
            save([
              ...patches,
              {
                id: `kp-${Date.now()}`,
                patchTitle: newTitle.trim(),
                ownerName: newOwner,
                category: 'Lodge #5 / #528',
                qtyOwned: 1,
              },
            ])
            setNewTitle('')
          }}
          className="px-3 py-2 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
        >
          + Patch
        </button>
      </div>
    </CollapsibleV74Card>
  )
}

// ============================================================================
// WAVE 9.4 · DRIVING: TIRE PSI SEASONAL COLD-SNAP DROP CALCULATOR (33–35 PSI)
// ============================================================================

export function TirePsiColdSnapDropCalculatorWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const st = useMemo(
    () =>
      safeParseJson(settings[V74_TIRE_PSI_COLDSNAP_KEY], {
        doorJambTargetPsi: 34,
        lastFilledTempF: 62,
        morningTempF: 26,
      }),
    [settings[V74_TIRE_PSI_COLDSNAP_KEY]]
  )

  const save = (patch: Partial<typeof st>) =>
    onSaveSettings({ [V74_TIRE_PSI_COLDSNAP_KEY]: JSON.stringify({ ...st, ...patch }) })

  // ~1.0 PSI drop per 10°F ambient drop
  const tempDropF = st.lastFilledTempF - st.morningTempF
  const psiDelta = Number((tempDropF * 0.1).toFixed(1))
  const estimatedColdPsi = Number((st.doorJambTargetPsi - psiDelta).toFixed(1))
  const topOffNeeded = Math.max(0, Number((st.doorJambTargetPsi - estimatedColdPsi).toFixed(1)))
  const tpmsRisk = estimatedColdPsi <= 28.5

  return (
    <CollapsibleV74Card
      waveTag="Wave 9 · 33–35 PSI Target"
      title="Tire PSI Seasonal Cold-Snap Drop Calculator (Dual-Kia)"
      subtitle="Calculates exact morning cold PSI drop (~1 PSI per 10°F drop) when PA temps plunge overnight"
      badge={
        tpmsRisk
          ? `⚠️ Est ${estimatedColdPsi} PSI (Top Off +${topOffNeeded})`
          : `Est ${estimatedColdPsi} PSI`
      }
      icon={<Gauge className="w-5 h-5" />}
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="rounded-2xl bg-[var(--surface-muted)] p-3">
          <div className="text-[11px] font-bold text-[var(--ink-secondary)]">
            Kia Cold Target (33–35 PSI)
          </div>
          <input
            type="number"
            min={30}
            max={38}
            value={st.doorJambTargetPsi}
            onChange={(e) => save({ doorJambTargetPsi: Number(e.target.value) })}
            className="mt-1 w-full rounded-xl px-2.5 py-1.5 text-sm font-extrabold bg-[var(--surface-card)] border border-[var(--border-subtle)]"
          />
        </div>
        <div className="rounded-2xl bg-[var(--surface-muted)] p-3">
          <div className="text-[11px] font-bold text-[var(--ink-secondary)]">
            Temp When Last Set (°F)
          </div>
          <input
            type="number"
            value={st.lastFilledTempF}
            onChange={(e) => save({ lastFilledTempF: Number(e.target.value) })}
            className="mt-1 w-full rounded-xl px-2.5 py-1.5 text-sm font-extrabold bg-[var(--surface-card)] border border-[var(--border-subtle)]"
          />
        </div>
        <div className="rounded-2xl bg-[var(--surface-muted)] p-3">
          <div className="text-[11px] font-bold text-[var(--ink-secondary)]">
            PA Morning Driveway Temp (°F)
          </div>
          <input
            type="number"
            value={st.morningTempF}
            onChange={(e) => save({ morningTempF: Number(e.target.value) })}
            className="mt-1 w-full rounded-xl px-2.5 py-1.5 text-sm font-extrabold bg-[var(--surface-card)] border border-[var(--border-subtle)]"
          />
        </div>
      </div>

      <div
        className={`rounded-2xl p-3.5 text-xs font-extrabold ${
          tpmsRisk
            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
            : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
        }`}
      >
        {topOffNeeded > 0
          ? `With a ${tempDropF}°F PA drop, tires drop ~${psiDelta} PSI to ${estimatedColdPsi} PSI. Add +${topOffNeeded} PSI cold air before driving${
              tpmsRisk ? ' to prevent the Kia Soul TPMS horseshoe light!' : '.'
            }`
          : `Tires are at/above ${st.doorJambTargetPsi} PSI target (${estimatedColdPsi} PSI estimated).`}
      </div>
    </CollapsibleV74Card>
  )
}

// ============================================================================
// WAVE 9.5 · PLAYSTATION HUB: WATCH DOGS 2 & 3 + PHILLY FRANCHISE DESK
// (MLB The Show 26 Phillies, NBA 2K Sixers, EA NHL Flyers)
// ============================================================================

interface PhillyPs5FranchiseWeb {
  id: string
  gameTitle: string
  teamName: string
  seasonLabel: string
  wins: number
  losses: number
  otLosses: number
  starNote: string
}

const DEFAULT_WATCHDOGS_NODES = [
  'WD2 · Quadcopter Drone + Mass System Crash Research Node',
  'WD2 · RC Jumper Enhanced Spring + Remote Gadget Hack',
  'WD2 · Bay Area Key Data Pickups (San Francisco / Silicon Valley)',
  'WD3 Legion · Westminster & Camden Boroughs Turned Defiant',
  'WD3 Legion · Infiltrator Spiderbot Cloak + Deep Profiler Unlocked',
  'WD3 Legion · Pro Hitman + Albion Inside-Access Operative Recruited',
]

const DEFAULT_PHILLY_FRANCHISES: PhillyPs5FranchiseWeb[] = [
  {
    id: 'pf-phillies',
    gameTitle: 'MLB The Show 26',
    teamName: 'Philadelphia Phillies',
    seasonLabel: '2026 Franchise · NL East',
    wins: 18,
    losses: 9,
    otLosses: 0,
    starNote: 'Harper / Turner top of order · Wheeler Ace rotation',
  },
  {
    id: 'pf-sixers',
    gameTitle: 'NBA 2K',
    teamName: 'Philadelphia 76ers',
    seasonLabel: 'MyNBA · Atlantic Division',
    wins: 14,
    losses: 7,
    otLosses: 0,
    starNote: 'Maxey transition pace & Eastern playoff seeding push',
  },
  {
    id: 'pf-flyers',
    gameTitle: 'EA Sports NHL',
    teamName: 'Philadelphia Flyers',
    seasonLabel: 'Franchise · Metropolitan Div',
    wins: 13,
    losses: 8,
    otLosses: 3,
    starNote: 'Michkov top-line PP1 & Wells Fargo Center home streak',
  },
]

export function WatchDogsDedSecAndPhillyFranchiseWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const st = useMemo(() => {
    const p = safeParseJson<{
      doneNodes?: string[]
      franchises?: PhillyPs5FranchiseWeb[]
    }>(settings[V74_WATCHDOGS_PHILLY_FRANCHISE_KEY], {})
    return {
      doneNodes: Array.isArray(p.doneNodes) ? p.doneNodes : [DEFAULT_WATCHDOGS_NODES[0]],
      franchises:
        Array.isArray(p.franchises) && p.franchises.length > 0
          ? p.franchises
          : DEFAULT_PHILLY_FRANCHISES,
    }
  }, [settings[V74_WATCHDOGS_PHILLY_FRANCHISE_KEY]])

  const save = (nextNodes: string[], nextFranchises: PhillyPs5FranchiseWeb[]) =>
    onSaveSettings({
      [V74_WATCHDOGS_PHILLY_FRANCHISE_KEY]: JSON.stringify({
        doneNodes: nextNodes,
        franchises: nextFranchises,
      }),
    })

  return (
    <CollapsibleV74Card
      waveTag="Wave 9 · DedSec & Philly Big-3"
      title="Watch Dogs 2 & 3 DedSec Desk + MLB 26 / NBA 2K / NHL Philly Franchises"
      subtitle="DedSec San Francisco & London Operative/Tech nodes + Phillies, Sixers & Flyers PS5 franchise records"
      badge={`DedSec ${st.doneNodes.length}/${DEFAULT_WATCHDOGS_NODES.length} · 3 Philly Franchises`}
      icon={<Gamepad2 className="w-5 h-5" />}
      defaultOpen
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Philly PS5 Franchises */}
        <div className="space-y-2.5">
          <div className="text-xs font-extrabold uppercase tracking-wider text-forest-800 dark:text-gold-300">
            ⚾🏀🏒 Philly PS5 Franchise Season Tracker
          </div>
          {st.franchises.map((f) => (
            <div key={f.id} className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-extrabold text-forest-800 dark:text-gold-300">
                    {f.gameTitle} · {f.seasonLabel}
                  </div>
                  <div className="text-sm font-extrabold">{f.teamName}</div>
                  <div className="text-[11px] text-[var(--ink-secondary)]">{f.starNote}</div>
                </div>
                <div className="text-right">
                  <div className="text-base font-extrabold tabular-nums">
                    {f.wins}-{f.losses}
                    {f.gameTitle.includes('NHL') ? `-${f.otLosses}` : ''}
                  </div>
                  <div className="flex items-center gap-1 mt-1">
                    <button
                      type="button"
                      onClick={() =>
                        save(
                          st.doneNodes,
                          st.franchises.map((x) =>
                            x.id === f.id ? { ...x, wins: x.wins + 1 } : x
                          )
                        )
                      }
                      className="px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-[11px] font-extrabold"
                    >
                      +W
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        save(
                          st.doneNodes,
                          st.franchises.map((x) =>
                            x.id === f.id ? { ...x, losses: x.losses + 1 } : x
                          )
                        )
                      }
                      className="px-2 py-0.5 rounded-lg bg-[var(--surface-card)] border border-[var(--border-subtle)] text-[11px] font-bold"
                    >
                      +L
                    </button>
                    {f.gameTitle.includes('NHL') && (
                      <button
                        type="button"
                        onClick={() =>
                          save(
                            st.doneNodes,
                            st.franchises.map((x) =>
                              x.id === f.id ? { ...x, otLosses: x.otLosses + 1 } : x
                            )
                          )
                        }
                        className="px-2 py-0.5 rounded-lg bg-[var(--surface-card)] border border-[var(--border-subtle)] text-[11px] font-bold"
                      >
                        +OTL
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Watch Dogs 2 & 3 */}
        <div className="space-y-2">
          <div className="text-xs font-extrabold uppercase tracking-wider text-forest-800 dark:text-gold-300">
            💻 Watch Dogs 2 &amp; Watch Dogs: Legion Operative / Tech Nodes
          </div>
          {DEFAULT_WATCHDOGS_NODES.map((node) => {
            const done = st.doneNodes.includes(node)
            return (
              <button
                key={node}
                type="button"
                onClick={() =>
                  save(
                    done
                      ? st.doneNodes.filter((x) => x !== node)
                      : [...st.doneNodes, node],
                    st.franchises
                  )
                }
                className="w-full text-left rounded-xl bg-[var(--surface-muted)] px-3 py-2.5 flex items-center gap-2 text-xs font-semibold"
              >
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 ${
                    done ? 'text-emerald-500' : 'text-[var(--ink-secondary)]/40'
                  }`}
                />
                <span className={done ? 'line-through text-[var(--ink-secondary)]' : ''}>
                  {node}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </CollapsibleV74Card>
  )
}

// ============================================================================
// WAVES 6–9 · 🚗 ANDROID AUTO 10.25" KIA SOUL MIRROR EXPANSION PREVIEW & CONTROL
// ============================================================================

const WEATHER_TIERS = [
  { key: 'CLEAR', label: '☀️ Clear (+0m)', extraMin: 0 },
  { key: 'RAIN', label: '🌧️ Rain (+8m)', extraMin: 8 },
  { key: 'FROST_FOG', label: '🌫️ Frost/Fog (+12m)', extraMin: 12 },
  { key: 'PA_SNOW_BRINE', label: '❄️ PA Snow/Brine (+22m)', extraMin: 22 },
]

export function AndroidAutoWaves6To9MirrorWebCard({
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
  const weatherCfg = useMemo(
    () =>
      safeParseJson(settings[V74_AUTO_MORNING_WEATHER_KEY], {
        weatherTier: 'CLEAR',
        autoSpeakFirstIgnition: true,
      }),
    [settings[V74_AUTO_MORNING_WEATHER_KEY]]
  )

  const tierObj = WEATHER_TIERS.find((t) => t.key === weatherCfg.weatherTier) || WEATHER_TIERS[0]
  const today = todayIso()
  const todayShift = shifts.find((s) => s.date === today)
  const clinic = clinics.find((c) => c.id === todayShift?.clinic_id)

  const triggerRunning10Late = async () => {
    const prev = safeParseJson<Record<string, unknown>>(
      settings[COCAPTAIN_LIVE_ARRIVAL_KEY],
      {}
    )
    const now = new Date()
    const driveMin = (clinic?.est_drive_minutes || 25) + 10
    const etaDate = new Date(now.getTime() + driveMin * 60_000)
    const eta12h = etaDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    const updated = {
      ...prev,
      active: true,
      dateIso: today,
      originOfficeName: clinic?.name || 'Clinic',
      departedTime12h: now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
      etaTo19508Time12h: eta12h,
      corridorStopNote: '⏱️ Running ~10 min late wrapping clinic',
      statusHeadline: `⏱️ Running ~10m Late from ${clinic?.name || 'Clinic'} · ETA ${eta12h} @ 19508`,
    }
    await onSaveSettings({ [COCAPTAIN_LIVE_ARRIVAL_KEY]: JSON.stringify(updated) })
  }

  return (
    <CollapsibleV74Card
      waveTag="Waves 6–9 · 2023 Kia Soul 10.25&quot; Auto"
      title="Android Auto Waves 6–9 Car Deck (Evening Pickups · +10m Late · #528 Sites · First-Ignition Weather)"
      subtitle="Sideload-safe MediaBrowserServiceCompat (<uses name=&quot;media&quot; />) additions on your 2023 Kia Soul screen"
      badge={tierObj.label}
      icon={<Car className="w-5 h-5" />}
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-extrabold">Wave 9 First-Ignition Weather Buffer:</span>
          {WEATHER_TIERS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() =>
                onSaveSettings({
                  [V74_AUTO_MORNING_WEATHER_KEY]: JSON.stringify({
                    ...weatherCfg,
                    weatherTier: t.key,
                  }),
                })
              }
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold ${
                weatherCfg.weatherTier === t.key
                  ? 'bg-forest-800 text-gold-300'
                  : 'bg-[var(--surface-muted)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-2xl bg-[var(--surface-muted)] p-3">
            <div className="font-extrabold">⚾ Wave 6 · Evening Kids&apos; Pickup Drawer</div>
            <p className="text-[var(--ink-secondary)] mt-0.5">
              Live Carpool Matrix inside Kia &amp; Family tab — tap Softball, Band, Baseball, BICYFL or Troop 595 to route in Google Maps.
            </p>
          </div>
          <div className="rounded-2xl bg-[var(--surface-muted)] p-3 flex flex-col justify-between gap-2">
            <div>
              <div className="font-extrabold">⏱️ Wave 7 · 1-Tap &ldquo;Running 10 Min Late&rdquo;</div>
              <p className="text-[var(--ink-secondary)] mt-0.5">
                Adds +10m to Alyssa&apos;s Co-Captain Arrival Bar &amp; speaks ETA confirmation over Kia speakers.
              </p>
            </div>
            <button
              type="button"
              onClick={triggerRunning10Late}
              className="self-start px-3 py-1.5 rounded-xl bg-amber-500 text-forest-950 font-extrabold"
            >
              Stamp &ldquo;Running 10 Min Late&rdquo; Now
            </button>
          </div>
          <div className="rounded-2xl bg-[var(--surface-muted)] p-3">
            <div className="font-extrabold">🏕️ Wave 8 · Hawk Mountain #528 &amp; HMSR Quick-Nav</div>
            <p className="text-[var(--ink-secondary)] mt-0.5">
              1-tap Maps routing to HMSR Camp, Hawk Mountain Council Service Center, Kittatinny Lodge #5 &amp; Troop 595.
            </p>
          </div>
          <div className="rounded-2xl bg-[var(--surface-muted)] p-3">
            <div className="font-extrabold">🌅 Wave 9 · First-Ignition Leave-By Countdown</div>
            <p className="text-[var(--ink-secondary)] mt-0.5">
              {todayShift && clinic
                ? `Today: ${clinic.name} (${todayShift.start_time}) w/ ${tierObj.label} spoken automatically on first morning ignition.`
                : `Off-clinic day today · First-ignition voice countdown arms automatically on scheduled shift mornings.`}
            </p>
          </div>
        </div>
      </div>
    </CollapsibleV74Card>
  )
}
