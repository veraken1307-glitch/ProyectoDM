import { useState, useEffect, useRef } from 'react'
import { useAuthStore } from '../store'
import api from '../services/api'
import { formatDate } from '../components/files/FileCard'
import {
  IconSearch, IconPlus, IconSend, IconUserPlus, IconUsers,
  IconX, IconCheck, IconTrash, IconChevronLeft, IconMoodSmile,
  IconPaperclip, IconDownload, IconEye, IconFile, IconMicrophone, IconCamera
} from '@tabler/icons-react'
import EmojiPicker from 'emoji-picker-react'
import Toast from '../components/ui/Toast'
import AudioPlayer from '../components/ui/AudioPlayer'
import styles from './Dashboard.module.css'

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

function getDayGroupLabel(isoDate) {
  if (!isoDate) return ''
  const d = new Date(isoDate)
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)

  const isSameDay = (d1, d2) =>
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()

  if (isSameDay(d, today)) return 'Hoy'
  if (isSameDay(d, yesterday)) return 'Ayer'

  const months = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ]
  const day = d.getDate()
  const month = months[d.getMonth()]
  const year = d.getFullYear()

  if (year === today.getFullYear()) {
    return `${day} de ${month}`
  }
  return `${day} de ${month}, ${year}`
}

function Avatar({ user, size = 32 }) {
  const [src, setSrc] = useState(null)
  useEffect(() => {
    if (!user?.avatar_path) return
    const token = localStorage.getItem('access_token')
    fetch(`${API_URL}/users/${user.id}/avatar`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.ok ? r.blob() : null)
      .then(b => b && setSrc(URL.createObjectURL(b)))
      .catch(() => {})
  }, [user?.avatar_path])
  const initials = (user?.first_name?.[0] || user?.username?.[0] || '?').toUpperCase()
  return src
    ? <img src={src} alt="" style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />
    : <div style={{ width: size, height: size, borderRadius: '50%', background: 'linear-gradient(135deg,var(--gold-dim),var(--gold))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: size * 0.4, fontWeight: 500, color: '#0E0D0B', flexShrink: 0 }}>{initials}</div>
}

// ── Visor de archivo compartido ───────────────────────────────
function SharedFileMessage({ msg, isMe }) {
  const [blobUrl, setBlobUrl] = useState(null)
  const [loading, setLoading] = useState(false)
  const [showPreview, setShowPreview] = useState(false)
  const mime = msg.file_mime || ''
  const isAudio = mime.startsWith('audio/') || msg.file_name?.endsWith('.webm') || msg.file_name?.includes('nota_voz')

  const loadBlob = async () => {
    if (blobUrl) return blobUrl
    setLoading(true)
    try {
      const token = localStorage.getItem('access_token')
      const res = await fetch(`${API_URL}/social/messages/${msg.id}/file`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      setBlobUrl(url)
      setLoading(false)
      return url
    } catch {
      setLoading(false)
      return null
    }
  }

  useEffect(() => {
    if (isAudio && !blobUrl) {
      loadBlob()
    }
  }, [msg.id, isAudio])

  const handleView = async () => {
    await loadBlob()
    setShowPreview(true)
  }

  const handleDownload = async () => {
    const url = await loadBlob()
    if (!url) return
    const a = document.createElement('a')
    a.href = url; a.download = msg.file_name || 'archivo'; a.click()
  }

  const FILE_ICONS = { 'image': '🖼️', 'video': '🎬', 'audio': '🎵', 'application/pdf': '📄' }
  const icon = Object.entries(FILE_ICONS).find(([k]) => mime.startsWith(k))?.[1] || '📄'

  // Si es nota de voz o audio, mostrar reproductor visual enriquecido
  if (isAudio) {
    return (
      <div style={{
        background: isMe ? 'linear-gradient(135deg,var(--gold-dim),var(--gold))' : 'var(--card)',
        borderRadius: isMe ? '14px 14px 3px 14px' : '14px 14px 14px 3px',
        padding: '10px 14px',
        border: '0.5px solid var(--border)',
        boxShadow: '0 2px 8px rgba(0,0,0,0.15)'
      }}>
        {loading || !blobUrl ? (
          <div style={{ fontSize: 12, color: isMe ? '#0E0D0B' : 'var(--text-3)', padding: '6px 4px' }}>
            🎵 Cargando nota de voz...
          </div>
        ) : (
          <AudioPlayer src={blobUrl} fileName={msg.file_name} isMe={isMe} />
        )}
      </div>
    )
  }

  return (
    <>
      <div style={{ background: isMe ? 'linear-gradient(135deg,var(--gold-dim),var(--gold))' : 'var(--card)', borderRadius: isMe ? '12px 12px 2px 12px' : '12px 12px 12px 2px', padding: '10px 12px', minWidth: 180 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <span style={{ fontSize: 22 }}>{icon}</span>
          <span style={{ fontSize: 12, color: isMe ? '#0E0D0B' : 'var(--text)', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 140 }}>
            {msg.file_name || 'Archivo'}
          </span>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button onClick={handleView} style={{ flex: 1, padding: '4px 8px', borderRadius: 6, border: 'none', background: isMe ? 'rgba(0,0,0,0.15)' : 'var(--hover)', color: isMe ? '#0E0D0B' : 'var(--text)', cursor: 'pointer', fontSize: 11, display: 'flex', alignItems: 'center', gap: 4, justifyContent: 'center' }}>
            <IconEye size={12} /> {loading ? '...' : 'Ver'}
          </button>
          <button onClick={handleDownload} style={{ flex: 1, padding: '4px 8px', borderRadius: 6, border: 'none', background: isMe ? 'rgba(0,0,0,0.15)' : 'var(--hover)', color: isMe ? '#0E0D0B' : 'var(--text)', cursor: 'pointer', fontSize: 11, display: 'flex', alignItems: 'center', gap: 4, justifyContent: 'center' }}>
            <IconDownload size={12} /> Guardar
          </button>
        </div>
      </div>

      {/* Modal de previsualización */}
      {showPreview && blobUrl && (
        <div className="modal-overlay" onClick={() => setShowPreview(false)}>
          <div className="modal" style={{ width: 700, maxWidth: '95vw' }} onClick={e => e.stopPropagation()}>
            <div className="modal-hdr">
              <h3 style={{ fontSize: '1rem', fontFamily: 'DM Sans' }}>{msg.file_name}</h3>
              <button className="modal-close" onClick={() => setShowPreview(false)}><IconX size={20} /></button>
            </div>
            {mime.startsWith('image/') && <img src={blobUrl} alt="" style={{ maxWidth: '100%', maxHeight: '70vh', borderRadius: 8, display: 'block', margin: '0 auto' }} />}
            {mime.startsWith('video/') && <video src={blobUrl} controls style={{ width: '100%', maxHeight: '65vh', borderRadius: 8 }} />}
            {mime === 'application/pdf' && <iframe src={blobUrl} style={{ width: '100%', height: '65vh', border: 'none', borderRadius: 8 }} />}
            {!mime.startsWith('image/') && !mime.startsWith('video/') && mime !== 'application/pdf' && (
              <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-2)' }}>
                <p>Vista previa no disponible.</p>
                <button className="btn-primary" style={{ marginTop: 12 }} onClick={handleDownload}><IconDownload size={14} /> Descargar</button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}

export default function MessagesPage() {
  const { user } = useAuthStore()
  const [tab, setTab] = useState('chats')
  const [conversations, setConversations] = useState([])
  const [friends, setFriends] = useState([])
  const [requests, setRequests] = useState([])
  const [activeConv, setActiveConv] = useState(null)
  const [messages, setMessages] = useState([])
  const [newMsg, setNewMsg] = useState('')
  const [search, setSearch] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [showNewChat, setShowNewChat] = useState(false)
  const [showNewGroup, setShowNewGroup] = useState(false)
  const [showEmoji, setShowEmoji] = useState(false)
  const [showFileMenu, setShowFileMenu] = useState(false)
  const [showAppFiles, setShowAppFiles] = useState(false)
  const [myFiles, setMyFiles] = useState([])
  const [groupName, setGroupName] = useState('')
  const [toast, setToast] = useState(null)
  const [prefs, setPrefs] = useState({ bg_color: '#0E0D0B', msg_color: '#C9A84C', nickname: '' })
  const [showPrefs, setShowPrefs] = useState(false)
  const [showChatSearch, setShowChatSearch] = useState(false)
  const [chatSearchQuery, setChatSearchQuery] = useState('')
  const [chatSearchFilter, setChatSearchFilter] = useState('all') // 'all' | 'files'
  const [lastMsgId, setLastMsgId] = useState(null)
  const messagesEndRef = useRef(null)
  const pollRef = useRef(null)
  const activeConvRef = useRef(null)
  const fileInputRef = useRef(null)

  const [recording, setRecording] = useState(false)
  const [mediaRecorder, setMediaRecorder] = useState(null)
  const [recordingTime, setRecordingTime] = useState(0)
  const recordingTimerRef = useRef(null)
  const [showCamera, setShowCamera] = useState(false)
  const [cameraMode, setCameraMode] = useState('photo') // photo | video
  const [cameraStream, setCameraStream] = useState(null)
  const [videoRecorder, setVideoRecorder] = useState(null)
  const [videoRecording, setVideoRecording] = useState(false)
  const [videoTime, setVideoTime] = useState(0)
  const videoTimerRef = useRef(null)
  const videoRef = useRef(null)
  const canvasRef = useRef(null)

  const [showProfile, setShowProfile] = useState(false)
  const [profileData, setProfileData] = useState(null)
  const [profileLoading, setProfileLoading] = useState(false)

  const openProfile = async (userId) => {
    setShowProfile(true)
    setProfileLoading(true)
    setProfileData(null)
    try {
      const token = localStorage.getItem('access_token')
      const res = await fetch(`${API_URL}/social/users/${userId}/profile`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      if (res.ok) setProfileData(await res.json())
    } catch {}
    setProfileLoading(false)
  }

  activeConvRef.current = activeConv

  const flash = (msg, type = 'success') => setToast({ msg, type })

  useEffect(() => {
    fetchConversations(); fetchFriends(); fetchRequests()
    pollRef.current = setInterval(() => {
      fetchConversations()
      if (activeConvRef.current) fetchMessagesSilent(activeConvRef.current.id)
    }, 2000)

    return () => {
      clearInterval(pollRef.current)
    }
  }, [])

  const lastMsgCountRef = useRef(0)

  useEffect(() => {
    // Solo hacer scroll si llegó un mensaje nuevo (no en renders normales)
    if (messages.length > lastMsgCountRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
    lastMsgCountRef.current = messages.length
  }, [messages])

  const fetchConversations = async () => {
    try {
      const { data } = await api.get('/social/conversations')
      setConversations(data)
    } catch {}
  }
  const fetchFriends = async () => {
    try { const { data } = await api.get('/social/friends'); setFriends(data) } catch {}
  }
  const fetchRequests = async () => {
    try { const { data } = await api.get('/social/friends/requests'); setRequests(data) } catch {}
  }
  const fetchMessagesSilent = async (convId) => {
    try {
      const { data } = await api.get(`/social/conversations/${convId}/messages`)
      setMessages(prev => {
        const lastNew = data[data.length - 1]?.id
        if (lastNew !== lastMsgId) { setLastMsgId(lastNew); return data }
        return prev
      })
    } catch {}
  }
  const fetchMessages = async (convId) => {
    try {
      const { data } = await api.get(`/social/conversations/${convId}/messages`)
      setMessages(data); setLastMsgId(data[data.length - 1]?.id)
    } catch {}
  }

  const fetchPrefs = async (convId) => {
    try {
      const { data } = await api.get(`/social/conversations/${convId}/preferences`)
      setPrefs(data)
    } catch {}
  }

  const savePrefs = async () => {
    try {
      const { data } = await api.put(`/social/conversations/${activeConv.id}/preferences`, null, {
        params: {
          bg_color: prefs.bg_color,
          msg_color: prefs.msg_color,
          nickname: prefs.nickname || undefined,
        }
      })
      setShowPrefs(false)
      flash('Preferencias guardadas.')
      if (data.system_message) {
        const sysMsg = { ...data.system_message, type: 'system' }
        setMessages(prev => [...prev, sysMsg])
      }
      await fetchMessages(activeConv.id)
    } catch {}
  }

  const openConv = async (conv) => {
    setActiveConv(conv); setMessages([])
    setShowEmoji(false); setShowFileMenu(false); setShowAppFiles(false)
    await fetchMessages(conv.id); await fetchConversations()
    await fetchPrefs(conv.id)
  }

  const sendMessage = async (content = newMsg, fileId = null) => {
    if (!content.trim() && !fileId) return
    if (!activeConv) return
    try {
      const params = {}
      if (content.trim()) params.content = content
      if (fileId) params.file_id = fileId
      await api.post(`/social/conversations/${activeConv.id}/messages`, null, { params })
      setNewMsg(''); setShowEmoji(false); setShowFileMenu(false); setShowAppFiles(false)
      await fetchMessages(activeConv.id); await fetchConversations()
    } catch (e) { flash(e.response?.data?.detail || 'Error al enviar.', 'error') }
  }

  // Subir archivo del dispositivo
  const handleDeviceFile = async (e) => {
    const file = e.target.files[0]
    if (!file || !activeConv) return
    try {
      const form = new FormData()
      form.append('file', file)
      await api.post(`/social/conversations/${activeConv.id}/upload`, form, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      setShowFileMenu(false)
      await fetchMessages(activeConv.id); await fetchConversations()
      flash('Archivo compartido.')
    } catch (e) { flash(e.response?.data?.detail || 'Error al subir.', 'error') }
    e.target.value = ''
  }

  const fetchMyFiles = async () => {
    try { const { data } = await api.get('/files'); setMyFiles(data.items || []) } catch {}
  }

  const openAppFiles = async () => {
    setShowAppFiles(!showAppFiles); setShowEmoji(false)
    if (!showAppFiles) await fetchMyFiles()
  }

  const shareAppFile = async (fileId) => {
    await sendMessage('', fileId)
  }

  const startRecording = async () => {
    if (!activeConv) return
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const chunks = []
      const recorder = new MediaRecorder(stream)
      recorder.ondataavailable = e => { if (e.data.size > 0) chunks.push(e.data) }
      recorder.onstop = async () => {
        stream.getTracks().forEach(t => t.stop())
        clearInterval(recordingTimerRef.current)
        setRecordingTime(0)
        const blob = new Blob(chunks, { type: 'audio/webm' })
        if (blob.size < 1000) return // muy corto, ignorar
        const file = new File([blob], `nota_voz_${Date.now()}.webm`, { type: 'audio/webm' })
        const form = new FormData()
        form.append('file', file)
        try {
          await api.post(`/social/conversations/${activeConv.id}/upload`, form, {
            headers: { 'Content-Type': 'multipart/form-data' }
          })
          await fetchMessages(activeConv.id)
          await fetchConversations()
          flash('Nota de voz enviada.')
        } catch { flash('Error al enviar nota de voz.', 'error') }
      }
      recorder.start()
      setMediaRecorder(recorder)
      setRecording(true)
      setRecordingTime(0)
      recordingTimerRef.current = setInterval(() => setRecordingTime(t => t + 1), 1000)
    } catch { flash('No se pudo acceder al micrófono.', 'error') }
  }

  const stopRecording = () => {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      mediaRecorder.stop()
      setMediaRecorder(null)
      setRecording(false)
    }
  }

  const cancelRecording = () => {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      mediaRecorder.ondataavailable = null
      mediaRecorder.onstop = null
      mediaRecorder.stop()
      mediaRecorder.stream?.getTracks().forEach(t => t.stop())
      setMediaRecorder(null)
      setRecording(false)
      clearInterval(recordingTimerRef.current)
      setRecordingTime(0)
    }
  }

  const formatRecordingTime = (s) => `${Math.floor(s/60).toString().padStart(2,'0')}:${(s%60).toString().padStart(2,'0')}`

  const openCamera = async (mode = 'photo') => {
    setCameraMode(mode)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: 1280, height: 720 },
        audio: mode === 'video'
      })
      setCameraStream(stream)
      setShowCamera(true)
      setTimeout(() => { if (videoRef.current) videoRef.current.srcObject = stream }, 100)
    } catch { flash('No se pudo acceder a la cámara.', 'error') }
  }

  const closeCamera = () => {
    cameraStream?.getTracks().forEach(t => t.stop())
    setCameraStream(null)
    setShowCamera(false)
    setVideoRecording(false)
    clearInterval(videoTimerRef.current)
    setVideoTime(0)
  }

  const takePhoto = async () => {
    if (!videoRef.current || !canvasRef.current) return
    const video = videoRef.current
    const canvas = canvasRef.current
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d').drawImage(video, 0, 0)
    canvas.toBlob(async (blob) => {
      const file = new File([blob], `foto_${Date.now()}.jpg`, { type: 'image/jpeg' })
      const form = new FormData()
      form.append('file', file)
      try {
        await api.post(`/social/conversations/${activeConv.id}/upload`, form, {
          headers: { 'Content-Type': 'multipart/form-data' }
        })
        await fetchMessages(activeConv.id)
        await fetchConversations()
        flash('Foto enviada.')
        closeCamera()
      } catch { flash('Error al enviar foto.', 'error') }
    }, 'image/jpeg', 0.92)
  }

  const startVideoRecording = () => {
    if (!cameraStream) return
    const chunks = []
    const recorder = new MediaRecorder(cameraStream)
    recorder.ondataavailable = e => { if (e.data.size > 0) chunks.push(e.data) }
    recorder.onstop = async () => {
      clearInterval(videoTimerRef.current)
      setVideoTime(0)
      const blob = new Blob(chunks, { type: 'video/webm' })
      const file = new File([blob], `video_${Date.now()}.webm`, { type: 'video/webm' })
      const form = new FormData()
      form.append('file', file)
      try {
        await api.post(`/social/conversations/${activeConv.id}/upload`, form, {
          headers: { 'Content-Type': 'multipart/form-data' }
        })
        await fetchMessages(activeConv.id)
        await fetchConversations()
        flash('Video enviado.')
        closeCamera()
      } catch { flash('Error al enviar video.', 'error') }
    }
    recorder.start()
    setVideoRecorder(recorder)
    setVideoRecording(true)
    setVideoTime(0)
    videoTimerRef.current = setInterval(() => setVideoTime(t => t + 1), 1000)
  }

  const stopVideoRecording = () => {
    videoRecorder?.stop()
    setVideoRecorder(null)
    setVideoRecording(false)
  }

  const deleteMessage = async (mid, createdAt) => {
    const diff = (Date.now() - new Date(createdAt).getTime()) / 1000
    if (diff > 60) { flash('Solo puedes eliminar dentro del primer minuto.', 'error'); return }
    try { await api.delete(`/social/messages/${mid}`); setMessages(prev => prev.filter(m => m.id !== mid)) } catch {}
  }

  const searchUsers = async (q) => {
    setSearch(q)
    if (q.length < 2) { setSearchResults([]); return }
    try { const { data } = await api.get('/social/users/search', { params: { q } }); setSearchResults(data) } catch {}
  }

  const startChat = async (userId) => {
    try {
      const { data } = await api.post('/social/conversations', null, { params: { receiver_id: userId } })
      setShowNewChat(false); setSearch(''); setSearchResults([])
      await fetchConversations()
      setTimeout(async () => {
        const { data: convs } = await api.get('/social/conversations')
        const conv = convs.find(c => c.id === data.id)
        if (conv) openConv(conv)
      }, 300)
    } catch (e) { flash(e.response?.data?.detail || 'Error.', 'error') }
  }

  const sendFriendRequest = async (userId) => {
    try { await api.post('/social/friends/request', null, { params: { receiver_id: userId } }); flash('Solicitud enviada.') }
    catch (e) { flash(e.response?.data?.detail || 'Error.', 'error') }
  }
  const acceptRequest = async (fid) => {
    try { await api.put(`/social/friends/${fid}/accept`); flash('Solicitud aceptada.'); fetchFriends(); fetchRequests() } catch {}
  }
  const rejectRequest = async (fid) => {
    try { await api.put(`/social/friends/${fid}/reject`); fetchRequests() } catch {}
  }
  const createGroup = async () => {
    if (!groupName.trim()) return
    try { await api.post('/social/groups', null, { params: { name: groupName } }); setShowNewGroup(false); setGroupName(''); flash('Grupo creado.'); fetchConversations() }
    catch (e) { flash(e.response?.data?.detail || 'Error.', 'error') }
  }

  const convName = (conv) => {
    if (conv.type === 'group') return conv.group_name || `Grupo ${conv.group_id}`
    if (conv.id === activeConv?.id && prefs.nickname) return prefs.nickname
    const other = conv.participants?.[0]
    return other ? (other.first_name ? `${other.first_name} ${other.last_name || ''}`.trim() : other.username) : 'Chat'
  }

  const FILE_ICONS = { image: '🖼️', video: '🎬', audio: '🎵', document: '📄', note: '📝' }

  return (
    <div style={{ display: 'flex', height: 'calc(100vh - 60px)', borderRadius: 'var(--r-lg)', overflow: 'hidden', border: '.5px solid var(--border)' }}>
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      <input ref={fileInputRef} type="file" style={{ display: 'none' }} onChange={handleDeviceFile} />

      {/* Panel izquierdo */}
      <div style={{ width: 280, background: 'var(--panel)', borderRight: '.5px solid var(--border)', display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
        <div style={{ display: 'flex', borderBottom: '.5px solid var(--border)' }}>
          {[['chats','💬'],['friends','👥'],['requests','🔔']].map(([t,e]) => (
            <button key={t} onClick={() => setTab(t)} style={{ flex: 1, padding: '10px 4px', background: 'none', border: 'none', borderBottom: tab === t ? '2px solid var(--gold)' : '2px solid transparent', color: tab === t ? 'var(--gold)' : 'var(--text-3)', cursor: 'pointer', fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
              {e} {t === 'requests' && requests.length > 0 && <span style={{ background: 'var(--danger)', color: 'white', borderRadius: '50%', width: 16, height: 16, fontSize: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{requests.length}</span>}
            </button>
          ))}
        </div>

        <div style={{ padding: '10px', display: 'flex', gap: 6 }}>
          <button className="btn-ghost" style={{ flex: 1, fontSize: 11, padding: '6px 8px' }} onClick={() => { setShowNewChat(!showNewChat); setShowNewGroup(false) }}>
            <IconPlus size={13} /> Chat
          </button>
          <button className="btn-ghost" style={{ flex: 1, fontSize: 11, padding: '6px 8px' }} onClick={() => { setShowNewGroup(!showNewGroup); setShowNewChat(false) }}>
            <IconUsers size={13} /> Grupo
          </button>
        </div>

        {showNewChat && (
          <div style={{ padding: '0 10px 10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'var(--card)', border: '.5px solid var(--border)', borderRadius: 'var(--r)', padding: '6px 10px', marginBottom: 8 }}>
              <IconSearch size={13} color="var(--text-3)" />
              <input value={search} onChange={e => searchUsers(e.target.value)} placeholder="Buscar usuario..." style={{ background: 'none', border: 'none', color: 'var(--text)', fontSize: 12, outline: 'none', flex: 1 }} />
            </div>
            {searchResults.length === 0 && search.length >= 2 && (
              <div style={{ fontSize: 11, color: 'var(--text-3)', textAlign: 'center', padding: '8px 4px' }}>
                Sin resultados. El usuario puede estar oculto o no existe.
              </div>
            )}
            {searchResults.map(u => (
              <div key={u.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 4px' }}>
                <Avatar user={u} size={28} />
                <span style={{ flex: 1, fontSize: 12, color: 'var(--text)' }}>{u.username}</span>
                <button className="btn-ghost" style={{ padding: '3px 8px', fontSize: 11 }} onClick={() => startChat(u.id)}>Chat</button>
                <button className="btn-ghost" style={{ padding: '3px 8px', fontSize: 11 }} onClick={() => sendFriendRequest(u.id)}><IconUserPlus size={12} /></button>
              </div>
            ))}
          </div>
        )}

        {showNewGroup && (
          <div style={{ padding: '0 10px 10px', display: 'flex', gap: 6 }}>
            <input value={groupName} onChange={e => setGroupName(e.target.value)} placeholder="Nombre del grupo"
              style={{ flex: 1, background: 'var(--card)', border: '.5px solid var(--border)', borderRadius: 'var(--r)', padding: '6px 10px', color: 'var(--text)', fontSize: 12, outline: 'none' }} />
            <button className="btn-primary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={createGroup}>Crear</button>
          </div>
        )}

        <div style={{ flex: 1, overflowY: 'auto' }}>
          {tab === 'chats' && conversations.map(conv => (
            <div key={conv.id} onClick={() => openConv(conv)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', cursor: 'pointer', background: activeConv?.id === conv.id ? 'rgba(201,168,76,.08)' : undefined, borderLeft: activeConv?.id === conv.id ? '2px solid var(--gold)' : '2px solid transparent', transition: 'all .15s' }}>
              <Avatar user={conv.participants?.[0]} size={36} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 13, color: 'var(--text)', fontWeight: conv.unread_count > 0 ? 600 : 400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 140 }}>{convName(conv)}</span>
                  {conv.unread_count > 0 && <span style={{ background: 'var(--gold)', color: '#0E0D0B', borderRadius: '50%', width: 18, height: 18, fontSize: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, flexShrink: 0 }}>{conv.unread_count}</span>}
                </div>
                {conv.last_message && <div style={{ fontSize: 11, color: 'var(--text-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{conv.last_message.type === 'file' ? '📎 Archivo' : conv.last_message.content}</div>}
              </div>
            </div>
          ))}

          {tab === 'friends' && (friends.length === 0
            ? <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-3)', fontSize: 13 }}>Sin amigos todavía</div>
            : friends.map(f => (
              <div key={f.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px' }}>
                <Avatar user={f} size={32} />
                <span style={{ flex: 1, fontSize: 13, color: 'var(--text)' }}>{f.first_name ? `${f.first_name} ${f.last_name || ''}`.trim() : f.username}</span>
                <button onClick={() => startChat(f.id)} className="btn-ghost" style={{ padding: '4px 8px', fontSize: 11 }}>Chat</button>
              </div>
            ))
          )}

          {tab === 'requests' && (requests.length === 0
            ? <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-3)', fontSize: 13 }}>Sin solicitudes</div>
            : requests.map(r => (
              <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px' }}>
                <Avatar user={r.sender} size={32} />
                <span style={{ flex: 1, fontSize: 12, color: 'var(--text)' }}>{r.sender.username}</span>
                <button onClick={() => acceptRequest(r.id)} style={{ background: 'none', border: 'none', color: 'var(--success)', cursor: 'pointer', padding: 4 }}><IconCheck size={16} /></button>
                <button onClick={() => rejectRequest(r.id)} style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', padding: 4 }}><IconX size={16} /></button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Panel derecho */}
      {activeConv ? (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: 'var(--bg)', position: 'relative', minWidth: 0, overflow: 'hidden' }}>
          <div style={{ padding: '12px 16px', borderBottom: '.5px solid var(--border)', display: 'flex', alignItems: 'center', gap: 10, background: 'var(--panel)' }}>
            <button onClick={() => setActiveConv(null)} style={{ background: 'none', border: 'none', color: 'var(--text-3)', cursor: 'pointer', padding: 4 }}><IconChevronLeft size={18} /></button>
            <Avatar user={activeConv.participants?.[0]} size={36} />
            <div style={{ flex: 1, cursor: activeConv.type === 'direct' ? 'pointer' : 'default' }}
              onClick={() => activeConv.type === 'direct' && activeConv.participants?.[0] && openProfile(activeConv.participants[0].id)}>
              <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text)' }}>{convName(activeConv)}</div>
              <div style={{ fontSize: 11, color: 'var(--text-3)' }}>{activeConv.type === 'group' ? 'Grupo' : 'Mensaje directo'}</div>
            </div>
            {/* Buscador interno de conversación */}
            <button
              onClick={() => { setShowChatSearch(prev => !prev); setChatSearchQuery('') }}
              style={{ background: 'none', border: 'none', color: showChatSearch ? 'var(--gold)' : 'var(--text-3)', cursor: 'pointer', padding: 6 }}
              title="Buscar mensajes o archivos en este chat"
            >
              <IconSearch size={18} />
            </button>
            <button onClick={() => setShowPrefs(!showPrefs)}
              style={{ background: 'none', border: 'none', color: 'var(--text-3)', cursor: 'pointer', padding: 6 }}
              title="Personalizar chat">
              ⚙️
            </button>
          </div>

          {/* Barra del Buscador Interno */}
          {showChatSearch && (
            <div style={{
              padding: '8px 14px', background: 'var(--panel)', borderBottom: '.5px solid var(--border)',
              display: 'flex', alignItems: 'center', gap: 10, animation: 'fadeIn .15s ease'
            }}>
              <IconSearch size={15} color="var(--text-3)" />
              <input
                value={chatSearchQuery}
                onChange={e => setChatSearchQuery(e.target.value)}
                placeholder="Buscar texto o archivos compartidos..."
                style={{
                  flex: 1, background: 'var(--card)', border: '.5px solid var(--border)',
                  borderRadius: 'var(--r)', padding: '5px 10px', fontSize: 12, color: 'var(--text)', outline: 'none'
                }}
                autoFocus
              />
              <div style={{ display: 'flex', background: 'var(--card)', borderRadius: 6, padding: 2, border: '.5px solid var(--border)' }}>
                <button
                  type="button"
                  onClick={() => setChatSearchFilter('all')}
                  style={{
                    border: 'none', background: chatSearchFilter === 'all' ? 'var(--gold)' : 'transparent',
                    color: chatSearchFilter === 'all' ? '#0E0D0B' : 'var(--text-3)',
                    borderRadius: 4, padding: '2px 8px', fontSize: 11, cursor: 'pointer', fontWeight: 600
                  }}
                >
                  Todos
                </button>
                <button
                  type="button"
                  onClick={() => setChatSearchFilter('files')}
                  style={{
                    border: 'none', background: chatSearchFilter === 'files' ? 'var(--gold)' : 'transparent',
                    color: chatSearchFilter === 'files' ? '#0E0D0B' : 'var(--text-3)',
                    borderRadius: 4, padding: '2px 8px', fontSize: 11, cursor: 'pointer', fontWeight: 600
                  }}
                >
                  Archivos
                </button>
              </div>
              <button
                onClick={() => { setShowChatSearch(false); setChatSearchQuery('') }}
                style={{ background: 'none', border: 'none', color: 'var(--text-3)', cursor: 'pointer', padding: 4 }}
                title="Cerrar búsqueda"
              >
                <IconX size={15} />
              </button>
            </div>
          )}

          <div style={{ flex: 1, overflowY: 'auto', padding: '1rem', display: 'flex', flexDirection: 'column', gap: 8, background: prefs.bg_color, transition: 'background .3s', minHeight: 0 }}>
            {(() => {
              // Filtrar mensajes según buscador interno
              let filtered = messages
              if (chatSearchFilter === 'files') {
                filtered = filtered.filter(m => m.type === 'file')
              }
              if (chatSearchQuery.trim()) {
                const q = chatSearchQuery.toLowerCase()
                filtered = filtered.filter(m =>
                  (m.content && m.content.toLowerCase().includes(q)) ||
                  (m.file_name && m.file_name.toLowerCase().includes(q))
                )
              }

              if (filtered.length === 0 && (chatSearchQuery.trim() || chatSearchFilter === 'files')) {
                return (
                  <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-3)', fontSize: 13 }}>
                    🔍 No se encontraron coincidencias en esta conversación.
                  </div>
                )
              }

              let lastDayLabel = null

              return filtered.map(m => {
                const dayLabel = getDayGroupLabel(m.created_at)
                const showDaySeparator = dayLabel !== lastDayLabel
                lastDayLabel = dayLabel

                const isMe = m.sender.id === user?.id
                const canDelete = (Date.now() - new Date(m.created_at).getTime()) < 60000
                const isMatched = chatSearchQuery.trim() && (
                  (m.content && m.content.toLowerCase().includes(chatSearchQuery.toLowerCase())) ||
                  (m.file_name && m.file_name.toLowerCase().includes(chatSearchQuery.toLowerCase()))
                )

                return (
                  <div key={m.id} style={{ display: 'flex', flexDirection: 'column' }}>
                    {/* Separador cronológico agrupado por días */}
                    {showDaySeparator && (
                      <div style={{ display: 'flex', justifyContent: 'center', margin: '14px 0 8px' }}>
                        <span style={{
                          background: 'rgba(22, 21, 15, 0.85)', border: '0.5px solid var(--border)',
                          color: 'var(--text-2)', borderRadius: 20, padding: '3px 14px',
                          fontSize: 11, fontWeight: 500, letterSpacing: '.03em',
                          boxShadow: '0 2px 6px rgba(0,0,0,0.15)'
                        }}>
                          {dayLabel}
                        </span>
                      </div>
                    )}

                    {m.type === 'system' ? (
                      <div style={{ display: 'flex', justifyContent: 'center', margin: '8px 0' }}>
                        <div style={{ background: 'rgba(201,168,76,0.10)', border: '0.5px solid rgba(201,168,76,0.25)', color: 'var(--text-2)', borderRadius: 20, padding: '6px 18px', fontSize: 12, textAlign: 'center', maxWidth: '85%', lineHeight: 1.5 }}>
                          🏷️ {m.content}
                        </div>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', justifyContent: isMe ? 'flex-end' : 'flex-start', gap: 8, alignItems: 'flex-end', margin: '2px 0' }}>
                        {!isMe && <Avatar user={m.sender} size={26} />}
                        <div style={{
                          maxWidth: '68%',
                          outline: isMatched ? '2px solid var(--gold)' : 'none',
                          outlineOffset: 2, borderRadius: 12
                        }}>
                          {!isMe && <div style={{ fontSize: 10, color: 'var(--text-3)', marginBottom: 2 }}>{m.sender.username}</div>}
                          {m.type === 'file'
                            ? <SharedFileMessage msg={m} isMe={isMe} />
                            : <div style={{ background: isMe ? prefs.msg_color : 'var(--card)', color: isMe ? '#0E0D0B' : 'var(--text)', borderRadius: isMe ? '12px 12px 2px 12px' : '12px 12px 12px 2px', padding: '8px 12px', fontSize: 13, lineHeight: 1.5, wordBreak: 'break-word' }}>
                                {m.content}
                              </div>
                          }
                          <div style={{ fontSize: 10, color: 'var(--text-3)', marginTop: 2, textAlign: isMe ? 'right' : 'left', display: 'flex', alignItems: 'center', gap: 4, justifyContent: isMe ? 'flex-end' : 'flex-start' }}>
                            {formatDate(m.created_at)}
                            {isMe && canDelete && (
                              <button onClick={() => deleteMessage(m.id, m.created_at)} style={{ background: 'none', border: 'none', color: 'var(--text-3)', cursor: 'pointer', padding: 0 }} title="Eliminar mensaje">
                                <IconTrash size={11} />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })
            })()}
            <div ref={messagesEndRef} />
          </div>

          {/* Emoji picker */}
          {showEmoji && (
            <div style={{ position: 'absolute', bottom: 70, right: 16, zIndex: 50 }}>
              <EmojiPicker emojiStyle="native" onEmojiClick={e => setNewMsg(p => p + e.emoji)} theme="dark" height={380} width={300} />
            </div>
          )}

          {/* Menú de archivos */}
          {showFileMenu && (
            <div style={{ position: 'absolute', bottom: 70, left: 60, zIndex: 50, background: 'var(--panel)', border: '.5px solid var(--border)', borderRadius: 'var(--r-lg)', padding: '8px', display: 'flex', flexDirection: 'column', gap: 4, minWidth: 200 }}>
              <button onClick={() => { fileInputRef.current.click(); setShowFileMenu(false) }}
                style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', background: 'none', border: 'none', color: 'var(--text)', cursor: 'pointer', borderRadius: 'var(--r)', fontSize: 13, textAlign: 'left' }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--hover)'}
                onMouseLeave={e => e.currentTarget.style.background = 'none'}>
                <IconFile size={16} color="var(--gold)" /> Archivo del dispositivo
              </button>
              <button onClick={() => { openAppFiles(); setShowFileMenu(false) }}
                style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', background: 'none', border: 'none', color: 'var(--text)', cursor: 'pointer', borderRadius: 'var(--r)', fontSize: 13, textAlign: 'left' }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--hover)'}
                onMouseLeave={e => e.currentTarget.style.background = 'none'}>
                <IconPaperclip size={16} color="var(--gold)" /> Archivo del baúl
              </button>
              <button onClick={() => { openCamera('photo'); setShowFileMenu(false) }}
                style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', background: 'none', border: 'none', color: 'var(--text)', cursor: 'pointer', borderRadius: 'var(--r)', fontSize: 13, textAlign: 'left' }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--hover)'}
                onMouseLeave={e => e.currentTarget.style.background = 'none'}>
                <IconCamera size={16} color="var(--gold)" /> Cámara / Video
              </button>
            </div>
          )}

          {/* Lista de archivos del baúl */}
          {showAppFiles && (
            <div style={{ position: 'absolute', bottom: 70, left: 16, right: 16, zIndex: 50, background: 'var(--panel)', border: '.5px solid var(--border)', borderRadius: 'var(--r-lg)', padding: '1rem', maxHeight: 240, overflowY: 'auto' }}>
              <div style={{ fontSize: 12, color: 'var(--text-2)', marginBottom: 10, fontWeight: 500, display: 'flex', justifyContent: 'space-between' }}>
                Archivos del baúl
                <button onClick={() => setShowAppFiles(false)} style={{ background: 'none', border: 'none', color: 'var(--text-3)', cursor: 'pointer' }}><IconX size={14} /></button>
              </div>
              {myFiles.length === 0
                ? <p style={{ fontSize: 12, color: 'var(--text-3)' }}>No tienes archivos.</p>
                : myFiles.map(f => (
                  <div key={f.id} onClick={() => shareAppFile(f.id)}
                    style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 8px', borderRadius: 'var(--r)', cursor: 'pointer' }}
                    onMouseEnter={e => e.currentTarget.style.background = 'var(--hover)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                    <span style={{ fontSize: 18 }}>{FILE_ICONS[f.category] || '📄'}</span>
                    <span style={{ fontSize: 12, color: 'var(--text)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.original_name}</span>
                  </div>
                ))
              }
            </div>
          )}

          {/* Panel de preferencias */}
          {showPrefs && (
            <div style={{ position: 'absolute', top: 60, right: 16, zIndex: 50, background: 'var(--panel)', border: '.5px solid var(--border)', borderRadius: 'var(--r-lg)', padding: '1.25rem', width: 260, boxShadow: '0 8px 32px rgba(0,0,0,.3)' }}>
              <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--text)', marginBottom: 12 }}>⚙️ Personalizar chat</div>

              <div style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 11, color: 'var(--text-3)', marginBottom: 6 }}>FONDO DEL CHAT</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {['#0E0D0B','#1a1a2e','#0f2027','#1a0a0a','#0a1a0a','#1a1500','#2d1b69','#1a0533','#C9A84C','#378ADD','#1D9E75','#D4537E','#7F77DD','#E8853D','#E24B4A','#00b09b'].map(c => (
                    <div key={c} onClick={() => setPrefs(p => ({ ...p, bg_color: c }))}
                      style={{ width: 26, height: 26, borderRadius: 6, background: c, cursor: 'pointer',
                               border: prefs.bg_color === c ? '2px solid var(--gold)' : '2px solid transparent' }} />
                  ))}
                  <input type="color" value={prefs.bg_color} onChange={e => setPrefs(p => ({ ...p, bg_color: e.target.value }))}
                    style={{ width: 26, height: 26, borderRadius: 6, border: 'none', cursor: 'pointer', padding: 0 }} title="Color personalizado" />
                </div>
              </div>

              <div style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 11, color: 'var(--text-3)', marginBottom: 6 }}>COLOR DE MIS MENSAJES</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {['#C9A84C','#378ADD','#1D9E75','#D4537E','#7F77DD','#E8853D','#E24B4A','#00b09b'].map(c => (
                    <div key={c} onClick={() => setPrefs(p => ({ ...p, msg_color: c }))}
                      style={{ width: 26, height: 26, borderRadius: 6, background: c, cursor: 'pointer',
                               border: prefs.msg_color === c ? '2px solid white' : '2px solid transparent' }} />
                  ))}
                  <input type="color" value={prefs.msg_color} onChange={e => setPrefs(p => ({ ...p, msg_color: e.target.value }))}
                    style={{ width: 26, height: 26, borderRadius: 6, border: 'none', cursor: 'pointer', padding: 0 }} title="Color personalizado" />
                </div>
              </div>

              <div style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 11, color: 'var(--text-3)', marginBottom: 6 }}>APODO (visible para ambos)</div>
                <input value={prefs.nickname || ''} onChange={e => setPrefs(p => ({ ...p, nickname: e.target.value }))}
                  placeholder="Escribe un apodo..."
                  style={{ width: '100%', background: 'var(--card)', border: '.5px solid var(--border)', borderRadius: 'var(--r)', padding: '7px 10px', color: 'var(--text)', fontSize: 12, outline: 'none' }} />
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn-ghost" style={{ flex: 1, fontSize: 12, padding: '7px' }} onClick={() => setShowPrefs(false)}>Cancelar</button>
                <button className="btn-primary" style={{ flex: 1, fontSize: 12, padding: '7px', justifyContent: 'center' }} onClick={savePrefs}>Guardar</button>
              </div>
            </div>
          )}

          {/* Input */}
          <div style={{ padding: '10px 14px', borderTop: '.5px solid var(--border)', background: 'var(--panel)' }}>
            {recording ? (
              // Modo grabación
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <button onClick={cancelRecording}
                  style={{ background: 'none', border: 'none', color: 'var(--text-3)', cursor: 'pointer', padding: 6 }}>
                  <IconX size={20} />
                </button>
                <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 10, background: 'var(--card)', borderRadius: 'var(--r)', padding: '8px 14px' }}>
                  <span style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--danger)', animation: 'pulse 1s infinite', flexShrink: 0 }} />
                  <span style={{ fontSize: 13, color: 'var(--text)', flex: 1 }}>Grabando nota de voz...</span>
                  <span style={{ fontSize: 13, color: 'var(--danger)', fontWeight: 500, minWidth: 40 }}>{formatRecordingTime(recordingTime)}</span>
                </div>
                <button onClick={stopRecording}
                  style={{ background: 'var(--gold)', border: 'none', borderRadius: '50%', width: 38, height: 38, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#0E0D0B', flexShrink: 0 }}>
                  <IconSend size={16} />
                </button>
              </div>
            ) : (
              // Modo normal
              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
                <button onClick={() => { setShowEmoji(!showEmoji); setShowFileMenu(false); setShowAppFiles(false) }}
                  style={{ background: 'none', border: 'none', color: showEmoji ? 'var(--gold)' : 'var(--text-3)', cursor: 'pointer', padding: 6, flexShrink: 0 }}>
                  <IconMoodSmile size={20} />
                </button>
                <button onClick={() => { setShowFileMenu(!showFileMenu); setShowEmoji(false); setShowAppFiles(false) }}
                  style={{ background: 'none', border: 'none', color: showFileMenu ? 'var(--gold)' : 'var(--text-3)', cursor: 'pointer', padding: 6, flexShrink: 0 }}>
                  <IconPaperclip size={20} />
                </button>
                <textarea value={newMsg} onChange={e => setNewMsg(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() } }}
                  placeholder="Escribe un mensaje... (Enter para enviar)"
                  style={{ flex: 1, background: 'var(--card)', border: '.5px solid var(--border)', borderRadius: 'var(--r)', padding: '9px 12px', color: 'var(--text)', fontSize: 13, resize: 'none', outline: 'none', minHeight: 40, maxHeight: 120, lineHeight: 1.5, fontFamily: 'DM Sans' }}
                  rows={1} />
                {newMsg.trim() ? (
                  <button className="btn-primary" style={{ padding: '9px 14px', flexShrink: 0 }} onClick={() => sendMessage()}>
                    <IconSend size={15} />
                  </button>
                ) : (
                  <button onMouseDown={startRecording} onTouchStart={startRecording}
                    style={{ background: 'none', border: 'none', color: 'var(--text-3)', cursor: 'pointer', padding: 6, flexShrink: 0 }}
                    title="Mantén para grabar nota de voz">
                    <IconMicrophone size={20} />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Modal de cámara */}
          {showCamera && (
            <div style={{ position: 'absolute', inset: 0, zIndex: 100, background: 'rgba(0,0,0,0.92)', display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', flexShrink: 0 }}>
                <div style={{ display: 'flex', gap: 6 }}>
                  {['photo','video'].map(m => (
                    <button key={m} onClick={() => { if (!videoRecording) { closeCamera(); setTimeout(() => openCamera(m), 100) } }}
                      style={{ padding: '5px 16px', borderRadius: 20, border: 'none', cursor: videoRecording ? 'not-allowed' : 'pointer', fontSize: 12, fontWeight: 500,
                               background: cameraMode === m ? 'var(--gold)' : 'rgba(255,255,255,0.1)',
                               color: cameraMode === m ? '#0E0D0B' : 'rgba(255,255,255,0.7)' }}>
                      {m === 'photo' ? '📷 Foto' : '🎥 Video'}
                    </button>
                  ))}
                </div>
                <button onClick={closeCamera}
                  style={{ background: 'rgba(255,255,255,0.1)', border: 'none', borderRadius: '50%', width: 34, height: 34, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'white' }}>
                  <IconX size={18} />
                </button>
              </div>

              <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', position: 'relative' }}>
                <video ref={videoRef} autoPlay playsInline muted
                  style={{ maxWidth: '100%', maxHeight: '100%', borderRadius: 12, objectFit: 'cover' }} />
                <canvas ref={canvasRef} style={{ display: 'none' }} />
                {videoRecording && (
                  <div style={{ position: 'absolute', top: 14, left: '50%', transform: 'translateX(-50%)', display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(0,0,0,0.6)', borderRadius: 20, padding: '6px 14px' }}>
                    <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#e74c3c', animation: 'pulse 1s infinite', flexShrink: 0 }} />
                    <span style={{ fontSize: 13, color: 'white', fontWeight: 500 }}>{formatRecordingTime(videoTime)}</span>
                  </div>
                )}
              </div>

              <div style={{ padding: '20px 24px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 24, flexShrink: 0 }}>
                {cameraMode === 'photo' ? (
                  <button onClick={takePhoto}
                    style={{ width: 64, height: 64, borderRadius: '50%', background: 'white', border: '4px solid rgba(255,255,255,0.3)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24 }}>
                    📷
                  </button>
                ) : !videoRecording ? (
                  <button onClick={startVideoRecording}
                    style={{ width: 64, height: 64, borderRadius: '50%', background: '#e74c3c', border: '4px solid rgba(231,76,60,0.3)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24 }}>
                    ⏺
                  </button>
                ) : (
                  <button onClick={stopVideoRecording}
                    style={{ width: 64, height: 64, borderRadius: '50%', background: '#e74c3c', border: '4px solid rgba(231,76,60,0.3)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <div style={{ width: 22, height: 22, borderRadius: 4, background: 'white' }} />
                  </button>
                )}
              </div>
            </div>
          )}

        </div>
      ) : (
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 12, color: 'var(--text-3)' }}>
          <span style={{ fontSize: 48 }}>💬</span>
          <p style={{ fontSize: 14 }}>Selecciona una conversación para comenzar</p>
        </div>
      )}

      {/* Panel de perfil */}
      {showProfile && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 200, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          onClick={() => setShowProfile(false)}>
          <div style={{ width: 340, background: 'var(--panel)', borderRadius: 16, border: '.5px solid var(--border)',
                        boxShadow: '0 24px 60px rgba(0,0,0,.5)', overflow: 'hidden' }}
            onClick={e => e.stopPropagation()}>

            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '12px 12px 0' }}>
              <button onClick={() => setShowProfile(false)}
                style={{ background: 'none', border: 'none', color: 'var(--text-3)', cursor: 'pointer' }}>
                <IconX size={18} />
              </button>
            </div>

            {profileLoading ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-3)' }}>Cargando...</div>
            ) : profileData ? (
              <div style={{ padding: '0 20px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                {/* Avatar y nombre */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                  <Avatar user={profileData} size={72} />
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 17, fontWeight: 600, color: 'var(--text)' }}>
                      {profileData.first_name ? `${profileData.first_name} ${profileData.last_name || ''}`.trim() : profileData.username}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-3)' }}>@{profileData.username}</div>
                    {profileData.status && (
                      <div style={{ fontSize: 12, color: 'var(--gold)', marginTop: 4 }}>
                        {profileData.status === 'disponible' ? '🟢' : profileData.status === 'ocupado' ? '🔴' : profileData.status === 'ausente' ? '🟡' : '⛔'} {profileData.status}
                      </div>
                    )}
                  </div>
                </div>

                {/* Bio */}
                {profileData.bio && (
                  <div style={{ fontSize: 13, color: 'var(--text-2)', textAlign: 'center', fontStyle: 'italic', padding: '0 8px' }}>
                    "{profileData.bio}"
                  </div>
                )}

                {/* Info */}
                {(profileData.email || profileData.phone || profileData.age || profileData.gender || profileData.city) && (
                  <div style={{ background: 'var(--card)', borderRadius: 10, padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {profileData.email    && <InfoRow icon="✉️" value={profileData.email} />}
                    {profileData.phone    && <InfoRow icon="📞" value={profileData.phone} />}
                    {profileData.age      && <InfoRow icon="🎂" value={`${profileData.age} años`} />}
                    {profileData.gender   && <InfoRow icon="👤" value={profileData.gender} />}
                    {(profileData.city || profileData.country) && <InfoRow icon="📍" value={[profileData.city, profileData.country].filter(Boolean).join(', ')} />}
                  </div>
                )}

                {/* Redes sociales */}
                {profileData.social_links && (() => {
                  try {
                    const links = JSON.parse(profileData.social_links)
                    const entries = Object.entries(links).filter(([, v]) => v)
                    if (!entries.length) return null
                    const icons = { instagram: '📸', twitter: '🐦', facebook: '📘', linkedin: '💼', github: '💻', website: '🌐' }
                    return (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
                        {entries.map(([k, v]) => (
                          <a key={k} href={v} target="_blank" rel="noreferrer"
                            style={{ fontSize: 12, color: 'var(--gold)', textDecoration: 'none', background: 'var(--card)', padding: '4px 10px', borderRadius: 20 }}>
                            {icons[k] || '🔗'} {k}
                          </a>
                        ))}
                      </div>
                    )
                  } catch { return null }
                })()}
              </div>
            ) : (
              <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-3)' }}>No se pudo cargar el perfil.</div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function InfoRow({ icon, value }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--text-2)' }}>
      <span>{icon}</span>
      <span>{value}</span>
    </div>
  )
}
