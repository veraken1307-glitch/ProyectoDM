/**
 * CallContext.jsx — Contexto global de llamadas WebRTC
 * Vive en DashboardLayout para persistir en todas las páginas.
 */
import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react'
import { useAuthStore } from '../../store'

const CallCtx = createContext(null)

export function useCall() {
  return useContext(CallCtx)
}

export function CallProvider({ children }) {
  const { user } = useAuthStore()
  const [call, setCall]               = useState(null)
  const [conversations, setConversations] = useState([])

  const wsRef           = useRef(null)
  const retryRef        = useRef(null)
  const callRef         = useRef(call)
  const conversationsRef = useRef([])   // ref para evitar stale closure en ws.onmessage

  callRef.current         = call
  conversationsRef.current = conversations

  // Exponer setter de convs para que MessagesPage lo alimente
  const registerConversations = useCallback((convs) => {
    setConversations(convs)
  }, [])

  const startCall = useCallback((convId, otherUser, type) => {
    setCall({ convId, otherUser, type, incoming: null })
  }, [])

  const endCall = useCallback(() => {
    setCall(null)
  }, [])

  // ── WS global de señalización ─────────────────────────────────
  useEffect(() => {
    if (!user) return

    let ws
    let destroyed = false

    const connect = () => {
      if (destroyed) return
      const token = localStorage.getItem('access_token')
      if (!token) return

      const wsUrl = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000').replace(/^http/, 'ws')
      ws = new WebSocket(`${wsUrl}/ws/signal?token=${token}`)
      wsRef.current = ws

      ws.onmessage = (e) => {
        try {
          const msg = JSON.parse(e.data)
          if (msg.type === 'incoming_call' && !callRef.current) {
            // Usar ref para tener siempre la lista actualizada
            const conv = conversationsRef.current.find(c => c.id === msg.convId)
            const other = conv?.participants?.[0] || {
              id: msg.from,
              username: msg.fromUsername,
              first_name: msg.fromFirstName,
            }
            setCall({
              convId: msg.convId,
              otherUser: other,
              type: msg.callType,
              incoming: msg,
            })
          }
        } catch {}
      }

      ws.onerror = () => {}

      ws.onclose = () => {
        wsRef.current = null
        if (!destroyed) {
          // Reconectar tras 3s
          retryRef.current = setTimeout(connect, 3000)
        }
      }
    }

    connect()

    return () => {
      destroyed = true
      clearTimeout(retryRef.current)
      ws?.close()
      wsRef.current = null
    }
  }, [user?.id])  // reconectar solo si cambia el usuario

  return (
    <CallCtx.Provider value={{ call, setCall, startCall, endCall, registerConversations }}>
      {children}
    </CallCtx.Provider>
  )
}
