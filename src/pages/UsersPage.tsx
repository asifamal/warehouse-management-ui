import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../services/api'
import type { Role, User } from '../types'
import { getApiError } from '../utils/errors'

export function UsersPage() {
  const [users, setUsers] = useState<User[]>([])
  const [createOpen, setCreateOpen] = useState(false)
  const [passwordUser, setPasswordUser] = useState<User | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const refresh = async () => {
    try {
      const response = await api.get<User[]>('/api/users/')
      setUsers(response.data)
      setError('')
    } catch (caught) {
      setError(getApiError(caught))
    }
  }

  useEffect(() => { void Promise.resolve().then(refresh) }, [])

  const updateUser = async (id: number, patch: { role?: Role; is_active?: boolean }) => {
    try {
      await api.patch(`/api/users/${id}/`, patch)
      setNotice('User updated.')
      await refresh()
    } catch (caught) {
      setError(getApiError(caught))
    }
  }

  return (
    <div className="page">
      <header className="page-header"><div><p className="eyebrow">Administration</p><h1>User Management</h1></div><button className="button primary" onClick={() => setCreateOpen(true)}>Create user</button></header>
      {error && <div className="alert error" role="alert">{error}</div>}
      {notice && <div className="alert success" role="status">{notice}</div>}
      <section className="table-card">
        <div className="table-scroll">
          <table>
            <thead><tr><th>Username</th><th>Email</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td><strong>{user.username}</strong></td>
                  <td>{user.email || '—'}</td>
                  <td><select aria-label={`Role for ${user.username}`} value={user.role} onChange={(e) => updateUser(user.id, { role: e.target.value as Role })}><option value="admin">Admin</option><option value="auditor">Auditor</option><option value="technician">Technician</option></select></td>
                  <td><span className={`badge ${user.is_active ? 'free' : 'occupied'}`}>{user.is_active ? 'Active' : 'Deactivated'}</span></td>
                  <td><div className="table-actions"><button className="button small ghost" onClick={() => setPasswordUser(user)}>Reset password</button><button className="button small ghost" onClick={() => updateUser(user.id, { is_active: !user.is_active })}>{user.is_active ? 'Deactivate' : 'Activate'}</button></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {createOpen && <CreateUserDialog onClose={() => setCreateOpen(false)} onSuccess={async () => { setCreateOpen(false); setNotice('User created.'); await refresh() }} />}
      {passwordUser && <PasswordDialog user={passwordUser} onClose={() => setPasswordUser(null)} onSuccess={() => { setPasswordUser(null); setNotice('Password updated.') }} />}
    </div>
  )
}

function CreateUserDialog({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => Promise<void> }) {
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<Role>('technician')
  const [error, setError] = useState('')

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    try {
      await api.post('/api/users/', { username, email, password, role })
      await onSuccess()
    } catch (caught) {
      setError(getApiError(caught))
    }
  }
  return (
    <div className="modal-backdrop"><section className="modal" role="dialog" aria-modal="true"><div className="modal-header"><h2>Create user</h2><button className="icon-button" onClick={onClose} aria-label="Close">×</button></div><form onSubmit={submit}><label>Username<input value={username} onChange={(e) => setUsername(e.target.value)} required /></label><label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label><label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label><label>Role<select value={role} onChange={(e) => setRole(e.target.value as Role)}><option value="admin">Admin</option><option value="auditor">Auditor</option><option value="technician">Technician</option></select></label>{error && <div className="alert error" role="alert">{error}</div>}<div className="modal-actions"><button type="button" className="button ghost" onClick={onClose}>Cancel</button><button type="submit" className="button primary">Create</button></div></form></section></div>
  )
}

function PasswordDialog({ user, onClose, onSuccess }: { user: User; onClose: () => void; onSuccess: () => void }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    try {
      await api.post(`/api/users/${user.id}/set-password/`, { password })
      onSuccess()
    } catch (caught) {
      setError(getApiError(caught))
    }
  }
  return (
    <div className="modal-backdrop"><section className="modal" role="dialog" aria-modal="true"><div className="modal-header"><h2>Reset password</h2><button className="icon-button" onClick={onClose} aria-label="Close">×</button></div><form onSubmit={submit}><p>Set a new password for <strong>{user.username}</strong>.</p><label>New password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>{error && <div className="alert error" role="alert">{error}</div>}<div className="modal-actions"><button type="button" className="button ghost" onClick={onClose}>Cancel</button><button type="submit" className="button primary">Update password</button></div></form></section></div>
  )
}
