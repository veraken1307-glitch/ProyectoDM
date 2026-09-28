import { useEffect } from 'react'
import { useFilesStore } from '../store'
import { FileRow } from '../components/files/FileCard'
import styles from './Dashboard.module.css'

export default function QuickPage() {
  const { quickFiles, fetchQuick } = useFilesStore()

  useEffect(() => { fetchQuick() }, [])

  return (
    <div>
      <h2 className={`${styles.pageTitle} serif`}>Acceso rápido</h2>
      <p style={{ fontSize: 13, color: 'var(--text-2)', marginBottom: '1.25rem' }}>
        Archivos marcados con ⚡ desde cualquier sección.
      </p>
      {quickFiles.length === 0 ? (
        <div className={styles.empty}>
          <span>⚡</span>
          <p>No tienes archivos en acceso rápido todavía.</p>
        </div>
      ) : (
        <div className={styles.list}>
          {quickFiles.map(q => <FileRow key={q.id} file={q.file} />)}
        </div>
      )}
    </div>
  )
}
