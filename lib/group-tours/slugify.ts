/** "Hàn Quốc – Trượt tuyết 5N4Đ" → "han-quoc-truot-tuyet-5n4d". */
export function slugify(text: string, maxLength = 90): string {
  const base = text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  if (base.length <= maxLength) return base
  const cut = base.slice(0, maxLength)
  const lastDash = cut.lastIndexOf('-')
  return (lastDash > 20 ? cut.slice(0, lastDash) : cut).replace(/-+$/g, '')
}
