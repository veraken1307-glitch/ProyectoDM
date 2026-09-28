import { useEffect } from 'react'
import { IconCircleCheck, IconAlertCircle, IconX } from '@tabler/icons-react'

export default function Toast({ message, type = 'success', onClose, duration = 4000 }) {
  useEffect(() => {
    const t = setTimeout(onClose, duration)
    return () => clearTimeout(t)
  }, [])

  const isSuccess = type === 'success'

  return (
    <div style={{
      position: 'fixed', bottom: '1.5rem', right: '1.5rem', zIndex: 9999,
      background: 'var(--panel)',
      border: `.5px solid ${isSuccess ? 'rgba(29,158,117,.4)' : 'rgba(226,75,74,.4)'}`,
      borderRadius: 'var(--r)', padding: '12px 16px',
      display: 'flex', alignItems: 'center', gap: 10,
      maxWidth: 360, boxShadow: '0 8px 32px rgba(0,0,0,.3)',
      animation: 'slideUp .25s ease',
    }}>
      {isSuccess
        ? <IconCircleCheck size={18} color="var(--success)" style={{ flexShrink: 0 }} />
        : <IconAlertCircle size={18} color="var(--danger)" style={{ flexShrink: 0 }} />
      }
      <span style={{ fontSize: 13, color: 'var(--text)', flex: 1, lineHeight: 1.5 }}>{message}</span>
      <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-3)', cursor: 'pointer', padding: 2 }}>
        <IconX size={14} />
      </button>
    </div>
  )
}
