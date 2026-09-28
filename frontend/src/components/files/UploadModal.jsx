import { useState, useRef } from 'react'
import { IconX, IconCloudUpload, IconUpload, IconTrash } from '@tabler/icons-react'
import { useFilesStore } from '../../store'
import { formatSize } from './FileCard'

export default function UploadModal({ onClose }) {
  const [files, setFiles] = useState([])
  const [category, setCategory] = useState('')
  const [loading, setLoading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const inputRef = useRef()
  const { uploadFile, fetchStorage } = useFilesStore()

  const addFiles = (newFiles) => {
    setFiles(prev => {
      const existing = new Set(prev.map(f => f.name + f.size))
      const unique = Array.from(newFiles).filter(f => !existing.has(f.name + f.size))
      return [...prev, ...unique]
    })
  }

  const handleDrop = (e) => {
    e.preventDefault()
    addFiles(e.dataTransfer.files)
  }

  const removeFile = (idx) => setFiles(prev => prev.filter((_, i) => i !== idx))

  const handleConfirm = async () => {
    if (!files.length) return
    setLoading(true); setError(''); setProgress(0)
    let done = 0
    const errors = []
    for (const file of files) {
      try {
        await uploadFile(file, category || undefined)
        done++
        setProgress(Math.round((done / files.length) * 100))
      } catch (e) {
        errors.push(`${file.name}: ${e.response?.data?.detail || 'error'}`)
      }
    }
    await fetchStorage()
    setLoading(false)
    if (errors.length && done === 0) {
      setError(errors.join('\n'))
    } else {
      onClose()
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ width: 460 }} onClick={e => e.stopPropagation()}>
        <div className="modal-hdr">
          <h3>Subir archivos</h3>
          <button className="modal-close" onClick={onClose}><IconX size={20} /></button>
        </div>

        <div
          style={{
            border: `1px dashed ${files.length ? 'var(--gold-dim)' : 'var(--border-h)'}`,
            borderRadius: 'var(--r-lg)', padding: '1.5rem', textAlign: 'center',
            cursor: 'pointer', transition: 'all .2s',
            background: files.length ? 'rgba(201,168,76,.04)' : undefined,
          }}
          onDrop={handleDrop}
          onDragOver={e => e.preventDefault()}
          onClick={() => inputRef.current.click()}
        >
          <IconCloudUpload size={32} color="var(--gold-dim)" style={{ display: 'block', margin: '0 auto 10px' }} />
          <p style={{ fontSize: 13, color: 'var(--text-2)' }}>Arrastra archivos aquí o haz clic</p>
          <span style={{ fontSize: 11, color: 'var(--text-3)' }}>Puedes seleccionar múltiples archivos</span>
          <input ref={inputRef} type="file" multiple style={{ display: 'none' }}
            onChange={e => addFiles(e.target.files)} />
        </div>

        {/* Lista de archivos seleccionados */}
        {files.length > 0 && (
          <div style={{ marginTop: '1rem', maxHeight: 160, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
            {files.map((f, i) => (
              <div key={i} style={{
                display: 'flex', alignItems: 'center', gap: 10,
                background: 'var(--card)', borderRadius: 'var(--r)',
                padding: '7px 10px', fontSize: 12,
              }}>
                <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--text)' }}>{f.name}</span>
                <span style={{ color: 'var(--text-3)', flexShrink: 0 }}>{formatSize(f.size)}</span>
                <button onClick={() => removeFile(i)} style={{ background: 'none', border: 'none', color: 'var(--text-3)', cursor: 'pointer', padding: 2 }}>
                  <IconTrash size={13} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="field" style={{ marginTop: '1rem' }}>
          <label>Categoría (opcional)</label>
          <select value={category} onChange={e => setCategory(e.target.value)}>
            <option value="">Detectar automáticamente</option>
            <option value="image">Imágenes</option>
            <option value="video">Videos</option>
            <option value="audio">Audios</option>
            <option value="document">Documentos</option>
            <option value="note">Notas</option>
          </select>
        </div>

        {loading && (
          <div style={{ marginTop: 10 }}>
            <div style={{ height: 4, background: 'var(--card)', borderRadius: 2, overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${progress}%`, background: 'var(--gold)', transition: 'width .3s' }} />
            </div>
            <p style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 4 }}>Subiendo... {progress}%</p>
          </div>
        )}

        {error && <p style={{ fontSize: 12, color: 'var(--danger)', marginTop: 8, whiteSpace: 'pre-wrap' }}>{error}</p>}

        <div className="modal-actions">
          <button className="btn-ghost" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" onClick={handleConfirm} disabled={!files.length || loading}>
            <IconUpload size={15} />
            {loading ? `Subiendo ${progress}%` : `Subir ${files.length > 1 ? `${files.length} archivos` : 'archivo'}`}
          </button>
        </div>
      </div>
    </div>
  )
}
