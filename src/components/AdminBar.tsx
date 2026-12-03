'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

export default function AdminBar() {
  const pathname = usePathname()
  if (pathname?.startsWith('/admin')) return null

  return (
    <div className="fixed bottom-4 right-4 z-50">
      <Link
        href="/admin"
        className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-pill bg-primary text-on-primary hover:bg-primary-hover text-[13px] font-semibold shadow-subtle tg-transition"
      >
        <span className="w-2 h-2 rounded-pill bg-accent" aria-hidden="true" />
        <span>Admin</span>
      </Link>
    </div>
  )
}
