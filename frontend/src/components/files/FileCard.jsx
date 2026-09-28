import { useState, useEffect } from 'react'
import { IconEye, IconDownload, IconTrash, IconBolt, IconX, IconLoader } from '@tabler/icons-react'
import { useFilesStore } from '../../store'
import styles from './FileCard.module.css'

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

const ICONS = {
  image:    { emoji: '🖼️', color: '#639922' },
  video:    { emoji: '🎬', color: '#7F77DD' },
  audio:    { emoji: '🎵', color: '#D4537E' },
  document: { emoji: '📄', color: '#378ADD' },
  note:     { emoji: '📝', color: '#C9A84C' },
}

export function formatSize(bytes) {
  if (!bytes) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`
}

export function formatDate(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  const diff = Date.now() - d.getTime()
  if (diff < 0) return d.toLocaleDateString('es')
  const mins  = Math.floor(diff / 60000)
  const hours = Math.floor(diff / 3600000)
  const days  = Math.floor(diff / 86400000)
  if (mins < 1)   return 'ahora mismo'
  if (mins < 60)  return `hace ${mins} min`
  if (hours < 24) return `hace ${hours}h`
  if (days === 1) return 'ayer'
  if (days < 7)   return `hace ${days} días`
  return d.toLocaleDateString('es', { day: '2-digit', month: 'short' })
}

async function fetchBlob(fileId) {
  const token = localStorage.getItem('access_token')
  const res = await fetch(`${API_URL}/files/${fileId}/view`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res.ok) throw new Error('No se pudo cargar el archivo')
  return res.blob()
}

export async function downloadFile(file) {
  const token = localStorage.getItem('access_token')
  const res = await fetch(`${API_URL}/files/${file.id}/download`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = file.original_name; a.click()
  URL.revokeObjectURL(url)
}

function FileViewer({ file, onClose }) {
  const [blobUrl, setBlobUrl] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (file.category === 'note' && file.note_content) {
      setLoading(false)
      return
    }
    let url = null
    fetchBlob(file.id)
      .then(blob => {
        url = URL.createObjectURL(blob)
        setBlobUrl(url)
        setLoading(false)
      })
      .catch(e => { setError(e.message); setLoading(false) })
    return () => { if (url) URL.revokeObjectURL(url) }
  }, [file.id])

  const mime = file.mime_type || ''

  const renderContent = () => {
    if (loading) return (
      <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-3)' }}>
        <IconLoader size={32} style={{ animation: 'spin 1s linear infinite', display: 'block', margin: '0 auto 12px' }} />
        Cargando...
      </div>
    )
    if (error) return (
      <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--danger)' }}>⚠️ {error}</div>
    )
    if (file.category === 'note' && file.note_content) return (
      <div style={{ background: 'var(--card)', borderRadius: 8, padding: '1.25rem', fontSize: 14, color: 'var(--text)', lineHeight: 1.8, maxHeight: '65vh', overflowY: 'auto', whiteSpace: 'pre-wrap' }}>
        {file.note_content}
      </div>
    )
    if (mime.startsWith('image/')) return (
      <img src={blobUrl} alt={file.original_name} style={{ maxWidth: '100%', maxHeight: '70vh', borderRadius: 8, display: 'block', margin: '0 auto' }} />
    )
    if (mime.startsWith('video/')) return (
      <video src={blobUrl} controls style={{ width: '100%', maxHeight: '65vh', borderRadius: 8 }} />
    )
    if (mime.startsWith('audio/')) return (
      <div style={{ padding: '2rem 0' }}>
        <audio src={blobUrl} controls style={{ width: '100%' }} />
      </div>
    )
    if (mime === 'application/pdf') return (
      <iframe src={blobUrl} title={file.original_name} style={{ width: '100%', height: '65vh', border: 'none', borderRadius: 8 }} />
    )
    if (mime === 'text/plain') return (
      <iframe src={blobUrl} title={file.original_name} style={{ width: '100%', height: '65vh', border: 'none', borderRadius: 8 }} />
    )
    return (
      <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-2)' }}>
        <span style={{ fontSize: 48, display: 'block', marginBottom: 12 }}>{ICONS[file.category]?.emoji}</span>
        <p>Vista previa no disponible para este tipo de archivo.</p>
        <button className="btn-primary" style={{ marginTop: 16 }} onClick={() => downloadFile(file)}>
          <IconDownload size={15} /> Descargar
        </button>
      </div>
    )
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ width: 720, maxWidth: '95vw' }} onClick={e => e.stopPropagation()}>
        <div className="modal-hdr">
          <h3 style={{ fontSize: '1rem', fontFamily: 'DM Sans', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 550 }}>
            {ICONS[file.category]?.emoji} {file.original_name}
          </h3>
          <button className="modal-close" onClick={onClose}><IconX size={20} /></button>
        </div>
        <div>{renderContent()}</div>
        {!loading && !error && file.category !== 'note' && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
            <button className="btn-ghost" onClick={() => downloadFile(file)}>
              <IconDownload size={14} /> Descargar
            </button>
          </div>
        )}
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}

export function FileCard({ file }) {
  const [showViewer, setShowViewer] = useState(false)
  const { deleteFile, toggleQuick } = useFilesStore()
  const meta = ICONS[file.category] || ICONS.document

  return (
    <>
      <div className={styles.card} onClick={() => setShowViewer(true)}>
        <div className={styles.thumb} style={{ background: `${meta.color}18` }}>
          <span style={{ fontSize: 32 }}>{meta.emoji}</span>
        </div>
        <div className={styles.actions} onClick={e => e.stopPropagation()}>
          <button className={styles.miniBtn} onClick={() => setShowViewer(true)} title="Ver"><IconEye size={13} /></button>
          <button className={styles.miniBtn} onClick={() => downloadFile(file)} title="Descargar"><IconDownload size={13} /></button>
          <button className={styles.miniBtn} onClick={() => toggleQuick(file.id)} title="Acceso rápido"><IconBolt size={13} /></button>
          <button className={`${styles.miniBtn} ${styles.danger}`} onClick={() => deleteFile(file.id)} title="Eliminar"><IconTrash size={13} /></button>
        </div>
        <div className={styles.info}>
          <div className={styles.name}>{file.original_name}</div>
          <div className={styles.meta}>{formatSize(file.size_bytes)} · {formatDate(file.created_at)}</div>
        </div>
      </div>
      {showViewer && <FileViewer file={file} onClose={() => setShowViewer(false)} />}
    </>
  )
}

export function FileRow({ file }) {
  const [showViewer, setShowViewer] = useState(false)
  const { deleteFile, toggleQuick } = useFilesStore()
  const meta = ICONS[file.category] || ICONS.document

  return (
    <>
      <div className={styles.row} onClick={() => setShowViewer(true)}>
        <span style={{ fontSize: 20, width: 28, textAlign: 'center' }}>{meta.emoji}</span>
        <span className={styles.rowName}>{file.original_name}</span>
        <span className={styles.rowSize}>{formatSize(file.size_bytes)}</span>
        <span className={styles.rowDate}>{formatDate(file.created_at)}</span>
        <div className={styles.rowActions} onClick={e => e.stopPropagation()}>
          <button className={styles.rowBtn} onClick={() => setShowViewer(true)} title="Ver"><IconEye size={15} /></button>
          <button className={styles.rowBtn} onClick={() => downloadFile(file)} title="Descargar"><IconDownload size={15} /></button>
          <button className={styles.rowBtn} onClick={() => toggleQuick(file.id)} title="Acceso rápido"><IconBolt size={15} /></button>
          <button className={`${styles.rowBtn} ${styles.danger}`} onClick={() => deleteFile(file.id)} title="Eliminar"><IconTrash size={15} /></button>
        </div>
      </div>
      {showViewer && <FileViewer file={file} onClose={() => setShowViewer(false)} />}
    </>
  )
}
