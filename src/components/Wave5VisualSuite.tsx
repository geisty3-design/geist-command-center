import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Camera,
  Download,
  Image as ImageIcon,
  MapPin,
  Navigation,
  Share2,
  Trash2,
  X,
} from 'lucide-react'
import type { Clinic } from '../types'
import {
  computeLeaveByLocal,
  computeReimbursementDollars,
  formatTime12h,
  formatUsd,
  isClinicReimbursable,
} from '../utils/date'

// ============================================================================
// 1. WAVE 5.1: INTERACTIVE 51-CLINIC PA–DE–MD SVG HIGHWAY PIN MAP
// ============================================================================

const BIRDSBORO_COORD: [number, number] = [40.2644, -75.8041]

const CLINIC_COORDS: Record<string, [number, number]> = {
  douglassville: [40.2548, -75.733],
  exeter: [40.3282, -75.8625],
  pottstown: [40.2454, -75.6115],
  wyomissing: [40.3304, -75.966],
  'west-lawn': [40.3235, -75.9972],
  exton: [40.044, -75.635],
  oaks: [40.1292, -75.4543],
  kutztown: [40.518, -75.7775],
  'king-of-prussia': [40.089, -75.396],
  'west-chester': [39.9696, -75.5933],
  macungie: [40.5285, -75.545],
  lansdale: [40.2415, -75.2838],
  'plymouth-meeting': [40.103, -75.274],
  lancaster: [40.056, -76.348],
  'bryn-mawr': [40.0155, -75.316],
  roxborough: [40.032, -75.218],
  whitehall: [40.635, -75.492],
  schnecksville: [40.669, -75.608],
  'drexel-hill': [39.947, -75.292],
  'laurys-station': [40.722, -75.534],
  hatboro: [40.178, -75.105],
  annville: [40.3295, -76.515],
  'ridley-park': [39.882, -75.324],
  doylestown: [40.335, -75.112],
  'south-philly': [39.926, -75.169],
  'port-richmond': [39.988, -75.111],
  'lexington-park': [40.053, -75.048],
  nephi: [40.081, -75.025],
  'bensalem-bristol': [40.128, -74.952],
  torresdale: [40.078, -74.988],
  'bensalem-street': [40.105, -74.945],
  newtown: [40.229, -74.936],
  'york-pine-grove': [39.932, -76.685],
  'oxford-valley': [40.184, -74.872],
  'york-powder-mill': [39.918, -76.701],
  'yardley-floral-vale': [40.219, -74.864],
  hanover: [39.812, -76.983],
  'east-stroudsburg': [41.001, -75.181],
  lewisburg: [40.964, -76.884],
  chambersburg: [39.953, -77.648],
  'hockessin-de': [39.784, -75.691],
  'north-wilmington-de': [39.806, -75.542],
  'newark-de': [39.678, -75.712],
  'middletown-de': [39.449, -75.716],
  'dover-governors-de': [39.145, -75.528],
  'dover-wolf-creek-de': [39.172, -75.505],
  'lewes-de': [38.769, -75.149],
  'sparks-md': [39.538, -76.652],
  'westminster-md': [39.575, -76.996],
  'owings-mills-md': [39.419, -76.782],
  'catonsville-md': [39.272, -76.732],
}

const HIGHWAY_CORRIDORS: [number, number][][] = [
  [
    [40.329, -76.515],
    [40.33, -75.966],
    BIRDSBORO_COORD,
    [40.245, -75.611],
    [40.089, -75.396],
    [39.952, -75.165],
  ],
  [
    [40.669, -75.608],
    [40.518, -75.777],
    [40.33, -75.966],
    [40.056, -76.348],
  ],
  [
    [40.056, -76.348],
    [39.932, -76.685],
    [39.538, -76.652],
    [39.272, -76.732],
  ],
  [
    [40.528, -75.545],
    [40.044, -75.635],
    [39.969, -75.593],
    [39.806, -75.542],
    [39.449, -75.716],
    [39.145, -75.528],
    [38.769, -75.149],
  ],
  [
    [40.33, -75.966],
    [40.964, -76.884],
  ],
  [
    [40.635, -75.492],
    [41.001, -75.181],
  ],
]

type MapRegion = 'ALL' | 'CORE' | 'DE' | 'MD'

function boundsForRegion(region: MapRegion) {
  switch (region) {
    case 'CORE':
      return { minLat: 39.84, maxLat: 40.76, minLon: -76.58, maxLon: -74.82 }
    case 'DE':
      return { minLat: 38.66, maxLat: 40.36, minLon: -76.0, maxLon: -74.98 }
    case 'MD':
      return { minLat: 39.16, maxLat: 40.38, minLon: -77.18, maxLon: -75.68 }
    default:
      return { minLat: 38.65, maxLat: 41.12, minLon: -77.82, maxLon: -74.74 }
  }
}

function clinicStateOf(c: Clinic): 'PA' | 'DE' | 'MD' {
  const addr = c.address || ''
  if (addr.includes(', DE') || c.name.includes('(DE)')) return 'DE'
  if (addr.includes(', MD') || c.name.includes('(MD)')) return 'MD'
  return 'PA'
}

export function InteractiveClinicPinMapWebCard({
  clinics,
  selectedClinic,
  startTime24,
  bufferMin,
  deductionMiles,
  ratePerMile,
  onSelectClinic,
}: {
  clinics: Clinic[]
  selectedClinic?: Clinic
  startTime24: string
  bufferMin: number
  deductionMiles: number
  ratePerMile: number
  onSelectClinic: (clinicId: string) => void
}) {
  const [region, setRegion] = useState<MapRegion>('ALL')
  const bounds = useMemo(() => boundsForRegion(region), [region])

  const project = (lat: number, lon: number): [number, number] => {
    const nx = Math.min(0.95, Math.max(0.05, (lon - bounds.minLon) / (bounds.maxLon - bounds.minLon)))
    const ny = Math.min(0.93, Math.max(0.07, 1 - (lat - bounds.minLat) / (bounds.maxLat - bounds.minLat)))
    return [nx * 800, ny * 360]
  }

  const visibleClinics = useMemo(() => {
    if (region === 'CORE') return clinics.filter((c) => clinicStateOf(c) === 'PA' && c.one_way_miles <= 65)
    if (region === 'DE') return clinics.filter((c) => clinicStateOf(c) === 'DE')
    if (region === 'MD') return clinics.filter((c) => clinicStateOf(c) === 'MD')
    return clinics
  }, [clinics, region])

  const [homeX, homeY] = project(BIRDSBORO_COORD[0], BIRDSBORO_COORD[1])
  const selectedCoord = selectedClinic ? CLINIC_COORDS[selectedClinic.id] : undefined
  const selectedXY = selectedCoord ? project(selectedCoord[0], selectedCoord[1]) : undefined

  const rtMiles = selectedClinic ? Math.round(selectedClinic.one_way_miles * 2 * 10) / 10 : 0
  const eligible = selectedClinic ? isClinicReimbursable(selectedClinic.id) : false
  const payout = selectedClinic
    ? computeReimbursementDollars(rtMiles, deductionMiles, ratePerMile, selectedClinic.id)
    : 0
  const leaveBy = selectedClinic
    ? computeLeaveByLocal(startTime24, selectedClinic.est_drive_minutes, bufferMin)
    : '07:15'

  return (
    <section className="surface-card rounded-3xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-gold-500" />
          <h2 className="text-base sm:text-lg font-extrabold">51-Clinic Highway Pin Map</h2>
        </div>

        <div className="inline-flex p-1 rounded-full bg-[var(--surface-muted)] text-xs">
          {(
            [
              ['ALL', 'Tri-State (51)'],
              ['CORE', '422/222 Core'],
              ['DE', 'DE (7)'],
              ['MD', 'MD (4)'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setRegion(key)}
              className={`px-3 py-1 rounded-full font-bold transition-colors ${
                region === key
                  ? 'bg-forest-800 text-white'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Dark Topographic SVG Map */}
      <div className="relative rounded-2xl overflow-hidden bg-[#081711] border border-white/12">
        <svg viewBox="0 0 800 360" className="w-full h-64 sm:h-72 select-none">
          {/* Distance rings radiating from Birdsboro 19508 */}
          {[95, 195, 310].map((r) => (
            <circle
              key={r}
              cx={homeX}
              cy={homeY}
              r={r}
              fill="none"
              stroke="rgba(255,255,255,0.06)"
              strokeWidth="1"
            />
          ))}

          {/* Highway Corridors */}
          {HIGHWAY_CORRIDORS.map((poly, idx) => {
            const pts = poly
              .map(([lat, lon]) => {
                const [x, y] = project(lat, lon)
                return `${x.toFixed(1)},${y.toFixed(1)}`
              })
              .join(' ')
            return (
              <polyline
                key={idx}
                points={pts}
                fill="none"
                stroke="rgba(52,211,153,0.25)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )
          })}

          {/* Active Route Beam from Birdsboro 19508 -> Selected Clinic */}
          {selectedXY && (
            <line
              x1={homeX}
              y1={homeY}
              x2={selectedXY[0]}
              y2={selectedXY[1]}
              stroke="#F3CE7A"
              strokeWidth="2.8"
              strokeDasharray="6 4"
            />
          )}

          {/* All Clinic Pins */}
          {visibleClinics.map((c) => {
            const coord = CLINIC_COORDS[c.id] || BIRDSBORO_COORD
            const [cx, cy] = project(coord[0], coord[1])
            const isSel = c.id === selectedClinic?.id
            const reimb = isClinicReimbursable(c.id)
            return (
              <g
                key={c.id}
                onClick={() => onSelectClinic(c.id)}
                className="cursor-pointer"
                role="button"
                aria-label={c.name}
              >
                {isSel && <circle cx={cx} cy={cy} r={15} fill="rgba(243,206,122,0.32)" />}
                <circle
                  cx={cx}
                  cy={cy}
                  r={isSel ? 7.5 : 5.2}
                  fill={isSel ? '#F3CE7A' : reimb ? '#34D399' : '#94A3B8'}
                  stroke="#07150F"
                  strokeWidth="2"
                />
                <title>
                  {c.name} · {c.one_way_miles * 2} mi RT
                </title>
              </g>
            )
          })}

          {/* Birdsboro 19508 Home Base Beacon */}
          <circle cx={homeX} cy={homeY} r={11} fill="rgba(227,182,91,0.3)" />
          <circle cx={homeX} cy={homeY} r={5} fill="#F3CE7A" stroke="#07150F" strokeWidth="1.5" />
        </svg>

        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 pointer-events-none">
          <span className="px-2.5 py-1 rounded-full backdrop-blur-md bg-black/50 border border-white/20 text-[10px] font-bold text-gold-300">
            ★ 19508 Home
          </span>
          <span className="px-2.5 py-1 rounded-full backdrop-blur-md bg-black/50 border border-white/20 text-[10px] font-bold text-emerald-300">
            ● Reimb (46)
          </span>
          <span className="px-2.5 py-1 rounded-full backdrop-blur-md bg-black/50 border border-white/20 text-[10px] font-bold text-slate-300">
            ● Local $0 (5)
          </span>
        </div>
      </div>

      {/* Selected Pin Action Bar */}
      {selectedClinic && (
        <div className="rounded-2xl surface-muted px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-extrabold">{selectedClinic.name}</p>
            <p className="text-xs text-[var(--ink-secondary)] tabular-nums">
              Leave 19508 by <strong>{formatTime12h(leaveBy)}</strong> · {rtMiles} mi RT ·{' '}
              <strong>{eligible ? formatUsd(payout) : '$0.00 Local'}</strong>
            </p>
          </div>
          <a
            href={`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
              'Birdsboro, PA 19508'
            )}&destination=${encodeURIComponent(
              selectedClinic.address || `Dermatology Partners ${selectedClinic.name}`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-forest-800 hover:bg-forest-700 text-white text-xs font-extrabold"
          >
            <Navigation className="w-3.5 h-3.5 text-gold-300" />
            Navigate
          </a>
        </div>
      )}
    </section>
  )
}

// ============================================================================
// 2. WAVE 5.2: PHOTO-BACKED CLINIC DOOR / LOT / KIA RECEIPT ATTACHMENTS
// ============================================================================

interface StoredClinicPhoto {
  id: string
  clinicId: string
  tag: 'Door / Keypad' | 'Staff Lot' | 'Kia Receipt'
  dataUrl: string
  createdAt: number
}

const PHOTO_STORAGE_KEY = 'geist_clinic_photo_attachments_v1'

function loadAllClinicPhotos(): StoredClinicPhoto[] {
  try {
    const raw = localStorage.getItem(PHOTO_STORAGE_KEY)
    return raw ? (JSON.parse(raw) as StoredClinicPhoto[]) : []
  } catch {
    return []
  }
}

function saveAllClinicPhotos(list: StoredClinicPhoto[]) {
  try {
    localStorage.setItem(PHOTO_STORAGE_KEY, JSON.stringify(list.slice(0, 40)))
  } catch {
    // quota safe guard
  }
}

export function ClinicPhotoAttachmentWebStrip({
  clinicId,
  clinicName,
}: {
  clinicId: string
  clinicName: string
}) {
  const [tag, setTag] = useState<'Door / Keypad' | 'Staff Lot' | 'Kia Receipt'>('Door / Keypad')
  const [photos, setPhotos] = useState<StoredClinicPhoto[]>(() =>
    loadAllClinicPhotos().filter((p) => p.clinicId === clinicId)
  )
  const [preview, setPreview] = useState<StoredClinicPhoto | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    setPhotos(loadAllClinicPhotos().filter((p) => p.clinicId === clinicId))
  }, [clinicId])

  const handleFile = (file: File) => {
    const reader = new FileReader()
    reader.onload = () => {
      const img = new window.Image()
      img.onload = () => {
        const maxDim = 960
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(img.width * scale))
        canvas.height = Math.max(1, Math.round(img.height * scale))
        const ctx = canvas.getContext('2d')
        if (!ctx) return
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82)
        const item: StoredClinicPhoto = {
          id: `${clinicId}-${Date.now()}`,
          clinicId,
          tag,
          dataUrl,
          createdAt: Date.now(),
        }
        const nextAll = [item, ...loadAllClinicPhotos()]
        saveAllClinicPhotos(nextAll)
        setPhotos(nextAll.filter((p) => p.clinicId === clinicId))
      }
      img.src = String(reader.result || '')
    }
    reader.readAsDataURL(file)
  }

  return (
    <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ImageIcon className="w-4 h-4 text-gold-500" />
          <span className="text-xs font-extrabold">
            Site &amp; Receipt Photos ({photos.length})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['Door / Keypad', 'Staff Lot', 'Kia Receipt'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTag(t)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                tag === t
                  ? 'bg-gold-500 text-forest-950'
                  : 'surface-muted text-[var(--ink-secondary)]'
              }`}
            >
              {t}
            </button>
          ))}

          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) handleFile(f)
              e.target.value = ''
            }}
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-forest-800 text-white text-[11px] font-bold"
          >
            <Camera className="w-3.5 h-3.5 text-gold-300" />
            Add Photo
          </button>
        </div>
      </div>

      {photos.length > 0 && (
        <div className="flex gap-3 overflow-x-auto pb-1">
          {photos.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPreview(p)}
              className="relative w-36 h-24 rounded-2xl overflow-hidden shrink-0 border border-[var(--border-subtle)] group"
            >
              <img src={p.dataUrl} alt={p.tag} className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
              <span className="absolute bottom-2 left-2 text-[10px] font-extrabold text-gold-300">
                {p.tag}
              </span>
            </button>
          ))}
        </div>
      )}

      {preview && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-lg w-full rounded-3xl bg-[var(--surface-card)] p-4 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold">
                {clinicName} · {preview.tag}
              </span>
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="p-1.5 rounded-full hover:bg-[var(--surface-muted)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={preview.dataUrl}
              alt={preview.tag}
              className="w-full max-h-96 object-contain rounded-2xl bg-black/20"
            />
            <div className="flex justify-between">
              <button
                type="button"
                onClick={() => {
                  const next = loadAllClinicPhotos().filter((x) => x.id !== preview.id)
                  saveAllClinicPhotos(next)
                  setPhotos(next.filter((x) => x.clinicId === clinicId))
                  setPreview(null)
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-red-600 text-xs font-bold hover:bg-red-500/10"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="px-4 py-1.5 rounded-full bg-forest-800 text-white text-xs font-bold"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ============================================================================
// 3. WAVE 5.4: GAME-DAY SCOREBOARD BROADCAST PNG CARD GENERATOR (HTML5 CANVAS)
// ============================================================================

export async function shareOrDownloadScoreboardBroadcastPng(params: {
  sportTitle: string
  periodLabel: string
  leftTeam: string
  leftScore: number
  rightTeam: string
  rightScore: number
  telemetryLine: string
  highlightNote: string
}) {
  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = 675
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const grad = ctx.createLinearGradient(0, 0, 1200, 675)
  grad.addColorStop(0, '#07150F')
  grad.addColorStop(0.55, '#102A1E')
  grad.addColorStop(1, '#091912')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 1200, 675)

  // Top gold stadium bar
  ctx.fillStyle = '#E3B65B'
  ctx.fillRect(0, 0, 1200, 12)

  // Header
  ctx.fillStyle = '#F3CE7A'
  ctx.font = 'bold 26px system-ui, -apple-system, sans-serif'
  ctx.fillText(params.sportTitle.toUpperCase(), 68, 76)

  const dateStr = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
  ctx.fillStyle = '#B8D0C3'
  ctx.textAlign = 'right'
  ctx.fillText(`${params.periodLabel}  ·  ${dateStr}`, 1132, 76)
  ctx.textAlign = 'left'

  // Score Boxes
  const drawScoreBox = (x: number, team: string, score: number, winning: boolean) => {
    ctx.fillStyle = 'rgba(6,15,11,0.52)'
    ctx.beginPath()
    ctx.roundRect(x, 126, 510, 336, 32)
    ctx.fill()
    ctx.strokeStyle = 'rgba(227,182,91,0.35)'
    ctx.lineWidth = 3
    ctx.stroke()

    ctx.textAlign = 'center'
    ctx.fillStyle = '#D5E6DC'
    ctx.font = 'bold 34px system-ui, -apple-system, sans-serif'
    ctx.fillText(team.slice(0, 18).toUpperCase(), x + 255, 198)

    ctx.fillStyle = winning ? '#F3CE7A' : '#FFFFFF'
    ctx.font = '800 156px system-ui, -apple-system, sans-serif'
    ctx.fillText(String(score), x + 255, 382)
    ctx.textAlign = 'left'
  }

  const leftWins = params.leftScore >= params.rightScore
  drawScoreBox(64, params.leftTeam || 'Home', params.leftScore, leftWins)
  drawScoreBox(626, params.rightTeam || 'Visitor', params.rightScore, !leftWins)

  // Bottom Telemetry Box
  ctx.fillStyle = 'rgba(6,15,11,0.52)'
  ctx.beginPath()
  ctx.roundRect(64, 498, 1072, 122, 24)
  ctx.fill()

  ctx.fillStyle = '#F3CE7A'
  ctx.font = 'bold 25px system-ui, -apple-system, sans-serif'
  ctx.fillText(params.telemetryLine.slice(0, 68), 94, 546)

  ctx.fillStyle = '#E6F0EB'
  ctx.font = '500 23px system-ui, -apple-system, sans-serif'
  ctx.fillText(
    (params.highlightNote || 'Geist Command Center · Birdsboro Sideline Broadcast').slice(0, 76),
    94,
    588
  )

  const blob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) return

  const fileName = `geist-scoreboard-${Date.now()}.png`
  const file = new File([blob], fileName, { type: 'image/png' })
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        title: params.sportTitle,
        text: `${params.sportTitle} (${params.periodLabel}): ${params.leftTeam} ${params.leftScore} — ${params.rightTeam} ${params.rightScore}`,
        files: [file],
      })
      return
    } catch {
      // fall through to download
    }
  }

  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 3000)
}

export function ShareScoreboardCardButton({
  onClick,
}: {
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gold-500 hover:bg-gold-400 text-forest-950 text-xs font-extrabold shadow-xs transition-colors"
    >
      <Share2 className="w-3.5 h-3.5" />
      <span>Share Score Card</span>
      <Download className="w-3 h-3 opacity-70" />
    </button>
  )
}
