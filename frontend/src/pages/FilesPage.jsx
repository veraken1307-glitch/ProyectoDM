import { useEffect, useState } from 'react'
import { useFilesStore } from '../store'
import { FileCard, FileRow } from '../components/files/FileCard'
import { IconLayoutGrid, IconList, IconPlus, IconChecklist } from '@tabler/icons-react'
import NoteEditor from '../components/files/NoteEditor'
import BatchActionBar from '../components/files/BatchActionBar'
import styles from './Dashboard.module.css'

const TITLES = {
  image: 'Imágenes', video: 'Videos', audio: 'Audios',
  document: 'Documentos', note: 'Notas',
}

export default function FilesPage({ category }) {
  const { files, fetchFiles, loading } = useFilesStore()
  const [grid, setGrid] = useState(true)
  const [showNoteEditor, setShowNoteEditor] = useState(false)
  const [selectedFiles, setSelectedFiles] = useState([])

  useEffect(() => {
    setSelectedFiles([])
    fetchFiles(category)
  }, [category])

  // Limpiar seleccionados que ya no existan tras una recarga/eliminación
  useEffect(() => {
    if (selectedFiles.length > 0) {
      const existingIds = new Set(files.map(f => f.id))
      setSelectedFiles(prev => prev.filter(f => existingIds.has(f.id)))
    }
  }, [files])

  // Escuchar evento personalizado o atajo para abrir editor de notas
  useEffect(() => {
    const handleOpenNote = () => {
      if (category === 'note') setShowNoteEditor(true)
    }
    window.addEventListener('open-new-note', handleOpenNote)
    return () => window.removeEventListener('open-new-note', handleOpenNote)
  }, [category])

  const toggleSelect = (file) => {
    setSelectedFiles(prev => {
      const exists = prev.some(f => f.id === file.id)
      return exists ? prev.filter(f => f.id !== file.id) : [...prev, file]
    })
  }

  const toggleSelectAll = () => {
    if (selectedFiles.length === files.length) {
      setSelectedFiles([])
    } else {
      setSelectedFiles([...files])
    }
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: '1.25rem', gap: 12, flexWrap: 'wrap' }}>
        <h2 className={`${styles.pageTitle} serif`} style={{ margin: 0, flex: 1 }}>
          {TITLES[category]} <span className="badge">{files.length} archivos</span>
        </h2>

        {files.length > 0 && (
          <button
            className="btn-ghost"
            style={{ fontSize: 12, padding: '6px 12px', color: selectedFiles.length > 0 ? 'var(--gold)' : 'var(--text-2)' }}
            onClick={toggleSelectAll}
            title={selectedFiles.length === files.length ? 'Deseleccionar todos' : 'Seleccionar todos los archivos'}
          >
            <IconChecklist size={15} />
            {selectedFiles.length === files.length ? 'Deseleccionar todo' : 'Seleccionar todo'}
          </button>
        )}

        {category === 'note' && (
          <button className="btn-primary" style={{ fontSize: 12, padding: '6px 12px' }} onClick={() => setShowNoteEditor(true)}>
            <IconPlus size={14} /> Nueva nota
          </button>
        )}

        <button className="btn-icon" onClick={() => setGrid(!grid)} title={grid ? 'Ver en lista' : 'Ver en cuadrícula'}>
          {grid ? <IconList size={16} /> : <IconLayoutGrid size={16} />}
        </button>
      </div>

      {showNoteEditor && (
        <NoteEditor onClose={() => setShowNoteEditor(false)} />
      )}

      {loading ? (
        <div className={styles.empty}><p>Cargando archivos...</p></div>
      ) : files.length === 0 ? (
        <div className={styles.empty}>
          <span>📭</span>
          <p>No hay {TITLES[category]?.toLowerCase()} todavía.</p>
        </div>
      ) : grid ? (
        <div className={styles.grid}>
          {files.map(f => (
            <FileCard
              key={f.id}
              file={f}
              selected={selectedFiles.some(s => s.id === f.id)}
              onToggleSelect={toggleSelect}
            />
          ))}
        </div>
      ) : (
        <div className={styles.list}>
          {files.map(f => (
            <FileRow
              key={f.id}
              file={f}
              selected={selectedFiles.some(s => s.id === f.id)}
              onToggleSelect={toggleSelect}
            />
          ))}
        </div>
      )}

      {/* Barra flotante de acciones en lote */}
      <BatchActionBar
        selectedFiles={selectedFiles}
        onClearSelection={() => setSelectedFiles([])}
      />
    </div>
  )
}
