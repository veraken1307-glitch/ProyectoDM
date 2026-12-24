import { useEffect } from 'react'
import { BrowserRouter, HashRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useAuthStore } from './store'
import AuthPage from './pages/Auth'
import DashboardLayout from './components/layout/DashboardLayout'
import HomePage from './pages/HomePage'
import FilesPage from './pages/FilesPage'
import QuickPage from './pages/QuickPage'
import SettingsPage from './pages/SettingsPage'
import TrashPage from './pages/TrashPage'
import MessagesPage from './pages/MessagesPage'
import SharePage from './pages/SharePage'

// En la app de escritorio la página se abre con file://, por eso se usa HashRouter
const Router = import.meta.env.MODE === 'desktop' ? HashRouter : BrowserRouter

// En la app de escritorio la página se abre con file://, por eso se usa HashRouter
const Router = import.meta.env.MODE === 'desktop' ? HashRouter : BrowserRouter

function ProtectedRoute({ children }) {
  const { user } = useAuthStore()
  return user ? children : <Navigate to="/login" replace />
}

function PublicRoute({ children }) {
  const { user } = useAuthStore()
  return !user ? children : <Navigate to="/dashboard" replace />
}

export default function App() {
  const { init } = useAuthStore()
  useEffect(() => { init() }, [])

  return (
    <Router>
      <Routes>
        <Route path="/login"  element={<PublicRoute><AuthPage /></PublicRoute>} />
        <Route path="/verify" element={<PublicRoute><AuthPage /></PublicRoute>} />
        <Route path="/share/:token" element={<SharePage />} />
        <Route path="/dashboard" element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
          <Route index element={<HomePage />} />
          <Route path="quick"    element={<QuickPage />} />
          <Route path="images"   element={<FilesPage category="image" />} />
          <Route path="videos"   element={<FilesPage category="video" />} />
          <Route path="audio"    element={<FilesPage category="audio" />} />
          <Route path="docs"     element={<FilesPage category="document" />} />
          <Route path="notes"    element={<FilesPage category="note" />} />
          <Route path="trash"    element={<TrashPage />} />
          <Route path="messages" element={<MessagesPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </Router>
  )
}
