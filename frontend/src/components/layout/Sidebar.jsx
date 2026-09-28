import { NavLink } from 'react-router-dom'
import { useState, useEffect } from 'react'
import {
  IconLayoutDashboard, IconBolt, IconPhoto, IconVideo,
  IconMusic, IconFileDescription, IconNote, IconSettings,
  IconLogout, IconTrash, IconMessages
} from '@tabler/icons-react'
import { useAuthStore } from '../../store'
import styles from './Sidebar.module.css'

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

const NAV = [
  { label: 'Principal', items: [
    { to: '/dashboard',          icon: IconLayoutDashboard, label: 'Inicio' },
    { to: '/dashboard/quick',    icon: IconBolt,            label: 'Acceso rápido' },
    { to: '/dashboard/messages', icon: IconMessages,        label: 'Mensajes' },
  ]},
  { label: 'Archivos', items: [
    { to: '/dashboard/images',   icon: IconPhoto,           label: 'Imágenes' },
    { to: '/dashboard/videos',   icon: IconVideo,           label: 'Videos' },
    { to: '/dashboard/audio',    icon: IconMusic,           label: 'Audios' },
    { to: '/dashboard/docs',     icon: IconFileDescription, label: 'Documentos' },
    { to: '/dashboard/notes',    icon: IconNote,            label: 'Notas' },
    { to: '/dashboard/trash',    icon: IconTrash,           label: 'Papelera' },
  ]},
  { label: 'Cuenta', items: [
    { to: '/dashboard/settings', icon: IconSettings, label: 'Ajustes' },
  ]},
]

export default function Sidebar() {
  const { user, logout } = useAuthStore()
  const [avatarSrc, setAvatarSrc] = useState(null)
  const initials = user?.username?.slice(0, 2).toUpperCase() || 'U'

  useEffect(() => {
    if (!user?.avatar_path) { setAvatarSrc(null); return }
    const token = localStorage.getItem('access_token')
    fetch(`${API_URL}/users/me/avatar`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.ok ? r.blob() : null)
      .then(blob => blob ? setAvatarSrc(URL.createObjectURL(blob)) : setAvatarSrc(null))
      .catch(() => setAvatarSrc(null))
  }, [user?.avatar_path])

  return (
    <aside className={styles.sidebar}>
      <div className={styles.logo}>
        <span className="serif">Baúl Privado</span>
        <small>🔐 Sesión activa</small>
      </div>

      <nav className={styles.nav}>
        {NAV.map((section) => (
          <div key={section.label} className={styles.section}>
            <div className={styles.sectionLabel}>{section.label}</div>
            {section.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/dashboard'}
                className={({ isActive }) =>
                  `${styles.item} ${isActive ? styles.active : ''}`
                }
              >
                <item.icon size={17} />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      <div className={styles.bottom}>
        {avatarSrc ? (
          <img src={avatarSrc} alt="avatar"
            style={{ width: 32, height: 32, borderRadius: '50%', objectFit: 'cover',
                     border: '1.5px solid var(--gold-dim)', flexShrink: 0 }} />
        ) : (
          <div className={styles.avatar}>{initials}</div>
        )}
        <div className={styles.userInfo}>
          <div className={styles.name}>
            {user?.first_name ? `${user.first_name} ${user.last_name || ''}`.trim() : user?.username}
          </div>
          <div className={styles.role}>{user?.email}</div>
        </div>
        <button className={styles.logout} onClick={logout} title="Cerrar sesión">
          <IconLogout size={17} />
        </button>
      </div>
    </aside>
  )
}
