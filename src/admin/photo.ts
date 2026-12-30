import type { Photo } from './draft'

/** Every picture in the shop sits in the same upright frame. */
const FRAME = { w: 1200, h: 1500 }
export const SMALLEST = { w: 800, h: 1000 }

export class PhotoError extends Error {}

/**
 * Turn a brand's file into a shop photo: right way up, centred in the shop's
 * frame and a sensible size. Refuses what can't work and warns about the rest.
 */
export async function readPhoto(file: File): Promise<Photo> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new PhotoError(`${file.name}: use a JPG, PNG or WebP photo.`)
  if (file.size > 25e6) throw new PhotoError(`${file.name} is larger than 25 MB.`)
  let img: ImageBitmap
  try { img = await createImageBitmap(file) }
  catch { throw new PhotoError(`${file.name} couldn’t be opened. Try saving it again as a JPG.`) }

  try {
    if (img.width < SMALLEST.w || img.height < SMALLEST.h) {
      throw new PhotoError(`${file.name} is ${img.width} × ${img.height}. It needs at least ${SMALLEST.w} × ${SMALLEST.h} pixels.`)
    }
    const edge = lookAtEdge(img)
    const canvas = document.createElement('canvas')
    canvas.width = FRAME.w
    canvas.height = FRAME.h
    const c = canvas.getContext('2d')!
    // Carry the photo's own background into the space around it.
    if (edge.color) { c.fillStyle = edge.color; c.fillRect(0, 0, FRAME.w, FRAME.h) }
    const k = Math.min(FRAME.w / img.width, FRAME.h / img.height)
    c.imageSmoothingQuality = 'high'
    c.drawImage(img, (FRAME.w - img.width * k) / 2, (FRAME.h - img.height * k) / 2, img.width * k, img.height * k)

    return {
      src: canvas.toDataURL('image/webp', 0.86),
      warn: !edge.plain ? 'The background isn’t plain, or the garment touches the edge.'
        : img.width > img.height ? 'This photo is wide, so the garment will look small. An upright one works better.'
        : null,
    }
  } finally { img.close() }
}

/** Is the border one even colour, and which? No colour when it is cut out. */
function lookAtEdge(img: ImageBitmap): { plain: boolean; color: string | null } {
  const w = 80, h = 100
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d', { willReadFrequently: true })!
  c.drawImage(img, 0, 0, w, h)
  const { data } = c.getImageData(0, 0, w, h)
  const px: number[][] = []
  let clear = 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (x > 1 && x < w - 2 && y > 1 && y < h - 2) continue
    const i = (y * w + x) * 4
    if (data[i + 3] < 20) clear++
    else px.push([data[i], data[i + 1], data[i + 2]])
  }
  const total = px.length + clear
  if (clear > total * 0.5) return { plain: clear > total * 0.9, color: null }

  const middle = [0, 1, 2].map((ch) => px.map((p) => p[ch]).sort((a, b) => a - b)[px.length >> 1])
  // Soft shadows are fine; a room, a street or a sleeve at the edge is not.
  const off = px.filter((p) => Math.max(...p.map((v, ch) => Math.abs(v - middle[ch]))) > 40).length + clear
  return { plain: off < total * 0.08, color: `rgb(${middle.join(' ')})` }
}
