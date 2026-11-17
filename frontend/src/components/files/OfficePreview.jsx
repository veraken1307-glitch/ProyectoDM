import { useEffect, useRef, useState } from 'react'
import { IconLoader } from '@tabler/icons-react'

/* Vista previa de archivos de Office dentro de la app.
   Las librerías pesadas se cargan solo cuando se abre un archivo de ese tipo. */

const MAX_ROWS = 500
const MAX_COLS = 60

import { officeKind } from './officeKinds'
export { officeKind }

const box = { background: 'var(--card)', borderRadius: 8, overflow: 'auto', maxHeight: '68vh' }

function Loading({ text = 'Preparando vista previa...' }) {
  return (
    <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-3)' }}>
      <IconLoader size={32} style={{ animation: 'spin 1s linear infinite', display: 'block', margin: '0 auto 12px' }} />
      {text}
    </div>
  )
}

/* ── Word (.docx) ─────────────────────────────────────────── */
const DOCX_CSS = `
  body{font-family:Calibri,Segoe UI,Arial,sans-serif;font-size:15px;line-height:1.6;color:#222;margin:0;padding:32px 40px;background:#fff}
  h1,h2,h3,h4{line-height:1.25} img{max-width:100%;height:auto}
  table{border-collapse:collapse;margin:12px 0} td,th{border:1px solid #bbb;padding:5px 9px;vertical-align:top}
  a{color:#1a5fb4} p{margin:0 0 10px}`

function DocxView({ blob }) {
  const [html, setHtml] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const [{ default: mammoth }, { default: DOMPurify }] = await Promise.all([import('mammoth'), import('dompurify')])
        const { value } = await mammoth.convertToHtml({ arrayBuffer: await blob.arrayBuffer() }, { styleMap: ["p[style-name='Title'] => h1:fresh", "p[style-name='Subtitle'] => h2:fresh", "p[style-name='Título'] => h1:fresh", "p[style-name='Subtítulo'] => h2:fresh"] })
        const clean = DOMPurify.sanitize(value)
        if (alive) setHtml(`<!doctype html><meta charset="utf-8"><base target="_blank"><style>${DOCX_CSS}</style><body>${clean || '<p><i>(Documento vacío)</i></p>'}</body>`)
      } catch (e) { if (alive) setError('No se pudo leer el documento Word.') }
    })()
    return () => { alive = false }
  }, [blob])

  if (error) return <Msg text={error} />
  if (html === null) return <Loading />
  // sandbox="" => sin scripts ni acceso a la app; solo muestra el contenido
  return <iframe title="Documento" sandbox="" srcDoc={html} style={{ width: '100%', height: '68vh', border: 'none', borderRadius: 8, background: '#fff' }} />
}

/* ── Tablas (Excel y CSV) ─────────────────────────────────── */
const colName = (i) => {
  let s = '', n = i
  do { s = String.fromCharCode(65 + (n % 26)) + s; n = Math.floor(n / 26) - 1 } while (n >= 0)
  return s
}

const cellText = (v) => {
  if (v === null || v === undefined) return ''
  if (v instanceof Date) return v.toLocaleDateString('es')
  if (typeof v === 'boolean') return v ? 'VERDADERO' : 'FALSO'
  return String(v)
}

function SheetTable({ rows }) {
  const shownRows = rows.slice(0, MAX_ROWS)
  const width = Math.min(MAX_COLS, shownRows.reduce((m, r) => Math.max(m, r.length), 0))
  const th = { background: 'var(--bg-3, #2a2722)', color: 'var(--text-3)', fontWeight: 500, padding: '4px 8px', border: '1px solid var(--border, #3a362f)', position: 'sticky', top: 0, fontSize: 11 }
  const td = { padding: '4px 8px', border: '1px solid var(--border, #3a362f)', whiteSpace: 'nowrap', maxWidth: 280, overflow: 'hidden', textOverflow: 'ellipsis', fontSize: 13, color: 'var(--text)' }
  return (
    <div style={box}>
      <table style={{ borderCollapse: 'collapse', width: 'max-content', minWidth: '100%' }}>
        <thead>
          <tr>
            <th style={{ ...th, left: 0, zIndex: 2 }} />
            {Array.from({ length: width }, (_, c) => <th key={c} style={th}>{colName(c)}</th>)}
          </tr>
        </thead>
        <tbody>
          {shownRows.map((r, i) => (
            <tr key={i}>
              <th style={{ ...th, position: 'sticky', left: 0 }}>{i + 1}</th>
              {Array.from({ length: width }, (_, c) => <td key={c} style={td} title={cellText(r[c])}>{cellText(r[c])}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {(rows.length > MAX_ROWS) && (
        <p style={{ padding: 10, fontSize: 12, color: 'var(--text-3)' }}>
          Mostrando las primeras {MAX_ROWS} de {rows.length} filas. Descarga el archivo para verlo completo.
        </p>
      )}
    </div>
  )
}

function SheetsView({ sheets }) {
  const [active, setActive] = useState(0)
  const current = sheets[active] || sheets[0]
  return (
    <div>
      {sheets.length > 1 && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
          {sheets.map((s, i) => (
            <button key={i} onClick={() => setActive(i)} className={i === active ? 'btn-primary' : 'btn-ghost'} style={{ padding: '4px 12px', fontSize: 12 }}>
              {s.sheet}
            </button>
          ))}
        </div>
      )}
      {current.data.length === 0 ? <Msg text="Esta hoja está vacía." /> : <SheetTable rows={current.data} />}
    </div>
  )
}

function XlsxView({ blob }) {
  const [sheets, setSheets] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const { default: readExcelFile } = await import('read-excel-file/universal')
        const result = await readExcelFile(blob)
        if (alive) setSheets(result)
      } catch (e) { if (alive) setError('No se pudo leer la hoja de cálculo.') }
    })()
    return () => { alive = false }
  }, [blob])
  if (error) return <Msg text={error} />
  if (!sheets) return <Loading />
  return <SheetsView sheets={sheets} />
}

function parseCsv(text) {
  const first = text.split(/\r?\n/, 1)[0] || ''
  const delim = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ','
  const rows = []
  let row = [], cell = '', quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++ }
      else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === delim) { row.push(cell); cell = '' }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = '' }
    else if (ch !== '\r') cell += ch
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row) }
  return rows
}

function CsvView({ blob }) {
  const [rows, setRows] = useState(null)
  useEffect(() => {
    let alive = true
    blob.text().then(t => { if (alive) setRows(parseCsv(t.replace(/^\uFEFF/, ''))) })
    return () => { alive = false }
  }, [blob])
  if (!rows) return <Loading />
  return <SheetsView sheets={[{ sheet: 'CSV', data: rows }]} />
}

/* ── PowerPoint (.pptx) ───────────────────────────────────── */
function PptxView({ blob }) {
  const wrapRef = useRef(null)
  const hostRef = useRef(null)
  const [state, setState] = useState('loading')

  useEffect(() => {
    let alive = true
    let previewer = null
    ;(async () => {
      try {
        const { init } = await import('pptx-preview')
        const host = hostRef.current
        if (!host || !alive) return
        // El ancho se calcula con el contenedor exterior (siempre visible)
        const width = Math.max(320, Math.min((wrapRef.current?.clientWidth || 900) - 32, 880))
        const buffer = await blob.arrayBuffer()
        // La proporción real de las diapositivas (4:3, 16:9...) viene en ppt/presentation.xml
        let ratio = 9 / 16
        try {
          const { default: JSZip } = await import('jszip')
          const zip = await JSZip.loadAsync(buffer)
          const xml = await zip.file('ppt/presentation.xml').async('string')
          const m = xml.match(/<p:sldSz[^>]*cx="(\d+)"[^>]*cy="(\d+)"/)
          if (m) ratio = Number(m[2]) / Number(m[1])
        } catch { /* se usa 16:9 */ }
        previewer = init(host, { width, height: Math.round(width * ratio), mode: 'list' })
        await previewer.preview(buffer)
        if (alive) setState('ready')
      } catch (e) { if (alive) setState('error') }
    })()
    return () => {
      alive = false
      try { previewer?.destroy?.() } catch { /* nada */ }
      if (hostRef.current) hostRef.current.innerHTML = ''
    }
  }, [blob])

  return (
    <div ref={wrapRef}>
      {state === 'loading' && <Loading />}
      {state === 'error' && <Msg text="No se pudo mostrar la presentación. Descárgala para abrirla en PowerPoint." />}
      <div ref={hostRef} style={{ ...box, padding: 12, textAlign: 'center', display: state === 'error' ? 'none' : 'block', visibility: state === 'ready' ? 'visible' : 'hidden', height: state === 'ready' ? 'auto' : 0 }} />
    </div>
  )
}

function Msg({ text }) {
  return <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-2)' }}>{text}</div>
}

export default function OfficePreview({ kind, blob }) {
  if (!blob) return <Loading />
  if (kind === 'docx') return <DocxView blob={blob} />
  if (kind === 'xlsx') return <XlsxView blob={blob} />
  if (kind === 'csv') return <CsvView blob={blob} />
  if (kind === 'pptx') return <PptxView blob={blob} />
  return null
}
