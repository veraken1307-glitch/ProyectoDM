import { useEffect, useState } from 'react'
import { useFilesStore } from '../store'
import { FileRow } from '../components/files/FileCard'
import BatchActionBar from '../components/files/BatchActionBar'
import styles from './Dashboard.module.css'

export default function QuickPage() {
  const { quickFiles, fetchQuick } = useFilesStore()
  const [selectedFiles, setSelectedFiles] = useState([])

  useEffect(() => { fetchQuick() }, [])

  const toggleSelect = (file) => {
    setSelectedFiles(prev => {
      const exists = prev.some(f => f.id === file.id)
      return exists ? prev.filter(f => f.id !== file.id) : [...prev, file]
    })
  }

  const validFiles = quickFiles.map(q => q.file).filter(Boolean)

  return (
    <div>
      <h2 className={`${styles.pageTitle} serif`}>Acceso rápido</h2>
      <p style={{ fontSize: 13, color: 'var(--text-2)', marginBottom: '1.25rem' }}>
        Archivos marcados con ⚡ desde cualquier sección.
      </p>
      {validFiles.length === 0 ? (
        <div className={styles.empty}>
          <span>⚡</span>
          <p>No tienes archivos en acceso rápido todavía.</p>
        </div>
      ) : (
        <div className={styles.list}>
          {validFiles.map(file => (
            <FileRow
              key={file.id}
              file={file}
              selected={selectedFiles.some(s => s.id === file.id)}
              onToggleSelect={toggleSelect}
            />
          ))}
        </div>
      )}

      <BatchActionBar
        selectedFiles={selectedFiles}
        onClearSelection={() => setSelectedFiles([])}
      />
    </div>
  )
}
