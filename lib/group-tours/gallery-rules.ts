/**
 * Photo rules for a tour ghép (owner 14/12/2026): the person entering the
 * tour picks 6–10 good photos; AI never takes photos from supplier files
 * (logos, watermarks, passport samples, the supplier's own guests).
 * Fewer photos only warns: a tour can still be saved and published.
 */
export const GALLERY_MIN = 6
export const GALLERY_RECOMMENDED_MAX = 10
export const GALLERY_MAX = 15

export type GalleryAdvice = { level: 'ok' | 'warn' | 'error'; message: string }

export function galleryAdvice(count: number): GalleryAdvice {
  if (count > GALLERY_MAX) return { level: 'error', message: `Tối đa ${GALLERY_MAX} ảnh: bỏ bớt ${count - GALLERY_MAX} ảnh.` }
  if (count === 0) return { level: 'warn', message: `Chưa có ảnh. Chọn ${GALLERY_MIN}–${GALLERY_RECOMMENDED_MAX} ảnh đẹp: điểm tham quan, món ăn, khách sạn, hoạt động.` }
  if (count < GALLERY_MIN) return { level: 'warn', message: `Còn thiếu ${GALLERY_MIN - count} ảnh (tối thiểu ${GALLERY_MIN}, nên có ${GALLERY_MIN}–${GALLERY_RECOMMENDED_MAX}).` }
  if (count > GALLERY_RECOMMENDED_MAX) return { level: 'ok', message: `${count} ảnh (nên ${GALLERY_MIN}–${GALLERY_RECOMMENDED_MAX}; tối đa ${GALLERY_MAX}).` }
  return { level: 'ok', message: `${count} ảnh: đủ.` }
}

/** Hotels and cruises (design 15/12/2026 §3.9): 6–20 photos, fewer only warns. */
export const SHOWROOM_GALLERY_MAX = 20

export function showroomGalleryAdvice(count: number): GalleryAdvice {
  if (count > SHOWROOM_GALLERY_MAX) return { level: 'error', message: `Tối đa ${SHOWROOM_GALLERY_MAX} ảnh: bỏ bớt ${count - SHOWROOM_GALLERY_MAX} ảnh.` }
  if (count === 0) return { level: 'warn', message: `Chưa có ảnh. Nên có ${GALLERY_MIN}–${SHOWROOM_GALLERY_MAX} ảnh: toàn cảnh, phòng, hồ bơi, ăn uống, hội nghị.` }
  if (count < GALLERY_MIN) return { level: 'warn', message: `Còn thiếu ${GALLERY_MIN - count} ảnh (nên có ${GALLERY_MIN}–${SHOWROOM_GALLERY_MAX}). Vẫn lưu và đăng được.` }
  return { level: 'ok', message: `${count} ảnh: đủ.` }
}
