import { useState, useRef, useEffect } from 'react'
import { useAuthStore } from '../store'
import { usersAPI } from '../services/api'
import Toast from '../components/ui/Toast'
import { applyAccentColor, applyFontSize, applyTheme, applyUserAppearance } from '../utils/theme'
import styles from './Dashboard.module.css'

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'
const ACCENTS = ['#C9A84C', '#378ADD', '#1D9E75', '#D4537E', '#7F77DD', '#E8853D', '#E24B4A']
const FONT_SIZES = [{ v: 'small', l: 'Pequeña' }, { v: 'medium', l: 'Normal' }, { v: 'large', l: 'Grande' }]

export default function SettingsPage() {
  const { user, updateUser } = useAuthStore()
  const fileRef = useRef()
  const [toast, setToast] = useState(null)
  const [avatarSrc, setAvatarSrc] = useState(null)

  const [form, setForm] = useState({
    first_name:     user?.first_name     || '',
    last_name:      user?.last_name      || '',
    email:          user?.email          || '',
    age:            user?.age            || '',
    gender:         user?.gender         || '',
    city:           user?.city           || '',
    country:        user?.country        || '',
    phone:          user?.phone          || '',
    recovery_email: user?.recovery_email || '',
    accent_color:        user?.accent_color        || '#C9A84C',
    theme:               user?.theme               || 'dark',
    font_size:           user?.font_size            || 'medium',
    trash_days:          user?.trash_days           || 7,
    visible_en_busqueda: user?.visible_en_busqueda  ?? false,
    bio:                 user?.bio                  || '',
    status:              user?.status               || '',
    social_links:        (() => { try { return JSON.parse(user?.social_links || '{}') } catch { return {} } })(),
  })

  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '', confirm: '' })
  const [accountAction, setAccountAction] = useState(null)       // 'disable' | 'delete' | null
  const [accountCode, setAccountCode]     = useState('')
  const [accountStep, setAccountStep]     = useState('idle')     // 'idle' | 'awaiting_code' | 'loading'
  const [activityLogs, setActivityLogs]   = useState([])
  const [loadingLogs, setLoadingLogs]     = useState(false)

  const loadActivity = async () => {
    setLoadingLogs(true)
    try {
      const { data } = await usersAPI.getActivity(30)
      setActivityLogs(Array.isArray(data) ? data : [])
    } catch {
      setActivityLogs([])
    } finally {
      setLoadingLogs(false)
    }
  }

  useEffect(() => { loadActivity() }, [])

  // Cargar avatar como blob
  useEffect(() => {
    if (!user?.avatar_path) { setAvatarSrc(null); return }
    const token = localStorage.getItem('access_token')
    fetch(`${API_URL}/users/me/avatar`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(r => r.ok ? r.blob() : null)
      .then(blob => blob ? setAvatarSrc(URL.createObjectURL(blob)) : setAvatarSrc(null))
      .catch(() => setAvatarSrc(null))
  }, [user?.avatar_path])

  const flash = (msg, type = 'success') => setToast({ msg, type })

  const saveProfile = async () => {
    try {
      const payload = {
        first_name:          form.first_name,
        last_name:           form.last_name,
        email:               form.email?.trim() || undefined,
        age:                 form.age ? parseInt(form.age) : null,
        gender:              form.gender,
        city:                form.city,
        country:             form.country,
        phone:               form.phone,
        recovery_email:      form.recovery_email?.trim() || null,
        accent_color:        form.accent_color,
        theme:               form.theme,
        font_size:           form.font_size,
        trash_days:          form.trash_days,
        visible_en_busqueda: form.visible_en_busqueda,
        bio:                 form.bio,
        status:              form.status,
        social_links:        JSON.stringify(form.social_links),
      }
      Object.keys(payload).forEach(k => payload[k] === undefined && delete payload[k])

      const { data } = await usersAPI.updateProfile(payload)
      updateUser(data)
      applyUserAppearance(data)
      flash('Cambios guardados correctamente.')
    } catch (e) {
      const detail = e.response?.data?.detail
      const msg = Array.isArray(detail)
        ? detail[0]?.msg || 'Error al guardar.'
        : (typeof detail === 'string' ? detail : 'Error al guardar.')
      flash(msg, 'error')
    }
  }

  const resetAppearance = async () => {
    const defaults = { theme: 'dark', accent_color: '#C9A84C', font_size: 'medium', trash_days: 7 }
    setForm(p => ({ ...p, ...defaults }))
    applyUserAppearance(defaults)
    try {
      const { data } = await usersAPI.updateProfile(defaults)
      updateUser(data)
      flash('Apariencia restablecida.')
    } catch {
      flash('Error al restablecer apariencia.', 'error')
    }
  }

  const handleClearActivity = async () => {
    try {
      await usersAPI.clearActivity()
      setActivityLogs([])
      flash('Historial de actividad vaciado.')
    } catch {
      flash('Error al limpiar historial.', 'error')
    }
  }

  const handleAvatarChange = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    if (file.size > 10 * 1024 * 1024) {
      flash('La imagen no puede superar 10 MB.', 'error')
      return
    }
    const prevAvatar = avatarSrc
    // Preview inmediato
    setAvatarSrc(URL.createObjectURL(file))
    try {
      const { data } = await usersAPI.uploadAvatar(file)
      updateUser(data)
      flash('Foto de perfil actualizada.')
    } catch (err) {
      setAvatarSrc(prevAvatar)
      const detail = err.response?.data?.detail
      flash(typeof detail === 'string' ? detail : 'Error al subir la foto.', 'error')
    }
  }

  const changePassword = async () => {
    if (pwForm.new_password !== pwForm.confirm) {
      flash('Las contraseñas no coinciden.', 'error'); return
    }
    try {
      await usersAPI.changePassword({ current_password: pwForm.current_password, new_password: pwForm.new_password })
      setPwForm({ current_password: '', new_password: '', confirm: '' })
      flash('Contraseña actualizada correctamente.')
    } catch (e) {
      const detail = e.response?.data?.detail
      const msg = Array.isArray(detail)
        ? detail[0]?.msg || 'Error al cambiar contraseña.'
        : (typeof detail === 'string' ? detail : 'Error al cambiar contraseña.')
      flash(msg, 'error')
  }
  }

  const [privacy, setPrivacy] = useState(() => {
    try { return JSON.parse(user?.privacy_settings || '{}') } catch { return {} }
  })
  const privDefaults = {
    show_email: 'friends', show_phone: 'nobody', show_age: 'everyone',
    show_gender: 'everyone', show_location: 'everyone', show_bio: 'everyone',
    show_social_links: 'everyone', show_status: 'everyone',
  }
  const priv = { ...privDefaults, ...privacy }

  const savePrivacy = async () => {
    try {
      const { data } = await usersAPI.updateProfile({ privacy_settings: JSON.stringify({ ...privDefaults, ...privacy }) })
      updateUser(data)
      flash('Privacidad guardada.')
    } catch { flash('Error al guardar privacidad.', 'error') }
  }

  const PrivacyRow = ({ label, field }) => (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 13 }}>
      <span style={{ color: 'var(--text-2)' }}>{label}</span>
      <select value={priv[field]} onChange={e => setPrivacy(p => ({ ...p, [field]: e.target.value }))}
        style={{ background: 'var(--card)', border: '.5px solid var(--border)', borderRadius: 6,
                 color: 'var(--text)', fontSize: 12, padding: '4px 8px', cursor: 'pointer' }}>
        <option value="everyone">Todos</option>
        <option value="friends">Solo amigos</option>
        <option value="nobody">Nadie</option>
      </select>
    </div>
  )

  const requestAccountAction = async (action) => {
    setAccountAction(action)
    setAccountStep('loading')
    setAccountCode('')
    try {
      const { data } = await usersAPI.requestAccountAction(action)
      flash(data.message)
      setAccountStep('awaiting_code')
    } catch (e) {
      flash(e.response?.data?.detail || 'Error al enviar el código.', 'error')
      setAccountStep('idle')
      setAccountAction(null)
    }
  }

  const confirmAccountAction = async () => {
    if (accountCode.length !== 6) { flash('El código debe tener 6 dígitos.', 'error'); return }
    setAccountStep('loading')
    try {
      const { data } = accountAction === 'disable'
        ? await usersAPI.confirmDisable(accountCode)
        : await usersAPI.confirmDelete(accountCode)
      flash(data.message)
      setTimeout(() => {
        localStorage.removeItem('access_token')
        localStorage.removeItem('refresh_token')
        window.location.href = import.meta.env.MODE === 'desktop' ? '#/login' : '/login'
      }, 2000)
    } catch (e) {
      flash(e.response?.data?.detail || 'Código incorrecto.', 'error')
      setAccountStep('awaiting_code')
    }
  }

  const initials = user?.username?.slice(0, 2).toUpperCase() || 'U'

  return (
    <div>
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      <h2 className={`${styles.pageTitle} serif`}>Ajustes</h2>

      <div style={{ maxWidth: 560, display: 'flex', flexDirection: 'column', gap: '1rem' }}>

        {/* Avatar + perfil */}
        <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div style={{ fontSize: 11, color: 'var(--text-3)', letterSpacing: '.08em', textTransform: 'uppercase' }}>Perfil</div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ position: 'relative', cursor: 'pointer' }} onClick={() => fileRef.current.click()}>
              {avatarSrc ? (
                <img src={avatarSrc} alt="avatar"
                  style={{ width: 64, height: 64, borderRadius: '50%', objectFit: 'cover',
                           border: '2px solid var(--gold-dim)' }} />
              ) : (
                <div style={{ width: 64, height: 64, borderRadius: '50%',
                              background: 'linear-gradient(135deg,var(--gold-dim),var(--gold))',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              fontSize: 22, fontWeight: 500, color: '#0E0D0B' }}>
                  {initials}
                </div>
              )}
              <div style={{ position: 'absolute', bottom: 0, right: 0,
                            background: 'var(--gold)', borderRadius: '50%',
                            width: 20, height: 20, display: 'flex', alignItems: 'center',
                            justifyContent: 'center', fontSize: 11 }}>✏️</div>
            </div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 500 }}>{user?.username}</div>
              <div style={{ fontSize: 12, color: 'var(--text-3)' }}>{user?.email}</div>
              <button style={{ fontSize: 11, color: 'var(--gold)', background: 'none', border: 'none', cursor: 'pointer', padding: 0, marginTop: 4 }}
                onClick={() => fileRef.current.click()}>Cambiar foto</button>
            </div>
            <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleAvatarChange} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="field"><label>Nombre</label><input value={form.first_name} onChange={e => setForm(p => ({ ...p, first_name: e.target.value }))} placeholder="Tu nombre" /></div>
            <div className="field"><label>Apellido</label><input value={form.last_name} onChange={e => setForm(p => ({ ...p, last_name: e.target.value }))} placeholder="Tu apellido" /></div>
          </div>

          <div className="field">
            <label>Biografía</label>
            <textarea value={form.bio} onChange={e => setForm(p => ({ ...p, bio: e.target.value }))}
              placeholder="Cuéntanos algo sobre ti..." maxLength={300}
              style={{ resize: 'vertical', minHeight: 72, fontSize: 13 }} />
            <span style={{ fontSize: 11, color: 'var(--text-3)', textAlign: 'right', display: 'block' }}>{form.bio.length}/300</span>
          </div>

          <div className="field">
            <label>Estado</label>
            <select value={form.status} onChange={e => setForm(p => ({ ...p, status: e.target.value }))}>
              <option value="">Sin estado</option>
              <option value="disponible">🟢 Disponible</option>
              <option value="ocupado">🔴 Ocupado</option>
              <option value="ausente">🟡 Ausente</option>
              <option value="no_molestar">⛔ No molestar</option>
            </select>
          </div>

          <div className="field"><label>Correo electrónico</label><input type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} /></div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="field">
              <label>Edad (mín. 15)</label>
              <input type="number" min="15" max="120" value={form.age} onChange={e => setForm(p => ({ ...p, age: e.target.value }))} />
            </div>
            <div className="field">
              <label>Género</label>
              <select value={form.gender} onChange={e => setForm(p => ({ ...p, gender: e.target.value }))}>
                <option value="">Seleccionar</option>
                <option>Masculino</option><option>Femenino</option><option>Otro</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="field"><label>Ciudad</label><input value={form.city} onChange={e => setForm(p => ({ ...p, city: e.target.value }))} /></div>
            <div className="field"><label>País</label><input value={form.country} onChange={e => setForm(p => ({ ...p, country: e.target.value }))} /></div>
          </div>

          <button className="btn-primary" onClick={saveProfile}>Guardar cambios</button>
        </div>

        {/* Contacto */}
        <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ fontSize: 11, color: 'var(--text-3)', letterSpacing: '.08em', textTransform: 'uppercase' }}>Contacto y recuperación</div>
          <div className="field"><label>Número de celular</label><input type="tel" value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} placeholder="+57 300 000 0000" /></div>
          <div className="field"><label>Correo de recuperación</label><input type="email" value={form.recovery_email} onChange={e => setForm(p => ({ ...p, recovery_email: e.target.value }))} placeholder="recuperacion@correo.com" /></div>
          <button className="btn-primary" onClick={saveProfile}>Guardar</button>
        </div>

        {/* Redes sociales */}
        <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ fontSize: 11, color: 'var(--text-3)', letterSpacing: '.08em', textTransform: 'uppercase' }}>Redes sociales</div>
          {[
            { key: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/usuario' },
            { key: 'twitter',   label: 'X / Twitter', placeholder: 'https://x.com/usuario' },
            { key: 'facebook',  label: 'Facebook', placeholder: 'https://facebook.com/usuario' },
            { key: 'linkedin',  label: 'LinkedIn', placeholder: 'https://linkedin.com/in/usuario' },
            { key: 'github',    label: 'GitHub', placeholder: 'https://github.com/usuario' },
            { key: 'website',   label: 'Sitio web', placeholder: 'https://mipagina.com' },
          ].map(({ key, label, placeholder }) => (
            <div className="field" key={key}>
              <label>{label}</label>
              <input value={form.social_links[key] || ''} placeholder={placeholder}
                onChange={e => setForm(p => ({ ...p, social_links: { ...p.social_links, [key]: e.target.value } }))} />
            </div>
          ))}
          <button className="btn-primary" onClick={saveProfile}>Guardar</button>
        </div>
        <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ fontSize: 11, color: 'var(--text-3)', letterSpacing: '.08em', textTransform: 'uppercase' }}>Apariencia</div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 13, color: 'var(--text-2)' }}>Tema</span>
            <div style={{ display: 'flex', gap: 6 }}>
              {[{ v: 'dark', l: 'Oscuro' }, { v: 'light', l: 'Claro' }].map(t => (
                <button key={t.v} onClick={() => {
                  setForm(p => ({ ...p, theme: t.v }))
                  applyTheme(t.v)
                  applyAccentColor(form.accent_color)
                }}
                  style={{ padding: '4px 12px', borderRadius: 6, border: '.5px solid var(--border)',
                           background: form.theme === t.v ? 'var(--gold)' : 'var(--card)',
                           color: form.theme === t.v ? '#0E0D0B' : 'var(--text-2)',
                           cursor: 'pointer', fontSize: 12 }}>
                  {t.l}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 13, color: 'var(--text-2)' }}>Color de acento</span>
            <div style={{ display: 'flex', gap: 8 }}>
              {ACCENTS.map(c => (
                <div key={c} onClick={() => { setForm(p => ({ ...p, accent_color: c })); applyAccentColor(c) }}
                  style={{ width: 22, height: 22, borderRadius: '50%', background: c, cursor: 'pointer',
                           border: form.accent_color === c ? '2px solid white' : '2px solid transparent' }} />
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 13, color: 'var(--text-2)' }}>Tamaño de fuente</span>
            <div style={{ display: 'flex', gap: 6 }}>
              {FONT_SIZES.map(f => (
                <button key={f.v} onClick={() => { setForm(p => ({ ...p, font_size: f.v })); applyFontSize(f.v) }}
                  style={{ padding: '4px 12px', borderRadius: 6, border: '.5px solid var(--border)',
                           background: form.font_size === f.v ? 'var(--gold)' : 'var(--card)',
                           color: form.font_size === f.v ? '#0E0D0B' : 'var(--text-2)',
                           cursor: 'pointer', fontSize: 12 }}>
                  {f.l}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 13, color: 'var(--text-2)' }}>Días en papelera</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="range" min="1" max="30" value={form.trash_days}
                onChange={e => setForm(p => ({ ...p, trash_days: parseInt(e.target.value) }))}
                style={{ width: 100, accentColor: 'var(--gold)' }} />
              <span style={{ fontSize: 13, color: 'var(--text)', minWidth: 50 }}>
                {form.trash_days} {form.trash_days === 1 ? 'día' : 'días'}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn-primary" style={{ flex: 1, justifyContent: 'center' }} onClick={saveProfile}>Aplicar apariencia</button>
            <button className="btn-ghost" onClick={resetAppearance}>Restablecer</button>
          </div>
        </div>

        {/* Contraseña */}
        <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ fontSize: 11, color: 'var(--text-3)', letterSpacing: '.08em', textTransform: 'uppercase' }}>Cambiar contraseña</div>
          <div className="field"><label>Contraseña actual</label><input type="password" value={pwForm.current_password} onChange={e => setPwForm(p => ({ ...p, current_password: e.target.value }))} /></div>
          <div className="field"><label>Nueva contraseña</label><input type="password" value={pwForm.new_password} onChange={e => setPwForm(p => ({ ...p, new_password: e.target.value }))} /></div>
          <div className="field"><label>Confirmar contraseña</label><input type="password" value={pwForm.confirm} onChange={e => setPwForm(p => ({ ...p, confirm: e.target.value }))} /></div>
          <button className="btn-primary" onClick={changePassword}>Actualizar contraseña</button>
        </div>

        {/* Privacidad */}
        <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ fontSize: 11, color: 'var(--text-3)', letterSpacing: '.08em', textTransform: 'uppercase' }}>Privacidad</div>

          {/* Toggle búsqueda */}
          <label style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }}>
            <div onClick={() => setForm(p => ({ ...p, visible_en_busqueda: !p.visible_en_busqueda }))}
              style={{ width: 38, height: 22, borderRadius: 11, transition: 'background .2s',
                background: form.visible_en_busqueda ? 'var(--gold)' : 'var(--border)',
                position: 'relative', flexShrink: 0, cursor: 'pointer' }}>
              <div style={{ position: 'absolute', top: 3, left: form.visible_en_busqueda ? 19 : 3,
                width: 16, height: 16, borderRadius: '50%',
                background: form.visible_en_busqueda ? '#0E0D0B' : 'var(--text-3)',
                transition: 'left .2s' }} />
            </div>
            <div>
              <div style={{ fontSize: 13, color: 'var(--text)', fontWeight: 500 }}>Aparecer en búsqueda</div>
              <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 2 }}>
                {form.visible_en_busqueda ? 'Otros usuarios pueden encontrarte.' : 'Tu perfil está oculto en búsquedas.'}
              </div>
            </div>
          </label>

          {/* Quién puede ver cada campo */}
          <div style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 4 }}>¿Quién puede ver tu información?</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <PrivacyRow label="Correo electrónico" field="show_email" />
            <PrivacyRow label="Número de teléfono" field="show_phone" />
            <PrivacyRow label="Edad" field="show_age" />
            <PrivacyRow label="Género" field="show_gender" />
            <PrivacyRow label="Ciudad y país" field="show_location" />
            <PrivacyRow label="Biografía" field="show_bio" />
            <PrivacyRow label="Redes sociales" field="show_social_links" />
            <PrivacyRow label="Estado" field="show_status" />
          </div>

          <button className="btn-primary" onClick={() => { saveProfile(); savePrivacy() }}>Guardar privacidad</button>
        </div>

        {/* Seguridad */}
        <div className="card" style={{ padding: '1.5rem' }}>
          <div style={{ fontSize: 11, color: 'var(--text-3)', letterSpacing: '.08em', textTransform: 'uppercase', marginBottom: 12 }}>Seguridad</div>
          {[
            { t: 'Cifrado Fernet (AES-128-CBC + HMAC-SHA256) activado', ok: true },
            { t: 'Sesión JWT activa', ok: Boolean(localStorage.getItem('access_token')) },
            { t: user?.is_verified ? 'Correo verificado' : 'Correo pendiente de verificación', ok: Boolean(user?.is_verified) },
            { t: 'Contraseña hasheada (bcrypt)', ok: true },
          ].map(({ t, ok }) => (
            <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--text-2)', marginBottom: 8 }}>
              <span style={{ color: ok ? 'var(--success)' : 'var(--gold)' }}>{ok ? '✓' : '•'}</span> {t}
            </div>
          ))}
        </div>

        {/* Historial de actividad */}
        <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ fontSize: 11, color: 'var(--text-3)', letterSpacing: '.08em', textTransform: 'uppercase' }}>
              Historial de actividad
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn-ghost" style={{ padding: '4px 10px', fontSize: 11 }} onClick={loadActivity}>
                Actualizar
              </button>
              {activityLogs.length > 0 && (
                <button className="btn-ghost" style={{ padding: '4px 10px', fontSize: 11, color: 'var(--danger)' }} onClick={handleClearActivity}>
                  Limpiar
                </button>
              )}
            </div>
          </div>

          {loadingLogs ? (
            <p style={{ fontSize: 12, color: 'var(--text-3)', margin: 0 }}>Cargando...</p>
          ) : activityLogs.length === 0 ? (
            <p style={{ fontSize: 12, color: 'var(--text-3)', margin: 0 }}>Sin registros recientes.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 220, overflowY: 'auto' }}>
              {activityLogs.map(log => (
                <div key={log.id} style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8,
                  padding: '7px 10px', borderRadius: 8, background: 'var(--panel)',
                  border: '.5px solid var(--border)', fontSize: 12
                }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {log.description}
                    </div>
                    <div style={{ color: 'var(--text-3)', fontSize: 11 }}>
                      {log.action}{log.ip_address ? ` · ${log.ip_address}` : ''}
                    </div>
                  </div>
                  <span style={{ color: 'var(--text-3)', fontSize: 11, flexShrink: 0 }}>
                    {new Date(log.created_at).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Cuenta */}
        <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ fontSize: 11, color: 'var(--text-3)', letterSpacing: '.08em', textTransform: 'uppercase' }}>Cuenta</div>

          {accountStep === 'idle' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <p style={{ fontSize: 12, color: 'var(--text-3)', margin: 0 }}>
                Se enviará un código de verificación a tu correo para confirmar cualquier acción sobre tu cuenta.
              </p>
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  onClick={() => requestAccountAction('disable')}
                  style={{ flex: 1, padding: '9px 0', borderRadius: 8, border: '1px solid var(--border)',
                           background: 'transparent', color: 'var(--text-2)', cursor: 'pointer', fontSize: 13 }}>
                  Deshabilitar cuenta
                </button>
                <button
                  onClick={() => requestAccountAction('delete')}
                  style={{ flex: 1, padding: '9px 0', borderRadius: 8, border: '1px solid #c0392b',
                           background: 'transparent', color: '#e74c3c', cursor: 'pointer', fontSize: 13, fontWeight: 500 }}>
                  Eliminar cuenta
                </button>
              </div>
            </div>
          )}

          {accountStep === 'loading' && (
            <p style={{ fontSize: 13, color: 'var(--text-3)', textAlign: 'center', margin: 0 }}>Procesando…</p>
          )}

          {accountStep === 'awaiting_code' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ padding: '10px 14px', borderRadius: 8, background: accountAction === 'delete' ? 'rgba(231,76,60,.08)' : 'rgba(201,168,76,.08)',
                            border: `1px solid ${accountAction === 'delete' ? 'rgba(231,76,60,.3)' : 'rgba(201,168,76,.3)'}` }}>
                <p style={{ margin: 0, fontSize: 13, color: accountAction === 'delete' ? '#e74c3c' : 'var(--gold)', fontWeight: 500 }}>
                  {accountAction === 'delete'
                    ? '⚠️ Esta acción es irreversible. Se eliminarán todos tus datos.'
                    : 'Tu cuenta quedará inactiva. Puedes reactivarla contactando soporte.'}
                </p>
              </div>
              <div className="field">
                <label>Código de verificación (6 dígitos)</label>
                <input
                  type="text" inputMode="numeric" maxLength={6}
                  value={accountCode}
                  onChange={e => setAccountCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="000000"
                  style={{ letterSpacing: 6, textAlign: 'center', fontSize: 20 }}
                />
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  onClick={() => { setAccountStep('idle'); setAccountAction(null); setAccountCode('') }}
                  style={{ flex: 1, padding: '9px 0', borderRadius: 8, border: '1px solid var(--border)',
                           background: 'transparent', color: 'var(--text-2)', cursor: 'pointer', fontSize: 13 }}>
                  Cancelar
                </button>
                <button
                  onClick={confirmAccountAction}
                  style={{ flex: 1, padding: '9px 0', borderRadius: 8, border: 'none',
                           background: accountAction === 'delete' ? '#c0392b' : 'var(--gold)',
                           color: accountAction === 'delete' ? '#fff' : '#0E0D0B',
                           cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>
                  Confirmar {accountAction === 'delete' ? 'eliminación' : 'desactivación'}
                </button>
              </div>
              <button
                onClick={() => requestAccountAction(accountAction)}
                style={{ background: 'none', border: 'none', color: 'var(--text-3)', fontSize: 12, cursor: 'pointer', textDecoration: 'underline' }}>
                Reenviar código
              </button>
            </div>
          )}
        </div>

      </div>
    </div>
  )
}
