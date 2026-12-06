import type { Metadata } from 'next'
import { CarRentalPage, carRentalMetadata } from '@/components/car-rental/car-rental-page'

/** Brief mục 23: Thuê xe. Content: Admin → Nội dung trang → key `car-rental`. */
export async function generateMetadata(): Promise<Metadata> {
  return carRentalMetadata()
}

export default function CarRentalRoute() {
  return <CarRentalPage />
}
