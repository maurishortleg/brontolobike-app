'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'

type Props = {
  backHref?: string
}

export default function NavBar({ backHref }: Props) {
  const router = useRouter()

  function goBack() {
    if (backHref) router.push(backHref)
    else router.back()
  }

  return (
    <header className="w-full shrink-0 bg-[#F3F1EC]/95 backdrop-blur-sm border-b border-[#D8D4C9] sticky top-0 z-30">
      <div className="max-w-5xl mx-auto flex items-center justify-between px-4 sm:px-6 h-12">
        <button
          onClick={goBack}
          className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.12em] text-[#141512] hover:text-[#1F3A2E] transition-colors cursor-pointer py-1"
        >
          <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden="true">
            <path d="M9 2.5L4.5 7L9 11.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
          </svg>
          Indietro
        </button>

        <Link
          href="/"
          aria-label="Home BrontoloBike"
          className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#141512] hover:text-[#1F3A2E] transition-colors"
        >
          BRONTOLOBIKE
        </Link>

        <Link
          href="/"
          aria-label="Home"
          className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.12em] text-[#5C5E56] hover:text-[#141512] transition-colors py-1"
        >
          Index
          <svg width="12" height="12" viewBox="0 0 14 14" fill="none" aria-hidden="true">
            <path d="M2 7H12M8 3L12 7L8 11" stroke="currentColor" strokeWidth="1.4" strokeLinecap="square" />
          </svg>
        </Link>
      </div>
    </header>
  )
}
