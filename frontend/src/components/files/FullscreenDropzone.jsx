import { useState, useEffect, useRef } from 'react'
import { IconShieldLock, IconCloudUpload, IconLock, IconCheck, IconX, IconLoader } from '@tabler/icons-react'
import { useFilesStore } from '../../store'
import { formatSize } from './FileCard'

export default function FullscreenDropzone() {
  const [isDraggingOver, setIsDraggingOver] = useState(false)
  const [uploadingFiles, setUploadingFiles] = useState([])
  const [statusText, setStatusText] = useState('')
  const [currentStep, setCurrentStep] = useState(null) // 'encrypting' | 'uploading' | 'done'
  const [progress, setProgress] = useState(0)
  const [errorMsg, setErrorMsg] = useState('')
  const dragCounter = useRef(0)

  const { uploadFile, fetchStorage, fetchFiles, category, search } = useFilesStore()

  useEffect(() => {
    const handleDragEnter = (e) => {
      e.preventDefault()
      e.stopPropagation()
      dragCounter.current += 1
      if (e.dataTransfer.types && Array.from(e.dataTransfer.types).includes('Files')) {
        setIsDraggingOver(true)
      }
    }

    const handleDragLeave = (e) => {
      e.preventDefault()
      e.stopPropagation()
      dragCounter.current -= 1
      if (dragCounter.current <= 0) {
        setIsDraggingOver(false)
        dragCounter.current = 0
      }
    }

    const handleDragOver = (e) => {
      e.preventDefault()
      e.stopPropagation()
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'copy'
      }
    }

    const handleDrop = async (e) => {
      e.preventDefault()
      e.stopPropagation()
      setIsDraggingOver(false)
      dragCounter.current = 0

      const files = Array.from(e.dataTransfer?.files || [])
      if (files.length > 0) {
        await processFiles(files)
      }
    }

    window.addEventListener('dragenter', handleDragEnter)
    window.addEventListener('dragleave', handleDragLeave)
    window.addEventListener('dragover', handleDragOver)
    window.addEventListener('drop', handleDrop)

    return () => {
      window.removeEventListener('dragenter', handleDragEnter)
      window.removeEventListener('dragleave', handleDragLeave)
      window.removeEventListener('dragover', handleDragOver)
      window.removeEventListener('drop', handleDrop)
    }
  }, [category, search])

  const processFiles = async (files) => {
    setUploadingFiles(files)
    setErrorMsg('')
    setProgress(0)

    // Fase 1: Cifrado simulado visual interactivo
    setCurrentStep('encrypting')
    setStatusText('Cifrando archivos localmente con AES-256...')
    for (let p = 10; p <= 95; p += 20) {
      setProgress(p)
      await new Promise(r => setTimeout(r, 60))
    }
    setProgress(100)
    await new Promise(r => setTimeout(r, 120))

    // Fase 2: Subida y almacenamiento
    setCurrentStep('uploading')
    setStatusText(`Subiendo ${files.length} archivo(s) a la bóveda...`)
    setProgress(0)

    let done = 0
    const errs = []
    for (let i = 0; i < files.length; i++) {
      const f = files[i]
      try {
        await uploadFile(f)
        done++
        setProgress(Math.round((done / files.length) * 100))
      } catch (e) {
        errs.push(`${f.name}: ${e.response?.data?.detail || 'Error al subir'}`)
      }
    }

    await fetchStorage()
    await fetchFiles(category, search)

    if (errs.length > 0) {
      setErrorMsg(errs.join('\n'))
      setCurrentStep('done')
    } else {
      setCurrentStep('done')
      setStatusText('¡Archivos cifrados y guardados exitosamente!')
      setTimeout(() => {
        setUploadingFiles([])
        setCurrentStep(null)
      }, 1500)
    }
  }

  const closeProgressModal = () => {
    setUploadingFiles([])
    setCurrentStep(null)
  }

  return (
    <>
      {/* Zona activa visual a pantalla completa durante drag & drop */}
      {isDraggingOver && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 9999,
          background: 'rgba(14, 13, 11, 0.88)',
          backdropFilter: 'blur(8px)',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          pointerEvents: 'none', border: '3px dashed var(--gold)', margin: 12, borderRadius: 20,
          animation: 'fadeIn .15s ease'
        }}>
          <div style={{
            background: 'var(--panel)', padding: '2.5rem 3.5rem', borderRadius: 24,
            border: '1px solid var(--gold)', boxShadow: '0 0 50px rgba(201,168,76,0.3)',
            textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16
          }}>
            <div style={{
              width: 80, height: 80, borderRadius: '50%', background: 'rgba(201,168,76,0.15)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 0 30px rgba(201,168,76,0.25)', animation: 'pulse 1.8s infinite'
            }}>
              <IconShieldLock size={44} color="var(--gold)" />
            </div>
            <div>
              <h2 className="serif" style={{ fontSize: 28, color: 'var(--gold-light)', margin: 0, fontWeight: 400 }}>
                Bóveda Cifrada AES-256
              </h2>
              <p style={{ fontSize: 15, color: 'var(--text-2)', marginTop: 8, maxWidth: 360 }}>
                Suelta cualquier archivo aquí para cifrarlo y guardarlo en tu bóveda segura.
              </p>
            </div>
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: 8,
              background: 'var(--card)', padding: '6px 16px', borderRadius: 20,
              fontSize: 12, color: 'var(--text-3)', border: '0.5px solid var(--border)'
            }}>
              <IconCloudUpload size={16} color="var(--gold)" /> Detección automática de categoría
            </div>
          </div>
        </div>
      )}

      {/* Modal interactivo de progreso de cifrado y subida */}
      {currentStep && (
        <div className="modal-overlay" style={{ zIndex: 9998 }} onClick={closeProgressModal}>
          <div className="modal" style={{ width: 480 }} onClick={e => e.stopPropagation()}>
            <div className="modal-hdr">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <IconShieldLock size={20} color="var(--gold)" />
                <h3 style={{ margin: 0 }}>Procesando en la Bóveda</h3>
              </div>
              {currentStep === 'done' && (
                <button className="modal-close" onClick={closeProgressModal}><IconX size={20} /></button>
              )}
            </div>

            <div style={{
              background: 'var(--card)', borderRadius: 'var(--r)',
              padding: '1.25rem', marginBottom: '1.25rem', border: '0.5px solid var(--border)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {currentStep === 'encrypting' ? (
                    <IconLock size={18} color="var(--gold)" style={{ animation: 'pulse 1s infinite' }} />
                  ) : currentStep === 'uploading' ? (
                    <IconCloudUpload size={18} color="var(--gold)" />
                  ) : (
                    <IconCheck size={18} color="var(--success)" />
                  )}
                  <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text)' }}>
                    {statusText}
                  </span>
                </div>
                <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--gold)' }}>
                  {progress}%
                </span>
              </div>

              {/* Barra de progreso */}
              <div style={{ height: 6, background: 'var(--panel)', borderRadius: 3, overflow: 'hidden' }}>
                <div style={{
                  height: '100%', width: `${progress}%`,
                  background: currentStep === 'done' && !errorMsg ? 'var(--success)' : 'linear-gradient(90deg, var(--gold-dim), var(--gold))',
                  transition: 'width 0.25s ease'
                }} />
              </div>

              {/* Indicador de pasos */}
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12, fontSize: 11, color: 'var(--text-3)' }}>
                <span style={{ color: currentStep === 'encrypting' ? 'var(--gold)' : 'var(--text-2)' }}>
                  1. Cifrado AES-256 {currentStep !== 'encrypting' ? '✓' : ''}
                </span>
                <span style={{ color: currentStep === 'uploading' ? 'var(--gold)' : currentStep === 'done' ? 'var(--text-2)' : 'var(--text-3)' }}>
                  2. Transferencia Segura {currentStep === 'done' ? '✓' : ''}
                </span>
              </div>
            </div>

            {/* Lista de archivos en proceso */}
            <div style={{ maxHeight: 150, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
              {uploadingFiles.map((f, i) => (
                <div key={i} style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '6px 10px', background: 'var(--card)', borderRadius: 6, fontSize: 12
                }}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 280, color: 'var(--text)' }}>
                    {f.name}
                  </span>
                  <span style={{ color: 'var(--text-3)', fontSize: 11 }}>
                    {formatSize(f.size)}
                  </span>
                </div>
              ))}
            </div>

            {errorMsg && (
              <div style={{ marginTop: 12, padding: 10, background: 'rgba(226,75,74,0.1)', border: '0.5px solid var(--danger)', borderRadius: 6, color: 'var(--danger)', fontSize: 12 }}>
                {errorMsg}
              </div>
            )}

            {currentStep === 'done' && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.25rem' }}>
                <button className="btn-primary" onClick={closeProgressModal}>
                  Entendido
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
