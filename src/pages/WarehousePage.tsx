import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { api } from '../services/api'
import { useAuth } from '../context/useAuth'
import type { Location, WarehouseMap } from '../types'
import { getApiError } from '../utils/errors'

export function WarehousePage() {
  const { hasRole } = useAuth()
  const [map, setMap] = useState<WarehouseMap | null>(null)
  const [selected, setSelected] = useState<Location | null>(null)
  const [loadOpen, setLoadOpen] = useState(false)
  const [unloadTarget, setUnloadTarget] = useState<{ code: string; palletNumber: string } | null>(null)
  const [unloading, setUnloading] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const refresh = useCallback(async (background = false) => {
    try {
      const response = await api.get<WarehouseMap>('/api/warehouse/map/', {
        idleActivity: !background,
      })
      setMap(response.data)
      setError('')
      setSelected((current) => current
        ? response.data.locations.find((item) => item.code === current.code) ?? null
        : null)
    } catch (caught) {
      setError(getApiError(caught))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void Promise.resolve().then(() => refresh())
    if (document.hidden) return
    const timer = window.setInterval(() => {
      if (!document.hidden) refresh(true)
    }, 4000)
    return () => window.clearInterval(timer)
  }, [refresh])

  const unload = async () => {
    if (!unloadTarget || unloading) return
    setUnloading(true)
    setError('')
    try {
      await api.post('/api/warehouse/pallets/unload/', { pallet_number: unloadTarget.palletNumber })
      setNotice(`Pallet unloaded from ${unloadTarget.code}.`)
      setUnloadTarget(null)
      await refresh()
    } catch (caught) {
      setError(getApiError(caught))
      setUnloadTarget(null)
    } finally {
      setUnloading(false)
    }
  }

  const confirmUnload = () => {
    if (!selected?.pallet) return
    setUnloadTarget({ code: selected.code, palletNumber: selected.pallet.pallet_number })
  }

  const gridLocations = map?.locations ?? []

  return (
    <div className="page">
      <header className="page-header">
        <div><p className="eyebrow">Operations</p><h1>Warehouse Map</h1></div>
        {map && <div className="summary-inline"><span><b>{map.occupied}</b> occupied</span><span><b>{map.free}</b> available</span></div>}
      </header>
      {error && <div className="alert error" role="alert">{error}</div>}
      {notice && <div className="alert success" role="status">{notice}</div>}
      {loading ? <div className="loading">Loading warehouse...</div> : (
        <div className="warehouse-layout">
          <section className="map-panel" aria-label="Warehouse floor">
            <div className="map-toolbar">
              <span><i className="key free" /> Available</span>
              <span><i className="key occupied" /> Occupied</span>
              <span><i className="key transfer" /> Transfer point</span>
            </div>
            <div className="warehouse-grid">
              {gridLocations.map((location) => (
                <button
                  type="button"
                  key={location.code}
                  className={`location ${location.status}`}
                  onClick={() => setSelected(location)}
                  aria-label={`${location.code}, ${location.status}${location.pallet ? `, ${location.pallet.pallet_number}` : ''}`}
                >
                  <strong>{location.code}</strong>
                  <span>{location.status === 'transfer_point' ? 'A1 Transfer' : location.status === 'occupied' ? 'Occupied' : 'Available'}</span>
                  {location.pallet && <small>{location.pallet.pallet_number}</small>}
                </button>
              ))}
            </div>
          </section>
          <aside className="details-panel">
            <h2>Location details</h2>
            {!selected ? <p className="muted">Select a location to inspect it.</p> : (
              <>
                <div className="detail-heading"><strong>{selected.code}</strong><span className={`badge ${selected.status}`}>{selected.status === 'free' ? 'Available' : selected.status === 'occupied' ? 'Occupied' : 'Transfer point'}</span></div>
                {selected.pallet ? (
                  <dl>
                    <dt>Pallet number</dt><dd>{selected.pallet.pallet_number}</dd>
                    <dt>Barcode</dt><dd>{selected.pallet.barcode}</dd>
                    <dt>Product</dt><dd>{selected.pallet.product_name}</dd>
                    <dt>Quantity</dt><dd>{selected.pallet.quantity}</dd>
                    <dt>Load date</dt><dd>{new Date(selected.pallet.loaded_at).toLocaleString()}</dd>
                    <dt>Location</dt><dd>{selected.code}</dd>
                  </dl>
                ) : <p className="muted">{selected.status === 'transfer_point' ? 'Pallets enter and leave through A1.' : 'This storage location is available.'}</p>}
                {hasRole('admin', 'technician') && selected.status === 'free' && <button className="button primary full" onClick={() => setLoadOpen(true)}>Load pallet</button>}
                {hasRole('admin', 'technician') && selected.status === 'occupied' && selected.pallet && <button className="button danger full" onClick={confirmUnload}>Unload pallet</button>}
              </>
            )}
          </aside>
        </div>
      )}
      {loadOpen && selected && <LoadDialog location={selected.code} onClose={() => setLoadOpen(false)} onSuccess={async (message) => { setLoadOpen(false); setNotice(message); await refresh() }} />}
      {unloadTarget && (
        <div className="modal-backdrop" role="presentation">
          <section
            className="modal confirm-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="unload-title"
            aria-describedby="unload-description"
            onKeyDown={(event) => {
              if (event.key === 'Escape' && !unloading) setUnloadTarget(null)
            }}
          >
            <div className="confirm-icon" aria-hidden="true">!</div>
            <p className="eyebrow">Please confirm</p>
            <h2 id="unload-title">Unload this pallet?</h2>
            <p id="unload-description" className="confirm-description">
              Pallet <strong>{unloadTarget.palletNumber}</strong> will be removed from location <strong>{unloadTarget.code}</strong>.
            </p>
            <div className="modal-actions">
              <button type="button" className="button ghost" onClick={() => setUnloadTarget(null)} disabled={unloading} autoFocus>Cancel</button>
              <button type="button" className="button danger" onClick={unload} disabled={unloading}>
                {unloading ? 'Unloading...' : 'Confirm unload'}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

function LoadDialog({ location, onClose, onSuccess }: { location: string; onClose: () => void; onSuccess: (message: string) => Promise<void> }) {
  const [palletNumber, setPalletNumber] = useState('')
  const [barcode, setBarcode] = useState('')
  const [productName, setProductName] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    const parsedQuantity = Number(quantity)
    if (!palletNumber.trim() || !barcode.trim() || !productName.trim() || !Number.isInteger(parsedQuantity) || parsedQuantity < 1) {
      setError('Complete all fields and enter a positive whole-number quantity.')
      return
    }
    setSaving(true)
    try {
      await api.post('/api/warehouse/pallets/load/', {
        pallet_number: palletNumber,
        barcode,
        product_name: productName,
        quantity: parsedQuantity,
        destination_location: location,
      })
      await onSuccess(`Pallet loaded into ${location}.`)
    } catch (caught) {
      setError(getApiError(caught))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-backdrop" role="presentation">
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="load-title">
        <div className="modal-header"><div><p className="eyebrow">New pallet</p><h2 id="load-title">Load at {location}</h2></div><button className="icon-button" onClick={onClose} aria-label="Close">×</button></div>
        <form onSubmit={submit}>
          <label>Pallet number<input value={palletNumber} onChange={(e) => setPalletNumber(e.target.value)} required /></label>
          <label>Barcode<input value={barcode} onChange={(e) => setBarcode(e.target.value)} required /></label>
          <label>Product name<input value={productName} onChange={(e) => setProductName(e.target.value)} required /></label>
          <label>Quantity<input type="number" min="1" step="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} required /></label>
          {error && <div className="alert error" role="alert">{error}</div>}
          <div className="modal-actions"><button type="button" className="button ghost" onClick={onClose}>Cancel</button><button type="submit" className="button primary" disabled={saving}>{saving ? 'Loading...' : 'Load pallet'}</button></div>
        </form>
      </section>
    </div>
  )
}
