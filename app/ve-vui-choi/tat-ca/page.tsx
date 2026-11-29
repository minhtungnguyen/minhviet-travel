import { permanentRedirect } from 'next/navigation'

/** The full list now lives on the main page, grouped by destination. */
export default function Page() {
  permanentRedirect('/ve-vui-choi#danh-sach')
}
