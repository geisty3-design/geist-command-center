import crypto from 'node:crypto'
import {
  getDb,
  getBootstrapData,
  GUARDRAILS,
  getDayOfWeekFromDateStr,
  computeLeaveBy,
  formatIsoDate,
} from './db.mjs'

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(payload))
}

async function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = ''
    req.on('data', (chunk) => {
      raw += chunk
    })
    req.on('end', () => {
      if (!raw) return resolve({})
      try {
        resolve(JSON.parse(raw))
      } catch (err) {
        reject(err)
      }
    })
    req.on('error', reject)
  })
}

export async function handleApiRequest(req, res) {
  const url = new URL(req.url || '/', 'http://localhost')
  const pathname = url.pathname
  const method = req.method || 'GET'
  const db = getDb()

  try {
    // GET /api/bootstrap
    if (method === 'GET' && pathname === '/api/bootstrap') {
      return sendJson(res, 200, getBootstrapData())
    }

    // PUT /api/settings
    if (method === 'PUT' && pathname === '/api/settings') {
      const body = await readJsonBody(req)
      const stmt = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
      for (const [k, v] of Object.entries(body)) {
        stmt.run(k, String(v))
      }
      return sendJson(res, 200, { ok: true, settings: getBootstrapData().settings })
    }

    // POST /api/mb-sessions — STRICT WEEKLY GUARDRAIL ENFORCEMENT
    if (method === 'POST' && pathname === '/api/mb-sessions') {
      const body = await readJsonBody(req)
      const { date, start_time, end_time, scout_name, badge_id, format, location_or_link = '', notes = '' } = body
      if (!date || !start_time || !scout_name || !badge_id) {
        return sendJson(res, 400, { error: 'Please fill in date, time, Scout name, and Merit Badge.' })
      }
      const dow = getDayOfWeekFromDateStr(date)
      const guardrail = GUARDRAILS[dow]
      if (!guardrail || !guardrail.allowed) {
        return sendJson(res, 400, {
          blocked: true,
          guardrail: guardrail?.label || 'Locked Day',
          error: guardrail?.reason || 'This day is locked for Merit Badge sessions.',
        })
      }

      const id = crypto.randomUUID()
      const createdAt = new Date().toISOString()
      db.prepare(
        'INSERT INTO mb_sessions (id, date, day_of_week, start_time, end_time, scout_name, badge_id, format, location_or_link, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(id, date, dow, start_time, end_time || '', scout_name.trim(), badge_id, format || 'Virtual', location_or_link.trim(), notes.trim(), createdAt)

      const created = db.prepare('SELECT * FROM mb_sessions WHERE id = ?').get(id)
      return sendJson(res, 201, created)
    }

    // DELETE /api/mb-sessions/:id
    if (method === 'DELETE' && pathname.startsWith('/api/mb-sessions/')) {
      const id = pathname.split('/').pop()
      db.prepare('DELETE FROM mb_sessions WHERE id = ?').run(id)
      return sendJson(res, 200, { ok: true })
    }

    // POST /api/scout-progress
    if (method === 'POST' && pathname === '/api/scout-progress') {
      const body = await readJsonBody(req)
      const id = crypto.randomUUID()
      const now = new Date().toISOString()
      db.prepare(
        'INSERT INTO scout_badge_progress (id, badge_id, scout_name, troop, status, prereqs_done, notes, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(
        id,
        body.badge_id,
        (body.scout_name || '').trim(),
        (body.troop || '').trim(),
        body.status || 'Counseling',
        JSON.stringify(body.prereqs_done || []),
        (body.notes || '').trim(),
        now
      )
      const row = db.prepare('SELECT * FROM scout_badge_progress WHERE id = ?').get(id)
      return sendJson(res, 201, { ...row, prereqs_done: JSON.parse(row.prereqs_done || '[]') })
    }

    // PUT /api/scout-progress/:id
    if (method === 'PUT' && pathname.startsWith('/api/scout-progress/')) {
      const id = pathname.split('/').pop()
      const body = await readJsonBody(req)
      const existing = db.prepare('SELECT * FROM scout_badge_progress WHERE id = ?').get(id)
      if (!existing) return sendJson(res, 404, { error: 'Progress record not found' })
      const now = new Date().toISOString()
      db.prepare(
        'UPDATE scout_badge_progress SET status = ?, prereqs_done = ?, notes = ?, troop = ?, updated_at = ? WHERE id = ?'
      ).run(
        body.status ?? existing.status,
        body.prereqs_done ? JSON.stringify(body.prereqs_done) : existing.prereqs_done,
        body.notes ?? existing.notes,
        body.troop ?? existing.troop,
        now,
        id
      )
      const updated = db.prepare('SELECT * FROM scout_badge_progress WHERE id = ?').get(id)
      return sendJson(res, 200, { ...updated, prereqs_done: JSON.parse(updated.prereqs_done || '[]') })
    }

    // DELETE /api/scout-progress/:id
    if (method === 'DELETE' && pathname.startsWith('/api/scout-progress/')) {
      const id = pathname.split('/').pop()
      db.prepare('DELETE FROM scout_badge_progress WHERE id = ?').run(id)
      return sendJson(res, 200, { ok: true })
    }

    // POST /api/council-events
    if (method === 'POST' && pathname === '/api/council-events') {
      const body = await readJsonBody(req)
      const id = `user-ce-${crypto.randomUUID()}`
      db.prepare(
        'INSERT INTO council_events (id, title, date, time, location, district, role_tag, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(
        id,
        (body.title || '').trim(),
        body.date || formatIsoDate(new Date()),
        body.time || '',
        (body.location || '').trim(),
        (body.district || 'Frontier').trim(),
        (body.role_tag || '').trim(),
        (body.notes || '').trim()
      )
      return sendJson(res, 201, db.prepare('SELECT * FROM council_events WHERE id = ?').get(id))
    }

    // DELETE /api/council-events/:id
    if (method === 'DELETE' && pathname.startsWith('/api/council-events/')) {
      const id = pathname.split('/').pop()
      db.prepare('DELETE FROM council_events WHERE id = ?').run(id)
      return sendJson(res, 200, { ok: true })
    }

    // POST /api/shifts
    if (method === 'POST' && pathname === '/api/shifts') {
      const body = await readJsonBody(req)
      const clinic = db.prepare('SELECT * FROM clinics WHERE id = ?').get(body.clinic_id)
      if (!clinic) return sendJson(res, 400, { error: 'Unknown clinic location' })
      const buffer = Number(body.buffer_minutes ?? 15)
      const defaultRt = Number((clinic.one_way_miles * 2).toFixed(1))
      const roundTrip =
        body.round_trip_miles !== undefined && !Number.isNaN(Number(body.round_trip_miles)) && Number(body.round_trip_miles) >= 0
          ? Number(Number(body.round_trip_miles).toFixed(1))
          : defaultRt
      const leaveBy = computeLeaveBy(body.start_time || '08:00', clinic.est_drive_minutes, buffer)
      const vehicleId = body.vehicle_id || 'kia-2023'
      const applyMileage = Boolean(body.apply_mileage)
      const id = crypto.randomUUID()

      db.prepare(
        'INSERT INTO shifts (id, date, clinic_id, start_time, end_time, buffer_minutes, vehicle_id, round_trip_miles, leave_by, mileage_applied, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(
        id,
        body.date || formatIsoDate(new Date()),
        clinic.id,
        body.start_time || '08:00',
        body.end_time || '16:30',
        buffer,
        vehicleId,
        roundTrip,
        leaveBy,
        applyMileage ? 1 : 0,
        (body.notes || '').trim()
      )

      if (applyMileage) {
        db.prepare('UPDATE vehicles SET odometer = odometer + ? WHERE id = ?').run(Math.round(roundTrip), vehicleId)
      }

      const shift = db.prepare('SELECT * FROM shifts WHERE id = ?').get(id)
      const vehicles = db.prepare('SELECT * FROM vehicles ORDER BY year DESC').all()
      return sendJson(res, 201, { shift: { ...shift, mileage_applied: Boolean(shift.mileage_applied) }, vehicles })
    }

    // POST /api/shifts/:id/apply-mileage
    if (method === 'POST' && pathname.endsWith('/apply-mileage') && pathname.startsWith('/api/shifts/')) {
      const id = pathname.split('/')[3]
      const shift = db.prepare('SELECT * FROM shifts WHERE id = ?').get(id)
      if (!shift) return sendJson(res, 404, { error: 'Shift not found' })
      if (!shift.mileage_applied) {
        db.prepare('UPDATE vehicles SET odometer = odometer + ? WHERE id = ?').run(Math.round(shift.round_trip_miles), shift.vehicle_id)
        db.prepare('UPDATE shifts SET mileage_applied = 1 WHERE id = ?').run(id)
      }
      const updatedShift = db.prepare('SELECT * FROM shifts WHERE id = ?').get(id)
      const vehicles = db.prepare('SELECT * FROM vehicles ORDER BY year DESC').all()
      return sendJson(res, 200, { shift: { ...updatedShift, mileage_applied: Boolean(updatedShift.mileage_applied) }, vehicles })
    }

    // PUT /api/shifts/:id
    if (method === 'PUT' && pathname.startsWith('/api/shifts/')) {
      const id = pathname.split('/').pop()
      const oldShift = db.prepare('SELECT * FROM shifts WHERE id = ?').get(id)
      if (!oldShift) return sendJson(res, 404, { error: 'Shift not found' })
      const body = await readJsonBody(req)
      const clinicId = body.clinic_id || oldShift.clinic_id
      const clinic = db.prepare('SELECT * FROM clinics WHERE id = ?').get(clinicId)
      if (!clinic) return sendJson(res, 400, { error: 'Invalid clinic location.' })

      const startTime = body.start_time || oldShift.start_time || '08:00'
      const endTime = body.end_time || oldShift.end_time || '16:30'
      const bufferMin = Number(body.buffer_minutes ?? oldShift.buffer_minutes ?? 15)
      const vehicleId = body.vehicle_id || oldShift.vehicle_id || 'kia-2023'
      const defaultRt = Number((clinic.one_way_miles * 2).toFixed(1))
      const roundTrip =
        body.round_trip_miles !== undefined && !Number.isNaN(Number(body.round_trip_miles)) && Number(body.round_trip_miles) >= 0
          ? Number(Number(body.round_trip_miles).toFixed(1))
          : defaultRt
      const leaveBy = computeLeaveBy(startTime, clinic.est_drive_minutes, bufferMin)
      const mileageApplied = Boolean(body.mileage_applied) ? 1 : 0

      if (oldShift.mileage_applied && oldShift.vehicle_id) {
        db.prepare('UPDATE vehicles SET odometer = MAX(0, odometer - ?) WHERE id = ? AND odometer > 0').run(
          Math.round(oldShift.round_trip_miles),
          oldShift.vehicle_id
        )
      }
      if (mileageApplied && vehicleId) {
        db.prepare('UPDATE vehicles SET odometer = odometer + ? WHERE id = ?').run(Math.round(roundTrip), vehicleId)
      }

      db.prepare(
        'UPDATE shifts SET date = ?, clinic_id = ?, start_time = ?, end_time = ?, buffer_minutes = ?, vehicle_id = ?, round_trip_miles = ?, leave_by = ?, mileage_applied = ?, notes = ? WHERE id = ?'
      ).run(
        body.date || oldShift.date,
        clinic.id,
        startTime,
        endTime,
        bufferMin,
        vehicleId,
        roundTrip,
        leaveBy,
        mileageApplied,
        (body.notes ?? oldShift.notes ?? '').trim(),
        id
      )

      const updatedShift = db.prepare('SELECT * FROM shifts WHERE id = ?').get(id)
      const vehicles = db.prepare('SELECT * FROM vehicles ORDER BY year DESC').all()
      return sendJson(res, 200, { shift: { ...updatedShift, mileage_applied: Boolean(updatedShift.mileage_applied) }, vehicles })
    }

    // DELETE /api/shifts/:id
    if (method === 'DELETE' && pathname.startsWith('/api/shifts/')) {
      const id = pathname.split('/').pop()
      const oldShift = db.prepare('SELECT * FROM shifts WHERE id = ?').get(id)
      if (oldShift && oldShift.mileage_applied && oldShift.vehicle_id) {
        db.prepare('UPDATE vehicles SET odometer = MAX(0, odometer - ?) WHERE id = ? AND odometer > 0').run(
          Math.round(oldShift.round_trip_miles),
          oldShift.vehicle_id
        )
      }
      db.prepare('DELETE FROM shifts WHERE id = ?').run(id)
      const vehicles = db.prepare('SELECT * FROM vehicles ORDER BY year DESC').all()
      return sendJson(res, 200, { ok: true, vehicles })
    }

    // PUT /api/vehicles/:id
    if (method === 'PUT' && pathname.startsWith('/api/vehicles/')) {
      const id = pathname.split('/').pop()
      const existing = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(id)
      if (!existing) return sendJson(res, 404, { error: 'Vehicle not found' })
      const body = await readJsonBody(req)
      db.prepare(
        'UPDATE vehicles SET odometer = ?, last_oil_odometer = ?, oil_interval_miles = ?, last_tire_odometer = ?, tire_interval_miles = ?, inspection_due = ?, notes = ? WHERE id = ?'
      ).run(
        Number(body.odometer ?? existing.odometer),
        Number(body.last_oil_odometer ?? existing.last_oil_odometer),
        Number(body.oil_interval_miles ?? existing.oil_interval_miles),
        Number(body.last_tire_odometer ?? existing.last_tire_odometer),
        Number(body.tire_interval_miles ?? existing.tire_interval_miles),
        body.inspection_due ?? existing.inspection_due,
        body.notes ?? existing.notes,
        id
      )
      return sendJson(res, 200, db.prepare('SELECT * FROM vehicles WHERE id = ?').get(id))
    }

    // POST /api/vehicle-service
    if (method === 'POST' && pathname === '/api/vehicle-service') {
      const body = await readJsonBody(req)
      const id = crypto.randomUUID()
      const odo = Number(body.odometer)
      db.prepare(
        'INSERT INTO vehicle_service_logs (id, vehicle_id, date, service_type, odometer, notes) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(id, body.vehicle_id, body.date || formatIsoDate(new Date()), body.service_type, odo, (body.notes || '').trim())

      const vehicle = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(body.vehicle_id)
      if (vehicle) {
        const newOdo = Math.max(vehicle.odometer, odo)
        let newOil = vehicle.last_oil_odometer
        let newTire = vehicle.last_tire_odometer
        if (String(body.service_type).toLowerCase().includes('oil')) newOil = odo
        if (String(body.service_type).toLowerCase().includes('tire')) newTire = odo
        db.prepare('UPDATE vehicles SET odometer = ?, last_oil_odometer = ?, last_tire_odometer = ? WHERE id = ?').run(
          newOdo,
          newOil,
          newTire,
          body.vehicle_id
        )
      }
      return sendJson(res, 201, {
        log: db.prepare('SELECT * FROM vehicle_service_logs WHERE id = ?').get(id),
        vehicles: db.prepare('SELECT * FROM vehicles ORDER BY year DESC').all(),
      })
    }

    // POST /api/family-items
    if (method === 'POST' && pathname === '/api/family-items') {
      const body = await readJsonBody(req)
      const id = crypto.randomUUID()
      const now = new Date().toISOString()
      db.prepare(
        'INSERT INTO family_items (id, lane, item_type, title, subtag, due_date, completed, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(
        id,
        body.lane,
        body.item_type || 'task',
        (body.title || '').trim(),
        (body.subtag || '').trim(),
        body.due_date || '',
        0,
        (body.notes || '').trim(),
        now
      )
      const item = db.prepare('SELECT * FROM family_items WHERE id = ?').get(id)
      return sendJson(res, 201, { ...item, completed: Boolean(item.completed) })
    }

    // PUT /api/family-items/:id
    if (method === 'PUT' && pathname.startsWith('/api/family-items/')) {
      const id = pathname.split('/').pop()
      const existing = db.prepare('SELECT * FROM family_items WHERE id = ?').get(id)
      if (!existing) return sendJson(res, 404, { error: 'Item not found' })
      const body = await readJsonBody(req)
      db.prepare(
        'UPDATE family_items SET title = ?, subtag = ?, due_date = ?, completed = ?, notes = ? WHERE id = ?'
      ).run(
        body.title ?? existing.title,
        body.subtag ?? existing.subtag,
        body.due_date ?? existing.due_date,
        body.completed !== undefined ? (body.completed ? 1 : 0) : existing.completed,
        body.notes ?? existing.notes,
        id
      )
      const updated = db.prepare('SELECT * FROM family_items WHERE id = ?').get(id)
      return sendJson(res, 200, { ...updated, completed: Boolean(updated.completed) })
    }

    // DELETE /api/family-items/:id
    if (method === 'DELETE' && pathname.startsWith('/api/family-items/')) {
      const id = pathname.split('/').pop()
      db.prepare('DELETE FROM family_items WHERE id = ?').run(id)
      return sendJson(res, 200, { ok: true })
    }

    // POST /api/journal (upsert by entry_date + mode)
    if (method === 'POST' && pathname === '/api/journal') {
      const body = await readJsonBody(req)
      const entryDate = body.entry_date || formatIsoDate(new Date())
      const mode = body.mode === 'evening' ? 'evening' : 'morning'
      const now = new Date().toISOString()
      const existing = db.prepare('SELECT * FROM journal_entries WHERE entry_date = ? AND mode = ?').get(entryDate, mode)

      if (existing) {
        db.prepare(
          'UPDATE journal_entries SET prompt_1 = ?, prompt_2 = ?, prompt_3 = ?, prompt_4 = ?, prompt_5 = ?, updated_at = ? WHERE id = ?'
        ).run(
          body.prompt_1 ?? '',
          body.prompt_2 ?? '',
          body.prompt_3 ?? '',
          body.prompt_4 ?? '',
          body.prompt_5 ?? '',
          now,
          existing.id
        )
        return sendJson(res, 200, db.prepare('SELECT * FROM journal_entries WHERE id = ?').get(existing.id))
      }

      const id = crypto.randomUUID()
      db.prepare(
        'INSERT INTO journal_entries (id, entry_date, mode, prompt_1, prompt_2, prompt_3, prompt_4, prompt_5, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(
        id,
        entryDate,
        mode,
        body.prompt_1 ?? '',
        body.prompt_2 ?? '',
        body.prompt_3 ?? '',
        body.prompt_4 ?? '',
        body.prompt_5 ?? '',
        now
      )
      return sendJson(res, 201, db.prepare('SELECT * FROM journal_entries WHERE id = ?').get(id))
    }

    // DELETE /api/journal/:id
    if (method === 'DELETE' && pathname.startsWith('/api/journal/')) {
      const id = pathname.split('/').pop()
      db.prepare('DELETE FROM journal_entries WHERE id = ?').run(id)
      return sendJson(res, 200, { ok: true })
    }

    // PUT /api/downtime/games/:id
    if (method === 'PUT' && pathname.startsWith('/api/downtime/games/')) {
      const id = pathname.split('/').pop()
      const existing = db.prepare('SELECT * FROM downtime_games WHERE id = ?').get(id)
      if (!existing) return sendJson(res, 404, { error: 'Game entry not found' })
      const body = await readJsonBody(req)
      const now = new Date().toISOString()
      db.prepare(
        'UPDATE downtime_games SET team_name = ?, season_label = ?, record = ?, notes = ?, updated_at = ? WHERE id = ?'
      ).run(
        body.team_name ?? existing.team_name,
        body.season_label ?? existing.season_label,
        body.record ?? existing.record,
        body.notes ?? existing.notes,
        now,
        id
      )
      return sendJson(res, 200, db.prepare('SELECT * FROM downtime_games WHERE id = ?').get(id))
    }

    // PUT /api/downtime/teams/:id
    if (method === 'PUT' && pathname.startsWith('/api/downtime/teams/')) {
      const id = pathname.split('/').pop()
      const existing = db.prepare('SELECT * FROM philly_teams WHERE id = ?').get(id)
      if (!existing) return sendJson(res, 404, { error: 'Team not found' })
      const body = await readJsonBody(req)
      const now = new Date().toISOString()
      db.prepare(
        'UPDATE philly_teams SET record = ?, last_score = ?, next_game = ?, notes = ?, updated_at = ? WHERE id = ?'
      ).run(
        body.record ?? existing.record,
        body.last_score ?? existing.last_score,
        body.next_game ?? existing.next_game,
        body.notes ?? existing.notes,
        now,
        id
      )
      return sendJson(res, 200, db.prepare('SELECT * FROM philly_teams WHERE id = ?').get(id))
    }

    // POST /api/sync-import — Merge universal Google Drive sync JSON into local SQLite
    if (method === 'POST' && pathname === '/api/sync-import') {
      const body = await readJsonBody(req)
      const now = new Date().toISOString()

      if (Array.isArray(body.mbSessions)) {
        const stmt = db.prepare(
          'INSERT OR REPLACE INTO mb_sessions (id, date, day_of_week, start_time, end_time, scout_name, badge_id, format, location_or_link, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )
        for (const s of body.mbSessions) {
          if (!s?.id || !s?.date) continue
          stmt.run(s.id, s.date, getDayOfWeekFromDateStr(s.date), s.start_time || '18:30', s.end_time || '19:30', s.scout_name || '', s.badge_id || 'first-aid', s.format || 'Virtual', s.location_or_link || '', s.notes || '', s.created_at || now)
        }
      }

      if (Array.isArray(body.familyItems)) {
        const stmt = db.prepare(
          'INSERT OR REPLACE INTO family_items (id, lane, item_type, title, subtag, due_date, completed, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )
        for (const f of body.familyItems) {
          if (!f?.id || !f?.title) continue
          stmt.run(f.id, f.lane || 'alyssa', f.item_type || 'task', f.title, f.subtag || '', f.due_date || '', f.completed ? 1 : 0, f.notes || '', f.created_at || now)
        }
      }

      if (Array.isArray(body.journalEntries)) {
        for (const j of body.journalEntries) {
          if (!j?.entry_date || !j?.mode) continue
          const existing = db.prepare('SELECT id FROM journal_entries WHERE entry_date = ? AND mode = ?').get(j.entry_date, j.mode)
          if (existing) {
            db.prepare('UPDATE journal_entries SET prompt_1 = ?, prompt_2 = ?, prompt_3 = ?, prompt_4 = ?, prompt_5 = ?, updated_at = ? WHERE id = ?')
              .run(j.prompt_1 || '', j.prompt_2 || '', j.prompt_3 || '', j.prompt_4 || '', j.prompt_5 || '', now, existing.id)
          } else {
            db.prepare('INSERT INTO journal_entries (id, entry_date, mode, prompt_1, prompt_2, prompt_3, prompt_4, prompt_5, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
              .run(j.id || crypto.randomUUID(), j.entry_date, j.mode, j.prompt_1 || '', j.prompt_2 || '', j.prompt_3 || '', j.prompt_4 || '', j.prompt_5 || '', now)
          }
        }
      }

      if (Array.isArray(body.timeEntries)) {
        const stmt = db.prepare(
          'INSERT OR REPLACE INTO time_entries (id, date, clinic_id, clock_in_time, clock_out_time, clock_in_epoch_ms, clock_out_epoch_ms, break_minutes, break_start_epoch_ms, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )
        for (const te of body.timeEntries) {
          if (!te?.id || !te?.date) continue
          stmt.run(
            te.id,
            te.date,
            te.clinic_id || 'exeter',
            te.clock_in_time || '',
            te.clock_out_time || '',
            Number(te.clock_in_epoch_ms || 0),
            Number(te.clock_out_epoch_ms || 0),
            Number(te.break_minutes || 0),
            Number(te.break_start_epoch_ms || 0),
            te.notes || ''
          )
        }
      }

      if (Array.isArray(body.clinicPlaybooks)) {
        const stmt = db.prepare(
          'INSERT OR REPLACE INTO clinic_playbooks (clinic_id, door_codes, parking_note, provider_prefs, wifi_info, lunch_spot, notes, updated_at_ms) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        )
        for (const pb of body.clinicPlaybooks) {
          if (!pb?.clinic_id) continue
          stmt.run(pb.clinic_id, pb.door_codes || '', pb.parking_note || '', pb.provider_prefs || '', pb.wifi_info || '', pb.lunch_spot || '', pb.notes || '', Number(pb.updated_at_ms || Date.now()))
        }
      }

      if (Array.isArray(body.credentials)) {
        const stmt = db.prepare(
          'INSERT OR REPLACE INTO credentials_vault (id, title, category, credential_number, expiration_date, ceu_earned, ceu_target, reference_url, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )
        for (const c of body.credentials) {
          if (!c?.id || !c?.title) continue
          stmt.run(c.id, c.title, c.category || 'Clinical', c.credential_number || '', c.expiration_date || '', Number(c.ceu_earned || 0), Number(c.ceu_target || 0), c.reference_url || '', c.notes || '')
        }
      }

      if (Array.isArray(body.commissionerLogs)) {
        const stmt = db.prepare(
          'INSERT OR REPLACE INTO commissioner_logs (id, unit_name, contact_date, touchpoint_type, health_status, notes) VALUES (?, ?, ?, ?, ?, ?)'
        )
        for (const l of body.commissionerLogs) {
          if (!l?.id || !l?.unit_name) continue
          stmt.run(l.id, l.unit_name, l.contact_date || '', l.touchpoint_type || 'Unit Visit', l.health_status || 'Strong', l.notes || '')
        }
      }

      return sendJson(res, 200, getBootstrapData())
    }

    // POST /api/time-entries — Create or upsert Time Clock punch
    if (method === 'POST' && pathname === '/api/time-entries') {
      const body = await readJsonBody(req)
      const id = body.id || crypto.randomUUID()
      db.prepare(
        'INSERT OR REPLACE INTO time_entries (id, date, clinic_id, clock_in_time, clock_out_time, clock_in_epoch_ms, clock_out_epoch_ms, break_minutes, break_start_epoch_ms, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(
        id,
        body.date || formatIsoDate(new Date()),
        body.clinic_id || 'exeter',
        body.clock_in_time || '',
        body.clock_out_time || '',
        Number(body.clock_in_epoch_ms || 0),
        Number(body.clock_out_epoch_ms || 0),
        Number(body.break_minutes || 0),
        Number(body.break_start_epoch_ms || 0),
        (body.notes || '').trim()
      )
      return sendJson(res, 201, db.prepare('SELECT * FROM time_entries WHERE id = ?').get(id))
    }

    // PUT /api/time-entries/:id — Update Time Clock punch (Break / Clock Out / Edit)
    if (method === 'PUT' && pathname.startsWith('/api/time-entries/')) {
      const id = pathname.split('/').pop()
      const existing = db.prepare('SELECT * FROM time_entries WHERE id = ?').get(id)
      if (!existing) return sendJson(res, 404, { error: 'Time entry not found' })
      const body = await readJsonBody(req)
      db.prepare(
        'UPDATE time_entries SET date = ?, clinic_id = ?, clock_in_time = ?, clock_out_time = ?, clock_in_epoch_ms = ?, clock_out_epoch_ms = ?, break_minutes = ?, break_start_epoch_ms = ?, notes = ? WHERE id = ?'
      ).run(
        body.date ?? existing.date,
        body.clinic_id ?? existing.clinic_id,
        body.clock_in_time ?? existing.clock_in_time,
        body.clock_out_time ?? existing.clock_out_time,
        body.clock_in_epoch_ms !== undefined ? Number(body.clock_in_epoch_ms) : existing.clock_in_epoch_ms,
        body.clock_out_epoch_ms !== undefined ? Number(body.clock_out_epoch_ms) : existing.clock_out_epoch_ms,
        body.break_minutes !== undefined ? Number(body.break_minutes) : existing.break_minutes,
        body.break_start_epoch_ms !== undefined ? Number(body.break_start_epoch_ms) : existing.break_start_epoch_ms,
        body.notes !== undefined ? String(body.notes).trim() : existing.notes,
        id
      )
      return sendJson(res, 200, db.prepare('SELECT * FROM time_entries WHERE id = ?').get(id))
    }

    // DELETE /api/time-entries/:id
    if (method === 'DELETE' && pathname.startsWith('/api/time-entries/')) {
      const id = pathname.split('/').pop()
      db.prepare('DELETE FROM time_entries WHERE id = ?').run(id)
      return sendJson(res, 200, { ok: true })
    }

    // PUT /api/clinic-playbooks/:clinicId
    if (method === 'PUT' && pathname.startsWith('/api/clinic-playbooks/')) {
      const clinicId = pathname.split('/').pop()
      const body = await readJsonBody(req)
      const nowMs = Date.now()
      db.prepare(
        'INSERT OR REPLACE INTO clinic_playbooks (clinic_id, door_codes, parking_note, provider_prefs, wifi_info, lunch_spot, notes, updated_at_ms) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(
        clinicId,
        String(body.door_codes || '').trim(),
        String(body.parking_note || '').trim(),
        String(body.provider_prefs || '').trim(),
        String(body.wifi_info || '').trim(),
        String(body.lunch_spot || '').trim(),
        String(body.notes || '').trim(),
        nowMs
      )
      return sendJson(res, 200, db.prepare('SELECT * FROM clinic_playbooks WHERE clinic_id = ?').get(clinicId))
    }

    // POST /api/credentials
    if (method === 'POST' && pathname === '/api/credentials') {
      const body = await readJsonBody(req)
      const id = body.id || crypto.randomUUID()
      db.prepare(
        'INSERT OR REPLACE INTO credentials_vault (id, title, category, credential_number, expiration_date, ceu_earned, ceu_target, reference_url, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(
        id,
        String(body.title || '').trim(),
        body.category === 'Scouting' ? 'Scouting' : 'Clinical',
        String(body.credential_number || '').trim(),
        String(body.expiration_date || '').trim(),
        Math.max(0, Number(body.ceu_earned || 0)),
        Math.max(0, Number(body.ceu_target || 0)),
        String(body.reference_url || '').trim(),
        String(body.notes || '').trim()
      )
      return sendJson(res, 201, db.prepare('SELECT * FROM credentials_vault WHERE id = ?').get(id))
    }

    // DELETE /api/credentials/:id
    if (method === 'DELETE' && pathname.startsWith('/api/credentials/')) {
      const id = pathname.split('/').pop()
      db.prepare('DELETE FROM credentials_vault WHERE id = ?').run(id)
      return sendJson(res, 200, { ok: true })
    }

    // POST /api/commissioner-logs
    if (method === 'POST' && pathname === '/api/commissioner-logs') {
      const body = await readJsonBody(req)
      const id = body.id || crypto.randomUUID()
      db.prepare(
        'INSERT OR REPLACE INTO commissioner_logs (id, unit_name, contact_date, touchpoint_type, health_status, notes) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(
        id,
        String(body.unit_name || '').trim(),
        String(body.contact_date || formatIsoDate(new Date())).trim(),
        String(body.touchpoint_type || 'Unit Visit').trim(),
        String(body.health_status || 'Strong').trim(),
        String(body.notes || '').trim()
      )
      return sendJson(res, 201, db.prepare('SELECT * FROM commissioner_logs WHERE id = ?').get(id))
    }

    // DELETE /api/commissioner-logs/:id
    if (method === 'DELETE' && pathname.startsWith('/api/commissioner-logs/')) {
      const id = pathname.split('/').pop()
      db.prepare('DELETE FROM commissioner_logs WHERE id = ?').run(id)
      return sendJson(res, 200, { ok: true })
    }

    return sendJson(res, 404, { error: `API route not found: ${method} ${pathname}` })
  } catch (err) {
    console.error('[API Error]', err)
    return sendJson(res, 500, { error: err?.message || 'Internal server error' })
  }
}
