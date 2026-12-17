import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import crypto from 'node:crypto'

const DATA_DIR = path.resolve(process.cwd(), 'data')
const DB_PATH = path.join(DATA_DIR, 'geist-command-center.db')

let dbInstance = null

export const GUARDRAILS = {
  0: { allowed: false, label: 'Family Day', shortLabel: 'Family Day', reason: 'Sunday is locked as Family Day. Merit Badge sessions cannot be booked on Sundays.' },
  1: { allowed: true, label: 'Open for Merit Badges', shortLabel: 'MB Open', reason: 'Monday is open for virtual or in-person Merit Badge counseling.' },
  2: { allowed: true, label: 'Open for Merit Badges', shortLabel: 'MB Open', reason: 'Tuesday is open for virtual or in-person Merit Badge counseling.' },
  3: { allowed: false, label: 'Frontier District Roundtable', shortLabel: 'Roundtable', reason: 'Wednesday is locked for Frontier District Roundtable. Merit Badge sessions cannot be booked on Wednesdays.' },
  4: { allowed: false, label: 'Scouts Night', shortLabel: 'Scouts Night', reason: 'Thursday is locked for Scouts Night. Merit Badge sessions cannot be booked on Thursdays.' },
  5: { allowed: false, label: 'Rest Day', shortLabel: 'Rest Day', reason: 'Friday is locked as a Rest Day. Merit Badge sessions cannot be booked on Fridays.' },
  6: { allowed: true, label: 'Open for Merit Badges', shortLabel: 'MB Open', reason: 'Saturday is open for virtual or in-person Merit Badge counseling.' },
}

export function getDayOfWeekFromDateStr(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d).getDay()
}

export function computeLeaveBy(startTime, driveMinutes, bufferMinutes = 15) {
  const [h, m] = startTime.split(':').map(Number)
  let total = h * 60 + m - driveMinutes - bufferMinutes
  while (total < 0) total += 24 * 60
  const lh = Math.floor(total / 60) % 24
  const lm = total % 60
  return `${String(lh).padStart(2, '0')}:${String(lm).padStart(2, '0')}`
}

export function formatIsoDate(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function addDays(baseDate, offset) {
  const d = new Date(baseDate)
  d.setDate(d.getDate() + offset)
  return d
}

function nextWeekday(baseDate, targetDow) {
  const diff = (targetDow - baseDate.getDay() + 7) % 7
  return addDays(baseDate, diff === 0 ? 7 : diff)
}

export function getDb() {
  if (dbInstance) return dbInstance

  fs.mkdirSync(DATA_DIR, { recursive: true })
  const db = new DatabaseSync(DB_PATH)
  db.exec('PRAGMA journal_mode = WAL;')
  db.exec('PRAGMA foreign_keys = ON;')

  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS merit_badges (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      is_eagle INTEGER NOT NULL DEFAULT 0,
      category TEXT NOT NULL,
      prerequisites TEXT NOT NULL DEFAULT '[]',
      notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS scout_badge_progress (
      id TEXT PRIMARY KEY,
      badge_id TEXT NOT NULL,
      scout_name TEXT NOT NULL,
      troop TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Counseling',
      prereqs_done TEXT NOT NULL DEFAULT '[]',
      notes TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL,
      FOREIGN KEY (badge_id) REFERENCES merit_badges(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS mb_sessions (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      day_of_week INTEGER NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      scout_name TEXT NOT NULL,
      badge_id TEXT NOT NULL,
      format TEXT NOT NULL,
      location_or_link TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (badge_id) REFERENCES merit_badges(id)
    );

    CREATE TABLE IF NOT EXISTS council_events (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      date TEXT NOT NULL,
      time TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT '',
      district TEXT NOT NULL,
      role_tag TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS clinics (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      address TEXT NOT NULL,
      one_way_miles REAL NOT NULL,
      est_drive_minutes INTEGER NOT NULL,
      route_note TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS shifts (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      clinic_id TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      buffer_minutes INTEGER NOT NULL DEFAULT 15,
      vehicle_id TEXT NOT NULL,
      round_trip_miles REAL NOT NULL,
      leave_by TEXT NOT NULL,
      mileage_applied INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (clinic_id) REFERENCES clinics(id)
    );

    CREATE TABLE IF NOT EXISTS vehicles (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      owner TEXT NOT NULL,
      year INTEGER NOT NULL,
      make_model TEXT NOT NULL,
      odometer INTEGER NOT NULL,
      last_oil_odometer INTEGER NOT NULL,
      oil_interval_miles INTEGER NOT NULL DEFAULT 5000,
      last_tire_odometer INTEGER NOT NULL,
      tire_interval_miles INTEGER NOT NULL DEFAULT 7500,
      inspection_due TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS vehicle_service_logs (
      id TEXT PRIMARY KEY,
      vehicle_id TEXT NOT NULL,
      date TEXT NOT NULL,
      service_type TEXT NOT NULL,
      odometer INTEGER NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS family_items (
      id TEXT PRIMARY KEY,
      lane TEXT NOT NULL,
      item_type TEXT NOT NULL,
      title TEXT NOT NULL,
      subtag TEXT NOT NULL DEFAULT '',
      due_date TEXT NOT NULL DEFAULT '',
      completed INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS journal_entries (
      id TEXT PRIMARY KEY,
      entry_date TEXT NOT NULL,
      mode TEXT NOT NULL,
      prompt_1 TEXT NOT NULL DEFAULT '',
      prompt_2 TEXT NOT NULL DEFAULT '',
      prompt_3 TEXT NOT NULL DEFAULT '',
      prompt_4 TEXT NOT NULL DEFAULT '',
      prompt_5 TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL,
      UNIQUE(entry_date, mode)
    );

    CREATE TABLE IF NOT EXISTS downtime_games (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      mode_label TEXT NOT NULL,
      team_name TEXT NOT NULL DEFAULT '',
      season_label TEXT NOT NULL DEFAULT '',
      record TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS philly_teams (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      league TEXT NOT NULL,
      record TEXT NOT NULL DEFAULT '',
      last_score TEXT NOT NULL DEFAULT '',
      next_game TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );
  `)

  seedIfNeeded(db)
  dbInstance = db
  return db
}

const ALL_CLINICS_SEED = [
  // Pennsylvania (40 Clinics)
  ['douglassville', 'Douglassville (Birdsboro)', '258 Benjamin Franklin Hwy E, Birdsboro, PA 19508', 3.5, 10, 'US-422 E — closest home clinic'],
  ['exeter', 'Exeter (Reading)', '6 Hearthstone Ct, Ste 200, Reading, PA 19606', 8.2, 16, 'US-422 W toward Exeter Twp'],
  ['pottstown', 'Pottstown', '2093 E High St, Pottstown, PA 19464', 10.4, 18, 'US-422 E to E High St'],
  ['wyomissing', 'Wyomissing', '1134 Penn Ave, Wyomissing, PA 19610', 14.5, 24, 'US-422 W through Reading bypass'],
  ['west-lawn', 'West Lawn', '2128 Penn Ave, West Lawn, PA 19609', 16.2, 26, 'US-422 W to Penn Ave'],
  ['exton', 'Exton', '662 Wharton Blvd, Exton, PA 19341', 21.5, 32, 'PA-345 S / PA-100 S to Wharton Blvd'],
  ['oaks', 'Oaks', '400 Cresson Blvd, Ste 320, Oaks, PA 19456', 22.4, 29, 'US-422 E to Oaks exit'],
  ['kutztown', 'Kutztown', '15050 Kutztown Rd, 1st Fl, Kutztown, PA 19530', 23.0, 34, 'PA-662 N to US-222 N'],
  ['king-of-prussia', 'King of Prussia', '200 Mall Blvd, King of Prussia, PA 19406', 28.0, 36, 'US-422 E to Mall Blvd'],
  ['west-chester', 'West Chester', '606 E Marshall St, Ste 107, West Chester, PA 19380', 28.2, 40, 'PA-100 S to E Marshall St'],
  ['macungie', 'Macungie', '3760 Brookside Rd, Macungie, PA 18062', 28.5, 42, 'PA-562 E / PA-100 N to Brookside Rd'],
  ['lansdale', 'Lansdale', '1709 Broad St, Lansdale, PA 19446', 33.5, 46, 'US-422 E to PA-113 N / Broad St'],
  ['plymouth-meeting', 'Plymouth Meeting', '633 W Germantown Pike, Ste 103, Plymouth Meeting, PA 19462', 34.8, 44, 'US-422 E to I-76 E / I-476 N'],
  ['lancaster', 'Lancaster', '150 Farmington Ln, Ste 4, Lancaster, PA 17601', 36.0, 48, 'US-222 S to US-30 W / Rohrerstown Rd'],
  ['bryn-mawr', 'Bryn Mawr', '945 E Haverford Rd, Ste B, Bryn Mawr, PA 19010', 37.0, 48, 'US-422 E to I-76 E & I-476 S'],
  ['roxborough', 'Roxborough (Phila.)', '525 Jamestown St, Ste 205, Philadelphia, PA 19128', 38.6, 50, 'US-422 E to I-76 E (Green Ln / Ridge Ave)'],
  ['whitehall', 'Whitehall', '3360 MacArthur Rd, Whitehall, PA 18052', 39.8, 52, 'PA-100 N to US-22 E & PA-145 N'],
  ['schnecksville', 'Schnecksville', '4110 Independence Dr, Ste 300, Schnecksville, PA 18078', 41.5, 56, 'PA-100 N to PA-309 N'],
  ['drexel-hill', 'Drexel Hill', '2217-2223 Garrett Rd, Drexel Hill, PA 19026', 42.0, 54, 'US-422 E to I-476 S & US-1 S'],
  ['laurys-station', 'Laurys Station', '5649 Wynnewood Dr, Ste 202, Laurys Station, PA 18059', 43.2, 57, 'PA-100 N to US-22 E & PA-145 N'],
  ['hatboro', 'Hatboro', '331 N York Rd, Ste C, Hatboro, PA 19040', 44.5, 56, 'US-422 E to I-276 E (Willow Grove exit)'],
  ['annville', 'Annville', '742 E Main St, Annville, PA 17003', 45.5, 56, 'US-422 W through Lebanon to E Main St'],
  ['ridley-park', 'Ridley Park', '1 Bartol Ave, Ste 103, Ridley Park, PA 19078', 46.5, 56, 'US-422 E to I-476 S (MacDade Blvd)'],
  ['doylestown', 'Doylestown (Hyde Park)', '3900 Mechanicsville Rd, Bldg 500, Ste 512, Doylestown, PA 18902', 47.5, 62, 'PA-100 N / PA-663 E to PA-309 S & US-202 N'],
  ['south-philly', 'South Philly (Phila.)', '1930 S Broad St, Ste 21, Philadelphia, PA 19145', 48.0, 60, 'US-422 E to I-76 E (S Broad St)'],
  ['port-richmond', 'Port Richmond (Phila.)', '2310 E Allegheny Ave, Philadelphia, PA 19134', 49.2, 62, 'US-422 E to I-76 E & I-676 E / I-95 N'],
  ['lexington-park', 'Lexington Park (Phila.)', '8001 Roosevelt Blvd, Ste 307, Philadelphia, PA 19152', 52.0, 64, 'US-422 E to I-276 E & US-1 S (Roosevelt Blvd)'],
  ['nephi', 'Northeast Philly (NEPHI)', '9501 Roosevelt Blvd, Ste 508, Philadelphia, PA 19114', 53.5, 64, 'US-422 E to I-276 E & US-1 S'],
  ['bensalem-bristol', 'Bensalem — Bristol Rd', '3101 Bristol Rd, Ste 4, Bensalem, PA 19020', 54.8, 63, 'US-422 E to I-276 E (Bensalem exit)'],
  ['torresdale', 'Torresdale (Phila.)', '10800 Knights Rd, Ste 210, Philadelphia, PA 19114', 55.6, 66, 'US-422 E to I-276 E & Woodhaven Rd'],
  ['bensalem-street', 'Bensalem — Street Rd', '1950 Street Rd, Ste 100, Bensalem, PA 19020', 56.2, 65, 'US-422 E to I-276 E to Street Rd E'],
  ['newtown', 'Newtown', '509 Washington Ave, Newtown, PA 18940', 58.5, 70, 'US-422 E to I-276 E & PA-332 E'],
  ['york-pine-grove', 'York — Pine Grove', '400 Pine Grove Commons, York, PA 17403', 59.5, 72, 'US-222 S to US-30 W & I-83 S'],
  ['oxford-valley', 'Yardley — Oxford Valley', '385 Oxford Valley Rd, Bldg 400, Ste 420, Yardley, PA 19067', 60.5, 70, 'US-422 E to I-276 E & US-1 N'],
  ['york-powder-mill', 'York — Powder Mill', '1936 Powder Mill Rd, York, PA 17402', 61.0, 74, 'US-222 S to US-30 W & I-83 S (Exit 14)'],
  ['yardley-floral-vale', 'Yardley — Floral Vale', '209 Floral Vale Blvd, Yardley, PA 19067', 62.0, 72, 'US-422 E to I-276 E & I-295 E'],
  ['hanover', 'Hanover', '250 Fame Ave, Ste 205, Hanover, PA 17331', 72.0, 86, 'US-222 S to US-30 W & PA-116'],
  ['east-stroudsburg', 'East Stroudsburg', 'East Stroudsburg Clinic, East Stroudsburg, PA 18301', 78.5, 92, 'PA-100 N to US-22 E, PA-33 N & I-80 E'],
  ['lewisburg', 'Lewisburg', '55 N 5th St, Lewisburg, PA 17837', 92.0, 106, 'I-78 W to PA-61 N / US-15 N'],
  ['chambersburg', 'Chambersburg', '1942 Scotland Ave, Chambersburg, PA 17201', 112.0, 118, 'I-76 W (PA Turnpike) to I-81 S (Exit 17)'],

  // Delaware (7 Clinics)
  ['hockessin-de', 'Hockessin (DE)', '6300 Limestone Rd, Ste A & B, Hockessin, DE 19707', 43.5, 58, 'PA-100 S / US-202 S to PA-41 S / DE-7 S'],
  ['north-wilmington-de', 'North Wilmington (DE)', '3569 Silverside Rd, Ste C, Wilmington, DE 19810', 44.0, 56, 'PA-100 S to US-202 S into N Wilmington'],
  ['newark-de', 'Newark (DE)', '774 Christiana Rd, Ste 107, Newark, DE 19713', 52.5, 68, 'PA-100 S / PA-82 S to DE-7 S & DE-273'],
  ['middletown-de', 'Middletown (DE)', '212 Carter Dr, Ste A, Middletown, DE 19709', 66.0, 82, 'PA-10 S / US-1 S to DE-896 S / US-301 S'],
  ['dover-governors-de', 'Dover — Governors Ave (DE)', '1058 S Governors Ave, Unit 101, Dover, DE 19904', 91.0, 108, 'US-202 S to I-95 S & DE-1 S to Dover'],
  ['dover-wolf-creek-de', 'Dover — Wolf Creek (DE)', '95 Wolf Creek Blvd, Unit 1, Dover, DE 19901', 92.5, 110, 'US-202 S to I-95 S & DE-1 S (Exit 97)'],
  ['lewes-de', 'Lewes (DE)', '353 Savannah Rd, Lewes, DE 19958', 128.0, 148, 'US-202 S to DE-1 S & US-9 E / Savannah Rd'],

  // Maryland (4 Clinics)
  ['sparks-md', 'Sparks (MD)', '10 Fila Way, Ste 205, Sparks Glencoe, MD 21152', 84.5, 96, 'US-222 S to US-30 W & I-83 S into MD'],
  ['westminster-md', 'Westminster (MD)', '535 Old Westminster Pike, Ste 100, Westminster, MD 21157', 91.5, 108, 'US-222 S to US-30 W, PA-94 S & MD-97 S'],
  ['owings-mills-md', 'Owings Mills (MD)', '21 Crossroads Dr, Ste 255, Owings Mills, MD 21117', 98.0, 112, 'US-222 S to I-83 S, I-695 W & I-795 N'],
  ['catonsville-md', 'Catonsville (MD)', '716 Maiden Choice Ln, Ste 305, Catonsville, MD 21228', 106.0, 118, 'US-222 S to I-83 S & I-695 W (Exit 12C)'],
]

function upsertAllClinics(db) {
  const upsertClinic = db.prepare(`
    INSERT INTO clinics (id, name, address, one_way_miles, est_drive_minutes, route_note)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      address = excluded.address,
      one_way_miles = excluded.one_way_miles,
      est_drive_minutes = excluded.est_drive_minutes,
      route_note = excluded.route_note
  `)
  for (const c of ALL_CLINICS_SEED) {
    upsertClinic.run(...c)
  }
}

function seedIfNeeded(db) {
  // Always ensure all 51 Dermatology Partners locations are present in existing SQLite DBs
  upsertAllClinics(db)

  const badgeCount = db.prepare('SELECT COUNT(*) as c FROM merit_badges').get().c
  if (badgeCount > 0) return

  const today = new Date()
  const nowIso = today.toISOString()

  // Settings
  const insertSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)')
  insertSetting.run('theme', 'light')
  insertSetting.run('frontierFilterMode', 'dim')
  insertSetting.run('activeVehicleId', 'kia-2023')
  insertSetting.run('dannyLastContact', formatIsoDate(addDays(today, -6)))
  insertSetting.run('dannyCadenceDays', '7')
  insertSetting.run('dannyNotes', 'Catch up with Danny in South Carolina — check how work and the weekend went.')

  // 18 Merit Badges
  const badges = [
    ['first-aid', 'First Aid', 1, 'Safety & Emergency', ['Req 1: Demonstrate first aid knowledge', 'Req 5a: Prepare & inspect home/patrol first aid kit'], 'Core life-saving skills; great for hands-on Saturday troop sessions.'],
    ['emergency-preparedness', 'Emergency Preparedness', 1, 'Safety & Emergency', ['Req 1: Earn First Aid Merit Badge', 'Req 2c: Family emergency plan & meeting', 'Req 8b: Personal emergency service pack'], 'Review home kit readiness before final sign-off.'],
    ['lifesaving', 'Lifesaving', 1, 'Aquatics & Safety', ['Req 1a: Second Class 5a–5d & First Class 6a, 6e', 'Req 2a: Current BSA Swimmer test'], 'Coordinate pool session for reach/throw/row rescues.'],
    ['personal-fitness', 'Personal Fitness', 1, 'Health & Wellness', ['Req 1a–1b: Current medical & dental exam', 'Req 7–8: 12-week personal fitness program log'], 'Check in every 4 weeks on Scout fitness logs.'],
    ['communication', 'Communication', 1, 'Leadership & Civic', ['Req 5: Attend a public meeting', 'Req 7: Write letter/blog/newsletter', 'Req 8: Plan & emcee a Court of Honor or campfire'], 'Encourage Scouts to draft speech outline ahead of session.'],
    ['family-life', 'Family Life', 1, 'Home & Community', ['Req 3: 90-day home duties log', 'Req 4: Individual home project', 'Req 5: Family project', 'Req 6b: Hold family meeting'], 'Ensure parent/guardian approval before starting project.'],
    ['healthcare-professions', 'Healthcare Professions', 0, 'Health & Wellness', ['Req 5: Interview a healthcare professional', 'Req 9: Community healthcare service exploration'], 'Easy to connect with clinical experience and CCMA insights.'],
    ['disabilities-awareness', 'Disabilities Awareness', 0, 'Community & Citizenship', ['Req 2: Visit agency serving people with disabilities', 'Req 4: Accessibility visit at school or meeting place'], 'Emphasize respectful people-first language and practical awareness.'],
    ['athletics', 'Athletics', 0, 'Sports & Fitness', ['Req 3: 4-month athletic activity log', 'Req 5: Participate in competitive athletic events'], 'Pairs nicely with spring/fall youth sports seasons.'],
    ['artificial-intelligence', 'Artificial Intelligence', 0, 'STEM & Innovation', ['Req 2: Review AI concepts & responsible use', 'Req 5: Complete practical AI workflow project'], 'Focus on verification, privacy, and honest academic use.'],
    ['astronomy', 'Astronomy', 0, 'STEM & Outdoor', ['Req 4c & 5b: Night sky observation log', 'Req 6b: Sketch Moon phases over 4+ days', 'Req 8: Visit planetarium or star party'], 'Check clear-sky forecast for evening observation check-ins.'],
    ['space-exploration', 'Space Exploration', 0, 'STEM & Outdoor', ['Req 3: Build, launch, and recover model rocket', 'Req 5: Research historic & future space missions'], 'Confirm safe launch field and model rocket safety code.'],
    ['competitive-gaming', 'Competitive Gaming', 0, 'Technology & Sportsmanship', ['Req 2: Personal Safety Awareness & healthy play plan', 'Req 5: Practice & sportsmanship reflection log'], 'Highlight teamwork, communication, and screen-time balance.'],
    ['geocaching', 'Geocaching', 0, 'Outdoor Skills', ['Req 7: Find 3 geocaches with parent/buddy', 'Req 8: Participate in CITO or cache activity'], 'Great fit for French Creek State Park / Hopewell trails.'],
    ['journalism', 'Journalism', 0, 'Communication & Arts', ['Req 2a/2b: Visit local newsroom or station', 'Req 4: Attend and report on a community event'], 'Review fact-checking and interviewing basics.'],
    ['music', 'Music', 0, 'Communication & Arts', ['Req 3: Attend concert, interview musician, or perform', 'Req 4: Teach songs or lead musical group'], 'Great tie-in for school band and marching band Scouts.'],
    ['american-labor', 'American Labor', 0, 'Citizenship & Heritage', ['Req 2: Visit labor site or interview representative', 'Req 5: Analyze current workplace/labor news'], 'Discuss workplace safety, history, and PA industrial heritage.'],
    ['truck-transportation', 'Truck Transportation', 0, 'Trades & Logistics', ['Req 1: List major truck lines in community', 'Req 4: Visit truck terminal or distribution center'], 'Discuss highway safety, logistics, and PA freight corridors.'],
  ]

  const insertBadge = db.prepare(
    'INSERT INTO merit_badges (id, name, is_eagle, category, prerequisites, notes) VALUES (?, ?, ?, ?, ?, ?)'
  )
  for (const [id, name, isEagle, category, prereqs, notes] of badges) {
    insertBadge.run(id, name, isEagle, category, JSON.stringify(prereqs), notes)
  }

  // Sample Scout progress records
  const insertProgress = db.prepare(
    'INSERT INTO scout_badge_progress (id, badge_id, scout_name, troop, status, prereqs_done, notes, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  )
  insertProgress.run(
    crypto.randomUUID(),
    'first-aid',
    'Mason K.',
    'Troop 595',
    'Counseling',
    JSON.stringify(['Req 1: Demonstrate first aid knowledge']),
    'Bringing patrol first aid kit to Saturday morning check-in.',
    nowIso
  )
  insertProgress.run(
    crypto.randomUUID(),
    'communication',
    'Aubree G.',
    'Troop 595G',
    'Prereqs In Progress',
    JSON.stringify(['Req 5: Attend a public meeting']),
    'Drafting Court of Honor script for Req 8.',
    nowIso
  )
  insertProgress.run(
    crypto.randomUUID(),
    'healthcare-professions',
    'Landon R.',
    'Troop 537',
    'Blue Card Ready',
    JSON.stringify(['Req 5: Interview a healthcare professional', 'Req 9: Community healthcare service exploration']),
    'Completed interview notes; ready for final Scoutbook sign-off.',
    nowIso
  )
  insertProgress.run(
    crypto.randomUUID(),
    'artificial-intelligence',
    'Nolan P.',
    'Troop 595',
    'Counseling',
    JSON.stringify(['Req 2: Review AI concepts & responsible use']),
    'Working through prompt reliability comparison.',
    nowIso
  )

  // Sample valid Merit Badge Sessions (Mon, Tue, Sat only)
  const nextMon = nextWeekday(today, 1)
  const nextTue = nextWeekday(today, 2)
  const nextSat = nextWeekday(today, 6)

  const insertSession = db.prepare(
    'INSERT INTO mb_sessions (id, date, day_of_week, start_time, end_time, scout_name, badge_id, format, location_or_link, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  )
  insertSession.run(
    crypto.randomUUID(),
    formatIsoDate(nextMon),
    1,
    '18:30',
    '19:30',
    'Nolan P.',
    'artificial-intelligence',
    'Virtual',
    'Zoom (Parent CC’d per Safeguarding Youth)',
    'Review Req 5 project demo and ethics discussion.',
    nowIso
  )
  insertSession.run(
    crypto.randomUUID(),
    formatIsoDate(nextSat),
    6,
    '09:30',
    '11:00',
    'Mason K.',
    'first-aid',
    'In-Person',
    'Birdsboro Community Center — Room B',
    'Bandaging & splinting practical check-off with buddy/parent.',
    nowIso
  )

  // Hawk Mountain Council Events
  const nextWed = nextWeekday(today, 3)
  const insertEvent = db.prepare(
    'INSERT INTO council_events (id, title, date, time, location, district, role_tag, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  )
  insertEvent.run(
    crypto.randomUUID(),
    'Frontier District Roundtable',
    formatIsoDate(nextWed),
    '19:00',
    'Frontier District Gathering Hall',
    'Frontier',
    'Roundtable Staff',
    'Monthly breakout prep: summer camp readiness & unit recharter updates.'
  )
  insertEvent.run(
    crypto.randomUUID(),
    'Frontier Unit Commissioner Monthly Touchbase',
    formatIsoDate(addDays(nextTue, 7)),
    '18:30',
    'Virtual / District Office',
    'Frontier',
    'Unit Commissioner',
    'Review unit service visits and Journey to Excellence check-ins.'
  )
  insertEvent.run(
    crypto.randomUUID(),
    'Frontier District Spring Camporee Planning',
    formatIsoDate(addDays(nextSat, 7)),
    '08:30',
    'Hawk Mountain Scout Reservation',
    'Frontier',
    'Unit Commissioner',
    'Station assignments and Merit Badge counselor availability.'
  )
  insertEvent.run(
    crypto.randomUUID(),
    'Cacoosing District Advancement Committee',
    formatIsoDate(addDays(today, 5)),
    '19:00',
    'Wyomissing Scout Center',
    'Cacoosing',
    'Council Calendar',
    'Cacoosing District Eagle Board scheduling.'
  )
  insertEvent.run(
    crypto.randomUUID(),
    'Appalachian District Klondike Wrap-Up',
    formatIsoDate(addDays(today, 9)),
    '18:30',
    'Schuylkill Haven',
    'Appalachian',
    'Council Calendar',
    'After-action notes for Appalachian units.'
  )
  insertEvent.run(
    crypto.randomUUID(),
    'Blue Mountain District Conservation Workday',
    formatIsoDate(addDays(today, 12)),
    '09:00',
    'Blue Mountain Trailhead',
    'Blue Mountain',
    'Council Calendar',
    'Trail clearing project outside Frontier District.'
  )

  // Clinics are already upserted unconditionally at the start of seedIfNeeded via upsertAllClinics(db)

  // Vehicles
  const insertVehicle = db.prepare(
    'INSERT INTO vehicles (id, name, owner, year, make_model, odometer, last_oil_odometer, oil_interval_miles, last_tire_odometer, tire_interval_miles, inspection_due, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  )
  insertVehicle.run(
    'kia-2023',
    'My 2023 Kia Soul',
    'Me',
    2023,
    'Kia Soul',
    38420,
    34800,
    5000,
    33500,
    7500,
    '2027-04',
    'Primary Travel CCMA commuter — full synthetic 0W-20 every 5,000 miles.'
  )
  insertVehicle.run(
    'kia-2016',
    "Alyssa's 2016 Kia Soul",
    'Alyssa',
    2016,
    'Kia Soul',
    94150,
    90200,
    5000,
    88000,
    7500,
    '2027-06',
    'Check wiper blades & cabin air filter at next oil service.'
  )

  const insertService = db.prepare(
    'INSERT INTO vehicle_service_logs (id, vehicle_id, date, service_type, odometer, notes) VALUES (?, ?, ?, ?, ?, ?)'
  )
  insertService.run(crypto.randomUUID(), 'kia-2023', formatIsoDate(addDays(today, -45)), 'Oil & Filter Change', 34800, 'Full synthetic 0W-20 + fluids topped off.')
  insertService.run(crypto.randomUUID(), 'kia-2023', formatIsoDate(addDays(today, -65)), 'Tire Rotation', 33500, 'Tread depth even across all 4 tires.')
  insertService.run(crypto.randomUUID(), 'kia-2016', formatIsoDate(addDays(today, -50)), 'Oil & Filter Change', 90200, 'Standard 5,000-mile service & battery check.')

  // Sample Rotating Shifts
  const insertShift = db.prepare(
    'INSERT INTO shifts (id, date, clinic_id, start_time, end_time, buffer_minutes, vehicle_id, round_trip_miles, leave_by, mileage_applied, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  )
  insertShift.run(crypto.randomUUID(), formatIsoDate(nextMon), 'exeter', '08:00', '16:30', 15, 'kia-2023', 16.4, computeLeaveBy('08:00', 16, 15), 0, 'Mohs & general derm clinic support')
  insertShift.run(crypto.randomUUID(), formatIsoDate(nextTue), 'wyomissing', '07:45', '16:15', 15, 'kia-2023', 29.0, computeLeaveBy('07:45', 24, 15), 0, 'Morning rooming rotation')
  insertShift.run(crypto.randomUUID(), formatIsoDate(nextWed), 'douglassville', '08:00', '16:00', 15, 'kia-2023', 7.0, computeLeaveBy('08:00', 10, 15), 0, 'Close to home before Frontier Roundtable')
  insertShift.run(crypto.randomUUID(), formatIsoDate(addDays(nextWed, 1)), 'macungie', '08:30', '17:00', 15, 'kia-2023', 57.0, computeLeaveBy('08:30', 42, 15), 0, 'Pack dinner ahead for Scouts night')

  // Family, Sports & Support Hub items
  const insertFamily = db.prepare(
    'INSERT INTO family_items (id, lane, item_type, title, subtag, due_date, completed, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  )
  const familySeed = [
    ['alyssa', 'schedule', 'Sunday Family Dinner & Week Sync', 'Shared Plan', formatIsoDate(nextWeekday(today, 0)), 0, 'Review rotating clinic locations and kid rides for the week.'],
    ['alyssa', 'task', 'Confirm grocery pickup & meal prep list', 'Household', formatIsoDate(addDays(today, 2)), 0, 'Include quick snacks for Thursday Scouts night.'],
    ['aubree', 'task', 'Star Scout: Track 6-hour service project sign-off', 'Star Scout', formatIsoDate(addDays(today, 10)), 0, 'Verify Scoutmaster approval before logging hours.'],
    ['aubree', 'schedule', 'Softball winter hitting & fielding session', 'Softball', formatIsoDate(nextSat), 0, 'Pack batting helmet, glove, and water bottle.'],
    ['aubree', 'schedule', 'Marching Band rehearsal & music check', 'Marching Band', formatIsoDate(nextTue), 0, 'Check uniform garment bag and lyre/flip folder.'],
    ['chase', 'task', 'Scout Rank: Practice square knot, two half-hitches & taut-line', 'Scout Rank', formatIsoDate(addDays(nextWed, 1)), 0, 'Review Scout Oath, Law, Motto, and Slogan together.'],
    ['chase', 'schedule', 'Baseball indoor cage workout', 'Baseball', formatIsoDate(nextSat), 0, 'Bring turf shoes and batting gloves.'],
    ['chase', 'schedule', 'Youth football conditioning & flag drills', 'Football', formatIsoDate(addDays(today, 6)), 0, 'Check cleats and mouthguard.'],
    ['donna', 'task', 'Pick up groceries & pharmacy refill for Mom (Donna)', 'Errands', formatIsoDate(addDays(today, 1)), 0, 'Drop off on the way back from clinic shift.'],
    ['donna', 'task', 'Check furnace filter and porch light bulb at Mom’s house', 'Household Support', formatIsoDate(nextSat), 0, '16x25x1 filter size.'],
    ['danny', 'task', 'Sunday afternoon call with Danny (South Carolina)', 'Catch-Up', formatIsoDate(nextWeekday(today, 0)), 0, 'Share updates on Aubree, Chase, and Eagles game.'],
    ['football', 'schedule', 'BICYFL Scorekeeping Shift — Home Field Press Box', 'BICYFL Scorekeeping', formatIsoDate(addDays(nextSat, 7)), 0, 'Arrive 30 min prior to kickoff to test scoreboard horn & clock.'],
    ['football', 'note', 'Coaching Note: Emphasize pursuit angles & safe tackling progression', 'Youth Football', '', 0, 'Keep station drills crisp (8 min per station) so every player gets reps.'],
  ]
  for (const [lane, itemType, title, subtag, dueDate, completed, notes] of familySeed) {
    insertFamily.run(crypto.randomUUID(), lane, itemType, title, subtag, dueDate, completed, notes, nowIso)
  }

  // Journal Entries (past 3 days so streak & search immediately work)
  const insertJournal = db.prepare(
    'INSERT INTO journal_entries (id, entry_date, mode, prompt_1, prompt_2, prompt_3, prompt_4, prompt_5, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  )
  insertJournal.run(
    crypto.randomUUID(),
    formatIsoDate(addDays(today, -3)),
    'morning',
    'A quiet cup of coffee before heading out and a healthy family.',
    'Stay ahead of rooming prep at Wyomissing and confirm Roundtable agenda.',
    'Steady, present, and patient.',
    'Pack lunch and refill water bottle twice during clinic hours.',
    'Catching up with Alyssa and the kids at dinner.',
    addDays(today, -3).toISOString()
  )
  insertJournal.run(
    crypto.randomUUID(),
    formatIsoDate(addDays(today, -2)),
    'evening',
    'Smooth patient flow all afternoon and productive knot practice with Chase.',
    'Traffic backed up on 422; leaving 10 minutes earlier took the pressure off.',
    'Any minor clinic scheduling hiccups that are already resolved.',
    'Supportive clinic coworkers and Aubree helping around the house.',
    'Lay out clinic scrubs and Scout handbook tonight before bed.',
    addDays(today, -2).toISOString()
  )
  insertJournal.run(
    crypto.randomUUID(),
    formatIsoDate(addDays(today, -1)),
    'morning',
    'Clear roads on the morning commute and strong Frontier District volunteers.',
    'Wrap up Douglassville shift smoothly and check in on Mom’s errand list.',
    'Grounded, focused, and encouraging.',
    'Take a 10-minute walk during lunch break.',
    'Watching the Flyers game for a bit after everyone winds down.',
    addDays(today, -1).toISOString()
  )

  // Downtime Locker: Gaming Dynasty/Franchise
  const insertGame = db.prepare(
    'INSERT INTO downtime_games (id, title, mode_label, team_name, season_label, record, notes, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  )
  insertGame.run(
    'cfb26',
    'College Football 26',
    'Dynasty Mode',
    'Penn State Nittany Lions',
    'Year 3 — Week 8',
    '6-1 (4-0 Big Ten)',
    'Top recruiting priority: 4-star PA offensive tackle & speedy slot WR. Need to shore up red-zone playcalling on 3rd & short.',
    nowIso
  )
  insertGame.run(
    'madden26',
    'Madden 26',
    'Franchise Mode',
    'Philadelphia Eagles',
    'Season 2 — Week 11',
    '8-2 (1st NFC East)',
    'Draft board focus: edge rusher depth & swing tackle. Keep run/pass balance near 52/48 to protect late leads.',
    nowIso
  )

  // Downtime Locker: Philly Sports Scratchpad
  const insertTeam = db.prepare(
    'INSERT INTO philly_teams (id, name, league, record, last_score, next_game, notes, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  )
  insertTeam.run('phillies', 'Phillies', 'MLB', 'Offseason / Spring Prep', 'Last: 5-3 W', 'Spring Training — Clearwater', 'Watch bullpen depth and top-of-the-order OBP heading into camp.', nowIso)
  insertTeam.run('eagles', 'Eagles', 'NFL', '11-3', 'Last: W 27-17', 'Sun 4:25 PM vs NFC East rival', 'O-line controlling the trenches; watch third-down defense.', nowIso)
  insertTeam.run('sixers', 'Sixers', 'NBA', '16-11', 'Last: W 114-108', 'Fri 7:30 PM @ Home', 'Second-unit scoring spark has been huge down the stretch.', nowIso)
  insertTeam.run('flyers', 'Flyers', 'NHL', '17-12-4', 'Last: OTW 3-2', 'Sat 7:00 PM vs Metro Div', 'Penalty kill holding steady; young forwards bringing energy.', nowIso)
}

export function getBootstrapData() {
  const db = getDb()
  const settingsRows = db.prepare('SELECT key, value FROM settings').all()
  const settings = Object.fromEntries(settingsRows.map((r) => [r.key, r.value]))

  const meritBadges = db.prepare('SELECT * FROM merit_badges ORDER BY is_eagle DESC, name ASC').all().map((b) => ({
    ...b,
    is_eagle: Boolean(b.is_eagle),
    prerequisites: JSON.parse(b.prerequisites || '[]'),
  }))

  const scoutProgress = db.prepare('SELECT * FROM scout_badge_progress ORDER BY updated_at DESC').all().map((p) => ({
    ...p,
    prereqs_done: JSON.parse(p.prereqs_done || '[]'),
  }))

  const mbSessions = db.prepare('SELECT * FROM mb_sessions ORDER BY date ASC, start_time ASC').all()
  const councilEvents = db.prepare('SELECT * FROM council_events ORDER BY date ASC').all()
  const clinics = db.prepare('SELECT * FROM clinics ORDER BY one_way_miles ASC').all()
  const shifts = db.prepare('SELECT * FROM shifts ORDER BY date DESC, start_time ASC').all().map((s) => ({
    ...s,
    mileage_applied: Boolean(s.mileage_applied),
  }))
  const vehicles = db.prepare('SELECT * FROM vehicles ORDER BY year DESC').all()
  const serviceLogs = db.prepare('SELECT * FROM vehicle_service_logs ORDER BY date DESC').all()
  const familyItems = db.prepare('SELECT * FROM family_items ORDER BY completed ASC, due_date ASC, created_at DESC').all().map((f) => ({
    ...f,
    completed: Boolean(f.completed),
  }))
  const journalEntries = db.prepare('SELECT * FROM journal_entries ORDER BY entry_date DESC, mode ASC').all()
  const downtimeGames = db.prepare('SELECT * FROM downtime_games ORDER BY id ASC').all()
  const phillyTeams = db.prepare('SELECT * FROM philly_teams ORDER BY id ASC').all()

  return {
    settings,
    guardrails: GUARDRAILS,
    meritBadges,
    scoutProgress,
    mbSessions,
    councilEvents,
    clinics,
    shifts,
    vehicles,
    serviceLogs,
    familyItems,
    journalEntries,
    downtimeGames,
    phillyTeams,
  }
}
