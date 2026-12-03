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
  const containerClass = wide ? 'max-w-[1120px]' : 'max-w-[760px]'

  return (
    <div className="min-h-screen flex flex-col bg-bg">
      <NavBar backHref={backHref} />

      <div className="w-full px-[20px] lg:px-8 pt-[26px] pb-[18px]">
        <div className={`${containerClass} mx-auto flex flex-wrap items-end justify-between gap-3`}>
          <div>
            {eyebrow && (
              <p className="text-[12px] font-medium text-text-muted mb-1">
                {eyebrow}
              </p>
            )}
            <h1 className="font-display text-[32px] sm:text-[36px] font-semibold tracking-[-0.03em] text-primary leading-[1.05]">
              {title}
            </h1>
          </div>
          {actions && <div className="shrink-0">{actions}</div>}
        </div>
      </div>

      <main className="flex-1 px-[20px] lg:px-8 pb-14">
        <div className={`${containerClass} mx-auto`}>
          <div className="tg-card p-5 sm:p-6">
            {children}
          </div>
        </div>
      </main>
    </div>
  )
}
