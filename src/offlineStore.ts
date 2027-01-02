import type {
  BootstrapData,
  ClinicPlaybook,
  CommissionerLog,
  CouncilEvent,
  CredentialItem,
  DowntimeGame,
  FamilyItem,
  GuardrailRule,
  JournalEntry,
  MbSession,
  PhillyTeam,
  ScoutProgress,
  ServiceLog,
  Shift,
  TimeEntry,
  Vehicle,
} from './types'
import { isCouncilEventInPurview, USER_ADDED_COUNCIL_PREFIX } from './utils/calendarPurview'
import { computeLeaveByLocal, getDayOfWeek, todayIso } from './utils/date'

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

function uid(): string {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `id-${Math.random().toString(36).slice(2)}-${Date.now()}`
}

function createInitialData(): BootstrapData {
  const today = new Date()
  const nowIso = today.toISOString()

  return {
    settings: {
      theme: 'light',
      frontierFilterMode: 'dim',
      activeVehicleId: 'kia-2023',
      autoSyncToGoogleCalendar: 'false',
      autopilotImportEnabled: 'false',
      autopilotMileageEnabled: 'false',
      autopilotRoutinesEnabled: 'false',
      cleanSlateManualFirst_v310: 'true',
      ratesLocked_v311: 'true',
      ccmaHourlyRateUsd: '21.96',
      hourlyPayRate: '21.96',
      reimbRatePerMile: '0.76',
      dannyLastContact: '',
      dannyCadenceDays: '7',
      dannyNotes: '',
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
    scoutProgress: [],
    mbSessions: [],
    councilEvents: [],
    clinics: ALL_CLINICS,
    vehicles: [
      { id: 'kia-2023', name: 'My 2023 Kia Soul', owner: 'Me', year: 2023, make_model: 'Kia Soul', odometer: 0, last_oil_odometer: 0, oil_interval_miles: 5000, last_tire_odometer: 0, tire_interval_miles: 7500, inspection_due: '', notes: 'Enter your current dashboard mileage to track oil & tire intervals.' },
      { id: 'kia-2016', name: "Alyssa's 2016 Kia Soul", owner: 'Alyssa', year: 2016, make_model: 'Kia Soul', odometer: 0, last_oil_odometer: 0, oil_interval_miles: 5000, last_tire_odometer: 0, tire_interval_miles: 7500, inspection_due: '', notes: 'Enter current dashboard mileage to track oil & tire intervals.' },
    ],
    serviceLogs: [],
    shifts: [],
    familyItems: [],
    journalEntries: [],
    downtimeGames: [
      { id: 'cfb26', title: 'College Football 27', mode_label: 'Dynasty Mode', team_name: 'Penn State Nittany Lions', season_label: 'Year 1 — Week 1', record: '0-0', notes: 'Dynasty recruiting, money-play call sheet & gameplan scratchpad.', updated_at: nowIso },
      { id: 'madden26', title: 'Madden 27', mode_label: 'Franchise Mode', team_name: 'Philadelphia Eagles', season_label: 'Season 1 — Week 1', record: '0-0', notes: 'Franchise roster, play-call sheet & draft board scratchpad.', updated_at: nowIso },
    ],
    phillyTeams: [
      { id: 'phillies', name: 'Phillies', league: 'MLB', record: '—', last_score: 'Tap Live Sync', next_game: 'Upcoming', notes: 'Phillies notes & pitching watch.', updated_at: nowIso },
      { id: 'eagles', name: 'Eagles', league: 'NFL', record: '—', last_score: 'Tap Live Sync', next_game: 'Upcoming', notes: 'Eagles notes & gameplan watch.', updated_at: nowIso },
      { id: 'sixers', name: 'Sixers', league: 'NBA', record: '—', last_score: 'Tap Live Sync', next_game: 'Upcoming', notes: 'Sixers notes & rotation watch.', updated_at: nowIso },
      { id: 'flyers', name: 'Flyers', league: 'NHL', record: '—', last_score: 'Tap Live Sync', next_game: 'Upcoming', notes: 'Flyers notes & lineup watch.', updated_at: nowIso },
    ],
    timeEntries: [],
    clinicPlaybooks: [],
    credentials: DEFAULT_CREDENTIALS,
    commissionerLogs: [],
  }
}

export const DEFAULT_CREDENTIALS: CredentialItem[] = [
  {
    id: 'cred-ccma',
    title: 'CCMA Certification (NHA)',
    category: 'Clinical',
    credential_number: '',
    expiration_date: '',
    ceu_earned: 0,
    ceu_target: 10,
    reference_url: '',
    notes: 'Track renewal date & 10.0 continuing education (CEU) credits per 2-year cycle.',
  },
  {
    id: 'cred-bls',
    title: 'BLS / CPR Healthcare Provider',
    category: 'Clinical',
    credential_number: '',
    expiration_date: '',
    ceu_earned: 0,
    ceu_target: 0,
    reference_url: '',
    notes: '2-year CPR / AED renewal card.',
  },
  {
    id: 'cred-ypt',
    title: 'Scouting America Youth Protection (YPT)',
    category: 'Scouting',
    credential_number: '',
    expiration_date: '',
    ceu_earned: 0,
    ceu_target: 0,
    reference_url: '',
    notes: 'Required current YPT for Merit Badge Counselor & Frontier District Unit Commissioner.',
  },
  {
    id: 'cred-pa-clearances',
    title: 'PA Child Abuse & State Clearances',
    category: 'Scouting',
    credential_number: '',
    expiration_date: '',
    ceu_earned: 0,
    ceu_target: 0,
    reference_url: '',
    notes: 'PA volunteer / clinical background clearances.',
  },
]

export const ALL_CLINICS = [
  // Pennsylvania (40 Clinics)
  { id: 'douglassville', name: 'Douglassville (Birdsboro)', address: '258 Benjamin Franklin Hwy E, Birdsboro, PA 19508', one_way_miles: 3.5, est_drive_minutes: 10, route_note: 'US-422 E — closest home clinic' },
  { id: 'exeter', name: 'Exeter (Reading)', address: '6 Hearthstone Ct, Ste 200, Reading, PA 19606', one_way_miles: 8.2, est_drive_minutes: 16, route_note: 'US-422 W toward Exeter Twp' },
  { id: 'pottstown', name: 'Pottstown', address: '2093 E High St, Pottstown, PA 19464', one_way_miles: 10.4, est_drive_minutes: 18, route_note: 'US-422 E to E High St' },
  { id: 'wyomissing', name: 'Wyomissing', address: '1134 Penn Ave, Wyomissing, PA 19610', one_way_miles: 14.5, est_drive_minutes: 24, route_note: 'US-422 W through Reading bypass' },
  { id: 'west-lawn', name: 'West Lawn', address: '2128 Penn Ave, West Lawn, PA 19609', one_way_miles: 16.2, est_drive_minutes: 26, route_note: 'US-422 W to Penn Ave' },
  { id: 'exton', name: 'Exton', address: '662 Wharton Blvd, Exton, PA 19341', one_way_miles: 21.5, est_drive_minutes: 32, route_note: 'PA-345 S / PA-100 S to Wharton Blvd' },
  { id: 'oaks', name: 'Oaks', address: '400 Cresson Blvd, Ste 320, Oaks, PA 19456', one_way_miles: 22.4, est_drive_minutes: 29, route_note: 'US-422 E to Oaks exit' },
  { id: 'kutztown', name: 'Kutztown', address: '15050 Kutztown Rd, 1st Fl, Kutztown, PA 19530', one_way_miles: 23.0, est_drive_minutes: 34, route_note: 'PA-662 N to US-222 N' },
  { id: 'king-of-prussia', name: 'King of Prussia', address: '200 Mall Blvd, King of Prussia, PA 19406', one_way_miles: 28.0, est_drive_minutes: 36, route_note: 'US-422 E to Mall Blvd' },
  { id: 'west-chester', name: 'West Chester', address: '606 E Marshall St, Ste 107, West Chester, PA 19380', one_way_miles: 28.2, est_drive_minutes: 40, route_note: 'PA-100 S to E Marshall St' },
  { id: 'macungie', name: 'Macungie', address: '3760 Brookside Rd, Macungie, PA 18062', one_way_miles: 28.5, est_drive_minutes: 42, route_note: 'PA-562 E / PA-100 N to Brookside Rd' },
  { id: 'lansdale', name: 'Lansdale', address: '1709 Broad St, Lansdale, PA 19446', one_way_miles: 33.5, est_drive_minutes: 46, route_note: 'US-422 E to PA-113 N / Broad St' },
  { id: 'plymouth-meeting', name: 'Plymouth Meeting', address: '633 W Germantown Pike, Ste 103, Plymouth Meeting, PA 19462', one_way_miles: 34.8, est_drive_minutes: 44, route_note: 'US-422 E to I-76 E / I-476 N' },
  { id: 'lancaster', name: 'Lancaster', address: '150 Farmington Ln, Ste 4, Lancaster, PA 17601', one_way_miles: 36.0, est_drive_minutes: 48, route_note: 'US-222 S to US-30 W / Rohrerstown Rd' },
  { id: 'bryn-mawr', name: 'Bryn Mawr', address: '945 E Haverford Rd, Ste B, Bryn Mawr, PA 19010', one_way_miles: 37.0, est_drive_minutes: 48, route_note: 'US-422 E to I-76 E & I-476 S' },
  { id: 'roxborough', name: 'Roxborough (Phila.)', address: '525 Jamestown St, Ste 205, Philadelphia, PA 19128', one_way_miles: 38.6, est_drive_minutes: 50, route_note: 'US-422 E to I-76 E (Green Ln / Ridge Ave)' },
  { id: 'whitehall', name: 'Whitehall', address: '3360 MacArthur Rd, Whitehall, PA 18052', one_way_miles: 39.8, est_drive_minutes: 52, route_note: 'PA-100 N to US-22 E & PA-145 N' },
  { id: 'schnecksville', name: 'Schnecksville', address: '4110 Independence Dr, Ste 300, Schnecksville, PA 18078', one_way_miles: 41.5, est_drive_minutes: 56, route_note: 'PA-100 N to PA-309 N' },
  { id: 'drexel-hill', name: 'Drexel Hill', address: '2217-2223 Garrett Rd, Drexel Hill, PA 19026', one_way_miles: 42.0, est_drive_minutes: 54, route_note: 'US-422 E to I-476 S & US-1 S' },
  { id: 'laurys-station', name: 'Laurys Station', address: '5649 Wynnewood Dr, Ste 202, Laurys Station, PA 18059', one_way_miles: 43.2, est_drive_minutes: 57, route_note: 'PA-100 N to US-22 E & PA-145 N' },
  { id: 'hatboro', name: 'Hatboro', address: '331 N York Rd, Ste C, Hatboro, PA 19040', one_way_miles: 44.5, est_drive_minutes: 56, route_note: 'US-422 E to I-276 E (Willow Grove exit)' },
  { id: 'annville', name: 'Annville', address: '742 E Main St, Annville, PA 17003', one_way_miles: 45.5, est_drive_minutes: 56, route_note: 'US-422 W through Lebanon to E Main St' },
  { id: 'ridley-park', name: 'Ridley Park', address: '1 Bartol Ave, Ste 103, Ridley Park, PA 19078', one_way_miles: 46.5, est_drive_minutes: 56, route_note: 'US-422 E to I-476 S (MacDade Blvd)' },
  { id: 'doylestown', name: 'Doylestown (Hyde Park)', address: '3900 Mechanicsville Rd, Bldg 500, Ste 512, Doylestown, PA 18902', one_way_miles: 47.5, est_drive_minutes: 62, route_note: 'PA-100 N / PA-663 E to PA-309 S & US-202 N' },
  { id: 'south-philly', name: 'South Philly (Phila.)', address: '1930 S Broad St, Ste 21, Philadelphia, PA 19145', one_way_miles: 48.0, est_drive_minutes: 60, route_note: 'US-422 E to I-76 E (S Broad St)' },
  { id: 'port-richmond', name: 'Port Richmond (Phila.)', address: '2310 E Allegheny Ave, Philadelphia, PA 19134', one_way_miles: 49.2, est_drive_minutes: 62, route_note: 'US-422 E to I-76 E & I-676 E / I-95 N' },
  { id: 'lexington-park', name: 'Lexington Park (Phila.)', address: '8001 Roosevelt Blvd, Ste 307, Philadelphia, PA 19152', one_way_miles: 52.0, est_drive_minutes: 64, route_note: 'US-422 E to I-276 E & US-1 S (Roosevelt Blvd)' },
  { id: 'nephi', name: 'Northeast Philly (NEPHI)', address: '9501 Roosevelt Blvd, Ste 508, Philadelphia, PA 19114', one_way_miles: 53.5, est_drive_minutes: 64, route_note: 'US-422 E to I-276 E & US-1 S' },
  { id: 'bensalem-bristol', name: 'Bensalem — Bristol Rd', address: '3101 Bristol Rd, Ste 4, Bensalem, PA 19020', one_way_miles: 54.8, est_drive_minutes: 63, route_note: 'US-422 E to I-276 E (Bensalem exit)' },
  { id: 'torresdale', name: 'Torresdale (Phila.)', address: '10800 Knights Rd, Ste 210, Philadelphia, PA 19114', one_way_miles: 55.6, est_drive_minutes: 66, route_note: 'US-422 E to I-276 E & Woodhaven Rd' },
  { id: 'bensalem-street', name: 'Bensalem — Street Rd', address: '1950 Street Rd, Ste 100, Bensalem, PA 19020', one_way_miles: 56.2, est_drive_minutes: 65, route_note: 'US-422 E to I-276 E to Street Rd E' },
  { id: 'newtown', name: 'Newtown', address: '509 Washington Ave, Newtown, PA 18940', one_way_miles: 58.5, est_drive_minutes: 70, route_note: 'US-422 E to I-276 E & PA-332 E' },
  { id: 'york-pine-grove', name: 'York — Pine Grove', address: '400 Pine Grove Commons, York, PA 17403', one_way_miles: 59.5, est_drive_minutes: 72, route_note: 'US-222 S to US-30 W & I-83 S' },
  { id: 'oxford-valley', name: 'Yardley — Oxford Valley', address: '385 Oxford Valley Rd, Bldg 400, Ste 420, Yardley, PA 19067', one_way_miles: 60.5, est_drive_minutes: 70, route_note: 'US-422 E to I-276 E & US-1 N' },
  { id: 'york-powder-mill', name: 'York — Powder Mill', address: '1936 Powder Mill Rd, York, PA 17402', one_way_miles: 61.0, est_drive_minutes: 74, route_note: 'US-222 S to US-30 W & I-83 S (Exit 14)' },
  { id: 'yardley-floral-vale', name: 'Yardley — Floral Vale', address: '209 Floral Vale Blvd, Yardley, PA 19067', one_way_miles: 62.0, est_drive_minutes: 72, route_note: 'US-422 E to I-276 E & I-295 E' },
  { id: 'hanover', name: 'Hanover', address: '250 Fame Ave, Ste 205, Hanover, PA 17331', one_way_miles: 72.0, est_drive_minutes: 86, route_note: 'US-222 S to US-30 W & PA-116' },
  { id: 'east-stroudsburg', name: 'East Stroudsburg', address: 'East Stroudsburg Clinic, East Stroudsburg, PA 18301', one_way_miles: 78.5, est_drive_minutes: 92, route_note: 'PA-100 N to US-22 E, PA-33 N & I-80 E' },
  { id: 'lewisburg', name: 'Lewisburg', address: '55 N 5th St, Lewisburg, PA 17837', one_way_miles: 92.0, est_drive_minutes: 106, route_note: 'I-78 W to PA-61 N / US-15 N' },
  { id: 'chambersburg', name: 'Chambersburg', address: '1942 Scotland Ave, Chambersburg, PA 17201', one_way_miles: 112.0, est_drive_minutes: 118, route_note: 'I-76 W (PA Turnpike) to I-81 S (Exit 17)' },

  // Delaware (7 Clinics)
  { id: 'hockessin-de', name: 'Hockessin (DE)', address: '6300 Limestone Rd, Ste A & B, Hockessin, DE 19707', one_way_miles: 43.5, est_drive_minutes: 58, route_note: 'PA-100 S / US-202 S to PA-41 S / DE-7 S' },
  { id: 'north-wilmington-de', name: 'North Wilmington (DE)', address: '3569 Silverside Rd, Ste C, Wilmington, DE 19810', one_way_miles: 44.0, est_drive_minutes: 56, route_note: 'PA-100 S to US-202 S into N Wilmington' },
  { id: 'newark-de', name: 'Newark (DE)', address: '774 Christiana Rd, Ste 107, Newark, DE 19713', one_way_miles: 52.5, est_drive_minutes: 68, route_note: 'PA-100 S / PA-82 S to DE-7 S & DE-273' },
  { id: 'middletown-de', name: 'Middletown (DE)', address: '212 Carter Dr, Ste A, Middletown, DE 19709', one_way_miles: 66.0, est_drive_minutes: 82, route_note: 'PA-10 S / US-1 S to DE-896 S / US-301 S' },
  { id: 'dover-governors-de', name: 'Dover — Governors Ave (DE)', address: '1058 S Governors Ave, Unit 101, Dover, DE 19904', one_way_miles: 91.0, est_drive_minutes: 108, route_note: 'US-202 S to I-95 S & DE-1 S to Dover' },
  { id: 'dover-wolf-creek-de', name: 'Dover — Wolf Creek (DE)', address: '95 Wolf Creek Blvd, Unit 1, Dover, DE 19901', one_way_miles: 92.5, est_drive_minutes: 110, route_note: 'US-202 S to I-95 S & DE-1 S (Exit 97)' },
  { id: 'lewes-de', name: 'Lewes (DE)', address: '353 Savannah Rd, Lewes, DE 19958', one_way_miles: 128.0, est_drive_minutes: 148, route_note: 'US-202 S to DE-1 S & US-9 E / Savannah Rd' },

  // Maryland (4 Clinics)
  { id: 'sparks-md', name: 'Sparks (MD)', address: '10 Fila Way, Ste 205, Sparks Glencoe, MD 21152', one_way_miles: 84.5, est_drive_minutes: 96, route_note: 'US-222 S to US-30 W & I-83 S into MD' },
  { id: 'westminster-md', name: 'Westminster (MD)', address: '535 Old Westminster Pike, Ste 100, Westminster, MD 21157', one_way_miles: 91.5, est_drive_minutes: 108, route_note: 'US-222 S to US-30 W, PA-94 S & MD-97 S' },
  { id: 'owings-mills-md', name: 'Owings Mills (MD)', address: '21 Crossroads Dr, Ste 255, Owings Mills, MD 21117', one_way_miles: 98.0, est_drive_minutes: 112, route_note: 'US-222 S to I-83 S, I-695 W & I-795 N' },
  { id: 'catonsville-md', name: 'Catonsville (MD)', address: '716 Maiden Choice Ln, Ste 305, Catonsville, MD 21228', one_way_miles: 106.0, est_drive_minutes: 118, route_note: 'US-222 S to I-83 S & I-695 W (Exit 12C)' },
].sort((a, b) => a.one_way_miles - b.one_way_miles)

const UNKNOWN_DEMO_NAMES = new Set(['Mason K.', 'Landon R.', 'Nolan P.'])

function readDb(): BootstrapData {
  try {
    const raw = localStorage.getItem(OFFLINE_DB_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as BootstrapData
      parsed.guardrails = GUARDRAILS
      // Always refresh full 51-location clinic directory while preserving all user shifts & logs
      parsed.clinics = ALL_CLINICS
      parsed.timeEntries = Array.isArray(parsed.timeEntries) ? parsed.timeEntries : []
      parsed.clinicPlaybooks = Array.isArray(parsed.clinicPlaybooks) ? parsed.clinicPlaybooks : []
      parsed.credentials =
        Array.isArray(parsed.credentials) && parsed.credentials.length > 0
          ? parsed.credentials
          : DEFAULT_CREDENTIALS
      parsed.commissionerLogs = Array.isArray(parsed.commissionerLogs) ? parsed.commissionerLogs : []
      if (parsed.settings?.purgedDemoUnknownNames_v180 !== 'true') {
        parsed.scoutProgress = (parsed.scoutProgress || []).filter(
          (p) => !UNKNOWN_DEMO_NAMES.has(p.scout_name) && p.troop !== 'Troop 595G'
        )
        parsed.mbSessions = (parsed.mbSessions || []).filter(
          (s) => !UNKNOWN_DEMO_NAMES.has(s.scout_name)
        )
        parsed.settings = { ...(parsed.settings || {}), purgedDemoUnknownNames_v180: 'true' }
        writeDb(parsed)
      }
      if (parsed.settings?.cleanSlateManualFirst_v310 !== 'true') {
        parsed.shifts = (parsed.shifts || []).filter(
          (s) =>
            !String(s.notes || '').includes('Auto-imported from Google Calendar') &&
            !String(s.notes || '').includes('Auto-detected from Gmail')
        )
        parsed.mbSessions = (parsed.mbSessions || []).filter(
          (m) => !String(m.notes || '').includes('Auto-imported from Google Calendar')
        )
        parsed.councilEvents = (parsed.councilEvents || []).filter(
          (c) =>
            !String(c.notes || '').includes('Auto-imported from Google Calendar') &&
            !String(c.notes || '').includes('Auto-scheduled') &&
            c.notes !== 'Monthly Frontier District Roundtable.'
        )
        parsed.familyItems = (parsed.familyItems || []).filter(
          (f) =>
            f.subtag !== 'Auto-Routine' &&
            !String(f.notes || '').includes('Auto-imported from Google Calendar')
        )
        const sLogs = parsed.serviceLogs || []
        parsed.vehicles = (parsed.vehicles || []).map((v) => {
          const hasUserLog = sLogs.some((l) => l.vehicle_id === v.id)
          const isSeed2023 = v.id === 'kia-2023' && v.last_oil_odometer === 34800 && v.last_tire_odometer === 33500
          const isSeed2016 = v.id === 'kia-2016' && v.last_oil_odometer === 90200 && v.last_tire_odometer === 88000
          if (!hasUserLog && (isSeed2023 || isSeed2016)) {
            return {
              ...v,
              odometer: 0,
              last_oil_odometer: 0,
              last_tire_odometer: 0,
              inspection_due: '',
            }
          }
          return v
        })
        const nextSettings: Record<string, string> = {
          ...(parsed.settings || {}),
          autoSyncToGoogleCalendar: 'false',
          autopilotImportEnabled: 'false',
          autopilotMileageEnabled: 'false',
          autopilotRoutinesEnabled: 'false',
          cleanSlateManualFirst_v310: 'true',
        }
        if (String(nextSettings.dannyNotes || '').startsWith('Catch up with Danny in South Carolina')) {
          nextSettings.dannyLastContact = ''
          nextSettings.dannyNotes = ''
        }
        parsed.settings = nextSettings
        writeDb(parsed)
      }
      if (parsed.settings?.ratesLocked_v311 !== 'true') {
        parsed.settings = {
          ...(parsed.settings || {}),
          ccmaHourlyRateUsd: '21.96',
          hourlyPayRate: '21.96',
          reimbRatePerMile: '0.76',
          ratesLocked_v311: 'true',
        }
        writeDb(parsed)
      }
      if (parsed.settings?.purgedOutOfPurviewCouncil_v611 !== 'true') {
        parsed.councilEvents = (parsed.councilEvents || []).filter((c) => isCouncilEventInPurview(c))
        parsed.settings = {
          ...(parsed.settings || {}),
          purgedOutOfPurviewCouncil_v611: 'true',
        }
        writeDb(parsed)
      } else {
        parsed.councilEvents = (parsed.councilEvents || []).filter((c) => isCouncilEventInPurview(c))
      }
      if (parsed.settings?.upgradedFootball27_v651 !== 'true') {
        parsed.downtimeGames = (parsed.downtimeGames || []).map((g) => {
          if (g.id === 'cfb26') return { ...g, title: 'College Football 27' }
          if (g.id === 'madden26') return { ...g, title: 'Madden 27' }
          return g
        })
        parsed.settings = {
          ...(parsed.settings || {}),
          upgradedFootball27_v651: 'true',
        }
        writeDb(parsed)
      }
      if (parsed.settings?.kia2023ComplianceSeeded_v550 !== 'true') {
        parsed.vehicles = (parsed.vehicles || []).map((v) =>
          v.id === 'kia-2023' && !v.inspection_due
            ? { ...v, inspection_due: '2027-10' }
            : v
        )
        const existingRaw = String(parsed.settings?.v53PaKiaCompliance || '')
        const otherRows = existingRaw
          .split(';;')
          .filter((r) => r && !r.startsWith('kia-2023|'))
        const kia2023Row = [
          'kia-2023',
          '2027-10',
          '2027-09',
          '310',
          '2026-10-09',
          '2027-09-30',
          'State Farm (Monthly)',
          '2026-08-28',
          '2027-02-28',
          '',
        ].join('|')
        parsed.settings = {
          ...(parsed.settings || {}),
          v53PaKiaCompliance: [kia2023Row, ...otherRows].join(';;'),
          kia2023ComplianceSeeded_v550: 'true',
        }
        writeDb(parsed)
      }
      return parsed
    }
  } catch {
    // recreate seed
  }
  const initial = createInitialData()
  initial.settings.purgedDemoUnknownNames_v180 = 'true'
  initial.settings.cleanSlateManualFirst_v310 = 'true'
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
    payload: Partial<Pick<ScoutProgress, 'scout_name' | 'status' | 'prereqs_done' | 'notes' | 'troop'>>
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
    const created: CouncilEvent = { id: `${USER_ADDED_COUNCIL_PREFIX}${uid()}`, ...payload }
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
    round_trip_miles?: number
    apply_mileage: boolean
    notes: string
  }): { shift: Shift; vehicles: Vehicle[] } {
    const db = readDb()
    const clinic = db.clinics.find((c) => c.id === payload.clinic_id) || db.clinics[0]
    const defaultRt = Number((clinic.one_way_miles * 2).toFixed(1))
    const rt =
      typeof payload.round_trip_miles === 'number' && !Number.isNaN(payload.round_trip_miles) && payload.round_trip_miles >= 0
        ? Number(payload.round_trip_miles.toFixed(1))
        : defaultRt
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

  updateShift(
    id: string,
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
  ): { shift: Shift; vehicles: Vehicle[] } {
    const db = readDb()
    const idx = db.shifts.findIndex((s) => s.id === id)
    if (idx < 0) throw new Error('Shift not found')
    const oldShift = db.shifts[idx]
    const clinic = db.clinics.find((c) => c.id === payload.clinic_id) || db.clinics[0]
    const defaultRt = Number((clinic.one_way_miles * 2).toFixed(1))
    const finalRt =
      typeof payload.round_trip_miles === 'number' && !Number.isNaN(payload.round_trip_miles) && payload.round_trip_miles >= 0
        ? Number(payload.round_trip_miles.toFixed(1))
        : defaultRt

    // Reconcile Kia Soul odometer delta cleanly
    const deltas: Record<string, number> = {}
    if (oldShift.mileage_applied && oldShift.vehicle_id) {
      deltas[oldShift.vehicle_id] = (deltas[oldShift.vehicle_id] || 0) - Math.round(oldShift.round_trip_miles)
    }
    if (payload.mileage_applied && payload.vehicle_id) {
      deltas[payload.vehicle_id] = (deltas[payload.vehicle_id] || 0) + Math.round(finalRt)
    }
    db.vehicles = db.vehicles.map((v) => {
      const delta = deltas[v.id] || 0
      if (!delta) return v
      if (v.odometer <= 0 && delta < 0) return v
      return { ...v, odometer: Math.max(0, v.odometer + delta) }
    })

    const updated: Shift = {
      id,
      date: payload.date,
      clinic_id: clinic.id,
      start_time: payload.start_time,
      end_time: payload.end_time,
      buffer_minutes: payload.buffer_minutes,
      vehicle_id: payload.vehicle_id,
      round_trip_miles: finalRt,
      leave_by: computeLeaveByLocal(payload.start_time, clinic.est_drive_minutes, payload.buffer_minutes),
      mileage_applied: payload.mileage_applied,
      notes: payload.notes,
    }
    db.shifts[idx] = updated
    db.shifts.sort((a, b) => b.date.localeCompare(a.date))
    writeDb(db)
    return { shift: updated, vehicles: db.vehicles }
  },

  deleteShift(id: string) {
    const db = readDb()
    const existing = db.shifts.find((s) => s.id === id)
    if (existing && existing.mileage_applied) {
      db.vehicles = db.vehicles.map((v) =>
        v.id === existing.vehicle_id && v.odometer > 0
          ? { ...v, odometer: Math.max(0, v.odometer - Math.round(existing.round_trip_miles)) }
          : v
      )
    }
    db.shifts = db.shifts.filter((s) => s.id !== id)
    writeDb(db)
    return { ok: true, vehicles: db.vehicles }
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

  createTimeEntry(payload: Omit<TimeEntry, 'id'> & { id?: string }): TimeEntry {
    const db = readDb()
    const created: TimeEntry = {
      ...payload,
      id: payload.id || uid(),
    }
    db.timeEntries = [created, ...(db.timeEntries || []).filter((e) => e.id !== created.id)].sort(
      (a, b) =>
        b.date.localeCompare(a.date) ||
        (b.clock_in_epoch_ms || 0) - (a.clock_in_epoch_ms || 0) ||
        b.clock_in_time.localeCompare(a.clock_in_time)
    )
    writeDb(db)
    return created
  },

  updateTimeEntry(id: string, payload: Partial<TimeEntry>): TimeEntry {
    const db = readDb()
    const list = db.timeEntries || []
    const idx = list.findIndex((e) => e.id === id)
    if (idx < 0) throw new Error('Time entry not found')
    list[idx] = {
      ...list[idx],
      ...payload,
    }
    db.timeEntries = [...list].sort(
      (a, b) =>
        b.date.localeCompare(a.date) ||
        (b.clock_in_epoch_ms || 0) - (a.clock_in_epoch_ms || 0) ||
        b.clock_in_time.localeCompare(a.clock_in_time)
    )
    writeDb(db)
    return list[idx]
  },

  deleteTimeEntry(id: string) {
    const db = readDb()
    db.timeEntries = (db.timeEntries || []).filter((e) => e.id !== id)
    writeDb(db)
    return { ok: true }
  },

  saveClinicPlaybook(
    clinicId: string,
    payload: Omit<ClinicPlaybook, 'clinic_id' | 'updated_at_ms'>
  ): ClinicPlaybook {
    const db = readDb()
    const item: ClinicPlaybook = {
      clinic_id: clinicId,
      door_codes: (payload.door_codes || '').trim(),
      parking_note: (payload.parking_note || '').trim(),
      provider_prefs: (payload.provider_prefs || '').trim(),
      wifi_info: (payload.wifi_info || '').trim(),
      lunch_spot: (payload.lunch_spot || '').trim(),
      notes: (payload.notes || '').trim(),
      updated_at_ms: Date.now(),
    }
    const list = db.clinicPlaybooks || []
    const idx = list.findIndex((p) => p.clinic_id === clinicId)
    if (idx >= 0) list[idx] = item
    else list.push(item)
    db.clinicPlaybooks = [...list]
    writeDb(db)
    return item
  },

  saveCredential(payload: Omit<CredentialItem, 'id'> & { id?: string }): CredentialItem {
    const db = readDb()
    const item: CredentialItem = {
      id: payload.id || uid(),
      title: (payload.title || '').trim(),
      category: payload.category || 'Clinical',
      credential_number: (payload.credential_number || '').trim(),
      expiration_date: payload.expiration_date || '',
      ceu_earned: Number(payload.ceu_earned) || 0,
      ceu_target: Number(payload.ceu_target) || 0,
      reference_url: (payload.reference_url || '').trim(),
      notes: (payload.notes || '').trim(),
    }
    const list = db.credentials || []
    const idx = list.findIndex((c) => c.id === item.id)
    if (idx >= 0) list[idx] = item
    else list.push(item)
    db.credentials = [...list]
    writeDb(db)
    return item
  },

  deleteCredential(id: string) {
    const db = readDb()
    db.credentials = (db.credentials || []).filter((c) => c.id !== id)
    writeDb(db)
    return { ok: true }
  },

  saveCommissionerLog(payload: Omit<CommissionerLog, 'id'> & { id?: string }): CommissionerLog {
    const db = readDb()
    const item: CommissionerLog = {
      id: payload.id || uid(),
      unit_name: (payload.unit_name || '').trim(),
      contact_date: payload.contact_date || todayIso(),
      touchpoint_type: payload.touchpoint_type || 'Unit Visit',
      health_status: payload.health_status || 'Strong',
      notes: (payload.notes || '').trim(),
    }
    const list = db.commissionerLogs || []
    const idx = list.findIndex((l) => l.id === item.id)
    if (idx >= 0) list[idx] = item
    else list.unshift(item)
    db.commissionerLogs = [...list].sort((a, b) => b.contact_date.localeCompare(a.contact_date))
    writeDb(db)
    return item
  },

  deleteCommissionerLog(id: string) {
    const db = readDb()
    db.commissionerLogs = (db.commissionerLogs || []).filter((l) => l.id !== id)
    writeDb(db)
    return { ok: true }
  },

  mergeUniversalSync(
    incoming: Partial<BootstrapData> & { syncScope?: string }
  ): BootstrapData {
    const db = readDb()
    const isFamilyOnly = incoming.syncScope === 'family_shared'
    const mergeById = <T extends { id: string }>(current: T[], next?: T[]): T[] => {
      if (!Array.isArray(next) || next.length === 0) return current
      const map = new Map<string, T>()
      for (const item of current) map.set(item.id, item)
      for (const item of next) if (item?.id) map.set(item.id, { ...(map.get(item.id) || ({} as T)), ...item })
      return Array.from(map.values())
    }

    if (incoming.settings) {
      const localProfile = db.settings.activeFamilyProfile
      if (isFamilyOnly) {
        const allowed = [
          'aubreeAdvancementDonePipe',
          'chaseAdvancementDonePipe',
          'householdBinderJson',
          'v62HouseholdEmergencyShutoffJson',
          'v63FamilyFridgePinboardJson',
          'v64KidsMbcDirectoryJson',
          'v64SchoolClosureStripJson',
          'v65WeatherTierCampoutPackingJson',
          'v65DualKiaPartsGloveboxJson',
          'v65DonnaErrandBundlerJson',
          'v66KittatinnyLodge5TrackerJson',
          'v66EagleBorMockDeckJson',
          'v66FamilyGiftVaultJson',
          'v70CoCaptainLiveArrivalJson',
          'v70SharedWeekendGameplanJson',
          'v74FamilyCarpoolMatrixJson',
          'v74SharedPantryParJson',
          'v74KidsPamphletProgressJson',
          'v74KidsRoutineStreaksJson',
          'v74KiaWiperCabinBulbJson',
          'v74Home19508SeasonalLogJson',
          'v74KittatinnyPatchVaultJson',
          'v80RoleDashboardFocusJson',
          'v80EagleTimelinePosterNotesJson',
          'v84FamilyRecipeBoxJson',
          'v84AisleGrocerySorterJson',
          'v84KidsCoolerPackingGridJson',
          'v84FamilyTakeoutOrdersJson',
          'v84GrubmasterCostSplitterJson',
          'v84CohPotluckSignupJson',
          'v91HomeBannerMode',
          'v91HomeCustomPhotoDataUri',
          'v91YouthRankPhotosJson',
          'v91VehiclePhotosJson',
          'v92BlueCardPhotosJson',
          'v92SharedListPhotosJson',
          'v92Ps5PhotoModeGalleryJson',
          'dannyLastContact',
          'dannyCadenceDays',
          'dannyNotes',
        ]
        for (const k of allowed) {
          if (incoming.settings[k] !== undefined) db.settings[k] = incoming.settings[k]
        }
      } else {
        db.settings = { ...db.settings, ...incoming.settings }
      }
      if (localProfile) db.settings.activeFamilyProfile = localProfile
    }

    db.shifts = mergeById(db.shifts, incoming.shifts)
    db.vehicles = mergeById(db.vehicles, incoming.vehicles)
    db.serviceLogs = mergeById(db.serviceLogs, incoming.serviceLogs)
    db.familyItems = mergeById(db.familyItems, incoming.familyItems)

    if (!isFamilyOnly) {
      db.mbSessions = mergeById(db.mbSessions, incoming.mbSessions)
      db.scoutProgress = mergeById(db.scoutProgress, incoming.scoutProgress)
      db.councilEvents = mergeById(db.councilEvents, incoming.councilEvents).filter((c) =>
        isCouncilEventInPurview(c)
      )
      db.downtimeGames = mergeById(db.downtimeGames, incoming.downtimeGames)
      db.phillyTeams = mergeById(db.phillyTeams, incoming.phillyTeams)
      db.timeEntries = mergeById(db.timeEntries || [], incoming.timeEntries)
      db.credentials = mergeById(db.credentials || [], incoming.credentials)
      db.commissionerLogs = mergeById(db.commissionerLogs || [], incoming.commissionerLogs)

      if (Array.isArray(incoming.clinicPlaybooks) && incoming.clinicPlaybooks.length > 0) {
        const pbMap = new Map<string, ClinicPlaybook>()
        for (const p of db.clinicPlaybooks || []) pbMap.set(p.clinic_id, p)
        for (const p of incoming.clinicPlaybooks) {
          if (p?.clinic_id) {
            pbMap.set(p.clinic_id, { ...(pbMap.get(p.clinic_id) || ({} as ClinicPlaybook)), ...p })
          }
        }
        db.clinicPlaybooks = Array.from(pbMap.values())
      }

      if (Array.isArray(incoming.journalEntries)) {
        for (const j of incoming.journalEntries) {
          if (!j?.entry_date || !j?.mode) continue
          const idx = db.journalEntries.findIndex(
            (x) => x.entry_date === j.entry_date && x.mode === j.mode
          )
          if (idx >= 0) db.journalEntries[idx] = { ...db.journalEntries[idx], ...j }
          else
            db.journalEntries.unshift({
              ...j,
              id: j.id || uid(),
              updated_at: j.updated_at || new Date().toISOString(),
            })
        }
      }
    }

    writeDb(db)
    return db
  },
}
