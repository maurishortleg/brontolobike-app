'use client'

import { generaUrlGoogleCalendar, type EventoPerIcs } from '@/lib/ics'

export default function GoogleCalendarLink({ evento }: { evento: EventoPerIcs }) {
  const url = generaUrlGoogleCalendar(evento)
  if (!url) return null

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-2 min-h-[44px] px-2.5 rounded-input text-[13px] font-medium text-primary hover:bg-surface-2 tg-transition"
    >
      {/* Icona ufficiale Google Calendar */}
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
        <path d="M18 3H6C4.343 3 3 4.343 3 6V18C3 19.657 4.343 21 6 21H17L21 17V6C21 4.343 19.657 3 18 3Z" fill="#FFFFFF" />
        <path d="M18 3H6C4.343 3 3 4.343 3 6V7.5H21V6C21 4.343 19.657 3 18 3Z" fill="#4285F4" />
        <path d="M3 7.5V18C3 19.657 4.343 21 6 21H7.5V7.5H3Z" fill="#4285F4" />
        <path d="M7.5 16.5V21H17V16.5H7.5Z" fill="#34A853" />
        <path d="M16.5 7.5V17H21V7.5H16.5Z" fill="#FBBC04" />
        <path d="M17 21L21 17H17V21Z" fill="#EA4335" />
        <rect x="7.5" y="7.5" width="9" height="9" fill="#FFFFFF" />
        <text
          x="12"
          y="14.2"
          textAnchor="middle"
          fill="#4285F4"
          fontFamily="system-ui, -apple-system, sans-serif"
          fontWeight="700"
          fontSize="6.8"
        >
          31
        </text>
      </svg>
      <span>Aggiungi al tuo Google Calendar</span>
    </a>
  )
}
