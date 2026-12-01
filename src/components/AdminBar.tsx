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
        className="flex items-center gap-2 px-3.5 py-2 rounded-[2px] bg-[#141512] text-[#FAF9F6] border border-[#141512] font-mono text-[11px] font-medium uppercase tracking-[0.14em] hover:bg-[#1F3A2E] hover:border-[#1F3A2E] transition-colors shadow-sm"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-[#C24626]" />
        Admin
      </Link>
    </div>
  )
}
