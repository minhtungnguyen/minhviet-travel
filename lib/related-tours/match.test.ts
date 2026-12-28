import { describe, expect, it } from 'vitest'
import { groupToursSeed } from '@/lib/group-tours/group-tours-seed'
import { sampleProgramsContentSeed } from '@/lib/custom-tour/sample-programs-seed'
import { visiblePrograms } from '@/lib/custom-tour/sample-programs-content'
import { articlePlainText } from '@/lib/related-tours/article-text'
import { relatedToursContentSchema, relatedToursContentSeed } from '@/lib/related-tours/content'
import { groupTourPlaces, placeNames, programPlaces, relatedTours, type ArticleText } from '@/lib/related-tours/match'

const tours = groupToursSeed.filter((t) => t.status === 'PUBLISHED').map((t) => ({ item: t.name, places: groupTourPlaces(t) }))
const programs = visiblePrograms(sampleProgramsContentSeed).map((p) => ({ item: p.title, places: programPlaces(p) }))
const run = (title: string, over: Partial<ArticleText> = {}, limit = 3) =>
  relatedTours({ article: { title, body: '', categorySlug: 'du-lich-viet-nam', ...over }, tours, programs, extraPlaces: relatedToursContentSeed.places.extra, limit, customCard: true })
const about = (title: string, over?: Partial<ArticleText>) => {
  const r = run(title, over)
  return r ? placeNames(r.places) : null
}

describe('which place an article is about (real titles, 12/2026)', () => {
  it.each([
    ['Măng Đen có Tuần Văn hóa – Du lịch gắn với lễ hội hoa anh đào từ 1 đến 9/1/2027', 'Măng Đen'],
    ['KÝ SỰ TÂY NGUYÊN – NGÀY 2: Măng Đen – Kon Tum: Theo dấu những nét văn hóa giữa đại ngàn', 'Măng Đen và Kon Tum'],
    ['Cát Bà đặt mục tiêu đón hơn 5 triệu lượt khách trong năm 2027', 'Cát Bà'],
    ['❄️ TRÙNG KHÁNH 4N3Đ – HAI NGÀY KHỞI HÀNH, NHIỀU TRẢI NGHIỆM HẤP DẪN! 🇨🇳', 'Trùng Khánh'],
    ['BAY THẲNG HẢI PHÒNG – QUẢNG CHÂU & NAM NINH: TỐI ƯU CHO CHỦ SHOP', 'Quảng Châu và Nam Ninh'],
    ['CHÙM TOUR HỒNG KÔNG - QUẢNG CHÂU - THẨM QUYẾN', 'Hong Kong, Quảng Châu và Thâm Quyến'],
    ['Ngắm hoa anh đào Nhật Bản: chọn thời điểm và lên kế hoạch từ sớm', 'Nhật Bản'],
    ['CHÍNH THỨC MỞ LẠI ĐƯỜNG BAY QUỐC TẾ HẢI PHÒNG – NAM NINH (TRUNG QUỐC)', 'Nam Ninh'],
    ['Rừng ngập mặn Hải Phòng: Điểm hẹn du lịch sinh thái', 'Hải Phòng'],
  ])('%s → %s', (title, places) => expect(about(title)).toBe(places))

  it.each([
    'SĂN VÉ MÁY BAY TẾT & NỘI ĐỊA GIÁ GỐC – GIỮ CHỖ MIỄN PHÍ TẠI HẢI PHÒNG',
    'TOUR GHÉP TẾT DƯƠNG LỊCH 2027 – KHỞI HÀNH TỪ HẢI PHÒNG',
    'TỔ CHỨC TOUR MICE, GALA DINNER & TEAMBUILDING TRỌN GÓI CHO DOANH NGHIỆP',
    'Kinh nghiệm mua vé Sun World, VinWonders: chọn vé, giờ mở cửa và vé đoàn',
    '⚠️ CẢNH BÁO LỪA ĐẢO: FANPAGE GIẢ MẠO MINH VIỆT TRAVEL',
    'Bão số 12 gây sạt lở ở Đà Nẵng, nhiều đường tạm đóng',
    'Mỹ phẩm và ý nghĩa món quà của anh em nhân viên',
    'E-VISA VIỆT NAM, WORK PERMIT & THẺ TẠM TRÚ (TRC) CHO CHUYÊN GIA TẠI HẢI PHÒNG',
  ])('no place: %s', (title) => expect(run(title)).toBeNull())

  it('falls back to the summary, then to places the story keeps returning to', () => {
    expect(about('DOANH NGHIỆP HẢI PHÒNG – BAY QUỐC TẾ NGAY TỪ CÁT BI!', { categorySlug: 've-may-bay', excerpt: 'Hải Phòng – Seoul (Incheon)' })).toContain('Seoul')
    expect(about('Tour Tết từ Hải Phòng', { body: 'Sa Pa lạnh. Sapa có tuyết. Đi Sa Pa nhớ áo ấm. Ghé Huế.' })).toBe('Sapa')
    expect(about('Tour Tết từ Hải Phòng', { body: 'Ghé Huế một lần.' })).toBeNull()
    // A child of the Hải Phòng category is about Hải Phòng even when the title does not say so.
    expect(about('Một ngày ăn gì', { categorySlug: 'hai-phong-foodtour', parentCategorySlug: 'hai-phong', body: 'Huế, Huế, Huế' })).toEqual(about('Rừng ngập mặn Hải Phòng'))
    expect(about('Ưu đãi thẻ', { categorySlug: 'tin-minh-viet', body: 'Huế, Huế, Huế' })).toBeNull()
  })
})

describe('which tours are shown', () => {
  it('Măng Đen: the Tây Nguyên programme and the custom card, no other place', () => {
    const r = run('Măng Đen vào mùa hoa anh đào')
    expect(r?.tours).toEqual([])
    expect(r?.programs).toEqual(['Tây Nguyên đại ngàn'])
    expect(r?.showCustom).toBe(true)
  })
  it('never fills the seats with tours of another place', () => {
    const r = run('Thượng Hải, Trung Quốc mở thêm phố đi bộ')
    expect(r?.tours).toEqual([])
    expect(r?.programs).toEqual([])
    expect(r?.showCustom).toBe(true)
  })
  it('keeps one seat for a group programme and respects the limit', () => {
    const r = run('Đà Nẵng bắn pháo hoa')
    expect(r?.tours).toHaveLength(2)
    expect(r?.programs).toHaveLength(1)
    expect(r?.showCustom).toBe(false)
    expect(run('Đà Nẵng bắn pháo hoa', {}, 1)?.tours).toHaveLength(1)
  })
  it('departure cities are not destinations', () => {
    for (const t of tours) expect(t.places.map((p) => p.key), t.item).not.toContain('hải phòng')
  })
})

describe('content', () => {
  it('seed is valid', () => expect(() => relatedToursContentSchema.parse(relatedToursContentSeed)).not.toThrow())
  it('reads the story, not the buttons or sources', () => {
    const text = articlePlainText([
      { type: 'paragraph', text: 'Đi Huế.' },
      { type: 'cta', title: 'Tour Sapa', label: 'Xem', href: '/tours' },
      { type: 'heading', level: 2, text: 'Nguồn tham khảo' },
      { type: 'list', ordered: true, items: ['Báo Đà Nẵng'] },
    ])
    expect(text).toBe('Đi Huế.')
  })
})
