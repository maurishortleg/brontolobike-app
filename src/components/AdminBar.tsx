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
        className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#141512] text-[#FAF9F6] border border-[#141512] font-mono text-[11px] font-medium uppercase tracking-[0.14em] hover:bg-[#4E5D3E] hover:border-[#4E5D3E] transition-colors shadow-sm"
      >
        <span className="w-2 h-2 rounded-full bg-[#D4FF00]" />
        Admin
      </Link>
    </div>
  )
}
