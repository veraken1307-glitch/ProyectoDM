/**
 * CallModal.jsx — WebRTC call modal (audio y video)
 *
 * Props:
 *   convId       — ID de conversación
 *   currentUser  — objeto user del store
 *   otherUser    — { id, username, first_name, avatar_path }
 *   onClose      — callback al cerrar
 *   initialType  — "audio" | "video"  (llamante)
 *   incoming     — objeto entrante o null
 *                  { from, fromUsername, fromFirstName, callType }
 */
import { useEffect, useRef, useState, useCallback } from 'react'
import { IconPhoneOff, IconPhone, IconVideo, IconVideoOff,
         IconMicrophone, IconMicrophoneOff, IconX } from '@tabler/icons-react'

const WS_URL = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000').replace(/^http/, 'ws')

// Solo local: sin servidores STUN/TURN externos (los candidatos "host" bastan en localhost/LAN)
const STUN = { iceServers: [] }

export default function CallModal({ convId, currentUser, otherUser, onClose, initialType = 'audio', incoming = null }) {
  const isCaller   = !incoming
  const callType   = incoming?.callType || initialType
  const targetId   = isCaller ? otherUser?.id : incoming?.from

  const [state,       setState]       = useState(isCaller ? 'calling' : 'incoming')
  // calling | incoming | connecting | active | ended
  const [duration,    setDuration]    = useState(0)
  const [micOn,       setMicOn]       = useState(true)
  const [camOn,       setCamOn]       = useState(callType === 'video')
  const [remoteHasVideo, setRemoteHasVideo] = useState(false)

  const wsRef          = useRef(null)
  const pcRef          = useRef(null)
  const localStreamRef = useRef(null)
  const localVidRef    = useRef(null)
  const remoteVidRef   = useRef(null)
  const remoteAudioRef = useRef(null)
  const timerRef       = useRef(null)
  const pendingICE     = useRef([])
  const closedRef      = useRef(false)
  const handleMsgRef   = useRef(null)   // evita stale closure en ws.onmessage

  const fmt = s => `${Math.floor(s/60).toString().padStart(2,'0')}:${(s%60).toString().padStart(2,'0')}`

  // ── Cerrar todo ───────────────────────────────────────────────
  const closeAll = useCallback((notify = true) => {
    if (closedRef.current) return
    closedRef.current = true
    clearInterval(timerRef.current)
    if (notify && wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'end_call' }))
    }
    localStreamRef.current?.getTracks().forEach(t => t.stop())
    pcRef.current?.close()
    wsRef.current?.close()
    setState('ended')
    setTimeout(onClose, 1000)
  }, [onClose])

  // Versión silenciosa para el cleanup del useEffect (no llama onClose)
  const closeAllSilent = useCallback(() => {
    if (closedRef.current) return
    closedRef.current = true
    clearInterval(timerRef.current)
    localStreamRef.current?.getTracks().forEach(t => t.stop())
    pcRef.current?.close()
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'end_call' }))
      wsRef.current.close()
    }
  }, [])

  // ── Helpers WebSocket ─────────────────────────────────────────
  const wsSend = useCallback((data) => {
    if (wsRef.current?.readyState === WebSocket.OPEN)
      wsRef.current.send(JSON.stringify(data))
  }, [])

  // ── Stream local ──────────────────────────────────────────────
  const getStream = useCallback(async () => {
    const constraints = callType === 'video'
      ? { audio: true, video: { width: 1280, height: 720, facingMode: 'user' } }
      : { audio: true, video: false }
    const stream = await navigator.mediaDevices.getUserMedia(constraints)
    localStreamRef.current = stream
    if (localVidRef.current && callType === 'video') {
      localVidRef.current.srcObject = stream
    }
    return stream
  }, [callType])

  // ── PeerConnection ────────────────────────────────────────────
  const createPC = useCallback(() => {
    const pc = new RTCPeerConnection(STUN)
    pcRef.current = pc

    localStreamRef.current?.getTracks().forEach(t => pc.addTrack(t, localStreamRef.current))

    pc.ontrack = e => {
      const stream = e.streams[0]
      if (remoteVidRef.current)   remoteVidRef.current.srcObject   = stream
      if (remoteAudioRef.current) remoteAudioRef.current.srcObject = stream
      setRemoteHasVideo(stream?.getVideoTracks().length > 0)
    }

    pc.onicecandidate = e => {
      if (e.candidate) wsSend({ type: 'ice-candidate', to: targetId, candidate: e.candidate })
    }

    pc.onconnectionstatechange = () => {
      if (['failed', 'disconnected', 'closed'].includes(pc.connectionState)) closeAll(false)
    }

    return pc
  }, [wsSend, closeAll, targetId])

  const applyPending = useCallback(async () => {
    const pc = pcRef.current
    if (!pc) return
    for (const c of pendingICE.current) {
      await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {})
    }
    pendingICE.current = []
  }, [])

  const startTimer = () => {
    timerRef.current = setInterval(() => setDuration(d => d + 1), 1000)
  }

  // ── Flujo llamante ────────────────────────────────────────────
  const initCaller = useCallback(async () => {
    try {
      await getStream()
      createPC()
      // Enviar señal de llamada — el receptor la recibirá en su WS de MessagesPage
      // y abrirá CallModal. Cuando CallModal del receptor conecte, enviará answer_call.
      wsSend({ type: 'call', callType, to: targetId })
    } catch {
      closeAll(false)
    }
  }, [getStream, createPC, wsSend, callType, targetId, closeAll])

  // ── Flujo receptor ────────────────────────────────────────────
  const acceptCall = useCallback(async () => {
    setState('connecting')
    try {
      await getStream()
      createPC()
      wsSend({ type: 'answer_call', to: targetId })
    } catch {
      closeAll(false)
    }
  }, [getStream, createPC, wsSend, targetId, closeAll])

  // ── Mensajes WebSocket ────────────────────────────────────────
  const handleMsg = useCallback(async (raw) => {
    let msg
    try { msg = JSON.parse(raw) } catch { return }

    const pc = pcRef.current

    switch (msg.type) {

      // Llamante: el receptor aceptó → crear y enviar offer
      case 'call_accepted': {
        setState('connecting')
        try {
          const offer = await pc.createOffer()
          await pc.setLocalDescription(offer)
          wsSend({ type: 'offer', to: targetId, sdp: offer })
        } catch { closeAll(false) }
        break
      }

      // Receptor: recibe offer → responde con answer
      case 'offer': {
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp))
          await applyPending()
          const answer = await pc.createAnswer()
          await pc.setLocalDescription(answer)
          wsSend({ type: 'answer', to: msg.from, sdp: answer })
          setState('active')
          startTimer()
        } catch { closeAll(false) }
        break
      }

      // Llamante: recibe answer → conexión lista
      case 'answer': {
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp))
          await applyPending()
          setState('active')
          startTimer()
        } catch { closeAll(false) }
        break
      }

      case 'ice-candidate': {
        if (!msg.candidate) break
        if (pc?.remoteDescription) {
          await pc.addIceCandidate(new RTCIceCandidate(msg.candidate)).catch(() => {})
        } else {
          pendingICE.current.push(msg.candidate)
        }
        break
      }

      case 'call_ended': {
        closeAll(false)
        break
      }
    }
  }, [wsSend, targetId, applyPending, closeAll])

  // Mantener handleMsgRef siempre actualizado
  useEffect(() => { handleMsgRef.current = handleMsg }, [handleMsg])

  // ── Montar WebSocket ──────────────────────────────────────────
  useEffect(() => {
    closedRef.current = false
    const token = localStorage.getItem('access_token')
    const ws = new WebSocket(`${WS_URL}/ws/call/${convId}?token=${token}`)
    wsRef.current = ws

    ws.onopen = () => {
      if (isCaller) initCaller()
    }

    // Usar ref para siempre tener la versión más reciente de handleMsg
    ws.onmessage = e => handleMsgRef.current?.(e.data)

    ws.onerror = () => closeAll(false)

    // Si el WS se cierra inesperadamente y la llamada sigue activa, notificar
    ws.onclose = (e) => {
      if (!closedRef.current && e.code !== 1000) {
        closeAll(false)
      }
    }

    return () => closeAllSilent()
  }, [])  // solo al montar

  // ── Controles ─────────────────────────────────────────────────
  const toggleMic = () => {
    const t = localStreamRef.current?.getAudioTracks()[0]
    if (t) { t.enabled = !t.enabled; setMicOn(v => !v) }
  }
  const toggleCam = () => {
    const t = localStreamRef.current?.getVideoTracks()[0]
    if (t) { t.enabled = !t.enabled; setCamOn(v => !v) }
  }

  // ── Nombres ───────────────────────────────────────────────────
  const otherName = incoming
    ? (incoming.fromFirstName || incoming.fromUsername || 'Usuario')
    : (otherUser?.first_name || otherUser?.username || 'Usuario')

  const isVideo = callType === 'video'
  const isActive = state === 'active'

  // ── Render ────────────────────────────────────────────────────
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.85)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ width: isVideo && isActive ? 640 : 340, background: 'var(--panel)',
                    borderRadius: 20, border: '.5px solid var(--border)', overflow: 'hidden',
                    boxShadow: '0 24px 80px rgba(0,0,0,.6)', transition: 'width .3s', position: 'relative' }}>

        {/* Video remoto */}
        {isVideo && isActive && (
          <div style={{ position: 'relative', background: '#000', aspectRatio: '16/9' }}>
            <video ref={remoteVidRef} autoPlay playsInline
              style={{ width: '100%', height: '100%', objectFit: 'cover',
                       opacity: remoteHasVideo ? 1 : 0, transition: 'opacity .3s' }} />
            {!remoteHasVideo && (
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center',
                            justifyContent: 'center', flexDirection: 'column', gap: 12 }}>
                <AvatarCircle name={otherName} size={80} />
                <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)' }}>Esperando video…</span>
              </div>
            )}
            {/* Video local (esquina) */}
            <video ref={localVidRef} autoPlay playsInline muted
              style={{ position: 'absolute', bottom: 12, right: 12, width: 120, height: 80,
                       borderRadius: 10, objectFit: 'cover', border: '2px solid var(--gold)',
                       opacity: camOn ? 1 : 0.3 }} />
          </div>
        )}

        {/* Audio remoto — siempre presente y oculto, independiente del video */}
        <audio ref={remoteAudioRef} autoPlay style={{ display: 'none' }} />

        {/* Header */}
        <div style={{ padding: isVideo && isActive ? '12px 16px' : '32px 24px 20px',
                      textAlign: isVideo && isActive ? 'left' : 'center' }}>
          {!(isVideo && isActive) && (
            <AvatarCircle name={otherName} size={72} style={{ margin: '0 auto 16px' }} />
          )}
          <div style={{ fontSize: isVideo && isActive ? 14 : 18, fontWeight: 600, color: 'var(--text)' }}>
            {otherName}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 4 }}>
            {state === 'calling'     && (isVideo ? '📹 Llamando…' : '📞 Llamando…')}
            {state === 'incoming'    && (isVideo ? '📹 Videollamada entrante' : '📞 Llamada de voz')}
            {state === 'connecting'  && '🔄 Conectando…'}
            {state === 'active'      && `🟢 ${fmt(duration)}`}
            {state === 'ended'       && '📵 Llamada finalizada'}
          </div>
        </div>

        {/* Controles */}
        <div style={{ padding: '16px 24px 28px', display: 'flex', alignItems: 'center',
                      justifyContent: 'center', gap: 16 }}>
          {state === 'incoming' ? (
            <>
              <CtrlBtn icon={<IconPhoneOff size={22} />} color="#e74c3c" label="Rechazar" onClick={() => closeAll(true)} />
              <CtrlBtn icon={<IconPhone size={22} />}    color="#27ae60" label="Aceptar"  onClick={acceptCall} />
            </>
          ) : state === 'active' ? (
            <>
              <CtrlBtn icon={micOn ? <IconMicrophone size={20}/> : <IconMicrophoneOff size={20}/>}
                color={micOn ? 'var(--card)' : '#e74c3c'} label={micOn ? 'Silenciar' : 'Activar'} onClick={toggleMic} small />
              {isVideo && (
                <CtrlBtn icon={camOn ? <IconVideo size={20}/> : <IconVideoOff size={20}/>}
                  color={camOn ? 'var(--card)' : '#e74c3c'} label={camOn ? 'Cámara' : 'Sin cam'} onClick={toggleCam} small />
              )}
              <CtrlBtn icon={<IconPhoneOff size={22}/>} color="#e74c3c" label="Colgar" onClick={() => closeAll(true)} />
            </>
          ) : state === 'ended' ? (
            <CtrlBtn icon={<IconX size={20}/>} color="var(--card)" label="Cerrar" onClick={onClose} small />
          ) : (
            // calling | connecting
            <CtrlBtn icon={<IconPhoneOff size={22}/>} color="#e74c3c" label="Cancelar" onClick={() => closeAll(true)} />
          )}
        </div>
      </div>
    </div>
  )
}

function AvatarCircle({ name, size = 56, style = {} }) {
  return (
    <div style={{ width: size, height: size, borderRadius: '50%',
      background: 'linear-gradient(135deg,var(--gold-dim),var(--gold))',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: size * 0.38, fontWeight: 600, color: '#0E0D0B', flexShrink: 0, ...style }}>
      {(name?.[0] || '?').toUpperCase()}
    </div>
  )
}

function CtrlBtn({ icon, color, label, onClick, small = false }) {
  return (
    <button onClick={onClick} title={label}
      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5,
               background: 'none', border: 'none', cursor: 'pointer' }}>
      <div style={{ width: small ? 44 : 56, height: small ? 44 : 56, borderRadius: '50%',
                    background: color, display: 'flex', alignItems: 'center',
                    justifyContent: 'center', color: 'white' }}>
        {icon}
      </div>
      <span style={{ fontSize: 10, color: 'var(--text-3)' }}>{label}</span>
    </button>
  )
}
