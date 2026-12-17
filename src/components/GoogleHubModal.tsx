import { useState } from 'react'
import {
  Calendar,
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  ListTodo,
  Mail,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react'
import type { BootstrapData, FamilyLane } from '../types'
import {
  type AccountRoleLabel,
  type ConnectedGoogleAccount,
  type WebGmailThreadItem,
  type WebGoogleCalendarEvent,
  type WebGoogleTaskItem,
  SYNC_FILENAME,
  buildIcsScheduleExport,
  completeGoogleTaskRemote,
  connectGoogleAccountViaPopup,
  downloadUniversalSyncFromDrive,
  exportUniversalSyncObject,
  getSavedWebClientId,
  inferRoleFromEmail,
  isAccountTokenActive,
  pushFamilyChecklistToGoogleTasks,
  pushSchedulesToAccountCalendar,
  saveGoogleAccounts,
  saveWebClientId,
  syncAllSchedulesSmartAcrossAccounts,
  uploadUniversalSyncToDrive,
} from '../utils/googleMultiAccount'

interface GoogleHubModalProps {
  data: BootstrapData
  accounts: ConnectedGoogleAccount[]
  events: WebGoogleCalendarEvent[]
  tasks: WebGoogleTaskItem[]
  gmail: WebGmailThreadItem[]
  syncing: boolean
  statusMsg: string
  autoSyncCalendar: boolean
  onToggleAutoSyncCalendar: () => void
  onSetStatusMsg: (msg: string) => void
  onRefreshAllServices: (targetAccounts?: ConnectedGoogleAccount[]) => Promise<void>
  onRemoveTaskLocal: (taskId: string) => void
  onChangeAccounts: (next: ConnectedGoogleAccount[]) => void
  onImportTaskToFamily: (payload: {
    lane: FamilyLane
    title: string
    subtag: string
    due_date: string
    notes: string
  }) => Promise<void>
  onMergeSyncedData: (incoming: Partial<BootstrapData>) => Promise<void>
  onClose: () => void
}

const ROLES: AccountRoleLabel[] = ['Personal', 'Scouting / Frontier', 'Work / Clinic', 'Family']

export function GoogleHubModal({
  data,
  accounts,
  events,
  tasks,
  gmail,
  syncing,
  statusMsg,
  autoSyncCalendar,
  onToggleAutoSyncCalendar,
  onSetStatusMsg,
  onRefreshAllServices,
  onRemoveTaskLocal,
  onChangeAccounts,
  onImportTaskToFamily,
  onMergeSyncedData,
  onClose,
}: GoogleHubModalProps) {
  const [subTab, setSubTab] = useState<'calendar' | 'drive' | 'tasks' | 'gmail'>('calendar')
  const [clientId, setClientId] = useState<string>(getSavedWebClientId())
  const [showSetupGuide, setShowSetupGuide] = useState<boolean>(false)
  const [quickEmailInput, setQuickEmailInput] = useState<string>('')

  const updateAccounts = (next: ConnectedGoogleAccount[]) => {
    saveGoogleAccounts(next)
    onChangeAccounts(next)
  }

  const handleOAuthConnect = async (hintEmail?: string) => {
    if (!clientId.trim()) {
      setShowSetupGuide(true)
      onSetStatusMsg('Paste your Web OAuth Client ID below first, or link account emails directly.')
      return
    }
    try {
      saveWebClientId(clientId)
      const connected = await connectGoogleAccountViaPopup(clientId, hintEmail)
      const exists = accounts.find((a) => a.email.toLowerCase() === connected.email.toLowerCase())
      const next = exists
        ? accounts.map((a) =>
            a.email.toLowerCase() === connected.email.toLowerCase()
              ? { ...connected, roleLabel: a.roleLabel }
              : a
          )
        : [...accounts, connected]
      updateAccounts(next)
      onSetStatusMsg(`Connected ${connected.email} (Calendar, Drive, Tasks & Gmail live)!`)
      await onRefreshAllServices(next)
    } catch (err) {
      onSetStatusMsg(err instanceof Error ? err.message : 'Google sign-in canceled.')
    }
  }

  const handleQuickAddEmail = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = quickEmailInput.trim()
    if (!clean || !clean.includes('@')) return
    if (accounts.some((a) => a.email.toLowerCase() === clean.toLowerCase())) {
      setQuickEmailInput('')
      return
    }
    const added: ConnectedGoogleAccount = {
      email: clean,
      name: clean.split('@')[0],
      roleLabel: inferRoleFromEmail(clean),
      mode: 'linked',
      accessToken: '',
      expiresAt: 0,
      syncCalendar: true,
      syncDrive: true,
      syncTasks: true,
      syncGmail: true,
    }
    updateAccounts([...accounts, added])
    setQuickEmailInput('')
    onSetStatusMsg(`Linked ${clean} for 1-click Google Calendar event creation & multi-account launcher.`)
  }

  const cycleRole = (email: string) => {
    updateAccounts(
      accounts.map((a) => {
        if (a.email !== email) return a
        const idx = ROLES.indexOf(a.roleLabel)
        return { ...a, roleLabel: ROLES[(idx + 1) % ROLES.length] }
      })
    )
  }

  const toggleService = (email: string, key: 'syncCalendar' | 'syncDrive' | 'syncTasks' | 'syncGmail') => {
    const next = accounts.map((a) => (a.email === email ? { ...a, [key]: !a[key] } : a))
    updateAccounts(next)
    void onRefreshAllServices(next)
  }

  const removeAccount = (email: string) => {
    const next = accounts.filter((a) => a.email !== email)
    updateAccounts(next)
    void onRefreshAllServices(next)
  }

  const handleDownloadIcs = () => {
    const ics = buildIcsScheduleExport(
      data.mbSessions,
      data.shifts,
      data.meritBadges,
      data.clinics,
      data.councilEvents
    )
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'geist-command-center-schedule.ics'
    a.click()
    URL.revokeObjectURL(url)
    onSetStatusMsg('Downloaded .ics schedule file — import into any Google Calendar account!')
  }

  const handleDownloadSyncJson = () => {
    const payload = JSON.stringify(exportUniversalSyncObject(data), null, 2)
    const blob = new Blob([payload], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = SYNC_FILENAME
    a.click()
    URL.revokeObjectURL(url)
    onSetStatusMsg(`Exported ${SYNC_FILENAME} (compatible with Pixel Android Google Drive sync).`)
  }

  const handleUploadLocalJson = (file: File | undefined) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}')) as Partial<BootstrapData>
        await onMergeSyncedData(parsed)
        onSetStatusMsg('Restored & merged backup file into Geist Command Center!')
      } catch {
        onSetStatusMsg('Invalid backup JSON file.')
      }
    }
    reader.readAsText(file)
  }

  const oauthActiveAccounts = accounts.filter((a) => isAccountTokenActive(a))
  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://geisty3-design.github.io'

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Multi-Account Google Workspace Hub"
    >
      <div className="surface-card rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Top Modal Header */}
        <div className="px-5 py-4 bg-forest-800 text-white flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-gold-300">
              Multi-Account Google Workspace Hub
            </p>
            <h2 className="font-display text-lg sm:text-xl font-semibold">
              Connected Google Accounts ({accounts.length})
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onRefreshAllServices(accounts)}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-forest-700 hover:bg-forest-600 text-xs font-medium"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              Sync All
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-forest-700"
              aria-label="Close Google Hub"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Modal Body */}
        <div className="p-5 overflow-y-auto space-y-5">
          <p className="text-xs text-[var(--ink-secondary)] bg-[var(--surface-muted)] rounded-xl px-3.5 py-2.5">
            {statusMsg}
          </p>

          {/* Add / Authorize Multiple Google Accounts */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-5 flex flex-wrap gap-2">
              <button
                id="google-oauth-add-btn"
                type="button"
                onClick={() => handleOAuthConnect()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-semibold"
              >
                <UserPlus className="w-3.5 h-3.5 text-gold-300" />
                + Sign In Google Account (OAuth)
              </button>
              <button
                type="button"
                onClick={() => setShowSetupGuide((v) => !v)}
                className="px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-medium hover:bg-[var(--surface-muted)]"
              >
                {showSetupGuide ? 'Hide OAuth Setup' : 'OAuth Client ID'}
              </button>
            </div>

            <form onSubmit={handleQuickAddEmail} className="md:col-span-7 flex gap-2">
              <input
                type="email"
                placeholder="Or quick-link any Gmail address (e.g. scouting@gmail.com)..."
                value={quickEmailInput}
                onChange={(e) => setQuickEmailInput(e.target.value)}
                className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-gold-500 hover:bg-gold-600 text-forest-950 text-xs font-semibold shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Account
              </button>
            </form>
          </div>

          {showSetupGuide && (
            <div className="rounded-xl surface-muted p-4 space-y-2.5 text-xs">
              <p className="font-semibold text-[var(--ink-primary)]">
                60-Second Free Multi-Account OAuth Setup (Live Two-Way Calendar, Drive, Tasks &amp; Gmail APIs)
              </p>
              <p className="text-[var(--ink-secondary)]">
                In Google Cloud Console &rarr; APIs &amp; Services &rarr; Credentials, create an{' '}
                <strong>OAuth 2.0 Client ID (Web application)</strong>, enable Calendar, Drive, Tasks &amp; Gmail APIs, and add this Authorized JavaScript Origin:
              </p>
              <div className="flex items-center justify-between gap-2 rounded-lg bg-[var(--surface-card)] px-3 py-1.5 border border-[var(--border-subtle)] font-mono">
                <span className="truncate">{currentOrigin}</span>
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(currentOrigin)}
                  className="inline-flex items-center gap-1 text-[11px] font-sans font-medium text-forest-700 dark:text-gold-300"
                >
                  <Copy className="w-3 h-3" />
                  Copy
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Paste Web OAuth Client ID (...apps.googleusercontent.com)"
                  value={clientId}
                  onChange={(e) => {
                    setClientId(e.target.value)
                    saveWebClientId(e.target.value)
                  }}
                  className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={() => handleOAuthConnect()}
                  className="px-4 py-2 rounded-lg bg-forest-800 hover:bg-forest-700 text-white font-semibold"
                >
                  Authorize Account
                </button>
              </div>
            </div>
          )}

          {/* Connected Accounts Roster */}
          {accounts.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {accounts.map((acc) => {
                const activeToken = isAccountTokenActive(acc)
                const authUserUrl = encodeURIComponent(acc.email)
                return (
                  <div key={acc.email} className="rounded-xl surface-muted p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{acc.email}</p>
                        <p className="text-[11px] text-[var(--ink-secondary)]">
                          {activeToken ? 'Full OAuth Two-Way Sync Active' : 'Quick-Linked Account (1-Click +GCal Ready)'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => cycleRole(acc.email)}
                          title="Tap to cycle role tag (controls smart calendar routing)"
                          className="px-2 py-0.5 rounded-full bg-gold-500 text-forest-950 text-[11px] font-semibold"
                        >
                          {acc.roleLabel}
                        </button>
                        {!activeToken && clientId.trim() && (
                          <button
                            type="button"
                            onClick={() => handleOAuthConnect(acc.email)}
                            className="px-2 py-0.5 rounded-md bg-forest-800 text-white text-[11px]"
                          >
                            Auth
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => removeAccount(acc.email)}
                          className="p-1 text-[var(--ink-secondary)] hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Service Toggles + Direct Account Deep Links */}
                    <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-[var(--border-subtle)]/70 text-[11px]">
                      <div className="flex flex-wrap gap-1">
                        {(
                          [
                            ['syncCalendar', 'Cal'],
                            ['syncDrive', 'Drive'],
                            ['syncTasks', 'Tasks'],
                            ['syncGmail', 'Gmail'],
                          ] as const
                        ).map(([k, lbl]) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => toggleService(acc.email, k)}
                            className={`px-2 py-0.5 rounded-md font-medium ${
                              acc[k]
                                ? 'bg-forest-800 text-white'
                                : 'bg-[var(--surface-card)] text-[var(--ink-secondary)]'
                            }`}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2 text-[var(--ink-secondary)]">
                        <a
                          href={`https://calendar.google.com/calendar/u/?authuser=${authUserUrl}`}
                          target="_blank"
                          rel="noreferrer"
                          className="hover:underline"
                        >
                          Cal
                        </a>
                        <a
                          href={`https://drive.google.com/drive/u/?authuser=${authUserUrl}`}
                          target="_blank"
                          rel="noreferrer"
                          className="hover:underline"
                        >
                          Drive
                        </a>
                        <a
                          href={`https://mail.google.com/mail/u/?authuser=${authUserUrl}`}
                          target="_blank"
                          rel="noreferrer"
                          className="hover:underline"
                        >
                          Gmail
                        </a>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* 4 Google Services Sub-Tabs */}
          <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[var(--surface-muted)] text-xs">
            {(
              [
                ['calendar', `Google Calendar (${events.length})`, Calendar],
                ['drive', 'Google Drive Sync', Cloud],
                ['tasks', `Google Tasks (${tasks.length})`, ListTodo],
                ['gmail', `Gmail (${gmail.length})`, Mail],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSubTab(id)}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg font-medium transition-colors ${
                  subTab === id
                    ? 'bg-forest-800 text-white'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>

          {/* Sub-Tab 1: Two-Way Calendar Sync */}
          {subTab === 'calendar' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={onToggleAutoSyncCalendar}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold ${
                    autoSyncCalendar
                      ? 'bg-forest-800 text-white'
                      : 'border border-[var(--border-subtle)] text-[var(--ink-secondary)]'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Auto-Add New Merit Badges &amp; Shifts to Google Calendar: {autoSyncCalendar ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadIcs}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gold-500 hover:bg-gold-600 text-forest-950 text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export .ICS Calendar File
                </button>
              </div>

              {oauthActiveAccounts.length > 0 && (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const count = await syncAllSchedulesSmartAcrossAccounts(accounts, data)
                      onSetStatusMsg(
                        `Synced ${count} Merit Badges, Frontier events, Clinic shifts & Family items across your linked Google Calendars!`
                      )
                      await onRefreshAllServices(accounts)
                    }}
                    className="w-full py-2 px-4 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-semibold"
                  >
                    Sync All Existing Merit Badges, Clinic Shifts &amp; Frontier Events (Smart Role Routing)
                  </button>

                  {oauthActiveAccounts.map((acc) => (
                    <div
                      key={acc.email}
                      className="rounded-xl surface-muted px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <span>
                        Or push all schedules to <strong>{acc.email}</strong> ({acc.roleLabel})
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          const count = await pushSchedulesToAccountCalendar(
                            acc,
                            data.mbSessions,
                            data.shifts,
                            data.meritBadges,
                            data.clinics,
                            data.councilEvents,
                            data.familyItems
                          )
                          onSetStatusMsg(`Upserted ${count} events to ${acc.email} Google Calendar (no duplicates)!`)
                          await onRefreshAllServices(accounts)
                        }}
                        className="px-3 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] font-medium"
                      >
                        Push All Here
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {events.length === 0 ? (
                  <p className="text-xs text-[var(--ink-secondary)] italic py-4 text-center">
                    Authorize your Google accounts above to merge all real Google Calendar events directly into the 7-day Weekly Rhythm &amp; Today Briefing, or use the +GCal button on any session/shift card!
                  </p>
                ) : (
                  events.map((ev) => (
                    <div key={ev.id} className="rounded-xl surface-muted p-3 flex items-start justify-between gap-2 text-xs">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-semibold text-forest-700 dark:text-gold-300">
                            {ev.dateIso} · {ev.allDay ? 'All day' : ev.endTimeLabel ? `${ev.timeLabel}–${ev.endTimeLabel}` : ev.timeLabel}
                          </span>
                          <span className="text-[11px] text-[var(--ink-secondary)]">
                            {ev.calendarName} · {ev.accountEmail}
                          </span>
                          {ev.geistSyncKey && (
                            <span className="px-2 py-0.5 rounded-full bg-forest-800 text-white text-[10px] font-semibold">
                              Geist Synced
                            </span>
                          )}
                        </div>
                        <p className="font-semibold text-[var(--ink-primary)] mt-0.5">{ev.title}</p>
                        {ev.location && <p className="text-[var(--ink-secondary)]">{ev.location}</p>}
                      </div>
                      {ev.htmlLink && (
                        <a href={ev.htmlLink} target="_blank" rel="noreferrer" className="p-1 text-[var(--ink-secondary)]">
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Sub-Tab 2: Drive Sync */}
          {subTab === 'drive' && (
            <div className="space-y-3">
              <p className="text-xs text-[var(--ink-secondary)]">
                Uses the universal <code className="font-mono">{SYNC_FILENAME}</code> format so backups saved to Google Drive from your Pixel Android App can be pulled straight into this Web PWA (and vice versa).
              </p>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleDownloadSyncJson}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download {SYNC_FILENAME}
                </button>
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--surface-muted)] text-xs font-medium cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Restore / Merge Backup File
                  <input
                    type="file"
                    accept="application/json,.json"
                    onChange={(e) => handleUploadLocalJson(e.target.files?.[0])}
                    className="hidden"
                  />
                </label>
              </div>

              {oauthActiveAccounts.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                  <p className="text-xs font-semibold">1-Click Direct Google Drive Cloud Sync:</p>
                  {oauthActiveAccounts.map((acc) => (
                    <div
                      key={acc.email}
                      className="rounded-xl surface-muted p-3 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-medium truncate">{acc.email}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const incoming = await downloadUniversalSyncFromDrive(acc)
                              await onMergeSyncedData(incoming)
                              onSetStatusMsg(`Pulled & merged ${SYNC_FILENAME} from ${acc.email} Drive!`)
                            } catch (err) {
                              onSetStatusMsg(err instanceof Error ? err.message : 'Drive pull failed.')
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] font-medium"
                        >
                          Pull from Drive
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await uploadUniversalSyncToDrive(acc, data)
                              onSetStatusMsg(`Saved ${SYNC_FILENAME} to ${acc.email} Google Drive!`)
                            } catch (err) {
                              onSetStatusMsg(err instanceof Error ? err.message : 'Drive push failed.')
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-forest-800 text-white font-medium"
                        >
                          Push to Drive
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Sub-Tab 3: Google Tasks */}
          {subTab === 'tasks' && (
            <div className="space-y-3">
              {oauthActiveAccounts.length > 0 && (
                <div className="space-y-1.5">
                  {oauthActiveAccounts.map((acc) => (
                    <div
                      key={acc.email}
                      className="rounded-xl surface-muted px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <span>
                        Push open Family &amp; Scouting Hub checklists to <strong>{acc.email}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          const count = await pushFamilyChecklistToGoogleTasks(acc, data.familyItems)
                          onSetStatusMsg(`Pushed ${count} tasks to ${acc.email} Google Tasks!`)
                          await onRefreshAllServices(accounts)
                        }}
                        className="px-3 py-1 rounded-lg bg-forest-800 text-white font-medium"
                      >
                        Push Open Tasks
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {tasks.length === 0 ? (
                  <p className="text-xs text-[var(--ink-secondary)] italic py-4 text-center">
                    No open Google Tasks loaded yet. Sign in with OAuth above to pull &amp; sync tasks across all your Google accounts.
                  </p>
                ) : (
                  tasks.map((t) => {
                    const acc = accounts.find((a) => a.email === t.accountEmail)
                    return (
                      <div key={`${t.accountEmail}-${t.id}`} className="rounded-xl surface-muted p-3 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-gold-600 dark:text-gold-400">{t.accountEmail}</span>
                          {t.dueIso && <span className="font-mono text-[var(--ink-secondary)]">Due {t.dueIso}</span>}
                        </div>
                        <p className="font-semibold text-[var(--ink-primary)]">{t.title}</p>
                        {t.notes && <p className="text-[var(--ink-secondary)]">{t.notes}</p>}
                        <div className="flex flex-wrap gap-2 pt-1">
                          {acc && (
                            <button
                              type="button"
                              onClick={async () => {
                                await completeGoogleTaskRemote(acc, t.id)
                                onRemoveTaskLocal(t.id)
                              }}
                              className="inline-flex items-center gap-1 text-forest-700 dark:text-forest-400 font-medium"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Complete
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              onImportTaskToFamily({
                                lane: 'alyssa',
                                title: t.title,
                                subtag: `Google Tasks (${t.accountEmail.split('@')[0]})`,
                                due_date: t.dueIso,
                                notes: t.notes,
                              })
                            }
                            className="underline text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                          >
                            &rarr; Import to Family Lane
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onImportTaskToFamily({
                                lane: 'donna',
                                title: t.title,
                                subtag: 'Errands',
                                due_date: t.dueIso,
                                notes: t.notes,
                              })
                            }
                            className="underline text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                          >
                            &rarr; Import to Mom (Donna)
                          </button>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          )}

          {/* Sub-Tab 4: Gmail Digest */}
          {subTab === 'gmail' && (
            <div className="space-y-3">
              {accounts.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {accounts.map((acc) => (
                    <a
                      key={acc.email}
                      href={`https://mail.google.com/mail/u/?authuser=${encodeURIComponent(acc.email)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] text-xs hover:bg-[var(--surface-muted)]"
                    >
                      Inbox: {acc.email}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ))}
                </div>
              )}

              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {gmail.length === 0 ? (
                  <p className="text-xs text-[var(--ink-secondary)] italic py-4 text-center">
                    Use the quick Inbox buttons above to open any linked Gmail account directly, or sign in via OAuth above to view unread &amp; starred threads across all accounts here.
                  </p>
                ) : (
                  gmail.map((m) => (
                    <a
                      key={`${m.accountEmail}-${m.id}`}
                      href={`https://mail.google.com/mail/u/?authuser=${encodeURIComponent(m.accountEmail)}#inbox/${m.threadId}`}
                      target="_blank"
                      rel="noreferrer"
                      className="block rounded-xl surface-muted p-3 hover:border-forest-600 transition-colors text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold">{m.from}</span>
                        <span className="text-[11px] text-gold-600 dark:text-gold-400">{m.accountEmail}</span>
                      </div>
                      <p className="font-semibold text-[var(--ink-primary)] truncate">{m.subject}</p>
                      <p className="text-[var(--ink-secondary)] line-clamp-2">{m.snippet}</p>
                    </a>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
