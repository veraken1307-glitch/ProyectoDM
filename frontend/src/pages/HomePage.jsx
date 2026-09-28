import { useEffect } from 'react'
import { useFilesStore } from '../store'
import { FileCard } from '../components/files/FileCard'
import styles from './Dashboard.module.css'

function StatCard({ label, value, sub, highlight }) {
  return (
    <div className={`${styles.stat} ${highlight ? styles.highlight : ''}`}>
      <div className={styles.statLabel}>{label}</div>
      <div className={styles.statVal}>{value}</div>
      {sub && <div className={styles.statSub}>{sub}</div>}
    </div>
  )
}

function formatGB(bytes) {
  return bytes ? (bytes / 1024 / 1024 / 1024).toFixed(2) + ' GB' : '0 GB'
}

export default function HomePage() {
  const { files, storage, fetchFiles, fetchStorage } = useFilesStore()

  useEffect(() => {
    fetchFiles()
    fetchStorage()
  }, [])

  const usedPct = storage ? Math.min((storage.total_bytes / (10 * 1024 ** 3)) * 100, 100) : 0

  const CAT_COLORS = { image: '#639922', video: '#7F77DD', audio: '#D4537E', document: '#378ADD', note: '#C9A84C' }
  const CAT_LABELS = { image: 'Imágenes', video: 'Videos', audio: 'Audios', document: 'Docs', note: 'Notas' }

  return (
    <div>
      <h2 className={`${styles.pageTitle} serif`}>Inicio</h2>

      {/* Stats */}
      <div className={styles.statsRow}>
        <StatCard highlight label="Almacenado" value={formatGB(storage?.total_bytes)} sub="de 10 GB disponibles" />
        <StatCard label="Archivos" value={storage?.total_files ?? '—'} sub="en todas las categorías" />
        <StatCard label="Recientes" value={files.slice(0,7).length} sub="últimos archivos" />
        <StatCard label="Seguridad" value="✓ OK" sub="Cifrado AES-256" />
      </div>

      {/* Storage bar */}
      <div className={styles.storageSection}>
        <div className={styles.sectionHdr}>
          <h3>Almacenamiento</h3>
          <span>{formatGB(storage?.total_bytes)} / 10 GB</span>
        </div>
        <div className={styles.storageBar}>
          <div className={styles.storageFill} style={{ width: `${usedPct}%` }} />
        </div>
        <div className={styles.catList}>
          {storage && Object.entries(storage.by_category).map(([cat, bytes]) => bytes > 0 && (
            <div key={cat} className={styles.catDot}>
              <span className={styles.dot} style={{ background: CAT_COLORS[cat] }} />
              {CAT_LABELS[cat]} {formatGB(bytes)}
            </div>
          ))}
        </div>
      </div>

      {/* Recent files */}
      <div className={styles.sectionHdr} style={{ marginBottom: '1rem' }}>
        <h3>Subidos recientemente</h3>
      </div>
      {files.length === 0 ? (
        <div className={styles.empty}>
          <span>📭</span>
          <p>Aún no tienes archivos. ¡Sube el primero!</p>
        </div>
      ) : (
        <div className={styles.grid}>
          {files.slice(0, 6).map(f => <FileCard key={f.id} file={f} />)}
        </div>
      )}
    </div>
  )
}
