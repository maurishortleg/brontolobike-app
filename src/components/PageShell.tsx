import NavBar from '@/components/NavBar'

type Props = {
  title: string
  eyebrow?: string
  backHref?: string
  wide?: boolean
  children: React.ReactNode
  actions?: React.ReactNode
}

export default function PageShell({ title, eyebrow, backHref, wide = false, children, actions }: Props) {
  const containerClass = wide ? 'max-w-5xl' : 'max-w-xl'

  return (
    <div className="min-h-screen flex flex-col">
      {/* Hairline top rule: olive + violet + micro fluo yellow */}
      <div className="bb-stripe w-full shrink-0 h-[3px]" />

      {/* Top Navigation */}
      <NavBar backHref={backHref} />

      {/* Editorial Page Header */}
      <div className="w-full px-4 sm:px-6 pt-7 pb-5 border-b border-[#DDD9CE] bg-[#FAF9F6]">
        <div className={`${containerClass} mx-auto flex items-end justify-between gap-4`}>
          <div>
            <div className="bb-eyebrow mb-1.5 flex items-center gap-2">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#6D3B8E]" />
              {eyebrow ?? 'CAMPIONATO SOCIALE · STAGIONE 2027'}
            </div>
            <h1 className="text-2xl sm:text-[28px] font-semibold tracking-[-0.03em] text-[#141512] leading-tight">
              {title}
            </h1>
          </div>
          {actions && <div className="shrink-0">{actions}</div>}
        </div>
      </div>

      {/* Main Content Surface */}
      <main className="flex-1 py-6 px-4 sm:px-6">
        <div className={`${containerClass} mx-auto`}>
          <div className="bb-card-content p-5 sm:p-6">
            {children}
          </div>
        </div>
      </main>
    </div>
  )
}
