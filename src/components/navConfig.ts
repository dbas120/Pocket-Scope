import type { ComponentProps } from 'react'
import { Icon } from './Icon'

export interface NavItem {
  path: string
  label: string
  icon: ComponentProps<typeof Icon>['name']
  description: string
}

export const NAV_ITEMS: NavItem[] = [
  { path: '/', label: 'Dashboard', icon: 'dashboard', description: 'Capture overview' },
  { path: '/analyzer', label: 'Packet Analyzer', icon: 'packets', description: 'Filter, list, and inspect packets' },
  { path: '/statistics', label: 'Statistics', icon: 'stats', description: 'Protocols, talkers, bandwidth' },
  { path: '/tcp', label: 'TCP Analyzer', icon: 'tcp', description: 'Conversations, handshakes, retransmissions' },
  { path: '/dns', label: 'DNS Analyzer', icon: 'dns', description: 'Queries, responses, failures' },
  { path: '/import', label: 'PCAP Importer', icon: 'import', description: 'Load .pcap / .pcapng files' },
  { path: '/live', label: 'Live Capture', icon: 'live', description: 'Capture live via a local bridge' },
  { path: '/diagnostics', label: 'Diagnostics', icon: 'diagnostics', description: 'Health checks and browser network info' },
  { path: '/assistant', label: 'AI Assistant', icon: 'assistant', description: 'Ask questions about this capture' },
  { path: '/settings', label: 'Settings', icon: 'settings', description: 'Theme, AI key, data controls' },
]
