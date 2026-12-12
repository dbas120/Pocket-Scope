const PATHS: Record<string, string> = {
  dashboard: 'M3 3h8v8H3V3zm10 0h8v5h-8V3zM3 13h8v8H3v-8zm10-3h8v11h-8V10z',
  packets: 'M4 6h16M4 12h16M4 18h10',
  filter: 'M3 4h18l-7 9v6l-4 2v-8L3 4z',
  inspector: 'M9 3H5a2 2 0 00-2 2v4m0 6v4a2 2 0 002 2h4m6 0h4a2 2 0 002-2v-4m0-6V5a2 2 0 00-2-2h-4M9 9h6v6H9V9z',
  stats: 'M4 20V10m6 10V4m6 16v-7m6 7V8',
  tcp: 'M4 7h6l2 3h8M4 17h6l2-3h8',
  dns: 'M12 2a10 10 0 100 20 10 10 0 000-20zM2 12h20M12 2c2.5 2.7 4 6.3 4 10s-1.5 7.3-4 10c-2.5-2.7-4-6.3-4-10s1.5-7.3 4-10z',
  import: 'M12 3v12m0 0l-4-4m4 4l4-4M4 21h16',
  diagnostics: 'M9 2v4m6-4v4M5 8h14l-1 12a2 2 0 01-2 2H8a2 2 0 01-2-2L5 8zM9 12v4m6-4v4',
  assistant: 'M4 4h16v12H8l-4 4V4z',
  settings:
    'M12 15a3 3 0 100-6 3 3 0 000 6z M19.4 13.5a7.97 7.97 0 000-3l2-1.5-2-3.5-2.3.6a8 8 0 00-2.6-1.5L14 2h-4l-.5 2.6a8 8 0 00-2.6 1.5l-2.3-.6-2 3.5 2 1.5a8 8 0 000 3l-2 1.5 2 3.5 2.3-.6a8 8 0 002.6 1.5L10 22h4l.5-2.6a8 8 0 002.6-1.5l2.3.6 2-3.5-2-1.5z',
  live: 'M12 12m-1.5 0a1.5 1.5 0 103 0 1.5 1.5 0 10-3 0 M8.5 8.5a5 5 0 000 7 M15.5 15.5a5 5 0 000-7 M5.5 5.5a9 9 0 000 13 M18.5 18.5a9 9 0 000-13',
  menu: 'M4 6h16M4 12h16M4 18h16',
  close: 'M6 6l12 12M18 6L6 18',
}

export function Icon({ name, size = 20, className }: { name: keyof typeof PATHS; size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  )
}
