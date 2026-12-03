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
    <header className="w-full shrink-0 bg-bg border-b border-border sticky top-0 z-30">
      <div className="max-w-[1120px] mx-auto flex items-center justify-between px-[20px] lg:px-8 h-14">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-1.5 min-h-[44px] min-w-[44px] -ml-2 px-2 rounded-input text-[14px] font-medium text-primary hover:bg-surface-2 tg-transition cursor-pointer"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M10 3.5L5.5 8L10 12.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>Indietro</span>
        </button>

        <Link
          href="/"
          aria-label="Torna alla Home Brontolobike"
          className="inline-flex items-center min-h-[44px] px-2 rounded-input font-display text-[20px] leading-none tracking-[-0.03em] text-primary hover:text-primary-hover tg-transition"
        >
          <span className="font-extrabold">Brontolo</span>
          <span className="font-normal">bike</span>
        </Link>

        <Link
          href="/"
          aria-label="Home"
          className="inline-flex items-center justify-end gap-1.5 min-h-[44px] min-w-[44px] -mr-2 px-2 rounded-input text-[14px] font-medium text-text-muted hover:text-primary hover:bg-surface-2 tg-transition"
        >
          <span>Home</span>
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="text-accent">
            <path d="M3 8H13M9 4L13 8L9 12" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Link>
      </div>
    </header>
  )
}
