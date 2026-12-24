import { useMemo, useRef, useState } from 'react'
import {
  BookOpen,
  Check,
  ClipboardCopy,
  Coffee,
  ExternalLink,
  Plus,
  Share2,
  Trash2,
  Upload,
  Users,
} from 'lucide-react'
import type { FamilyLane, JournalEntry } from '../types'
import { formatDisplayDate, todayIso } from '../utils/date'
import { EVENING_PROMPTS, MORNING_PROMPTS } from './AnchorJournalModule'

// ============================================================================
// WAVE 9 (v3.4.0) — GOOGLE DREAMBEANS & PIXEL JOURNAL BRIDGE (WEB PWA)
// - Dreambeans by Google Labs: https://labs.google/dreambeans
// - Google Pixel Journal: com.google.android.apps.pixel.aurelius (journals.zip)
// Uses identical `dreambeansShelfJson` schema as Android for seamless Drive sync!
// ============================================================================

export const DREAMBEANS_WEB_URL = 'https://labs.google/dreambeans'
export const PIXEL_JOURNAL_PLAY_URL =
  'https://play.google.com/store/apps/details?id=com.google.android.apps.pixel.aurelius'

export interface DreambeansIdeaWebItem {
  id: string
  dateIso: string
  title: string
  body: string
  source: string
  categoryTag: string
  promotedToAnchor: boolean
  promotedToFamily: boolean
}

export interface ParsedWebPixelJournalEntry {
  dateIso: string
  mode: 'morning' | 'evening'
  title: string
  prompt_1: string
  prompt_2: string
  prompt_3: string
  prompt_4: string
  prompt_5: string
}

export function parseDreambeansShelfJson(raw?: string): DreambeansIdeaWebItem[] {
  if (!raw) return []
  try {
    const arr = JSON.parse(raw)
    if (!Array.isArray(arr)) return []
    return arr.map((o, idx) => ({
      id: String(o.id || `db-${idx}`),
      dateIso: String(o.dateIso || todayIso()),
      title: String(o.title || 'Dreambeans Idea'),
      body: String(o.body || ''),
      source: String(o.source || 'Dreambeans'),
      categoryTag: String(o.categoryTag || 'Anchor'),
      promotedToAnchor: Boolean(o.promotedToAnchor),
      promotedToFamily: Boolean(o.promotedToFamily),
    }))
  } catch {
    return []
  }
}

export function formatAnchorForPixelJournalWeb(
  dateIso: string,
  mode: 'morning' | 'evening',
  answers: [string, string, string, string, string]
): { title: string; body: string } {
  const friendly = formatDisplayDate(dateIso)
  const title =
    mode === 'morning'
      ? `☀ Morning Anchor — ${friendly}`
      : `☾ Evening Reflection — ${friendly}`
  const prompts = mode === 'morning' ? MORNING_PROMPTS : EVENING_PROMPTS
  const lines: string[] = [title, '']
  let hasContent = false
  prompts.forEach((q, idx) => {
    const ans = (answers[idx] || '').trim()
    if (ans) {
      hasContent = true
      lines.push(`${idx + 1}. ${q}`)
      lines.push(ans)
      lines.push('')
    }
  })
  if (!hasContent) {
    prompts.forEach((q, idx) => lines.push(`${idx + 1}. ${q}`))
    lines.push('')
  }
  lines.push(`— Logged in Geist Command Center (${dateIso})`)
  return { title, body: lines.join('\n').trim() }
}

// ----------------------------------------------------------------------------
// Browser-Native PKZIP (`journals.zip`) & HTML Parser (Zero npm dependencies)
// ----------------------------------------------------------------------------

async function extractTextFilesFromZipBuffer(buffer: ArrayBuffer): Promise<Record<string, string>> {
  const bytes = new Uint8Array(buffer)
  const view = new DataView(buffer)
  const out: Record<string, string> = {}

  // Locate End of Central Directory (EOCD) signature 0x06054b50
  let eocdOffset = -1
  const minPos = Math.max(0, bytes.length - 65557)
  for (let i = bytes.length - 22; i >= minPos; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i
      break
    }
  }
  if (eocdOffset < 0) {
    throw new Error('Invalid ZIP file header.')
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true)
  const cdOffset = view.getUint32(eocdOffset + 16, true)
  const decoder = new TextDecoder('utf-8')

  let ptr = cdOffset
  for (let e = 0; e < totalEntries && ptr + 46 <= bytes.length; e++) {
    if (view.getUint32(ptr, true) !== 0x02014b50) break
    const compressionMethod = view.getUint16(ptr + 10, true)
    const compressedSize = view.getUint32(ptr + 20, true)
    const nameLen = view.getUint16(ptr + 28, true)
    const extraLen = view.getUint16(ptr + 30, true)
    const commentLen = view.getUint16(ptr + 32, true)
    const localHeaderOffset = view.getUint32(ptr + 42, true)

    const entryName = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen))
    ptr += 46 + nameLen + extraLen + commentLen

    const lower = entryName.toLowerCase()
    if (
      lower.endsWith('/') ||
      (!lower.endsWith('.html') &&
        !lower.endsWith('.htm') &&
        !lower.endsWith('.txt') &&
        !lower.endsWith('.md'))
    ) {
      continue
    }

    if (
      localHeaderOffset + 30 > bytes.length ||
      view.getUint32(localHeaderOffset, true) !== 0x04034b50
    ) {
      continue
    }
    const localNameLen = view.getUint16(localHeaderOffset + 26, true)
    const localExtraLen = view.getUint16(localHeaderOffset + 28, true)
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen
    const rawSlice = bytes.subarray(dataStart, dataStart + compressedSize)

    if (compressionMethod === 0) {
      out[entryName] = decoder.decode(rawSlice)
    } else if (compressionMethod === 8 && typeof DecompressionStream !== 'undefined') {
      const ds = new DecompressionStream('deflate-raw')
      const writer = ds.writable.getWriter()
      writer.write(rawSlice)
      writer.close()
      const decompressedBuf = await new Response(ds.readable).arrayBuffer()
      out[entryName] = decoder.decode(decompressedBuf)
    }
  }
  return out
}

function stripHtmlClean(html: string): string {
  return html
    .replace(/<(script|style|head)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|li|h[1-6]|article|section|blockquote|tr)>/gi, '\n\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;|&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function extractDateIsoWeb(blob: string): string | null {
  const isoMatch = blob.match(/\b(20\d{2})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/)
  if (isoMatch) return isoMatch[0]
  const compact = blob.match(/\b(20\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])\b/)
  if (compact) return `${compact[1]}-${compact[2]}-${compact[3]}`
  const monthMap: Record<string, string> = {
    jan: '01',
    feb: '02',
    mar: '03',
    apr: '04',
    may: '05',
    jun: '06',
    jul: '07',
    aug: '08',
    sep: '09',
    oct: '10',
    nov: '11',
    dec: '12',
  }
  const mName = blob.match(
    /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{1,2}),?\s+(20\d{2})\b/i
  )
  if (mName) {
    const mm = monthMap[mName[1].slice(0, 3).toLowerCase()]
    const dd = String(Number(mName[2])).padStart(2, '0')
    if (mm) return `${mName[3]}-${mm}-${dd}`
  }
  return null
}

function parseSingleEntryContentWeb(
  fileName: string,
  rawContent: string
): ParsedWebPixelJournalEntry | null {
  if (!rawContent.trim()) return null
  const isHtml = /<(?:html|body|p|div|article)\b/i.test(rawContent)
  const headingMatch = rawContent.match(/<(?:h1|h2|title)[^>]*>([\s\S]*?)<\/(?:h1|h2|title)>/i)
  const heading = headingMatch ? stripHtmlClean(headingMatch[1]).split('\n')[0].trim() : ''
  const dtMatch = rawContent.match(/datetime=["']([^"']+)["']/i)
  const dtAttr = dtMatch ? dtMatch[1] : ''
  const timeInnerMatch = rawContent.match(/<time[^>]*>([\s\S]*?)<\/time>/i)
  const timeInner = timeInnerMatch ? stripHtmlClean(timeInnerMatch[1]) : ''
  const bodySource = isHtml ? rawContent.replace(/<time[^>]*>[\s\S]*?<\/time>/gi, '') : rawContent
  const cleanText = isHtml ? stripHtmlClean(bodySource) : bodySource.trim()
  if (!cleanText) return null

  const headerBlob = `${fileName} ${dtAttr} ${timeInner} ${heading} ${cleanText.slice(0, 260)}`
  const dateIso = extractDateIsoWeb(headerBlob) || todayIso()
  const lowerHeader = headerBlob.toLowerCase()
  let mode: 'morning' | 'evening' = 'morning'
  if (lowerHeader.includes('evening reflection') || lowerHeader.includes('☾')) {
    mode = 'evening'
  } else {
    const t24 = headerBlob.match(/(?:T|\b)([01]?\d|2[0-3]):([0-5]\d)/)
    if (t24 && Number(t24[1]) >= 16) mode = 'evening'
  }

  const paragraphs = cleanText
    .split(/\n\s*\n/)
    .map((s) => s.trim())
    .filter((s) => s && s.toLowerCase() !== heading.toLowerCase())

  const list = paragraphs.length ? paragraphs : [cleanText]
  const prefix =
    heading && !list[0].startsWith(heading) ? `[Pixel Journal · ${heading}] ` : '[Pixel Journal] '

  return {
    dateIso,
    mode,
    title: heading || `Pixel Journal (${dateIso})`,
    prompt_1: `${prefix}${list[0] || ''}`.trim(),
    prompt_2: list[1] || '',
    prompt_3: list[2] || '',
    prompt_4: list[3] || '',
    prompt_5: list.length > 4 ? list.slice(4).join('\n\n') : '',
  }
}

export async function parsePixelJournalFileWeb(
  file: File
): Promise<ParsedWebPixelJournalEntry[]> {
  const lower = file.name.toLowerCase()
  if (lower.endsWith('.zip')) {
    const buf = await file.arrayBuffer()
    const extracted = await extractTextFilesFromZipBuffer(buf)
    const keys = Object.keys(extracted)
    const nonIndex = keys.filter((k) => {
      const base = k.split('/').pop()?.toLowerCase()
      return base !== 'index.html' && base !== 'index.htm'
    })
    const targetKeys = nonIndex.length > 0 ? nonIndex : keys
    const used = new Set<string>()
    const out: ParsedWebPixelJournalEntry[] = []
    for (const k of targetKeys.sort()) {
      const parsed = parseSingleEntryContentWeb(k, extracted[k])
      if (!parsed) continue
      const slot = `${parsed.dateIso}_${parsed.mode}`
      if (!used.has(slot)) {
        used.add(slot)
        out.push(parsed)
      } else {
        const altMode = parsed.mode === 'morning' ? 'evening' : 'morning'
        out.push({ ...parsed, mode: altMode })
        used.add(`${parsed.dateIso}_${altMode}`)
      }
    }
    return out
  }

  const text = await file.text()
  const single = parseSingleEntryContentWeb(file.name, text)
  return single ? [single] : []
}

// ============================================================================
// 1. TODAY VIEW COMPACT QUICK-LAUNCH BAR (DREAMBEANS + PIXEL JOURNAL)
// ============================================================================

export function DreambeansQuickWebBar({
  onJumpToJournal,
}: {
  onJumpToJournal: () => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <a
        href={DREAMBEANS_WEB_URL}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-forest-800 hover:bg-forest-700 text-white text-xs font-extrabold transition-colors"
      >
        <Coffee className="w-3.5 h-3.5 text-gold-300" />
        Brew Dreambeans
        <ExternalLink className="w-3 h-3 opacity-75" />
      </a>

      <a
        href={PIXEL_JOURNAL_PLAY_URL}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full surface-card border border-[var(--border-subtle)] hover:bg-[var(--surface-muted)] text-xs font-bold transition-colors"
      >
        <BookOpen className="w-3.5 h-3.5 text-forest-700 dark:text-gold-300" />
        Pixel Journal
      </a>

      <button
        type="button"
        onClick={onJumpToJournal}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full surface-card border border-[var(--border-subtle)] hover:bg-[var(--surface-muted)] text-xs font-bold transition-colors"
      >
        <Share2 className="w-3.5 h-3.5 text-forest-700 dark:text-gold-300" />
        Anchor ⇄ Journal Bridge
      </button>
    </div>
  )
}

// ============================================================================
// 2. FULL DREAMBEANS & PIXEL JOURNAL BRIDGE CARD IN ANCHOR JOURNAL
// ============================================================================

export function DreambeansAndPixelJournalWebCard({
  entries,
  settings,
  selectedDate,
  activeMode,
  activeAnswers,
  onSaveSettings,
  onSaveJournalEntry,
  onAppendPromptAnswer,
  onCreateFamilyItem,
}: {
  entries: JournalEntry[]
  settings: Record<string, string>
  selectedDate: string
  activeMode: 'morning' | 'evening'
  activeAnswers: [string, string, string, string, string]
  onSaveSettings: (patch: Record<string, string>) => Promise<void>
  onSaveJournalEntry: (payload: {
    entry_date: string
    mode: 'morning' | 'evening'
    prompt_1: string
    prompt_2: string
    prompt_3: string
    prompt_4: string
    prompt_5: string
  }) => Promise<void>
  onAppendPromptAnswer: (slotIndexZeroBased: number, snippet: string) => void
  onCreateFamilyItem?: (payload: {
    lane: FamilyLane
    item_type: 'task' | 'schedule' | 'note'
    title: string
    subtag: string
    due_date: string
    notes: string
  }) => Promise<void>
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [statusMsg, setStatusMsg] = useState('')
  const [copiedReflect, setCopiedReflect] = useState(false)
  const [showAddForm, setShowAddForm] = useState(false)
  const [ideaTitle, setIdeaTitle] = useState('')
  const [ideaBody, setIdeaBody] = useState('')
  const [ideaTag, setIdeaTag] = useState('Anchor')

  const shelfItems = useMemo(
    () => parseDreambeansShelfJson(settings.dreambeansShelfJson),
    [settings.dreambeansShelfJson]
  )

  const handleCopyOrShareToPixelJournal = async () => {
    const { title, body } = formatAnchorForPixelJournalWeb(selectedDate, activeMode, activeAnswers)
    await navigator.clipboard?.writeText(body)
    setCopiedReflect(true)
    setTimeout(() => setCopiedReflect(false), 2600)
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text: body })
      } catch {
        // user dismissed native share sheet; clipboard still holds clean text
      }
    }
  }

  const handleImportArchive = async (file: File) => {
    try {
      setStatusMsg(`Importing ${file.name}…`)
      const parsedList = await parsePixelJournalFileWeb(file)
      if (!parsedList.length) {
        setStatusMsg('No readable HTML or text entries found in that archive.')
        return
      }
      for (const imp of parsedList) {
        const existing = entries.find(
          (e) => e.entry_date === imp.dateIso && e.mode === imp.mode
        )
        const merge = (cur: string, inc: string) =>
          !inc ? cur : !cur ? inc : cur.includes(inc) ? cur : `${cur}\n\n${inc}`

        await onSaveJournalEntry({
          entry_date: imp.dateIso,
          mode: imp.mode,
          prompt_1: existing ? merge(existing.prompt_1, imp.prompt_1) : imp.prompt_1,
          prompt_2: existing ? merge(existing.prompt_2, imp.prompt_2) : imp.prompt_2,
          prompt_3: existing ? merge(existing.prompt_3, imp.prompt_3) : imp.prompt_3,
          prompt_4: existing ? merge(existing.prompt_4, imp.prompt_4) : imp.prompt_4,
          prompt_5: existing ? merge(existing.prompt_5, imp.prompt_5) : imp.prompt_5,
        })
      }
      setStatusMsg(
        `Imported ${parsedList.length} Pixel Journal ${parsedList.length === 1 ? 'entry' : 'entries'} into your Anchor Journal!`
      )
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Could not parse Pixel Journal archive.')
    }
  }

  return (
    <section className="rounded-3xl surface-card border border-[var(--border-subtle)] p-5 sm:p-6 space-y-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-forest-800 text-gold-300 flex items-center justify-center">
            <Coffee className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-extrabold">
              Google Dreambeans &amp; Pixel Journal Two-Way Bridge
            </h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              Import Pixel <code className="font-mono">journals.zip</code> archives, cross-post your 5 prompts &amp; save Dreambeans daily stories
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={DREAMBEANS_WEB_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-forest-800 hover:bg-forest-700 text-white text-xs font-extrabold"
          >
            <Coffee className="w-3.5 h-3.5 text-gold-300" />
            Open Dreambeans
          </a>

          <button
            type="button"
            onClick={handleCopyOrShareToPixelJournal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-gold-500 hover:bg-gold-400 text-forest-950 text-xs font-extrabold"
          >
            <ClipboardCopy className="w-3.5 h-3.5" />
            {copiedReflect ? 'Copied for Pixel Journal!' : 'Send → Pixel Journal'}
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border border-[var(--border-subtle)] hover:bg-[var(--surface-muted)] text-xs font-bold"
          >
            <Upload className="w-3.5 h-3.5" />
            Import journals.zip / .html
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".zip,.html,.htm,.txt,.md"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) handleImportArchive(f)
              e.target.value = ''
            }}
          />
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-2xl bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 px-3.5 py-2.5 text-xs font-bold">
          {statusMsg}
        </div>
      )}

      <div className="rounded-2xl surface-muted p-3.5 text-xs text-[var(--ink-secondary)] space-y-1">
        <div>
          • <strong>Dreambeans / Pixel Journal → Geist on Pixel:</strong> Tap <strong>Share → Save to Geist Command Center</strong> inside either app on your Pixel phone.
        </div>
        <div>
          • <strong>Pixel Journal Archive → Geist:</strong> In Pixel Journal Settings → <em>Export your journal</em> (<code className="font-mono">journals.zip</code>), then click <strong>Import journals.zip</strong> above.
        </div>
        <div>
          • <strong>Geist → Dreambeans:</strong> Dreambeans reads your connected <code className="font-mono">Geisty3@gmail.com</code> Google Calendar — any clinic shift, Frontier event, or family plan you tap <strong>+ GCal</strong> on feeds your daily brew automatically.
        </div>
      </div>

      {/* Dreambeans Brew & Ideas Shelf */}
      <div className="space-y-3 pt-1">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-extrabold">Dreambeans Brew &amp; Ideas Shelf ({shelfItems.length})</h4>
            <p className="text-[11px] text-[var(--ink-secondary)]">
              Synced across your Pixel app &amp; Web PWA via Google Drive
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--surface-muted)] hover:bg-forest-800 hover:text-white text-xs font-bold transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            {showAddForm ? 'Close' : 'Save Brew Idea'}
          </button>
        </div>

        {showAddForm && (
          <div className="rounded-2xl surface-muted p-3.5 space-y-2.5 border border-[var(--border-subtle)]">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                placeholder="Dreambeans Story / Idea Title"
                value={ideaTitle}
                onChange={(e) => setIdeaTitle(e.target.value)}
                className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
              />
              <select
                value={ideaTag}
                onChange={(e) => setIdeaTag(e.target.value)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs font-bold"
              >
                <option value="Anchor">Anchor</option>
                <option value="Family">Family</option>
                <option value="Scouting">Scouting</option>
                <option value="Idea">Idea</option>
              </select>
            </div>
            <textarea
              rows={2}
              placeholder="Takeaway, link, or plan details…"
              value={ideaBody}
              onChange={(e) => setIdeaBody(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs"
            />
            <button
              type="button"
              onClick={async () => {
                if (!ideaTitle.trim() && !ideaBody.trim()) return
                const created: DreambeansIdeaWebItem = {
                  id: `db-${Date.now()}`,
                  dateIso: todayIso(),
                  title: ideaTitle.trim() || 'Dreambeans Idea',
                  body: ideaBody.trim(),
                  source: 'Dreambeans',
                  categoryTag: ideaTag,
                  promotedToAnchor: false,
                  promotedToFamily: false,
                }
                await onSaveSettings({
                  dreambeansShelfJson: JSON.stringify([created, ...shelfItems]),
                })
                setIdeaTitle('')
                setIdeaBody('')
                setShowAddForm(false)
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-forest-800 text-white text-xs font-extrabold"
            >
              <Check className="w-3.5 h-3.5 text-gold-300" />
              Save to Dreambeans Shelf
            </button>
          </div>
        )}

        {shelfItems.length > 0 && (
          <div className="space-y-2">
            {shelfItems.map((idea) => (
              <div
                key={idea.id}
                className="rounded-2xl surface-muted p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-gold-500/20 text-[10px] font-extrabold">
                      {idea.source}
                    </span>
                    <span className="text-xs font-extrabold truncate">{idea.title}</span>
                  </div>
                  {idea.body && (
                    <p className="text-xs text-[var(--ink-secondary)] line-clamp-2">{idea.body}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      const snippet = `[${idea.source} · ${idea.title}] ${idea.body || idea.title}`.trim()
                      onAppendPromptAnswer(4, snippet)
                      const next = shelfItems.map((x) =>
                        x.id === idea.id ? { ...x, promotedToAnchor: true } : x
                      )
                      await onSaveSettings({ dreambeansShelfJson: JSON.stringify(next) })
                    }}
                    className="px-3 py-1.5 rounded-full bg-forest-800 text-white text-xs font-bold"
                  >
                    {idea.promotedToAnchor ? '✓ In Prompt #5' : '→ Prompt #5 (Looking Forward)'}
                  </button>

                  {onCreateFamilyItem && (
                    <button
                      type="button"
                      onClick={async () => {
                        await onCreateFamilyItem({
                          lane: 'alyssa',
                          item_type: 'note',
                          title: idea.title,
                          subtag: idea.source,
                          due_date: '',
                          notes: idea.body,
                        })
                        const next = shelfItems.map((x) =>
                          x.id === idea.id ? { ...x, promotedToFamily: true } : x
                        )
                        await onSaveSettings({ dreambeansShelfJson: JSON.stringify(next) })
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[var(--border-subtle)] text-xs font-bold hover:bg-[var(--surface-card)]"
                    >
                      <Users className="w-3 h-3" />
                      {idea.promotedToFamily ? '✓ Family Hub' : '→ Family Hub'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={async () => {
                      const next = shelfItems.filter((x) => x.id !== idea.id)
                      await onSaveSettings({ dreambeansShelfJson: JSON.stringify(next) })
                    }}
                    className="p-1.5 text-[var(--ink-secondary)] hover:text-red-600"
                    title="Delete shelf item"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
