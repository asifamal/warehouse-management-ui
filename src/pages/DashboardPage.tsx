import { useEffect, useState } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api } from '../services/api'
import type { Dashboard, HistoryPoint } from '../types'
import { getApiError } from '../utils/errors'

export function DashboardPage() {
  const [dashboard, setDashboard] = useState<Dashboard | null>(null)
  const [history, setHistory] = useState<HistoryPoint[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([
      api.get<Dashboard>('/api/warehouse/dashboard/'),
      api.get<{ history: HistoryPoint[] }>('/api/warehouse/dashboard/history/'),
    ]).then(([dashboardResponse, historyResponse]) => {
      setDashboard(dashboardResponse.data)
      setHistory(historyResponse.data.history)
    }).catch((caught) => setError(getApiError(caught)))
  }, [])

  const percentage = dashboard?.capacity
    ? Math.round((dashboard.occupied / dashboard.capacity) * 100)
    : 0

  return (
    <div className="page">
      <header className="page-header"><div><p className="eyebrow">Insights</p><h1>Warehouse Dashboard</h1></div></header>
      {error && <div className="alert error" role="alert">{error}</div>}
      {dashboard && (
        <div className="stat-grid">
          <article className="stat-card"><span>Storage capacity</span><strong>{dashboard.capacity}</strong><small>locations</small></article>
          <article className="stat-card occupied-stat"><span>Occupied</span><strong>{dashboard.occupied}</strong><small>{percentage}% in use</small></article>
          <article className="stat-card free-stat"><span>Available</span><strong>{dashboard.free}</strong><small>ready for pallets</small></article>
        </div>
      )}
      <section className="chart-card">
        <div className="section-heading"><div><p className="eyebrow">Seven days</p><h2>Occupancy history</h2></div></div>
        <div className="chart" role="img" aria-label="Occupied and free warehouse capacity over seven days">
          {history.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={history} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tickFormatter={(value) => new Date(`${value}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} />
                <YAxis domain={[0, 24]} />
                <Tooltip />
                <Area type="monotone" dataKey="occupied" name="Occupied" stroke="#d92d20" fill="#fee4e2" strokeWidth={2} />
                <Area type="monotone" dataKey="free" name="Free" stroke="#039855" fill="#d1fadf" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          ) : <div className="loading">Loading history...</div>}
        </div>
      </section>
    </div>
  )
}
