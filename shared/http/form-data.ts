import { AppError } from '@/shared/errors/app-error'

/**
 * `req.formData()` for upload routes. A body that was cut off on the way
 * (connection lost, or a size limit in front of the route such as
 * `experimental.proxyClientMaxBodySize` in next.config.mjs) makes it throw;
 * the person gets a reason they can act on instead of a generic 500.
 */
export async function readUploadForm(req: Request): Promise<FormData> {
  try {
    return await req.formData()
  } catch (error) {
    const bytes = Number(req.headers.get('content-length') ?? 0)
    console.error('[upload] form data not readable', { bytes, message: error instanceof Error ? error.message : 'unknown' })
    const size = bytes > 0 ? ` (${(bytes / 1024 / 1024).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} MB)` : ''
    throw AppError.validation(`Máy chủ chưa nhận đủ file${size}. Kiểm tra mạng rồi gửi lại; nếu vẫn lỗi, hãy nén ảnh trong file cho nhẹ hơn.`)
  }
}
