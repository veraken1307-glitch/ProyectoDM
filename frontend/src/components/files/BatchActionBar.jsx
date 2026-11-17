import { useState } from 'react'
import JSZip from 'jszip'
import { IconDownload, IconTrash, IconBolt, IconBoltOff, IconX, IconCheck, IconLoader } from '@tabler/icons-react'
import { useFilesStore } from '../../store'

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

export default function BatchActionBar({ selectedFiles, onClearSelection }) {
  const [loading, setLoading] = useState(false)
  const [zipProgress, setZipProgress] = useState('')
  const { batchAction } = useFilesStore()

  if (!selectedFiles || selectedFiles.length === 0) return null

  const selectedIds = selectedFiles.map(f => f.id)

  const handleDownloadZip = async () => {
    setLoading(true)
    setZipProgress('Iniciando descarga...')
    try {
      const zip = new JSZip()
      const token = localStorage.getItem('access_token')

      for (let i = 0; i < selectedFiles.length; i++) {
        const file = selectedFiles[i]
        setZipProgress(`Descargando (${i + 1}/${selectedFiles.length}): ${file.original_name}`)

        if (file.category === 'note') {
          const content = file.note_content || ''
          const filename = file.original_name.endsWith('.txt') || file.original_name.endsWith('.md')
            ? file.original_name
            : `${file.original_name}.txt`
          zip.file(filename, content)
        } else {
          const res = await fetch(`${API_URL}/files/${file.id}/download`, {
            headers: { Authorization: `Bearer ${token}` }
          })
          if (!res.ok) throw new Error(`No se pudo obtener ${file.original_name}`)
          const blob = await res.blob()
          zip.file(file.original_name, blob)
        }
      }

      setZipProgress('Empaquetando archivo ZIP...')
      const zipBlob = await zip.generateAsync({ type: 'blob' })
      const url = URL.createObjectURL(zipBlob)
      const a = document.createElement('a')
      a.href = url
      a.download = `boveda_archivos_${new Date().toISOString().slice(0, 10)}.zip`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)

      onClearSelection()
    } catch (e) {
      alert('Error al generar el archivo .zip: ' + (e.message || 'Error desconocido'))
    } finally {
      setLoading(false)
      setZipProgress('')
    }
  }

  const handleDelete = async () => {
    if (!window.confirm(`¿Mover ${selectedFiles.length} archivo(s) a la papelera?`)) return
    setLoading(true)
    try {
      await batchAction(selectedIds, 'delete')
      onClearSelection()
    } catch (e) {
      alert('Error al mover a papelera: ' + (e.message || 'Error'))
    } finally {
      setLoading(false)
    }
  }

  const handleQuickAdd = async () => {
    setLoading(true)
    try {
      await batchAction(selectedIds, 'quick_add')
      onClearSelection()
    } catch (e) {
      alert('Error al agregar a acceso rápido')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)',
      zIndex: 900, display: 'flex', alignItems: 'center', gap: 12,
      background: 'rgba(22, 21, 15, 0.94)', backdropFilter: 'blur(12px)',
      border: '1px solid var(--gold)', borderRadius: 40,
      padding: '8px 16px', boxShadow: '0 12px 30px rgba(0,0,0,0.6)',
      animation: 'slideUp 0.2s ease', maxWidth: '92vw', flexWrap: 'wrap'
    }}>
      {/* Badge contador */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingRight: 6, borderRight: '1px solid var(--border)' }}>
        <span style={{
          background: 'var(--gold)', color: '#0E0D0B', borderRadius: '50%',
          width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 12, fontWeight: 700
        }}>
          {selectedFiles.length}
        </span>
        <span style={{ fontSize: 13, color: 'var(--text)', fontWeight: 500, whiteSpace: 'nowrap' }}>
          {selectedFiles.length === 1 ? 'seleccionado' : 'seleccionados'}
        </span>
      </div>

      {zipProgress ? (
        <span style={{ fontSize: 12, color: 'var(--gold)', display: 'flex', alignItems: 'center', gap: 6, padding: '0 8px' }}>
          <IconLoader size={15} style={{ animation: 'spin 1s linear infinite' }} />
          {zipProgress}
        </span>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            className="btn-ghost"
            style={{ fontSize: 12, padding: '6px 12px', background: 'var(--card)', color: 'var(--text)' }}
            onClick={handleDownloadZip}
            disabled={loading}
            title="Descargar todos los seleccionados en un archivo .zip comprimido"
          >
            <IconDownload size={14} color="var(--gold)" /> Descargar .zip
          </button>

          <button
            className="btn-ghost"
            style={{ fontSize: 12, padding: '6px 12px', background: 'var(--card)', color: 'var(--text)' }}
            onClick={handleQuickAdd}
            disabled={loading}
            title="Agregar todos a Acceso Rápido"
          >
            <IconBolt size={14} color="var(--gold)" /> Acceso Rápido
          </button>

          <button
            className="btn-ghost"
            style={{ fontSize: 12, padding: '6px 12px', background: 'rgba(226,75,74,0.1)', color: 'var(--danger)', borderColor: 'rgba(226,75,74,0.3)' }}
            onClick={handleDelete}
            disabled={loading}
            title="Mover seleccionados a la papelera"
          >
            <IconTrash size={14} /> Mover a papelera
          </button>
        </div>
      )}

      {/* Botón cancelar */}
      <button
        onClick={onClearSelection}
        disabled={loading}
        style={{
          background: 'none', border: 'none', color: 'var(--text-3)',
          cursor: 'pointer', padding: 4, display: 'flex', alignItems: 'center',
          transition: 'color .15s'
        }}
        title="Cancelar selección"
      >
        <IconX size={18} />
      </button>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}
