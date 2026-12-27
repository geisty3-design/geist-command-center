import type {
  BootstrapData,
  ClinicPlaybook,
  CommissionerLog,
  CouncilEvent,
  CredentialItem,
  DowntimeGame,
  FamilyItem,
  JournalEntry,
  MbSession,
  PhillyTeam,
  ScoutProgress,
  ServiceLog,
  Shift,
  TimeEntry,
  Vehicle,
} from './types'
import { offlineStore } from './offlineStore'

let useOfflineMode: boolean | null = null

async function request<T>(
  path: string,
  fallbackFn: () => T,
  options?: RequestInit
): Promise<T> {
  if (useOfflineMode === true) {
    return fallbackFn()
  }

  try {
    const res = await fetch(path, {
      headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
      ...options,
    })

    const contentType = res.headers.get('content-type') || ''
    if (!contentType.includes('application/json')) {
      // Static hosting (e.g. GitHub Pages) returned HTML or 404 for /api/* -> switch cleanly to standalone PWA offline store
      useOfflineMode = true
      return fallbackFn()
    }

    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`) as Error & {
        blocked?: boolean
        guardrail?: string
      }
      err.blocked = Boolean(data.blocked)
      err.guardrail = data.guardrail
      throw err
    }

    useOfflineMode = false
    return data as T
  } catch (err) {
    const typed = err as Error & { blocked?: boolean }
    if (typed.blocked) throw typed
    useOfflineMode = true
    return fallbackFn()
  }
}

export const api = {
  isStandalonePwaMode: () => useOfflineMode === true,

  bootstrap: () =>
    request<BootstrapData>('/api/bootstrap', () => offlineStore.bootstrap()),

  saveSettings: (patch: Record<string, string>) =>
    request<{ ok: boolean; settings: Record<string, string> }>(
      '/api/settings',
      () => offlineStore.saveSettings(patch),
      { method: 'PUT', body: JSON.stringify(patch) }
    ),

  createMbSession: (payload: {
    date: string
    start_time: string
    end_time: string
    scout_name: string
    badge_id: string
    format: 'Virtual' | 'In-Person'
    location_or_link: string
    notes: string
  }) =>
    request<MbSession>(
      '/api/mb-sessions',
      () => offlineStore.createMbSession(payload),
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  deleteMbSession: (id: string) =>
    request<{ ok: boolean }>(
      `/api/mb-sessions/${id}`,
      () => offlineStore.deleteMbSession(id),
      { method: 'DELETE' }
    ),

  createScoutProgress: (payload: {
    badge_id: string
    scout_name: string
    troop: string
    status: ScoutProgress['status']
    prereqs_done: string[]
    notes: string
  }) =>
    request<ScoutProgress>(
      '/api/scout-progress',
      () => offlineStore.createScoutProgress(payload),
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  updateScoutProgress: (
    id: string,
    payload: Partial<Pick<ScoutProgress, 'scout_name' | 'status' | 'prereqs_done' | 'notes' | 'troop'>>
  ) =>
    request<ScoutProgress>(
      `/api/scout-progress/${id}`,
      () => offlineStore.updateScoutProgress(id, payload),
      { method: 'PUT', body: JSON.stringify(payload) }
    ),

  deleteScoutProgress: (id: string) =>
    request<{ ok: boolean }>(
      `/api/scout-progress/${id}`,
      () => offlineStore.deleteScoutProgress(id),
      { method: 'DELETE' }
    ),

  createCouncilEvent: (payload: Omit<CouncilEvent, 'id'>) =>
    request<CouncilEvent>(
      '/api/council-events',
      () => offlineStore.createCouncilEvent(payload),
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  deleteCouncilEvent: (id: string) =>
    request<{ ok: boolean }>(
      `/api/council-events/${id}`,
      () => offlineStore.deleteCouncilEvent(id),
      { method: 'DELETE' }
    ),

  createShift: (payload: {
    date: string
    clinic_id: string
    start_time: string
    end_time: string
    buffer_minutes: number
    vehicle_id: string
    round_trip_miles?: number
    apply_mileage: boolean
    notes: string
  }) =>
    request<{ shift: Shift; vehicles: Vehicle[] }>(
      '/api/shifts',
      () => offlineStore.createShift(payload),
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  applyShiftMileage: (id: string) =>
    request<{ shift: Shift; vehicles: Vehicle[] }>(
      `/api/shifts/${id}/apply-mileage`,
      () => offlineStore.applyShiftMileage(id),
      { method: 'POST' }
    ),

  updateShift: (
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
  ) =>
    request<{ shift: Shift; vehicles: Vehicle[] }>(
      `/api/shifts/${id}`,
      () => offlineStore.updateShift(id, payload),
      { method: 'PUT', body: JSON.stringify(payload) }
    ),

  deleteShift: (id: string) =>
    request<{ ok: boolean; vehicles?: Vehicle[] }>(
      `/api/shifts/${id}`,
      () => offlineStore.deleteShift(id),
      { method: 'DELETE' }
    ),

  updateVehicle: (id: string, payload: Partial<Vehicle>) =>
    request<Vehicle>(
      `/api/vehicles/${id}`,
      () => offlineStore.updateVehicle(id, payload),
      { method: 'PUT', body: JSON.stringify(payload) }
    ),

  addServiceLog: (payload: {
    vehicle_id: string
    date: string
    service_type: string
    odometer: number
    notes: string
  }) =>
    request<{ log: ServiceLog; vehicles: Vehicle[] }>(
      '/api/vehicle-service',
      () => offlineStore.addServiceLog(payload),
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  createFamilyItem: (payload: {
    lane: FamilyItem['lane']
    item_type: FamilyItem['item_type']
    title: string
    subtag: string
    due_date: string
    notes: string
  }) =>
    request<FamilyItem>(
      '/api/family-items',
      () => offlineStore.createFamilyItem(payload),
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  updateFamilyItem: (id: string, payload: Partial<FamilyItem>) =>
    request<FamilyItem>(
      `/api/family-items/${id}`,
      () => offlineStore.updateFamilyItem(id, payload),
      { method: 'PUT', body: JSON.stringify(payload) }
    ),

  deleteFamilyItem: (id: string) =>
    request<{ ok: boolean }>(
      `/api/family-items/${id}`,
      () => offlineStore.deleteFamilyItem(id),
      { method: 'DELETE' }
    ),

  saveJournalEntry: (payload: {
    entry_date: string
    mode: 'morning' | 'evening'
    prompt_1: string
    prompt_2: string
    prompt_3: string
    prompt_4: string
    prompt_5: string
  }) =>
    request<JournalEntry>(
      '/api/journal',
      () => offlineStore.saveJournalEntry(payload),
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  deleteJournalEntry: (id: string) =>
    request<{ ok: boolean }>(
      `/api/journal/${id}`,
      () => offlineStore.deleteJournalEntry(id),
      { method: 'DELETE' }
    ),

  updateDowntimeGame: (
    id: string,
    payload: Partial<Pick<DowntimeGame, 'team_name' | 'season_label' | 'record' | 'notes'>>
  ) =>
    request<DowntimeGame>(
      `/api/downtime/games/${id}`,
      () => offlineStore.updateDowntimeGame(id, payload),
      { method: 'PUT', body: JSON.stringify(payload) }
    ),

  updatePhillyTeam: (
    id: string,
    payload: Partial<Pick<PhillyTeam, 'record' | 'last_score' | 'next_game' | 'notes'>>
  ) =>
    request<PhillyTeam>(
      `/api/downtime/teams/${id}`,
      () => offlineStore.updatePhillyTeam(id, payload),
      { method: 'PUT', body: JSON.stringify(payload) }
    ),

  importUniversalSync: (incoming: Partial<BootstrapData>) =>
    request<BootstrapData>(
      '/api/sync-import',
      () => offlineStore.mergeUniversalSync(incoming),
      { method: 'POST', body: JSON.stringify(incoming) }
    ),

  createTimeEntry: (payload: Omit<TimeEntry, 'id'> & { id?: string }) =>
    request<TimeEntry>(
      '/api/time-entries',
      () => offlineStore.createTimeEntry(payload),
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  updateTimeEntry: (id: string, payload: Partial<TimeEntry>) =>
    request<TimeEntry>(
      `/api/time-entries/${id}`,
      () => offlineStore.updateTimeEntry(id, payload),
      { method: 'PUT', body: JSON.stringify(payload) }
    ),

  deleteTimeEntry: (id: string) =>
    request<{ ok: boolean }>(
      `/api/time-entries/${id}`,
      () => offlineStore.deleteTimeEntry(id),
      { method: 'DELETE' }
    ),

  saveClinicPlaybook: (
    clinicId: string,
    payload: Omit<ClinicPlaybook, 'clinic_id' | 'updated_at_ms'>
  ) =>
    request<ClinicPlaybook>(
      `/api/clinic-playbooks/${clinicId}`,
      () => offlineStore.saveClinicPlaybook(clinicId, payload),
      { method: 'PUT', body: JSON.stringify(payload) }
    ),

  saveCredential: (payload: Omit<CredentialItem, 'id'> & { id?: string }) =>
    request<CredentialItem>(
      '/api/credentials',
      () => offlineStore.saveCredential(payload),
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  deleteCredential: (id: string) =>
    request<{ ok: boolean }>(
      `/api/credentials/${id}`,
      () => offlineStore.deleteCredential(id),
      { method: 'DELETE' }
    ),

  saveCommissionerLog: (payload: Omit<CommissionerLog, 'id'> & { id?: string }) =>
    request<CommissionerLog>(
      '/api/commissioner-logs',
      () => offlineStore.saveCommissionerLog(payload),
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  deleteCommissionerLog: (id: string) =>
    request<{ ok: boolean }>(
      `/api/commissioner-logs/${id}`,
      () => offlineStore.deleteCommissionerLog(id),
      { method: 'DELETE' }
    ),
}

