import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../context/useAuth'

export function AppLayout() {
  const { user, logout, hasRole } = useAuth()

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">W</span><span>Warehouse</span></div>
        <nav aria-label="Main navigation">
          <NavLink to="/warehouse">Warehouse Map</NavLink>
          {hasRole('admin', 'auditor') && <NavLink to="/dashboard">Dashboard</NavLink>}
          <NavLink to="/shuttle">Shuttle Status</NavLink>
          {hasRole('admin') && <NavLink to="/users">Users</NavLink>}
        </nav>
        <div className="sidebar-user">
          <strong>{user?.username}</strong>
          <span>{user?.role}</span>
          <button className="button ghost" onClick={logout}>Log out</button>
        </div>
      </aside>
      <main className="main-content"><Outlet /></main>
    </div>
  )
}
