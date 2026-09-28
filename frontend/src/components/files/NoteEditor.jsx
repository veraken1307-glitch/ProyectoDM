import { useState } from 'react'
import { useFilesStore } from '../../store'

export default function NoteEditor({ note, onClose }) {
  const { createNote, updateNote } = useFilesStore()
  const [title, setTitle] = useState(note?.original_name || '')
  const [content, setContent] = useState(note?.note_content || '')
  const [loading, setLoading] = useState(false)

  const handleSave = async () => {
    if (!title || !content) return
    setLoading(true)
    try {
      if (note) await updateNote(note.id, title, content)
      else await createNote(title, content)
      onClose()
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      background: 'var(--card)', border: '.5px solid var(--border)',
      borderRadius: 'var(--r-lg)', padding: '1.25rem', marginBottom: '1.25rem',
    }}>
      <div className="field" style={{ marginBottom: 10 }}>
        <input
          value={title} onChange={e => setTitle(e.target.value)}
          placeholder="Título de la nota..."
          style={{ fontSize: 15, fontWeight: 500 }}
        />
      </div>
      <textarea
        value={content} onChange={e => setContent(e.target.value)}
        placeholder="Escribe tu nota aquí..."
        style={{
          width: '100%', minHeight: 180, padding: 12,
          background: 'var(--card)', border: '.5px solid var(--border)',
          borderRadius: 'var(--r)', color: 'var(--text)', fontSize: 14,
          resize: 'vertical', outline: 'none', lineHeight: 1.7,
        }}
        onFocus={e => e.target.style.borderColor = 'var(--gold-dim)'}
        onBlur={e => e.target.style.borderColor = 'var(--border)'}
      />
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
        <button className="btn-primary" style={{ fontSize: 12, padding: '7px 16px' }} onClick={handleSave} disabled={loading}>
          {loading ? 'Guardando...' : 'Guardar'}
        </button>
        <button className="btn-ghost" style={{ fontSize: 12, padding: '7px 16px' }} onClick={onClose}>
          Cancelar
        </button>
      </div>
    </div>
  )
}
