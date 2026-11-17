import { useState, useEffect, useRef } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import {
  IconSearch, IconUpload, IconSun, IconMoon,
  IconLayoutSidebarLeftCollapse, IconLayoutSidebarLeftExpand,
  IconKeyboard
} from '@tabler/icons-react'
import Sidebar from './Sidebar'
import UploadModal from '../files/UploadModal'
import FullscreenDropzone from '../files/FullscreenDropzone'
import { useFilesStore } from '../../store'
import styles from './DashboardLayout.module.css'

function DashboardContent() {
  const [showUpload, setShowUpload] = useState(false)
  const [darkMode, setDarkMode] = useState(true)
  const [search, setSearch] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [showShortcutsModal, setShowShortcutsModal] = useState(false)
  const searchInputRef = useRef(null)
  const navigate = useNavigate()
  const { fetchFiles, category } = useFilesStore()

  // Atajos de teclado globales
  useEffect(() => {
    const handleKeyDown = (e) => {
      const activeTag = document.activeElement ? document.activeElement.tagName.toLowerCase() : ''
      const isInput = activeTag === 'input' || activeTag === 'textarea' || document.activeElement?.isContentEditable

      // Esc: cerrar cualquier modal o visor abierto
      if (e.key === 'Escape') {
        setShowUpload(false)
        setShowShortcutsModal(false)
        window.dispatchEvent(new CustomEvent('close-all-modals'))
      }

      // /: enfocar la búsqueda (si no se está escribiendo en un campo)
      if (e.key === '/' && !isInput) {
        e.preventDefault()
        searchInputRef.current?.focus()
      }

      // Ctrl + U / Cmd + U: abrir modal de subida de archivos
      if ((e.ctrlKey || e.metaKey) && (e.key === 'u' || e.key === 'U')) {
        e.preventDefault()
        setShowUpload(true)
      }

      // Ctrl + N / Cmd + N: redactar una nota nueva
      if ((e.ctrlKey || e.metaKey) && (e.key === 'n' || e.key === 'N')) {
        e.preventDefault()
        navigate('/dashboard/notes')
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent('open-new-note'))
        }, 80)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [navigate])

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
      {/* Zona activa visual a pantalla completa para Drag & Drop */}
      <FullscreenDropzone />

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
            <input
              ref={searchInputRef}
              placeholder="Buscar archivos... (Presiona /)"
              value={search}
              onChange={handleSearch}
            />
            <kbd style={{
              background: 'var(--card)', border: '0.5px solid var(--border)',
              borderRadius: 4, padding: '1px 5px', fontSize: 10, color: 'var(--text-3)',
              userSelect: 'none'
            }}>/</kbd>
          </div>
          <div style={{ display: 'flex', gap: 8, marginLeft: 'auto', alignItems: 'center' }}>
            <button
              className="btn-icon"
              onClick={() => setShowShortcutsModal(true)}
              title="Atajos de teclado"
            >
              <IconKeyboard size={16} color="var(--text-2)" />
            </button>
            <button className="btn-icon" onClick={toggleTheme} title="Cambiar tema">
              {darkMode
                ? <IconSun size={16} color="var(--text-2)" />
                : <IconMoon size={16} color="var(--text-2)" />
              }
            </button>
            <button className="btn-primary" onClick={() => setShowUpload(true)} title="Ctrl + U">
              <IconUpload size={15} /> Subir
            </button>
          </div>
        </header>
        <main className={styles.content}>
          <Outlet />
        </main>
      </div>

      {showUpload && <UploadModal onClose={() => setShowUpload(false)} />}

      {/* Modal Guía de Atajos de Teclado */}
      {showShortcutsModal && (
        <div className="modal-overlay" onClick={() => setShowShortcutsModal(false)}>
          <div className="modal" style={{ width: 420 }} onClick={e => e.stopPropagation()}>
            <div className="modal-hdr">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <IconKeyboard size={20} color="var(--gold)" />
                <h3 style={{ margin: 0 }}>Atajos de Teclado</h3>
              </div>
              <button className="modal-close" onClick={() => setShowShortcutsModal(false)}>✕</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 6 }}>
              {[
                { key: '/', desc: 'Enfocar la barra de búsqueda' },
                { key: 'Ctrl + U', desc: 'Abrir ventana de subida de archivos' },
                { key: 'Ctrl + N', desc: 'Redactar una nueva nota' },
                { key: 'Esc', desc: 'Cerrar cualquier modal o visor abierto' },
              ].map(({ key, desc }) => (
                <div key={key} style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '8px 12px', background: 'var(--card)', borderRadius: 8, border: '0.5px solid var(--border)'
                }}>
                  <span style={{ fontSize: 13, color: 'var(--text-2)' }}>{desc}</span>
                  <kbd style={{
                    background: 'var(--panel)', border: '1px solid var(--border)',
                    borderRadius: 6, padding: '3px 8px', fontSize: 11, fontWeight: 600,
                    color: 'var(--gold)', boxShadow: '0 2px 0 rgba(0,0,0,0.3)'
                  }}>
                    {key}
                  </kbd>
                </div>
              ))}
            </div>
            <div className="modal-actions" style={{ marginTop: '1.25rem' }}>
              <button className="btn-primary" onClick={() => setShowShortcutsModal(false)} style={{ width: '100%' }}>
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default function DashboardLayout() {
  return <DashboardContent />
}
