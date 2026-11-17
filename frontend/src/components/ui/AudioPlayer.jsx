import { useState, useRef, useEffect } from 'react'
import { IconPlayerPlay, IconPlayerPause, IconVolume } from '@tabler/icons-react'

export default function AudioPlayer({ src, fileName, isMe = false, accentColor = 'var(--gold)' }) {
  const audioRef = useRef(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [playbackRate, setPlaybackRate] = useState(1)

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    const handleLoadedMetadata = () => {
      if (audio.duration && !isNaN(audio.duration)) {
        setDuration(audio.duration)
      }
    }

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime)
    }

    const handleEnded = () => {
      setIsPlaying(false)
      setCurrentTime(0)
    }

    audio.addEventListener('loadedmetadata', handleLoadedMetadata)
    audio.addEventListener('timeupdate', handleTimeUpdate)
    audio.addEventListener('ended', handleEnded)

    return () => {
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata)
      audio.removeEventListener('timeupdate', handleTimeUpdate)
      audio.removeEventListener('ended', handleEnded)
    }
  }, [src])

  const togglePlay = () => {
    const audio = audioRef.current
    if (!audio) return
    if (isPlaying) {
      audio.pause()
      setIsPlaying(false)
    } else {
      audio.play().then(() => setIsPlaying(true)).catch(() => {})
    }
  }

  const handleSeek = (e) => {
    const audio = audioRef.current
    if (!audio || !duration) return
    const rect = e.currentTarget.getBoundingClientRect()
    const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    audio.currentTime = pos * duration
    setCurrentTime(audio.currentTime)
  }

  const cycleSpeed = () => {
    const audio = audioRef.current
    if (!audio) return
    const speeds = [1, 1.5, 2]
    const nextIdx = (speeds.indexOf(playbackRate) + 1) % speeds.length
    const nextSpeed = speeds[nextIdx]
    audio.playbackRate = nextSpeed
    setPlaybackRate(nextSpeed)
  }

  const formatTime = (secs) => {
    if (!secs || isNaN(secs)) return '0:00'
    const m = Math.floor(secs / 60)
    const s = Math.floor(secs % 60)
    return `${m}:${s < 10 ? '0' : ''}${s}`
  }

  const progressPct = duration > 0 ? (currentTime / duration) * 100 : 0

  // Barras de visualización de ondas de sonido estilizadas
  const waveHeights = [20, 45, 75, 50, 90, 60, 40, 80, 100, 70, 50, 85, 65, 40, 95, 60, 45, 80, 55, 30]

  const textColor = isMe ? '#0E0D0B' : 'var(--text)'
  const subTextColor = isMe ? 'rgba(14, 13, 11, 0.7)' : 'var(--text-3)'
  const btnBg = isMe ? 'rgba(0,0,0,0.2)' : 'rgba(201,168,76,0.15)'
  const btnColor = isMe ? '#0E0D0B' : 'var(--gold)'

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', gap: 6,
      minWidth: 230, maxWidth: 300, padding: '4px 2px'
    }}>
      <audio ref={audioRef} src={src} preload="metadata" />

      {fileName && (
        <div style={{
          fontSize: 11, fontWeight: 500, color: textColor,
          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
        }}>
          {fileName}
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {/* Botón Play / Pause */}
        <button
          onClick={togglePlay}
          style={{
            width: 36, height: 36, borderRadius: '50%',
            background: btnBg, border: 'none', color: btnColor,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', flexShrink: 0, transition: 'transform 0.15s, opacity 0.15s'
          }}
          title={isPlaying ? 'Pausar' : 'Reproducir'}
        >
          {isPlaying ? <IconPlayerPause size={18} /> : <IconPlayerPlay size={18} style={{ marginLeft: 2 }} />}
        </button>

        {/* Pista de progreso interactiva con onda de audio visual */}
        <div
          onClick={handleSeek}
          style={{
            flex: 1, height: 32, display: 'flex', alignItems: 'center',
            gap: 2, cursor: 'pointer', position: 'relative', userSelect: 'none'
          }}
          title="Haz clic para avanzar o retroceder"
        >
          {waveHeights.map((h, i) => {
            const barPos = (i / waveHeights.length) * 100
            const isPlayed = barPos <= progressPct
            const activeHeight = isPlaying ? Math.max(15, (h * (0.6 + Math.random() * 0.4))) : h
            return (
              <div
                key={i}
                style={{
                  flex: 1,
                  height: `${activeHeight}%`,
                  borderRadius: 2,
                  background: isPlayed
                    ? (isMe ? '#0E0D0B' : 'var(--gold)')
                    : (isMe ? 'rgba(0,0,0,0.25)' : 'var(--hover)'),
                  transition: 'height 0.15s ease, background 0.1s ease'
                }}
              />
            )
          })}
        </div>

        {/* Botón de velocidad 1x / 1.5x / 2x */}
        <button
          onClick={cycleSpeed}
          style={{
            background: btnBg, border: 'none', borderRadius: 10,
            padding: '2px 6px', fontSize: 10, fontWeight: 700,
            color: btnColor, cursor: 'pointer', flexShrink: 0
          }}
          title="Cambiar velocidad de reproducción"
        >
          {playbackRate}x
        </button>
      </div>

      {/* Temporizadores */}
      <div style={{
        display: 'flex', justifyContent: 'space-between',
        fontSize: 10, color: subTextColor, paddingLeft: 46, paddingRight: 4
      }}>
        <span>{formatTime(currentTime)}</span>
        <span>{formatTime(duration)}</span>
      </div>
    </div>
  )
}
