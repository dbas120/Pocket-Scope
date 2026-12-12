import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { Icon } from './Icon'
import { NAV_ITEMS } from './navConfig'
import { useCaptureStore } from '../state/captureStore'

export function AppShell() {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const capture = useCaptureStore((s) => s.capture)

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-dot" />
          PacketScope
        </div>
        <nav className="nav-list">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => `nav-link${isActive ? ' nav-link-active' : ''}`}
              end={item.path === '/'}
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer muted small">
          {capture ? capture.meta.fileName : 'No capture loaded'}
        </div>
      </aside>

      <header className="topbar">
        <button className="icon-btn" aria-label="Open navigation" onClick={() => setDrawerOpen(true)}>
          <Icon name="menu" />
        </button>
        <div className="brand brand-compact">
          <span className="brand-dot" />
          PacketScope
        </div>
        <div style={{ width: 36 }} />
      </header>

      {drawerOpen && (
        <div className="drawer-overlay" onClick={() => setDrawerOpen(false)}>
          <nav className="drawer" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-header">
              <span className="brand">
                <span className="brand-dot" />
                PacketScope
              </span>
              <button className="icon-btn" aria-label="Close navigation" onClick={() => setDrawerOpen(false)}>
                <Icon name="close" />
              </button>
            </div>
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) => `nav-link${isActive ? ' nav-link-active' : ''}`}
                end={item.path === '/'}
                onClick={() => setDrawerOpen(false)}
              >
                <Icon name={item.icon} />
                <div>
                  <div>{item.label}</div>
                  <div className="muted small">{item.description}</div>
                </div>
              </NavLink>
            ))}
          </nav>
        </div>
      )}

      <main className="main-content">
        <Outlet />
      </main>
    </div>
  )
}
