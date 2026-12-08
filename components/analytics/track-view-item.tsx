'use client'

import { useEffect } from 'react'
import { trackEvent } from '@/lib/analytics/events'

/**
 * GA4 `view_item` for a product detail page (tour, tour ghép, ưu đãi,
 * du thuyền, khách sạn). Renders nothing; fires once per item, also after
 * client-side navigation between two detail pages.
 */
export function TrackViewItem({ contentType, itemId, itemName, itemCategory }: { contentType: string; itemId: string; itemName: string; itemCategory?: string }) {
  useEffect(() => {
    trackEvent('view_item', { content_type: contentType, item_id: itemId, item_name: itemName, item_category: itemCategory })
  }, [contentType, itemId, itemName, itemCategory])
  return null
}
