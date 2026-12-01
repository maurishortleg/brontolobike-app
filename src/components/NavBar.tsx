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
    <header className="w-full shrink-0 bg-[#F3F1EC]/95 backdrop-blur-sm border-b border-[#DDD9CE] sticky top-0 z-30">
      <div className="max-w-5xl mx-auto flex items-center justify-between px-4 sm:px-6 h-13">
        <button
          onClick={goBack}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-mono uppercase tracking-[0.12em] text-[#141512] hover:bg-[#EEF1EA] hover:text-[#4E5D3E] transition-colors cursor-pointer"
        >
          <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden="true">
            <path d="M9 2.5L4.5 7L9 11.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Indietro
        </button>

        <Link
          href="/"
          aria-label="Home BrontoloBike"
          className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#141512] hover:text-[#4E5D3E] transition-colors"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[#4E5D3E]" />
          BRONTOLOBIKE
        </Link>

        <Link
          href="/"
          aria-label="Home"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-mono uppercase tracking-[0.12em] text-[#5C5E56] hover:bg-[#F3EDF7] hover:text-[#6D3B8E] transition-colors"
        >
          Index
          <svg width="12" height="12" viewBox="0 0 14 14" fill="none" aria-hidden="true">
            <path d="M2 7H12M8 3L12 7L8 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Link>
      </div>
    </header>
  )
}
