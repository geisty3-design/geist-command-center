import { useEffect, useMemo, useState } from 'react'
import {
  BarChart3,
  Camera,
  Car,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Droplets,
  Flame,
  Gamepad2,
  Pizza,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Trash2,
  Trophy,
  Utensils,
} from 'lucide-react'
import type { Clinic, Shift } from '../types'
import { todayIso } from '../utils/date'

// ============================================================================
// GEIST COMMAND CENTER — SEASON 2 · WAVES 11–14 (v8.1.0 → v8.4.0 · Build 80400)
//   - Wave 11 (v8.1.0): Family Recipe Box & 50+ Mi Crockpot Matcher, Far-Clinic
//     Thermos/Ice-Pack Reminder, Patrol Dutch-Oven 4–24 Scout Recipe Scaler,
//     Monthly Fuel vs. Mileage Reimbursement Net Profit Bar Chart, PS5 30-Minute
//     Weeknight Session Game Picker, Android Auto Dinner & Missing-Groceries Readout.
//   - Wave 12 (v8.2.0): 1-Tap Recipe-to-Grocery Berks Store-Aisle Sorter (Giant /
//     Redner's / Weis / Walmart), Zero-PHI Patch-Testing & Allergy Room Prep,
//     Campout Grubmaster Budget & $4–$5/Meal Splitter, Dual-Kia Trunk Grocery /
//     Cooler Loadout, MLB The Show 26 Batting/Rotation/Bullpen Stamina Planner,
//     Android Auto Nearest Berks Grocery Stop Detour-Minutes Estimator.
//   - Wave 13 (v8.3.0): Aubree & Chase School-Lunch / Band / Doubleheader Cooler
//     Grid, 10-Hour Clinic Shift Hydration & Standing Recovery Tracker, Trail
//     Food Calorie/Oz & Bear-Bag Hang Checklist, Sunday Kids' Backseat Cleanout
//     & Sports-Bag Reset, CFB 27 Custom Conference Realignment & Protected
//     Rivalry Sandbox, Android Auto Saturday Cooler & Concession Readout.
//   - Wave 14 (v8.4.0): Birdsboro / Exeter / Pottstown Family Takeout Order Saver
//     & Pizza-Night Poll, Clinic Potluck & Provider Appreciation Tracker, Blue &
//     Gold / Court of Honor Potluck Dish Sign-Up, Fast Curbside Pickup Timer &
//     Hot-Food Trunk Anchor, Spider-Man 2 Suit Tech / Gadget / Photo-Mode Prompts,
//     Android Auto 1-Tap Takeout Order Summary Audio Readback at Pickup Window.
// ============================================================================

export const V84_FAMILY_RECIPE_BOX_KEY = 'v84FamilyRecipeBoxJson'
export const V84_AISLE_GROCERY_SORTER_KEY = 'v84AisleGrocerySorterJson'
export const V84_KIDS_COOLER_GRID_KEY = 'v84KidsCoolerPackingGridJson'
export const V84_FAMILY_TAKEOUT_ORDERS_KEY = 'v84FamilyTakeoutOrdersJson'

export const V84_FAR_CLINIC_MEAL_PREP_KEY = 'v84FarClinicMealPrepJson'
export const V84_PATCH_TESTING_PREP_KEY = 'v84PatchTestingPrepJson'
export const V84_SHIFT_HYDRATION_RECOVERY_KEY = 'v84ShiftHydrationRecoveryJson'
export const V84_CLINIC_POTLUCK_TRACKER_KEY = 'v84ClinicPotluckTrackerJson'

export const V84_PATROL_DUTCH_OVEN_KEY = 'v84PatrolDutchOvenScalerJson'
export const V84_GRUBMASTER_SPLITTER_KEY = 'v84GrubmasterCostSplitterJson'
export const V84_TRAIL_FOOD_BEAR_BAG_KEY = 'v84TrailFoodBearBagJson'
export const V84_COH_POTLUCK_SIGNUP_KEY = 'v84CohPotluckSignupJson'

export const V84_FUEL_VS_REIMB_CHART_KEY = 'v84FuelVsReimbProfitJson'
export const V84_DUAL_KIA_TRUNK_GROCERY_KEY = 'v84DualKiaTrunkGroceryJson'
export const V84_SUNDAY_BACKSEAT_RESET_KEY = 'v84SundayBackseatResetJson'
export const V84_CURBSIDE_PICKUP_TIMER_KEY = 'v84CurbsidePickupTimerJson'

export const V84_PS5_30MIN_PICKER_KEY = 'v84Ps5ThirtyMinPickerJson'
export const V84_MLB26_LINEUP_BULLPEN_KEY = 'v84Mlb26LineupBullpenJson'
export const V84_CFB27_REALIGNMENT_KEY = 'v84Cfb27RealignmentJson'
export const V84_SPIDERMAN2_SUIT_GADGET_KEY = 'v84SpiderMan2SuitGadgetJson'

const HOME_RULE_ZERO_IDS = new Set([
  'pottstown',
  'douglassville',
  'exeter',
  'wyomissing',
  'west-lawn',
])

function safeParseV84<T>(raw: string | undefined, fallback: T): T {
  if (!raw || !raw.trim()) return fallback
  try {
    const parsed = JSON.parse(raw)
    return (parsed ?? fallback) as T
  } catch {
    return fallback
  }
}

function CollapsibleV84Card({
  waveBadge,
  title,
  subtitle,
  rightBadge,
  icon,
  defaultOpen = false,
  children,
}: {
  waveBadge: string
  title: string
  subtitle: string
  rightBadge?: string
  icon: React.ReactNode
  defaultOpen?: boolean
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className="surface-card rounded-3xl p-5 sm:p-6 space-y-4 border border-[var(--border-subtle)]">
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
              <span className="px-2 py-0.5 rounded-full bg-gold-500/20 text-forest-900 dark:text-gold-300 text-[10px] font-extrabold uppercase tracking-wider">
                {waveBadge}
              </span>
              <h3 className="text-base sm:text-lg font-extrabold text-[var(--ink-primary)]">
                {title}
              </h3>
              {rightBadge && (
                <span className="px-2.5 py-0.5 rounded-full bg-forest-800 text-gold-300 text-[11px] font-extrabold">
                  {rightBadge}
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
// WAVE 11.1 · FAMILY RECIPE BOX & 50+ MI CROCKPOT NIGHT MATCHER (2-Way Synced)
// ============================================================================

export interface FamilyRecipeItemWeb {
  id: string
  title: string
  tag: 'Long-Commute Crockpot' | '20-Min Weeknight' | 'Weekend / Grill'
  prepMinutes: number
  ingredientsCsv: string
  tonightSelected: boolean
}

const DEFAULT_RECIPES_V84: FamilyRecipeItemWeb[] = [
  {
    id: 'rec-crockpot-pot-roast',
    title: 'Slow-Cooker PA Dutch Pot Roast & Baby Potatoes',
    tag: 'Long-Commute Crockpot',
    prepMinutes: 12,
    ingredientsCsv: 'Chuck roast, Baby potatoes, Carrots, Beef broth, Onion soup mix',
    tonightSelected: true,
  },
  {
    id: 'rec-crockpot-salsa-chicken',
    title: 'Crockpot Shredded Taco Chicken Bowls',
    tag: 'Long-Commute Crockpot',
    prepMinutes: 10,
    ingredientsCsv: 'Chicken breasts, Salsa jar, Black beans, Shredded cheddar, Tortillas',
    tonightSelected: false,
  },
  {
    id: 'rec-20min-sheet-fajitas',
    title: '20-Minute Sheet-Pan Steak & Pepper Fajitas',
    tag: '20-Min Weeknight',
    prepMinutes: 20,
    ingredientsCsv: 'Flank steak, Bell peppers, Fajita tortillas, Sour cream, Lime',
    tonightSelected: false,
  },
  {
    id: 'rec-20min-garlic-parm-pasta',
    title: 'Skillet Garlic-Parmesan Chicken & Broccoli Pasta',
    tag: '20-Min Weeknight',
    prepMinutes: 18,
    ingredientsCsv: 'Rotini pasta, Chicken tenders, Fresh broccoli, Parmesan, Garlic',
    tonightSelected: false,
  },
]

export type GroceryAisleCategoryWeb = 'Produce' | 'Dairy' | 'Meat' | 'Frozen' | 'Dry Goods'

export interface AisleGroceryItemWeb {
  id: string
  name: string
  aisle: GroceryAisleCategoryWeb
  storeChain: 'Giant' | "Redner's" | 'Weis' | 'Walmart'
  checked: boolean
}

export function classifyIngredientToAisleWeb(rawName: string): GroceryAisleCategoryWeb {
  const low = rawName.toLowerCase()
  if (
    ['roast', 'chicken', 'steak', 'beef', 'bacon', 'sausage', 'turkey', 'pork', 'ground'].some(
      (k) => low.includes(k)
    )
  ) {
    return 'Meat'
  }
  if (
    ['potato', 'carrot', 'pepper', 'broccoli', 'lime', 'onion', 'garlic', 'lettuce', 'apple'].some(
      (k) => low.includes(k)
    )
  ) {
    return 'Produce'
  }
  if (['cheddar', 'cheese', 'sour cream', 'milk', 'butter', 'parmesan', 'yogurt', 'egg'].some((k) => low.includes(k))) {
    return 'Dairy'
  }
  if (['frozen', 'ice cream', 'fries', 'waffle', 'pizza'].some((k) => low.includes(k))) {
    return 'Frozen'
  }
  return 'Dry Goods'
}

export function FamilyRecipeBoxAndCrockpotWebCard({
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
  const parsed = useMemo(
    () => safeParseV84<{ recipes?: FamilyRecipeItemWeb[] }>(settings[V84_FAMILY_RECIPE_BOX_KEY], {}),
    [settings[V84_FAMILY_RECIPE_BOX_KEY]]
  )
  const recipes =
    Array.isArray(parsed.recipes) && parsed.recipes.length > 0 ? parsed.recipes : DEFAULT_RECIPES_V84

  const [newTitle, setNewTitle] = useState('')
  const [newTag, setNewTag] = useState<FamilyRecipeItemWeb['tag']>('Long-Commute Crockpot')
  const [newIng, setNewIng] = useState('')
  const [pushedNotice, setPushedNotice] = useState('')

  const today = todayIso()
  const clinicMap = useMemo(() => new Map(clinics.map((c) => [c.id, c])), [clinics])
  const todayShift = shifts.find((s) => s.date === today)
  const todayClinic = todayShift ? clinicMap.get(todayShift.clinic_id) : undefined
  const oneWayMi = todayClinic?.one_way_miles ?? 0
  const isLongCommuteDay = oneWayMi >= 50 || (todayShift?.round_trip_miles ?? 0) >= 100

  const saveRecipes = (next: FamilyRecipeItemWeb[]) =>
    onSaveSettings({ [V84_FAMILY_RECIPE_BOX_KEY]: JSON.stringify({ recipes: next }) })

  const pushRecipeToAisleSorter = async (rec: FamilyRecipeItemWeb) => {
    const curSorter = safeParseV84<{
      activeStore?: AisleGroceryItemWeb['storeChain']
      items?: AisleGroceryItemWeb[]
    }>(settings[V84_AISLE_GROCERY_SORTER_KEY], {})
    const activeStore = curSorter.activeStore || "Redner's"
    const existing = Array.isArray(curSorter.items) ? curSorter.items : []
    const existingNames = new Set(existing.map((i) => i.name.toLowerCase()))
    const added: AisleGroceryItemWeb[] = rec.ingredientsCsv
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && !existingNames.has(s.toLowerCase()))
      .map((ing, idx) => ({
        id: `aisle-${Date.now()}-${idx}`,
        name: ing,
        aisle: classifyIngredientToAisleWeb(ing),
        storeChain: activeStore,
        checked: false,
      }))
    await onSaveSettings({
      [V84_AISLE_GROCERY_SORTER_KEY]: JSON.stringify({
        activeStore,
        items: [...added, ...existing],
      }),
    })
    setPushedNotice(`Sorted ${added.length} ingredient(s) from "${rec.title}" into ${activeStore} aisles!`)
  }

  const tonight = recipes.find((r) => r.tonightSelected) || recipes[0]

  return (
    <CollapsibleV84Card
      waveBadge="Wave 11"
      title="Geist Family Recipe Box & 50+ Mi Crockpot Matcher"
      subtitle="Auto-matches Long-Commute Crockpot vs. 20-Min Weeknight meals to today's clinic distance + 1-tap send to Aisle Sorter"
      rightBadge={tonight ? `Tonight: ${tonight.title.slice(0, 22)}…` : `${recipes.length} Recipes`}
      icon={<Utensils className="w-5 h-5" />}
      defaultOpen
    >
      <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 text-xs flex flex-wrap items-center justify-between gap-2">
        <div>
          <strong>Today&apos;s Commute Match:</strong>{' '}
          {isLongCommuteDay
            ? `🍲 Far Clinic (${todayClinic?.name || '50+ mi'} · ${oneWayMi} mi one-way) — Long-Commute Crockpot night recommended!`
            : todayClinic
              ? `🍳 Local/Mid Clinic (${todayClinic.name} · ${oneWayMi} mi one-way) — 20-Min Weeknight skillet/sheet-pan works great.`
              : '🏡 Off-Clinic Day — Full Recipe Box & Grill favorites open.'}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {recipes.map((r) => (
          <div
            key={r.id}
            className={`rounded-2xl p-3.5 text-xs space-y-2 border ${
              r.tonightSelected
                ? 'bg-emerald-500/10 border-emerald-500/40'
                : 'bg-[var(--surface-muted)] border-[var(--border-subtle)]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="px-2 py-0.5 rounded-full bg-forest-800 text-gold-300 text-[10px] font-extrabold">
                {r.tag} · {r.prepMinutes}m prep
              </span>
              {r.tonightSelected && (
                <span className="text-emerald-600 dark:text-emerald-300 font-extrabold text-[11px]">
                  ✓ Tonight&apos;s Dinner
                </span>
              )}
            </div>
            <div className="font-extrabold text-sm">{r.title}</div>
            <div className="text-[var(--ink-secondary)]">Ingredients: {r.ingredientsCsv}</div>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  saveRecipes(recipes.map((x) => ({ ...x, tonightSelected: x.id === r.id })))
                }
                className="px-2.5 py-1 rounded-xl bg-forest-800 text-gold-300 font-extrabold"
              >
                Set for Tonight
              </button>
              <button
                type="button"
                onClick={() => pushRecipeToAisleSorter(r)}
                className="px-2.5 py-1 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] font-bold"
              >
                → Sort Ingredients by Aisle
              </button>
            </div>
          </div>
        ))}
      </div>

      {pushedNotice && (
        <div className="text-xs font-extrabold text-emerald-600 dark:text-emerald-300">
          {pushedNotice}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
        <input
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Add Family Recipe..."
          className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
        />
        <select
          value={newTag}
          onChange={(e) => setNewTag(e.target.value as FamilyRecipeItemWeb['tag'])}
          className="rounded-xl px-3 py-2 text-xs font-bold bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
        >
          <option value="Long-Commute Crockpot">Long-Commute Crockpot</option>
          <option value="20-Min Weeknight">20-Min Weeknight</option>
          <option value="Weekend / Grill">Weekend / Grill</option>
        </select>
        <input
          value={newIng}
          onChange={(e) => setNewIng(e.target.value)}
          placeholder="Ingredients (comma-separated)"
          className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
        />
        <button
          type="button"
          onClick={() => {
            if (!newTitle.trim()) return
            const added: FamilyRecipeItemWeb = {
              id: `rec-${Date.now()}`,
              title: newTitle.trim(),
              tag: newTag,
              prepMinutes: newTag === 'Long-Commute Crockpot' ? 12 : 20,
              ingredientsCsv: newIng.trim() || 'Pantry staples',
              tonightSelected: false,
            }
            saveRecipes([added, ...recipes])
            setNewTitle('')
            setNewIng('')
          }}
          className="rounded-xl px-3 py-2 bg-forest-800 text-gold-300 text-xs font-extrabold inline-flex items-center justify-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" /> Save Recipe
        </button>
      </div>
    </CollapsibleV84Card>
  )
}

// ============================================================================
// WAVE 12.1 · BERKS STORE-AISLE GROCERY SORTER (Giant / Redner's / Weis / Walmart)
// ============================================================================

const DEFAULT_AISLE_ITEMS_V84: AisleGroceryItemWeb[] = [
  { id: 'ag-1', name: 'Baby potatoes & carrots', aisle: 'Produce', storeChain: "Redner's", checked: false },
  { id: 'ag-2', name: 'Chuck roast (3 lb)', aisle: 'Meat', storeChain: "Redner's", checked: false },
  { id: 'ag-3', name: 'Shredded sharp cheddar & milk', aisle: 'Dairy', storeChain: "Redner's", checked: false },
  { id: 'ag-4', name: 'Beef broth & onion soup mix', aisle: 'Dry Goods', storeChain: "Redner's", checked: false },
]

export function BerksAisleGrocerySorterWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const parsed = useMemo(
    () =>
      safeParseV84<{
        activeStore?: AisleGroceryItemWeb['storeChain']
        items?: AisleGroceryItemWeb[]
      }>(settings[V84_AISLE_GROCERY_SORTER_KEY], {}),
    [settings[V84_AISLE_GROCERY_SORTER_KEY]]
  )
  const activeStore = parsed.activeStore || "Redner's"
  const items =
    Array.isArray(parsed.items) && parsed.items.length > 0 ? parsed.items : DEFAULT_AISLE_ITEMS_V84

  const [newItemName, setNewItemName] = useState('')
  const [newAisle, setNewAisle] = useState<GroceryAisleCategoryWeb>('Produce')

  const saveSorter = (
    store: AisleGroceryItemWeb['storeChain'],
    nextItems: AisleGroceryItemWeb[]
  ) =>
    onSaveSettings({
      [V84_AISLE_GROCERY_SORTER_KEY]: JSON.stringify({ activeStore: store, items: nextItems }),
    })

  const aisles: GroceryAisleCategoryWeb[] = ['Produce', 'Meat', 'Dairy', 'Frozen', 'Dry Goods']
  const openCount = items.filter((i) => !i.checked).length

  return (
    <CollapsibleV84Card
      waveBadge="Wave 12"
      title="Berks Store-Aisle Grocery Sorter & Club List"
      subtitle="Auto-sorted Produce, Meat, Dairy, Frozen & Dry Goods for Redner's, Giant, Weis & Walmart runs (2-way synced)"
      rightBadge={`${activeStore} · ${openCount} Needed`}
      icon={<ShoppingCart className="w-5 h-5" />}
    >
      <div className="flex flex-wrap items-center gap-2">
        {(['Giant', "Redner's", 'Weis', 'Walmart'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => saveSorter(st, items)}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold ${
              activeStore === st ? 'bg-forest-800 text-gold-300' : 'bg-[var(--surface-muted)]'
            }`}
          >
            🛒 {st}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 text-xs">
        {aisles.map((aisle) => {
          const bucket = items.filter((i) => i.aisle === aisle)
          return (
            <div key={aisle} className="rounded-2xl bg-[var(--surface-muted)] p-3 space-y-1.5">
              <div className="font-extrabold text-forest-800 dark:text-gold-300">{aisle}</div>
              {bucket.length === 0 ? (
                <div className="text-[11px] text-[var(--ink-secondary)]">Clear</div>
              ) : (
                bucket.map((it) => (
                  <label key={it.id} className="flex items-center gap-1.5 cursor-pointer text-[11px]">
                    <input
                      type="checkbox"
                      checked={it.checked}
                      onChange={() =>
                        saveSorter(
                          activeStore,
                          items.map((x) => (x.id === it.id ? { ...x, checked: !x.checked } : x))
                        )
                      }
                    />
                    <span className={it.checked ? 'line-through opacity-60' : 'font-semibold'}>
                      {it.name}
                    </span>
                  </label>
                ))
              )}
            </div>
          )
        })}
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          value={newItemName}
          onChange={(e) => {
            setNewItemName(e.target.value)
            setNewAisle(classifyIngredientToAisleWeb(e.target.value))
          }}
          placeholder="Add item (auto-detects aisle)..."
          className="flex-1 rounded-xl px-3 py-2 text-xs bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
        />
        <select
          value={newAisle}
          onChange={(e) => setNewAisle(e.target.value as GroceryAisleCategoryWeb)}
          className="rounded-xl px-3 py-2 text-xs font-bold bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
        >
          {aisles.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => {
            if (!newItemName.trim()) return
            const added: AisleGroceryItemWeb = {
              id: `ag-${Date.now()}`,
              name: newItemName.trim(),
              aisle: newAisle,
              storeChain: activeStore,
              checked: false,
            }
            saveSorter(activeStore, [added, ...items])
            setNewItemName('')
          }}
          className="px-3.5 py-2 rounded-xl bg-forest-800 text-gold-300 text-xs font-extrabold"
        >
          + Add
        </button>
        <button
          type="button"
          onClick={() =>
            saveSorter(
              activeStore,
              items.filter((i) => !i.checked)
            )
          }
          className="px-3 py-2 rounded-xl bg-[var(--surface-muted)] text-xs font-bold inline-flex items-center gap-1"
        >
          <Trash2 className="w-3.5 h-3.5" /> Clear Checked
        </button>
      </div>
    </CollapsibleV84Card>
  )
}

// ============================================================================
// WAVE 13.1 · AUBREE & CHASE SCHOOL-LUNCH, BAND & DOUBLEHEADER COOLER GRID
// ============================================================================

export interface KidsCoolerSlotWeb {
  id: string
  dayOrEvent: string
  aubreePack: string
  chasePack: string
  packedReady: boolean
}

const DEFAULT_COOLER_GRID_V84: KidsCoolerSlotWeb[] = [
  {
    id: 'cg-mon-fri',
    dayOrEvent: 'School Lunch (Weekday)',
    aubreePack: 'Turkey wrap, strawberries, pretzel thins & 24oz water',
    chasePack: 'Ham & cheddar sub, apple slices, string cheese & sports bottle',
    packedReady: false,
  },
  {
    id: 'cg-band-softball',
    dayOrEvent: 'Aubree Band Comp / Softball DH',
    aubreePack: 'Electrolyte packets, PB&J halves, grapes, cooling towel & ice blocks',
    chasePack: 'Sideline snacks & extra water jug',
    packedReady: false,
  },
  {
    id: 'cg-baseball-bicyfl',
    dayOrEvent: 'Chase Baseball DH / BICYFL Gridiron',
    aubreePack: 'Bleacher snacks & hoodie',
    chasePack: '2 Gatorade Zero, orange wedges, turkey sliders & recovery protein bar',
    packedReady: false,
  },
]

export function KidsLunchAndCoolerPackingGridWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const parsed = useMemo(
    () => safeParseV84<{ slots?: KidsCoolerSlotWeb[] }>(settings[V84_KIDS_COOLER_GRID_KEY], {}),
    [settings[V84_KIDS_COOLER_GRID_KEY]]
  )
  const slots =
    Array.isArray(parsed.slots) && parsed.slots.length > 0 ? parsed.slots : DEFAULT_COOLER_GRID_V84

  const saveSlots = (next: KidsCoolerSlotWeb[]) =>
    onSaveSettings({ [V84_KIDS_COOLER_GRID_KEY]: JSON.stringify({ slots: next }) })

  return (
    <CollapsibleV84Card
      waveBadge="Wave 13"
      title="Aubree & Chase School-Lunch, Band & Doubleheader Cooler Grid"
      subtitle="2-way synced lunchbox & tournament cooler packing grid — also read aloud in the 2023 Kia Soul on Saturday mornings"
      rightBadge={`${slots.filter((s) => s.packedReady).length}/${slots.length} Packed`}
      icon={<Utensils className="w-5 h-5" />}
    >
      <div className="space-y-2.5 text-xs">
        {slots.map((slot) => (
          <div
            key={slot.id}
            className="rounded-2xl bg-[var(--surface-muted)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
          >
            <div className="space-y-1">
              <div className="font-extrabold text-sm">{slot.dayOrEvent}</div>
              <div>
                <strong>🎺🥎 Aubree:</strong> {slot.aubreePack}
              </div>
              <div>
                <strong>⚾🏈 Chase:</strong> {slot.chasePack}
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                saveSlots(
                  slots.map((s) => (s.id === slot.id ? { ...s, packedReady: !s.packedReady } : s))
                )
              }
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 ${
                slot.packedReady ? 'bg-emerald-600 text-white' : 'bg-forest-800 text-gold-300'
              }`}
            >
              {slot.packedReady ? '✓ Cooler Packed' : 'Mark Packed'}
            </button>
          </div>
        ))}
      </div>
    </CollapsibleV84Card>
  )
}

// ============================================================================
// WAVE 14.1 · BIRDSBORO / EXETER / POTTSTOWN TAKEOUT ORDER SAVER & PIZZA POLL
// ============================================================================

export interface TakeoutMemberOrderWeb {
  id: string
  spotName: string
  memberName: string
  exactOrder: string
  allergyOrNote: string
}

const DEFAULT_TAKEOUT_ORDERS_V84: TakeoutMemberOrderWeb[] = [
  {
    id: 'to-chad',
    spotName: 'Birdsboro / Exeter Pizza & Subs',
    memberName: 'Chad',
    exactOrder: 'Large half-pepperoni & sausage, Italian toasted hoagie (hot peppers on side)',
    allergyOrNote: 'Light mayo, extra oregano',
  },
  {
    id: 'to-alyssa',
    spotName: 'Birdsboro / Exeter Pizza & Subs',
    memberName: 'Alyssa',
    exactOrder: 'White garlic spinach & tomato slice + turkey provolone sub',
    allergyOrNote: 'No raw onions',
  },
  {
    id: 'to-aubree',
    spotName: 'Birdsboro / Exeter Pizza & Subs',
    memberName: 'Aubree',
    exactOrder: 'Cheese pizza slices + garlic knots & marinara',
    allergyOrNote: 'Extra garlic knots after band/softball',
  },
  {
    id: 'to-chase',
    spotName: 'Birdsboro / Exeter Pizza & Subs',
    memberName: 'Chase',
    exactOrder: 'Pepperoni pizza + crispy chicken tenders & fries',
    allergyOrNote: 'BBQ + honey mustard cups',
  },
  {
    id: 'to-donna',
    spotName: 'Birdsboro / Exeter Pizza & Subs',
    memberName: 'Mom Donna',
    exactOrder: 'Small plain pizza (well-done crust) or chicken noodle soup',
    allergyOrNote: 'Low salt when possible',
  },
]

export function FamilyTakeoutOrdersAndPizzaPollWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const parsed = useMemo(
    () =>
      safeParseV84<{
        pizzaPollWinner?: string
        orders?: TakeoutMemberOrderWeb[]
      }>(settings[V84_FAMILY_TAKEOUT_ORDERS_KEY], {}),
    [settings[V84_FAMILY_TAKEOUT_ORDERS_KEY]]
  )
  const orders =
    Array.isArray(parsed.orders) && parsed.orders.length > 0
      ? parsed.orders
      : DEFAULT_TAKEOUT_ORDERS_V84
  const pollWinner = parsed.pizzaPollWinner || 'Birdsboro Local Pizza & Hoagies'

  const [memberDraft, setMemberDraft] = useState('Chad')
  const [orderDraft, setOrderDraft] = useState('')

  const saveTakeout = (winner: string, nextOrders: TakeoutMemberOrderWeb[]) =>
    onSaveSettings({
      [V84_FAMILY_TAKEOUT_ORDERS_KEY]: JSON.stringify({
        pizzaPollWinner: winner,
        orders: nextOrders,
      }),
    })

  return (
    <CollapsibleV84Card
      waveBadge="Wave 14"
      title="Birdsboro / Exeter / Pottstown Family Takeout Saver & Pizza-Night Poll"
      subtitle="Everyone's exact subs, pizza toppings & notes saved forever + 1-tap Kia Soul pickup-window audio readback"
      rightBadge={pollWinner}
      icon={<Pizza className="w-5 h-5" />}
    >
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-extrabold">Friday Pizza-Night Poll Pick:</span>
        {[
          'Birdsboro Local Pizza & Hoagies',
          'Exeter / 422 Wood-Fired Pizza',
          'Pottstown Cheesesteaks & Wings',
        ].map((spot) => (
          <button
            key={spot}
            type="button"
            onClick={() => saveTakeout(spot, orders)}
            className={`px-3 py-1.5 rounded-xl font-extrabold ${
              pollWinner === spot ? 'bg-forest-800 text-gold-300' : 'bg-[var(--surface-muted)]'
            }`}
          >
            🍕 {spot}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
        {orders.map((o) => (
          <div key={o.id} className="rounded-2xl bg-[var(--surface-muted)] p-3 space-y-1">
            <div className="font-extrabold text-forest-800 dark:text-gold-300">
              {o.memberName}
            </div>
            <div className="font-semibold">{o.exactOrder}</div>
            <div className="text-[11px] text-[var(--ink-secondary)]">Note: {o.allergyOrNote}</div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <select
          value={memberDraft}
          onChange={(e) => setMemberDraft(e.target.value)}
          className="rounded-xl px-3 py-2 text-xs font-bold bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
        >
          {['Chad', 'Alyssa', 'Aubree', 'Chase', 'Mom Donna'].map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        <input
          value={orderDraft}
          onChange={(e) => setOrderDraft(e.target.value)}
          placeholder="Update exact sub / pizza order..."
          className="flex-1 rounded-xl px-3 py-2 text-xs bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
        />
        <button
          type="button"
          onClick={() => {
            if (!orderDraft.trim()) return
            const next = orders.map((o) =>
              o.memberName === memberDraft ? { ...o, exactOrder: orderDraft.trim() } : o
            )
            saveTakeout(pollWinner, next)
            setOrderDraft('')
          }}
          className="px-3.5 py-2 rounded-xl bg-forest-800 text-gold-300 text-xs font-extrabold"
        >
          Update Order
        </button>
      </div>
    </CollapsibleV84Card>
  )
}

// ============================================================================
// WAVE 11.2 · WORK: FAR-CLINIC THERMOS, ICE-PACK & MEAL-PREP REMINDER
// ============================================================================

export function FarClinicThermosMealPrepWebCard({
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
  const tomorrowIso = useMemo(() => {
    const d = new Date()
    d.setDate(d.getDate() + 1)
    return d.toISOString().slice(0, 10)
  }, [])
  const clinicMap = useMemo(() => new Map(clinics.map((c) => [c.id, c])), [clinics])
  const nextShift =
    shifts.find((s) => s.date === tomorrowIso) ||
    shifts.filter((s) => s.date >= todayIso()).sort((a, b) => a.date.localeCompare(b.date))[0]
  const clinic = nextShift ? clinicMap.get(nextShift.clinic_id) : undefined
  const oneWay = clinic?.one_way_miles ?? 0

  const checks = useMemo<Record<string, boolean>>(
    () => safeParseV84(settings[V84_FAR_CLINIC_MEAL_PREP_KEY], {}),
    [settings[V84_FAR_CLINIC_MEAL_PREP_KEY]]
  )

  const items =
    oneWay >= 50
      ? [
          'Freeze 2 slim ice-packs tonight (50+ mi travel cooler)',
          'Pre-stage 32oz insulated coffee/water thermos for early Leave-By',
          'Pack high-protein clinic lunch + drive-home car snack (skip Turnpike fast food)',
          'Stage scrubs, badge & charger by door before bedtime',
        ]
      : [
          'Freeze 1 lunchbox ice-pack tonight',
          'Fill 24oz water bottle & morning travel mug',
          'Pack clinic lunch & afternoon snack',
        ]

  return (
    <CollapsibleV84Card
      waveBadge="Wave 11"
      title="Far-Clinic Thermos, Ice-Pack & Meal-Prep Reminder"
      subtitle="Auto-scales your night-before cooler & thermos checklist to tomorrow's Dermatology Partners office distance"
      rightBadge={clinic ? `${clinic.name} (${oneWay} mi)` : 'Standby'}
      icon={<Utensils className="w-5 h-5" />}
    >
      <div className="space-y-2 text-xs">
        {items.map((lbl, idx) => {
          const k = `prep-${idx}`
          const done = Boolean(checks[k])
          return (
            <label
              key={k}
              className="flex items-center gap-2.5 rounded-xl bg-[var(--surface-muted)] p-3 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={done}
                onChange={() =>
                  onSaveSettings({
                    [V84_FAR_CLINIC_MEAL_PREP_KEY]: JSON.stringify({ ...checks, [k]: !done }),
                  })
                }
              />
              <span className={done ? 'line-through opacity-60' : 'font-bold'}>{lbl}</span>
            </label>
          )
        })}
      </div>
    </CollapsibleV84Card>
  )
}

// ============================================================================
// WAVE 12.2 · WORK (ZERO-PHI): PATCH-TESTING & ALLERGY VISIT ROOM PREP
// ============================================================================

const PATCH_TEST_STEPS = [
  'Verify T.R.U.E. Test / North American 80-Panel allergen chambers at room temp (Zero-PHI)',
  'Stage surgical skin marker, aluminum chamber tape & hypoallergenic Scanpor/paper tape',
  'Confirm upper-back prep supplies (plain water/gauze wipe — avoid topical steroid/alcohol residue)',
  'Stage 48-hour patch-removal & 96-hour final reading dry-back education handout',
  'Stage reading grid template & camera macro ring light for erythema/vesicle scoring',
]

export function PatchTestingRoomPrepWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const checks = useMemo<Record<string, boolean>>(
    () => safeParseV84(settings[V84_PATCH_TESTING_PREP_KEY], {}),
    [settings[V84_PATCH_TESTING_PREP_KEY]]
  )
  const doneCount = PATCH_TEST_STEPS.filter((_, i) => checks[`pt-${i}`]).length

  return (
    <CollapsibleV84Card
      waveBadge="Wave 12 · Zero-PHI"
      title="Patch-Testing & Contact Allergy Room Prep Checklist"
      subtitle="100% Zero-PHI chamber, hypoallergenic tape, skin-marker & 48h/96h dry-back handout checklist"
      rightBadge={`${doneCount}/${PATCH_TEST_STEPS.length} Ready`}
      icon={<ShieldCheck className="w-5 h-5" />}
    >
      <div className="space-y-2 text-xs">
        {PATCH_TEST_STEPS.map((step, i) => {
          const k = `pt-${i}`
          const done = Boolean(checks[k])
          return (
            <label
              key={k}
              className="flex items-center gap-2.5 rounded-xl bg-[var(--surface-muted)] p-3 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={done}
                onChange={() =>
                  onSaveSettings({
                    [V84_PATCH_TESTING_PREP_KEY]: JSON.stringify({ ...checks, [k]: !done }),
                  })
                }
              />
              <span className={done ? 'line-through opacity-60' : 'font-semibold'}>{step}</span>
            </label>
          )
        })}
        <button
          type="button"
          onClick={() => onSaveSettings({ [V84_PATCH_TESTING_PREP_KEY]: '{}' })}
          className="px-3 py-1.5 rounded-xl bg-[var(--surface-muted)] font-bold"
        >
          Reset Room Turn
        </button>
      </div>
    </CollapsibleV84Card>
  )
}

// ============================================================================
// WAVE 13.2 · WORK: 10-HOUR SHIFT HYDRATION & STANDING RECOVERY TRACKER
// ============================================================================

export function ShiftHydrationAndStandingRecoveryWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const today = todayIso()
  const state = useMemo(() => {
    const p = safeParseV84<{
      dateIso?: string
      waterOz?: number
      targetOz?: number
      compressionSocks?: boolean
      middayStretchDone?: boolean
    }>(settings[V84_SHIFT_HYDRATION_RECOVERY_KEY], {})
    if (p.dateIso !== today) {
      return {
        dateIso: today,
        waterOz: 0,
        targetOz: p.targetOz || 80,
        compressionSocks: false,
        middayStretchDone: false,
      }
    }
    return {
      dateIso: today,
      waterOz: p.waterOz ?? 0,
      targetOz: p.targetOz ?? 80,
      compressionSocks: Boolean(p.compressionSocks),
      middayStretchDone: Boolean(p.middayStretchDone),
    }
  }, [settings[V84_SHIFT_HYDRATION_RECOVERY_KEY], today])

  const saveState = (next: typeof state) =>
    onSaveSettings({ [V84_SHIFT_HYDRATION_RECOVERY_KEY]: JSON.stringify(next) })

  return (
    <CollapsibleV84Card
      waveBadge="Wave 13"
      title="10-Hour Clinic Shift Hydration & Standing Recovery"
      subtitle="Daily water oz tracker, compression-sock check & midday surgical-room standing stretch reset"
      rightBadge={`${state.waterOz} / ${state.targetOz} oz`}
      icon={<Droplets className="w-5 h-5" />}
    >
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {[12, 16, 24].map((oz) => (
          <button
            key={oz}
            type="button"
            onClick={() => saveState({ ...state, waterOz: state.waterOz + oz })}
            className="px-3.5 py-2 rounded-xl bg-forest-800 text-gold-300 font-extrabold"
          >
            +{oz} oz Water
          </button>
        ))}
        <button
          type="button"
          onClick={() =>
            saveState({ ...state, compressionSocks: !state.compressionSocks })
          }
          className={`px-3 py-2 rounded-xl font-bold ${
            state.compressionSocks ? 'bg-emerald-600 text-white' : 'bg-[var(--surface-muted)]'
          }`}
        >
          {state.compressionSocks ? '✓ Compression Socks On' : 'Compression Socks'}
        </button>
        <button
          type="button"
          onClick={() =>
            saveState({ ...state, middayStretchDone: !state.middayStretchDone })
          }
          className={`px-3 py-2 rounded-xl font-bold ${
            state.middayStretchDone ? 'bg-emerald-600 text-white' : 'bg-[var(--surface-muted)]'
          }`}
        >
          {state.middayStretchDone ? '✓ Midday Calf/Back Stretch' : 'Midday Stretch'}
        </button>
      </div>
    </CollapsibleV84Card>
  )
}

// ============================================================================
// WAVE 14.2 · WORK: PROVIDER APPRECIATION & CLINIC POTLUCK TRACKER
// ============================================================================

interface ClinicPotluckEventWeb {
  id: string
  dateIso: string
  clinicName: string
  dishBrought: string
  gearNote: string
}

const DEFAULT_CLINIC_POTLUCKS: ClinicPotluckEventWeb[] = [
  {
    id: 'cp-1',
    dateIso: todayIso(),
    clinicName: 'Exeter (Reading)',
    dishBrought: 'Crockpot Buffalo Chicken Dip & Tortilla Scoops',
    gearNote: 'Bring mini slow-cooker liner & extension cord',
  },
]

export function ClinicPotluckAndAppreciationWebCard({
  clinics,
  settings,
  onSaveSettings,
}: {
  clinics: Clinic[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const parsed = useMemo(
    () => safeParseV84<{ events?: ClinicPotluckEventWeb[] }>(settings[V84_CLINIC_POTLUCK_TRACKER_KEY], {}),
    [settings[V84_CLINIC_POTLUCK_TRACKER_KEY]]
  )
  const events =
    Array.isArray(parsed.events) && parsed.events.length > 0 ? parsed.events : DEFAULT_CLINIC_POTLUCKS

  const [clinicName, setClinicName] = useState(clinics[0]?.name || 'Exeter (Reading)')
  const [dateIso, setDateIso] = useState(todayIso())
  const [dish, setDish] = useState('')

  return (
    <CollapsibleV84Card
      waveBadge="Wave 14"
      title="Provider Appreciation & Clinic Potluck Dish Tracker"
      subtitle="Remembers which dish, crockpot liner & serving spoon you brought to each Dermatology Partners office"
      rightBadge={`${events.length} Logged`}
      icon={<Utensils className="w-5 h-5" />}
    >
      <div className="space-y-2 text-xs">
        {events.map((ev) => (
          <div key={ev.id} className="rounded-2xl bg-[var(--surface-muted)] p-3 flex justify-between gap-2">
            <div>
              <div className="font-extrabold">
                {ev.dateIso} · {ev.clinicName}
              </div>
              <div>{ev.dishBrought}</div>
              <div className="text-[11px] text-[var(--ink-secondary)]">{ev.gearNote}</div>
            </div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
        <select
          value={clinicName}
          onChange={(e) => setClinicName(e.target.value)}
          className="rounded-xl px-3 py-2 text-xs font-bold bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
        >
          {clinics.map((c) => (
            <option key={c.id} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={dateIso}
          onChange={(e) => setDateIso(e.target.value)}
          className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
        />
        <input
          value={dish}
          onChange={(e) => setDish(e.target.value)}
          placeholder="Dish & serving utensil..."
          className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
        />
        <button
          type="button"
          onClick={() => {
            if (!dish.trim()) return
            const next: ClinicPotluckEventWeb[] = [
              {
                id: `cp-${Date.now()}`,
                dateIso,
                clinicName,
                dishBrought: dish.trim(),
                gearNote: 'Label lid & serving spoon',
              },
              ...events,
            ]
            onSaveSettings({ [V84_CLINIC_POTLUCK_TRACKER_KEY]: JSON.stringify({ events: next }) })
            setDish('')
          }}
          className="rounded-xl px-3 py-2 bg-forest-800 text-gold-300 text-xs font-extrabold"
        >
          + Log Potluck
        </button>
      </div>
    </CollapsibleV84Card>
  )
}

// ============================================================================
// WAVE 11.3 · SCOUTING: PATROL DUTCH-OVEN & CAMPFIRE RECIPE SCALER (4–24 SCOUTS)
// ============================================================================

interface DutchOvenRecipeSpec {
  id: string
  name: string
  baseServings: number
  bakeTempF: number
  ingredients: Array<{ item: string; qtyPerBase: number; unit: string }>
}

const DUTCH_OVEN_RECIPES: DutchOvenRecipeSpec[] = [
  {
    id: 'do-mountain-man',
    name: 'Dutch-Oven Mountain Man Breakfast',
    baseServings: 8,
    bakeTempF: 350,
    ingredients: [
      { item: 'Breakfast sausage', qtyPerBase: 1, unit: 'lb' },
      { item: 'Frozen shredded hash browns', qtyPerBase: 30, unit: 'oz' },
      { item: 'Large eggs', qtyPerBase: 12, unit: 'eggs' },
      { item: 'Shredded cheddar cheese', qtyPerBase: 2, unit: 'cups' },
    ],
  },
  {
    id: 'do-campfire-chili',
    name: 'Hawk Mountain Campfire Beef & Bean Chili',
    baseServings: 8,
    bakeTempF: 325,
    ingredients: [
      { item: 'Lean ground beef', qtyPerBase: 2, unit: 'lbs' },
      { item: 'Kidney & black beans', qtyPerBase: 3, unit: 'cans (15oz)' },
      { item: 'Crushed tomatoes', qtyPerBase: 28, unit: 'oz' },
      { item: 'Chili seasoning packets', qtyPerBase: 2, unit: 'pkts' },
    ],
  },
  {
    id: 'do-peach-cobbler',
    name: 'Scoutmaster Dutch-Oven Dump Peach Cobbler',
    baseServings: 8,
    bakeTempF: 375,
    ingredients: [
      { item: 'Sliced peaches in juice', qtyPerBase: 2, unit: 'cans (29oz)' },
      { item: 'Yellow cake mix', qtyPerBase: 1, unit: 'box' },
      { item: 'Unsalted butter', qtyPerBase: 1, unit: 'stick' },
      { item: 'Cinnamon sugar', qtyPerBase: 2, unit: 'tbsp' },
    ],
  },
]

export function PatrolDutchOvenRecipeScalerWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const saved = useMemo(
    () =>
      safeParseV84<{ scoutCount?: number; recipeId?: string }>(
        settings[V84_PATROL_DUTCH_OVEN_KEY],
        {}
      ),
    [settings[V84_PATROL_DUTCH_OVEN_KEY]]
  )
  const scoutCount = Math.min(24, Math.max(4, saved.scoutCount ?? 12))
  const recipe =
    DUTCH_OVEN_RECIPES.find((r) => r.id === saved.recipeId) || DUTCH_OVEN_RECIPES[0]
  const factor = scoutCount / recipe.baseServings
  const ovensNeeded = Math.max(1, Math.ceil(scoutCount / 10))
  // Standard 12" Dutch oven rule of thumb: 25 coals = 350°F (17 top / 8 bottom)
  const topCoals = Math.round(17 + (recipe.bakeTempF - 350) / 15)
  const bottomCoals = Math.round(8 + (recipe.bakeTempF - 350) / 25)

  return (
    <CollapsibleV84Card
      waveBadge="Wave 11"
      title="Patrol Dutch-Oven & Campfire Recipe Scaler (4–24 Scouts)"
      subtitle="Scales ingredients from 4 to 24 Scouts + calculates 12&quot; Dutch-oven top & bottom charcoal briquette rings"
      rightBadge={`${scoutCount} Scouts · ${ovensNeeded}x 12" Oven`}
      icon={<Flame className="w-5 h-5" />}
    >
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <select
          value={recipe.id}
          onChange={(e) =>
            onSaveSettings({
              [V84_PATROL_DUTCH_OVEN_KEY]: JSON.stringify({
                scoutCount,
                recipeId: e.target.value,
              }),
            })
          }
          className="rounded-xl px-3 py-2 font-bold bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
        >
          {DUTCH_OVEN_RECIPES.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-2">
          <span className="font-extrabold">Patrol / Troop Headcount:</span>
          {[4, 8, 12, 16, 20, 24].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() =>
                onSaveSettings({
                  [V84_PATROL_DUTCH_OVEN_KEY]: JSON.stringify({
                    scoutCount: n,
                    recipeId: recipe.id,
                  }),
                })
              }
              className={`px-2.5 py-1 rounded-lg font-extrabold ${
                scoutCount === n ? 'bg-forest-800 text-gold-300' : 'bg-[var(--surface-muted)]'
              }`}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-1">
          <div className="font-extrabold text-forest-800 dark:text-gold-300">
            Scaled Ingredients ({scoutCount} Scouts):
          </div>
          {recipe.ingredients.map((ing) => (
            <div key={ing.item}>
              • <strong>{(ing.qtyPerBase * factor).toFixed(1).replace(/\.0$/, '')}</strong>{' '}
              {ing.unit} — {ing.item}
            </div>
          ))}
        </div>
        <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-1">
          <div className="font-extrabold text-forest-800 dark:text-gold-300">
            🔥 12&quot; Dutch-Oven Charcoal Guide ({recipe.bakeTempF}°F):
          </div>
          <div>
            • Ovens Needed: <strong>{ovensNeeded} × 12-inch Cast-Iron Dutch Oven</strong>
          </div>
          <div>
            • Per Oven Lid (Top Ring): <strong>{topCoals} lit briquettes</strong>
          </div>
          <div>
            • Per Oven Base (Bottom Ring): <strong>{bottomCoals} lit briquettes</strong>
          </div>
        </div>
      </div>
    </CollapsibleV84Card>
  )
}

// ============================================================================
// WAVE 12.3 · SCOUTING: CAMPOUT GRUBMASTER BUDGET & $4–$5/MEAL SPLITTER
// ============================================================================

export function CampoutGrubmasterCostSplitterWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const st = useMemo(
    () =>
      safeParseV84<{ scouts?: number; meals?: number; estTotalUsd?: number }>(
        settings[V84_GRUBMASTER_SPLITTER_KEY],
        { scouts: 10, meals: 4, estTotalUsd: 180 }
      ),
    [settings[V84_GRUBMASTER_SPLITTER_KEY]]
  )
  const scouts = Math.max(2, st.scouts ?? 10)
  const meals = Math.max(1, st.meals ?? 4)
  const totalUsd = Math.max(0, st.estTotalUsd ?? 180)
  const perScoutUsd = totalUsd / scouts
  const perMealUsd = totalUsd / (scouts * meals)
  const withinTarget = perMealUsd <= 5.0

  const update = (patch: Partial<typeof st>) =>
    onSaveSettings({ [V84_GRUBMASTER_SPLITTER_KEY]: JSON.stringify({ ...st, ...patch }) })

  return (
    <CollapsibleV84Card
      waveBadge="Wave 12"
      title="Campout Grubmaster Budget & Per-Scout Cost Splitter"
      subtitle="Tracks $4.00–$5.00/meal Scouting America patrol grubmaster target & exact per-Scout collection"
      rightBadge={`$${perMealUsd.toFixed(2)}/meal · $${perScoutUsd.toFixed(2)}/Scout`}
      icon={<Compass className="w-5 h-5" />}
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
        <div>
          <label className="font-bold">Patrol Scouts Eating</label>
          <input
            type="number"
            min={2}
            max={40}
            value={scouts}
            onChange={(e) => update({ scouts: Number(e.target.value) || 8 })}
            className="mt-1 w-full rounded-xl px-3 py-2 bg-[var(--surface-muted)] border border-[var(--border-subtle)] font-bold"
          />
        </div>
        <div>
          <label className="font-bold">Campout Meals (e.g. 4 = Sat B/L/D + Sun B)</label>
          <input
            type="number"
            min={1}
            max={12}
            value={meals}
            onChange={(e) => update({ meals: Number(e.target.value) || 4 })}
            className="mt-1 w-full rounded-xl px-3 py-2 bg-[var(--surface-muted)] border border-[var(--border-subtle)] font-bold"
          />
        </div>
        <div>
          <label className="font-bold">Grocery Receipt / Budget ($)</label>
          <input
            type="number"
            min={0}
            step={5}
            value={totalUsd}
            onChange={(e) => update({ estTotalUsd: Number(e.target.value) || 0 })}
            className="mt-1 w-full rounded-xl px-3 py-2 bg-[var(--surface-muted)] border border-[var(--border-subtle)] font-bold"
          />
        </div>
      </div>

      <div
        className={`rounded-2xl p-3.5 text-xs font-bold ${
          withinTarget
            ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
            : 'bg-amber-500/20 text-amber-900 dark:text-amber-200'
        }`}
      >
        {withinTarget
          ? `✅ On Grubmaster Target ($${perMealUsd.toFixed(2)}/meal ≤ $5.00 goal) — Collect $${perScoutUsd.toFixed(2)} per Scout.`
          : `⚠️ Above $5.00/meal target ($${perMealUsd.toFixed(2)}/meal) — Consider bulk oatmeal/pasta swap to trim ~$${(
              totalUsd -
              scouts * meals * 5
            ).toFixed(2)}.`}
      </div>
    </CollapsibleV84Card>
  )
}

// ============================================================================
// WAVE 13.3 · SCOUTING: TRAIL FOOD CALORIE/OZ & BEAR-BAG HANG CHECKLIST
// ============================================================================

const BEAR_BAG_CHECKS = [
  '50 ft 550-paracord / slick Dynaglide throw line & rock sack',
  'Odor-proof OPSak liner + waterproof dry bag (all food, trash, toothpaste & lip balm inside!)',
  'Carabiner + PCT toggle stick (12 ft off ground, 6 ft below limb, 6 ft from trunk)',
  ' Camp stove & smellables stored 200 ft downwind from patrol tents (Bearmuda Triangle)',
]

export function TrailFoodCalorieWeightAndBearBagWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const st = useMemo(
    () =>
      safeParseV84<{
        totalCalories?: number
        totalWeightOz?: number
        checks?: Record<string, boolean>
      }>(settings[V84_TRAIL_FOOD_BEAR_BAG_KEY], { totalCalories: 2600, totalWeightOz: 22 }),
    [settings[V84_TRAIL_FOOD_BEAR_BAG_KEY]]
  )
  const cal = Math.max(100, st.totalCalories ?? 2600)
  const oz = Math.max(1, st.totalWeightOz ?? 22)
  const calPerOz = cal / oz
  const checks = st.checks || {}

  return (
    <CollapsibleV84Card
      waveBadge="Wave 13"
      title="Trail Food Calorie-to-Weight & Bear-Bag Hang Checklist"
      subtitle="Evaluates ≥100 cal/oz backpacking nutrition density + PCT Bearmuda Triangle hang checklist"
      rightBadge={`${calPerOz.toFixed(0)} cal/oz`}
      icon={<Compass className="w-5 h-5" />}
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
        <div>
          <label className="font-bold">Daily Pack Food Calories</label>
          <input
            type="number"
            value={cal}
            onChange={(e) =>
              onSaveSettings({
                [V84_TRAIL_FOOD_BEAR_BAG_KEY]: JSON.stringify({
                  ...st,
                  totalCalories: Number(e.target.value) || 2400,
                }),
              })
            }
            className="mt-1 w-full rounded-xl px-3 py-2 bg-[var(--surface-muted)] border border-[var(--border-subtle)] font-bold"
          />
        </div>
        <div>
          <label className="font-bold">Food Bag Dry Weight (oz)</label>
          <input
            type="number"
            value={oz}
            onChange={(e) =>
              onSaveSettings({
                [V84_TRAIL_FOOD_BEAR_BAG_KEY]: JSON.stringify({
                  ...st,
                  totalWeightOz: Number(e.target.value) || 20,
                }),
              })
            }
            className="mt-1 w-full rounded-xl px-3 py-2 bg-[var(--surface-muted)] border border-[var(--border-subtle)] font-bold"
          />
        </div>
        <div className="rounded-2xl bg-[var(--surface-muted)] p-3 flex flex-col justify-center">
          <div className="font-extrabold">
            {calPerOz >= 100 ? '🟢 Ultralight Trail Ready' : '🟡 Heavy Pack Load'}
          </div>
          <div className="text-[11px] text-[var(--ink-secondary)]">
            {calPerOz.toFixed(0)} cal/oz ({(oz / 16).toFixed(2)} lbs/day) — target ≥100 cal/oz
          </div>
        </div>
      </div>

      <div className="space-y-1.5 text-xs">
        {BEAR_BAG_CHECKS.map((lbl, idx) => {
          const k = `bb-${idx}`
          const done = Boolean(checks[k])
          return (
            <label
              key={k}
              className="flex items-center gap-2 rounded-xl bg-[var(--surface-muted)] p-2.5 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={done}
                onChange={() =>
                  onSaveSettings({
                    [V84_TRAIL_FOOD_BEAR_BAG_KEY]: JSON.stringify({
                      ...st,
                      checks: { ...checks, [k]: !done },
                    }),
                  })
                }
              />
              <span className={done ? 'line-through opacity-60' : 'font-semibold'}>{lbl}</span>
            </label>
          )
        })}
      </div>
    </CollapsibleV84Card>
  )
}

// ============================================================================
// WAVE 14.3 · SCOUTING: BLUE & GOLD / COURT OF HONOR POTLUCK SIGN-UP
// ============================================================================

export function BlueGoldAndCohPotluckSignupWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const st = useMemo(
    () =>
      safeParseV84<{
        eventName?: string
        familyDish?: string
        servingGearChecked?: boolean
        allergyCardChecked?: boolean
      }>(settings[V84_COH_POTLUCK_SIGNUP_KEY], {
        eventName: 'Troop Court of Honor (Hawk Mountain #528)',
        familyDish: 'Baked Ziti Tray & Garlic Bread',
        servingGearChecked: false,
        allergyCardChecked: false,
      }),
    [settings[V84_COH_POTLUCK_SIGNUP_KEY]]
  )

  const [eventDraft, setEventDraft] = useState(
    st.eventName || 'Troop Court of Honor (Hawk Mountain #528)'
  )
  const [dishDraft, setDishDraft] = useState(st.familyDish || 'Baked Ziti Tray & Garlic Bread')

  return (
    <CollapsibleV84Card
      waveBadge="Wave 14"
      title="Blue & Gold / Court of Honor Potluck Dish & Serving Checklist"
      subtitle="2-way synced Geist family potluck contribution, serving utensils & nut/allergy label check"
      rightBadge={st.servingGearChecked && st.allergyCardChecked ? '✓ Ready to Serve' : 'Prep Dish'}
      icon={<Trophy className="w-5 h-5" />}
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
        <input
          value={eventDraft}
          onChange={(e) => setEventDraft(e.target.value)}
          placeholder="Ceremony / Banquet"
          className="rounded-xl px-3 py-2 bg-[var(--surface-muted)] border border-[var(--border-subtle)] font-bold"
        />
        <input
          value={dishDraft}
          onChange={(e) => setDishDraft(e.target.value)}
          placeholder="Geist Family Dish"
          className="rounded-xl px-3 py-2 bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
        />
        <button
          type="button"
          onClick={() =>
            onSaveSettings({
              [V84_COH_POTLUCK_SIGNUP_KEY]: JSON.stringify({
                ...st,
                eventName: eventDraft.trim(),
                familyDish: dishDraft.trim(),
              }),
            })
          }
          className="rounded-xl px-3 py-2 bg-forest-800 text-gold-300 font-extrabold"
        >
          Save Dish Sign-Up
        </button>
      </div>
      <div className="flex flex-wrap gap-2 text-xs">
        <button
          type="button"
          onClick={() =>
            onSaveSettings({
              [V84_COH_POTLUCK_SIGNUP_KEY]: JSON.stringify({
                ...st,
                servingGearChecked: !st.servingGearChecked,
              }),
            })
          }
          className={`px-3 py-1.5 rounded-xl font-bold ${
            st.servingGearChecked ? 'bg-emerald-600 text-white' : 'bg-[var(--surface-muted)]'
          }`}
        >
          {st.servingGearChecked ? '✓ Serving Spoon, Foil & Chafing Rack' : 'Check Serving Spoon & Rack'}
        </button>
        <button
          type="button"
          onClick={() =>
            onSaveSettings({
              [V84_COH_POTLUCK_SIGNUP_KEY]: JSON.stringify({
                ...st,
                allergyCardChecked: !st.allergyCardChecked,
              }),
            })
          }
          className={`px-3 py-1.5 rounded-xl font-bold ${
            st.allergyCardChecked ? 'bg-emerald-600 text-white' : 'bg-[var(--surface-muted)]'
          }`}
        >
          {st.allergyCardChecked ? '✓ Ingredient / Allergy Tent Card Packed' : 'Check Allergy Tent Card'}
        </button>
      </div>
    </CollapsibleV84Card>
  )
}

// ============================================================================
// WAVE 11.4 · DRIVING: MONTHLY FUEL VS. MILEAGE REIMBURSEMENT NET PROFIT CHART
// ============================================================================

export function MonthlyFuelVsReimbursementChartWebCard({
  shifts,
  settings,
  onSaveSettings,
}: {
  shifts: Shift[]
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const cfg = useMemo(
    () =>
      safeParseV84<{ kiaMpg?: number; avgGasPriceUsd?: number }>(
        settings[V84_FUEL_VS_REIMB_CHART_KEY],
        { kiaMpg: 31.5, avgGasPriceUsd: 3.29 }
      ),
    [settings[V84_FUEL_VS_REIMB_CHART_KEY]]
  )
  const mpg = Math.max(15, cfg.kiaMpg ?? 31.5)
  const gasPrice = Math.max(1.5, cfg.avgGasPriceUsd ?? 3.29)
  const rate = Number(settings.reimbRatePerMile || 0.76)
  const deduct = Number(settings.reimbDeductionMiles || 6.9)

  const months = useMemo(() => {
    const map = new Map<string, { ym: string; carMi: number; reimbUsd: number; fuelUsd: number }>()
    for (const s of shifts) {
      const ym = (s.date || '').slice(0, 7)
      if (!ym) continue
      const cur = map.get(ym) || { ym, carMi: 0, reimbUsd: 0, fuelUsd: 0 }
      const rt = Number(s.round_trip_miles || 0)
      const elig = HOME_RULE_ZERO_IDS.has(s.clinic_id) ? 0 : Math.max(0, rt - deduct)
      cur.carMi += rt
      cur.reimbUsd += elig * rate
      cur.fuelUsd += (rt / mpg) * gasPrice
      map.set(ym, cur)
    }
    const list = Array.from(map.values())
      .sort((a, b) => b.ym.localeCompare(a.ym))
      .slice(0, 6)
    if (list.length === 0) {
      const ym = todayIso().slice(0, 7)
      return [{ ym, carMi: 0, reimbUsd: 0, fuelUsd: 0 }]
    }
    return list
  }, [shifts, rate, deduct, mpg, gasPrice])

  const maxBar = Math.max(100, ...months.map((m) => Math.max(m.reimbUsd, m.fuelUsd)))
  const lead = months[0]
  const netProfit = lead.reimbUsd - lead.fuelUsd

  return (
    <CollapsibleV84Card
      waveBadge="Wave 11"
      title="Monthly Commute Fuel vs. Mileage Reimbursement Net Profit Chart"
      subtitle="Compares 2023 Kia Soul estimated fuel cost against $0.76/mi tax-free travel mileage reimbursement"
      rightBadge={`${lead.ym}: ${netProfit >= 0 ? '+' : ''}$${netProfit.toFixed(2)} Net`}
      icon={<BarChart3 className="w-5 h-5" />}
    >
      <div className="grid grid-cols-2 gap-2.5 text-xs">
        <div>
          <label className="font-bold">2023 Kia Soul Avg MPG</label>
          <input
            type="number"
            step="0.5"
            value={mpg}
            onChange={(e) =>
              onSaveSettings({
                [V84_FUEL_VS_REIMB_CHART_KEY]: JSON.stringify({
                  ...cfg,
                  kiaMpg: Number(e.target.value) || 31.5,
                }),
              })
            }
            className="mt-1 w-full rounded-xl px-3 py-2 bg-[var(--surface-muted)] border border-[var(--border-subtle)] font-bold"
          />
        </div>
        <div>
          <label className="font-bold">PA Avg Regular Gas ($/gal)</label>
          <input
            type="number"
            step="0.05"
            value={gasPrice}
            onChange={(e) =>
              onSaveSettings({
                [V84_FUEL_VS_REIMB_CHART_KEY]: JSON.stringify({
                  ...cfg,
                  avgGasPriceUsd: Number(e.target.value) || 3.29,
                }),
              })
            }
            className="mt-1 w-full rounded-xl px-3 py-2 bg-[var(--surface-muted)] border border-[var(--border-subtle)] font-bold"
          />
        </div>
      </div>

      <div className="space-y-2.5 text-xs">
        {months.map((m) => {
          const net = m.reimbUsd - m.fuelUsd
          return (
            <div key={m.ym} className="rounded-2xl bg-[var(--surface-muted)] p-3 space-y-1.5">
              <div className="flex justify-between font-extrabold">
                <span>
                  {m.ym} ({m.carMi.toFixed(0)} car mi)
                </span>
                <span className={net >= 0 ? 'text-emerald-600' : 'text-amber-600'}>
                  Net After Gas: {net >= 0 ? '+' : ''}${net.toFixed(2)}
                </span>
              </div>
              <div className="space-y-1 text-[11px]">
                <div className="flex items-center gap-2">
                  <span className="w-24">Reimb ${m.reimbUsd.toFixed(0)}</span>
                  <div className="flex-1 h-2.5 rounded-full bg-black/10 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full"
                      style={{ width: `${Math.min(100, (m.reimbUsd / maxBar) * 100)}%` }}
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-24">Fuel ${m.fuelUsd.toFixed(0)}</span>
                  <div className="flex-1 h-2.5 rounded-full bg-black/10 overflow-hidden">
                    <div
                      className="h-full bg-gold-500 rounded-full"
                      style={{ width: `${Math.min(100, (m.fuelUsd / maxBar) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </CollapsibleV84Card>
  )
}

// ============================================================================
// WAVE 12.4 · DRIVING: DUAL-KIA TRUNK GROCERY & COOLER LOADOUT CHECKLIST
// ============================================================================

const TRUNK_GROCERY_ITEMS = [
  '3 Reusable heavy-duty grocery totes + 2 zipped insulated cold/freezer bags',
  'Collapsible trunk organizer crate (keeps milk jugs & jars upright on US-422)',
  'Cargo net / headrest bag hooks for bread, eggs & fragile produce',
  'Hard-sided sideline/grocery cooler + paper towels in sub-trunk tray',
]

export function DualKiaTrunkGroceryLoadoutWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const st = useMemo(
    () =>
      safeParseV84<{ vehicleKey?: 'kia-2023' | 'kia-2016'; checks?: Record<string, boolean> }>(
        settings[V84_DUAL_KIA_TRUNK_GROCERY_KEY],
        { vehicleKey: 'kia-2016', checks: {} }
      ),
    [settings[V84_DUAL_KIA_TRUNK_GROCERY_KEY]]
  )
  const veh = st.vehicleKey || 'kia-2016'
  const checks = st.checks || {}

  return (
    <CollapsibleV84Card
      waveBadge="Wave 12"
      title="2023 & 2016 Kia Soul Trunk Grocery / Cooler Loadout"
      subtitle="Insulated freezer bags, collapsible trunk crates & bread/egg hooks for Alyssa's 2016 & Chad's 2023 Kia Souls"
      rightBadge={veh === 'kia-2016' ? "Alyssa's 2016 Kia" : "Chad's 2023 Kia"}
      icon={<Car className="w-5 h-5" />}
    >
      <div className="flex gap-2">
        {(
          [
            ['kia-2016', "🍎 Alyssa's 2016 Kia Soul"],
            ['kia-2023', "🧭 Chad's 2023 Kia Soul"],
          ] as const
        ).map(([id, lbl]) => (
          <button
            key={id}
            type="button"
            onClick={() =>
              onSaveSettings({
                [V84_DUAL_KIA_TRUNK_GROCERY_KEY]: JSON.stringify({ ...st, vehicleKey: id }),
              })
            }
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold ${
              veh === id ? 'bg-forest-800 text-gold-300' : 'bg-[var(--surface-muted)]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>
      <div className="space-y-2 text-xs">
        {TRUNK_GROCERY_ITEMS.map((lbl, idx) => {
          const k = `${veh}-${idx}`
          const done = Boolean(checks[k])
          return (
            <label
              key={k}
              className="flex items-center gap-2.5 rounded-xl bg-[var(--surface-muted)] p-3 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={done}
                onChange={() =>
                  onSaveSettings({
                    [V84_DUAL_KIA_TRUNK_GROCERY_KEY]: JSON.stringify({
                      ...st,
                      checks: { ...checks, [k]: !done },
                    }),
                  })
                }
              />
              <span className={done ? 'line-through opacity-60' : 'font-semibold'}>{lbl}</span>
            </label>
          )
        })}
      </div>
    </CollapsibleV84Card>
  )
}

// ============================================================================
// WAVE 13.4 · DRIVING: SUNDAY KIDS' BACKSEAT CLEANOUT & SPORTS-BAG RESET
// ============================================================================

const BACKSEAT_RESET_STEPS = [
  'Pull out Aubree softball/band bags & Chase baseball/BICYFL cleats to air out in garage',
  'Collect stray water bottles, lunch containers & hoodie layers from backseat',
  'Shake out rear WeatherTech / floor mats & wipe mud off door sills',
  'Drop fresh dryer sheet / activated-charcoal odor pouch into sports duffel zone',
]

export function SundayBackseatCleanoutAndGearResetWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const st = useMemo(
    () =>
      safeParseV84<{ lastSundayIso?: string; checks?: Record<string, boolean> }>(
        settings[V84_SUNDAY_BACKSEAT_RESET_KEY],
        {}
      ),
    [settings[V84_SUNDAY_BACKSEAT_RESET_KEY]]
  )
  const checks = st.checks || {}

  return (
    <CollapsibleV84Card
      waveBadge="Wave 13"
      title="Sunday Kids' Backseat Cleanout & Sports-Bag Odor Reset"
      subtitle="Weekly 5-minute Dual-Kia backseat sweep so Monday clinic & school runs start spotless"
      rightBadge={st.lastSundayIso ? `Reset ${st.lastSundayIso}` : 'Sunday Sweep'}
      icon={<CheckCircle2 className="w-5 h-5" />}
    >
      <div className="space-y-2 text-xs">
        {BACKSEAT_RESET_STEPS.map((step, i) => {
          const k = `bs-${i}`
          const done = Boolean(checks[k])
          return (
            <label
              key={k}
              className="flex items-center gap-2.5 rounded-xl bg-[var(--surface-muted)] p-3 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={done}
                onChange={() =>
                  onSaveSettings({
                    [V84_SUNDAY_BACKSEAT_RESET_KEY]: JSON.stringify({
                      ...st,
                      checks: { ...checks, [k]: !done },
                    }),
                  })
                }
              />
              <span className={done ? 'line-through opacity-60' : 'font-semibold'}>{step}</span>
            </label>
          )
        })}
        <button
          type="button"
          onClick={() =>
            onSaveSettings({
              [V84_SUNDAY_BACKSEAT_RESET_KEY]: JSON.stringify({
                lastSundayIso: todayIso(),
                checks: { 'bs-0': true, 'bs-1': true, 'bs-2': true, 'bs-3': true },
              }),
            })
          }
          className="px-3.5 py-2 rounded-xl bg-forest-800 text-gold-300 font-extrabold"
        >
          ✓ Stamp Sunday Backseat Reset Complete
        </button>
      </div>
    </CollapsibleV84Card>
  )
}

// ============================================================================
// WAVE 14.4 · DRIVING: FAST CURBSIDE PICKUP TIMER & HOT-FOOD TRUNK ANCHOR
// ============================================================================

export function FastCurbsidePickupTimerAndAnchorWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const saved = useMemo(
    () =>
      safeParseV84<{ baySpot?: string; anchorNote?: string; arrivedEpochMs?: number }>(
        settings[V84_CURBSIDE_PICKUP_TIMER_KEY],
        {
          baySpot: 'Curbside Spot #3',
          anchorNote: 'Flat cargo mat w/ folded towel wedge under front edge so pizza boxes stay level',
          arrivedEpochMs: 0,
        }
      ),
    [settings[V84_CURBSIDE_PICKUP_TIMER_KEY]]
  )
  const [bayDraft, setBayDraft] = useState(saved.baySpot || 'Curbside Spot #3')
  const [nowMs, setNowMs] = useState(Date.now())

  useEffect(() => {
    if (!saved.arrivedEpochMs) return
    const id = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [saved.arrivedEpochMs])

  const elapsedSec = saved.arrivedEpochMs ? Math.max(0, Math.floor((nowMs - saved.arrivedEpochMs) / 1000)) : 0
  const mm = Math.floor(elapsedSec / 60)
  const ss = String(elapsedSec % 60).padStart(2, '0')

  return (
    <CollapsibleV84Card
      waveBadge="Wave 14"
      title="Fast Curbside Pickup Timer & Hot-Food Trunk Anchor"
      subtitle="Live curbside bay timer + flat-deck trunk anchor note for pizza boxes, soup & takeout trays"
      rightBadge={saved.arrivedEpochMs ? `⏱️ ${mm}:${ss}` : bayDraft}
      icon={<Clock className="w-5 h-5" />}
    >
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <input
          value={bayDraft}
          onChange={(e) => setBayDraft(e.target.value)}
          placeholder="Bay / Spot #..."
          className="rounded-xl px-3 py-2 bg-[var(--surface-muted)] border border-[var(--border-subtle)] font-bold"
        />
        <button
          type="button"
          onClick={() =>
            onSaveSettings({
              [V84_CURBSIDE_PICKUP_TIMER_KEY]: JSON.stringify({
                ...saved,
                baySpot: bayDraft,
                arrivedEpochMs: saved.arrivedEpochMs ? 0 : Date.now(),
              }),
            })
          }
          className="px-3.5 py-2 rounded-xl bg-forest-800 text-gold-300 font-extrabold"
        >
          {saved.arrivedEpochMs ? `Stop Timer (${mm}:${ss})` : '▶ Start Curbside Wait Timer'}
        </button>
      </div>
      <div className="rounded-2xl bg-[var(--surface-muted)] p-3 text-xs">
        <strong>🍕 Hot-Food Trunk Anchor Tip:</strong> {saved.anchorNote}
      </div>
    </CollapsibleV84Card>
  )
}

// ============================================================================
// WAVE 11.5 · PLAYSTATION HUB: 30-MINUTE WEEKNIGHT SESSION GAME PICKER (16 GAMES)
// ============================================================================

interface QuickSessionSuggestion {
  gameTitle: string
  minMinutes: number
  maxMinutes: number
  biteSizedObjective: string
}

const SIXTEEN_GAME_QUICK_SESSIONS: QuickSessionSuggestion[] = [
  { gameTitle: 'MLB The Show 26', minMinutes: 15, maxMinutes: 30, biteSizedObjective: '1 Phillies Quick-Counts 9-inning game (~22m) or 2 RTTS series games' },
  { gameTitle: "Marvel's Spider-Man 2", minMinutes: 15, maxMinutes: 35, biteSizedObjective: "Clear 2 NYC district crime/Marko's Memory nodes & upgrade 1 Suit Tech slot" },
  { gameTitle: 'College Football 27', minMinutes: 20, maxMinutes: 40, biteSizedObjective: 'Advance 1 Penn State Dynasty recruiting week + Offense-Only 6-min quarter game' },
  { gameTitle: 'Madden 27', minMinutes: 20, maxMinutes: 40, biteSizedObjective: 'Weekly Eagles training drills + Play-the-Moments divisional matchup' },
  { gameTitle: 'Jurassic World Evolution 3', minMinutes: 20, maxMinutes: 45, biteSizedObjective: 'Complete 1 fossil expedition, incubate clutch & storm-proof paddock fences' },
  { gameTitle: 'Star Wars Jedi: Survivor', minMinutes: 20, maxMinutes: 45, biteSizedObjective: '1 Jedi Meditation Chamber puzzle or 1 Caij bounty target on Koboh' },
  { gameTitle: 'Hogwarts Legacy', minMinutes: 15, maxMinutes: 35, biteSizedObjective: '3 Merlin Trials + Room of Requirement potion/beast harvest loop' },
  { gameTitle: 'Watch Dogs 2 / Watch Dogs: Legion', minMinutes: 15, maxMinutes: 35, biteSizedObjective: '2 DedSec borough tech-point pickups + 1 stealth Ghost infiltration' },
  { gameTitle: 'NBA 2K / EA Sports NHL', minMinutes: 15, maxMinutes: 30, biteSizedObjective: 'Fast 5-min quarter Sixers game or 4-min period Flyers divisional clash' },
]

export function Ps5ThirtyMinuteWeeknightPickerWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const saved = useMemo(
    () => safeParseV84<{ minutesAvailable?: number }>(settings[V84_PS5_30MIN_PICKER_KEY], { minutesAvailable: 30 }),
    [settings[V84_PS5_30MIN_PICKER_KEY]]
  )
  const mins = saved.minutesAvailable ?? 30
  const matches = SIXTEEN_GAME_QUICK_SESSIONS.filter((s) => mins >= s.minMinutes)

  return (
    <CollapsibleV84Card
      waveBadge="Wave 11"
      title='Quick "30-Minute Weeknight Session" PS5 Game Picker'
      subtitle="Matches bite-sized objectives across your 16 PS5 games to exact minutes left before clinic bedtime"
      rightBadge={`${mins}m Window · ${matches.length} Fits`}
      icon={<Gamepad2 className="w-5 h-5" />}
      defaultOpen
    >
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-extrabold">Time Left Before Clinic Bedtime:</span>
        {[15, 25, 30, 45, 60].map((m) => (
          <button
            key={m}
            type="button"
            onClick={() =>
              onSaveSettings({ [V84_PS5_30MIN_PICKER_KEY]: JSON.stringify({ minutesAvailable: m }) })
            }
            className={`px-3 py-1.5 rounded-xl font-extrabold ${
              mins === m ? 'bg-blue-600 text-white' : 'bg-[var(--surface-muted)]'
            }`}
          >
            ⏱️ {m} Min
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
        {matches.slice(0, 6).map((m) => (
          <div key={m.gameTitle} className="rounded-2xl bg-[var(--surface-muted)] p-3 space-y-1">
            <div className="font-extrabold text-sm">{m.gameTitle}</div>
            <div className="text-[11px] text-[var(--ink-secondary)]">{m.biteSizedObjective}</div>
          </div>
        ))}
      </div>
    </CollapsibleV84Card>
  )
}

// ============================================================================
// WAVE 12.5 · PLAYSTATION HUB: MLB THE SHOW 26 BATTING, ROTATION & BULLPEN
// ============================================================================

interface BullpenArmWeb {
  name: string
  role: string
  staminaPct: number
}

const DEFAULT_PHILLIES_MLB26 = {
  battingOrder: [
    '1. Kyle Schwarber (DH · L)',
    '2. Trea Turner (SS · R)',
    '3. Bryce Harper (1B · L)',
    '4. Alec Bohm (3B · R)',
    '5. Bryson Stott (2B · L)',
    '6. Nick Castellanos (RF · R)',
    '7. J.T. Realmuto (C · R)',
    '8. Brandon Marsh (LF · L)',
    '9. Johan Rojas (CF · R)',
  ],
  rotationNextSpot: 0,
  rotation: [
    'SP1 Zack Wheeler (Ace)',
    'SP2 Aaron Nola',
    'SP3 Cristopher Sánchez (LHP)',
    'SP4 Ranger Suárez (LHP)',
    'SP5 Andrew Painter',
  ],
  bullpen: [
    { name: ' Orion Kerkering / Closer', role: 'CP (9th)', staminaPct: 92 },
    { name: 'Matt Strahm (LHP)', role: 'SU (8th)', staminaPct: 85 },
    { name: 'José Alvarado (LHP)', role: 'SU (7th/8th)', staminaPct: 78 },
  ] as BullpenArmWeb[],
}

export function Mlb26BattingRotationBullpenWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const st = useMemo(
    () =>
      safeParseV84<typeof DEFAULT_PHILLIES_MLB26>(
        settings[V84_MLB26_LINEUP_BULLPEN_KEY],
        DEFAULT_PHILLIES_MLB26
      ),
    [settings[V84_MLB26_LINEUP_BULLPEN_KEY]]
  )
  const rotation = st.rotation || DEFAULT_PHILLIES_MLB26.rotation
  const nextIdx = (st.rotationNextSpot ?? 0) % rotation.length
  const bullpen = st.bullpen || DEFAULT_PHILLIES_MLB26.bullpen

  return (
    <CollapsibleV84Card
      waveBadge="Wave 12"
      title="MLB The Show 26 · Phillies Batting Order, 5-Man Rotation & Bullpen"
      subtitle="1–9 Citizens Bank Park L/R lineup card, next starting pitcher tracker & late-inning bullpen stamina"
      rightBadge={`Next SP: ${rotation[nextIdx].split(' (')[0]}`}
      icon={<Trophy className="w-5 h-5" />}
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-1">
          <div className="font-extrabold">⚾ 1–9 Batting Order (L/R Alternating)</div>
          {(st.battingOrder || DEFAULT_PHILLIES_MLB26.battingOrder).map((b) => (
            <div key={b} className="text-[11px]">
              {b}
            </div>
          ))}
        </div>

        <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-2">
          <div className="font-extrabold">🔥 5-Man Starting Rotation</div>
          {rotation.map((sp, idx) => (
            <div
              key={sp}
              className={`px-2.5 py-1 rounded-lg text-[11px] ${
                idx === nextIdx ? 'bg-blue-600 text-white font-extrabold' : ''
              }`}
            >
              {idx === nextIdx ? '▶ ' : ''}
              {sp}
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              onSaveSettings({
                [V84_MLB26_LINEUP_BULLPEN_KEY]: JSON.stringify({
                  ...st,
                  rotationNextSpot: (nextIdx + 1) % rotation.length,
                  bullpen: bullpen.map((arm) => ({
                    ...arm,
                    staminaPct: Math.min(100, arm.staminaPct + 15),
                  })),
                }),
              })
            }
            className="w-full py-1.5 rounded-xl bg-forest-800 text-gold-300 font-extrabold"
          >
            Advance Starter (+15% Bullpen Rest)
          </button>
        </div>

        <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-2">
          <div className="font-extrabold">🛡️ High-Leverage Bullpen Stamina</div>
          {bullpen.map((arm, idx) => (
            <div key={arm.name} className="space-y-1">
              <div className="flex justify-between text-[11px] font-bold">
                <span>
                  {arm.name} ({arm.role})
                </span>
                <span>{arm.staminaPct}%</span>
              </div>
              <button
                type="button"
                onClick={() =>
                  onSaveSettings({
                    [V84_MLB26_LINEUP_BULLPEN_KEY]: JSON.stringify({
                      ...st,
                      bullpen: bullpen.map((a, i) =>
                        i === idx ? { ...a, staminaPct: Math.max(20, a.staminaPct - 25) } : a
                      ),
                    }),
                  })
                }
                className="text-[10px] px-2 py-0.5 rounded bg-[var(--surface-card)] font-bold"
              >
                Log 1-Inning Appearance (-25%)
              </button>
            </div>
          ))}
        </div>
      </div>
    </CollapsibleV84Card>
  )
}

// ============================================================================
// WAVE 13.5 · PLAYSTATION HUB: CFB 27 CUSTOM CONFERENCE REALIGNMENT SANDBOX
// ============================================================================

interface ProtectedRivalryWeb {
  id: string
  matchup: string
  trophyOrTag: string
  lockedAnnual: boolean
}

const DEFAULT_CFB27_REALIGN = {
  presetName: 'Big Ten East / Keystone Classic Alignment',
  confGamesCount: 9,
  rivalries: [
    { id: 'riv-psu-osu', matchup: 'Penn State vs. Ohio State', trophyOrTag: 'White Out Protected Annual', lockedAnnual: true },
    { id: 'riv-psu-pitt', matchup: 'Penn State vs. Pitt (OOC / Keystone)', trophyOrTag: 'Keystone Classic Revival', lockedAnnual: true },
    { id: 'riv-psu-msu', matchup: 'Penn State vs. Michigan State', trophyOrTag: 'Land-Grant Trophy', lockedAnnual: true },
    { id: 'riv-psu-umd', matchup: 'Penn State vs. Maryland', trophyOrTag: 'Border Recruiting Battle', lockedAnnual: false },
  ] as ProtectedRivalryWeb[],
}

export function Cfb27ConferenceRealignmentWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const st = useMemo(
    () =>
      safeParseV84<typeof DEFAULT_CFB27_REALIGN>(
        settings[V84_CFB27_REALIGNMENT_KEY],
        DEFAULT_CFB27_REALIGN
      ),
    [settings[V84_CFB27_REALIGNMENT_KEY]]
  )
  const rivalries = st.rivalries || DEFAULT_CFB27_REALIGN.rivalries
  const [newRival, setNewRival] = useState('')

  return (
    <CollapsibleV84Card
      waveBadge="Wave 13"
      title="CFB 27 Custom Conference Realignment & Protected-Rivalry Sandbox"
      subtitle="Lock annual Penn State White Out & trophy rivalries + 8 vs. 9 conference-game schedule rules"
      rightBadge={`${rivalries.filter((r) => r.lockedAnnual).length} Annual Locks`}
      icon={<Gamepad2 className="w-5 h-5" />}
    >
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-extrabold">Conference Schedule Format:</span>
        {[8, 9].map((g) => (
          <button
            key={g}
            type="button"
            onClick={() =>
              onSaveSettings({
                [V84_CFB27_REALIGNMENT_KEY]: JSON.stringify({ ...st, confGamesCount: g }),
              })
            }
            className={`px-3 py-1 rounded-xl font-extrabold ${
              st.confGamesCount === g ? 'bg-blue-600 text-white' : 'bg-[var(--surface-muted)]'
            }`}
          >
            {g} Conf Games (Top-2 Title Game)
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
        {rivalries.map((r) => (
          <label
            key={r.id}
            className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--surface-muted)] p-3 cursor-pointer"
          >
            <div>
              <div className="font-extrabold">{r.matchup}</div>
              <div className="text-[11px] text-[var(--ink-secondary)]">{r.trophyOrTag}</div>
            </div>
            <input
              type="checkbox"
              checked={r.lockedAnnual}
              onChange={() =>
                onSaveSettings({
                  [V84_CFB27_REALIGNMENT_KEY]: JSON.stringify({
                    ...st,
                    rivalries: rivalries.map((x) =>
                      x.id === r.id ? { ...x, lockedAnnual: !x.lockedAnnual } : x
                    ),
                  }),
                })
              }
            />
          </label>
        ))}
      </div>

      <div className="flex gap-2">
        <input
          value={newRival}
          onChange={(e) => setNewRival(e.target.value)}
          placeholder="Add custom conference swap or protected rivalry..."
          className="flex-1 rounded-xl px-3 py-2 text-xs bg-[var(--surface-muted)] border border-[var(--border-subtle)]"
        />
        <button
          type="button"
          onClick={() => {
            if (!newRival.trim()) return
            const added: ProtectedRivalryWeb = {
              id: `riv-${Date.now()}`,
              matchup: newRival.trim(),
              trophyOrTag: 'Custom Dynasty Rule',
              lockedAnnual: true,
            }
            onSaveSettings({
              [V84_CFB27_REALIGNMENT_KEY]: JSON.stringify({
                ...st,
                rivalries: [added, ...rivalries],
              }),
            })
            setNewRival('')
          }}
          className="px-3.5 py-2 rounded-xl bg-forest-800 text-gold-300 text-xs font-extrabold"
        >
          + Lock Matchup
        </button>
      </div>
    </CollapsibleV84Card>
  )
}

// ============================================================================
// WAVE 14.5 · PLAYSTATION HUB: SPIDER-MAN 2 SUIT TECH, GADGETS & PHOTO MODE
// ============================================================================

const SPIDERMAN2_UPGRADE_ITEMS = [
  'Suit Tech Track: Health (Max HP & Parry Rejuvenation)',
  'Suit Tech Track: Damage (Air Marshal & Combo Boost)',
  'Suit Tech Track: Focus (Double Focus Bar & Finisher Heal)',
  'Suit Tech Track: Traversal (All-Seeing & Web-Wing Speed)',
  'Web Gadget Maxed: Web-Shooter + Upshot + Web Grabber',
  'Web Gadget Maxed: Sonic Burst + Ricochet Web',
  'Photo-Mode Shot: Sunset Web-Wings Glide Across East River / Brooklyn Bridge',
  'Photo-Mode Shot: Symbiote Surge vs. Venomized Skyline',
]

export function SpiderMan2SuitGadgetPhotoWebCard({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const checks = useMemo<Record<string, boolean>>(
    () => safeParseV84(settings[V84_SPIDERMAN2_SUIT_GADGET_KEY], {}),
    [settings[V84_SPIDERMAN2_SUIT_GADGET_KEY]]
  )
  const doneCount = SPIDERMAN2_UPGRADE_ITEMS.filter((_, i) => checks[`sm2-${i}`]).length

  return (
    <CollapsibleV84Card
      waveBadge="Wave 14"
      title="Spider-Man 2 · Suit Tech, Web Gadgets & Photo-Mode Challenges"
      subtitle="Track all 4 Suit Tech trees, 5 Web-Gadget max upgrades & NYC Photo-Mode trophy shots"
      rightBadge={`${doneCount}/${SPIDERMAN2_UPGRADE_ITEMS.length} Maxed`}
      icon={<Camera className="w-5 h-5" />}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
        {SPIDERMAN2_UPGRADE_ITEMS.map((lbl, idx) => {
          const k = `sm2-${idx}`
          const done = Boolean(checks[k])
          return (
            <label
              key={k}
              className="flex items-center gap-2 rounded-xl bg-[var(--surface-muted)] p-2.5 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={done}
                onChange={() =>
                  onSaveSettings({
                    [V84_SPIDERMAN2_SUIT_GADGET_KEY]: JSON.stringify({ ...checks, [k]: !done }),
                  })
                }
              />
              <span className={done ? 'line-through opacity-60' : 'font-semibold'}>{lbl}</span>
            </label>
          )
        })}
      </div>
    </CollapsibleV84Card>
  )
}

// ============================================================================
// WAVES 11–14 · 🚗 2023 KIA SOUL 10.25" ANDROID AUTO MIRROR PREVIEW CARD
// ============================================================================

const BERKS_GROCERY_DETOURS = [
  { store: "Redner's Warehouse Markets (Douglassville US-422)", detourMin: 2 },
  { store: 'Giant Food Stores (Exeter Commons Perkiomen Ave)', detourMin: 3 },
  { store: 'Weis Markets (Birdsboro / Exeter)', detourMin: 4 },
  { store: 'Walmart Supercenter (Exeter / Morgantown)', detourMin: 5 },
]

export function AndroidAutoWaves11To14MirrorWebCard({
  settings,
}: {
  settings: Record<string, string>
}) {
  const recipes = safeParseV84<{ recipes?: FamilyRecipeItemWeb[] }>(
    settings[V84_FAMILY_RECIPE_BOX_KEY],
    {}
  ).recipes || DEFAULT_RECIPES_V84
  const tonight = recipes.find((r) => r.tonightSelected) || recipes[0]

  const aisleItems =
    safeParseV84<{ items?: AisleGroceryItemWeb[] }>(settings[V84_AISLE_GROCERY_SORTER_KEY], {})
      .items || DEFAULT_AISLE_ITEMS_V84
  const missingCount = aisleItems.filter((i) => !i.checked).length

  const takeout = safeParseV84<{ pizzaPollWinner?: string; orders?: TakeoutMemberOrderWeb[] }>(
    settings[V84_FAMILY_TAKEOUT_ORDERS_KEY],
    {}
  )
  const ordersCount = (takeout.orders || DEFAULT_TAKEOUT_ORDERS_V84).length

  return (
    <CollapsibleV84Card
      waveBadge="Waves 11–14 · 2023 Kia Soul Auto"
      title="Android Auto Kitchen, Berks Grocery Detours & Pickup-Window Deck"
      subtitle="4 new hands-free features on your 2023 Kia Soul 10.25&quot; screen (<uses name=&quot;media&quot; /> sideload-safe)"
      rightBadge={`${missingCount} Grocery Items · 4 Stores`}
      icon={<Car className="w-5 h-5" />}
      defaultOpen
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-1">
          <div className="font-extrabold text-forest-800 dark:text-gold-300">
            🍲 Wave 11 · Drive-Home Dinner &amp; Missing Groceries Readout
          </div>
          <div>
            Tonight: <strong>{tonight?.title}</strong> ·{' '}
            <strong>{missingCount}</strong> unchecked aisle ingredient(s) spoken over Kia speakers.
          </div>
        </div>

        <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-1">
          <div className="font-extrabold text-forest-800 dark:text-gold-300">
            🛒 Wave 12 · Nearest Berks Grocery Detour-Minutes Drawer
          </div>
          {BERKS_GROCERY_DETOURS.map((g) => (
            <div key={g.store} className="text-[11px]">
              • {g.store}: <strong>+{g.detourMin} min detour</strong>
            </div>
          ))}
        </div>

        <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-1">
          <div className="font-extrabold text-forest-800 dark:text-gold-300">
            🧊 Wave 13 · Saturday Tournament Cooler &amp; Concession Readout
          </div>
          <div className="text-[var(--ink-secondary)]">
            Reads unpacked Aubree &amp; Chase cooler slots before pulling out of Birdsboro 19508.
          </div>
        </div>

        <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 space-y-1">
          <div className="font-extrabold text-forest-800 dark:text-gold-300">
            🍕 Wave 14 · 1-Tap Takeout Order Pickup-Window Readback
          </div>
          <div className="text-[var(--ink-secondary)]">
            Reads all {ordersCount} saved family takeout orders ({takeout.pizzaPollWinner || 'Birdsboro Pizza'}) right before you pull up to the window.
          </div>
        </div>
      </div>
    </CollapsibleV84Card>
  )
}
