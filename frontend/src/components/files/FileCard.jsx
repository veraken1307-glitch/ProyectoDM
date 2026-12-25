import { useState, useEffect, lazy, Suspense } from 'react'
import DOMPurify from 'dompurify'
import {
  IconEye, IconDownload, IconTrash, IconBolt, IconX,
  IconLoader, IconEdit, IconLink, IconCheck
} from '@tabler/icons-react'
import { useFilesStore } from '../../store'
import { officeKind, legacyOffice } from './officeKinds'
import RenameModal from './RenameModal'
import ShareModal from './ShareModal'
import AudioPlayer from '../ui/AudioPlayer'
import styles from './FileCard.module.css'

const OfficePreview = lazy(() => import('./OfficePreview'))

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

async function fetchBlob(fileId, endpoint = 'view') {
  const token = localStorage.getItem('access_token')
  const res = await fetch(`${API_URL}/files/${fileId}/${endpoint}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res.ok) throw new Error('No se pudo cargar el archivo')
  return res.blob()
}

export async function downloadFile(file) {
  const token = localStorage.getItem('access_token')
  if (file.category === 'note') {
    const textData = file.note_content || ''
    const blob = new Blob([textData], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = file.original_name.endsWith('.txt') ? file.original_name : `${file.original_name}.txt`
    a.click()
    URL.revokeObjectURL(url)
    return
  }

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
  const [blob, setBlob] = useState(null)
  const [isPdfPreview, setIsPdfPreview] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (file.category === 'note' && file.note_content) {
      setLoading(false)
      return
    }
    let url = null
    let cancelled = false
    const isDocx = (file.original_name || '').toLowerCase().endsWith('.docx')

    const load = async () => {
      if (isDocx) {
        try {
          const pdfBlob = await fetchBlob(file.id, 'preview-pdf')
          if (cancelled) return
          setBlob(pdfBlob)
          setIsPdfPreview(true)
          url = URL.createObjectURL(pdfBlob)
          setBlobUrl(url)
          setLoading(false)
          return
        } catch {}
      }
      const b = await fetchBlob(file.id, 'view')
      if (cancelled) return
      setBlob(b)
      setIsPdfPreview(false)
      url = URL.createObjectURL(b)
      setBlobUrl(url)
      setLoading(false)
    }

    load().catch(e => {
      if (!cancelled) {
        setError(e.message)
        setLoading(false)
      }
    })
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [file.id, file.original_name])

  const exportNote = (ext) => {
    const filename = `${file.original_name || 'nota'}.${ext}`
    const textData = ext === 'txt' ? (file.note_content || '').replace(/[*#`_>-]/g, '') : (file.note_content || '')
    const b = new Blob([textData], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(b)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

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
      <div>
        <div
          style={{
            background: 'var(--card)', borderRadius: 8, padding: '1.25rem',
            fontSize: 14, color: 'var(--text)', lineHeight: 1.8, maxHeight: '60vh',
            overflowY: 'auto'
          }}
          dangerouslySetInnerHTML={{
            __html: DOMPurify.sanitize(
              file.note_content
                .replace(/^### (.*$)/gim, '<h3 style="color:var(--gold-light);margin:10px 0 4px;">$1</h3>')
                .replace(/^## (.*$)/gim, '<h2 style="color:var(--text);margin:14px 0 6px;">$1</h2>')
                .replace(/^# (.*$)/gim, '<h1 style="color:var(--gold);margin:16px 0 8px;">$1</h1>')
                .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                .replace(/\*(.*?)\*/g, '<em>$1</em>')
                .replace(/```([\s\S]*?)```/g, '<pre style="background:var(--bg);padding:10px;border-radius:6px;overflow-x:auto;"><code>$1</code></pre>')
                .replace(/`([^`]+)`/g, '<code style="background:var(--hover);padding:2px 4px;border-radius:4px;color:var(--gold);">$1</code>')
                .replace(/\n/g, '<br/>')
            )
          }}
        />
        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <button className="btn-ghost" style={{ fontSize: 12 }} onClick={() => exportNote('md')}>
            <IconDownload size={13} /> Exportar .md
          </button>
          <button className="btn-ghost" style={{ fontSize: 12 }} onClick={() => exportNote('txt')}>
            <IconDownload size={13} /> Exportar .txt
          </button>
        </div>
      </div>
    )
    if (mime.startsWith('image/')) return (
      <img src={blobUrl} alt={file.original_name} style={{ maxWidth: '100%', maxHeight: '70vh', borderRadius: 8, display: 'block', margin: '0 auto' }} />
    )
    if (mime.startsWith('video/')) return (
      <video src={blobUrl} controls style={{ width: '100%', maxHeight: '65vh', borderRadius: 8 }} />
    )
    if (mime.startsWith('audio/')) return (
      <div style={{ padding: '2rem 1rem', display: 'flex', justifyContent: 'center' }}>
        <AudioPlayer src={blobUrl} fileName={file.original_name} />
      </div>
    )
    if (mime === 'application/pdf' || isPdfPreview) return (
      <iframe src={blobUrl} title={file.original_name} style={{ width: '100%', height: '65vh', border: 'none', borderRadius: 8 }} />
    )
    if (mime === 'text/plain') return (
      <iframe src={blobUrl} title={file.original_name} style={{ width: '100%', height: '65vh', border: 'none', borderRadius: 8 }} />
    )
    const kind = officeKind(file)
    if (kind) return (
      <Suspense fallback={<div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-3)' }}>Cargando visor...</div>}>
        <OfficePreview kind={kind} blob={blob} />
      </Suspense>
    )
    return (
      <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-2)' }}>
        <span style={{ fontSize: 48, display: 'block', marginBottom: 12 }}>{ICONS[file.category]?.emoji}</span>
        <p>{legacyOffice(file)
          ? 'Los formatos antiguos de Office (.doc, .xls, .ppt) no tienen vista previa. Descárgalo, o guárdalo como .docx, .xlsx o .pptx para verlo aquí.'
          : 'Vista previa no disponible para este tipo de archivo.'}</p>
        <button className="btn-primary" style={{ marginTop: 16 }} onClick={() => downloadFile(file)}>
          <IconDownload size={15} /> Descargar
        </button>
      </div>
    )
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ width: officeKind(file) ? 980 : 720, maxWidth: '95vw' }} onClick={e => e.stopPropagation()}>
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

export function FileCard({ file, selected = false, onToggleSelect }) {
  const [showViewer, setShowViewer] = useState(false)
  const [showRename, setShowRename] = useState(false)
  const [showShare, setShowShare] = useState(false)
  const { deleteFile, toggleQuick } = useFilesStore()
  const meta = ICONS[file.category] || ICONS.document

  return (
    <>
      <div className={`${styles.card} ${selected ? styles.cardSelected : ''}`} onClick={() => setShowViewer(true)}>
        {onToggleSelect && (
          <div className={styles.checkWrapper} onClick={e => { e.stopPropagation(); onToggleSelect(file) }}>
            <div className={`${styles.checkCircle} ${selected ? styles.checkCircleActive : ''}`}>
              {selected && <IconCheck size={13} color="#0E0D0B" stroke={3} />}
            </div>
          </div>
        )}
        <div className={styles.thumb} style={{ background: `${meta.color}18` }}>
          <span style={{ fontSize: 32 }}>{meta.emoji}</span>
        </div>
        <div className={styles.actions} onClick={e => e.stopPropagation()}>
          <button className={styles.miniBtn} onClick={() => setShowViewer(true)} title="Ver"><IconEye size={13} /></button>
          <button className={styles.miniBtn} onClick={() => setShowRename(true)} title="Renombrar en línea"><IconEdit size={13} /></button>
          <button className={styles.miniBtn} onClick={() => setShowShare(true)} title="Compartir enlace"><IconLink size={13} /></button>
          <button className={styles.miniBtn} onClick={() => downloadFile(file)} title="Descargar"><IconDownload size={13} /></button>
          <button className={styles.miniBtn} onClick={() => toggleQuick(file.id)} title="Acceso rápido"><IconBolt size={13} /></button>
          <button className={`${styles.miniBtn} ${styles.danger}`} onClick={() => deleteFile(file.id)} title="Eliminar"><IconTrash size={13} /></button>
        </div>
        <div className={styles.info}>
          <div className={styles.name} title={file.original_name}>{file.original_name}</div>
          <div className={styles.meta}>{formatSize(file.size_bytes)} · {formatDate(file.created_at)}</div>
        </div>
      </div>
      {showViewer && <FileViewer file={file} onClose={() => setShowViewer(false)} />}
      {showRename && <RenameModal file={file} onClose={() => setShowRename(false)} />}
      {showShare && <ShareModal file={file} onClose={() => setShowShare(false)} />}
    </>
  )
}

export function FileRow({ file, selected = false, onToggleSelect }) {
  const [showViewer, setShowViewer] = useState(false)
  const [showRename, setShowRename] = useState(false)
  const [showShare, setShowShare] = useState(false)
  const { deleteFile, toggleQuick } = useFilesStore()
  const meta = ICONS[file.category] || ICONS.document

  return (
    <>
      <div className={`${styles.row} ${selected ? styles.cardSelected : ''}`} onClick={() => setShowViewer(true)}>
        {onToggleSelect && (
          <div onClick={e => { e.stopPropagation(); onToggleSelect(file) }} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
            <div className={`${styles.checkCircle} ${selected ? styles.checkCircleActive : ''}`}>
              {selected && <IconCheck size={13} color="#0E0D0B" stroke={3} />}
            </div>
          </div>
        )}
        <span style={{ fontSize: 20, width: 28, textAlign: 'center' }}>{meta.emoji}</span>
        <span className={styles.rowName} title={file.original_name}>{file.original_name}</span>
        <span className={styles.rowSize}>{formatSize(file.size_bytes)}</span>
        <span className={styles.rowDate}>{formatDate(file.created_at)}</span>
        <div className={styles.rowActions} onClick={e => e.stopPropagation()}>
          <button className={styles.rowBtn} onClick={() => setShowViewer(true)} title="Ver"><IconEye size={15} /></button>
          <button className={styles.rowBtn} onClick={() => setShowRename(true)} title="Renombrar en línea"><IconEdit size={15} /></button>
          <button className={styles.rowBtn} onClick={() => setShowShare(true)} title="Compartir enlace"><IconLink size={15} /></button>
          <button className={styles.rowBtn} onClick={() => downloadFile(file)} title="Descargar"><IconDownload size={15} /></button>
          <button className={styles.rowBtn} onClick={() => toggleQuick(file.id)} title="Acceso rápido"><IconBolt size={15} /></button>
          <button className={`${styles.rowBtn} ${styles.danger}`} onClick={() => deleteFile(file.id)} title="Eliminar"><IconTrash size={15} /></button>
        </div>
      </div>
      {showViewer && <FileViewer file={file} onClose={() => setShowViewer(false)} />}
      {showRename && <RenameModal file={file} onClose={() => setShowRename(false)} />}
      {showShare && <ShareModal file={file} onClose={() => setShowShare(false)} />}
    </>
  )
}
