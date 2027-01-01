export interface GuardrailRule {
  allowed: boolean
  label: string
  shortLabel: string
  reason: string
}

export interface MeritBadge {
  id: string
  name: string
  is_eagle: boolean
  category: string
  prerequisites: string[]
  notes: string
}

export interface ScoutProgress {
  id: string
  badge_id: string
  scout_name: string
  troop: string
  status: 'Counseling' | 'Prereqs In Progress' | 'Blue Card Ready' | 'Completed'
  prereqs_done: string[]
  notes: string
  updated_at: string
}

export interface MbSession {
  id: string
  date: string
  day_of_week: number
  start_time: string
  end_time: string
  scout_name: string
  badge_id: string
  format: 'Virtual' | 'In-Person'
  location_or_link: string
  notes: string
  created_at: string
}

export interface CouncilEvent {
  id: string
  title: string
  date: string
  time: string
  location: string
  district: string
  role_tag: string
  notes: string
}

export interface Clinic {
  id: string
  name: string
  address: string
  one_way_miles: number
  est_drive_minutes: number
  route_note: string
}

export interface Shift {
  id: string
  date: string
  clinic_id: string
  start_time: string
  end_time: string
  buffer_minutes: number
  vehicle_id: string
  round_trip_miles: number
  leave_by: string
  mileage_applied: boolean
  notes: string
}

export interface Vehicle {
  id: string
  name: string
  owner: string
  year: number
  make_model: string
  odometer: number
  last_oil_odometer: number
  oil_interval_miles: number
  last_tire_odometer: number
  tire_interval_miles: number
  inspection_due: string
  notes: string
}

export interface ServiceLog {
  id: string
  vehicle_id: string
  date: string
  service_type: string
  odometer: number
  notes: string
}

export type FamilyLane = 'alyssa' | 'aubree' | 'chase' | 'donna' | 'danny' | 'football'

export interface FamilyItem {
  id: string
  lane: FamilyLane
  item_type: 'task' | 'schedule' | 'note'
  title: string
  subtag: string
  due_date: string
  completed: boolean
  notes: string
  created_at: string
}

export interface JournalEntry {
  id: string
  entry_date: string
  mode: 'morning' | 'evening'
  prompt_1: string
  prompt_2: string
  prompt_3: string
  prompt_4: string
  prompt_5: string
  updated_at: string
}

export interface DowntimeGame {
  id: string
  title: string
  mode_label: string
  team_name: string
  season_label: string
  record: string
  notes: string
  updated_at: string
}

export interface PhillyTeam {
  id: string
  name: string
  league: string
  record: string
  last_score: string
  next_game: string
  notes: string
  updated_at: string
}

export interface TimeEntry {
  id: string
  date: string
  clinic_id: string
  clock_in_time: string
  clock_out_time: string
  clock_in_epoch_ms: number
  clock_out_epoch_ms: number
  break_minutes: number
  break_start_epoch_ms: number
  notes: string
}

export interface ClinicPlaybook {
  clinic_id: string
  door_codes: string
  parking_note: string
  provider_prefs: string
  wifi_info: string
  lunch_spot: string
  notes: string
  updated_at_ms: number
}

export interface CredentialItem {
  id: string
  title: string
  category: 'Clinical' | 'Scouting'
  credential_number: string
  expiration_date: string
  ceu_earned: number
  ceu_target: number
  reference_url: string
  notes: string
}

export interface CommissionerLog {
  id: string
  unit_name: string
  contact_date: string
  touchpoint_type: string
  health_status: string
  notes: string
}

export interface BootstrapData {
  settings: Record<string, string>
  guardrails: Record<number, GuardrailRule>
  meritBadges: MeritBadge[]
  scoutProgress: ScoutProgress[]
  mbSessions: MbSession[]
  councilEvents: CouncilEvent[]
  clinics: Clinic[]
  shifts: Shift[]
  vehicles: Vehicle[]
  serviceLogs: ServiceLog[]
  familyItems: FamilyItem[]
  journalEntries: JournalEntry[]
  downtimeGames: DowntimeGame[]
  phillyTeams: PhillyTeam[]
  timeEntries: TimeEntry[]
  clinicPlaybooks: ClinicPlaybook[]
  credentials: CredentialItem[]
  commissionerLogs: CommissionerLog[]
}

export type TabId =
  | 'rhythm'
  | 'work'
  | 'driving'
  | 'scouting'
  | 'calendar'
  | 'clock'
  | 'commute'
  | 'family'
  | 'playstation'
  | 'journal'
  | 'downtime'



