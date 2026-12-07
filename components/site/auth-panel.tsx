import Image from 'next/image'
import Link from 'next/link'
import { ShieldCheck } from 'lucide-react'
import { Logo } from '@/components/mv/logo'

/**
 * Staff sign-in frame (/login, /forgot-password, /reset-password). These
 * pages are for Minh Việt staff only: login always lands in /admin. There
 * is no customer portal yet (brief mục 18), so the panel promises nothing
 * to customers; `panelText` comes from Admin → Nội dung trang → Tài khoản
 * doanh nghiệp → Trang Đăng nhập nội bộ.
 */
export function AuthPanel({
  title,
  subtitle,
  panelText,
  image,
  children,
  footer,
}: {
  title: string
  subtitle: string
  panelText: string
  image: { src: string; alt: string }
  children: React.ReactNode
  footer: React.ReactNode
}) {
  return (
    <section className="bg-background pt-28 pb-14 sm:pt-32 lg:pt-40 lg:pb-20">
      <div className="container-mv">
        <div className="grid overflow-hidden rounded-3xl shadow-soft-lg lg:grid-cols-2">
          {/* Brand panel */}
          <div className="relative hidden flex-col justify-between overflow-hidden bg-deep p-10 lg:flex">
            <Image
              src={image.src}
              alt=""
              fill
              sizes="50vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-deep/85 via-deep/45 to-deep/20" />
            <div className="relative">
              <Logo onDark height={40} />
            </div>
            <div className="relative">
              <ShieldCheck className="size-6 text-gold" />
              <p className="mt-4 max-w-sm text-pretty font-display text-xl leading-snug text-paper">{panelText}</p>
            </div>
          </div>

          {/* Form panel */}
          <div className="flex flex-col bg-card p-8 sm:p-12">
            <div className="mx-auto w-full max-w-[560px]">
              <Link href="/" className="mb-6 inline-flex lg:hidden">
                <Logo height={38} />
              </Link>
              <h1 className="font-display text-2xl font-bold text-foreground sm:text-3xl">{title}</h1>
              <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
              <div className="mt-6">{children}</div>
              <p className="mt-6 text-center text-sm text-muted-foreground">{footer}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
