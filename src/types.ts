export type Role = 'admin' | 'auditor' | 'technician'

export interface User {
  id: number
  username: string
  role: Role
  is_active: boolean
  email?: string
  first_name?: string
  last_name?: string
}

export interface LoginResponse {
  access: string
  refresh: string
  user: User
}

export interface Pallet {
  id: number
  pallet_number: string
  barcode: string
  product_name: string
  quantity: number
  loaded_at: string
}

export interface Location {
  code: string
  row: number
  column: string
  location_type: 'transfer' | 'storage'
  occupied: boolean
  status: 'transfer_point' | 'occupied' | 'free'
  pallet: Pallet | null
}

export interface WarehouseMap {
  locations: Location[]
  capacity: number
  occupied: number
  free: number
}

export interface Dashboard {
  capacity: number
  occupied: number
  free: number
}

export interface HistoryPoint {
  date: string
  occupied: number
  free: number
}

export interface Shuttle {
  identifier: string
  status: 'idle' | 'moving' | 'maintenance' | 'offline'
  battery_percentage: number
}
