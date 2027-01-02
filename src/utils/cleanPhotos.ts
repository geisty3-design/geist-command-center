// ============================================================================
// WAVE 16 (v9.1.0) — CLEAN PHOTOGRAPHIC POLISH & PORTABLE PHOTO CODEC
// 1:1 Schema-Compatible with Android `Version91Wave16Engine.kt`
// ============================================================================

export type HomeBannerMode = 'AUTO_DAY_NIGHT' | 'CUSTOM_PHOTO' | 'HIDDEN'

export interface HomeScenicSpec {
  id: 'MORNING_SUNRISE' | 'DAYLIGHT_CLINIC' | 'DAYLIGHT_TRAIL' | 'TWILIGHT_LAKE'
  caption: string
  mediaUrl: string
}

export function normalizeHomeBannerMode(raw?: string): HomeBannerMode {
  const clean = (raw || '').trim().toUpperCase()
  if (clean === 'CUSTOM_PHOTO') return 'CUSTOM_PHOTO'
  if (clean === 'HIDDEN') return 'HIDDEN'
  return 'AUTO_DAY_NIGHT'
}

export function resolveHomeDayNightScene(hour24: number, isWorkDay: boolean): HomeScenicSpec {
  const h = ((hour24 % 24) + 24) % 24
  if (h >= 5 && h <= 10) {
    return {
      id: 'MORNING_SUNRISE',
      caption: 'Pennsylvania Morning',
      mediaUrl: './media/photo_hawk_mountain.jpg',
    }
  }
  if (h >= 11 && h <= 17) {
    return isWorkDay
      ? {
          id: 'DAYLIGHT_CLINIC',
          caption: 'Workday Schedule',
          mediaUrl: './media/photo_clinic_pavilion.jpg',
        }
      : {
          id: 'DAYLIGHT_TRAIL',
          caption: 'Clear Daylight',
          mediaUrl: './media/photo_trail_compass.jpg',
        }
  }
  return {
    id: 'TWILIGHT_LAKE',
    caption: 'Calm Evening',
    mediaUrl: './media/photo_campfire_lake.jpg',
  }
}

export function rankPhotoKey(scoutKey: string, rankId: string): string {
  return `${scoutKey.trim().toLowerCase()}:${rankId.trim().toLowerCase()}`
}

export function parseKeyedPhotoMap(rawJson?: string): Record<string, string> {
  if (!rawJson) return {}
  try {
    const parsed = JSON.parse(rawJson)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const out: Record<string, string> = {}
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === 'string' && k.trim() && v.trim()) {
          out[k.trim()] = v.trim()
        }
      }
      return out
    }
  } catch {
    // ignore malformed json
  }
  return {}
}

export function setKeyedPhoto(rawJson: string | undefined, key: string, dataUri: string): string {
  const map = { ...parseKeyedPhotoMap(rawJson) }
  const cleanKey = key.trim()
  const cleanUri = dataUri.trim()
  if (!cleanKey) return JSON.stringify(map)
  if (!cleanUri) {
    delete map[cleanKey]
  } else {
    map[cleanKey] = cleanUri
  }
  return JSON.stringify(map)
}

export async function compressImageFileToDataUri(
  file: File,
  maxDimension = 840,
  quality = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read selected photo'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Invalid image file'))
      img.onload = () => {
        const w = img.naturalWidth || img.width || 1
        const h = img.naturalHeight || img.height || 1
        const scale = Math.min(1, maxDimension / Math.max(w, h))
        const targetW = Math.max(1, Math.round(w * scale))
        const targetH = Math.max(1, Math.round(h * scale))
        const canvas = document.createElement('canvas')
        canvas.width = targetW
        canvas.height = targetH
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(String(reader.result || ''))
          return
        }
        ctx.drawImage(img, 0, 0, targetW, targetH)
        resolve(canvas.toDataURL('image/jpeg', quality))
      }
      img.src = String(reader.result || '')
    }
    reader.readAsDataURL(file)
  })
}

export interface Ps5PosterPalette {
  topHex: string
  bottomHex: string
  accentHex: string
  shortBadge: string
  monogram: string
}

export function resolvePs5PosterPalette(id: string, title: string): Ps5PosterPalette {
  const lower = `${id} ${title}`.toLowerCase()
  if (lower.includes('college football') || lower.includes('cfb')) {
    return { topHex: '#0A2240', bottomHex: '#1E3A8A', accentHex: '#93C5FD', shortBadge: 'EA SPORTS · CFB 27', monogram: 'CFB' }
  }
  if (lower.includes('madden')) {
    return { topHex: '#06392F', bottomHex: '#0F766E', accentHex: '#5EEAD4', shortBadge: 'NFL · MADDEN 27', monogram: 'M27' }
  }
  if (lower.includes('mlb') || lower.includes('the show')) {
    return { topHex: '#7F1D1D', bottomHex: '#B91C1C', accentHex: '#FECACA', shortBadge: 'MLB THE SHOW 26', monogram: 'MLB' }
  }
  if (lower.includes('miles morales')) {
    return { topHex: '#18181B', bottomHex: '#991B1B', accentHex: '#F87171', shortBadge: 'MARVEL · PS5', monogram: 'MM' }
  }
  if (lower.includes('spider-man 2')) {
    return { topHex: '#7F1D1D', bottomHex: '#1E1B4B', accentHex: '#FCA5A5', shortBadge: 'MARVEL · PS5', monogram: 'SM2' }
  }
  if (lower.includes('spider-man')) {
    return { topHex: '#991B1B', bottomHex: '#1D4ED8', accentHex: '#BFDBFE', shortBadge: 'MARVEL · PS5', monogram: 'SM1' }
  }
  if (lower.includes('hogwarts')) {
    return { topHex: '#1E1B4B', bottomHex: '#4C1D95', accentHex: '#DDD6FE', shortBadge: 'WIZARDING WORLD', monogram: 'HL' }
  }
  if (lower.includes('survivor')) {
    return { topHex: '#1E293B', bottomHex: '#0369A1', accentHex: '#BAE6FD', shortBadge: 'STAR WARS JEDI', monogram: 'JS' }
  }
  if (lower.includes('fallen order') || lower.includes('jedi')) {
    return { topHex: '#0F172A', bottomHex: '#1D4ED8', accentHex: '#93C5FD', shortBadge: 'STAR WARS JEDI', monogram: 'JFO' }
  }
  if (lower.includes('jurassic')) {
    return { topHex: '#134E4A', bottomHex: '#0F766E', accentHex: '#99F6E4', shortBadge: 'PARK SIMULATOR', monogram: 'JWE' }
  }
  if (lower.includes('watch dogs')) {
    return { topHex: '#111827', bottomHex: '#374151', accentHex: '#67E8F9', shortBadge: 'DEDSEC · OPEN WORLD', monogram: 'WD' }
  }
  if (lower.includes('nba') || lower.includes('2k')) {
    return { topHex: '#1E3A8A', bottomHex: '#991B1B', accentHex: '#DBEAFE', shortBadge: 'BASKETBALL', monogram: '2K' }
  }
  if (lower.includes('nhl')) {
    return { topHex: '#1E293B', bottomHex: '#C2410C', accentHex: '#FED7AA', shortBadge: 'EA SPORTS HOCKEY', monogram: 'NHL' }
  }
  const initials =
    title
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || 'PS5'
  return { topHex: '#0F172A', bottomHex: '#1E40AF', accentHex: '#BFDBFE', shortBadge: 'PLAYSTATION 5', monogram: initials }
}

// ============================================================================
// WAVE 17 (v9.2.0) — MULTI-PHOTO MEMORIES (1..3), SIGNED 3-PART BLUE CARDS,
// SHIFT / SHARED-LIST / PS5 PHOTO-MODE ATTACHMENTS & PIXEL JOURNAL FILE SHARE
// 1:1 Schema-Compatible with Android `Version92Wave17Engine.kt`
// ============================================================================

export const MAX_MULTI_PHOTOS_PER_ENTRY = 3

export function journalPhotoEntryKey(dateIso: string, mode: string): string {
  return `${dateIso.trim()}:${mode.trim().toLowerCase()}`
}

export function counselorBlueCardPhotoKey(scoutProgressId: string): string {
  return `counselor:${scoutProgressId.trim()}`
}

export function youthBlueCardPhotoKey(scoutKey: string, badgeId: string): string {
  return `youth:${scoutKey.trim().toLowerCase()}:${badgeId.trim().toLowerCase()}`
}

export function parseMultiPhotoGalleryMap(rawJson?: string): Record<string, string[]> {
  if (!rawJson) return {}
  try {
    const parsed = JSON.parse(rawJson)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const out: Record<string, string[]> = {}
      for (const [k, v] of Object.entries(parsed)) {
        const cleanKey = k.trim()
        if (cleanKey && Array.isArray(v)) {
          const items = v
            .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
            .map((item) => item.trim())
            .slice(0, MAX_MULTI_PHOTOS_PER_ENTRY)
          if (items.length > 0) {
            out[cleanKey] = items
          }
        }
      }
      return out
    }
  } catch {
    // ignore malformed json
  }
  return {}
}

export function photosForGalleryKey(rawJson: string | undefined, key: string): string[] {
  return parseMultiPhotoGalleryMap(rawJson)[key.trim()] || []
}

export function addMultiPhoto(
  rawJson: string | undefined,
  key: string,
  dataUri: string,
  maxPhotos = MAX_MULTI_PHOTOS_PER_ENTRY
): string {
  const map = { ...parseMultiPhotoGalleryMap(rawJson) }
  const cleanKey = key.trim()
  const cleanUri = dataUri.trim()
  if (!cleanKey || !cleanUri) return JSON.stringify(map)
  const current = map[cleanKey] || []
  const deduped = Array.from(new Set([...current, cleanUri]))
  map[cleanKey] = deduped.slice(-Math.max(1, maxPhotos))
  return JSON.stringify(map)
}

export function removeMultiPhotoAt(rawJson: string | undefined, key: string, index: number): string {
  const map = { ...parseMultiPhotoGalleryMap(rawJson) }
  const cleanKey = key.trim()
  const current = map[cleanKey] || []
  if (index < 0 || index >= current.length) return JSON.stringify(map)
  const next = current.filter((_, idx) => idx !== index)
  if (next.length === 0) {
    delete map[cleanKey]
  } else {
    map[cleanKey] = next
  }
  return JSON.stringify(map)
}

export function dataUriToShareFile(dataUri: string, filename: string): File | null {
  try {
    const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUri.trim())
    if (!match) return null
    const mime = match[1]
    const b64 = match[2]
    const bin = atob(b64)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i)
    }
    return new File([bytes], filename, { type: mime })
  } catch {
    return null
  }
}

export async function shareJournalEntryWithPhotosWeb(
  title: string,
  text: string,
  photoDataUris: string[]
): Promise<'shared-with-photos' | 'shared-text' | 'copied'> {
  const files = photoDataUris
    .slice(0, MAX_MULTI_PHOTOS_PER_ENTRY)
    .map((uri, idx) => dataUriToShareFile(uri, `geist_journal_${idx + 1}.jpg`))
    .filter((f): f is File => f !== null)

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    if (files.length > 0 && typeof navigator.canShare === 'function' && navigator.canShare({ files })) {
      await navigator.share({ title, text, files })
      return 'shared-with-photos'
    }
    await navigator.share({ title, text })
    return 'shared-text'
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard) {
    await navigator.clipboard.writeText(`${title}\n\n${text}`)
  }
  return 'copied'
}
