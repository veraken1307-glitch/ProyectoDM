import { useEffect, useState } from 'react'
import { useAuthStore } from '../store'
import { filesAPI } from '../services/api'
import { formatSize, formatDate } from '../components/files/FileCard'
import { IconTrash, IconRefresh, IconAlertTriangle } from '@tabler/icons-react'
import styles from './Dashboard.module.css'

export default function TrashPage() {
  const { user } = useAuthStore()
  const [files, setFiles]     = useState([])
  const [loading, setLoading] = useState(true)
  const [confirm, setConfirm] = useState(null) // id del archivo a eliminar definitivamente

  const trashDays = user?.trash_days || 7

  useEffect(() => { fetchTrash() }, [])

  const fetchTrash = async () => {
    setLoading(true)
    try {
      // Pedimos archivos eliminados al backend
      const { data } = await filesAPI.listTrash()
      setFiles(data.items || [])
    } catch {
      setFiles([])
    } finally {
      setLoading(false)
    }
  }

  const restore = async (id) => {
    try {
      await filesAPI.restoreFile(id)
      setFiles(prev => prev.filter(f => f.id !== id))
    } catch {}
  }

  const deletePermanent = async (id) => {
    try {
      await filesAPI.deletePermanent(id)
      setFiles(prev => prev.filter(f => f.id !== id))
      setConfirm(null)
    } catch {}
  }

  const daysLeft = (deletedAt) => {
    const deleted = new Date(deletedAt)
    const expires = new Date(deleted.getTime() + trashDays * 86400000)
    const diff = Math.ceil((expires - Date.now()) / 86400000)
    return Math.max(0, diff)
  }

  const ICONS = { image:'🖼️', video:'🎬', audio:'🎵', document:'📄', note:'📝' }

  return (
    <div>
      <h2 className={`${styles.pageTitle} serif`}>
        Papelera <span className="badge">{files.length} archivos</span>
      </h2>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: '1.25rem',
                    background: 'rgba(226,75,74,.08)', border: '.5px solid rgba(226,75,74,.2)',
                    borderRadius: 'var(--r)', padding: '10px 14px' }}>
        <IconAlertTriangle size={16} color="var(--danger)" />
        <span style={{ fontSize: 13, color: 'var(--text-2)' }}>
          Los archivos se eliminan definitivamente después de <strong>{trashDays} días</strong>.
          Puedes cambiar esto en Ajustes.
        </span>
      </div>

      {loading ? (
        <div className={styles.empty}><p>Cargando...</p></div>
      ) : files.length === 0 ? (
        <div className={styles.empty}>
          <span>🗑️</span>
          <p>La papelera está vacía.</p>
        </div>
      ) : (
        <div className={styles.list}>
          {files.map(f => {
            const days = daysLeft(f.deleted_at)
            return (
              <div key={f.id} style={{
                display: 'flex', alignItems: 'center', gap: 12,
                background: 'var(--card)', border: '.5px solid var(--border)',
                borderRadius: 'var(--r)', padding: '10px 14px',
              }}>
                <span style={{ fontSize: 20 }}>{ICONS[f.category] || '📄'}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.original_name}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 2 }}>
                    {formatSize(f.size_bytes)} · Eliminado {formatDate(f.deleted_at)}
                  </div>
                </div>
                <span style={{ fontSize: 11, color: days <= 1 ? 'var(--danger)' : 'var(--text-3)',
                               background: 'var(--hover)', padding: '2px 8px', borderRadius: 20, flexShrink: 0 }}>
                  {days === 0 ? 'Expira hoy' : `${days}d restantes`}
                </span>
                <button className="btn-ghost" style={{ padding: '5px 10px', fontSize: 12 }}
                  onClick={() => restore(f.id)} title="Restaurar">
                  <IconRefresh size={13} /> Restaurar
                </button>
                <button style={{ background: 'none', border: '.5px solid rgba(226,75,74,.3)',
                                 borderRadius: 'var(--r)', padding: '5px 10px', fontSize: 12,
                                 color: 'var(--danger)', cursor: 'pointer' }}
                  onClick={() => setConfirm(f.id)} title="Eliminar definitivamente">
                  <IconTrash size={13} />
                </button>
              </div>
            )
          })}
        </div>
      )}

      {/* Confirmar eliminación definitiva */}
      {confirm && (
        <div className="modal-overlay" onClick={() => setConfirm(null)}>
          <div className="modal" style={{ width: 380 }} onClick={e => e.stopPropagation()}>
            <div className="modal-hdr">
              <h3>Eliminar definitivamente</h3>
            </div>
            <p style={{ fontSize: 14, color: 'var(--text-2)', lineHeight: 1.6 }}>
              Este archivo se eliminará de forma permanente y no podrá recuperarse.
            </p>
            <div className="modal-actions">
              <button className="btn-ghost" onClick={() => setConfirm(null)}>Cancelar</button>
              <button style={{ flex: 1, padding: '9px', borderRadius: 'var(--r)',
                               background: 'var(--danger)', color: 'white', border: 'none',
                               cursor: 'pointer', fontSize: 13, fontFamily: 'DM Sans' }}
                onClick={() => deletePermanent(confirm)}>
                Eliminar para siempre
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
