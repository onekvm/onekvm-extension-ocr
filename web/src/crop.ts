export interface Point { x: number; y: number }
export interface Crop { left: number; top: number; width: number; height: number }

/** Clamp in normalized coordinates so resizing the preview cannot change the crop. */
export function cropFromPoints(a: Point, b: Point): Crop | null {
  const clamp = (n: number) => Math.max(0, Math.min(1, n))
  const left = Math.min(clamp(a.x), clamp(b.x)), top = Math.min(clamp(a.y), clamp(b.y))
  const width = Math.max(clamp(a.x), clamp(b.x)) - left
  const height = Math.max(clamp(a.y), clamp(b.y)) - top
  return width > 0.005 && height > 0.005 ? { left, top, width, height } : null
}

export function pixelCrop(crop: Crop, width: number, height: number): Crop {
  const left = Math.max(0, Math.min(width - 1, Math.floor(crop.left * width)))
  const top = Math.max(0, Math.min(height - 1, Math.floor(crop.top * height)))
  return { left, top,
    width: Math.max(1, Math.min(width - left, Math.ceil((crop.left + crop.width) * width - 1e-7) - left)),
    height: Math.max(1, Math.min(height - top, Math.ceil((crop.top + crop.height) * height - 1e-7) - top)),
  }
}
