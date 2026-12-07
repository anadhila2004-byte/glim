import { useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpDown,
  Check,
  ChevronDown,
  ImagePlus,
  MapPin,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Upload,
  UserRound,
  ZoomIn,
} from 'lucide-react'

const FLYER_WIDTH = 492
const FLYER_HEIGHT = 605
const RENDER_SCALE = 2
const TEMPLATE_CROP = { x: 0, y: 5, width: 477, height: 596 }
const PHOTO_FRAME = { x: 284, y: 62, width: 166, height: 232 }
const PHOTO_FILE_TYPES = ['image/jpeg', 'image/png']

type CropPosition = {
  x: number
  y: number
}

function drawFlyer(
  canvas: HTMLCanvasElement,
  template: HTMLImageElement,
  photo: HTMLImageElement | null,
  name: string,
  location: string,
  zoom: number,
  position: CropPosition,
) {
  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('Your browser could not create a flyer preview.')
  }

  canvas.width = FLYER_WIDTH * RENDER_SCALE
  canvas.height = FLYER_HEIGHT * RENDER_SCALE
  context.scale(RENDER_SCALE, RENDER_SCALE)
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  context.clearRect(0, 0, FLYER_WIDTH, FLYER_HEIGHT)
  context.drawImage(template, 0, 0, FLYER_WIDTH, FLYER_HEIGHT)
  context.save()
  context.transform(
    FLYER_WIDTH / TEMPLATE_CROP.width,
    0,
    0,
    FLYER_HEIGHT / TEMPLATE_CROP.height,
    0,
    -(TEMPLATE_CROP.y * FLYER_HEIGHT) / TEMPLATE_CROP.height,
  )

  if (photo) {
    context.save()
    context.beginPath()
    context.moveTo(290, 66)
    context.lineTo(440, 55)
    context.quadraticCurveTo(450, 56, 451, 69)
    context.lineTo(451, 271)
    context.quadraticCurveTo(451, 282, 440, 284)
    context.lineTo(290, 297)
    context.quadraticCurveTo(284, 297, 284, 287)
    context.lineTo(281, 80)
    context.quadraticCurveTo(281, 68, 290, 66)
    context.closePath()
    context.clip()

    const scale = getPhotoScale(photo, zoom)
    const imageWidth = photo.naturalWidth * scale
    const imageHeight = photo.naturalHeight * scale
    const overflowX = imageWidth - PHOTO_FRAME.width
    const overflowY = imageHeight - PHOTO_FRAME.height
    const imageX =
      PHOTO_FRAME.x + (PHOTO_FRAME.width - imageWidth) / 2 - (position.x / 100) * overflowX
    const imageY =
      PHOTO_FRAME.y + (PHOTO_FRAME.height - imageHeight) / 2 - (position.y / 100) * overflowY
    context.drawImage(photo, imageX, imageY, imageWidth, imageHeight)
    context.restore()
  }

  context.save()
  context.translate(366, 285)
  context.rotate(-0.035)
  const nameGradient = context.createLinearGradient(-90, -13, 90, 13)
  nameGradient.addColorStop(0, '#ffdf00')
  nameGradient.addColorStop(0.7, '#ffbd00')
  nameGradient.addColorStop(1, '#f79000')
  context.fillStyle = nameGradient
  context.beginPath()
  context.roundRect(-90, -13, 180, 26, 10)
  context.fill()
  context.restore()

  context.save()
  context.fillStyle = '#171126'
  context.beginPath()
  context.roundRect(316, 304, 131, 22, 7)
  context.fill()
  context.restore()

  context.save()
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillStyle = '#090414'
  context.shadowColor = 'rgba(0, 0, 0, .28)'
  context.shadowBlur = 2
  context.font = 'italic 900 18px Impact, "Arial Narrow", sans-serif'
  context.fillText(fitCanvasText(context, name.toUpperCase(), 154), 365, 288)
  context.shadowBlur = 0
  context.fillStyle = '#fff'
  context.font = 'italic 700 10px "Arial Narrow", Arial, sans-serif'
  context.fillText(fitCanvasText(context, location.toUpperCase(), 116), 382, 317)
  context.restore()
  context.restore()
}

function fitCanvasText(context: CanvasRenderingContext2D, text: string, maxWidth: number) {
  if (context.measureText(text).width <= maxWidth) {
    return text
  }

  let shortened = text
  while (shortened.length > 1 && context.measureText(`${shortened}…`).width > maxWidth) {
    shortened = shortened.slice(0, -1)
  }
  return `${shortened}…`
}

function loadImage(source: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('The image could not be loaded.'))
    image.src = source
  })
}

function getPhotoScale(photo: HTMLImageElement, zoom: number) {
  return (
    Math.max(
      PHOTO_FRAME.width / photo.naturalWidth,
      PHOTO_FRAME.height / photo.naturalHeight,
    ) *
    (zoom / 100)
  )
}

function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const dragStartRef = useRef<CropPosition | null>(null)
  const photoUrlRef = useRef('')
  const [template, setTemplate] = useState<HTMLImageElement | null>(null)
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null)
  const [photoUrl, setPhotoUrl] = useState('')
  const [name, setName] = useState('')
  const [location, setLocation] = useState('')
  const [zoom, setZoom] = useState(115)
  const [position, setPosition] = useState<CropPosition>({ x: 0, y: 0 })
  const [error, setError] = useState('')
  const [isDraggingFile, setIsDraggingFile] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !template) return

    try {
      drawFlyer(canvas, template, photo, name, location, zoom, position)
    } catch (drawError) {
      setError(
        drawError instanceof Error
          ? drawError.message
          : 'The flyer preview could not be updated.',
      )
    }
  }, [template, photo, name, location, zoom, position])

  useEffect(
    () => () => {
      if (photoUrl) URL.revokeObjectURL(photoUrl)
    },
    [photoUrl],
  )

  const selectPhoto = useCallback((file: File | undefined) => {
    if (!file) return
    if (!PHOTO_FILE_TYPES.includes(file.type)) {
      setError('Choose a JPG or PNG photograph.')
      return
    }
    if (file.size > 15 * 1024 * 1024) {
      setError('Choose a photo smaller than 15 MB.')
      return
    }

    setError('')
    setPhoto(null)
    setPosition({ x: 0, y: 0 })
    setZoom(115)
    const url = URL.createObjectURL(file)
    photoUrlRef.current = url
    setPhotoUrl(url)
    loadImage(url)
      .then((image) => {
        if (photoUrlRef.current === url) setPhoto(image)
      })
      .catch(() => {
        if (photoUrlRef.current === url) {
          setError('That photo could not be opened. Please try another image.')
        }
      })
  }, [])

  const handlePositionPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!photo) return
    event.currentTarget.setPointerCapture(event.pointerId)
    dragStartRef.current = { x: event.clientX, y: event.clientY }
  }

  const handlePositionPointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const start = dragStartRef.current
    const canvas = canvasRef.current
    if (!start || !canvas) return

    const bounds = canvas.getBoundingClientRect()
    const scaleX = TEMPLATE_CROP.width / bounds.width
    const scaleY = TEMPLATE_CROP.height / bounds.height
    setPosition((current) => ({
      x: clampCropPosition(current.x - ((event.clientX - start.x) * scaleX) / 2),
      y: clampCropPosition(current.y - ((event.clientY - start.y) * scaleY) / 2),
    }))
    dragStartRef.current = { x: event.clientX, y: event.clientY }
  }

  const downloadFlyer = async () => {
    const canvas = canvasRef.current
    if (!canvas || !template || !photo) {
      setError('Add a photo before downloading your flyer.')
      return
    }

    setIsSaving(true)
    setError('')
    try {
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((result) => {
          if (result) resolve(result)
          else reject(new Error('Your browser could not export the flyer.'))
        }, 'image/png')
      })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      const filename = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      link.href = url
      link.download = `gods-goodness-conference-2026${filename ? `-${filename}` : ''}.png`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (downloadError) {
      setError(
        downloadError instanceof Error
          ? downloadError.message
          : 'The flyer could not be downloaded.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  const canDownload = Boolean(template && photo && name.trim() && location.trim())
  const photoMayLookSoft =
    photo !== null && getPhotoScale(photo, zoom) * RENDER_SCALE > 1.05

  return (
    <div className="app-shell min-h-screen">
      <img
        className="visually-hidden"
        src="/conference-flyer.png"
        alt=""
        aria-hidden="true"
        onLoad={(event) => setTemplate(event.currentTarget)}
        onError={() => setError('The official flyer template could not be loaded.')}
      />
      <header className="topbar">
        <a className="brand" href="#" aria-label="Mountain Top Experience Project home">
          <span className="brand-mark"><Sparkles size={18} strokeWidth={2.2} /></span>
          <span className="brand-name">MTXP <span>CREATIVE STUDIO</span></span>
        </a>
        <div className="topbar-note"><ShieldCheck size={15} /> Free to make · No sign-up needed</div>
      </header>

      <main className="workspace mx-auto grid">
        <section className="editor-panel" aria-labelledby="page-title">
          <div className="editor-heading">
            <div className="eyebrow"><span className="eyebrow-dot" /> GOD'S GOODNESS CONFERENCE · 2026</div>
            <div className="attending-message">
              <span className="message-kicker">MAKE IT YOURS · SHARE THE JOY</span>
              <h1 id="page-title">I Am <span>Attending</span></h1>
              <p className="intro">Make your own “I am attending” flier for the God’s Goodness Conference 2026, then post it on your status, Instagram or Facebook and invite your people.</p>
            </div>
          </div>

          <div className="step-heading">
            <span className="step-number">01</span>
            <div><h2>Add your photo</h2><p>Choose a clear, front-facing photo</p></div>
          </div>
          <input
            ref={fileInputRef}
            className="visually-hidden"
            type="file"
            accept="image/jpeg,image/png"
            onChange={(event) => {
              selectPhoto(event.currentTarget.files?.[0])
              event.currentTarget.value = ''
            }}
          />
          {photoUrl ? (
            <>
              <div className="photo-selected">
                <img src={photoUrl} alt="Selected portrait" />
                <div className="photo-selected-copy"><strong>Photo added</strong><span>Drag your photo on the flyer to reposition it.</span></div>
                <button className="text-button" type="button" onClick={() => fileInputRef.current?.click()}>Change</button>
              </div>
              {photoMayLookSoft && (
                <p className="photo-quality-warning" role="status" aria-live="polite">
                  This photo may look soft at the current zoom. You can still use it, or try a higher-resolution photo or lower zoom.
                </p>
              )}
            </>
          ) : (
            <button
              className={`upload-card${isDraggingFile ? ' is-dragging' : ''}`}
              type="button"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(event) => { event.preventDefault(); setIsDraggingFile(true) }}
              onDragLeave={() => setIsDraggingFile(false)}
              onDrop={(event) => {
                event.preventDefault()
                setIsDraggingFile(false)
                selectPhoto(event.dataTransfer.files[0])
              }}
            >
              <span className="upload-icon"><ImagePlus size={22} /></span>
              <span className="upload-copy"><strong>Upload your photo</strong><small>or drag and drop here</small></span>
              <span className="file-format">JPG · PNG</span>
            </button>
          )}

          <div className="step-heading details-heading">
            <span className="step-number">02</span>
            <div><h2>Your details</h2><p>Show everyone you're coming</p></div>
          </div>
          <label className="field-label" htmlFor="full-name"><UserRound size={15} /> Full name</label>
          <input
            id="full-name"
            className="text-input"
            type="text"
            placeholder="e.g. Ama Osei"
            autoComplete="name"
            maxLength={34}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <label className="field-label location-label" htmlFor="location"><MapPin size={15} /> City & country</label>
          <input
            id="location"
            className="text-input"
            type="text"
            placeholder="e.g. Accra, Ghana"
            autoComplete="country-name"
            maxLength={38}
            value={location}
            onChange={(event) => setLocation(event.target.value)}
          />

          <section className="crop-controls" aria-labelledby="crop-title">
            <div className="crop-heading">
              <div>
                <h3 id="crop-title">Fine-tune your photo</h3>
                <span>{photo ? 'Drag the photo in the preview to reposition' : 'Add a photo to enable crop controls'}</span>
              </div>
              <button className="reset-button" type="button" onClick={() => { setZoom(115); setPosition({ x: 0, y: 0 }) }} aria-label="Reset crop" disabled={!photo}>
                <RotateCcw size={14} /> Reset
              </button>
            </div>
            <label className="range-label" htmlFor="zoom"><span><ZoomIn size={14} /> Zoom</span><strong>{zoom}%</strong></label>
            <input id="zoom" className="range-input" type="range" min="100" max="240" step="1" value={zoom} onChange={(event) => setZoom(Number(event.target.value))} disabled={!photo} />
            <div className="position-controls">
              <label className="range-label" htmlFor="horizontal-position"><span><ArrowLeftRight size={14} /> Horizontal</span></label>
              <input id="horizontal-position" className="range-input" type="range" min="-100" max="100" value={position.x} onChange={(event) => setPosition((current) => ({ ...current, x: Number(event.target.value) }))} disabled={!photo} />
              <label className="range-label" htmlFor="vertical-position"><span><ArrowUpDown size={14} /> Vertical</span></label>
              <input id="vertical-position" className="range-input" type="range" min="-100" max="100" value={position.y} onChange={(event) => setPosition((current) => ({ ...current, y: Number(event.target.value) }))} disabled={!photo} />
            </div>
          </section>

          {error && <p className="error-message" role="alert">{error}</p>}

          <div className="download-area">
            <button className="download-button" type="button" onClick={downloadFlyer} disabled={!canDownload || isSaving}>
              <ArrowDownToLine size={17} /> {isSaving ? 'Preparing your flyer…' : 'Download your flyer'}
            </button>
            <p className="download-note"><Check size={14} /> High-quality PNG · Perfect for sharing</p>
          </div>
        </section>

        <section className="preview-panel" aria-label="Live flyer preview">
          <div className="preview-topline">
            <div><span className="live-dot" /> LIVE PREVIEW</div>
            <span className="preview-dimensions">984 × 1210 px</span>
          </div>
          <div className="preview-canvas-wrap">
            <div className="flyer-shadow">
              <canvas
                ref={canvasRef}
                className={`flyer-canvas${photoUrl ? ' is-draggable' : ''}`}
                aria-label="Preview of your personalised God's Goodness Conference flyer"
                onPointerDown={handlePositionPointerDown}
                onPointerMove={handlePositionPointerMove}
                onPointerUp={() => { dragStartRef.current = null }}
                onPointerCancel={() => { dragStartRef.current = null }}
              />
              {!photoUrl && (
                <div className="preview-hint"><span className="hint-icon"><Upload size={15} /></span> Your photo will appear here</div>
              )}
            </div>
          </div>
          <div className="preview-footer">
            <div className="preview-instructions"><span className="instruction-icon"><ChevronDown size={15} /></span><span>Drag inside the photo to adjust the crop</span></div>
            <span className="quality-tag"><span /> Original artwork preserved</span>
          </div>
          <div className="social-proof"><span className="social-avatars"><i>J</i><i>A</i><i>M</i></span><span>Share the excitement with your community</span></div>
        </section>
      </main>
      <footer className="page-footer">THE MOUNTAIN TOP EXPERIENCE PROJECT <span>·</span> SEE YOU AT THE TOP</footer>
    </div>
  )
}

function clampCropPosition(value: number) {
  return Math.min(100, Math.max(-100, value))
}

export default App
