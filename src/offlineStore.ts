import type {
  BootstrapData,
  CouncilEvent,
  DowntimeGame,
  FamilyItem,
  GuardrailRule,
  JournalEntry,
  MbSession,
  PhillyTeam,
  ScoutProgress,
  ServiceLog,
  Shift,
  Vehicle,
} from './types'
import { computeLeaveByLocal, getDayOfWeek, toIsoDate } from './utils/date'

const OFFLINE_DB_KEY = 'geist_command_center_pwa_db_v1'

export const GUARDRAILS: Record<number, GuardrailRule> = {
  0: { allowed: false, label: 'Family Day', shortLabel: 'Family Day', reason: 'Sunday is locked as Family Day. Merit Badge sessions cannot be booked on Sundays.' },
  1: { allowed: true, label: 'Open for Merit Badges', shortLabel: 'MB Open', reason: 'Monday is open for virtual or in-person Merit Badge counseling.' },
  2: { allowed: true, label: 'Open for Merit Badges', shortLabel: 'MB Open', reason: 'Tuesday is open for virtual or in-person Merit Badge counseling.' },
  3: { allowed: false, label: 'Frontier District Roundtable', shortLabel: 'Roundtable', reason: 'Wednesday is locked for Frontier District Roundtable. Merit Badge sessions cannot be booked on Wednesdays.' },
  4: { allowed: false, label: 'Scouts Night', shortLabel: 'Scouts Night', reason: 'Thursday is locked for Scouts Night. Merit Badge sessions cannot be booked on Thursdays.' },
  5: { allowed: false, label: 'Rest Day', shortLabel: 'Rest Day', reason: 'Friday is locked as a Rest Day. Merit Badge sessions cannot be booked on Fridays.' },
  6: { allowed: true, label: 'Open for Merit Badges', shortLabel: 'MB Open', reason: 'Saturday is open for virtual or in-person Merit Badge counseling.' },
}

function addDays(base: Date, offset: number): Date {
  const d = new Date(base)
  d.setDate(d.getDate() + offset)
  return d
}

function nextWeekday(base: Date, targetDow: number): Date {
  const diff = (targetDow - base.getDay() + 7) % 7
  return addDays(base, diff === 0 ? 7 : diff)
}

function uid(): string {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `id-${Math.random().toString(36).slice(2)}-${Date.now()}`
}

function createInitialData(): BootstrapData {
  const today = new Date()
  const nowIso = today.toISOString()
  const nextMon = nextWeekday(today, 1)
  const nextTue = nextWeekday(today, 2)
  const nextWed = nextWeekday(today, 3)
  const nextSat = nextWeekday(today, 6)
  const nextSun = nextWeekday(today, 0)

  return {
    settings: {
      theme: 'light',
      frontierFilterMode: 'dim',
      activeVehicleId: 'kia-2023',
      dannyLastContact: toIsoDate(addDays(today, -6)),
      dannyCadenceDays: '7',
      dannyNotes: 'Catch up with Danny in South Carolina — check how work and the weekend went.',
    },
    guardrails: GUARDRAILS,
    meritBadges: [
      { id: 'first-aid', name: 'First Aid', is_eagle: true, category: 'Safety & Emergency', prerequisites: ['Req 1: Demonstrate first aid knowledge', 'Req 5a: Prepare & inspect home/patrol first aid kit'], notes: 'Core life-saving skills; great for hands-on Saturday troop sessions.' },
      { id: 'emergency-preparedness', name: 'Emergency Preparedness', is_eagle: true, category: 'Safety & Emergency', prerequisites: ['Req 1: Earn First Aid Merit Badge', 'Req 2c: Family emergency plan & meeting', 'Req 8b: Personal emergency service pack'], notes: 'Review home kit readiness before final sign-off.' },
      { id: 'lifesaving', name: 'Lifesaving', is_eagle: true, category: 'Aquatics & Safety', prerequisites: ['Req 1a: Second Class 5a–5d & First Class 6a, 6e', 'Req 2a: Current BSA Swimmer test'], notes: 'Coordinate pool session for reach/throw/row rescues.' },
      { id: 'personal-fitness', name: 'Personal Fitness', is_eagle: true, category: 'Health & Wellness', prerequisites: ['Req 1a–1b: Current medical & dental exam', 'Req 7–8: 12-week personal fitness program log'], notes: 'Check in every 4 weeks on Scout fitness logs.' },
      { id: 'communication', name: 'Communication', is_eagle: true, category: 'Leadership & Civic', prerequisites: ['Req 5: Attend a public meeting', 'Req 7: Write letter/blog/newsletter', 'Req 8: Plan & emcee a Court of Honor or campfire'], notes: 'Encourage Scouts to draft speech outline ahead of session.' },
      { id: 'family-life', name: 'Family Life', is_eagle: true, category: 'Home & Community', prerequisites: ['Req 3: 90-day home duties log', 'Req 4: Individual home project', 'Req 5: Family project', 'Req 6b: Hold family meeting'], notes: 'Ensure parent/guardian approval before starting project.' },
      { id: 'healthcare-professions', name: 'Healthcare Professions', is_eagle: false, category: 'Health & Wellness', prerequisites: ['Req 5: Interview a healthcare professional', 'Req 9: Community healthcare service exploration'], notes: 'Easy to connect with clinical experience and CCMA insights.' },
      { id: 'disabilities-awareness', name: 'Disabilities Awareness', is_eagle: false, category: 'Community & Citizenship', prerequisites: ['Req 2: Visit agency serving people with disabilities', 'Req 4: Accessibility visit at school or meeting place'], notes: 'Emphasize respectful people-first language and practical awareness.' },
      { id: 'athletics', name: 'Athletics', is_eagle: false, category: 'Sports & Fitness', prerequisites: ['Req 3: 4-month athletic activity log', 'Req 5: Participate in competitive athletic events'], notes: 'Pairs nicely with spring/fall youth sports seasons.' },
      { id: 'artificial-intelligence', name: 'Artificial Intelligence', is_eagle: false, category: 'STEM & Innovation', prerequisites: ['Req 2: Review AI concepts & responsible use', 'Req 5: Complete practical AI workflow project'], notes: 'Focus on verification, privacy, and honest academic use.' },
      { id: 'astronomy', name: 'Astronomy', is_eagle: false, category: 'STEM & Outdoor', prerequisites: ['Req 4c & 5b: Night sky observation log', 'Req 6b: Sketch Moon phases over 4+ days', 'Req 8: Visit planetarium or star party'], notes: 'Check clear-sky forecast for evening observation check-ins.' },
      { id: 'space-exploration', name: 'Space Exploration', is_eagle: false, category: 'STEM & Outdoor', prerequisites: ['Req 3: Build, launch, and recover model rocket', 'Req 5: Research historic & future space missions'], notes: 'Confirm safe launch field and model rocket safety code.' },
      { id: 'competitive-gaming', name: 'Competitive Gaming', is_eagle: false, category: 'Technology & Sportsmanship', prerequisites: ['Req 2: Personal Safety Awareness & healthy play plan', 'Req 5: Practice & sportsmanship reflection log'], notes: 'Highlight teamwork, communication, and screen-time balance.' },
      { id: 'geocaching', name: 'Geocaching', is_eagle: false, category: 'Outdoor Skills', prerequisites: ['Req 7: Find 3 geocaches with parent/buddy', 'Req 8: Participate in CITO or cache activity'], notes: 'Great fit for French Creek State Park / Hopewell trails.' },
      { id: 'journalism', name: 'Journalism', is_eagle: false, category: 'Communication & Arts', prerequisites: ['Req 2a/2b: Visit local newsroom or station', 'Req 4: Attend and report on a community event'], notes: 'Review fact-checking and interviewing basics.' },
      { id: 'music', name: 'Music', is_eagle: false, category: 'Communication & Arts', prerequisites: ['Req 3: Attend concert, interview musician, or perform', 'Req 4: Teach songs or lead musical group'], notes: 'Great tie-in for school band and marching band Scouts.' },
      { id: 'american-labor', name: 'American Labor', is_eagle: false, category: 'Citizenship & Heritage', prerequisites: ['Req 2: Visit labor site or interview representative', 'Req 5: Analyze current workplace/labor news'], notes: 'Discuss workplace safety, history, and PA industrial heritage.' },
      { id: 'truck-transportation', name: 'Truck Transportation', is_eagle: false, category: 'Trades & Logistics', prerequisites: ['Req 1: List major truck lines in community', 'Req 4: Visit truck terminal or distribution center'], notes: 'Discuss highway safety, logistics, and PA freight corridors.' },
    ],
    scoutProgress: [
      { id: uid(), badge_id: 'first-aid', scout_name: 'Mason K.', troop: 'Troop 595', status: 'Counseling', prereqs_done: ['Req 1: Demonstrate first aid knowledge'], notes: 'Bringing patrol first aid kit to Saturday morning check-in.', updated_at: nowIso },
      { id: uid(), badge_id: 'communication', scout_name: 'Aubree G.', troop: 'Troop 595G', status: 'Prereqs In Progress', prereqs_done: ['Req 5: Attend a public meeting'], notes: 'Drafting Court of Honor script for Req 8.', updated_at: nowIso },
      { id: uid(), badge_id: 'healthcare-professions', scout_name: 'Landon R.', troop: 'Troop 537', status: 'Blue Card Ready', prereqs_done: ['Req 5: Interview a healthcare professional', 'Req 9: Community healthcare service exploration'], notes: 'Completed interview notes; ready for final Scoutbook sign-off.', updated_at: nowIso },
      { id: uid(), badge_id: 'artificial-intelligence', scout_name: 'Nolan P.', troop: 'Troop 595', status: 'Counseling', prereqs_done: ['Req 2: Review AI concepts & responsible use'], notes: 'Working through prompt reliability comparison.', updated_at: nowIso },
    ],
    mbSessions: [
      { id: uid(), date: toIsoDate(nextMon), day_of_week: 1, start_time: '18:30', end_time: '19:30', scout_name: 'Nolan P.', badge_id: 'artificial-intelligence', format: 'Virtual', location_or_link: 'Zoom (Parent CC’d per Safeguarding Youth)', notes: 'Review Req 5 project demo and ethics discussion.', created_at: nowIso },
      { id: uid(), date: toIsoDate(nextSat), day_of_week: 6, start_time: '09:30', end_time: '11:00', scout_name: 'Mason K.', badge_id: 'first-aid', format: 'In-Person', location_or_link: 'Birdsboro Community Center — Room B', notes: 'Bandaging & splinting practical check-off with buddy/parent.', created_at: nowIso },
    ],
    councilEvents: [
      { id: uid(), title: 'Frontier District Roundtable', date: toIsoDate(nextWed), time: '19:00', location: 'Frontier District Gathering Hall', district: 'Frontier', role_tag: 'Roundtable Staff', notes: 'Monthly breakout prep: summer camp readiness & unit recharter updates.' },
      { id: uid(), title: 'Frontier Unit Commissioner Monthly Touchbase', date: toIsoDate(addDays(nextTue, 7)), time: '18:30', location: 'Virtual / District Office', district: 'Frontier', role_tag: 'Unit Commissioner', notes: 'Review unit service visits and Journey to Excellence check-ins.' },
      { id: uid(), title: 'Frontier District Spring Camporee Planning', date: toIsoDate(addDays(nextSat, 7)), time: '08:30', location: 'Hawk Mountain Scout Reservation', district: 'Frontier', role_tag: 'Unit Commissioner', notes: 'Station assignments and Merit Badge counselor availability.' },
      { id: uid(), title: 'Cacoosing District Advancement Committee', date: toIsoDate(addDays(today, 5)), time: '19:00', location: 'Wyomissing Scout Center', district: 'Cacoosing', role_tag: 'Council Calendar', notes: 'Cacoosing District Eagle Board scheduling.' },
      { id: uid(), title: 'Appalachian District Klondike Wrap-Up', date: toIsoDate(addDays(today, 9)), time: '18:30', location: 'Schuylkill Haven', district: 'Appalachian', role_tag: 'Council Calendar', notes: 'After-action notes for Appalachian units.' },
      { id: uid(), title: 'Blue Mountain District Conservation Workday', date: toIsoDate(addDays(today, 12)), time: '09:00', location: 'Blue Mountain Trailhead', district: 'Blue Mountain', role_tag: 'Council Calendar', notes: 'Trail clearing project outside Frontier District.' },
    ],
    clinics: [
      { id: 'douglassville', name: 'Douglassville', address: '258 Benjamin Franklin Hwy E, Douglassville, PA', one_way_miles: 3.5, est_drive_minutes: 10, route_note: 'US-422 E — closest home clinic' },
      { id: 'exeter', name: 'Exeter', address: '6 Hearthstone Ct, Suite 200, Reading, PA 19606', one_way_miles: 8.2, est_drive_minutes: 16, route_note: 'US-422 W toward Exeter Twp' },
      { id: 'pottstown', name: 'Pottstown', address: '1603 E High St, Pottstown, PA 19464', one_way_miles: 10.4, est_drive_minutes: 18, route_note: 'US-422 E to High St' },
      { id: 'wyomissing', name: 'Wyomissing', address: '1150 Berkshire Blvd, Wyomissing, PA 19610', one_way_miles: 14.5, est_drive_minutes: 24, route_note: 'US-422 W through Reading bypass' },
      { id: 'kutztown', name: 'Kutztown', address: '15050 Kutztown Rd, Kutztown, PA 19530', one_way_miles: 23.0, est_drive_minutes: 34, route_note: 'PA-662 N to US-222 N' },
      { id: 'macungie', name: 'Macungie', address: '3369 PA-100, Macungie, PA 18062', one_way_miles: 28.5, est_drive_minutes: 42, route_note: 'PA-562 E to PA-100 N' },
      { id: 'lancaster', name: 'Lancaster', address: '2110 Harrisburg Pike, Lancaster, PA 17601', one_way_miles: 36.0, est_drive_minutes: 48, route_note: 'US-222 S to PA-283 W' },
      { id: 'schnecksville', name: 'Schnecksville', address: '4949 PA-873, Schnecksville, PA 18078', one_way_miles: 41.5, est_drive_minutes: 56, route_note: 'PA-100 N to PA-309 N' },
      { id: 'hanover', name: 'Hanover', address: '250 Fame Ave, Hanover, PA 17331', one_way_miles: 72.0, est_drive_minutes: 86, route_note: 'US-222 S to US-30 W & PA-116' },
      { id: 'lewisburg', name: 'Lewisburg', address: '132 Reitz Blvd, Lewisburg, PA 17837', one_way_miles: 92.0, est_drive_minutes: 106, route_note: 'I-78 W to PA-61 N / US-15 N' },
    ],
    vehicles: [
      { id: 'kia-2023', name: 'My 2023 Kia Soul', owner: 'Me', year: 2023, make_model: 'Kia Soul', odometer: 38420, last_oil_odometer: 34800, oil_interval_miles: 5000, last_tire_odometer: 33500, tire_interval_miles: 7500, inspection_due: '2027-04', notes: 'Primary Travel CCMA commuter — full synthetic 0W-20 every 5,000 miles.' },
      { id: 'kia-2016', name: "Alyssa's 2016 Kia Soul", owner: 'Alyssa', year: 2016, make_model: 'Kia Soul', odometer: 94150, last_oil_odometer: 90200, oil_interval_miles: 5000, last_tire_odometer: 88000, tire_interval_miles: 7500, inspection_due: '2027-06', notes: 'Check wiper blades & cabin air filter at next oil service.' },
    ],
    serviceLogs: [
      { id: uid(), vehicle_id: 'kia-2023', date: toIsoDate(addDays(today, -45)), service_type: 'Oil & Filter Change', odometer: 34800, notes: 'Full synthetic 0W-20 + fluids topped off.' },
      { id: uid(), vehicle_id: 'kia-2023', date: toIsoDate(addDays(today, -65)), service_type: 'Tire Rotation', odometer: 33500, notes: 'Tread depth even across all 4 tires.' },
      { id: uid(), vehicle_id: 'kia-2016', date: toIsoDate(addDays(today, -50)), service_type: 'Oil & Filter Change', odometer: 90200, notes: 'Standard 5,000-mile service & battery check.' },
    ],
    shifts: [
      { id: uid(), date: toIsoDate(nextMon), clinic_id: 'exeter', start_time: '08:00', end_time: '16:30', buffer_minutes: 15, vehicle_id: 'kia-2023', round_trip_miles: 16.4, leave_by: computeLeaveByLocal('08:00', 16, 15), mileage_applied: false, notes: 'Mohs & general derm clinic support' },
      { id: uid(), date: toIsoDate(nextTue), clinic_id: 'wyomissing', start_time: '07:45', end_time: '16:15', buffer_minutes: 15, vehicle_id: 'kia-2023', round_trip_miles: 29.0, leave_by: computeLeaveByLocal('07:45', 24, 15), mileage_applied: false, notes: 'Morning rooming rotation' },
      { id: uid(), date: toIsoDate(nextWed), clinic_id: 'douglassville', start_time: '08:00', end_time: '16:00', buffer_minutes: 15, vehicle_id: 'kia-2023', round_trip_miles: 7.0, leave_by: computeLeaveByLocal('08:00', 10, 15), mileage_applied: false, notes: 'Close to home before Frontier Roundtable' },
      { id: uid(), date: toIsoDate(addDays(nextWed, 1)), clinic_id: 'macungie', start_time: '08:30', end_time: '17:00', buffer_minutes: 15, vehicle_id: 'kia-2023', round_trip_miles: 57.0, leave_by: computeLeaveByLocal('08:30', 42, 15), mileage_applied: false, notes: 'Pack dinner ahead for Scouts night' },
    ],
    familyItems: [
      { id: uid(), lane: 'alyssa', item_type: 'schedule', title: 'Sunday Family Dinner & Week Sync', subtag: 'Shared Plan', due_date: toIsoDate(nextSun), completed: false, notes: 'Review rotating clinic locations and kid rides for the week.', created_at: nowIso },
      { id: uid(), lane: 'alyssa', item_type: 'task', title: 'Confirm grocery pickup & meal prep list', subtag: 'Household', due_date: toIsoDate(addDays(today, 2)), completed: false, notes: 'Include quick snacks for Thursday Scouts night.', created_at: nowIso },
      { id: uid(), lane: 'aubree', item_type: 'task', title: 'Star Scout: Track 6-hour service project sign-off', subtag: 'Star Scout', due_date: toIsoDate(addDays(today, 10)), completed: false, notes: 'Verify Scoutmaster approval before logging hours.', created_at: nowIso },
      { id: uid(), lane: 'aubree', item_type: 'schedule', title: 'Softball winter hitting & fielding session', subtag: 'Softball', due_date: toIsoDate(nextSat), completed: false, notes: 'Pack batting helmet, glove, and water bottle.', created_at: nowIso },
      { id: uid(), lane: 'aubree', item_type: 'schedule', title: 'Marching Band rehearsal & music check', subtag: 'Marching Band', due_date: toIsoDate(nextTue), completed: false, notes: 'Check uniform garment bag and lyre/flip folder.', created_at: nowIso },
      { id: uid(), lane: 'chase', item_type: 'task', title: 'Scout Rank: Practice square knot, two half-hitches & taut-line', subtag: 'Scout Rank', due_date: toIsoDate(addDays(nextWed, 1)), completed: false, notes: 'Review Scout Oath, Law, Motto, and Slogan together.', created_at: nowIso },
      { id: uid(), lane: 'chase', item_type: 'schedule', title: 'Baseball indoor cage workout', subtag: 'Baseball', due_date: toIsoDate(nextSat), completed: false, notes: 'Bring turf shoes and batting gloves.', created_at: nowIso },
      { id: uid(), lane: 'chase', item_type: 'schedule', title: 'Youth football conditioning & flag drills', subtag: 'Football', due_date: toIsoDate(addDays(today, 6)), completed: false, notes: 'Check cleats and mouthguard.', created_at: nowIso },
      { id: uid(), lane: 'donna', item_type: 'task', title: 'Pick up groceries & pharmacy refill for Mom (Donna)', subtag: 'Errands', due_date: toIsoDate(addDays(today, 1)), completed: false, notes: 'Drop off on the way back from clinic shift.', created_at: nowIso },
      { id: uid(), lane: 'donna', item_type: 'task', title: 'Check furnace filter and porch light bulb at Mom’s house', subtag: 'Household Support', due_date: toIsoDate(nextSat), completed: false, notes: '16x25x1 filter size.', created_at: nowIso },
      { id: uid(), lane: 'danny', item_type: 'task', title: 'Sunday afternoon call with Danny (South Carolina)', subtag: 'Catch-Up', due_date: toIsoDate(nextSun), completed: false, notes: 'Share updates on Aubree, Chase, and Eagles game.', created_at: nowIso },
      { id: uid(), lane: 'football', item_type: 'schedule', title: 'BICYFL Scorekeeping Shift — Home Field Press Box', subtag: 'BICYFL Scorekeeping', due_date: toIsoDate(addDays(nextSat, 7)), completed: false, notes: 'Arrive 30 min prior to kickoff to test scoreboard horn & clock.', created_at: nowIso },
      { id: uid(), lane: 'football', item_type: 'note', title: 'Coaching Note: Emphasize pursuit angles & safe tackling progression', subtag: 'Youth Football', due_date: '', completed: false, notes: 'Keep station drills crisp (8 min per station) so every player gets reps.', created_at: nowIso },
    ],
    journalEntries: [
      { id: uid(), entry_date: toIsoDate(addDays(today, -3)), mode: 'morning', prompt_1: 'A quiet cup of coffee before heading out and a healthy family.', prompt_2: 'Stay ahead of rooming prep at Wyomissing and confirm Roundtable agenda.', prompt_3: 'Steady, present, and patient.', prompt_4: 'Pack lunch and refill water bottle twice during clinic hours.', prompt_5: 'Catching up with Alyssa and the kids at dinner.', updated_at: addDays(today, -3).toISOString() },
      { id: uid(), entry_date: toIsoDate(addDays(today, -2)), mode: 'evening', prompt_1: 'Smooth patient flow all afternoon and productive knot practice with Chase.', prompt_2: 'Traffic backed up on 422; leaving 10 minutes earlier took the pressure off.', prompt_3: 'Any minor clinic scheduling hiccups that are already resolved.', prompt_4: 'Supportive clinic coworkers and Aubree helping around the house.', prompt_5: 'Lay out clinic scrubs and Scout handbook tonight before bed.', updated_at: addDays(today, -2).toISOString() },
      { id: uid(), entry_date: toIsoDate(addDays(today, -1)), mode: 'morning', prompt_1: 'Clear roads on the morning commute and strong Frontier District volunteers.', prompt_2: 'Wrap up Douglassville shift smoothly and check in on Mom’s errand list.', prompt_3: 'Grounded, focused, and encouraging.', prompt_4: 'Take a 10-minute walk during lunch break.', prompt_5: 'Watching the Flyers game for a bit after everyone winds down.', updated_at: addDays(today, -1).toISOString() },
    ],
    downtimeGames: [
      { id: 'cfb26', title: 'College Football 26', mode_label: 'Dynasty Mode', team_name: 'Penn State Nittany Lions', season_label: 'Year 3 — Week 8', record: '6-1 (4-0 Big Ten)', notes: 'Top recruiting priority: 4-star PA offensive tackle & speedy slot WR. Need to shore up red-zone playcalling on 3rd & short.', updated_at: nowIso },
      { id: 'madden26', title: 'Madden 26', mode_label: 'Franchise Mode', team_name: 'Philadelphia Eagles', season_label: 'Season 2 — Week 11', record: '8-2 (1st NFC East)', notes: 'Draft board focus: edge rusher depth & swing tackle. Keep run/pass balance near 52/48 to protect late leads.', updated_at: nowIso },
    ],
    phillyTeams: [
      { id: 'phillies', name: 'Phillies', league: 'MLB', record: 'Offseason / Spring Prep', last_score: 'Last: 5-3 W', next_game: 'Spring Training — Clearwater', notes: 'Watch bullpen depth and top-of-the-order OBP heading into camp.', updated_at: nowIso },
      { id: 'eagles', name: 'Eagles', league: 'NFL', record: '11-3', last_score: 'Last: W 27-17', next_game: 'Sun 4:25 PM vs NFC East rival', notes: 'O-line controlling the trenches; watch third-down defense.', updated_at: nowIso },
      { id: 'sixers', name: 'Sixers', league: 'NBA', record: '16-11', last_score: 'Last: W 114-108', next_game: 'Fri 7:30 PM @ Home', notes: 'Second-unit scoring spark has been huge down the stretch.', updated_at: nowIso },
      { id: 'flyers', name: 'Flyers', league: 'NHL', record: '17-12-4', last_score: 'Last: OTW 3-2', next_game: 'Sat 7:00 PM vs Metro Div', notes: 'Penalty kill holding steady; young forwards bringing energy.', updated_at: nowIso },
    ],
  }
}

function readDb(): BootstrapData {
  try {
    const raw = localStorage.getItem(OFFLINE_DB_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as BootstrapData
      parsed.guardrails = GUARDRAILS
      return parsed
    }
  } catch {
    // recreate seed
  }
  const initial = createInitialData()
  writeDb(initial)
  return initial
}

function writeDb(db: BootstrapData): void {
  localStorage.setItem(OFFLINE_DB_KEY, JSON.stringify(db))
}

export const offlineStore = {
  bootstrap(): BootstrapData {
    return readDb()
  },

  saveSettings(patch: Record<string, string>) {
    const db = readDb()
    db.settings = { ...db.settings, ...patch }
    writeDb(db)
    return { ok: true, settings: db.settings }
  },

  createMbSession(payload: {
    date: string
    start_time: string
    end_time: string
    scout_name: string
    badge_id: string
    format: 'Virtual' | 'In-Person'
    location_or_link: string
    notes: string
  }): MbSession {
    const dow = getDayOfWeek(payload.date)
    const rule = GUARDRAILS[dow]
    if (!rule || !rule.allowed) {
      const err = new Error(rule?.reason || 'This day is locked for Merit Badge sessions.') as Error & {
        blocked?: boolean
        guardrail?: string
      }
      err.blocked = true
      err.guardrail = rule?.label || 'Locked Day'
      throw err
    }
    const db = readDb()
    const created: MbSession = {
      id: uid(),
      date: payload.date,
      day_of_week: dow,
      start_time: payload.start_time,
      end_time: payload.end_time,
      scout_name: payload.scout_name.trim(),
      badge_id: payload.badge_id,
      format: payload.format,
      location_or_link: payload.location_or_link.trim(),
      notes: payload.notes.trim(),
      created_at: new Date().toISOString(),
    }
    db.mbSessions.push(created)
    writeDb(db)
    return created
  },

  deleteMbSession(id: string) {
    const db = readDb()
    db.mbSessions = db.mbSessions.filter((s) => s.id !== id)
    writeDb(db)
    return { ok: true }
  },

  createScoutProgress(payload: {
    badge_id: string
    scout_name: string
    troop: string
    status: ScoutProgress['status']
    prereqs_done: string[]
    notes: string
  }): ScoutProgress {
    const db = readDb()
    const created: ScoutProgress = {
      id: uid(),
      ...payload,
      updated_at: new Date().toISOString(),
    }
    db.scoutProgress.unshift(created)
    writeDb(db)
    return created
  },

  updateScoutProgress(
    id: string,
    payload: Partial<Pick<ScoutProgress, 'status' | 'prereqs_done' | 'notes' | 'troop'>>
  ): ScoutProgress {
    const db = readDb()
    const idx = db.scoutProgress.findIndex((p) => p.id === id)
    if (idx < 0) throw new Error('Scout record not found')
    db.scoutProgress[idx] = {
      ...db.scoutProgress[idx],
      ...payload,
      updated_at: new Date().toISOString(),
    }
    writeDb(db)
    return db.scoutProgress[idx]
  },

  deleteScoutProgress(id: string) {
    const db = readDb()
    db.scoutProgress = db.scoutProgress.filter((p) => p.id !== id)
    writeDb(db)
    return { ok: true }
  },

  createCouncilEvent(payload: Omit<CouncilEvent, 'id'>): CouncilEvent {
    const db = readDb()
    const created: CouncilEvent = { id: uid(), ...payload }
    db.councilEvents.push(created)
    writeDb(db)
    return created
  },

  deleteCouncilEvent(id: string) {
    const db = readDb()
    db.councilEvents = db.councilEvents.filter((e) => e.id !== id)
    writeDb(db)
    return { ok: true }
  },

  createShift(payload: {
    date: string
    clinic_id: string
    start_time: string
    end_time: string
    buffer_minutes: number
    vehicle_id: string
    apply_mileage: boolean
    notes: string
  }): { shift: Shift; vehicles: Vehicle[] } {
    const db = readDb()
    const clinic = db.clinics.find((c) => c.id === payload.clinic_id) || db.clinics[0]
    const rt = Number((clinic.one_way_miles * 2).toFixed(1))
    const shift: Shift = {
      id: uid(),
      date: payload.date,
      clinic_id: clinic.id,
      start_time: payload.start_time,
      end_time: payload.end_time,
      buffer_minutes: payload.buffer_minutes,
      vehicle_id: payload.vehicle_id,
      round_trip_miles: rt,
      leave_by: computeLeaveByLocal(payload.start_time, clinic.est_drive_minutes, payload.buffer_minutes),
      mileage_applied: payload.apply_mileage,
      notes: payload.notes,
    }
    if (payload.apply_mileage) {
      db.vehicles = db.vehicles.map((v) =>
        v.id === payload.vehicle_id ? { ...v, odometer: v.odometer + Math.round(rt) } : v
      )
    }
    db.shifts.unshift(shift)
    writeDb(db)
    return { shift, vehicles: db.vehicles }
  },

  applyShiftMileage(id: string): { shift: Shift; vehicles: Vehicle[] } {
    const db = readDb()
    const shift = db.shifts.find((s) => s.id === id)
    if (!shift) throw new Error('Shift not found')
    if (!shift.mileage_applied) {
      shift.mileage_applied = true
      db.vehicles = db.vehicles.map((v) =>
        v.id === shift.vehicle_id
          ? { ...v, odometer: v.odometer + Math.round(shift.round_trip_miles) }
          : v
      )
    }
    writeDb(db)
    return { shift, vehicles: db.vehicles }
  },

  deleteShift(id: string) {
    const db = readDb()
    db.shifts = db.shifts.filter((s) => s.id !== id)
    writeDb(db)
    return { ok: true }
  },

  updateVehicle(id: string, payload: Partial<Vehicle>): Vehicle {
    const db = readDb()
    const idx = db.vehicles.findIndex((v) => v.id === id)
    if (idx < 0) throw new Error('Vehicle not found')
    db.vehicles[idx] = { ...db.vehicles[idx], ...payload }
    writeDb(db)
    return db.vehicles[idx]
  },

  addServiceLog(payload: {
    vehicle_id: string
    date: string
    service_type: string
    odometer: number
    notes: string
  }): { log: ServiceLog; vehicles: Vehicle[] } {
    const db = readDb()
    const log: ServiceLog = { id: uid(), ...payload }
    db.serviceLogs.unshift(log)
    db.vehicles = db.vehicles.map((v) => {
      if (v.id !== payload.vehicle_id) return v
      return {
        ...v,
        odometer: Math.max(v.odometer, payload.odometer),
        last_oil_odometer: payload.service_type.toLowerCase().includes('oil')
          ? payload.odometer
          : v.last_oil_odometer,
        last_tire_odometer: payload.service_type.toLowerCase().includes('tire')
          ? payload.odometer
          : v.last_tire_odometer,
      }
    })
    writeDb(db)
    return { log, vehicles: db.vehicles }
  },

  createFamilyItem(payload: {
    lane: FamilyItem['lane']
    item_type: FamilyItem['item_type']
    title: string
    subtag: string
    due_date: string
    notes: string
  }): FamilyItem {
    const db = readDb()
    const created: FamilyItem = {
      id: uid(),
      ...payload,
      completed: false,
      created_at: new Date().toISOString(),
    }
    db.familyItems.unshift(created)
    writeDb(db)
    return created
  },

  updateFamilyItem(id: string, payload: Partial<FamilyItem>): FamilyItem {
    const db = readDb()
    const idx = db.familyItems.findIndex((f) => f.id === id)
    if (idx < 0) throw new Error('Family item not found')
    db.familyItems[idx] = { ...db.familyItems[idx], ...payload }
    writeDb(db)
    return db.familyItems[idx]
  },

  deleteFamilyItem(id: string) {
    const db = readDb()
    db.familyItems = db.familyItems.filter((f) => f.id !== id)
    writeDb(db)
    return { ok: true }
  },

  saveJournalEntry(payload: {
    entry_date: string
    mode: 'morning' | 'evening'
    prompt_1: string
    prompt_2: string
    prompt_3: string
    prompt_4: string
    prompt_5: string
  }): JournalEntry {
    const db = readDb()
    const idx = db.journalEntries.findIndex(
      (e) => e.entry_date === payload.entry_date && e.mode === payload.mode
    )
    const nowIso = new Date().toISOString()
    if (idx >= 0) {
      db.journalEntries[idx] = { ...db.journalEntries[idx], ...payload, updated_at: nowIso }
      writeDb(db)
      return db.journalEntries[idx]
    }
    const created: JournalEntry = { id: uid(), ...payload, updated_at: nowIso }
    db.journalEntries.unshift(created)
    writeDb(db)
    return created
  },

  deleteJournalEntry(id: string) {
    const db = readDb()
    db.journalEntries = db.journalEntries.filter((e) => e.id !== id)
    writeDb(db)
    return { ok: true }
  },

  updateDowntimeGame(
    id: string,
    payload: Partial<Pick<DowntimeGame, 'team_name' | 'season_label' | 'record' | 'notes'>>
  ): DowntimeGame {
    const db = readDb()
    const idx = db.downtimeGames.findIndex((g) => g.id === id)
    if (idx < 0) throw new Error('Game not found')
    db.downtimeGames[idx] = {
      ...db.downtimeGames[idx],
      ...payload,
      updated_at: new Date().toISOString(),
    }
    writeDb(db)
    return db.downtimeGames[idx]
  },

  updatePhillyTeam(
    id: string,
    payload: Partial<Pick<PhillyTeam, 'record' | 'last_score' | 'next_game' | 'notes'>>
  ): PhillyTeam {
    const db = readDb()
    const idx = db.phillyTeams.findIndex((t) => t.id === id)
    if (idx < 0) throw new Error('Team not found')
    db.phillyTeams[idx] = {
      ...db.phillyTeams[idx],
      ...payload,
      updated_at: new Date().toISOString(),
    }
    writeDb(db)
    return db.phillyTeams[idx]
  },

  mergeUniversalSync(incoming: Partial<BootstrapData>): BootstrapData {
    const db = readDb()
    const mergeById = <T extends { id: string }>(current: T[], next?: T[]): T[] => {
      if (!Array.isArray(next) || next.length === 0) return current
      const map = new Map<string, T>()
      for (const item of current) map.set(item.id, item)
      for (const item of next) if (item?.id) map.set(item.id, { ...(map.get(item.id) || ({} as T)), ...item })
      return Array.from(map.values())
    }

    if (incoming.settings) db.settings = { ...db.settings, ...incoming.settings }
    db.mbSessions = mergeById(db.mbSessions, incoming.mbSessions)
    db.scoutProgress = mergeById(db.scoutProgress, incoming.scoutProgress)
    db.councilEvents = mergeById(db.councilEvents, incoming.councilEvents)
    db.shifts = mergeById(db.shifts, incoming.shifts)
    db.vehicles = mergeById(db.vehicles, incoming.vehicles)
    db.serviceLogs = mergeById(db.serviceLogs, incoming.serviceLogs)
    db.familyItems = mergeById(db.familyItems, incoming.familyItems)
    db.downtimeGames = mergeById(db.downtimeGames, incoming.downtimeGames)
    db.phillyTeams = mergeById(db.phillyTeams, incoming.phillyTeams)

    if (Array.isArray(incoming.journalEntries)) {
      for (const j of incoming.journalEntries) {
        if (!j?.entry_date || !j?.mode) continue
        const idx = db.journalEntries.findIndex(
          (x) => x.entry_date === j.entry_date && x.mode === j.mode
        )
        if (idx >= 0) db.journalEntries[idx] = { ...db.journalEntries[idx], ...j }
        else db.journalEntries.unshift({ ...j, id: j.id || uid(), updated_at: j.updated_at || new Date().toISOString() })
      }
    }

    writeDb(db)
    return db
  },
}
