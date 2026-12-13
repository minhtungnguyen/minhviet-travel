import { z } from 'zod'

/**
 * Images of the /ve-may-bay hero, edited in Admin → Nội dung trang →
 * "Vé máy bay": a slider of 1–5 aviation photos (the first one shows
 * first) and the small inset photo in the corner. The rest of the page
 * copy is still in lib/flight/flight-service-content.ts.
 */

const text = (max = 400) => z.string().trim().min(1).max(max)
const image = z.object({ src: text(500), alt: text(200) })

export const FLIGHT_HERO_MAX_SLIDES = 5

export const flightPageContentSchema = z.object({
  hero: z.object({
    slides: z.array(image).min(1).max(FLIGHT_HERO_MAX_SLIDES),
    autoplaySeconds: z.number().int().min(3).max(15),
    insetImage: image,
  }),
})

export type FlightPageContent = z.infer<typeof flightPageContentSchema>
export type FlightHeroSlide = FlightPageContent['hero']['slides'][number]

export const flightPageSectionLabels: Record<keyof FlightPageContent, string> = {
  hero: 'Slider ảnh đầu trang (1–5 ảnh ngang tỉ lệ 4:3, ảnh trên cùng hiện đầu tiên) và ảnh nhỏ chồng góc',
}

export const flightPageContentSeed: FlightPageContent = {
  hero: {
    slides: [
      {
        src: '/images/ve-may-bay/chuyen-bay-tren-long-ban-tay.jpg',
        alt: 'Chuyến bay trên lòng bàn tay: hành khách nâng chiếc máy bay đang cất cánh trên bầu trời thành phố',
      },
      {
        src: '/images/ve-may-bay/to-bay-virgin-atlantic.jpg',
        alt: 'Tổ bay rạng rỡ sải bước trên sân đỗ trước đuôi máy bay',
      },
      {
        src: '/images/ve-may-bay/to-bay-vietnam-airlines.jpg',
        alt: 'Tổ bay Vietnam Airlines trong tà áo dài kéo vali trước máy bay Boeing 787',
      },
      {
        src: '/images/ve-may-bay/canh-may-bay-hoang-hon.jpg',
        alt: 'Cánh máy bay trên biển mây lúc hoàng hôn nhìn từ cửa sổ khoang khách',
      },
      {
        src: '/images/ve-may-bay/may-bay-ha-canh-hoang-hon.jpg',
        alt: 'Máy bay hạ cánh xuống đường băng sáng đèn lúc hoàng hôn',
      },
    ],
    autoplaySeconds: 6,
    insetImage: {
      src: '/images/ho-so-nang-luc/dv-ve-may-bay.webp',
      alt: 'Lễ khai trương đường bay mới từ Hải Phòng của Bamboo Airways',
    },
  },
}
