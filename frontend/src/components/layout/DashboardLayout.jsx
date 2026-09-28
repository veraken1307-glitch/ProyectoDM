import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { IconSearch, IconUpload, IconSun, IconMoon, IconLayoutSidebarLeftCollapse, IconLayoutSidebarLeftExpand } from '@tabler/icons-react'
import Sidebar from './Sidebar'
import UploadModal from '../files/UploadModal'
import { CallProvider, useCall } from './CallContext'
import CallModal from '../ui/CallModal'
import { useFilesStore } from '../../store'
import styles from './DashboardLayout.module.css'

// Renderiza el CallModal cuando hay una llamada activa
function GlobalCallModal() {
  const { call, endCall } = useCall()
  if (!call) return null
  return (
    <CallModal
      convId={call.convId}
      currentUser={null}
      otherUser={call.otherUser}
      initialType={call.type}
      incoming={call.incoming}
      onClose={endCall}
    />
  )
}

function DashboardContent() {
  const [showUpload, setShowUpload] = useState(false)
  const [darkMode, setDarkMode] = useState(true)
  const [search, setSearch] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const { fetchFiles, category } = useFilesStore()

  const handleSearch = (e) => {
    setSearch(e.target.value)
    fetchFiles(category, e.target.value)
  }

  const toggleTheme = () => {
    const going_light = darkMode
    setDarkMode(!darkMode)
    const root = document.documentElement

    if (going_light) {
      root.style.setProperty('--bg',     '#F5F2EB')
      root.style.setProperty('--panel',  '#EDEAE0')
      root.style.setProperty('--card',   '#E5E2D8')
      root.style.setProperty('--hover',  '#DEDAD0')
      root.style.setProperty('--border', 'rgba(139,110,46,0.2)')
      root.style.setProperty('--border-h','rgba(139,110,46,0.4)')
      root.style.setProperty('--text',   '#1a1814')
      root.style.setProperty('--text-2', '#5a5040')
      root.style.setProperty('--text-3', '#8a8070')
      root.style.setProperty('--icon-color', '#1a1814')
    } else {
      root.style.setProperty('--bg',     '#0E0D0B')
      root.style.setProperty('--panel',  '#16150F')
      root.style.setProperty('--card',   '#1E1C14')
      root.style.setProperty('--hover',  '#252318')
      root.style.setProperty('--border', 'rgba(201,168,76,0.15)')
      root.style.setProperty('--border-h','rgba(201,168,76,0.35)')
      root.style.setProperty('--text',   '#F0EAD6')
      root.style.setProperty('--text-2', '#9A9078')
      root.style.setProperty('--text-3', '#5A5445')
      root.style.setProperty('--icon-color', '#F0EAD6')
    }
  }

  return (
    <div className={styles.layout}>
      <div className={`${styles.sidebarWrapper} ${sidebarOpen ? '' : styles.collapsed}`}>
        <Sidebar />
      </div>
      <div className={styles.main}>
        <header className={styles.topbar}>
          <button className="btn-icon" onClick={() => setSidebarOpen(o => !o)} title={sidebarOpen ? 'Ocultar barra' : 'Mostrar barra'}>
            {sidebarOpen
              ? <IconLayoutSidebarLeftCollapse size={18} color="var(--text-2)" />
              : <IconLayoutSidebarLeftExpand   size={18} color="var(--text-2)" />
            }
          </button>
          <div className={styles.searchBox}>
            <IconSearch size={15} color="var(--text-3)" />
            <input placeholder="Buscar archivos..." value={search} onChange={handleSearch} />
          </div>
          <div style={{ display: 'flex', gap: 8, marginLeft: 'auto' }}>
            <button className="btn-icon" onClick={toggleTheme} title="Cambiar tema">
              {darkMode
                ? <IconSun size={16} color="var(--text-2)" />
                : <IconMoon size={16} color="var(--text-2)" />
              }
            </button>
            <button className="btn-primary" onClick={() => setShowUpload(true)}>
              <IconUpload size={15} /> Subir
            </button>
          </div>
        </header>
        <main className={styles.content}>
          <Outlet />
        </main>
      </div>
      {showUpload && <UploadModal onClose={() => setShowUpload(false)} />}
      <GlobalCallModal />
    </div>
  )
}

export default function DashboardLayout() {
  return (
    <CallProvider>
      <DashboardContent />
    </CallProvider>
  )
}
