import { useState, useRef, useEffect } from 'react'
import { IconX, IconEdit, IconCheck } from '@tabler/icons-react'
import { useFilesStore } from '../../store'

export default function RenameModal({ file, onClose }) {
  const [name, setName] = useState(file.original_name || '')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const inputRef = useRef()
  const { renameFile } = useFilesStore()

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus()
      // Seleccionar el nombre sin la extensión para facilitar edición
      const dotIdx = name.lastIndexOf('.')
      if (dotIdx > 0) {
        inputRef.current.setSelectionRange(0, dotIdx)
      } else {
        inputRef.current.select()
      }
    }
  }, [])

  const handleSave = async (e) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      setError('El nombre no puede estar vacío.')
      return
    }
    if (trimmed === file.original_name) {
      onClose()
      return
    }
    setLoading(true)
    setError('')
    try {
      await renameFile(file.id, trimmed)
      onClose()
    } catch (e) {
      setError(e.response?.data?.detail || 'Error al renombrar el archivo.')
      setLoading(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ width: 440 }} onClick={e => e.stopPropagation()}>
        <div className="modal-hdr">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <IconEdit size={20} color="var(--gold)" />
            <h3 style={{ margin: 0 }}>Renombrar Archivo</h3>
          </div>
          <button className="modal-close" onClick={onClose}><IconX size={20} /></button>
        </div>

        <form onSubmit={handleSave}>
          <div className="field" style={{ marginBottom: '1.25rem' }}>
            <label>Nuevo nombre de archivo</label>
            <input
              ref={inputRef}
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Introduce el nuevo nombre..."
              required
            />
          </div>

          {error && <p style={{ fontSize: 12, color: 'var(--danger)', marginBottom: '1rem' }}>{error}</p>}

          <div className="modal-actions">
            <button type="button" className="btn-ghost" onClick={onClose} disabled={loading}>
              Cancelar
            </button>
            <button type="submit" className="btn-primary" disabled={loading || !name.trim()}>
              <IconCheck size={15} />
              {loading ? 'Guardando...' : 'Guardar Nombre'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
