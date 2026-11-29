import { useEffect, useState } from 'react'
import { api } from '../services/api'
import type { Shuttle } from '../types'
import { getApiError } from '../utils/errors'

export function ShuttlePage() {
  const [shuttle, setShuttle] = useState<Shuttle | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get<Shuttle>('/api/warehouse/shuttle/')
      .then((response) => setShuttle(response.data))
      .catch((caught) => setError(getApiError(caught)))
  }, [])

  return (
    <div className="page">
      <header className="page-header"><div><p className="eyebrow">Equipment</p><h1>Shuttle Status</h1></div></header>
      {error && <div className="alert error" role="alert">{error}</div>}
      {shuttle ? (
        <section className="shuttle-card">
          <div className="shuttle-icon" aria-hidden="true">S</div>
          <div className="shuttle-info">
            <p>Shuttle identifier</p><h2>{shuttle.identifier}</h2>
            <span className={`badge ${shuttle.status}`}>{shuttle.status}</span>
          </div>
          <div className="battery">
            <div><span>Battery</span><strong>{shuttle.battery_percentage}%</strong></div>
            <div className="battery-track"><div style={{ width: `${shuttle.battery_percentage}%` }} /></div>
          </div>
        </section>
      ) : !error && <div className="loading">Loading shuttle status...</div>}
    </div>
  )
}
