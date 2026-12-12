import { Link } from 'react-router-dom'
import { Icon } from './Icon'

export function EmptyState({ message = 'Import a capture file to get started.' }: { message?: string }) {
  return (
    <div className="card" style={{ textAlign: 'center', padding: '48px 20px' }}>
      <Icon name="import" size={32} />
      <p className="muted" style={{ marginTop: 12 }}>
        {message}
      </p>
      <Link to="/import" className="btn btn-primary" style={{ marginTop: 8 }}>
        Go to PCAP Importer
      </Link>
    </div>
  )
}
