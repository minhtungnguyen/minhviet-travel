'use client'

import { createContext, useContext } from 'react'
import { siteFooterSeed, type SiteFooterData } from '@/lib/site-footer/site-footer'

/**
 * The seed hides every switchable link (policies, Đội ngũ, Tuyển dụng): outside the provider (error pages)
 * the footer must not link to a page that may be switched off.
 */
const fallback: SiteFooterData = {
  ...siteFooterSeed,
  hiddenPaths: [
    '/dieu-khoan', '/chinh-sach-bao-mat', '/huong-dan-thanh-toan', '/giai-quyet-khieu-nai', '/chinh-sach-gia', '/dieu-kien-dich-vu', '/doi-huy-hoan-tien', '/ho-tro-khach-hang', '/policy/terms', '/policy/privacy', '/policy/payment',
    '/about#doi-ngu', '/brand/leadership', '/tuyen-dung', '/careers',
  ],
}

const SiteFooterContext = createContext<SiteFooterData>(fallback)

/** Hands the footer read once in the root layout to the client SiteFooter. */
export function SiteFooterProvider({ value, children }: { value: SiteFooterData; children: React.ReactNode }) {
  return <SiteFooterContext.Provider value={value}>{children}</SiteFooterContext.Provider>
}

export function useSiteFooter(): SiteFooterData {
  return useContext(SiteFooterContext)
}
