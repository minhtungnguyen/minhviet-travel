import type { MetadataRoute } from 'next'

/**
 * Web app manifest: tên + biểu tượng khi khách "Thêm vào màn hình chính"
 * trên Android. Biểu tượng = phần hình chiếc túi + máy bay của logo, màu
 * trắng trên nền xanh thương hiệu (file gốc: public/icons/).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Minh Việt Travel',
    short_name: 'Minh Việt',
    start_url: '/',
    display: 'browser',
    background_color: '#ffffff',
    theme_color: '#0E47AC',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
