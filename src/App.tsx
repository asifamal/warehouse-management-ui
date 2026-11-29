import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { AppLayout } from './components/AppLayout'
import { ProtectedRoute } from './components/ProtectedRoute'
import { LoginPage } from './pages/LoginPage'
import { WarehousePage } from './pages/WarehousePage'
import { DashboardPage } from './pages/DashboardPage'
import { ShuttlePage } from './pages/ShuttlePage'
import { UsersPage } from './pages/UsersPage'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/warehouse" element={<WarehousePage />} />
              <Route element={<ProtectedRoute roles={['admin', 'auditor']} />}>
                <Route path="/dashboard" element={<DashboardPage />} />
              </Route>
              <Route path="/shuttle" element={<ShuttlePage />} />
              <Route element={<ProtectedRoute roles={['admin']} />}>
                <Route path="/users" element={<UsersPage />} />
              </Route>
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/warehouse" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
