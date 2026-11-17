import { useState, useRef } from 'react'
import DOMPurify from 'dompurify'
import {
  IconBold, IconItalic, IconH1, IconH2, IconList,
  IconListNumbers, IconCode, IconQuote, IconEye, IconEdit,
  IconDownload, IconDeviceFloppy, IconX
} from '@tabler/icons-react'
import { useFilesStore } from '../../store'

export default function NoteEditor({ note, onClose }) {
  const { createNote, updateNote } = useFilesStore()
  const [title, setTitle] = useState(note?.original_name || '')
  const [content, setContent] = useState(note?.note_content || '')
  const [loading, setLoading] = useState(false)
  const [mode, setMode] = useState('edit') // 'edit' | 'preview'
  const textareaRef = useRef(null)

  const handleSave = async () => {
    if (!title.trim() || !content.trim()) return
    setLoading(true)
    try {
      if (note) await updateNote(note.id, title.trim(), content)
      else await createNote(title.trim(), content)
      onClose()
    } finally {
      setLoading(false)
    }
  }

  // Insertar formato Markdown en la posición del cursor o envolver texto seleccionado
  const applyFormat = (prefix, suffix = '', placeholder = '') => {
    const textarea = textareaRef.current
    if (!textarea) return

    const start = textarea.selectionStart
    const end = textarea.selectionEnd
    const selectedText = content.substring(start, end)
    const textToInsert = selectedText || placeholder

    const newContent = content.substring(0, start) + prefix + textToInsert + suffix + content.substring(end)
    setContent(newContent)

    setTimeout(() => {
      textarea.focus()
      if (selectedText) {
        textarea.setSelectionRange(start + prefix.length, end + prefix.length)
      } else {
        textarea.setSelectionRange(start + prefix.length, start + prefix.length + placeholder.length)
      }
    }, 0)
  }

  // Conversión segura de Markdown a HTML enriquecido
  const renderMarkdown = (md) => {
    if (!md) return '<p style="color:var(--text-3);font-style:italic;">Nota vacía...</p>'
    let html = md
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')

    // Bloques de código ```
    html = html.replace(/```([\s\S]*?)```/g, (match, p1) => {
      return `<pre style="background:var(--bg);padding:12px;border-radius:8px;border:0.5px solid var(--border);overflow-x:auto;font-family:monospace;font-size:13px;line-height:1.5;margin:12px 0;"><code>${p1.trim()}</code></pre>`
    })

    // Código en línea `code`
    html = html.replace(/`([^`]+)`/g, '<code style="background:var(--hover);padding:2px 6px;border-radius:4px;font-family:monospace;font-size:12px;color:var(--gold);">$1</code>')

    // Encabezados
    html = html.replace(/^### (.*$)/gim, '<h3 style="font-size:1.15rem;margin:14px 0 6px;color:var(--gold-light);font-family:DM Sans;">$1</h3>')
    html = html.replace(/^## (.*$)/gim, '<h2 style="font-size:1.35rem;margin:18px 0 8px;color:var(--text);border-bottom:0.5px solid var(--border);padding-bottom:4px;font-family:DM Sans;">$1</h2>')
    html = html.replace(/^# (.*$)/gim, '<h1 style="font-size:1.6rem;margin:20px 0 10px;color:var(--gold);font-family:Crimson Pro;font-weight:400;">$1</h1>')

    // Citas
    html = html.replace(/^> (.*$)/gim, '<blockquote style="border-left:3px solid var(--gold);margin:10px 0;padding:6px 12px;background:rgba(201,168,76,0.06);color:var(--text-2);font-style:italic;">$1</blockquote>')

    // Negrita y Cursiva
    html = html.replace(/\*\*\*(.*?)\*\*\*/g, '<strong><em>$1</em></strong>')
    html = html.replace(/\*\*(.*?)\*\*/g, '<strong style="color:var(--text);">$1</strong>')
    html = html.replace(/\*(.*?)\*/g, '<em style="color:var(--text-2);">$1</em>')

    // Listas viñetas
    html = html.replace(/^\s*[-*]\s+(.*$)/gim, '<li style="margin-left:20px;line-height:1.6;">$1</li>')

    // Listas numeradas
    html = html.replace(/^\s*(\d+)\.\s+(.*$)/gim, '<li style="margin-left:20px;line-height:1.6;list-style-type:decimal;">$2</li>')

    // Línea horizontal
    html = html.replace(/^---$/gim, '<hr style="border:none;border-top:0.5px solid var(--border);margin:16px 0;" />')

    // Saltos de línea
    html = html.replace(/\n\n/g, '<br/><br/>')
    html = html.replace(/\n/g, '<br/>')

    return DOMPurify.sanitize(html)
  }

  // Exportar nota como .txt o .md
  const handleExport = (ext) => {
    const filename = `${title.trim() || 'nota'}.${ext}`
    const textData = ext === 'txt' ? content.replace(/[*#`_>-]/g, '') : content
    const blob = new Blob([textData], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  return (
    <div style={{
      background: 'var(--card)', border: '1px solid var(--border)',
      borderRadius: 'var(--r-lg)', padding: '1.25rem', marginBottom: '1.5rem',
      boxShadow: '0 8px 24px rgba(0,0,0,0.25)'
    }}>
      {/* Título y Selector de Modo */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 }}>
        <input
          value={title}
          onChange={e => setTitle(e.target.value)}
          placeholder="Título de la nota..."
          style={{
            flex: 1, fontSize: 16, fontWeight: 500, padding: '8px 12px',
            background: 'var(--panel)', border: '0.5px solid var(--border)',
            borderRadius: 'var(--r)', color: 'var(--text)', outline: 'none'
          }}
        />

        {/* Alternador Modo Edición / Vista Previa */}
        <div style={{
          display: 'flex', background: 'var(--panel)',
          borderRadius: 'var(--r)', border: '0.5px solid var(--border)', padding: 2
        }}>
          <button
            type="button"
            onClick={() => setMode('edit')}
            style={{
              padding: '6px 12px', borderRadius: 6, border: 'none',
              background: mode === 'edit' ? 'var(--card)' : 'transparent',
              color: mode === 'edit' ? 'var(--gold)' : 'var(--text-3)',
              cursor: 'pointer', fontSize: 12, display: 'flex', alignItems: 'center', gap: 5
            }}
          >
            <IconEdit size={14} /> Editar
          </button>
          <button
            type="button"
            onClick={() => setMode('preview')}
            style={{
              padding: '6px 12px', borderRadius: 6, border: 'none',
              background: mode === 'preview' ? 'var(--card)' : 'transparent',
              color: mode === 'preview' ? 'var(--gold)' : 'var(--text-3)',
              cursor: 'pointer', fontSize: 12, display: 'flex', alignItems: 'center', gap: 5
            }}
          >
            <IconEye size={14} /> Vista Previa
          </button>
        </div>
      </div>

      {/* Barra de formato rápido (visible en modo edición) */}
      {mode === 'edit' && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 4, padding: '6px 8px',
          background: 'var(--panel)', border: '0.5px solid var(--border)',
          borderRadius: 'var(--r)', marginBottom: 10, flexWrap: 'wrap'
        }}>
          <button type="button" className="btn-icon" style={{ width: 28, height: 28 }} onClick={() => applyFormat('**', '**', 'texto en negrita')} title="Negrita (**texto**)">
            <IconBold size={14} />
          </button>
          <button type="button" className="btn-icon" style={{ width: 28, height: 28 }} onClick={() => applyFormat('*', '*', 'texto en cursiva')} title="Cursiva (*texto*)">
            <IconItalic size={14} />
          </button>
          <div style={{ width: 1, height: 16, background: 'var(--border)', margin: '0 4px' }} />
          <button type="button" className="btn-icon" style={{ width: 28, height: 28 }} onClick={() => applyFormat('# ', '', 'Encabezado principal')} title="Título H1 (# )">
            <IconH1 size={14} />
          </button>
          <button type="button" className="btn-icon" style={{ width: 28, height: 28 }} onClick={() => applyFormat('## ', '', 'Subtítulo')} title="Título H2 (## )">
            <IconH2 size={14} />
          </button>
          <div style={{ width: 1, height: 16, background: 'var(--border)', margin: '0 4px' }} />
          <button type="button" className="btn-icon" style={{ width: 28, height: 28 }} onClick={() => applyFormat('- ', '', 'Elemento de lista')} title="Lista con viñetas (- )">
            <IconList size={14} />
          </button>
          <button type="button" className="btn-icon" style={{ width: 28, height: 28 }} onClick={() => applyFormat('1. ', '', 'Elemento numerado')} title="Lista numerada (1. )">
            <IconListNumbers size={14} />
          </button>
          <div style={{ width: 1, height: 16, background: 'var(--border)', margin: '0 4px' }} />
          <button type="button" className="btn-icon" style={{ width: 28, height: 28 }} onClick={() => applyFormat('```\n', '\n```', 'código')} title="Bloque de código (```)">
            <IconCode size={14} />
          </button>
          <button type="button" className="btn-icon" style={{ width: 28, height: 28 }} onClick={() => applyFormat('> ', '', 'Cita')} title="Cita textual (> )">
            <IconQuote size={14} />
          </button>
        </div>
      )}

      {/* Área de edición / lectura formateada */}
      {mode === 'edit' ? (
        <textarea
          ref={textareaRef}
          value={content}
          onChange={e => setContent(e.target.value)}
          placeholder="Escribe tu nota aquí usando Markdown o la barra de formato..."
          style={{
            width: '100%', minHeight: 220, padding: 14,
            background: 'var(--panel)', border: '0.5px solid var(--border)',
            borderRadius: 'var(--r)', color: 'var(--text)', fontSize: 14,
            resize: 'vertical', outline: 'none', lineHeight: 1.7,
            fontFamily: 'DM Sans, monospace'
          }}
          onFocus={e => e.target.style.borderColor = 'var(--gold-dim)'}
          onBlur={e => e.target.style.borderColor = 'var(--border)'}
        />
      ) : (
        <div
          style={{
            minHeight: 220, maxHeight: 380, overflowY: 'auto', padding: 16,
            background: 'var(--panel)', border: '0.5px solid var(--border)',
            borderRadius: 'var(--r)', color: 'var(--text)', fontSize: 14,
            lineHeight: 1.7
          }}
          dangerouslySetInnerHTML={{ __html: renderMarkdown(content) }}
        />
      )}

      {/* Pie con Acciones y Exportación */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, flexWrap: 'wrap', gap: 10 }}>
        {/* Exportación rápida */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 11, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '.05em' }}>
            Exportar:
          </span>
          <button
            type="button"
            className="btn-ghost"
            style={{ fontSize: 11, padding: '4px 10px' }}
            onClick={() => handleExport('md')}
            disabled={!content.trim()}
            title="Descargar como archivo Markdown (.md)"
          >
            <IconDownload size={12} /> .md
          </button>
          <button
            type="button"
            className="btn-ghost"
            style={{ fontSize: 11, padding: '4px 10px' }}
            onClick={() => handleExport('txt')}
            disabled={!content.trim()}
            title="Descargar como texto plano (.txt)"
          >
            <IconDownload size={12} /> .txt
          </button>
        </div>

        {/* Guardar / Cancelar */}
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn-ghost" style={{ fontSize: 12, padding: '7px 16px' }} onClick={onClose}>
            Cancelar
          </button>
          <button
            type="button"
            className="btn-primary"
            style={{ fontSize: 12, padding: '7px 18px' }}
            onClick={handleSave}
            disabled={loading || !title.trim() || !content.trim()}
          >
            <IconDeviceFloppy size={14} />
            {loading ? 'Guardando...' : 'Guardar Nota'}
          </button>
        </div>
      </div>
    </div>
  )
}
