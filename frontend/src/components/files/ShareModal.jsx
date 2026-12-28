import { useState, useEffect } from 'react'
import { IconX, IconLink, IconCopy, IconCheck, IconTrash, IconLock, IconClock, IconKey } from '@tabler/icons-react'
import { filesAPI } from '../../services/api'
import { formatDate } from './FileCard'

const EXPIRY_OPTIONS = [
  { label: '1 hora',   hours: 1 },
  { label: '12 horas', hours: 12 },
  { label: '24 horas', hours: 24 },
  { label: '3 días',   hours: 72 },
  { label: '7 días',   hours: 168 },
]

export default function ShareModal({ file, onClose }) {
  const [hours, setHours] = useState(24)
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [createdShare, setCreatedShare] = useState(null)
  const [copied, setCopied] = useState(false)
  const [existingShares, setExistingShares] = useState([])
  const [loadingShares, setLoadingShares] = useState(true)

  useEffect(() => {
    fetchShares()
  }, [file.id])

  const fetchShares = async () => {
    setLoadingShares(true)
    try {
      const { data } = await filesAPI.getShares(file.id)
      setExistingShares(data || [])
    } catch {
      setExistingShares([])
    } finally {
      setLoadingShares(false)
    }
  }

  const handleCreate = async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await filesAPI.createShare(file.id, {
        expires_in_hours: hours,
        password: password.trim() || undefined,
      })
      const fullUrl = `${import.meta.env.VITE_WEB_URL || window.location.origin}/share/${data.token}`
      setCreatedShare({ ...data, fullUrl })
      await fetchShares()
    } catch (e) {
      setError(e.response?.data?.detail || 'Error al generar el enlace temporal.')
    } finally {
      setLoading(false)
    }
  }

  const handleRevoke = async (shareId) => {
    try {
      await filesAPI.revokeShare(shareId)
      setExistingShares(prev => prev.filter(s => s.id !== shareId))
      if (createdShare?.id === shareId) {
        setCreatedShare(null)
      }
    } catch {}
  }

  const copyToClipboard = (url) => {
    navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ width: 480 }} onClick={e => e.stopPropagation()}>
        <div className="modal-hdr">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <IconLink size={20} color="var(--gold)" />
            <h3 style={{ margin: 0 }}>Compartir Archivo</h3>
          </div>
          <button className="modal-close" onClick={onClose}><IconX size={20} /></button>
        </div>

        <p style={{ fontSize: 13, color: 'var(--text-2)', marginBottom: '1.25rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          Genera un enlace público temporal con caducidad para: <strong>{file.original_name}</strong>
        </p>

        {/* Formulario de creación */}
        <div style={{
          background: 'var(--card)', border: '0.5px solid var(--border)',
          borderRadius: 'var(--r)', padding: '1.25rem', marginBottom: '1.25rem'
        }}>
          <div className="field" style={{ marginBottom: 12 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <IconClock size={13} color="var(--gold)" /> Tiempo de caducidad
            </label>
            <select value={hours} onChange={e => setHours(Number(e.target.value))}>
              {EXPIRY_OPTIONS.map(opt => (
                <option key={opt.hours} value={opt.hours}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field" style={{ marginBottom: 14 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <IconKey size={13} color="var(--gold)" /> Contraseña de acceso (opcional)
            </label>
            <input
              type="text"
              placeholder="Opcional: protege el enlace con clave"
              value={password}
              onChange={e => setPassword(e.target.value)}
            />
          </div>

          {error && <p style={{ fontSize: 12, color: 'var(--danger)', marginBottom: 10 }}>{error}</p>}

          <button
            className="btn-primary"
            style={{ width: '100%', justifyContent: 'center' }}
            onClick={handleCreate}
            disabled={loading}
          >
            {loading ? 'Generando enlace...' : 'Generar enlace temporal seguro'}
          </button>
        </div>

        {/* Enlace generado recientemente */}
        {createdShare && (
          <div style={{
            background: 'rgba(201,168,76,0.08)', border: '1px solid var(--gold)',
            borderRadius: 'var(--r)', padding: '1rem', marginBottom: '1.25rem'
          }}>
            <div style={{ fontSize: 12, color: 'var(--gold)', fontWeight: 600, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
              <IconCheck size={16} /> ¡Enlace temporal listo!
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                readOnly
                value={createdShare.fullUrl}
                style={{
                  flex: 1, padding: '7px 10px', fontSize: 12, background: 'var(--panel)',
                  border: '0.5px solid var(--border)', borderRadius: 'var(--r)', color: 'var(--text)'
                }}
              />
              <button
                className="btn-primary"
                style={{ padding: '7px 12px', fontSize: 12 }}
                onClick={() => copyToClipboard(createdShare.fullUrl)}
              >
                {copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
                {copied ? 'Copiado' : 'Copiar'}
              </button>
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 8 }}>
              {createdShare.has_password ? '🔒 Requiere la contraseña asignada' : '🔓 Acceso directo sin clave'}
            </div>
          </div>
        )}

        {/* Historial de enlaces existentes para este archivo */}
        {existingShares.length > 0 && (
          <div>
            <div style={{ fontSize: 11, color: 'var(--text-3)', letterSpacing: '.06em', textTransform: 'uppercase', marginBottom: 8 }}>
              Enlaces activos de este archivo ({existingShares.length})
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 150, overflowY: 'auto' }}>
              {existingShares.map(s => {
                const url = `${import.meta.env.VITE_WEB_URL || window.location.origin}/share/${s.token}`
                return (
                  <div key={s.id} style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '8px 10px', background: 'var(--card)', borderRadius: 6, fontSize: 12,
                    border: '0.5px solid var(--border)'
                  }}>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ color: s.is_expired ? 'var(--danger)' : 'var(--success)', fontSize: 10 }}>●</span>
                        <span style={{ color: 'var(--text)', fontSize: 12, fontWeight: 500 }}>
                          {s.is_expired ? 'Caducado' : 'Activo'}
                        </span>
                        {s.has_password && <span style={{ fontSize: 10, color: 'var(--gold)' }}>🔒</span>}
                      </div>
                      <div style={{ color: 'var(--text-3)', fontSize: 11, marginTop: 2 }}>
                        Descargas: {s.download_count} · Creado {formatDate(s.created_at)}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 4 }}>
                      {!s.is_expired && (
                        <button
                          className="btn-icon"
                          style={{ width: 28, height: 28 }}
                          onClick={() => copyToClipboard(url)}
                          title="Copiar enlace"
                        >
                          <IconCopy size={13} />
                        </button>
                      )}
                      <button
                        className="btn-icon"
                        style={{ width: 28, height: 28, color: 'var(--danger)' }}
                        onClick={() => handleRevoke(s.id)}
                        title="Revocar enlace"
                      >
                        <IconTrash size={13} />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        <div className="modal-actions">
          <button className="btn-ghost" onClick={onClose} style={{ width: '100%' }}>
            Cerrar
          </button>
        </div>
      </div>
    </div>
  )
}
