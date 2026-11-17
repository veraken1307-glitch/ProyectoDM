import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { publicShareAPI } from '../services/api'
import { formatSize } from '../components/files/FileCard'
import { IconLock, IconDownload, IconAlertTriangle, IconFile, IconKey, IconCheck } from '@tabler/icons-react'

const ICONS = {
  image:    { emoji: '🖼️', label: 'Imagen' },
  video:    { emoji: '🎬', label: 'Video' },
  audio:    { emoji: '🎵', label: 'Audio' },
  document: { emoji: '📄', label: 'Documento' },
  note:     { emoji: '📝', label: 'Nota' },
}

export default function SharePage() {
  const { token } = useParams()
  const [info, setInfo] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [password, setPassword] = useState('')
  const [downloading, setDownloading] = useState(false)
  const [downloadError, setDownloadError] = useState(null)
  const [downloadSuccess, setDownloadSuccess] = useState(false)

  useEffect(() => {
    fetchInfo()
  }, [token])

  const fetchInfo = async () => {
    setLoading(true)
    setError(null)
    try {
      const { data } = await publicShareAPI.getInfo(token)
      setInfo(data)
    } catch (e) {
      setError(e.response?.data?.detail || 'No se pudo obtener la información del archivo compartido.')
    } finally {
      setLoading(false)
    }
  }

  const handleDownload = async (e) => {
    e.preventDefault()
    setDownloading(true)
    setDownloadError(null)
    try {
      const res = await publicShareAPI.download(token, password || undefined)
      const blob = new Blob([res.data])
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = info.file_name
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      setDownloadSuccess(true)
    } catch (e) {
      if (e.response?.status === 401) {
        setDownloadError('Contraseña incorrecta.')
      } else if (e.response?.status === 410) {
        setDownloadError('El enlace ha caducado.')
      } else {
        setDownloadError(e.response?.data?.detail || 'Error al descargar el archivo.')
      }
    } finally {
      setDownloading(false)
    }
  }

  const timeRemaining = (expiresAt) => {
    if (!expiresAt) return ''
    const diff = new Date(expiresAt).getTime() - Date.now()
    if (diff <= 0) return 'Expirado'
    const hours = Math.floor(diff / (1000 * 60 * 60))
    const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
    if (hours > 24) {
      const days = Math.floor(hours / 24)
      return `${days} ${days === 1 ? 'día' : 'días'} restante(s)`
    }
    if (hours > 0) return `${hours}h ${mins}m restantes`
    return `${mins}m restantes`
  }

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'radial-gradient(ellipse at top, #1E1C14 0%, #0E0D0B 70%)',
      padding: '2rem 1rem', fontFamily: 'DM Sans, sans-serif', color: 'var(--text)'
    }}>
      <div style={{
        width: '100%', maxWidth: 480, background: 'var(--panel)',
        border: '1px solid var(--border)', borderRadius: 'var(--r-lg)',
        padding: '2.25rem', boxShadow: '0 20px 40px rgba(0,0,0,0.5)',
        textAlign: 'center'
      }}>
        {/* Brand header */}
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginBottom: '1.5rem', background: 'rgba(201,168,76,0.1)', padding: '6px 14px', borderRadius: 20, border: '0.5px solid var(--border)' }}>
          <IconLock size={15} color="var(--gold)" />
          <span style={{ fontSize: 13, color: 'var(--gold)', fontWeight: 600, letterSpacing: '.04em' }}>BAÚL PRIVADO</span>
        </div>

        {loading ? (
          <div style={{ padding: '3rem 0', color: 'var(--text-2)' }}>
            <p>Cargando archivo compartido...</p>
          </div>
        ) : error ? (
          <div style={{ padding: '2rem 0' }}>
            <IconAlertTriangle size={48} color="var(--danger)" style={{ display: 'block', margin: '0 auto 12px' }} />
            <h3 style={{ fontSize: 18, marginBottom: 8, color: 'var(--danger)' }}>Enlace no disponible</h3>
            <p style={{ fontSize: 14, color: 'var(--text-2)', lineHeight: 1.5 }}>{error}</p>
            <div style={{ marginTop: '2rem' }}>
              <Link to="/login" className="btn-ghost" style={{ fontSize: 13 }}>
                Ir a Baúl Privado
              </Link>
            </div>
          </div>
        ) : info?.is_expired ? (
          <div style={{ padding: '2rem 0' }}>
            <IconAlertTriangle size={48} color="var(--danger)" style={{ display: 'block', margin: '0 auto 12px' }} />
            <h3 style={{ fontSize: 18, marginBottom: 8, color: 'var(--danger)' }}>Enlace Caducado</h3>
            <p style={{ fontSize: 14, color: 'var(--text-2)', lineHeight: 1.5 }}>
              Este enlace temporal para <strong>{info.file_name}</strong> ha expirado y el archivo ya no es accesible.
            </p>
          </div>
        ) : (
          <div>
            <h2 className="serif" style={{ fontSize: 24, fontWeight: 300, marginBottom: 6 }}>
              Archivo Compartido
            </h2>
            <p style={{ fontSize: 13, color: 'var(--text-2)', marginBottom: '1.75rem' }}>
              Este archivo ha sido compartido de forma segura mediante enlace temporal protegido.
            </p>

            {/* File card */}
            <div style={{
              background: 'var(--card)', border: '0.5px solid var(--border)',
              borderRadius: 'var(--r)', padding: '1.25rem', textAlign: 'left',
              display: 'flex', alignItems: 'center', gap: 14, marginBottom: '1.5rem'
            }}>
              <span style={{ fontSize: 32 }}>
                {ICONS[info.category]?.emoji || '📄'}
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 15, fontWeight: 500, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {info.file_name}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 4, display: 'flex', gap: 8 }}>
                  <span>{formatSize(info.size_bytes)}</span>
                  <span>•</span>
                  <span style={{ color: 'var(--gold)' }}>⏱️ {timeRemaining(info.expires_at)}</span>
                </div>
              </div>
            </div>

            {/* Password input form if protected */}
            <form onSubmit={handleDownload}>
              {info.requires_password && (
                <div className="field" style={{ marginBottom: '1.25rem', textAlign: 'left' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <IconKey size={13} color="var(--gold)" />
                    Contraseña de protección
                  </label>
                  <input
                    type="password"
                    placeholder="Introduce la contraseña para desbloquear..."
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    required
                    style={{ fontSize: 14 }}
                  />
                </div>
              )}

              {downloadError && (
                <div style={{
                  marginBottom: '1rem', padding: '8px 12px', borderRadius: 8,
                  background: 'rgba(226,75,74,0.1)', border: '0.5px solid var(--danger)',
                  color: 'var(--danger)', fontSize: 13, textAlign: 'left'
                }}>
                  {downloadError}
                </div>
              )}

              {downloadSuccess && (
                <div style={{
                  marginBottom: '1rem', padding: '8px 12px', borderRadius: 8,
                  background: 'rgba(29,158,117,0.1)', border: '0.5px solid var(--success)',
                  color: 'var(--success)', fontSize: 13, display: 'flex', alignItems: 'center', gap: 6
                }}>
                  <IconCheck size={16} /> ¡Descarga iniciada con éxito!
                </div>
              )}

              <button
                type="submit"
                className="btn-primary"
                disabled={downloading || (info.requires_password && !password)}
                style={{ width: '100%', justifyContent: 'center', padding: '12px 20px', fontSize: 14 }}
              >
                <IconDownload size={16} />
                {downloading ? 'Descifrando y descargando...' : 'Descargar Archivo Seguro'}
              </button>
            </form>

            <div style={{ marginTop: '2rem', borderTop: '0.5px solid var(--border)', paddingTop: '1.25rem' }}>
              <span style={{ fontSize: 12, color: 'var(--text-3)' }}>
                Protegido con cifrado AES-256 de extremo a extremo
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
