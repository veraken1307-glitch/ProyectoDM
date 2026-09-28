import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { IconLock, IconMail, IconCheck, IconEye, IconEyeOff } from '@tabler/icons-react'
import { Country, State, City } from 'country-state-city'
import { useAuthStore } from '../store'
import Toast from '../components/ui/Toast'
import styles from './Auth.module.css'

function PasswordField({ value, onChange, placeholder = '••••••••', label = 'Contraseña' }) {
  const [show, setShow] = useState(false)
  return (
    <div className="field">
      <label>{label}</label>
      <div style={{ position: 'relative' }}>
        <input
          type={show ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          style={{ paddingRight: 38, width: '100%' }}
          required
        />
        <button
          type="button"
          onClick={() => setShow(!show)}
          style={{
            position: 'absolute', right: 10, top: '50%',
            transform: 'translateY(-50%)',
            background: 'none', border: 'none',
            color: 'var(--text-3)', cursor: 'pointer', padding: 0,
            display: 'flex', alignItems: 'center',
          }}
        >
          {show ? <IconEyeOff size={16} /> : <IconEye size={16} />}
        </button>
      </div>
    </div>
  )
}

export default function AuthPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { login, register, verifyEmail, loading, error } = useAuthStore()

  const emailFromLink    = searchParams.get('email')    || ''
  const usernameFromLink = searchParams.get('username') || ''
  const codeFromLink     = searchParams.get('code')     || ''

  const [tab, setTab]               = useState(emailFromLink ? 'verify' : 'login')
  const [pendingEmail, setPendingEmail] = useState(emailFromLink)
  const [toast, setToast]           = useState(null)
  const [loginForm, setLoginForm]   = useState({ username: '', password: '' })
  const [regForm,   setRegForm]     = useState({
    username: '', password: '', email: '',
    age: '', gender: '', city: '', country: '',
  })
  const [selectedCountry, setSelectedCountry] = useState(null)
  const [selectedState, setSelectedState]     = useState(null)
  const [selectedCity, setSelectedCity]       = useState(null)
  const countries = Country.getAllCountries()
  const states    = selectedCountry ? State.getStatesOfCountry(selectedCountry.isoCode) : []
  const cities    = selectedState   ? City.getCitiesOfState(selectedCountry.isoCode, selectedState.isoCode) : []
  const [code, setCode] = useState(codeFromLink)

  useEffect(() => {
    if (emailFromLink && codeFromLink) handleAutoVerify(emailFromLink, codeFromLink)
  }, [])

  const handleAutoVerify = async (email, c) => {
    const ok = await verifyEmail(email, c)
    if (ok) {
      setToast({ msg: '¡Cuenta verificada exitosamente! Ya puedes iniciar sesión.', type: 'success' })
      setTimeout(() => setTab('login'), 2000)
    } else {
      setToast({ msg: 'El código de verificación es incorrecto o expiró.', type: 'error' })
    }
  }

  const handleLogin = async (e) => {
    e.preventDefault()
    const ok = await login(loginForm.username, loginForm.password)
    if (ok) navigate('/dashboard')
  }

  const handleRegister = async (e) => {
    e.preventDefault()
    const age = parseInt(regForm.age)
    if (regForm.age && (isNaN(age) || age < 15)) {
      setToast({ msg: 'Debes tener al menos 15 años para registrarte.', type: 'error' })
      return
    }
    const payload = { ...regForm, age: regForm.age ? age : undefined }
    const ok = await register(payload)
    if (ok === 'verified') {
      setTab('login')
      setToast({ msg: 'Cuenta creada. Ya puedes iniciar sesión.', type: 'success' })
    } else if (ok) {
      setPendingEmail(regForm.email)
      setTab('verify')
      setToast({ msg: `Código enviado a ${regForm.email}. Revisa tu correo.`, type: 'success' })
    }
  }

  const [resendCooldown, setResendCooldown] = useState(0)

  useEffect(() => {
    if (resendCooldown > 0) {
      const t = setTimeout(() => setResendCooldown(c => c - 1), 1000)
      return () => clearTimeout(t)
    }
  }, [resendCooldown])

  const handleResend = async () => {
    if (resendCooldown > 0 || !pendingEmail) return
    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'
      const res = await fetch(`${API_URL}/auth/resend-verification`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: pendingEmail }),
      })
      if (res.ok) {
        setToast({ msg: 'Código reenviado. Revisa tu correo.', type: 'success' })
        setResendCooldown(60)
      } else {
        setToast({ msg: 'No se pudo reenviar el código.', type: 'error' })
      }
    } catch {
      setToast({ msg: 'Error de conexión.', type: 'error' })
    }
  }

  const handleVerify = async (e) => {
    e.preventDefault()
    const ok = await verifyEmail(pendingEmail, code)
    if (ok) {
      setToast({ msg: '¡Cuenta verificada exitosamente! Ya puedes iniciar sesión.', type: 'success' })
      setTimeout(() => setTab('login'), 2000)
    } else {
      setToast({ msg: 'El código de verificación es incorrecto o expiró.', type: 'error' })
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.bg} />
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}

      <div className={styles.logo}>
        <div className={styles.lockIcon}><IconLock size={26} /></div>
        <h1 className="serif">Baúl Privado</h1>
        <p>Almacenamiento personal seguro</p>
      </div>

      <div className={styles.card}>
        {tab !== 'verify' && (
          <div className={styles.tabs}>
            <button className={`${styles.tab} ${tab === 'login' ? styles.active : ''}`} onClick={() => setTab('login')}>Iniciar sesión</button>
            <button className={`${styles.tab} ${tab === 'register' ? styles.active : ''}`} onClick={() => setTab('register')}>Registrarse</button>
          </div>
        )}

        {error && <div className={styles.error}>{error}</div>}

        {/* LOGIN */}
        {tab === 'login' && (
          <form onSubmit={handleLogin} className={styles.form}>
            <div className="field">
              <label>Usuario</label>
              <input
                value={loginForm.username}
                onChange={e => setLoginForm(p => ({ ...p, username: e.target.value }))}
                placeholder="tu_usuario" required
              />
            </div>
            <PasswordField
              label="Contraseña"
              value={loginForm.password}
              onChange={e => setLoginForm(p => ({ ...p, password: e.target.value }))}
            />
            <button className="btn-primary" style={{ width: '100%', justifyContent: 'center', marginTop: 4 }} disabled={loading}>
              <IconLock size={15} />{loading ? 'Entrando...' : 'Entrar al baúl'}
            </button>
            <p className={styles.hint}>Tu sesión está protegida con JWT y cifrado AES-256.</p>
          </form>
        )}

        {/* REGISTER */}
        {tab === 'register' && (
          <form onSubmit={handleRegister} className={styles.form}>
            <div className="field">
              <label>Usuario</label>
              <input value={regForm.username} onChange={e => setRegForm(p => ({ ...p, username: e.target.value }))} placeholder="mi_usuario" required />
            </div>
            <PasswordField
              label="Contraseña"
              value={regForm.password}
              onChange={e => setRegForm(p => ({ ...p, password: e.target.value }))}
            />
            <div className="field">
              <label>Correo</label>
              <input type="email" value={regForm.email} onChange={e => setRegForm(p => ({ ...p, email: e.target.value }))} placeholder="correo@ejemplo.com" required />
            </div>
            <div className={styles.row}>
              <div className="field">
                <label>Edad (mín. 15)</label>
                <input type="number" min="15" max="120" value={regForm.age} onChange={e => setRegForm(p => ({ ...p, age: e.target.value }))} placeholder="25" />
              </div>
              <div className="field">
                <label>Género</label>
                <select value={regForm.gender} onChange={e => setRegForm(p => ({ ...p, gender: e.target.value }))}>
                  <option value="">Seleccionar</option>
                  <option>Masculino</option><option>Femenino</option><option>Otro</option>
                </select>
              </div>
            </div>
            <div className={styles.row}>
              <div className="field">
                <label>País</label>
                <select
                  value={selectedCountry?.isoCode || ''}
                  onChange={e => {
                    const c = countries.find(x => x.isoCode === e.target.value) || null
                    setSelectedCountry(c)
                    setSelectedState(null)
                    setSelectedCity(null)
                    setRegForm(p => ({ ...p, country: c?.name || '', city: '' }))
                  }}
                >
                  <option value="">Seleccionar país</option>
                  {countries.map(c => (
                    <option key={c.isoCode} value={c.isoCode}>{c.flag} {c.name}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Estado / Provincia</label>
                <select
                  value={selectedState?.isoCode || ''}
                  onChange={e => {
                    const s = states.find(x => x.isoCode === e.target.value) || null
                    setSelectedState(s)
                    setSelectedCity(null)
                    setRegForm(p => ({ ...p, city: '' }))
                  }}
                  disabled={!selectedCountry || states.length === 0}
                >
                  <option value="">{states.length === 0 ? 'Sin estados' : 'Seleccionar'}</option>
                  {states.map(s => (
                    <option key={s.isoCode} value={s.isoCode}>{s.name}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="field">
              <label>Ciudad</label>
              {cities.length > 0 ? (
                <select
                  value={selectedCity?.name || ''}
                  onChange={e => {
                    const city = cities.find(x => x.name === e.target.value) || null
                    setSelectedCity(city)
                    setRegForm(p => ({ ...p, city: city?.name || '' }))
                  }}
                >
                  <option value="">Seleccionar ciudad</option>
                  {cities.map(c => (
                    <option key={c.name} value={c.name}>{c.name}</option>
                  ))}
                </select>
              ) : (
                <input
                  value={regForm.city}
                  onChange={e => setRegForm(p => ({ ...p, city: e.target.value }))}
                  placeholder="Escribe tu ciudad"
                  disabled={!selectedCountry}
                />
              )}
            </div>
            <button className="btn-primary" style={{ width: '100%', justifyContent: 'center', marginTop: 4 }} disabled={loading}>
              <IconMail size={15} />{loading ? 'Enviando...' : 'Verificar correo'}
            </button>
          </form>
        )}

        {/* VERIFY */}
        {tab === 'verify' && (
          <form onSubmit={handleVerify} className={styles.form}>
            <div className={styles.verifyHdr}>
              <IconMail size={36} color="var(--gold)" />
              <p>Ingresa el código de 6 dígitos enviado a <strong>{pendingEmail}</strong></p>
            </div>
            <div className="field">
              <label>Código de verificación</label>
              <input
                value={code}
                onChange={e => setCode(e.target.value)}
                placeholder="_ _ _ _ _ _"
                maxLength={6}
                className={styles.codeInput}
                required
              />
            </div>
            <button className="btn-primary" style={{ width: '100%', justifyContent: 'center', marginTop: 4 }} disabled={loading}>
              <IconCheck size={15} />{loading ? 'Verificando...' : 'Confirmar cuenta'}
            </button>
            <p className={styles.hint}>El código expira en 15 minutos.</p>
            <button type="button" onClick={handleResend} disabled={resendCooldown > 0}
              style={{ background: 'none', border: 'none', color: resendCooldown > 0 ? 'var(--text-3)' : 'var(--gold)',
                       cursor: resendCooldown > 0 ? 'default' : 'pointer', fontSize: 13, textDecoration: 'underline', padding: '4px 0' }}>
              {resendCooldown > 0 ? `Reenviar código (${resendCooldown}s)` : '¿No llegó? Reenviar código'}
            </button>
            <button type="button" className="btn-ghost" style={{ width: '100%', justifyContent: 'center', fontSize: 12, marginTop: 4 }} onClick={() => setTab('login')}>
              Volver al login
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
