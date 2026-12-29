import { ORGANIZATION_ADDRESS_COUNTRY, ORGANIZATION_BRAND_NAME, ORGANIZATION_LOGO, SITE_URL } from '@/constants/seo'
import { toIsoDate, type SiteInfo } from '@/lib/site-info/site-info'

/**
 * The one TravelAgency description every page's JSON-LD uses, built from
 * Admin → Cài đặt. Same `@id` everywhere, so Google merges the copies
 * into a single business (name, address, GPS, phone, social profiles)
 * instead of seeing several slightly different ones.
 */

/** "Công ty ... Minh Việt (Minh Việt Travel)" → "Công ty ... Minh Việt". */
export function legalNameOnly(name: string): string {
  return name.replace(/\s*\([^)]*\)\s*$/, '').trim() || name
}

/** Official profiles from Admin (empty ones left out, duplicates removed). */
export function siteSameAs(site: SiteInfo, extraProfiles: string[] = []): string[] {
  const zaloOa = site.channels.find((c) => c.id === 'zalo-oa')?.href ?? ''
  const urls = [site.facebookUrl, zaloOa, site.tiktokUrl, site.googleBusinessUrl, site.youtubeUrl, site.linkedinUrl, ...extraProfiles]
  return [...new Set(urls.filter((url) => url !== ''))]
}

/** `extraProfiles`: business directory pages from /about → "Xuất hiện trên" (lib/about/media-mentions.ts). */
export function buildTravelAgencySchema(site: SiteInfo, extraProfiles: string[] = []) {
  const mapUrl = site.channels.find((c) => c.id === 'van-phong')?.href
  return {
    '@type': 'TravelAgency',
    '@id': `${SITE_URL}/#organization`,
    name: ORGANIZATION_BRAND_NAME,
    legalName: legalNameOnly(site.legalName),
    ...(toIsoDate(site.company.foundedDate) ? { foundingDate: toIsoDate(site.company.foundedDate) } : {}),
    ...(site.company.taxCode ? { taxID: site.company.taxCode } : {}),
    url: SITE_URL,
    logo: `${SITE_URL}${ORGANIZATION_LOGO}`,
    image: `${SITE_URL}${ORGANIZATION_LOGO}`,
    telephone: site.hotline.tel,
    email: site.email,
    address: {
      '@type': 'PostalAddress',
      streetAddress: site.streetAddress,
      addressLocality: site.locality,
      addressCountry: ORGANIZATION_ADDRESS_COUNTRY,
    },
    ...(site.geo ? { geo: { '@type': 'GeoCoordinates', latitude: site.geo.latitude, longitude: site.geo.longitude } } : {}),
    ...(mapUrl ? { hasMap: mapUrl } : {}),
    areaServed: site.areaServed.map((name) => ({ '@type': 'Place', name })),
    contactPoint: {
      '@type': 'ContactPoint',
      telephone: site.hotline.tel,
      contactType: 'customer service',
      areaServed: 'VN',
      availableLanguage: ['vi', 'en'],
    },
    sameAs: siteSameAs(site, extraProfiles),
  }
}

/** Short reference for nested `provider` / `publisher` fields. */
export function travelAgencyRef() {
  return { '@id': `${SITE_URL}/#organization` }
}
