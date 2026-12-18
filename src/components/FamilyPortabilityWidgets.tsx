import { useMemo, useRef, useState } from 'react'
import {
  Car,
  Check,
  CheckCircle2,
  Circle,
  CloudDownload,
  CloudUpload,
  Copy,
  Download,
  Edit3,
  Lock,
  LockOpen,
  Phone,
  Plus,
  QrCode,
  Send,
  Share2,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react'
import type { BootstrapData, Clinic, FamilyItem, FamilyLane } from '../types'
import { formatTime12h, isTimeEntryActive, todayIso } from '../utils/date'
import { CollapsibleSection } from './FieldPowerPackWidgets'
import {
  type FamilyProfileSpec,
  type HouseholdBinderCardItem,
  type YouthAdvancementMilestone,
  FAMILY_PROFILES,
  buildHeadingHomeEta,
  downloadJsonBackupFile,
  encodeQrMatrix,
  exportFamilySharedSyncObject,
  parseDoneMilestoneIds,
  parseHouseholdBinderCards,
  serializeHouseholdBinderCards,
} from '../utils/familyPortability'
import {
  type ConnectedGoogleAccount,
  downloadFamilySharedSyncFromDrive,
  downloadUniversalSyncFromDrive,
  exportUniversalSyncObject,
  isAccountTokenActive,
  uploadFamilySharedSyncToDrive,
} from '../utils/googleMultiAccount'

const LIVE_PWA_BASE_URL = 'https://geisty3-design.github.io/geist-command-center/'
const LIVE_PIXEL_APK_URL =
  'https://github.com/geisty3-design/geist-command-center-android/releases/latest'

// ============================================================================
// 1. PRIVATE VAULT PIN GATE CARD (FOR ANCHOR JOURNAL & ADMIN SWITCHING)
// ============================================================================

export function PrivateVaultPinGateCard({
  savedPin,
  onUnlocked,
}: {
  savedPin: string
  onUnlocked: () => void
}) {
  const [pinInput, setPinInput] = useState('')
  const [error, setError] = useState(false)

  return (
    <section className="max-w-md mx-auto surface-card rounded-2xl p-6 space-y-4 border-l-4 border-l-gold-500">
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-forest-800 text-gold-300">
          <Lock className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-lg font-semibold">Private Vault Locked</h2>
          <p className="text-xs text-[var(--ink-secondary)]">
            Anchor Journal, hourly pay &amp; clinic door codes stay protected when sharing your Command Center.
          </p>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (pinInput === savedPin) onUnlocked()
          else setError(true)
        }}
        className="space-y-3"
      >
        <input
          type="password"
          inputMode="numeric"
          value={pinInput}
          onChange={(e) => {
            const val = e.target.value.replace(/\D/g, '').slice(0, 6)
            setPinInput(val)
            setError(false)
            if (val === savedPin) onUnlocked()
          }}
          placeholder="Enter Vault PIN"
          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-2.5 text-sm font-mono"
        />
        {error && <p className="text-xs text-red-600 font-medium">Incorrect Vault PIN.</p>}
        <button
          type="submit"
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-sm font-semibold"
        >
          <LockOpen className="w-4 h-4 text-gold-300" />
          Unlock Private Vault
        </button>
      </form>
    </section>
  )
}

// ============================================================================
// 2. FAMILY PROFILES, QR BEAM, SHARED FAMILY SYNC & PORTABILITY MODAL
// ============================================================================

export function FamilyPortabilityCenterModal({
  data,
  googleAccounts,
  activeProfile,
  vaultUnlocked,
  onSelectProfile,
  onSetVaultUnlocked,
  onSaveSettings,
  onImportSyncPayload,
  onClose,
}: {
  data: BootstrapData
  googleAccounts: ConnectedGoogleAccount[]
  activeProfile: FamilyProfileSpec
  vaultUnlocked: boolean
  onSelectProfile: (profile: FamilyProfileSpec) => Promise<void>
  onSetVaultUnlocked: (unlocked: boolean) => void
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
  onImportSyncPayload: (incoming: Partial<BootstrapData>) => Promise<void>
  onClose: () => void
}) {
  const [section, setSection] = useState<'profiles' | 'qr' | 'sync' | 'vault'>('profiles')
  const [statusMsg, setStatusMsg] = useState('')
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const savedPin = data.settings.vaultPin || ''
  const [pinDraft, setPinDraft] = useState(savedPin)
  const [pendingAdminPinPrompt, setPendingAdminPinPrompt] = useState(false)
  const [adminPinInput, setAdminPinInput] = useState('')
  const [adminPinError, setAdminPinError] = useState(false)

  const qrTargets = [
    {
      id: 'pixel',
      label: 'New Pixel APK',
      url: LIVE_PIXEL_APK_URL,
      caption: 'Scan on any new Android phone to install the latest signed Geist Command Center APK.',
    },
    {
      id: 'alyssa',
      label: 'Alyssa',
      url: `${LIVE_PWA_BASE_URL}?profile=alyssa`,
      caption: "Opens Alyssa's Co-Captain Mode (Family Hub, 2016 Kia Soul Garage & Today's Clinic Town).",
    },
    {
      id: 'aubree',
      label: 'Aubree',
      url: `${LIVE_PWA_BASE_URL}?profile=aubree`,
      caption: "Opens Aubree's Star-to-Life/Eagle Advancement, Softball & Marching Band Hub.",
    },
    {
      id: 'chase',
      label: 'Chase',
      url: `${LIVE_PWA_BASE_URL}?profile=chase`,
      caption: "Opens Chase's Scout Rank Tracker, Baseball Pitch Counter & BICYFL Football Hub.",
    },
    {
      id: 'donna',
      label: 'Mom (Donna)',
      url: `${LIVE_PWA_BASE_URL}?profile=donna`,
      caption: "Opens Mom (Donna)'s Simple Big-Button Errand & Support View on any iPhone or Android.",
    },
  ]
  const [selectedQr, setSelectedQr] = useState(qrTargets[0])
  const qrMatrix = useMemo(() => encodeQrMatrix(selectedQr.url), [selectedQr.url])

  const resolveDriveAccount = () => {
    const defLower = (data.settings.defaultGoogleAccountEmail || 'Geisty3@gmail.com').toLowerCase()
    const pool = googleAccounts.filter((a) => a.syncDrive && isAccountTokenActive(a))
    return pool.find((a) => a.email.toLowerCase() === defLower) || pool[0] || null
  }

  const handleRequestProfile = async (prof: FamilyProfileSpec) => {
    if (prof.id === 'you' && activeProfile.id !== 'you' && savedPin && !vaultUnlocked) {
      setPendingAdminPinPrompt(true)
      return
    }
    if (prof.id !== 'you' && savedPin) {
      onSetVaultUnlocked(false)
    }
    await onSelectProfile(prof)
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-start justify-center p-4 pt-12 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl surface-card rounded-2xl shadow-xl overflow-hidden border border-[var(--border-subtle)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-forest-800 text-gold-300">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-semibold">Family &amp; Future-Phone Hub</h2>
              <p className="text-xs text-[var(--ink-secondary)]">
                Active Mode: <strong className="text-[var(--ink-primary)]">{activeProfile.badgeTitle}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-Nav Tabs */}
        <div className="px-5 pt-3 flex flex-wrap gap-1.5 border-b border-[var(--border-subtle)] pb-3">
          {(
            [
              ['profiles', 'Family Profiles'],
              ['qr', 'QR Beam to Phone'],
              ['sync', 'Phone & Family Sync'],
              ['vault', 'Private Vault PIN'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSection(key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                section === key
                  ? 'bg-forest-800 text-white'
                  : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
          {statusMsg && (
            <div className="rounded-xl bg-gold-100 dark:bg-gold-500/20 border border-gold-400 px-3.5 py-2.5 text-xs font-medium text-[var(--ink-primary)]">
              {statusMsg}
            </div>
          )}

          {pendingAdminPinPrompt && (
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                if (adminPinInput === savedPin) {
                  setPendingAdminPinPrompt(false)
                  setAdminPinInput('')
                  onSetVaultUnlocked(true)
                  await onSelectProfile(FAMILY_PROFILES[0])
                } else {
                  setAdminPinError(true)
                }
              }}
              className="rounded-xl surface-muted p-3.5 space-y-2 border border-gold-400"
            >
              <p className="text-xs font-semibold">Enter Private Vault PIN to switch to Full Command (Admin):</p>
              <div className="flex gap-2">
                <input
                  type="password"
                  inputMode="numeric"
                  value={adminPinInput}
                  onChange={(e) => {
                    setAdminPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))
                    setAdminPinError(false)
                  }}
                  placeholder="Vault PIN"
                  className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs font-mono"
                />
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-lg bg-forest-800 text-white text-xs font-semibold"
                >
                  Unlock
                </button>
                <button
                  type="button"
                  onClick={() => setPendingAdminPinPrompt(false)}
                  className="px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] text-xs"
                >
                  Cancel
                </button>
              </div>
              {adminPinError && <p className="text-xs text-red-600">Incorrect Vault PIN.</p>}
            </form>
          )}

          {section === 'profiles' && (
            <div className="space-y-2.5">
              <p className="text-xs text-[var(--ink-secondary)]">
                Choose who is using Geist Command Center on this device. Family profiles hide private CCMA door codes, hourly wage settings, and your Anchor Journal.
              </p>
              {FAMILY_PROFILES.map((prof) => {
                const isSelected = prof.id === activeProfile.id
                return (
                  <button
                    key={prof.id}
                    type="button"
                    onClick={() => void handleRequestProfile(prof)}
                    className={`w-full text-left rounded-xl p-3.5 border transition-all flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'bg-forest-800 text-white border-forest-800'
                        : 'surface-muted border-[var(--border-subtle)] hover:border-forest-600'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-semibold">{prof.badgeTitle}</p>
                      <p
                        className={`text-xs mt-0.5 ${
                          isSelected ? 'text-forest-100/90' : 'text-[var(--ink-secondary)]'
                        }`}
                      >
                        {prof.subtitle}
                      </p>
                    </div>
                    {isSelected && (
                      <span className="px-2.5 py-0.5 rounded-full bg-gold-500 text-forest-950 text-[10px] font-bold shrink-0">
                        Active
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          )}

          {section === 'qr' && (
            <div className="space-y-3">
              <p className="text-xs text-[var(--ink-secondary)]">
                Point any future Pixel, iPhone, or iPad camera at this offline QR code to install the app or open directly in that family member&apos;s profile:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {qrTargets.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedQr(t)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                      selectedQr.id === t.id
                        ? 'bg-gold-500 text-forest-950'
                        : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="rounded-2xl bg-white p-5 flex flex-col items-center text-center space-y-2 border border-[var(--border-subtle)]">
                <svg
                  viewBox={`0 0 ${qrMatrix.length + 4} ${qrMatrix.length + 4}`}
                  className="w-48 h-48"
                  shapeRendering="crispEdges"
                  aria-label={`QR Code for ${selectedQr.label}`}
                >
                  <rect width={qrMatrix.length + 4} height={qrMatrix.length + 4} fill="#FFFFFF" />
                  {qrMatrix.map((row, r) =>
                    row.map((dark, c) =>
                      dark ? (
                        <rect key={`${r}-${c}`} x={c + 2} y={r + 2} width={1} height={1} fill="#0F241A" />
                      ) : null
                    )
                  )}
                </svg>
                <p className="text-sm font-bold text-slate-900">{selectedQr.label}</p>
                <p className="text-xs text-slate-600 max-w-md">{selectedQr.caption}</p>
                <p className="text-[11px] font-mono text-slate-500 break-all">{selectedQr.url}</p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(selectedQr.url)
                    setStatusMsg(`Copied ${selectedQr.label} link to clipboard!`)
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-forest-800 text-white text-xs font-semibold"
                >
                  <Copy className="w-3.5 h-3.5 text-gold-300" />
                  Copy Link
                </button>
                {typeof navigator !== 'undefined' && 'share' in navigator && (
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.share({
                        title: `Geist Command Center (${selectedQr.label})`,
                        text: selectedQr.caption,
                        url: selectedQr.url,
                      })
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    Share Invite
                  </button>
                )}
              </div>
            </div>
          )}

          {section === 'sync' && (
            <div className="space-y-4">
              <div className="rounded-xl surface-muted p-3.5 space-y-2">
                <h3 className="text-sm font-semibold">1. Zero-Setup New Phone Auto-Restore</h3>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Restores all 51 clinic playbooks, Kia Soul odometers, hours, Merit Badges &amp; journals from your Google Drive (`Geisty3@gmail.com` default) in one click on any new phone or laptop.
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    const acc = resolveDriveAccount()
                    if (!acc) {
                      setStatusMsg('Authorize Google Drive in Google Accounts first.')
                      return
                    }
                    try {
                      const incoming = activeProfile.isVaultOwner
                        ? await downloadUniversalSyncFromDrive(acc)
                        : await downloadFamilySharedSyncFromDrive(acc)
                      await onImportSyncPayload(incoming)
                      setStatusMsg(`Restored latest cloud backup from ${acc.email} Google Drive!`)
                    } catch (err) {
                      setStatusMsg(err instanceof Error ? err.message : 'Cloud restore failed.')
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-semibold"
                >
                  <CloudDownload className="w-3.5 h-3.5 text-gold-300" />
                  1-Tap Restore from Google Drive Now
                </button>
              </div>

              <div className="rounded-xl surface-muted p-3.5 space-y-2">
                <h3 className="text-sm font-semibold">
                  2. $0/mo Shared Family Board (<code>geist-family-shared.json</code>)
                </h3>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Syncs ONLY Family Hub lanes, Mom&apos;s errands, 2023 &amp; 2016 Kia Soul garage, Aubree/Chase Scout checklists, and today&apos;s clinic town — never your private journal, pay rate, or door codes.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const acc = resolveDriveAccount()
                      if (!acc) {
                        setStatusMsg('Authorize Google Drive in Google Accounts first.')
                        return
                      }
                      try {
                        await uploadFamilySharedSyncToDrive(acc, exportFamilySharedSyncObject(data))
                        setStatusMsg(`Pushed Shared Family Board to ${acc.email} Drive (private vault excluded)!`)
                      } catch (err) {
                        setStatusMsg(err instanceof Error ? err.message : 'Family sync upload failed.')
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gold-500 hover:bg-gold-400 text-forest-950 text-xs font-bold"
                  >
                    <CloudUpload className="w-3.5 h-3.5" />
                    Push Shared Family Board
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const acc = resolveDriveAccount()
                      if (!acc) {
                        setStatusMsg('Authorize Google Drive in Google Accounts first.')
                        return
                      }
                      try {
                        const incoming = await downloadFamilySharedSyncFromDrive(acc)
                        await onImportSyncPayload(incoming)
                        setStatusMsg(`Pulled Shared Family Board from ${acc.email} Drive!`)
                      } catch (err) {
                        setStatusMsg(err instanceof Error ? err.message : 'Family sync pull failed.')
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-xs font-semibold"
                  >
                    <CloudDownload className="w-3.5 h-3.5" />
                    Pull Shared Family Board
                  </button>
                </div>
              </div>

              <div className="rounded-xl surface-muted p-3.5 space-y-2">
                <h3 className="text-sm font-semibold">3. Lifetime Portable Backup File (.geistbackup)</h3>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Keep a permanent offline backup file that restores cleanly onto any future phone or browser 10+ years from now.
                </p>
                <div className="flex flex-wrap gap-2">
                  {activeProfile.isVaultOwner && (
                    <button
                      type="button"
                      onClick={() => {
                        downloadJsonBackupFile(
                          `geist-full-vault-${todayIso()}.geistbackup.json`,
                          exportUniversalSyncObject(data)
                        )
                        setStatusMsg('Downloaded Full Personal Vault (.geistbackup.json)!')
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-forest-800 text-white text-xs font-semibold"
                    >
                      <Download className="w-3.5 h-3.5 text-gold-300" />
                      Export Full Vault
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      downloadJsonBackupFile(
                        `geist-family-shared-${todayIso()}.geistfamily.json`,
                        exportFamilySharedSyncObject(data)
                      )
                      setStatusMsg('Downloaded Family-Safe (.geistfamily.json)!')
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-xs font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export Family File
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-xs font-semibold"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Import Backup File
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0]
                      if (!file) return
                      try {
                        const text = await file.text()
                        const parsed = JSON.parse(text) as Partial<BootstrapData>
                        await onImportSyncPayload(parsed)
                        setStatusMsg(`Imported & merged backup from ${file.name}!`)
                      } catch {
                        setStatusMsg('Invalid backup JSON file.')
                      }
                      e.target.value = ''
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          {section === 'vault' && (
            <div className="space-y-3">
              <p className="text-xs text-[var(--ink-secondary)]">
                Set an optional 4–6 digit Private Vault PIN so your Anchor Journal and Full Command switcher stay locked when handing your phone or tablet to family.
              </p>
              <div className="flex flex-wrap gap-2">
                <input
                  type="password"
                  inputMode="numeric"
                  value={pinDraft}
                  onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="4–6 digit PIN (blank to clear)"
                  className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-2 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={async () => {
                    await onSaveSettings({ vaultPin: pinDraft.trim() })
                    onSetVaultUnlocked(true)
                    setStatusMsg(pinDraft.trim() ? 'Saved Private Vault PIN!' : 'Cleared Private Vault PIN.')
                  }}
                  className="px-4 py-2 rounded-xl bg-forest-800 text-white text-xs font-semibold"
                >
                  Save PIN
                </button>
                {savedPin && vaultUnlocked && (
                  <button
                    type="button"
                    onClick={() => {
                      onSetVaultUnlocked(false)
                      setStatusMsg('Private Vault locked.')
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    Lock Now
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ============================================================================
// 3. 1-TAP "TEXT HEADING-HOME ETA TO ALYSSA" ROW (TIME CLOCK)
// ============================================================================

export function HeadingHomeEtaBanner({
  clinic,
  savedPhone,
  onSavePhone,
}: {
  clinic?: Clinic
  savedPhone: string
  onSavePhone?: (phone: string) => Promise<void>
}) {
  const [editingPhone, setEditingPhone] = useState(false)
  const [phoneDraft, setPhoneDraft] = useState(savedPhone)
  const [copied, setCopied] = useState(false)

  if (!clinic) return null
  const eta = buildHeadingHomeEta(clinic)
  const smsHref = `sms:${savedPhone ? encodeURIComponent(savedPhone) : ''}?&body=${encodeURIComponent(eta.smsBody)}`

  return (
    <div className="pt-2 border-t border-white/15 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <a
          href={smsHref}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition-colors"
        >
          <Send className="w-3.5 h-3.5 text-gold-300" />
          Text Alyssa Heading-Home ETA (~{eta.etaLabel12h})
        </a>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(eta.smsBody)
              setCopied(true)
              window.setTimeout(() => setCopied(false), 2500)
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-gold-300" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          {onSavePhone && (
            <button
              type="button"
              onClick={() => setEditingPhone((v) => !v)}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
              title="Set Alyssa Mobile #"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {editingPhone && onSavePhone && (
        <div className="flex gap-2">
          <input
            type="tel"
            value={phoneDraft}
            onChange={(e) => setPhoneDraft(e.target.value)}
            placeholder="Alyssa mobile # (optional)"
            className="flex-1 rounded-lg bg-white/15 border border-white/25 px-3 py-1.5 text-xs text-white placeholder:text-white/60"
          />
          <button
            type="button"
            onClick={async () => {
              await onSavePhone(phoneDraft.trim())
              setEditingPhone(false)
            }}
            className="px-3 py-1.5 rounded-lg bg-gold-500 text-forest-950 text-xs font-bold"
          >
            Save
          </button>
        </div>
      )}
    </div>
  )
}

// ============================================================================
// 4. ALYSSA CO-CAPTAIN, AUBREE/CHASE ADVANCEMENT, FRIDGE BINDER & MOM VIEW
// ============================================================================

export function AlyssaCoCaptainBanner({
  data,
  onOpenGarage,
}: {
  data: BootstrapData
  onOpenGarage: () => void
}) {
  const today = todayIso()
  const clinicMap = useMemo(
    () => Object.fromEntries(data.clinics.map((c) => [c.id, c])),
    [data.clinics]
  )
  const activePunch = (data.timeEntries || []).find((e) => isTimeEntryActive(e))
  const todayShift = data.shifts.find((s) => s.date === today)
  const alyssaKia = data.vehicles.find((v) => v.id === 'kia-2016') || data.vehicles[1]

  const shiftLine = activePunch
    ? `Currently at Dermatology Partners ${
        activePunch.clinic_id === 'admin' ? 'Admin' : clinicMap[activePunch.clinic_id]?.name || activePunch.clinic_id
      } (since ${formatTime12h(activePunch.clock_in_time)})`
    : todayShift
      ? `Today's Clinic: ${clinicMap[todayShift.clinic_id]?.name || todayShift.clinic_id} · ${formatTime12h(
          todayShift.start_time
        )} – ${formatTime12h(todayShift.end_time)}`
      : 'No clinic shift logged for today — Home / Off Clinic'

  const oilLeft = alyssaKia
    ? alyssaKia.oil_interval_miles - Math.max(0, alyssaKia.odometer - alyssaKia.last_oil_odometer)
    : 0

  return (
    <section className="rounded-2xl bg-forest-800 text-white p-5 space-y-3 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="px-2.5 py-0.5 rounded-full bg-gold-500 text-forest-950 text-[11px] font-bold uppercase tracking-wider">
          Alyssa · Co-Captain Mode
        </span>
        {alyssaKia && (
          <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-xs font-mono">
            2016 Kia Soul: {oilLeft.toLocaleString()} mi to oil change
          </span>
        )}
      </div>
      <div>
        <h2 className="text-xl font-bold">Family Co-Captain Overview</h2>
        <p className="text-sm text-gold-300 font-medium mt-0.5">{shiftLine}</p>
      </div>
      {alyssaKia && (
        <button
          type="button"
          onClick={onOpenGarage}
          className="w-full rounded-xl bg-white/12 hover:bg-white/20 px-4 py-2.5 flex items-center justify-between text-xs font-semibold transition-colors"
        >
          <span className="inline-flex items-center gap-2">
            <Car className="w-4 h-4 text-gold-300" />
            {alyssaKia.name} · {alyssaKia.odometer.toLocaleString()} mi
          </span>
          <span className="text-gold-300">Open Garage →</span>
        </button>
      )}
    </section>
  )
}

export function YouthAdvancementCard({
  title,
  subtitle,
  milestones,
  donePipe,
  onToggleMilestone,
}: {
  title: string
  subtitle: string
  milestones: YouthAdvancementMilestone[]
  donePipe?: string
  onToggleMilestone: (id: string) => Promise<void>
}) {
  const [expanded, setExpanded] = useState(true)
  const doneSet = useMemo(() => parseDoneMilestoneIds(donePipe), [donePipe])
  const doneCount = milestones.filter((m) => doneSet.has(m.id)).length
  const pct = milestones.length > 0 ? Math.round((doneCount / milestones.length) * 100) : 0

  return (
    <section className="surface-card rounded-2xl p-4 sm:p-5 space-y-3 border-l-4 border-l-forest-700">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base sm:text-lg font-semibold">{title}</h2>
          <p className="text-xs text-[var(--ink-secondary)]">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-0.5 rounded-full bg-gold-500 text-forest-950 text-xs font-mono font-bold">
            {doneCount}/{milestones.length} ({pct}%)
          </span>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="text-xs font-semibold text-forest-700 dark:text-gold-300 hover:underline"
          >
            {expanded ? 'Collapse' : 'Expand'}
          </button>
        </div>
      </div>

      <div className="h-2 rounded-full bg-[var(--surface-muted)] overflow-hidden">
        <div className="h-full rounded-full bg-forest-700 transition-all" style={{ width: `${pct}%` }} />
      </div>

      {expanded && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {milestones.map((m) => {
            const checked = doneSet.has(m.id)
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => void onToggleMilestone(m.id)}
                className="text-left rounded-xl surface-muted p-3 flex items-start gap-2.5 hover:border-forest-600 border border-transparent transition-colors"
              >
                {checked ? (
                  <CheckCircle2 className="w-4 h-4 text-forest-700 dark:text-gold-300 shrink-0 mt-0.5" />
                ) : (
                  <Circle className="w-4 h-4 text-[var(--ink-secondary)] shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-1.5 py-0.2 rounded bg-gold-100 text-gold-700 dark:bg-gold-500/25 dark:text-gold-300 text-[10px] font-bold">
                      {m.rankTag}
                    </span>
                    <span
                      className={`text-xs font-semibold ${
                        checked ? 'line-through text-[var(--ink-secondary)]' : 'text-[var(--ink-primary)]'
                      }`}
                    >
                      {m.title}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--ink-secondary)] mt-0.5">{m.detail}</p>
                </div>
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}

export function HouseholdFridgeBinderSection({
  settings,
  onSaveSettings,
}: {
  settings: Record<string, string>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const cards = useMemo(
    () => parseHouseholdBinderCards(settings.householdBinderJson),
    [settings.householdBinderJson]
  )
  const [editing, setEditing] = useState<HouseholdBinderCardItem | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [category, setCategory] = useState('Household')
  const [title, setTitle] = useState('')
  const [detail, setDetail] = useState('')

  const openEditor = (item?: HouseholdBinderCardItem) => {
    setEditing(item || null)
    setCategory(item?.category || 'Household')
    setTitle(item?.title || '')
    setDetail(item?.detail || '')
    setShowForm(true)
  }

  return (
    <CollapsibleSection
      title='Shared Household "Fridge Door" Binder'
      subtitle="2023 & 2016 Kia Soul specs, Birdsboro home notes, troop/band/coach contacts & family emergency info"
      badge={`${cards.length} cards`}
      defaultOpen={false}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[var(--ink-secondary)]">
          Synced across Family Hub profiles
        </p>
        <button
          type="button"
          onClick={() => openEditor()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-semibold"
        >
          <Plus className="w-3.5 h-3.5 text-gold-300" />
          Add Fridge Card
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (!title.trim()) return
            const item: HouseholdBinderCardItem = {
              id: editing?.id || `binder-${Date.now().toString(36)}`,
              category: category.trim() || 'Household',
              title: title.trim(),
              detail: detail.trim(),
            }
            const next = editing
              ? cards.map((c) => (c.id === item.id ? item : c))
              : [...cards, item]
            await onSaveSettings({ householdBinderJson: serializeHouseholdBinderCards(next) })
            setShowForm(false)
          }}
          className="rounded-xl surface-muted p-4 grid grid-cols-1 sm:grid-cols-3 gap-3"
        >
          <input
            type="text"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Category (Garage, Home, Kids)"
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
          />
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Card Title"
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs sm:col-span-2"
          />
          <textarea
            rows={2}
            value={detail}
            onChange={(e) => setDetail(e.target.value)}
            placeholder="Specs, contacts, sizes, or Birdsboro house notes..."
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs sm:col-span-2"
          />
          <div className="flex gap-2 items-end">
            <button
              type="submit"
              className="flex-1 py-2 px-3 rounded-lg bg-forest-800 text-white text-xs font-semibold"
            >
              Save Card
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="py-2 px-3 rounded-lg border border-[var(--border-subtle)] text-xs"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {cards.map((c) => (
          <div key={c.id} className="rounded-2xl surface-muted p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="px-2 py-0.5 rounded-full bg-forest-100 text-forest-800 dark:bg-forest-800/60 dark:text-gold-300 text-[10px] font-bold">
                {c.category}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => openEditor(c)}
                  className="p-1 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void onSaveSettings({
                      householdBinderJson: serializeHouseholdBinderCards(
                        cards.filter((x) => x.id !== c.id)
                      ),
                    })
                  }
                  className="p-1 text-[var(--ink-secondary)] hover:text-red-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <h3 className="text-sm font-semibold text-[var(--ink-primary)]">{c.title}</h3>
            <p className="text-xs text-[var(--ink-secondary)] whitespace-pre-line">{c.detail}</p>
          </div>
        ))}
      </div>
    </CollapsibleSection>
  )
}

export function MomDonnaSimpleSupportView({
  data,
  onCreateDonnaItem,
  onToggleItem,
  onSaveSettings,
}: {
  data: BootstrapData
  onCreateDonnaItem: (payload: {
    lane: FamilyLane
    item_type: FamilyItem['item_type']
    title: string
    subtag: string
    due_date: string
    notes: string
  }) => Promise<void>
  onToggleItem: (item: FamilyItem) => Promise<void>
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
}) {
  const [reqTitle, setReqTitle] = useState('')
  const [reqNote, setReqNote] = useState('')
  const [addedBanner, setAddedBanner] = useState(false)

  const donnaItems = useMemo(
    () => data.familyItems.filter((f) => f.lane === 'donna'),
    [data.familyItems]
  )
  const today = todayIso()
  const todayShift = data.shifts.find((s) => s.date === today)
  const clinicName = todayShift
    ? data.clinics.find((c) => c.id === todayShift.clinic_id)?.name || todayShift.clinic_id
    : null

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <section className="rounded-2xl bg-forest-800 text-white p-6 space-y-2 shadow-sm">
        <span className="px-2.5 py-0.5 rounded-full bg-gold-500 text-forest-950 text-xs font-bold uppercase tracking-wider">
          Mom (Donna) · Simple Support View
        </span>
        <h1 className="text-2xl sm:text-3xl font-bold">
          Hi Mom! Need an Errand or Grocery Pickup?
        </h1>
        <p className="text-sm text-gold-300 font-medium">
          {todayShift && clinicName
            ? `Chad's Clinic Today: ${clinicName} (${formatTime12h(todayShift.start_time)} – ${formatTime12h(
                todayShift.end_time
              )})`
            : 'Type anything you need below and it goes straight onto our shared Family Errand List.'}
        </p>
      </section>

      <section className="surface-card rounded-2xl p-5 space-y-4">
        <h2 className="text-lg font-semibold">Add Grocery, Pharmacy, or Household Request</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (!reqTitle.trim()) return
            await onCreateDonnaItem({
              lane: 'donna',
              item_type: 'task',
              title: reqTitle.trim(),
              subtag: 'Mom Request',
              due_date: '',
              notes: reqNote.trim(),
            })
            setReqTitle('')
            setReqNote('')
            setAddedBanner(true)
          }}
          className="space-y-3"
        >
          <input
            type="text"
            value={reqTitle}
            onChange={(e) => {
              setReqTitle(e.target.value)
              setAddedBanner(false)
            }}
            placeholder="What do you need? (e.g. Milk, bread & pharmacy pickup)"
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-4 py-3 text-base"
          />
          <input
            type="text"
            value={reqNote}
            onChange={(e) => setReqNote(e.target.value)}
            placeholder="Optional day or note"
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-4 py-2.5 text-sm"
          />
          <button
            type="submit"
            className="w-full py-3.5 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-base font-bold inline-flex items-center justify-center gap-2"
          >
            <Plus className="w-5 h-5 text-gold-300" />
            Add to Family Errand List
          </button>
          {addedBanner && (
            <p className="text-sm font-semibold text-forest-700 dark:text-gold-300">
              Added to the Family Errand List!
            </p>
          )}
        </form>
      </section>

      <section className="surface-card rounded-2xl p-5 space-y-3">
        <h2 className="text-lg font-semibold">
          Current Errands &amp; Support List ({donnaItems.filter((i) => !i.completed).length} open)
        </h2>
        {donnaItems.length === 0 ? (
          <p className="text-sm text-[var(--ink-secondary)]">All errands are caught up right now!</p>
        ) : (
          <div className="space-y-2.5">
            {donnaItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => void onToggleItem(item)}
                className="w-full text-left rounded-xl surface-muted p-4 flex items-center gap-3"
              >
                {item.completed ? (
                  <CheckCircle2 className="w-6 h-6 text-forest-700 shrink-0" />
                ) : (
                  <Circle className="w-6 h-6 text-[var(--ink-secondary)] shrink-0" />
                )}
                <div>
                  <p
                    className={`text-base font-semibold ${
                      item.completed ? 'line-through text-[var(--ink-secondary)]' : ''
                    }`}
                  >
                    {item.title}
                  </p>
                  {item.notes && (
                    <p className="text-sm text-[var(--ink-secondary)]">{item.notes}</p>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 pt-2">
          <a
            href="tel:"
            className="py-3 rounded-xl border border-[var(--border-subtle)] text-center text-sm font-bold inline-flex items-center justify-center gap-2 hover:bg-[var(--surface-muted)]"
          >
            <Phone className="w-4 h-4" />
            Open Phone
          </a>
          <a
            href="sms:"
            className="py-3 rounded-xl border border-[var(--border-subtle)] text-center text-sm font-bold inline-flex items-center justify-center gap-2 hover:bg-[var(--surface-muted)]"
          >
            <QrCode className="w-4 h-4" />
            Send Text
          </a>
        </div>
      </section>

      <HouseholdFridgeBinderSection settings={data.settings} onSaveSettings={onSaveSettings} />
    </div>
  )
}
