import { useEffect, useState } from 'react'
import { useFilesStore } from '../store'
import { FileCard } from '../components/files/FileCard'
import { FileRow } from '../components/files/FileCard'
import { IconLayoutGrid, IconList, IconPlus } from '@tabler/icons-react'
import NoteEditor from '../components/files/NoteEditor'
import styles from './Dashboard.module.css'

const TITLES = {
  image: 'Imágenes', video: 'Videos', audio: 'Audios',
  document: 'Documentos', note: 'Notas',
}

export default function FilesPage({ category }) {
  const { files, fetchFiles, loading } = useFilesStore()
  const [grid, setGrid] = useState(true)
  const [showNoteEditor, setShowNoteEditor] = useState(false)

  useEffect(() => { fetchFiles(category) }, [category])

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: '1.25rem', gap: 12 }}>
        <h2 className={`${styles.pageTitle} serif`} style={{ margin: 0, flex: 1 }}>
          {TITLES[category]} <span className="badge">{files.length} archivos</span>
        </h2>
        {category === 'note' && (
          <button className="btn-primary" style={{ fontSize: 12, padding: '6px 12px' }} onClick={() => setShowNoteEditor(true)}>
            <IconPlus size={14} /> Nueva nota
          </button>
        )}
        <button className="btn-icon" onClick={() => setGrid(!grid)}>
          {grid ? <IconList size={16} /> : <IconLayoutGrid size={16} />}
        </button>
      </div>

      {showNoteEditor && (
        <NoteEditor onClose={() => setShowNoteEditor(false)} />
      )}

      {loading ? (
        <div className={styles.empty}><p>Cargando...</p></div>
      ) : files.length === 0 ? (
        <div className={styles.empty}>
          <span>📭</span>
          <p>No hay {TITLES[category]?.toLowerCase()} todavía.</p>
        </div>
      ) : grid ? (
        <div className={styles.grid}>
          {files.map(f => <FileCard key={f.id} file={f} />)}
        </div>
      ) : (
        <div className={styles.list}>
          {files.map(f => <FileRow key={f.id} file={f} />)}
        </div>
      )}
    </div>
  )
}
